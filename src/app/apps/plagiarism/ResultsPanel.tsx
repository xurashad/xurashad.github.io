"use client";

import { useState, useMemo } from "react";
import {
  SatelliteDish,
  Printer,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileDown,
  Scale,
  X,
  Loader2,
} from "lucide-react";
import type { ScanReport, MatchGroup } from "./lib/scanner";
import { exportStructuredPdfReport } from "./lib/pdfExport";
import { ProofModal } from "./ProofModal";

interface ResultsPanelProps {
  phase: "idle" | "scanning" | "done" | "cancelled";
  progress: number;
  progressMessage: string;
  report: ScanReport | null;
}

interface ModalState {
  matchGroup: MatchGroup;
  sourceIndex: number;
}

/* ─── Donut Chart ─────────────────────────────────────────────────────────── */
function DonutChart({ percent }: { percent: number }) {
  const r = 48;
  const circ = 2 * Math.PI * r;
  const offset = circ - (percent / 100) * circ;
  const color =
    percent > 40
      ? "var(--color-crimson, #dc143c)"
      : percent > 10
      ? "#f59e0b"
      : "var(--color-olive, #6b8f27)";

  return (
    <svg width="128" height="128" viewBox="0 0 120 120" className="shrink-0" aria-label={`${percent}% similar`}>
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        className="stroke-foreground/10 dark:stroke-white/10"
        strokeWidth={12}
      />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={12}
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 60 60)"
        style={{ transition: "stroke-dashoffset 0.7s ease" }}
      />
      <text
        x="60"
        y="64"
        textAnchor="middle"
        className="fill-foreground text-[20px] font-mono font-bold"
      >
        {percent}%
      </text>
    </svg>
  );
}

