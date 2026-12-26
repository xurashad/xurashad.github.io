"use client";

import { useEffect, useMemo, useRef } from "react";
import { ArrowLeftRight, Check, Equal, Sparkles, X } from "lucide-react";
import {
  ALL_PARTICLES,
  FAMILY_COLOURS,
  DEFAULT_COLOUR,
  FORCE_META,
  getLogMassFraction,
  type FundamentalForce,
  type Particle,
} from "../lib/particles";
import { getQuantumNumbersExtra } from "../lib/particlePhysicsExtras";
import { ParticleGlyph } from "./ParticleGlyph";

interface Props {
  particleA: Particle;
  particleB: Particle;
  antimatter: boolean;
  onChangeA: (p: Particle) => void;
  onChangeB: (p: Particle) => void;
  onSwap: () => void;
  onClose: () => void;
}

const ALL_FORCES: FundamentalForce[] = [
  "Strong",
  "Electromagnetic",
  "Weak",
  "Higgs",
  "Gravity",
];

function formatMassRatio(a: Particle, b: Particle): string {
  if (a.massMeV === null || b.massMeV === null) return "Model-dependent";
  if (a.massMeV === 0 && b.massMeV === 0) return "Both massless (0)";
  if (a.massMeV === 0) return `${b.symbol} is massive vs massless ${a.symbol}`;
  if (b.massMeV === 0) return `${a.symbol} is massive vs massless ${b.symbol}`;
  const ratio = a.massMeV / b.massMeV;
  if (ratio >= 1000) return `${a.symbol} ≈ ${Math.round(ratio).toLocaleString()}× heavier`;
  if (ratio >= 1) return `${a.symbol} ≈ ${ratio.toFixed(2)}× heavier`;
  const inv = 1 / ratio;
  if (inv >= 1000) return `${b.symbol} ≈ ${Math.round(inv).toLocaleString()}× heavier`;
  return `${b.symbol} ≈ ${inv.toFixed(2)}× heavier`;
}

