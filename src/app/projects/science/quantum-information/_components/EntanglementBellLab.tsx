"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";

export function EntanglementBellLab() {
  const [a, setA] = useState(0);
  const [ap, setAp] = useState(90);
  const [b, setB] = useState(45);
  const [bp, setBp] = useState(135);
  const [visibility, setVisibility] = useState(1.0); // Werner state p
  const [experiment, setExperiment] = useState<{ pairs: number; sExp: number; err: number } | null>(null);

  const degToRad = (d: number) => (d * Math.PI) / 180;
  // For singlet/Bell |Φ+⟩: E(x, y) = p * cos(2*(x - y)) in polarization / cos(x - y) in spin-1/2
  const E = (x: number, y: number) => visibility * Math.cos(degToRad(x - y));

  const chsh = useMemo(() => {
    const e1 = E(a, b);
    const e2 = E(a, bp);
    const e3 = E(ap, b);
    const e4 = E(ap, bp);
    const S = Math.abs(e1 - e2 + e3 + e4);
    const concurrence = Math.max(0, (3 * visibility - 1) / 2);
    return { e1, e2, e3, e4, S, concurrence };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, ap, b, bp, visibility]);

  const phaseLabel =
    visibility <= 1 / 3
      ? { text: "Separable (No Entanglement)", color: "#7a8db8" }
      : visibility <= 1 / Math.SQRT2
        ? { text: "Entangled, Bell-Local", color: "#fbbf24" }
        : { text: "Bell-Nonlocal (Violates CHSH)", color: "#00d4ff" };

  const runExperiment = (pairs: number) => {
    const perSetting = Math.max(10, Math.round(pairs / 4));
    const sampleCorr = (thA: number, thB: number) => {
      const exact = E(thA, thB);
      const pSame = 0.5 * (1 + exact);
      let same = 0;
      for (let i = 0; i < perSetting; i++) {
        if (Math.random() < pSame) same++;
      }
      return (2 * same - perSetting) / perSetting;
    };
    const m1 = sampleCorr(a, b);
    const m2 = sampleCorr(a, bp);
    const m3 = sampleCorr(ap, b);
    const m4 = sampleCorr(ap, bp);
    const sExp = Math.abs(m1 - m2 + m3 + m4);
    const varSum =
      (1 - m1 * m1) / perSetting +
      (1 - m2 * m2) / perSetting +
      (1 - m3 * m3) / perSetting +
      (1 - m4 * m4) / perSetting;
    setExperiment({ pairs, sExp, err: Math.sqrt(Math.max(0, varSum)) });
  };

  const tsirelson = 2 * Math.SQRT2;
  const gaugePct = Math.min(100, (chsh.S / tsirelson) * 100);
  const classicalPct = (2 / tsirelson) * 100;

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 03 · Quantum Nonlocality"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Bell Inequality <span className="sci-gradient-text">&amp; CHSH Test</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { setA(0); setAp(90); setB(45); setBp(135); setVisibility(1); setExperiment(null); }}
            className="sci-pill px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Optimal Tsirelson (2√2)
          </button>
          <button
            type="button"
            onClick={() => { setA(0); setAp(0); setB(0); setBp(90); setExperiment(null); }}
            className="sci-pill px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Classical Alignment
          </button>
        </div>
      </div>

      {/* Big Gauge */}
      <div className="sci-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] sci-mono uppercase tracking-wider" style={{ color: "var(--sci-ink-muted)" }}>
              Theoretical CHSH Parameter
            </div>
            <div className="sci-serif text-4xl sm:text-5xl font-bold mt-1 sci-gradient-text">
              S = {chsh.S.toFixed(4)}
            </div>
          </div>
          <div className="text-right space-y-1">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sci-mono border"
              style={{
                borderColor: `${phaseLabel.color}55`,
                color: phaseLabel.color,
                background: `${phaseLabel.color}15`,
              }}
            >
              {chsh.S > 2 && <CheckCircle2 size={13} />}
              {chsh.S > 2 ? "Local Realism Violated!" : "Within Classical Bound ≤ 2"}
            </span>
            <div className="text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
              Werner Region: <span style={{ color: phaseLabel.color }}>{phaseLabel.text}</span>
            </div>
          </div>
        </div>

        <div className="relative h-5 rounded-full overflow-hidden border" style={{ borderColor: "var(--sci-border)", background: "var(--sci-surface-alt)" }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${gaugePct}%`,
              background:
                chsh.S > 2
                  ? "linear-gradient(90deg, #00d4ff 0%, #6366f1 55%, #e879f9 100%)"
                  : "linear-gradient(90deg, #475569, #64748b)",
            }}
          />
          <div
            className="absolute inset-y-0 w-0.5 bg-[#fbbf24]"
            style={{ left: `${classicalPct}%` }}
            title="Classical Bell Bound S = 2"
          />
        </div>
        <div className="flex justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
          <span>0</span>
          <span style={{ color: "#fbbf24" }}>Classical Bound: 2.000</span>
          <span style={{ color: "var(--sci-cyan)" }}>Tsirelson Limit: 2√2 ≈ 2.828</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="sci-card rounded-2xl p-5 space-y-4">
          <h2 className="sci-serif text-lg font-bold">Measurement Angles &amp; Werner Visibility</h2>
          <AngleSlider label="Alice Angle a" value={a} onChange={setA} />
          <AngleSlider label="Alice Angle a′" value={ap} onChange={setAp} />
          <AngleSlider label="Bob Angle b" value={b} onChange={setB} />
          <AngleSlider label="Bob Angle b′" value={bp} onChange={setBp} />
          <div className="h-px my-1" style={{ background: "var(--sci-border)" }} />
          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--sci-ink-soft)" }}>Werner State Visibility p</span>
              <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>
                {visibility.toFixed(2)} (C = {chsh.concurrence.toFixed(2)})
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={visibility}
              onChange={(e) => setVisibility(parseFloat(e.target.value))}
              className="sci-slider w-full"
            />
          </label>
        </div>

        <div className="sci-card rounded-2xl p-5 space-y-4">
          <h2 className="sci-serif text-lg font-bold">Correlators &amp; Photon-Pair Experiment</h2>
          <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-xs">
            <KatexMath tex={String.raw`\rho_W(p) = p\,|\Phi^+\rangle\langle\Phi^+| + \frac{1-p}{4}\,I_4`} displayMode />
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs sci-mono">
            <div className="sci-card-alt rounded-lg p-3 flex justify-between"><span>E(a,b)</span><span>{chsh.e1.toFixed(3)}</span></div>
            <div className="sci-card-alt rounded-lg p-3 flex justify-between"><span>E(a,b′)</span><span>{chsh.e2.toFixed(3)}</span></div>
            <div className="sci-card-alt rounded-lg p-3 flex justify-between"><span>E(a′,b)</span><span>{chsh.e3.toFixed(3)}</span></div>
            <div className="sci-card-alt rounded-lg p-3 flex justify-between"><span>E(a′,b′)</span><span>{chsh.e4.toFixed(3)}</span></div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {[200, 2000, 10000].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => runExperiment(n)}
                className="sci-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Sparkles size={12} />
                Run {n.toLocaleString()} Pairs
              </button>
            ))}
          </div>
          {experiment && (
            <div
              className="rounded-xl border px-4 py-3 text-xs sci-mono flex flex-wrap justify-between gap-2"
              style={{
                background: "var(--sci-accent-soft)",
                borderColor: "var(--sci-border-strong)",
              }}
            >
              <span>Measured ({experiment.pairs.toLocaleString()} pairs):</span>
              <span style={{ color: "var(--sci-cyan)" }}>
                S_exp = {experiment.sExp.toFixed(3)} ± {experiment.err.toFixed(3)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AngleSlider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-xs">
        <span style={{ color: "var(--sci-ink-soft)" }}>{label}</span>
        <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>
          {value}°
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={180}
        step={1}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        className="sci-slider w-full"
      />
    </label>
  );
}
