"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Check, Copy } from "lucide-react";

/* ─── Lazy KaTeX loader (only imported when math syntax is present) ───────── */
type KatexModule = typeof import("katex").default;

let katexPromise: Promise<KatexModule> | null = null;
let cachedKatex: KatexModule | null = null;

function loadKatex(): Promise<KatexModule> {
  if (cachedKatex) return Promise.resolve(cachedKatex);
  if (!katexPromise) {
    katexPromise = Promise.all([
      import("katex"),
      import("katex/dist/katex.min.css"),
    ]).then(([mod]) => {
      cachedKatex = mod.default;
      return mod.default;
    });
  }
  return katexPromise;
}

const MATH_DETECT_RE = /(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$)/;

function hasMathSyntax(text: string): boolean {
  if (!text || !text.includes("$")) return false;
  return MATH_DETECT_RE.test(text);
}

/* ─── Code block component with Copy button ───────────────────────────────── */
const CodeBlock = React.memo(function CodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <div className="cb-code-block">
      <div className="cb-code-header">
        <span className="cb-code-lang">{language || "text"}</span>
        <button
          type="button"
          className="cb-copy-code-btn"
          onClick={handleCopy}
          aria-label="Copy code block"
        >
          {copied ? (
            <>
              <Check size={13} />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy size={13} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
});

/* ─── Inline math / display math renderer ─────────────────────────────────── */
function MathNode({
  tex,
  display,
  katex,
}: {
  tex: string;
  display: boolean;
  katex: KatexModule | null;
}) {
  const html = useMemo(() => {
    if (!katex) return null;
    try {
      return katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        strict: "ignore",
        trust: false,
      });
    } catch {
      return null;
    }
  }, [katex, tex, display]);

  if (!html) {
    return display ? (
      <pre className="cb-math-fallback">
        <code>{`$$${tex}$$`}</code>
      </pre>
    ) : (
      <code className="cb-inline">{`$${tex}$`}</code>
    );
  }

  return display ? (
    <div
      className="cb-math-block"
      // KaTeX generates sanitized math markup with trust: false
      dangerouslySetInnerHTML={{ __html: html }}
    />
  ) : (
    <span
      className="cb-math-inline"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/* ─── Safe URL check ──────────────────────────────────────────────────────── */
function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed);
}

