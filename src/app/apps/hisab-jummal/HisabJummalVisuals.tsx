"use client";

import React, { useState, memo } from "react";
import { Flame, Globe2, Wind, Droplets, Radar, PieChart } from "lucide-react";
import type {
  LetterElement,
  JummalCalculationResult,
  WordAnalysis,
  AbjadSystem,
} from "./lib/jummalEngine";
import { tafqeet } from "./lib/jummalEngine";

const ELEMENTS_ORDER: LetterElement[] = ["ناري", "ترابي", "هوائي", "مائي"];

const ELEMENT_META: Record<
  LetterElement,
  {
    label: string;
    short: string;
    letters: string;
    colorHex: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    textCls: string;
    bgCls: string;
    borderCls: string;
  }
> = {
  ناري: {
    label: "نارية",
    short: "نار",
    letters: "أ، هـ، ط، م، ف، ش، ذ",
    colorHex: "#ef4444",
    icon: Flame,
    textCls: "text-red-600 dark:text-red-400",
    bgCls: "bg-red-500/12",
    borderCls: "border-red-500/30",
  },
  ترابي: {
    label: "ترابية",
    short: "تراب",
    letters: "ب، و، ي، ن، ص، ت، ض",
    colorHex: "#a66332",
    icon: Globe2,
    textCls: "text-[#7C4A22] dark:text-[#C48B5C]",
    bgCls: "bg-[#8B5A2B]/15",
    borderCls: "border-[#A66332]/35",
  },
  هوائي: {
    label: "هوائية",
    short: "هواء",
    letters: "ج، ز، ك، س، ق، ث، ظ",
    colorHex: "#22c55e",
    icon: Wind,
    textCls: "text-green-600 dark:text-green-400",
    bgCls: "bg-green-500/12",
    borderCls: "border-green-500/30",
  },
  مائي: {
    label: "مائية",
    short: "ماء",
    letters: "د، ح، ل، ع، ر، خ، غ",
    colorHex: "#3b82f6",
    icon: Droplets,
    textCls: "text-blue-600 dark:text-blue-400",
    bgCls: "bg-blue-500/12",
    borderCls: "border-blue-500/30",
  },
};

