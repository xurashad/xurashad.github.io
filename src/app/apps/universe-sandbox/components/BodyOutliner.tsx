"use client";

import { memo, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Crosshair, Eye, Layers, Search } from "lucide-react";
import type { CelestialBody } from "../lib/types";

interface BodyOutlinerProps {
  bodies: CelestialBody[];
  selectedBodyId: string | null;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  onSelectBody: (id: string) => void;
  onFocusBody: (id: string) => void;
}

export const BodyOutliner = memo(function BodyOutliner({
  bodies,
  selectedBodyId,
  expanded: controlledExpanded,
  onToggleExpanded,
  onSelectBody,
  onFocusBody,
}: BodyOutlinerProps) {
  const [internalExpanded, setInternalExpanded] = useState(true);
  const expanded = controlledExpanded ?? internalExpanded;
  const toggleExpanded = onToggleExpanded ?? (() => setInternalExpanded((v) => !v));
  const [query, setQuery] = useState("");

  const alive = useMemo(
    () =>
      bodies.filter(
        (b) =>
          b.alive &&
          !(b.name.includes("Star-") && bodies.length > 40),
      ),
    [bodies],
  );

  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return alive
        .filter((b) => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q))
        .map((b) => ({ body: b, depth: 0 }));
    }

    const byParent = new Map<string, CelestialBody[]>();
    const roots: CelestialBody[] = [];
    const aliveSet = new Set(alive.map((b) => b.id));

    for (const b of alive) {
      if (b.parentId && aliveSet.has(b.parentId) && b.parentId !== b.id) {
        const list = byParent.get(b.parentId) ?? [];
        list.push(b);
        byParent.set(b.parentId, list);
      } else {
        roots.push(b);
      }
    }

    const flat: { body: CelestialBody; depth: number }[] = [];
    const visit = (node: CelestialBody, depth: number) => {
      flat.push({ body: node, depth });
      const children = byParent.get(node.id) ?? [];
      for (const c of children) {
        if (depth < 3) visit(c, depth + 1);
      }
    };
    for (const r of roots) visit(r, 0);
    return flat;
  }, [alive, query]);

  return (
    <div
      className={`absolute left-2 top-11 md:left-16 md:top-auto md:bottom-3 z-20 us-glass rounded-2xl overflow-hidden text-xs pointer-events-auto transition-all ${
        expanded ? "w-[calc(100vw-1rem)] max-w-xs md:w-72" : "w-auto md:w-72"
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={toggleExpanded}
        className="w-full px-3 py-1.5 md:py-2 flex items-center justify-between gap-2 bg-white/[0.03] hover:bg-white/[0.06] border-b border-slate-500/20 cursor-pointer"
      >
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-200">
          <Layers size={12} className="text-cyan-300" />
          <span className="md:hidden">{expanded ? `Outliner (${alive.length})` : `Bodies (${alive.length})`}</span>
          <span className="hidden md:inline">System Outliner ({alive.length})</span>
        </div>
        {expanded ? <ChevronDown size={13} className="text-slate-400" /> : <ChevronUp size={13} className="text-slate-400" />}
      </button>

      {expanded && (
        <div className="p-2 space-y-1.5">
          {alive.length > 6 && (
            <div className="relative">
              <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter bodies…"
                className="w-full pl-6 pr-2 py-1 rounded-lg bg-slate-900/80 border border-slate-500/25 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
              />
            </div>
          )}

          <div className="max-h-[38dvh] md:max-h-44 overflow-y-auto us-scroll space-y-0.5 pr-0.5">
            {ordered.map(({ body, depth }) => {
              const selected = body.id === selectedBodyId;
              return (
                <div
                  key={body.id}
                  onClick={() => onSelectBody(body.id)}
                  onDoubleClick={() => onFocusBody(body.id)}
                  style={{ paddingLeft: `${8 + depth * 12}px` }}
                  className={`pr-1.5 py-1 rounded-lg flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? "bg-cyan-500/20 border border-cyan-400/45 text-cyan-100"
                      : "border border-transparent text-slate-300 hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: body.colorHex }}
                    />
                    <span className="truncate text-[11px] font-medium">{body.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[9px] font-mono text-slate-400">
                      {body.temperatureK > 1000
                        ? `${Math.round(body.temperatureK)}K`
                        : `${Math.round(body.climate.meanTempK - 273.15)}°C`}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectBody(body.id);
                        onFocusBody(body.id);
                      }}
                      title={`Focus camera on ${body.name}`}
                      className="p-0.5 rounded text-slate-400 hover:text-cyan-200 hover:bg-white/10 cursor-pointer"
                    >
                      {selected ? <Eye size={11} className="text-cyan-300" /> : <Crosshair size={11} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
