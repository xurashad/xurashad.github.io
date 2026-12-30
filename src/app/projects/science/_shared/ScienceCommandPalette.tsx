"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Search, X } from "lucide-react";
import { SCIENCE_SUITE_APPS, type ScienceSuiteAppId } from "./ScienceSuiteBar";

export interface SciencePaletteItem {
  id: string;
  title: string;
  subtitle: string;
  group: string;
  keywords?: string;
  action: () => void;
}

interface ScienceCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  title: string;
  currentAppId: Exclude<ScienceSuiteAppId, "hub">;
  items: SciencePaletteItem[];
}

export function ScienceCommandPalette({
  open,
  onClose,
  title,
  currentAppId,
  items,
}: ScienceCommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const allItems = useMemo<SciencePaletteItem[]>(() => {
    const suiteLinks: SciencePaletteItem[] = SCIENCE_SUITE_APPS.filter(
      (app) => app.id !== currentAppId,
    ).map((app) => ({
      id: `suite-${app.id}`,
      title: app.label,
      subtitle: app.sub,
      group: "Science Suite",
      keywords: `switch lab ${app.label} ${app.sub}`,
      action: () => router.push(app.href),
    }));
    return [...items, ...suiteLinks];
  }, [items, currentAppId, router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    const terms = q.split(/\s+/);
    return allItems.filter((item) => {
      const hay = `${item.title} ${item.subtitle} ${item.group} ${item.keywords ?? ""}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [allItems, query]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-sci-palette-idx="${selectedIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  if (!open) return null;

  const runItem = (item: SciencePaletteItem) => {
    onClose();
    setQuery("");
    setSelectedIndex(0);
    item.action();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (i + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[selectedIndex];
      if (target) runItem(target);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-md" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${title} quick search`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="relative z-10 w-full max-w-xl rounded-2xl border overflow-hidden shadow-2xl"
        style={{
          background: "var(--sci-surface)",
          borderColor: "var(--sci-border-strong)",
          color: "var(--sci-ink)",
        }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: "var(--sci-border)" }}
        >
          <Search size={16} style={{ color: "var(--sci-cyan)" }} className="shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={`Search ${title} modules, presets & labs...`}
            className="flex-1 bg-transparent text-sm focus:outline-none"
            style={{ color: "var(--sci-ink)" }}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedIndex(0);
              }}
              aria-label="Clear search"
              className="p-1 cursor-pointer opacity-60 hover:opacity-100"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="sci-mono text-[10px] px-2 py-1 rounded-md border cursor-pointer"
            style={{
              borderColor: "var(--sci-border)",
              color: "var(--sci-ink-muted)",
            }}
          >
            ESC
          </button>
        </div>

        <div ref={listRef} className="max-h-[54vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div
              className="py-10 text-center text-xs sci-mono"
              style={{ color: "var(--sci-ink-muted)" }}
            >
              No matching views or labs for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-sci-palette-idx={idx}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => runItem(item)}
                  className="w-full text-left flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer"
                  style={
                    active
                      ? {
                          background: "var(--sci-accent-soft)",
                          borderColor: "var(--sci-border-strong)",
                        }
                      : {
                          background: "transparent",
                          borderColor: "transparent",
                        }
                  }
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{item.title}</div>
                    <div
                      className="text-xs truncate"
                      style={{ color: "var(--sci-ink-muted)" }}
                    >
                      {item.subtitle}
                    </div>
                  </div>
                  <span
                    className="sci-mono text-[10px] px-2 py-0.5 rounded-full border shrink-0"
                    style={{
                      borderColor: "var(--sci-border)",
                      color: "var(--sci-ink-muted)",
                    }}
                  >
                    {item.group}
                  </span>
                  {active && <ArrowRight size={13} style={{ color: "var(--sci-cyan)" }} />}
                </button>
              );
            })
          )}
        </div>

        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[11px] sci-mono"
          style={{
            borderColor: "var(--sci-border)",
            background: "var(--sci-surface-alt)",
            color: "var(--sci-ink-muted)",
          }}
        >
          <span className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft size={11} /> Open
            </span>
          </span>
          <span>{filtered.length} results</span>
        </div>
      </div>
    </div>
  );
}
