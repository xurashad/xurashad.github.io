"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Check, Copy, Download, ExternalLink, Quote, X } from "lucide-react";
import { BOOK_META, getBookBibtex } from "../_data/bookTocData";

interface BookCitePanelProps {
  open: boolean;
  onClose?: () => void;
  compact?: boolean;
}

export function BookCitePanel({ open, onClose, compact = false }: BookCitePanelProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const bibtex = useMemo(() => getBookBibtex(), []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(bibtex);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      const textarea = document.createElement("textarea");
      textarea.value = bibtex;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      textarea.style.pointerEvents = "none";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        ok = document.execCommand("copy");
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 2200);
    }
  }, [bibtex]);

  const handleDownload = useCallback(() => {
    const blob = new Blob([`${bibtex}\n`], { type: "application/x-bibtex;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = BOOK_META.bibtexFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [bibtex]);

  if (!open) return null;

  return (
    <div
      className={
        compact
          ? "border-b px-3.5 py-3 space-y-2.5"
          : "rounded-2xl border p-4 space-y-3 mt-3"
      }
      style={{
        background: "var(--sci-surface-alt)",
        borderColor: "var(--sci-border-strong)",
        color: "var(--sci-ink)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold"
            style={{ color: "var(--sci-cyan)" }}
          >
            <Quote size={13} />
            Cite This Treatise · BibTeX
          </span>
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] sci-mono"
            style={{
              background: "var(--sci-accent-soft)",
              borderColor: "var(--sci-border-strong)",
              color: "var(--sci-cyan)",
            }}
          >
            <Calendar size={10} />
            Last updated: {BOOK_META.lastUpdatedLabel}
          </span>
          <a
            href={BOOK_META.canonicalBookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1 text-[10px] sci-mono hover:underline truncate max-w-[300px]"
            style={{ color: "var(--sci-ink-muted)" }}
            title={BOOK_META.canonicalBookUrl}
          >
            <ExternalLink size={10} className="shrink-0" />
            <span className="truncate">{BOOK_META.canonicalBookUrl}</span>
          </a>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
            style={{
              background: copied
                ? "linear-gradient(135deg, #0d9488, #0284c7)"
                : "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)",
            }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? "Copied!" : "Copy BibTeX"}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="sci-pill inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
          >
            <Download size={12} />
            .bib
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
              style={{
                background: "var(--sci-surface)",
                borderColor: "var(--sci-border)",
                color: "var(--sci-ink-muted)",
              }}
              aria-label="Close citation panel"
              title="Close citation panel"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <pre
        className="sci-mono text-[11px] leading-relaxed overflow-x-auto select-all rounded-xl border p-3"
        style={{
          background: "var(--sci-surface)",
          borderColor: "var(--sci-border)",
          color: "var(--sci-ink)",
        }}
      >
        <code>{bibtex}</code>
      </pre>
    </div>
  );
}