/* ─── Inline parser (safe React nodes, zero XSS) ──────────────────────────── */
function renderInline(
  text: string,
  keyPrefix: string,
  katex: KatexModule | null
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Order: inline code | display math | inline math | link | bold+italic | bold | italic | strike
  const re =
    /(`[^`\n]+`)|(\$\$[^$]+\$\$)|(\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$)|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*\*([^*]+)\*\*\*)|(\*\*([^*]+)\*\*)|(\*([^*\n]+)\*)|(~~([^~]+)~~)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let part = 0;

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const key = `${keyPrefix}-${part++}`;

    if (match[1]) {
      nodes.push(
        <code key={key} className="cb-inline">
          {match[1].slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      nodes.push(
        <MathNode
          key={key}
          tex={match[2].slice(2, -2).trim()}
          display={true}
          katex={katex}
        />
      );
    } else if (match[3]) {
      nodes.push(
        <MathNode
          key={key}
          tex={match[3].slice(1, -1).trim()}
          display={false}
          katex={katex}
        />
      );
    } else if (match[4]) {
      const label = match[5];
      const href = match[6];
      if (isSafeHref(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="cb-link"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(match[0]);
      }
    } else if (match[7]) {
      nodes.push(
        <strong key={key}>
          <em>{match[8]}</em>
        </strong>
      );
    } else if (match[9]) {
      nodes.push(<strong key={key}>{match[10]}</strong>);
    } else if (match[11]) {
      nodes.push(<em key={key}>{match[12]}</em>);
    } else if (match[13]) {
      nodes.push(<del key={key}>{match[14]}</del>);
    }

    lastIndex = re.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

/* ─── Table helpers ───────────────────────────────────────────────────────── */
function parseTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = parseTableCells(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function getAlignments(sepLine: string): Array<"left" | "center" | "right"> {
  return parseTableCells(sepLine).map((c) => {
    const left = c.startsWith(":");
    const right = c.endsWith(":");
    if (left && right) return "center";
    if (right) return "right";
    return "left";
  });
}

/* ─── Main Markdown Renderer ──────────────────────────────────────────────── */
export const MarkdownRenderer = React.memo(function MarkdownRenderer({
  text,
}: {
  text: string;
}) {
  const needsMath = useMemo(() => hasMathSyntax(text), [text]);
  const [katex, setKatex] = useState<KatexModule | null>(() => cachedKatex);

  useEffect(() => {
    if (!needsMath || katex) return;
    let active = true;
    loadKatex()
      .then((mod) => {
        if (active) setKatex(mod);
      })
      .catch(() => {
        // Fallback to raw tex
      });
    return () => {
      active = false;
    };
  }, [needsMath, katex]);

  const blocks = useMemo(() => {
    if (!text) return [];
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    const out: React.ReactNode[] = [];
    let i = 0;
    let keyIdx = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      // Fenced code block
      const fenceMatch = /^```([^\s`]*)\s*$/.exec(trimmed);
      if (fenceMatch) {
        const lang = fenceMatch[1] || "";
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
          codeLines.push(lines[i]);
          i++;
        }
        i++; // consume closing fence (if present)
        out.push(
          <CodeBlock
            key={`b-${keyIdx++}`}
            language={lang}
            code={codeLines.join("\n")}
          />
        );
        continue;
      }

      // Display math block $$ ... $$
      if (trimmed.startsWith("$$")) {
        if (trimmed.endsWith("$$") && trimmed.length > 4) {
          out.push(
            <MathNode
              key={`b-${keyIdx++}`}
              tex={trimmed.slice(2, -2).trim()}
              display={true}
              katex={katex}
            />
          );
          i++;
          continue;
        }
        const mathLines: string[] = [];
        const firstRest = trimmed.slice(2).trim();
        if (firstRest) mathLines.push(firstRest);
        i++;
        while (i < lines.length) {
          const l = lines[i].trim();
          if (l.endsWith("$$")) {
            const before = l.slice(0, -2).trim();
            if (before) mathLines.push(before);
            i++;
            break;
          }
          mathLines.push(lines[i]);
          i++;
        }
        out.push(
          <MathNode
            key={`b-${keyIdx++}`}
            tex={mathLines.join("\n").trim()}
            display={true}
            katex={katex}
          />
        );
        continue;
      }

      // Blank line
      if (!trimmed) {
        i++;
        continue;
      }

      // Horizontal rule
      if (/^([-*_])\s*\1\s*\1[\s\-*_]*$/.test(trimmed)) {
        out.push(<hr key={`b-${keyIdx++}`} className="cb-hr" />);
        i++;
        continue;
      }

      // Heading
      const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const content = renderInline(headingMatch[2], `h-${keyIdx}`, katex);
        if (level === 1) out.push(<h1 key={`b-${keyIdx++}`}>{content}</h1>);
        else if (level === 2) out.push(<h2 key={`b-${keyIdx++}`}>{content}</h2>);
        else if (level === 3) out.push(<h3 key={`b-${keyIdx++}`}>{content}</h3>);
        else out.push(<h4 key={`b-${keyIdx++}`}>{content}</h4>);
        i++;
        continue;
      }

      // GFM Table
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        isTableSeparator(lines[i + 1])
      ) {
        const headers = parseTableCells(line);
        const aligns = getAlignments(lines[i + 1]);
        i += 2;
        const rows: string[][] = [];
        while (
          i < lines.length &&
          lines[i].trim() &&
          lines[i].includes("|")
        ) {
          rows.push(parseTableCells(lines[i]));
          i++;
        }
        const tKey = keyIdx++;
        out.push(
          <div key={`b-${tKey}`} className="cb-table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  {headers.map((h, ci) => (
                    <th
                      key={ci}
                      style={{ textAlign: aligns[ci] || "left" }}
                    >
                      {renderInline(h, `th-${tKey}-${ci}`, katex)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, ri) => (
                  <tr key={ri}>
                    {headers.map((_, ci) => (
                      <td
                        key={ci}
                        style={{ textAlign: aligns[ci] || "left" }}
                      >
                        {renderInline(row[ci] ?? "", `td-${tKey}-${ri}-${ci}`, katex)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // Blockquote
      if (trimmed.startsWith(">")) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        const qKey = keyIdx++;
        out.push(
          <blockquote key={`b-${qKey}`}>
            {quoteLines.map((ql, qi) => (
              <p key={qi}>
                {renderInline(ql, `q-${qKey}-${qi}`, katex)}
              </p>
            ))}
          </blockquote>
        );
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
          i++;
        }
        const ulKey = keyIdx++;
        out.push(
          <ul key={`b-${ulKey}`}>
            {items.map((it, ii) => (
              <li key={ii}>{renderInline(it, `ul-${ulKey}-${ii}`, katex)}</li>
            ))}
          </ul>
        );
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
          i++;
        }
        const olKey = keyIdx++;
        out.push(
          <ol key={`b-${olKey}`}>
            {items.map((it, ii) => (
              <li key={ii}>{renderInline(it, `ol-${olKey}-${ii}`, katex)}</li>
            ))}
          </ol>
        );
        continue;
      }

      // Paragraph (collect consecutive non-special lines)
      const paraLines: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const ct = cur.trim();
        if (!ct) break;
        if (
          /^```/.test(ct) ||
          ct.startsWith("$$") ||
          /^#{1,4}\s+/.test(ct) ||
          ct.startsWith(">") ||
          /^[-*+]\s+/.test(ct) ||
          /^\d+\.\s+/.test(ct) ||
          /^([-*_])\s*\1\s*\1[\s\-*_]*$/.test(ct) ||
          (ct.includes("|") &&
            i + 1 < lines.length &&
            isTableSeparator(lines[i + 1]))
        ) {
          break;
        }
        paraLines.push(cur);
        i++;
      }
      const pKey = keyIdx++;
      out.push(
        <p key={`b-${pKey}`} className="cb-para">
          {paraLines.map((pl, pi) => (
            <React.Fragment key={pi}>
              {pi > 0 && <br />}
              {renderInline(pl, `p-${pKey}-${pi}`, katex)}
            </React.Fragment>
          ))}
        </p>
      );
    }

    return out;
  }, [text, katex]);

  return <div className="cb-md">{blocks}</div>;
});

