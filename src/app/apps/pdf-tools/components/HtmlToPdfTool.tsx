"use client";

import { useState } from "react";
import { Loader2, Code2, Globe, Upload, FileDown } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import { htmlToPdf } from "../lib/officeConverters";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { MarginSize, Orientation, PageSize } from "../lib/types";

const STARTER_HTML = `<!doctype html>
<html>
<head>
  <style>
    body { font-family: Georgia, serif; color: #0f172a; padding: 36px; line-height: 1.6; }
    .header { border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 28px; color: #0f172a; }
    .meta { font-size: 13px; color: #475569; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Quarterly Research Summary</h1>
    <div class="meta">Generated privately in browser · PDF & Image Toolkit</div>
  </div>
  <p>Paste any HTML/CSS document or upload an <code>.html</code> file to convert it into a crisp multi-page PDF.</p>
  <table>
    <thead><tr><th>Metric</th><th>Value</th><th>Status</th></tr></thead>
    <tbody>
      <tr><td>Processing Mode</td><td>100% Client-Side</td><td>Verified</td></tr>
      <tr><td>Page Layout</td><td>A4 / Letter / Legal</td><td>Ready</td></tr>
    </tbody>
  </table>
</body>
</html>`;

export function HtmlToPdfTool({ onBack, onHandoff }: CommonToolProps) {
  const [sourceTab, setSourceTab] = useState<"editor" | "file" | "url">("editor");
  const [html, setHtml] = useState(STARTER_HTML);
  const [urlInput, setUrlInput] = useState("https://example.com");
  const [fetchNotice, setFetchNotice] = useState("");
  const [fetchingUrl, setFetchingUrl] = useState(false);

  const [viewportWidth, setViewportWidth] = useState<number>(1024);
  const [pageSize, setPageSize] = useState<Exclude<PageSize, "fit">>("a4");
  const [orientation, setOrientation] = useState<Exclude<Orientation, "auto">>("portrait");
  const [margin, setMargin] = useState<MarginSize>("small");

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleHtmlUpload = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const text = await f.text();
    setHtml(text);
    setSourceTab("editor");
    setOutputFile(null);
  };

  const handleFetchUrl = async () => {
    const target = urlInput.trim();
    if (!target) return;
    setFetchingUrl(true);
    setFetchNotice("");
    try {
      const resp = await fetch(target);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const text = await resp.text();
      setHtml(text);
      setSourceTab("editor");
      setFetchNotice("Loaded webpage HTML! Relative assets without full URLs may require inline styles.");
    } catch {
      setFetchNotice(
        "Most websites block direct cross-origin fetches (CORS) from browsers. Tip: save the webpage (Ctrl+S) as .html and drop it here, or paste its HTML source into the Editor tab."
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleConvert = async () => {
    if (!html.trim()) return;
    setProcessing(true);
    setProgress(0);
    setError("");
    try {
      const blob = await htmlToPdf(
        html,
        { pageSize, orientation, margin, viewportWidthPx: viewportWidth },
        setProgress
      );
      const outName = "webpage_converted.pdf";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
    } catch {
      setError("Failed to convert HTML content to PDF.");
    } finally {
      setProcessing(false);
    }
  };

  if (error) {
    return <ErrorBox message={error} onRetry={() => setError("")} />;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              ["editor", "HTML / CSS Editor", Code2],
              ["file", "Upload .HTML", Upload],
              ["url", "Fetch URL", Globe],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSourceTab(id)}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                sourceTab === id
                  ? "bg-quantum/15 border-quantum/45 text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65 hover:text-foreground"
              }`}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <SelectField
            label="Viewport"
            value={viewportWidth}
            onChange={(e) => setViewportWidth(Number(e.target.value))}
          >
            <option value={1024}>Desktop (1024px)</option>
            <option value={768}>Tablet (768px)</option>
            <option value={390}>Mobile (390px)</option>
          </SelectField>
          <SelectField
            label="Paper"
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as Exclude<PageSize, "fit">)}
          >
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
            <option value="legal">US Legal</option>
          </SelectField>
          <SelectField
            label="Orientation"
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as Exclude<Orientation, "auto">)}
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </SelectField>
          <SelectField
            label="Margin"
            value={margin}
            onChange={(e) => setMargin(e.target.value as MarginSize)}
          >
            <option value="none">None</option>
            <option value="small">Small</option>
            <option value="big">Large</option>
          </SelectField>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
          <ToolbarBtn
            variant="primary"
            onClick={handleConvert}
            disabled={processing || !html.trim()}
          >
            {processing ? (
              <>
                <Loader2 size={13} className="animate-spin" /> Rendering…
              </>
            ) : (
              <>
                <FileDown size={13} /> Convert to PDF
              </>
            )}
          </ToolbarBtn>
        </div>
      </div>

      {processing && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Capturing HTML & paginating PDF" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="HTML converted to PDF"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="html-to-pdf"
        />
      )}

      {sourceTab === "file" && (
        <div className="max-w-2xl mx-auto">
          <DropZone
            accept=".html,.htm,text/html"
            label="HTML files (.html, .htm)"
            onFiles={handleHtmlUpload}
          />
        </div>
      )}

      {sourceTab === "url" && (
        <SectionCard title="Fetch Webpage URL">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com"
              className="flex-1 px-3 py-2 rounded-xl border border-foreground/15 dark:border-white/12 bg-background text-xs text-foreground/90 focus:outline-none focus:border-quantum/50"
            />
            <ToolbarBtn variant="primary" onClick={handleFetchUrl} disabled={fetchingUrl}>
              {fetchingUrl ? "Fetching…" : "Load Webpage"}
            </ToolbarBtn>
          </div>
          {fetchNotice && (
            <p className="text-xs text-amber-600 dark:text-solar-300 leading-relaxed">
              {fetchNotice}
            </p>
          )}
        </SectionCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="HTML Source">
          <textarea
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            rows={18}
            spellCheck={false}
            className="w-full rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/30 p-3 text-xs font-mono text-foreground/85 focus:outline-none focus:border-quantum/45"
          />
        </SectionCard>
        <SectionCard title="Live Sandboxed Preview">
          <div className="rounded-xl overflow-hidden border border-foreground/12 dark:border-white/10 bg-white h-[400px]">
            <iframe
              title="HTML preview"
              sandbox="allow-same-origin"
              srcDoc={html}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
