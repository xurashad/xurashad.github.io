"use client";

import { useState, useMemo, useDeferredValue } from "react";
import {
  Sparkles,
  Copy,
  Check,
  ShieldAlert,
  Eraser,
  Layers,
  AlertTriangle,
} from "lucide-react";
import { analyzeString, type InspectedCodePoint } from "./lib/unicodeEncoding";

const SAMPLES = [
  { label: "ZWJ Family Emoji", text: "👨‍👩‍👧‍👦 👩🏽‍💻 🏳️‍🌈" },
  { label: "Arabic + Harakat", text: "السَّلَامُ عَلَيْكُمْ" },
  { label: "Hidden Zero-Width", text: "pa\u200Bss\u200Cwo\u200Drd\uFEFF\u202E!" },
  { label: "Cyrillic Confusables", text: "p\u0430yp\u0430l.c\u043em / \u0410dmin" },
];

interface StringInspectorTabProps {
  onInspectCodePoint: (hex: string, fallbackChar: string) => void;
  onNotify: (msg: string) => void;
}

export function StringInspectorTab({
  onInspectCodePoint,
  onNotify,
}: StringInspectorTabProps) {
  const [text, setText] = useState("Hello 👩🏽‍💻 pa\u200Bss\u0430!");
  const [copiedStripped, setCopiedStripped] = useState(false);

  const deferredText = useDeferredValue(text);
  const analysis = useMemo(() => analyzeString(deferredText), [deferredText]);

  const handleStrip = () => {
    setText(analysis.strippedString);
    onNotify("Stripped invisible, ZWJ, and bidi format characters");
  };

  const handleCopy = (val: string, label: string) => {
    navigator.clipboard.writeText(val).then(() => {
      onNotify(`Copied ${label}`);
    });
  };

  const badgeStyles: Record<NonNullable<InspectedCodePoint["special"]>["kind"], string> = {
    invisible: "bg-crimson/15 text-crimson border-crimson/35",
    bidi: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/35",
    zwj: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
    whitespace: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
    confusable: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35",
  };

  return (
    <div className="space-y-5">
      {/* Input Card */}
      <div className="glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground/90 flex items-center gap-2">
              <Layers size={15} className="text-quantum" />
              String &amp; Grapheme Cluster Inspector
            </h2>
            <p className="text-xs text-foreground/50 mt-0.5">
              Inspect user-perceived grapheme clusters, UTF-8/UTF-16 byte lengths, zero-width / ZWJ / bidi controls, and homoglyph confusables.
            </p>
          </div>
          {analysis.invisibleCount > 0 && (
            <button
              type="button"
              onClick={handleStrip}
              className="flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl text-xs font-semibold bg-crimson/12 text-crimson border border-crimson/30 hover:bg-crimson/20 transition-all"
            >
              <Eraser size={13} />
              Strip {analysis.invisibleCount} Hidden Char{analysis.invisibleCount !== 1 ? "s" : ""}
            </button>
          )}
        </div>

        {/* Sample chips */}
        <div className="flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setText(s.text)}
              className="flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs border border-foreground/10 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/[0.04] hover:border-quantum/40 hover:text-quantum transition-all"
            >
              <Sparkles size={11} className="text-quantum" />
              {s.label}
            </button>
          ))}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Paste any string, emoji sequence, Arabic text, or suspicious URL here…"
          className="w-full p-3.5 rounded-xl bg-foreground/[0.04] dark:bg-black/30 border border-foreground/12 dark:border-white/10 text-base sm:text-lg text-foreground/90 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/50 focus:ring-2 focus:ring-quantum/20 transition-all resize-y"
        />

        {/* Telemetry strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          {[
            { label: "Graphemes", value: analysis.graphemes.length, color: "text-quantum" },
            { label: "Code Points", value: analysis.totalCodePoints, color: "text-foreground/90" },
            { label: "UTF-8 Bytes", value: analysis.utf8ByteCount, color: "text-olive-600 dark:text-olive-400" },
            { label: "UTF-16 Units", value: analysis.utf16UnitCount, color: "text-sky-600 dark:text-sky-400" },
            {
              label: "Invisible / ZWJ",
              value: analysis.invisibleCount,
              color: analysis.invisibleCount > 0 ? "text-crimson" : "text-foreground/50",
            },
            {
              label: "Confusables",
              value: analysis.confusableCount,
              color: analysis.confusableCount > 0 ? "text-purple-600 dark:text-purple-400" : "text-foreground/50",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-2.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/10 dark:border-white/8 text-center"
            >
              <div className={`text-xl font-mono font-bold tabular-nums ${stat.color}`}>
                {stat.value}
              </div>
              <div className="text-[10px] font-mono text-foreground/50 uppercase tracking-wider mt-0.5">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Security Alerts */}
        {(analysis.invisibleCount > 0 || analysis.confusableCount > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200">
              {analysis.confusableCount > 0 ? (
                <ShieldAlert size={16} className="shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              )}
              <span>
                Detected{" "}
                {analysis.invisibleCount > 0 && (
                  <strong>{analysis.invisibleCount} invisible/format</strong>
                )}
                {analysis.invisibleCount > 0 && analysis.confusableCount > 0 && " and "}
                {analysis.confusableCount > 0 && (
                  <strong>{analysis.confusableCount} homoglyph confusable</strong>
                )}{" "}
                code point(s). Highlighted below.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(analysis.strippedString).then(() => {
                  setCopiedStripped(true);
                  onNotify("Copied sanitized string");
                  setTimeout(() => setCopiedStripped(false), 1800);
                });
              }}
              className="flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200 font-medium"
            >
              {copiedStripped ? <Check size={12} /> : <Copy size={12} />}
              {copiedStripped ? "Copied!" : "Copy Clean"}
            </button>
          </div>
        )}
      </div>

      {/* Grapheme Cluster Cards */}
      {analysis.graphemes.length === 0 ? (
        <div className="text-center py-12 text-foreground/45 text-sm">
          Paste text above to break it into grapheme clusters and bytes.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {analysis.graphemes.slice(0, 160).map((g, gIdx) => (
            <div
              key={`${gIdx}-${g.segment}`}
              className={`glass-card p-3.5 rounded-xl border space-y-2.5 transition-all ${
                g.hasSpecial
                  ? "border-amber-500/40 bg-amber-500/[0.04]"
                  : "border-foreground/10 dark:border-white/8"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="w-12 h-12 rounded-xl bg-foreground/[0.05] dark:bg-black/30 border border-foreground/10 dark:border-white/10 flex items-center justify-center text-2xl select-all shrink-0">
                  {g.segment.trim() === "" && g.codePoints[0]?.special
                    ? g.codePoints[0].special.label
                    : g.segment}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-mono text-foreground/45 uppercase">
                    Cluster #{gIdx + 1} · {g.codePoints.length} cp
                  </div>
                  <div className="text-xs font-mono text-foreground/75 mt-0.5">
                    {g.codePoints.reduce((s, c) => s + c.utf8Bytes, 0)} B UTF-8 ·{" "}
                    {g.codePoints.reduce((s, c) => s + c.utf16Units, 0)} u UTF-16
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(g.segment, `cluster "${g.segment}"`)}
                  aria-label="Copy grapheme cluster"
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-foreground/10 dark:border-white/10 hover:bg-quantum/15 hover:text-quantum transition-colors shrink-0"
                >
                  <Copy size={13} />
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-foreground/8 dark:border-white/6">
                {g.codePoints.map((cp, cIdx) => (
                  <div
                    key={cIdx}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectCodePoint(cp.hex, cp.char)}
                      className="font-mono font-semibold text-quantum hover:underline text-left flex items-center gap-1.5 min-w-0"
                      title="Open full character details"
                    >
                      <span>U+{cp.hex}</span>
                      {cp.special && (
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded border ${badgeStyles[cp.special.kind]}`}
                        >
                          {cp.special.label}
                        </span>
                      )}
                    </button>
                    <span className="text-foreground/50 truncate text-[10px]" title={cp.special?.description}>
                      {cp.special ? cp.special.description : `${cp.utf8Bytes}B`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {analysis.graphemes.length > 160 && (
        <p className="text-xs font-mono text-foreground/45 text-center">
          Showing first 160 grapheme clusters of {analysis.graphemes.length.toLocaleString()}.
        </p>
      )}
    </div>
  );
}