/* ─── Safe HTML formatter solely for offline HTML transcript export ───────── */
export function formatMarkdownForExport(text: string): string {
  if (!text) return "";
  let s = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const codeBlocks: string[] = [];
  s = s.replace(/```([^\n`]*)\n?([\s\S]*?)```/g, (_, lang: string, code: string) => {
    const idx = codeBlocks.length;
    const label = lang ? `<div style="font-size:11px;opacity:.65;margin-bottom:6px">${lang}</div>` : "";
    codeBlocks.push(`<pre>${label}<code>${code.trim()}</code></pre>`);
    return `@@CBEXP_${idx}@@`;
  });
  s = s.replace(/`([^`]+)`/g, '<code class="cb-inline">$1</code>');
  s = s.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*(.*?)\*/g, "<em>$1</em>");
  s = s.replace(/^### (.*$)/gim, "<h3>$1</h3>");
  s = s.replace(/^## (.*$)/gim, "<h2>$1</h2>");
  s = s.replace(/^# (.*$)/gim, "<h1>$1</h1>");
  s = s.replace(/^> (.*$)/gim, "<blockquote>$1</blockquote>");
  s = s.replace(/^\s*[-*]\s+(.*$)/gim, "<li>$1</li>");
  s = s.replace(/(<li>.*<\/li>(\n<li>.*<\/li>)*)/gim, "<ul>$1</ul>");
  s = s.replace(/@@CBEXP_(\d+)@@/g, (_, i) => codeBlocks[Number(i)] ?? "");
  return s;
}
