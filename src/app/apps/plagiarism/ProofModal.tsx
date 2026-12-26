"use client";

import { Fragment, useEffect, useCallback, useMemo, useState } from "react";
import { X, Scale, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import type { MatchGroup } from "./lib/scanner";
import { computeWordLCSDiff } from "./lib/nlp";

interface ProofModalProps {
  matchGroup: MatchGroup;
  sourceIndex: number;
  onClose: () => void;
}

export function ProofModal({ matchGroup, sourceIndex, onClose }: ProofModalProps) {
  const [activeSourceIdx, setActiveSourceIdx] = useState(
    Math.min(sourceIndex, Math.max(0, matchGroup.sources.length - 1))
  );

  const source = matchGroup.sources[activeSourceIdx] ?? matchGroup.sources[0];

  // Close on Escape, navigate sources with ArrowLeft/ArrowRight
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (matchGroup.sources.length > 1) {
        if (e.key === "ArrowRight") {
          setActiveSourceIdx((i) => (i + 1) % matchGroup.sources.length);
        } else if (e.key === "ArrowLeft") {
          setActiveSourceIdx((i) => (i - 1 + matchGroup.sources.length) % matchGroup.sources.length);
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose, matchGroup.sources.length]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose]
  );

  const snippetExcerpt = useMemo(
    () => (source ? source.snippet.slice(0, 1500) : ""),
    [source]
  );

  const diff = useMemo(
    () =>
      source
        ? computeWordLCSDiff(matchGroup.sentence, snippetExcerpt)
        : null,
    [matchGroup.sentence, snippetExcerpt, source]
  );

  if (!source || !diff) return null;

  const safeSourceUrl = /^https?:\/\//i.test(source.url) ? source.url : null;
  const isExact = matchGroup.isExact;
  const badgeColour = isExact
    ? "bg-crimson/15 text-crimson border-crimson/30"
    : "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/30";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-2.5 sm:p-4"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Bidirectional plagiarism diff comparison"
    >
      <div className="glass-card w-full max-w-5xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden border border-foreground/15 dark:border-white/12">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 p-4 sm:p-5 border-b border-foreground/10 dark:border-white/8">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <Scale size={18} className="text-quantum shrink-0" />
            <h3 className="font-semibold text-foreground/90 text-sm sm:text-base">
              Side-by-Side LCS Visual Diff
            </h3>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${badgeColour}`}>
              {isExact ? "Exact Copy" : "Paraphrased"}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-quantum/12 text-quantum border border-quantum/25">
              {Math.round(source.similarity * 100)}% similarity
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-foreground/55 hover:text-foreground hover:bg-foreground/[0.06] dark:hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Source Switcher Strip (when multiple sources exist) */}
        {matchGroup.sources.length > 1 && (
          <div className="flex items-center gap-2 px-4 sm:px-5 py-2.5 border-b border-foreground/10 dark:border-white/8 bg-foreground/[0.02] dark:bg-white/[0.02] overflow-x-auto overscroll-x-contain">
            <button
              type="button"
              onClick={() =>
                setActiveSourceIdx((i) => (i - 1 + matchGroup.sources.length) % matchGroup.sources.length)
              }
              aria-label="Previous source"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-foreground/12 dark:border-white/10 hover:bg-quantum/15 hover:text-quantum transition-colors shrink-0"
            >
              <ChevronLeft size={15} />
            </button>

            <div className="flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto">
              {matchGroup.sources.map((src, idx) => {
                const active = idx === activeSourceIdx;
                return (
                  <button
                    key={`${src.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveSourceIdx(idx)}
                    className={`shrink-0 px-3 min-h-[36px] rounded-lg text-xs border transition-all flex items-center gap-1.5 max-w-[220px] ${
                      active
                        ? "bg-quantum/15 text-quantum border-quantum/40 font-semibold"
                        : "bg-foreground/[0.03] dark:bg-white/[0.03] text-foreground/60 border-foreground/10 dark:border-white/8 hover:text-foreground"
                    }`}
                  >
                    <span className="truncate">{src.title}</span>
                    <span className="font-mono text-[10px] opacity-80 shrink-0">
                      {Math.round(src.similarity * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                setActiveSourceIdx((i) => (i + 1) % matchGroup.sources.length)
              }
              aria-label="Next source"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-foreground/12 dark:border-white/10 hover:bg-quantum/15 hover:text-quantum transition-colors shrink-0"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        )}

        {/* Diff Legend & Stats */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2 border-b border-foreground/8 dark:border-white/6 text-[11px] font-mono text-foreground/55">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-quantum/30 border border-quantum/50 inline-block" />
              Matched ({diff.matchedWords})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-500/20 border border-amber-500/40 inline-block" />
              Document only ({diff.leftUniqueWords})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-olive/20 border border-olive/40 inline-block" />
              Source only ({diff.rightUniqueWords})
            </span>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-foreground/45">
            Mode: {diff.method === "lcs" ? "Word LCS" : "Token Set"}
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto overscroll-contain p-4 sm:p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left: User text */}
            <div className="flex flex-col gap-2 min-w-0">
              <h4 className="text-xs font-mono text-foreground/50 uppercase tracking-widest">
                Your Document
              </h4>
              <div className="p-4 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/8 text-sm text-foreground/85 leading-relaxed max-h-[45dvh] overflow-auto overscroll-contain">
                {diff.left.map((tok, idx) => (
                  <Fragment key={idx}>
                    {idx > 0 ? " " : null}
                    <span
                      className={
                        tok.kind === "equal"
                          ? "bg-quantum/25 text-foreground rounded px-0.5 border-b border-quantum/50"
                          : "bg-amber-500/15 text-foreground/90 rounded px-0.5"
                      }
                    >
                      {tok.word}
                    </span>
                  </Fragment>
                ))}
              </div>
            </div>

            {/* Right: Source text */}
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-mono text-foreground/50 uppercase tracking-widest truncate">
                  Source · {source.sourceType}
                </h4>
                {safeSourceUrl && (
                  <a
                    href={safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[11px] text-quantum hover:underline shrink-0"
                  >
                    Original <ExternalLink size={10} />
                  </a>
                )}
              </div>
              <div className="p-4 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/8 text-sm text-foreground/85 leading-relaxed max-h-[45dvh] overflow-auto overscroll-contain">
                {diff.right.map((tok, idx) => (
                  <Fragment key={idx}>
                    {idx > 0 ? " " : null}
                    <span
                      className={
                        tok.kind === "equal"
                          ? "bg-quantum/25 text-foreground rounded px-0.5 border-b border-quantum/50"
                          : "bg-olive/12 text-foreground/80 rounded px-0.5"
                      }
                    >
                      {tok.word}
                    </span>
                  </Fragment>
                ))}
                {source.snippet.length > 1500 && (
                  <span className="text-foreground/40">…</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 border-t border-foreground/10 dark:border-white/8 text-[11px] font-mono text-foreground/50 flex flex-wrap items-center justify-between gap-2">
          <span className="truncate max-w-full sm:max-w-md">{source.title}</span>
          <span>Esc to close · Arrows to switch sources</span>
        </div>
      </div>
    </div>
  );
}