function CompareRow({
  label,
  valueA,
  valueB,
  mono = false,
  note,
}: {
  label: string;
  valueA: string;
  valueB: string;
  mono?: boolean;
  note?: string;
}) {
  const isSame = valueA.trim() === valueB.trim();
  return (
    <div
      className={`grid grid-cols-[minmax(95px,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] gap-2 sm:gap-3 items-center px-3 py-2.5 rounded-xl border text-xs transition-colors ${
        isSame
          ? "border-slate-200/80 dark:border-white/8 bg-slate-50/70 dark:bg-white/[0.02]"
          : "border-cyan-500/30 dark:border-quantum/30 bg-cyan-500/[0.06] dark:bg-quantum/[0.06]"
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-white/60">
          {isSame ? (
            <Equal size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-cyan-500 dark:bg-quantum shrink-0" />
          )}
          <span className="truncate">{label}</span>
        </div>
        {note && (
          <div className="text-[10px] font-mono text-slate-400 dark:text-white/40 mt-0.5 truncate">
            {note}
          </div>
        )}
      </div>

      <div
        className={`min-w-0 break-words text-slate-900 dark:text-white/90 ${
          mono ? "font-mono" : ""
        } ${!isSame ? "font-semibold" : ""}`}
      >
        {valueA}
      </div>

      <div
        className={`min-w-0 break-words text-slate-900 dark:text-white/90 ${
          mono ? "font-mono" : ""
        } ${!isSame ? "font-semibold" : ""}`}
      >
        {valueB}
      </div>
    </div>
  );
}

export function ParticleCompareModal({
  particleA,
  particleB,
  antimatter,
  onChangeA,
  onChangeB,
  onSwap,
  onClose,
}: Props) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const groupedOptions = useMemo(() => {
    const groups: { label: string; items: Particle[] }[] = [
      { label: "Standard Model", items: ALL_PARTICLES.filter((p) => p.tab === "standard_model") },
      { label: "Supersymmetry", items: ALL_PARTICLES.filter((p) => p.tab === "supersymmetry") },
      { label: "Hadrons", items: ALL_PARTICLES.filter((p) => p.tab === "hadrons") },
    ];
    return groups;
  }, []);

  const extraA = getQuantumNumbersExtra(particleA);
  const extraB = getQuantumNumbersExtra(particleB);
  const colA = FAMILY_COLOURS[particleA.family] ?? DEFAULT_COLOUR;
  const colB = FAMILY_COLOURS[particleB.family] ?? DEFAULT_COLOUR;

  const massFracA = getLogMassFraction(particleA.massMeV);
  const massFracB = getLogMassFraction(particleB.massMeV);

  const colorLabel = (p: Particle) =>
    p.colorCharge
      ? p.id === "gluon" || p.id === "gluino"
        ? "8-Octet (Color–Anticolor)"
        : "Triplet (R / G / B)"
      : p.quarks
        ? "Color-Neutral (QCD Bag)"
        : "Colorless (Singlet)";

  const rows = [
    {
      label: "Rest Mass",
      valueA: particleA.mass,
      valueB: particleB.mass,
      mono: true,
      note: formatMassRatio(particleA, particleB),
    },
    { label: "Electric Charge", valueA: `${particleA.charge} e`, valueB: `${particleB.charge} e`, mono: true },
    { label: "Spin", valueA: `${particleA.spin} ℏ`, valueB: `${particleB.spin} ℏ`, mono: true },
    { label: "Classification", valueA: particleA.classification, valueB: particleB.classification },
    { label: "Family", valueA: particleA.family, valueB: particleB.family },
    {
      label: "Generation",
      valueA: particleA.generation ? `Gen ${particleA.generation}` : "N/A",
      valueB: particleB.generation ? `Gen ${particleB.generation}` : "N/A",
      mono: true,
    },
    { label: "Color Charge", valueA: colorLabel(particleA), valueB: colorLabel(particleB), mono: true },
    { label: "Weak Isospin T₃", valueA: extraA.weakIsospin, valueB: extraB.weakIsospin, mono: true },
    { label: "Hypercharge Y", valueA: extraA.hypercharge, valueB: extraB.hypercharge, mono: true },
    { label: "Baryon # (B)", valueA: extraA.baryonNumber, valueB: extraB.baryonNumber, mono: true },
    { label: "Lepton # (L)", valueA: extraA.leptonNumber, valueB: extraB.leptonNumber, mono: true },
    { label: "Parity / R-Parity", valueA: extraA.parity, valueB: extraB.parity, mono: true },
    { label: "Mean Lifetime", valueA: particleA.meanLifetime, valueB: particleB.meanLifetime, mono: true },
    {
      label: "Antiparticle",
      valueA: `${particleA.antiparticle} (${particleA.antiparticleSymbol})`,
      valueB: `${particleB.antiparticle} (${particleB.antiparticleSymbol})`,
    },
    { label: "Discovered", valueA: particleA.discovered, valueB: particleB.discovered, mono: true },
  ];

  const diffCount = rows.filter((r) => r.valueA.trim() !== r.valueB.trim()).length;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Side-by-side quantum number comparison"
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-md p-0 sm:p-4"
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] sm:max-h-[88dvh] rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#0a0e1d] border border-slate-200 dark:border-white/12 shadow-2xl flex flex-col overflow-hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02]">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-serif font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles size={16} className="text-cyan-600 dark:text-quantum shrink-0" />
              Quantum Number Comparison
            </h2>
            <p className="text-[11px] font-mono text-slate-500 dark:text-white/50 mt-0.5">
              {diffCount} of {rows.length} quantum properties differ (highlighted in cyan)
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-600 dark:text-white/75 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {/* Particle A & B Selectors + Glyphs */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-center">
            {[
              { p: particleA, col: colA, onChange: onChangeA, label: "Particle A" },
              { p: particleB, col: colB, onChange: onChangeB, label: "Particle B" },
            ].map((slot, idx) => (
              <div
                key={slot.label}
                className={`rounded-2xl border p-3.5 bg-slate-50/80 dark:bg-white/[0.03] ${slot.col.border} ${
                  idx === 1 ? "sm:order-3" : "sm:order-1"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 shrink-0 rounded-xl bg-[#060916] border border-white/10 flex items-center justify-center">
                    <ParticleGlyph
                      particle={slot.p}
                      size={54}
                      antimatter={antimatter}
                      active
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-white/45">
                        {slot.label}
                      </span>
                      <span
                        className="text-sm font-black font-mono"
                        style={{ color: slot.p.hex }}
                      >
                        {slot.p.symbol}
                      </span>
                    </div>
                    <select
                      value={slot.p.id}
                      onChange={(e) => {
                        const found = ALL_PARTICLES.find((x) => x.id === e.target.value);
                        if (found) slot.onChange(found);
                      }}
                      aria-label={`Select ${slot.label}`}
                      className="w-full min-h-[38px] text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0c1124] text-slate-900 dark:text-white px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
                    >
                      {groupedOptions.map((g) => (
                        <optgroup key={g.label} label={g.label}>
                          {g.items.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} ({item.symbol}) — {item.mass}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={onSwap}
              aria-label="Swap particles"
              title="Swap Particle A and Particle B"
              className="sm:order-2 mx-auto min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-white/80 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-quantum transition-colors"
            >
              <ArrowLeftRight size={16} />
            </button>
          </div>

          {/* Log-Scale Mass Visual Comparison Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-slate-600 dark:text-white/60 uppercase tracking-wider">
                Log₁₀ Mass Scale (0.1 eV → 10 TeV)
              </span>
              <span className="text-cyan-700 dark:text-quantum font-semibold">
                {formatMassRatio(particleA, particleB)}
              </span>
            </div>

            {[
              { p: particleA, frac: massFracA },
              { p: particleB, frac: massFracB },
            ].map(({ p, frac }, i) => (
              <div key={`${p.id}-${i}`} className="flex items-center gap-2.5">
                <span
                  className="w-9 text-xs font-mono font-bold shrink-0"
                  style={{ color: p.hex }}
                >
                  {p.symbol}
                </span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width:
                        frac === null
                          ? "55%"
                          : frac === 0
                            ? "4%"
                            : `${Math.max(4, Math.round(frac * 100))}%`,
                      background:
                        frac === null
                          ? `repeating-linear-gradient(90deg, ${p.hex}99 0 6px, transparent 6px 10px)`
                          : `linear-gradient(90deg, ${p.hex}, ${p.accentHex})`,
                    }}
                  />
                </div>
                <span className="w-24 text-right text-[11px] font-mono text-slate-700 dark:text-white/75 shrink-0">
                  {p.mass}
                </span>
              </div>
            ))}
          </div>

          {/* Fundamental Forces Matrix */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] p-3.5 space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-600 dark:text-white/60">
              Fundamental Force Interactions
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {ALL_FORCES.map((f) => {
                const aHas = particleA.forces.includes(f);
                const bHas = particleB.forces.includes(f);
                const meta = FORCE_META[f];
                const same = aHas === bHas;
                return (
                  <div
                    key={f}
                    className={`rounded-lg border p-2 text-center space-y-1.5 ${
                      same
                        ? "border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.02]"
                        : "border-cyan-500/40 dark:border-quantum/40 bg-cyan-500/[0.06] dark:bg-quantum/[0.06]"
                    }`}
                  >
                    <div
                      className="text-[10px] font-mono font-bold truncate"
                      style={{ color: meta.hex }}
                    >
                      {meta.short}
                    </div>
                    <div className="flex items-center justify-center gap-2 text-[10px] font-mono">
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded ${
                          aHas
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-200/70 dark:bg-white/5 text-slate-400"
                        }`}
                      >
                        {aHas ? <Check size={9} /> : "—"} {particleA.symbol}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded ${
                          bHas
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-200/70 dark:bg-white/5 text-slate-400"
                        }`}
                      >
                        {bHas ? <Check size={9} /> : "—"} {particleB.symbol}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quantum Numbers Diff Table */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-[minmax(95px,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] gap-2 sm:gap-3 px-3 text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-white/45">
              <span>Property</span>
              <span style={{ color: particleA.hex }} className="truncate font-bold">
                {particleA.name} ({particleA.symbol})
              </span>
              <span style={{ color: particleB.hex }} className="truncate font-bold">
                {particleB.name} ({particleB.symbol})
              </span>
            </div>

            {rows.map((r) => (
              <CompareRow
                key={r.label}
                label={r.label}
                valueA={r.valueA}
                valueB={r.valueB}
                mono={r.mono}
                note={r.note}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