/* ─── 1. Interactive SVG 4-Elements Radar / Donut Chart ───────────────────── */
export const ElementsRadarDonutChart = memo(function ElementsRadarDonutChart({
  distribution,
  totalLetters,
}: {
  distribution: JummalCalculationResult["elementalDistribution"];
  totalLetters: number;
}) {
  const [chartType, setChartType] = useState<"radar" | "donut">("radar");
  const [activeElem, setActiveElem] = useState<LetterElement | null>(null);

  const maxPct = Math.max(
    25,
    ...ELEMENTS_ORDER.map((e) => distribution[e].percentage)
  );

  // Dominant element
  const dominant = ELEMENTS_ORDER.reduce((best, cur) =>
    distribution[cur].count > distribution[best].count ? cur : best
  );

  // Radar geometry
  const cx = 130;
  const cy = 120;
  const radius = 82;
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // top, right, bottom, left

  const getPoint = (angle: number, ratio: number) => ({
    x: cx + Math.cos(angle) * radius * ratio,
    y: cy + Math.sin(angle) * radius * ratio,
  });

  const radarPolygon = ELEMENTS_ORDER.map((elem, i) => {
    const ratio = maxPct > 0 ? Math.max(0.06, distribution[elem].percentage / maxPct) : 0.06;
    const p = getPoint(angles[i], ratio);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(" ");

  // Donut geometry
  const donutR = 66;
  const donutCirc = 2 * Math.PI * donutR;
  let runningPct = 0;
  const donutSegments = ELEMENTS_ORDER.map((elem) => {
    const pct = totalLetters > 0 ? distribution[elem].percentage : 0;
    const dashLen = (pct / 100) * donutCirc;
    const dashOffset = -(runningPct / 100) * donutCirc;
    runningPct += pct;
    return { elem, pct, dashLen, dashOffset };
  });

  const focusedElem = activeElem ?? (totalLetters > 0 ? dominant : null);
  const focusedMeta = focusedElem ? ELEMENT_META[focusedElem] : null;
  const focusedStats = focusedElem ? distribution[focusedElem] : null;

  return (
    <div className="glass-card p-5 border border-foreground/10 dark:border-white/8 rounded-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground/90">
            مخطط توازن الطبائع الأربعة
          </h3>
          <p className="text-[11px] text-foreground/50">
            انقر أو مرر على أي عنصر لعرض تفصيله الدقيق
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-foreground/[0.05] dark:bg-white/5 border border-foreground/10 dark:border-white/8">
          <button
            type="button"
            onClick={() => setChartType("radar")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] transition-all ${
              chartType === "radar"
                ? "bg-quantum/20 text-quantum shadow-sm"
                : "text-foreground/60 hover:text-foreground"
            }`}
          >
            <Radar size={13} />
            <span>رادار</span>
          </button>
          <button
            type="button"
            onClick={() => setChartType("donut")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] transition-all ${
              chartType === "donut"
                ? "bg-quantum/20 text-quantum shadow-sm"
                : "text-foreground/60 hover:text-foreground"
            }`}
          >
            <PieChart size={13} />
            <span>حلقي</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* SVG Canvas */}
        <div className="md:col-span-6 flex items-center justify-center">
          {chartType === "radar" ? (
            <svg
              viewBox="0 0 260 240"
              className="w-full max-w-[280px] h-auto select-none"
              role="img"
              aria-label="مخطط رادار الطبائع الأربعة"
            >
              {/* Concentric diamond grid rings */}
              {[0.25, 0.5, 0.75, 1].map((scale) => {
                const pts = angles
                  .map((a) => {
                    const p = getPoint(a, scale);
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(" ");
                return (
                  <polygon
                    key={scale}
                    points={pts}
                    fill="none"
                    className="stroke-foreground/12 dark:stroke-white/12"
                    strokeWidth={scale === 1 ? 1.2 : 0.8}
                    strokeDasharray={scale === 1 ? undefined : "3 3"}
                  />
                );
              })}

              {/* Axes */}
              {angles.map((a, i) => {
                const p = getPoint(a, 1);
                return (
                  <line
                    key={i}
                    x1={cx}
                    y1={cy}
                    x2={p.x}
                    y2={p.y}
                    className="stroke-foreground/15 dark:stroke-white/15"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Data polygon */}
              {totalLetters > 0 && (
                <polygon
                  points={radarPolygon}
                  fill="rgba(0, 195, 245, 0.18)"
                  stroke="#00c3f5"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  className="transition-all duration-300"
                />
              )}

              {/* Data vertices + Labels */}
              {ELEMENTS_ORDER.map((elem, i) => {
                const meta = ELEMENT_META[elem];
                const stats = distribution[elem];
                const ratio =
                  maxPct > 0 ? Math.max(0.06, stats.percentage / maxPct) : 0.06;
                const pt = getPoint(angles[i], totalLetters > 0 ? ratio : 0);
                const lbl = getPoint(angles[i], 1.26);
                const isSelected = activeElem === elem;

                return (
                  <g
                    key={elem}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveElem(elem)}
                    onMouseLeave={() => setActiveElem(null)}
                    onClick={() => setActiveElem((p) => (p === elem ? null : elem))}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 7.5 : 5.5}
                      fill={meta.colorHex}
                      stroke="white"
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      className="transition-all duration-200"
                    />
                    <text
                      x={lbl.x}
                      y={lbl.y - 4}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-foreground text-[11px] font-bold"
                    >
                      {meta.short}
                    </text>
                    <text
                      x={lbl.x}
                      y={lbl.y + 10}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={meta.colorHex}
                      className="text-[10px] font-mono font-bold"
                    >
                      {stats.percentage}%
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : (
            <svg
              viewBox="0 0 220 220"
              className="w-full max-w-[230px] h-auto select-none"
              role="img"
              aria-label="مخطط حلقي للطبائع الأربعة"
            >
              <circle
                cx="110"
                cy="110"
                r={donutR}
                fill="none"
                className="stroke-foreground/8 dark:stroke-white/8"
                strokeWidth="22"
              />
              {totalLetters > 0 &&
                donutSegments.map(({ elem, pct, dashLen, dashOffset }) => {
                  if (pct <= 0) return null;
                  const meta = ELEMENT_META[elem];
                  const isSelected = activeElem === elem;
                  return (
                    <circle
                      key={elem}
                      cx="110"
                      cy="110"
                      r={donutR}
                      fill="none"
                      stroke={meta.colorHex}
                      strokeWidth={isSelected ? 28 : 22}
                      strokeDasharray={`${Math.max(0, dashLen)} ${donutCirc}`}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 110 110)"
                      className="cursor-pointer transition-all duration-300"
                      onMouseEnter={() => setActiveElem(elem)}
                      onMouseLeave={() => setActiveElem(null)}
                      onClick={() => setActiveElem((p) => (p === elem ? null : elem))}
                    />
                  );
                })}
              {/* Center readout */}
              <text
                x="110"
                y="102"
                textAnchor="middle"
                className="fill-foreground text-[22px] font-mono font-bold"
              >
                {focusedStats ? `${focusedStats.percentage}%` : "0%"}
              </text>
              <text
                x="110"
                y="122"
                textAnchor="middle"
                className="fill-foreground/60 text-[11px] font-semibold"
              >
                {focusedMeta ? `طبع ${focusedMeta.short}` : "لا توجد حروف"}
              </text>
              <text
                x="110"
                y="138"
                textAnchor="middle"
                className="fill-foreground/45 text-[10px] font-mono"
              >
                {focusedStats ? `${focusedStats.count} / ${totalLetters}` : "—"}
              </text>
            </svg>
          )}
        </div>

        {/* Interactive Legend & Focused Detail */}
        <div className="md:col-span-6 space-y-2.5">
          {ELEMENTS_ORDER.map((elem) => {
            const meta = ELEMENT_META[elem];
            const Icon = meta.icon;
            const stats = distribution[elem];
            const isActive = focusedElem === elem;

            return (
              <button
                key={elem}
                type="button"
                onClick={() => setActiveElem((p) => (p === elem ? null : elem))}
                className={`w-full text-right p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  isActive
                    ? `${meta.bgCls} ${meta.borderCls} ring-1 ring-current/25`
                    : "bg-foreground/[0.03] dark:bg-white/[0.03] border-foreground/10 dark:border-white/8 hover:bg-foreground/[0.06] dark:hover:bg-white/[0.06]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: meta.colorHex }}
                  />
                  <Icon size={15} className={`${meta.textCls} shrink-0`} />
                  <div className="min-w-0">
                    <div className={`text-xs font-bold ${meta.textCls}`}>
                      الحروف {meta.label}
                    </div>
                    <div className="text-[10px] text-foreground/45 font-serif truncate">
                      {meta.letters}
                    </div>
                  </div>
                </div>
                <div className="text-left shrink-0 font-mono">
                  <div className="text-sm font-bold text-foreground/90">
                    {stats.percentage}%
                  </div>
                  <div className="text-[10px] text-foreground/45">
                    {stats.count} حرف
                  </div>
                </div>
              </button>
            );
          })}

          {totalLetters > 0 && focusedMeta && (
            <div className="pt-1 text-[11px] text-foreground/55 font-serif">
              العنصر الغالب في النص:{" "}
              <strong className={ELEMENT_META[dominant].textCls}>
                الطبع {ELEMENT_META[dominant].label} ({distribution[dominant].percentage}%)
              </strong>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

/* ─── 2. Word Contribution Bar Chart ──────────────────────────────────────── */
export const WordContributionChart = memo(function WordContributionChart({
  words,
  totalKabir,
}: {
  words: WordAnalysis[];
  totalKabir: number;
}) {
  if (words.length === 0) return null;

  const maxVal = Math.max(1, ...words.map((w) => w.value));
  const displayWords = words.slice(0, 14);

  return (
    <div className="glass-card p-5 border border-foreground/10 dark:border-white/8 rounded-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-foreground/90">
            مخطط مساهمة الكلمات في المجموع
          </h3>
          <p className="text-[11px] text-foreground/50">
            مقارنة بصرية بين قيمة كل كلمة ونسبتها من إجمالي ({totalKabir.toLocaleString()})
          </p>
        </div>
        {words.length > 14 && (
          <span className="text-[10px] font-mono text-foreground/45">
            أول 14 كلمة من أصل {words.length}
          </span>
        )}
      </div>

      <div className="space-y-2.5 pt-1">
        {displayWords.map((w, idx) => {
          const widthPct = Math.max(3, (w.value / maxVal) * 100);
          return (
            <div key={`${w.word}-${idx}`} className="grid grid-cols-12 items-center gap-2 sm:gap-3">
              <div className="col-span-4 sm:col-span-3 flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-mono text-foreground/40 w-4 shrink-0">
                  {idx + 1}
                </span>
                <span className="text-sm font-serif font-bold text-foreground/90 truncate" title={w.word}>
                  {w.word}
                </span>
              </div>

              <div className="col-span-5 sm:col-span-7">
                <div className="w-full h-5 rounded-lg bg-foreground/[0.06] dark:bg-white/[0.06] overflow-hidden relative">
                  <div
                    className="h-full rounded-lg transition-all duration-500"
                    style={{
                      width: `${widthPct}%`,
                      background:
                        "linear-gradient(270deg, rgba(0,195,245,0.9), rgba(107,143,39,0.75))",
                    }}
                  />
                </div>
              </div>

              <div className="col-span-3 sm:col-span-2 text-left font-mono text-[11px] whitespace-nowrap">
                <span className="font-bold text-quantum">{w.value.toLocaleString()}</span>
                <span className="text-foreground/45 mr-1">({w.percentage}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ─── 3. Side-by-Side Elemental Balance Visual (Comparison Tab) ───────────── */
export const ComparisonElementalVisual = memo(function ComparisonElementalVisual({
  label1,
  result1,
  label2,
  result2,
}: {
  label1: string;
  result1: JummalCalculationResult;
  label2: string;
  result2: JummalCalculationResult;
}) {
  return (
    <div className="glass-card p-5 border border-foreground/10 dark:border-white/8 rounded-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground/90">
          المقارنة البصرية لتوازن الطبائع الأربعة
        </h3>
        <div className="flex items-center gap-4 text-[11px] font-medium">
          <span className="flex items-center gap-1.5 text-quantum">
            <span className="w-2.5 h-2.5 rounded-sm bg-quantum" />
            <span className="font-serif truncate max-w-[120px]">{label1 || "النص الأول"}</span>
          </span>
          <span className="flex items-center gap-1.5 text-olive-600 dark:text-olive-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-olive-400" />
            <span className="font-serif truncate max-w-[120px]">{label2 || "النص الثاني"}</span>
          </span>
        </div>
      </div>

      <div className="space-y-3.5">
        {ELEMENTS_ORDER.map((elem) => {
          const meta = ELEMENT_META[elem];
          const Icon = meta.icon;
          const p1 = result1.elementalDistribution[elem].percentage;
          const p2 = result2.elementalDistribution[elem].percentage;
          const c1 = result1.elementalDistribution[elem].count;
          const c2 = result2.elementalDistribution[elem].count;

          return (
            <div key={elem} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <Icon size={14} className={meta.textCls} />
                  <span className={`font-bold ${meta.textCls}`}>الحروف {meta.label}</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-quantum font-semibold">
                    {p1}% ({c1})
                  </span>
                  <span className="text-foreground/30">مقابل</span>
                  <span className="text-olive-600 dark:text-olive-400 font-semibold">
                    {p2}% ({c2})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 items-center">
                {/* Bar A grows from center to right (in RTL: right edge -> left) */}
                <div className="h-3 rounded-full bg-foreground/[0.06] dark:bg-white/[0.06] overflow-hidden flex justify-start">
                  <div
                    className="h-full rounded-full bg-quantum transition-all duration-500"
                    style={{ width: `${Math.min(100, p1)}%` }}
                  />
                </div>
                {/* Bar B grows opposite direction */}
                <div className="h-3 rounded-full bg-foreground/[0.06] dark:bg-white/[0.06] overflow-hidden flex justify-end">
                  <div
                    className="h-full rounded-full bg-olive-400 transition-all duration-500"
                    style={{ width: `${Math.min(100, p2)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ─── 4. Calligraphy Result Card Exporter (SVG & PNG) ────────────────────── */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTextArabic(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["—"];
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, maxChars - 1) + "…";
  }
  return lines;
}

export function buildCalligraphySVG(
  result: JummalCalculationResult,
  system: AbjadSystem
): string {
  const width = 1080;
  const height = 640;
  const sysLabel = system === "mashriqi" ? "الترتيب المشرقي القياسي" : "الترتيب المغربي";
  const textLines = wrapTextArabic(result.text || "—", 42, 2);
  const tafqeetStr = tafqeet(result.totalKabir);
  const tafqeetLines = wrapTextArabic(tafqeetStr, 54, 2);

  const elemBars = ELEMENTS_ORDER.map((elem, i) => {
    const meta = ELEMENT_META[elem];
    const pct = result.elementalDistribution[elem].percentage;
    const x = 840 - i * 200;
    return `
      <g transform="translate(${x}, 500)">
        <rect x="-165" y="0" width="165" height="44" rx="12" fill="rgba(255,255,255,0.05)" stroke="${meta.colorHex}" stroke-opacity="0.45" />
        <circle cx="-22" cy="22" r="5" fill="${meta.colorHex}" />
        <text x="-34" y="27" text-anchor="end" font-family="'Cairo', 'Amiri', sans-serif" font-size="14" font-weight="700" fill="#e2e8f0">${meta.short}</text>
        <text x="-148" y="27" text-anchor="start" font-family="monospace" font-size="14" font-weight="700" fill="${meta.colorHex}">${pct}%</text>
      </g>
    `;
  }).join("");

  const textSvg = textLines
    .map(
      (line, idx) =>
        `<text x="540" y="${155 + idx * 46}" text-anchor="middle" direction="rtl" font-family="'Amiri', 'Traditional Arabic', 'Cairo', serif" font-size="36" font-weight="700" fill="#f8fafc">«${escapeXml(line)}»</text>`
    )
    .join("");

  const tafqeetSvg = tafqeetLines
    .map(
      (line, idx) =>
        `<text x="540" y="${365 + idx * 28}" text-anchor="middle" direction="rtl" font-family="'Amiri', 'Cairo', serif" font-size="22" fill="#38bdf8">${escapeXml(line)}</text>`
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#07111f"/>
      <stop offset="50%" stop-color="#0b1a2e"/>
      <stop offset="100%" stop-color="#111827"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#e2e8f0"/>
      <stop offset="100%" stop-color="#a3e635"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>
  <rect x="24" y="24" width="${width - 48}" height="${height - 48}" rx="28" fill="none" stroke="rgba(56,189,248,0.28)" stroke-width="2"/>
  <rect x="38" y="38" width="${width - 76}" height="${height - 76}" rx="22" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1" stroke-dasharray="6 6"/>

  <!-- Subtle corner ornaments -->
  <circle cx="56" cy="56" r="5" fill="#38bdf8" opacity="0.6"/>
  <circle cx="${width - 56}" cy="56" r="5" fill="#38bdf8" opacity="0.6"/>
  <circle cx="56" cy="${height - 56}" r="5" fill="#a3e635" opacity="0.6"/>
  <circle cx="${width - 56}" cy="${height - 56}" r="5" fill="#a3e635" opacity="0.6"/>

  <!-- Header -->
  <text x="540" y="84" text-anchor="middle" direction="rtl" font-family="'Cairo', 'Amiri', sans-serif" font-size="18" font-weight="700" fill="#38bdf8">بطاقة حساب الجُمَّل — ${escapeXml(sysLabel)}</text>
  <line x1="280" y1="104" x2="800" y2="104" stroke="url(#goldGrad)" stroke-opacity="0.35" stroke-width="1.5"/>

  <!-- Input phrase -->
  ${textSvg}

  <!-- Total Hero -->
  <text x="540" y="322" text-anchor="middle" font-family="ui-monospace, 'Cascadia Mono', monospace" font-size="92" font-weight="800" fill="#ffffff" letter-spacing="2">${escapeXml(result.totalKabir.toLocaleString("en-US"))}</text>
  ${tafqeetSvg}

  <!-- Secondary metrics strip -->
  <g transform="translate(0, 424)">
    <rect x="140" y="0" width="240" height="54" rx="14" fill="rgba(163,230,53,0.09)" stroke="rgba(163,230,53,0.3)"/>
    <text x="260" y="20" text-anchor="middle" font-family="'Cairo', sans-serif" font-size="12" fill="#cbd5e1">الجُمَّل الصغير</text>
    <text x="260" y="43" text-anchor="middle" font-family="monospace" font-size="20" font-weight="700" fill="#a3e635">${result.totalSaghir}</text>

    <rect x="420" y="0" width="240" height="54" rx="14" fill="rgba(56,189,248,0.09)" stroke="rgba(56,189,248,0.3)"/>
    <text x="540" y="20" text-anchor="middle" font-family="'Cairo', sans-serif" font-size="12" fill="#cbd5e1">الجذر الرقمي</text>
    <text x="540" y="43" text-anchor="middle" font-family="monospace" font-size="20" font-weight="700" fill="#38bdf8">${result.digitalRoot}</text>

    <rect x="700" y="0" width="240" height="54" rx="14" fill="rgba(251,191,36,0.09)" stroke="rgba(251,191,36,0.3)"/>
    <text x="820" y="20" text-anchor="middle" font-family="'Cairo', sans-serif" font-size="12" fill="#cbd5e1">الجُمَّل اللفظي</text>
    <text x="820" y="43" text-anchor="middle" font-family="monospace" font-size="20" font-weight="700" fill="#fbbf24">${escapeXml(result.totalLafzi.toLocaleString("en-US"))}</text>
  </g>

  <!-- Elements strip -->
  ${elemBars}

  <!-- Watermark -->
  <text x="540" y="588" text-anchor="middle" font-family="monospace" font-size="12" fill="rgba(148,163,184,0.6)">Hisab Al-Jummal · xurashad.github.io</text>
</svg>`;
}

export function downloadCalligraphySVG(
  result: JummalCalculationResult,
  system: AbjadSystem
): void {
  const svg = buildCalligraphySVG(result, system);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hisab-jummal-${result.totalKabir}-${Date.now()}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadCalligraphyPNG(
  result: JummalCalculationResult,
  system: AbjadSystem
): Promise<void> {
  const svg = buildCalligraphySVG(result, system);
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG render failed"));
      img.src = svgUrl;
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = 1080 * scale;
    canvas.height = 640 * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, 1080, 640);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!pngBlob) throw new Error("PNG export failed");

    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = `hisab-jummal-${result.totalKabir}-${Date.now()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
