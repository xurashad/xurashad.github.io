"use client";

import { useState, useMemo } from "react";
import { Grid3x3, Search, ArrowUpRight } from "lucide-react";
import type { UnicodeBlock } from "./lib/unicodeService";
import { getUnicodePlaneName } from "./lib/unicodeEncoding";

interface PlaneBlockMapProps {
  blocks: UnicodeBlock[];
  blockCounts: Map<string, number>;
  onSelectBlock: (blockName: string) => void;
}

export function PlaneBlockMap({
  blocks,
  blockCounts,
  onSelectBlock,
}: PlaneBlockMapProps) {
  const [selectedPlane, setSelectedPlane] = useState<number | "ALL">("ALL");
  const [filterText, setFilterText] = useState("");

  const planes = useMemo(() => {
    const map = new Map<number, number>();
    for (const b of blocks) {
      const plane = Math.floor(b.startCode / 0x10000);
      map.set(plane, (map.get(plane) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [blocks]);

  const filteredBlocks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return blocks.filter((b) => {
      const plane = Math.floor(b.startCode / 0x10000);
      if (selectedPlane !== "ALL" && plane !== selectedPlane) return false;
      if (q && !b.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [blocks, selectedPlane, filterText]);

  const maxCount = useMemo(() => {
    let max = 1;
    for (const b of filteredBlocks) {
      const c = blockCounts.get(b.name) ?? 0;
      if (c > max) max = c;
    }
    return max;
  }, [filteredBlocks, blockCounts]);

  return (
    <div className="space-y-4">
      <div className="glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground/90 flex items-center gap-2">
              <Grid3x3 size={15} className="text-quantum" />
              Unicode Plane &amp; Block Overview Map
            </h2>
            <p className="text-xs text-foreground/50 mt-0.5">
              Color intensity reflects assigned character density per block. Click any block to open it in the Explorer.
            </p>
          </div>
          <span className="text-xs font-mono text-foreground/50">
            {filteredBlocks.length} blocks
          </span>
        </div>

        {/* Plane selector pills */}
        <div className="flex flex-nowrap overflow-x-auto gap-1.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setSelectedPlane("ALL")}
            className={`shrink-0 px-3 min-h-[38px] rounded-xl text-xs font-mono border transition-all ${
              selectedPlane === "ALL"
                ? "bg-quantum/20 text-quantum border-quantum/40 font-semibold"
                : "bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/65 border-foreground/10 dark:border-white/8 hover:text-foreground"
            }`}
          >
            All Planes ({blocks.length})
          </button>
          {planes.map(([plane, count]) => (
            <button
              key={plane}
              type="button"
              onClick={() => setSelectedPlane(plane)}
              className={`shrink-0 px-3 min-h-[38px] rounded-xl text-xs font-mono border transition-all ${
                selectedPlane === plane
                  ? "bg-quantum/20 text-quantum border-quantum/40 font-semibold"
                  : "bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/65 border-foreground/10 dark:border-white/8 hover:text-foreground"
              }`}
              title={getUnicodePlaneName(plane)}
            >
              P{plane} ({count})
            </button>
          ))}
        </div>

        {/* Filter input */}
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40 pointer-events-none"
          />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter script blocks (e.g. Arabic, Latin, Emoji, Math, CJK)…"
            className="w-full pl-10 pr-4 min-h-[42px] rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 text-xs sm:text-sm text-foreground/85 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/50"
          />
        </div>
      </div>

      {/* Density Heatmap Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
        {filteredBlocks.map((b) => {
          const count = blockCounts.get(b.name) ?? 0;
          const span = b.endCode - b.startCode + 1;
          const density = count > 0 ? Math.max(0.12, Math.log10(count + 1) / Math.log10(maxCount + 1)) : 0;
          const plane = Math.floor(b.startCode / 0x10000);
          const startHex = b.startCode.toString(16).toUpperCase().padStart(4, "0");
          const endHex = b.endCode.toString(16).toUpperCase().padStart(4, "0");

          return (
            <button
              key={b.name}
              type="button"
              onClick={() => onSelectBlock(b.name)}
              className="group text-left p-3 rounded-xl border border-foreground/10 dark:border-white/10 hover:border-quantum/50 transition-all flex flex-col justify-between gap-2 min-h-[88px]"
              style={{
                background:
                  count > 0
                    ? `linear-gradient(135deg, rgba(0, 195, 245, ${(density * 0.24).toFixed(3)}), rgba(107, 143, 39, ${(density * 0.1).toFixed(3)}))`
                    : undefined,
              }}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs font-semibold text-foreground/90 group-hover:text-quantum transition-colors line-clamp-2">
                  {b.name}
                </span>
                <ArrowUpRight
                  size={14}
                  className="text-foreground/30 group-hover:text-quantum shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </div>

              <div className="flex items-end justify-between gap-2 w-full pt-1">
                <div className="text-[10px] font-mono text-foreground/55">
                  P{plane} · U+{startHex}–{endHex}
                </div>
                <div className="text-[10px] font-mono font-bold text-quantum shrink-0">
                  {count.toLocaleString()}/{span.toLocaleString()}
                </div>
              </div>

              {/* Tiny density bar */}
              <div className="w-full h-1.5 rounded-full bg-foreground/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-quantum"
                  style={{ width: `${Math.min(100, Math.round((count / Math.max(1, span)) * 100))}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
