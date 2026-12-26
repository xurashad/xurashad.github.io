"use client";

import { memo, useState } from "react";

interface EvalGraphProps {
  /** Centipawn evaluations indexed by ply: 0 = initial position, k = after k-th move */
  evals: number[];
  /** Currently inspected ply index (0 = start, notation.length = latest) */
  activePly: number;
  notation: string[];
  onSelectPly: (ply: number) => void;
}

function cpToY(cp: number, h: number, padY: number): number {
  const norm = Math.tanh(cp / 450); // -1..1 (positive = White advantage)
  const mid = h / 2;
  const amp = (h - padY * 2) / 2;
  return mid - norm * amp;
}

function formatEval(cp: number): string {
  if (Math.abs(cp) >= 9000) return cp > 0 ? "+M" : "-M";
  return `${cp >= 0 ? "+" : ""}${(cp / 100).toFixed(1)}`;
}

export const EvalGraph = memo(function EvalGraph({
  evals,
  activePly,
  notation,
  onSelectPly,
}: EvalGraphProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (evals.length < 2) {
    return (
      <div className="h-16 rounded-xl border border-white/10 bg-black/25 flex items-center justify-center text-[10px] font-mono text-slate-400">
        Advantage curve appears after move 1
      </div>
    );
  }

  const w = 320;
  const h = 72;
  const padX = 6;
  const padY = 6;
  const midY = h / 2;
  const innerW = w - padX * 2;
  const lastIdx = evals.length - 1;

  const pts = evals.map((cp, i) => ({
    x: padX + (i / Math.max(1, lastIdx)) * innerW,
    y: cpToY(cp, h, padY),
    cp,
    i,
  }));

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath = `M ${pts[0].x.toFixed(1)} ${midY} ${pts
    .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ")} L ${pts[pts.length - 1].x.toFixed(1)} ${midY} Z`;

  const clampedActive = Math.max(0, Math.min(lastIdx, activePly));
  const activePt = pts[clampedActive];
  const inspectPt = hoverIdx !== null && pts[hoverIdx] ? pts[hoverIdx] : activePt;
  const inspectLabel =
    inspectPt.i === 0
      ? "Start"
      : `${Math.ceil(inspectPt.i / 2)}.${inspectPt.i % 2 === 0 ? "…" : ""} ${notation[inspectPt.i - 1] ?? ""}`;

  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-2 space-y-1">
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-300/80">
        <span>Advantage Graph</span>
        <span className="text-cyan-200">
          {inspectLabel} · <strong>{formatEval(inspectPt.cp)}</strong>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-16 overflow-visible touch-manipulation"
        role="img"
        aria-label="Evaluation advantage graph over move history"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <clipPath id="chess-eval-white-clip">
            <rect x="0" y="0" width={w} height={midY} />
          </clipPath>
          <clipPath id="chess-eval-black-clip">
            <rect x="0" y={midY} width={w} height={h - midY} />
          </clipPath>
        </defs>

        {/* Zero baseline */}
        <line
          x1={padX}
          y1={midY}
          x2={w - padX}
          y2={midY}
          stroke="rgba(148, 163, 184, 0.35)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />

        {/* White advantage fill (above baseline) */}
        <path
          d={areaPath}
          fill="rgba(248, 250, 252, 0.28)"
          clipPath="url(#chess-eval-white-clip)"
        />
        {/* Black advantage fill (below baseline) */}
        <path
          d={areaPath}
          fill="rgba(139, 92, 246, 0.38)"
          clipPath="url(#chess-eval-black-clip)"
        />

        {/* Curve stroke */}
        <path
          d={linePath}
          fill="none"
          stroke="#67e8f9"
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Active ply vertical guide */}
        <line
          x1={activePt.x}
          y1={padY}
          x2={activePt.x}
          y2={h - padY}
          stroke="rgba(251, 191, 36, 0.55)"
          strokeWidth="1"
        />

        {/* Clickable move nodes */}
        {pts.map((p) => {
          const isActive = p.i === clampedActive;
          const isHovered = p.i === hoverIdx;
          return (
            <g
              key={p.i}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(p.i)}
              onClick={() => onSelectPly(p.i)}
            >
              {/* Generous invisible tap target */}
              <circle cx={p.x} cy={p.y} r="9" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isActive ? 4 : isHovered ? 3.5 : pts.length > 30 ? 1.5 : 2.3}
                fill={isActive ? "#fbbf24" : p.cp >= 0 ? "#f8fafc" : "#a78bfa"}
                stroke={isActive ? "#0f172a" : "none"}
                strokeWidth="1"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
});
