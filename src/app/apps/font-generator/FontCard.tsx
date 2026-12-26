"use client";

import { useState, useCallback, useMemo, memo } from "react";
import {
  Copy,
  Check,
  Star,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  ShieldCheck,
  Eye,
} from "lucide-react";
import { inspectCodepoints, type A11yRisk } from "./lib/fontData";

const UNICODE_FONT_STACK =
  'system-ui, -apple-system, "Segoe UI Symbol", "Apple Symbols", "Cambria Math", "STIX Two Math", sans-serif';

interface FontCardProps {
  id: string;
  name: string;
  category: string;
  text: string;
  highlight: boolean;
  isFavorite: boolean;
  isPreviewSelected: boolean;
  a11yRisk: A11yRisk;
  a11yNote: string;
  onCopy: (id: string, name: string, text: string) => void;
  onToggleFavorite: (id: string) => void;
  onSelectPreview: (id: string) => void;
}

export const FontCard = memo(function FontCard({
  id,
  name,
  category,
  text,
  highlight,
  isFavorite,
  isPreviewSelected,
  a11yRisk,
  a11yNote,
  onCopy,
  onToggleFavorite,
  onSelectPreview,
}: FontCardProps) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const handleCopy = useCallback(() => {
    if (!text) return;
    onCopy(id, name, text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }, [id, name, text, onCopy]);

  const codepointInfo = useMemo(
    () => (expanded && text ? inspectCodepoints(text, 28) : null),
    [expanded, text]
  );

  const riskBadgeCls =
    a11yRisk === "safe"
      ? "bg-olive/10 text-olive-600 dark:text-olive-400 border-olive/25"
      : a11yRisk === "caution"
      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
      : "bg-crimson/10 text-crimson border-crimson/25";

  return (
    <div
      className={`glass-card flex flex-col gap-2.5 p-3.5 sm:p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.16)] ${
        highlight || isPreviewSelected
          ? "border-quantum/45 shadow-[0_0_16px_rgba(0,195,245,0.1)]"
          : ""
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-semibold text-foreground/85 truncate">{name}</h3>
            {a11yRisk === "safe" && (
              <span
                title="Screen-reader friendly"
                className="text-olive-600 dark:text-olive-400 shrink-0"
              >
                <ShieldCheck size={13} />
              </span>
            )}
          </div>
          <span className="text-[10px] font-mono text-foreground/45 uppercase tracking-widest mt-0.5 block">
            {category}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(id)}
            aria-label={isFavorite ? `Remove ${name} from favorites` : `Pin ${name} to favorites`}
            title={isFavorite ? "Unpin favorite" : "Pin favorite"}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border transition-colors ${
              isFavorite
                ? "border-amber-500/40 bg-amber-500/15 text-amber-500"
                : "border-foreground/10 dark:border-white/10 text-foreground/40 hover:text-amber-500 hover:border-amber-500/30"
            }`}
          >
            <Star size={14} fill={isFavorite ? "currentColor" : "none"} />
          </button>

          <button
            type="button"
            onClick={() => onSelectPreview(id)}
            aria-label={`Preview ${name} in social cards`}
            title="Preview in social cards"
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border transition-colors ${
              isPreviewSelected
                ? "border-quantum/40 bg-quantum/15 text-quantum"
                : "border-foreground/10 dark:border-white/10 text-foreground/40 hover:text-quantum hover:border-quantum/30"
            }`}
          >
            <Eye size={14} />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!text}
            className={`flex items-center gap-1.5 min-h-[38px] text-xs font-semibold px-3 rounded-lg border transition-all disabled:opacity-35 ${
              copied
                ? "border-olive/35 bg-olive/15 text-olive-600 dark:text-olive-400"
                : "border-quantum/30 bg-quantum/10 text-quantum hover:bg-quantum/20"
            }`}
            aria-label={copied ? "Copied!" : `Copy ${name} text`}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </div>

      {/* Rendered Unicode preview */}
      <div
        onClick={handleCopy}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleCopy();
          }
        }}
        title="Tap to copy"
        className="flex-1 min-h-[72px] p-3 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/8 text-lg sm:text-xl leading-relaxed whitespace-pre-wrap break-words text-foreground/90 cursor-pointer hover:border-quantum/30 transition-colors"
        style={{ fontFamily: UNICODE_FONT_STACK }}
      >
        {text || (
          <span className="text-foreground/30 text-sm italic">Start typing…</span>
        )}
      </div>

      {/* Footer: Expandable Codepoint & A11y Breakdown */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${riskBadgeCls}`}>
          {a11yRisk === "safe"
            ? "A11y Safe"
            : a11yRisk === "caution"
            ? "A11y Caution"
            : "Screen-Reader Risk"}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1 min-h-[32px] px-2 text-[11px] font-mono text-foreground/55 hover:text-quantum rounded-lg transition-colors"
          aria-expanded={expanded}
        >
          Codepoints
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {expanded && (
        <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/30 p-2.5 space-y-2 text-[11px]">
          <div className="flex items-start gap-1.5 text-foreground/70 leading-snug">
            {a11yRisk === "safe" ? (
              <ShieldCheck size={14} className="text-olive-500 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
            )}
            <p>{a11yNote}</p>
          </div>

          {codepointInfo && (
            <>
              <div className="flex items-center justify-between font-mono text-[10px] text-foreground/50">
                <span>
                  {codepointInfo.total} code points · {codepointInfo.nonAsciiCount} non-ASCII
                </span>
                {codepointInfo.total > 28 && <span>first 28 shown</span>}
              </div>
              <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                {codepointInfo.items.map((cp, idx) => (
                  <span
                    key={`${cp.hex}-${idx}`}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono text-[10px] ${
                      cp.isCombining
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        : cp.isAscii
                        ? "border-foreground/12 dark:border-white/10 bg-foreground/[0.03] text-foreground/55"
                        : "border-quantum/25 bg-quantum/10 text-quantum"
                    }`}
                  >
                    <span>{cp.glyph === " " ? "␣" : cp.glyph === "\n" ? "↵" : cp.glyph}</span>
                    <span className="opacity-75">{cp.hex}</span>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
});