/* ─── Source badge ────────────────────────────────────────────────────────── */
function SourceBadge({ type }: { type: string }) {
  const map: Record<string, string> = {
    Wikipedia: "bg-quantum/12 text-quantum border-quantum/25",
    "Academic Journal": "bg-olive/12 text-olive-700 dark:text-olive-400 border-olive/25",
    "Local Reference": "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
    "Web Article": "bg-foreground/[0.06] dark:bg-white/8 text-foreground/65 border-foreground/12 dark:border-white/12",
  };
  return (
    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-full border shrink-0 ${map[type] ?? map["Web Article"]}`}>
      {type}
    </span>
  );
}

/* ─── Match group list item ───────────────────────────────────────────────── */
function MatchItem({
  match,
  index,
  isSelected,
  onOpenProof,
}: {
  match: MatchGroup;
  index: number;
  isSelected: boolean;
  onOpenProof: (sourceIdx: number) => void;
}) {
  const [expanded, setExpanded] = useState(isSelected);

  return (
    <li
      id={`ref-group-${index}`}
      className={`rounded-xl border p-3.5 space-y-2.5 transition-all ${
        match.isExact
          ? "border-crimson/30 bg-crimson/[0.06]"
          : "border-olive/30 bg-olive/[0.06]"
      } ${isSelected ? "ring-2 ring-quantum/50" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-foreground/80 leading-relaxed flex-1">
          &ldquo;{match.sentence}&rdquo;
        </p>
        <span
          className={`shrink-0 text-[9px] font-mono px-2 py-0.5 rounded-full border ${
            match.isExact
              ? "bg-crimson/15 text-crimson border-crimson/30"
              : "bg-olive/15 text-olive-700 dark:text-olive-400 border-olive/30"
          }`}
        >
          {match.isExact ? "Exact Copy" : "Paraphrased"}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="flex items-center gap-1 text-[11px] text-foreground/55 hover:text-foreground min-h-[34px] transition-colors"
        >
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          {match.sources.length} source{match.sources.length !== 1 ? "s" : ""}
        </button>

        <button
          type="button"
          onClick={() => onOpenProof(0)}
          className="flex items-center gap-1.5 text-[11px] font-medium px-2.5 min-h-[34px] rounded-lg bg-quantum/12 text-quantum border border-quantum/25 hover:bg-quantum/20 transition-colors"
        >
          <Scale size={12} />
          Compare Diff
        </button>
      </div>

      {expanded && (
        <ul className="space-y-1.5 pl-1 pt-1 border-t border-foreground/8 dark:border-white/8">
          {match.sources.map((src, si) => (
            <li key={si}>
              <button
                type="button"
                onClick={() => onOpenProof(si)}
                className="w-full text-left flex items-center gap-2 p-2 min-h-[40px] rounded-lg hover:bg-foreground/[0.06] dark:hover:bg-white/[0.06] transition-colors group"
                title="Open side-by-side proof comparison"
              >
                <SourceBadge type={src.sourceType} />
                <span className="text-[11px] text-foreground/75 group-hover:text-quantum transition-colors flex-1 truncate">
                  {src.title}
                </span>
                <span className="text-[10px] font-mono text-foreground/50 shrink-0">
                  {Math.round(src.similarity * 100)}%
                </span>
                <ExternalLink size={11} className="text-foreground/35 group-hover:text-quantum shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/* ─── Main component ─────────────────────────────────────────────────────── */
export function ResultsPanel({
  phase,
  progress,
  progressMessage,
  report,
}: ResultsPanelProps) {
  const [modal, setModal] = useState<ModalState | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<number | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Source-type similarity breakdown
  const sourceTypeStats = useMemo(() => {
    if (!report) return [];
    const map = new Map<string, { type: string; count: number; peakSim: number; sumSim: number }>();
    for (const m of report.matches) {
      for (const s of m.sources) {
        const cur = map.get(s.sourceType) ?? { type: s.sourceType, count: 0, peakSim: 0, sumSim: 0 };
        cur.count += 1;
        cur.peakSim = Math.max(cur.peakSim, s.similarity);
        cur.sumSim += s.similarity;
        map.set(s.sourceType, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.peakSim - a.peakSim);
  }, [report]);

  const handleExportPdf = async () => {
    if (!report) return;
    setExportingPdf(true);
    try {
      await exportStructuredPdfReport(report);
    } catch (e) {
      console.error("PDF export failed:", e);
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  /* ── Idle state ── */
  if (phase === "idle") {
    return (
      <div className="glass-card flex flex-col items-center justify-center h-full min-h-64 gap-4 text-center p-8 border border-foreground/10 dark:border-white/8">
        <div className="w-20 h-20 rounded-full bg-quantum/10 border border-quantum/20 flex items-center justify-center animate-glow-pulse">
          <SatelliteDish size={30} className="text-quantum" />
        </div>
        <h3 className="font-semibold text-foreground/75">Ready to Scan</h3>
        <p className="text-xs text-foreground/50 max-w-xs leading-relaxed">
          Use <strong>Web Scan</strong> to query Wikipedia, OpenAlex, and the web — or switch to{" "}
          <strong>Local Diff (Offline)</strong> for instant zero-network document comparison.
        </p>
      </div>
    );
  }

  /* ── Scanning state ── */
  if (phase === "scanning") {
    return (
      <div className="glass-card flex flex-col items-center justify-center h-full min-h-64 gap-5 p-8 border border-foreground/10 dark:border-white/8">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 rounded-full border-2 border-quantum/20" />
          <div className="absolute inset-0 rounded-full border-t-2 border-quantum animate-spin" />
          <div className="absolute inset-2 rounded-full border border-quantum/15 animate-ping" />
        </div>
        <h3 className="font-semibold text-foreground/75">Crawling Databases…</h3>
        <div className="w-full max-w-sm space-y-2">
          <div className="h-2.5 rounded-full bg-foreground/[0.08] dark:bg-white/8 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-quantum to-olive-400 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs font-mono text-foreground/50 text-center">
            {progressMessage || `${progress}% complete`}
          </p>
        </div>
      </div>
    );
  }

  /* ── Cancelled state ── */
  if (phase === "cancelled") {
    return (
      <div className="glass-card flex flex-col items-center justify-center h-full min-h-64 gap-3 p-8 text-center border border-foreground/10 dark:border-white/8">
        <StopCircleIcon />
        <h3 className="font-semibold text-foreground/75">Scan Cancelled</h3>
        <p className="text-xs text-foreground/50">Submit the form again to start a new scan.</p>
      </div>
    );
  }

  if (!report) return null;

  const plagPct = report.plagiarizedPercent;
  const uniqPct = 100 - plagPct;
  const totalWords = Math.max(
    1,
    report.sentences.reduce((sum, s) => sum + Math.max(1, s.wordCount), 0)
  );
  const inspectedMatch =
    selectedGroup !== null ? report.matches[selectedGroup] : null;

  const jumpToSentence = (idx: number, groupIdx?: number) => {
    if (groupIdx !== undefined) {
      setSelectedGroup(groupIdx);
      document.getElementById(`ref-group-${groupIdx}`)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
    document.getElementById(`doc-sent-${idx}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  return (
    <>
      <div className="glass-card flex flex-col gap-5 p-4 sm:p-5 h-full border border-foreground/10 dark:border-white/8">
        {/* Report header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground/85">
              {report.mode === "local" ? "Local Diff Report" : "Scan Report"}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/8 text-foreground/55">
              {report.mode === "local" ? "Offline" : "Web"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="flex items-center gap-1.5 text-xs font-medium px-3 min-h-[38px] rounded-lg border border-quantum/35 bg-quantum/12 text-quantum hover:bg-quantum/22 transition-all disabled:opacity-50"
            >
              {exportingPdf ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <FileDown size={13} />
              )}
              <span>{exportingPdf ? "Generating…" : "Structured PDF"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 text-xs font-medium px-3 min-h-[38px] rounded-lg border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/65 hover:text-foreground transition-all"
              title="Print report"
            >
              <Printer size={13} />
              <span className="hidden sm:inline">Print</span>
            </button>
          </div>
        </div>

        {/* Score overview */}
        <div className="flex flex-wrap items-center gap-5 sm:gap-6">
          <DonutChart percent={plagPct} />
          <div className="grid grid-cols-2 gap-4 flex-1 min-w-[160px]">
            <div>
              <div
                className={`text-2xl sm:text-3xl font-bold font-mono ${
                  plagPct > 40
                    ? "text-crimson"
                    : plagPct > 10
                    ? "text-amber-500"
                    : "text-olive-600 dark:text-olive-400"
                }`}
              >
                {plagPct}%
              </div>
              <div className="text-xs text-foreground/50 font-mono">
                {report.mode === "local" ? "Matched" : "Plagiarised"}
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-foreground/75">
                {uniqPct}%
              </div>
              <div className="text-xs text-foreground/50 font-mono">Unique</div>
            </div>
            <div>
              <div className="text-lg font-bold font-mono text-crimson">
                {report.matches.filter((m) => m.isExact).length}
              </div>
              <div className="text-[11px] text-foreground/50 font-mono">Exact</div>
            </div>
            <div>
              <div className="text-lg font-bold font-mono text-olive-600 dark:text-olive-400">
                {report.matches.filter((m) => !m.isExact).length}
              </div>
              <div className="text-[11px] text-foreground/50 font-mono">Paraphrased</div>
            </div>
          </div>
        </div>

        {/* Clickable Document Similarity Heatmap Minimap */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
            <span>Document Similarity Minimap (tap segment)</span>
            <span>{report.sentences.length} sentences</span>
          </div>
          <div
            className="flex w-full h-7 rounded-xl overflow-hidden border border-foreground/10 dark:border-white/10 bg-foreground/[0.04] dark:bg-black/30 p-0.5 gap-0.5"
            role="list"
            aria-label="Document similarity heatmap"
          >
            {report.sentences.map((s, idx) => {
              const weight = Math.max(1, s.wordCount);
              const pctW = (weight / totalWords) * 100;
              const isSelected =
                s.matchGroupIndex !== undefined && s.matchGroupIndex === selectedGroup;
              const bgClass = !s.isPlagiarized
                ? "bg-emerald-500/20 hover:bg-emerald-500/35"
                : s.isExact
                ? "bg-crimson/80 hover:bg-crimson"
                : "bg-olive-500/75 hover:bg-olive-500";
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => jumpToSentence(idx, s.matchGroupIndex)}
                  style={{ width: `${Math.max(2, pctW)}%` }}
                  className={`h-full rounded-sm transition-all ${bgClass} ${
                    isSelected ? "ring-2 ring-quantum scale-y-110 z-10" : ""
                  }`}
                  title={
                    s.isPlagiarized
                      ? `Sentence ${idx + 1}: ${s.isExact ? "Exact" : "Paraphrased"} match`
                      : `Sentence ${idx + 1}: Original`
                  }
                  aria-label={`Sentence ${idx + 1} ${s.isPlagiarized ? "matched" : "original"}`}
                />
              );
            })}
          </div>
        </div>

        {/* Source-Type Similarity Bar Chart */}
        {sourceTypeStats.length > 0 && (
          <div className="p-3.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/10 dark:border-white/8 space-y-2.5">
            <div className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
              Source-Type Similarity Breakdown
            </div>
            <div className="space-y-2">
              {sourceTypeStats.map((st) => {
                const peakPct = Math.round(st.peakSim * 100);
                const avgPct = Math.round((st.sumSim / st.count) * 100);
                const barColor =
                  st.type === "Wikipedia"
                    ? "bg-quantum"
                    : st.type === "Academic Journal"
                    ? "bg-olive-500"
                    : st.type === "Local Reference"
                    ? "bg-amber-500"
                    : "bg-slate-400";
                return (
                  <div key={st.type} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <SourceBadge type={st.type} />
                      <span className="font-mono text-[11px] text-foreground/65">
                        Peak <strong>{peakPct}%</strong> · Avg {avgPct}% ({st.count} hit{st.count !== 1 ? "s" : ""})
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-foreground/[0.08] dark:bg-white/8 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.max(4, peakPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tap-to-inspect contextual bar */}
        {inspectedMatch && selectedGroup !== null && (
          <div className="p-3 rounded-xl bg-quantum/10 border border-quantum/35 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-quantum font-semibold">
                Selected · {inspectedMatch.isExact ? "Exact Copy" : "Paraphrased"} ·{" "}
                {inspectedMatch.sources.length} source{inspectedMatch.sources.length !== 1 ? "s" : ""} (
                {Math.round(inspectedMatch.sources[0].similarity * 100)}% top match)
              </div>
              <p className="text-xs text-foreground/80 truncate mt-0.5">
                &ldquo;{inspectedMatch.sentence}&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setModal({ matchGroup: inspectedMatch, sourceIndex: 0 })}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 min-h-[38px] rounded-lg bg-quantum text-black hover:opacity-90 transition-opacity"
              >
                <Scale size={13} />
                Inspect Diff
              </button>
              <button
                type="button"
                onClick={() => setSelectedGroup(null)}
                aria-label="Dismiss selection"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg hover:bg-foreground/10 text-foreground/60"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Highlighted document (tap-to-inspect, no hover-only requirement!) */}
        <div className="p-4 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/8 text-sm leading-relaxed text-foreground/85">
          {report.sentences.map((s, i) => {
            if (!s.isPlagiarized) {
              return (
                <span key={i} id={`doc-sent-${i}`}>
                  {s.text}{" "}
                </span>
              );
            }
            const groupIdx = s.matchGroupIndex ?? 0;
            const isSelected = selectedGroup === groupIdx;
            return (
              <button
                key={i}
                id={`doc-sent-${i}`}
                type="button"
                onClick={() => {
                  setSelectedGroup(groupIdx);
                  document.getElementById(`ref-group-${groupIdx}`)?.scrollIntoView({
                    behavior: "smooth",
                    block: "nearest",
                  });
                }}
                className={`inline text-left cursor-pointer rounded px-1 py-0.5 mr-0.5 transition-all ${
                  s.isExact
                    ? `bg-crimson/20 text-crimson ${isSelected ? "ring-2 ring-crimson/60 font-medium" : "hover:bg-crimson/30"}`
                    : `bg-olive/20 text-olive-700 dark:text-olive-300 ${isSelected ? "ring-2 ring-olive/60 font-medium" : "hover:bg-olive/30"}`
                }`}
                aria-pressed={isSelected}
              >
                {s.text}
              </button>
            );
          })}{" "}
        </div>

        {/* Source list */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono text-foreground/50 uppercase tracking-widest">
            All Matches Found ({report.matches.length})
          </h4>
          {report.matches.length === 0 ? (
            <p className="text-xs text-olive-600 dark:text-olive-400 font-mono">
              ✓ 100% original — no matches found.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {report.matches.map((match, idx) => (
                <MatchItem
                  key={idx}
                  match={match}
                  index={idx}
                  isSelected={selectedGroup === idx}
                  onOpenProof={(srcIdx) =>
                    setModal({ matchGroup: match, sourceIndex: srcIdx })
                  }
                />
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Proof modal */}
      {modal && (
        <ProofModal
          matchGroup={modal.matchGroup}
          sourceIndex={modal.sourceIndex}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}

function StopCircleIcon() {
  return (
    <div className="w-16 h-16 rounded-full bg-crimson/10 border border-crimson/20 flex items-center justify-center">
      <svg viewBox="0 0 24 24" className="w-8 h-8 text-crimson" fill="none" stroke="currentColor" strokeWidth={1.5}>
        <circle cx="12" cy="12" r="10" />
        <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
      </svg>
    </div>
  );
}
