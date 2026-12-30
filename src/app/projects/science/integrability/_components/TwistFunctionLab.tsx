"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Info } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import { TWIST_MODELS, type ComplexPoint, type TwistModelId } from "../_data/integrabilityData";

interface TwistFunctionLabProps {
  theme: ScienceSuiteTheme;
}

interface C {
  re: number;
  im: number;
}

function cAdd(a: C, b: C): C {
  return { re: a.re + b.re, im: a.im + b.im };
}
function cSub(a: C, b: C): C {
  return { re: a.re - b.re, im: a.im - b.im };
}
function cMul(a: C, b: C): C {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}
function cDiv(a: C, b: C): C {
  const den = b.re * b.re + b.im * b.im;
  if (den < 1e-18) return { re: 1e9, im: 0 };
  return { re: (a.re * b.re + a.im * b.im) / den, im: (a.im * b.re - a.re * b.im) / den };
}

function evalTwist(
  z: C,
  modelId: TwistModelId,
  params: { k: number; eta: number; lambda: number; alpha: number; poleA: number; poleB: number },
): C {
  const z2 = cMul(z, z);
  const oneMinusZ2: C = { re: 1 - z2.re, im: -z2.im };
  switch (modelId) {
    case "pcm":
      return cDiv(oneMinusZ2, z2);
    case "pcm-wz": {
      const denom = cSub(z, { re: params.k, im: 0 });
      return cDiv(oneMinusZ2, cMul(denom, denom));
    }
    case "eta": {
      const e2 = params.eta * params.eta;
      const denom = cMul({ re: 1 + e2, im: 0 }, { re: z2.re + e2, im: z2.im });
      return cDiv(oneMinusZ2, denom);
    }
    case "lambda": {
      const p1 = cSub(z, { re: params.lambda, im: 0 });
      const p2 = cSub(z, { re: 1 / Math.max(0.12, params.lambda), im: 0 });
      return cDiv(oneMinusZ2, cMul(p1, p2));
    }
    case "z2-twisted-eta": {
      const num = cMul(z2, oneMinusZ2);
      const r1 = params.eta * params.eta;
      const p1: C = { re: r1 * Math.cos(2 * params.alpha), im: r1 * Math.sin(2 * params.alpha) };
      const r2 = 1 / Math.max(0.08, r1);
      const p2: C = { re: r2 * Math.cos(-2 * params.alpha), im: r2 * Math.sin(-2 * params.alpha) };
      const d1 = cSub(z2, p1);
      const d2 = cSub(z2, p2);
      return cDiv(num, cMul(d1, d2));
    }
    case "coupled-2site": {
      const z1 = cSub(z, { re: -1.1, im: 0 });
      const z2p = cSub(z, { re: 0.0, im: 0 });
      const z3 = cSub(z, { re: 1.15, im: 0 });
      const num = cMul(cMul(z1, z2p), z3);
      const da = cSub(z, { re: params.poleA, im: 0 });
      const db = cSub(z, { re: params.poleB, im: 0 });
      return cDiv(num, cMul(cMul(da, da), cMul(db, db)));
    }
  }
}

interface PoleZeroEntry {
  re: number;
  im: number;
  mult: number;
  kind: "zero" | "pole";
  label: string;
}

function getSpecialPoints(
  modelId: TwistModelId,
  params: { k: number; eta: number; lambda: number; alpha: number; poleA: number; poleB: number },
): PoleZeroEntry[] {
  switch (modelId) {
    case "pcm":
      return [
        { re: 1, im: 0, mult: 1, kind: "zero", label: "+1" },
        { re: -1, im: 0, mult: 1, kind: "zero", label: "−1" },
        { re: 0, im: 0, mult: 2, kind: "pole", label: "0 (×2)" },
      ];
    case "pcm-wz":
      return [
        { re: 1, im: 0, mult: 1, kind: "zero", label: "+1" },
        { re: -1, im: 0, mult: 1, kind: "zero", label: "−1" },
        { re: params.k, im: 0, mult: 2, kind: "pole", label: `k=${params.k.toFixed(2)}` },
      ];
    case "eta":
      return [
        { re: 1, im: 0, mult: 1, kind: "zero", label: "+1" },
        { re: -1, im: 0, mult: 1, kind: "zero", label: "−1" },
        { re: 0, im: params.eta, mult: 1, kind: "pole", label: `+iη` },
        { re: 0, im: -params.eta, mult: 1, kind: "pole", label: `−iη` },
      ];
    case "lambda": {
      const inv = 1 / Math.max(0.12, params.lambda);
      return [
        { re: 1, im: 0, mult: 1, kind: "zero", label: "+1" },
        { re: -1, im: 0, mult: 1, kind: "zero", label: "−1" },
        { re: params.lambda, im: 0, mult: 1, kind: "pole", label: "λ" },
        { re: inv, im: 0, mult: 1, kind: "pole", label: "1/λ" },
      ];
    }
    case "z2-twisted-eta": {
      const s1: C = { re: params.eta * Math.cos(params.alpha), im: params.eta * Math.sin(params.alpha) };
      const r2 = 1 / Math.max(0.22, params.eta);
      const s2: C = { re: r2 * Math.cos(-params.alpha), im: r2 * Math.sin(-params.alpha) };
      return [
        { re: 0, im: 0, mult: 2, kind: "zero", label: "0 (×2)" },
        { re: 1, im: 0, mult: 1, kind: "zero", label: "+1" },
        { re: -1, im: 0, mult: 1, kind: "zero", label: "−1" },
        { re: s1.re, im: s1.im, mult: 1, kind: "pole", label: "p₁" },
        { re: -s1.re, im: -s1.im, mult: 1, kind: "pole", label: "−p₁" },
        { re: s2.re, im: s2.im, mult: 1, kind: "pole", label: "p₂" },
        { re: -s2.re, im: -s2.im, mult: 1, kind: "pole", label: "−p₂" },
      ];
    }
    case "coupled-2site":
      return [
        { re: -1.1, im: 0, mult: 1, kind: "zero", label: "z₁" },
        { re: 0, im: 0, mult: 1, kind: "zero", label: "z₂" },
        { re: 1.15, im: 0, mult: 1, kind: "zero", label: "z₃" },
        { re: params.poleA, im: 0, mult: 2, kind: "pole", label: `a=${params.poleA.toFixed(2)}` },
        { re: params.poleB, im: 0, mult: 2, kind: "pole", label: `b=${params.poleB.toFixed(2)}` },
      ];
  }
}

function estimateResidue(
  pole: C,
  modelId: TwistModelId,
  params: { k: number; eta: number; lambda: number; alpha: number; poleA: number; poleB: number },
): C {
  const r = 0.008;
  const N = 64;
  let sumRe = 0;
  let sumIm = 0;
  for (let i = 0; i < N; i++) {
    const th = (2 * Math.PI * i) / N;
    const dz: C = { re: r * Math.cos(th), im: r * Math.sin(th) };
    const w = evalTwist(cAdd(pole, dz), modelId, params);
    const prod = cMul(w, dz);
    sumRe += prod.re;
    sumIm += prod.im;
  }
  return { re: sumRe / N, im: sumIm / N };
}

// Convert complex phase (arg in [-pi, pi]) to luminous cosmic blue-violet-cyan-orchid palette
function domainColor(val: C, isDark: boolean): [number, number, number] {
  const mag = Math.hypot(val.re, val.im);
  const arg = Math.atan2(val.im, val.re); // -pi .. pi
  const t = (arg + Math.PI) / (2 * Math.PI); // 0..1

  // Smooth periodic blue -> cyan -> indigo -> violet -> orchid -> blue ramp
  const hue = (195 + t * 145) % 360;
  const logMag = Math.log2(1 + mag);
  const contour = 0.5 + 0.5 * Math.cos(Math.log(Math.max(1e-6, mag)) * 4.2);
  const gridFactor = contour > 0.92 ? 1.14 : 1.0;

  const sat = isDark ? 0.82 : 0.72;
  const baseL = isDark
    ? 0.14 + 0.56 * (1 - Math.exp(-logMag * 0.62))
    : 0.90 - 0.52 * (1 - Math.exp(-logMag * 0.68));
  const light = Math.max(0.06, Math.min(0.94, baseL * gridFactor));

  // HSL -> RGB
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0, g = 0, b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

export function TwistFunctionLab({ theme }: TwistFunctionLabProps) {
  const [modelId, setModelId] = useState<TwistModelId>("z2-twisted-eta");
  const [k, setK] = useState(0.38);
  const [eta, setEta] = useState(0.62);
  const [lambda, setLambda] = useState(0.45);
  const [alpha, setAlpha] = useState(0.38);
  const [poleA, setPoleA] = useState(-0.55);
  const [poleB, setPoleB] = useState(0.62);
  const [zoom, setZoom] = useState(2.2);
  const [probe, setProbe] = useState<{ z: ComplexPoint; w: ComplexPoint } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const params = useMemo(
    () => ({ k, eta, lambda, alpha, poleA, poleB }),
    [k, eta, lambda, alpha, poleA, poleB],
  );
  const model = useMemo(
    () => TWIST_MODELS.find((m) => m.id === modelId) ?? TWIST_MODELS[0],
    [modelId],
  );
  const specialPoints = useMemo(() => getSpecialPoints(modelId, params), [modelId, params]);

  const poleResidues = useMemo(() => {
    const poles = specialPoints.filter((p) => p.kind === "pole");
    return poles.map((p) => ({
      ...p,
      res: estimateResidue({ re: p.re, im: p.im }, modelId, params),
    }));
  }, [specialPoints, modelId, params]);

  const defectSum = useMemo(() => {
    return poleResidues.reduce(
      (acc, p) => ({ re: acc.re + p.res.re, im: acc.im + p.res.im }),
      { re: 0, im: 0 },
    );
  }, [poleResidues]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      // Use slightly lower internal sampling for crisp silky-fast domain coloring
      const scale = 0.72;
      const sw = Math.max(120, Math.round(w * scale));
      const sh = Math.max(80, Math.round(h * scale));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const off = document.createElement("canvas");
      off.width = sw;
      off.height = sh;
      const octx = off.getContext("2d");
      if (!octx) return;
      const img = octx.createImageData(sw, sh);
      const data = img.data;

      const aspect = w / h;
      const rangeY = zoom;
      const rangeX = zoom * aspect;
      const isDark = theme === "dark";

      for (let py = 0; py < sh; py++) {
        const im = rangeY * (1 - (2 * py) / (sh - 1));
        for (let px = 0; px < sw; px++) {
          const re = rangeX * ((2 * px) / (sw - 1) - 1);
          const val = evalTwist({ re, im }, modelId, params);
          const [r, g, b] = domainColor(val, isDark);
          const idx = (py * sw + px) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, w, h);

      const toX = (re: number) => ((re / rangeX) * 0.5 + 0.5) * w;
      const toY = (im: number) => (0.5 - (im / rangeY) * 0.5) * h;

      // Real & imaginary axes
      ctx.strokeStyle = isDark ? "rgba(255,255,255,0.28)" : "rgba(15,23,42,0.28)";
      ctx.lineWidth = dpr;
      ctx.beginPath();
      ctx.moveTo(0, toY(0));
      ctx.lineTo(w, toY(0));
      ctx.moveTo(toX(0), 0);
      ctx.lineTo(toX(0), h);
      ctx.stroke();

      // Unit circle |z| = 1
      ctx.strokeStyle = isDark ? "rgba(251,191,36,0.42)" : "rgba(217,119,6,0.48)";
      ctx.setLineDash([5 * dpr, 5 * dpr]);
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), Math.abs(toX(1) - toX(0)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw zeros and poles
      ctx.font = `${Math.round(11 * dpr)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = "middle";
      for (const pt of specialPoints) {
        const px = toX(pt.re);
        const py = toY(pt.im);
        if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;

        if (pt.kind === "zero") {
          ctx.beginPath();
          ctx.arc(px, py, 6 * dpr, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? "rgba(4,7,22,0.75)" : "rgba(255,255,255,0.85)";
          ctx.fill();
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 2.2 * dpr;
          ctx.stroke();
        } else {
          const s = 6 * dpr;
          ctx.beginPath();
          ctx.moveTo(px - s, py - s);
          ctx.lineTo(px + s, py + s);
          ctx.moveTo(px + s, py - s);
          ctx.lineTo(px - s, py + s);
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 2.4 * dpr;
          ctx.stroke();
        }

        ctx.fillStyle = isDark ? "#f8fafc" : "#0f172a";
        ctx.fillText(pt.label, px + 9 * dpr, py - 8 * dpr);
      }
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [modelId, params, specialPoints, theme, zoom]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const aspect = rect.width / rect.height;
    const re = zoom * aspect * (2 * nx - 1);
    const im = zoom * (1 - 2 * ny);
    const w = evalTwist({ re, im }, modelId, params);
    setProbe({ z: { re, im }, w });
  };

  return (
    <div className="space-y-6">
      {/* Header & Model Selector */}
      <div className="sci-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
              {"// Lab 01 · Complex Spectral Curve"}
            </div>
            <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
              Twist Function <span className="sci-gradient-text">&amp; Defect Sum</span>
            </h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TWIST_MODELS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModelId(m.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  m.id === modelId ? "sci-pill-active" : "sci-pill"
                }`}
              >
                {m.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4 items-center pt-1">
          <div className="sci-card-alt rounded-xl p-4 overflow-x-auto">
            <KatexMath tex={model.equationTex} displayMode />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Info size={13} style={{ color: "var(--sci-cyan)" }} />
              <span>{model.name}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--sci-ink-soft)" }}>
              {model.summary}
            </p>
            <div className="flex flex-wrap gap-3 text-[11px] sci-mono pt-1" style={{ color: "var(--sci-ink-muted)" }}>
              <span>Symmetry: {model.symmetry}</span>
              {model.reference && <span style={{ color: "var(--sci-violet)" }}>{model.reference}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split View: Canvas + Controls/Readout */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6">
        <div className="sci-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-[#34d399]" />
                Zeros φ(z) = 0
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#fb7185] font-bold">✕</span>
                Poles (4d CS Defects)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 border-t border-dashed border-[#fbbf24]" />
                |z| = 1
              </span>
            </div>
            <span>Hover plane to probe φ(z)</span>
          </div>

          <div className="sci-canvas-box h-[380px] sm:h-[460px]">
            <canvas
              ref={canvasRef}
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setProbe(null)}
              className="w-full h-full block cursor-crosshair"
            />
            {probe && (
              <div
                className="pointer-events-none absolute bottom-3 left-3 rounded-xl border px-3 py-2 text-[11px] sci-mono backdrop-blur-md"
                style={{
                  background: "color-mix(in srgb, var(--sci-bg) 82%, transparent)",
                  borderColor: "var(--sci-border-strong)",
                }}
              >
                <div>
                  z = {probe.z.re.toFixed(3)} {probe.z.im >= 0 ? "+" : "−"} {Math.abs(probe.z.im).toFixed(3)}i
                </div>
                <div style={{ color: "var(--sci-cyan)" }}>
                  |φ(z)| = {Math.min(9999, Math.hypot(probe.w.re, probe.w.im)).toFixed(3)} · arg ={" "}
                  {((Math.atan2(probe.w.im, probe.w.re) * 180) / Math.PI).toFixed(1)}°
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Parameters + Residue Table */}
        <div className="space-y-4">
          <div className="sci-card rounded-2xl p-5 space-y-4">
            <h2 className="sci-serif text-lg font-bold">Spectral Parameters</h2>

            {modelId === "pcm-wz" && (
              <SliderControl label="WZ Level k" value={k} min={-0.9} max={0.9} step={0.02} onChange={setK} />
            )}
            {(modelId === "eta" || modelId === "z2-twisted-eta") && (
              <SliderControl label="Deformation η" value={eta} min={0.18} max={1.45} step={0.02} onChange={setEta} />
            )}
            {modelId === "z2-twisted-eta" && (
              <SliderControl label="Twist Phase α (rad)" value={alpha} min={0} max={1.57} step={0.02} onChange={setAlpha} />
            )}
            {modelId === "lambda" && (
              <SliderControl label="Deformation λ" value={lambda} min={0.18} max={0.88} step={0.02} onChange={setLambda} />
            )}
            {modelId === "coupled-2site" && (
              <>
                <SliderControl label="Defect Pole a" value={poleA} min={-1.5} max={-0.15} step={0.03} onChange={setPoleA} />
                <SliderControl label="Defect Pole b" value={poleB} min={0.15} max={1.5} step={0.03} onChange={setPoleB} />
              </>
            )}
            <SliderControl label="Spectral Zoom (±Im z)" value={zoom} min={1.2} max={4.0} step={0.1} onChange={setZoom} />
          </div>

          <div className="sci-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="sci-serif text-lg font-bold">Finite Poles &amp; Residues</h2>
              <span className="sci-mono text-[10px]" style={{ color: "var(--sci-violet)" }}>
                K = 1
              </span>
            </div>

            <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
              {poleResidues.map((p, idx) => (
                <div
                  key={`${p.label}-${idx}`}
                  className="sci-card-alt rounded-lg px-3 py-2 flex items-center justify-between text-[11px] sci-mono"
                >
                  <span style={{ color: "var(--sci-rose)" }}>
                    {p.label} ({p.re.toFixed(2)}{p.im >= 0 ? "+" : "−"}{Math.abs(p.im).toFixed(2)}i)
                  </span>
                  <span style={{ color: "var(--sci-ink-soft)" }}>
                    {p.res.re.toFixed(2)}{p.res.im >= 0 ? "+" : "−"}{Math.abs(p.res.im).toFixed(2)}i
                  </span>
                </div>
              ))}
            </div>

            <div
              className="rounded-xl border px-3 py-2.5 text-xs sci-mono flex items-center justify-between"
              style={{
                background: "var(--sci-accent-soft)",
                borderColor: "var(--sci-border-strong)",
              }}
            >
              <span style={{ color: "var(--sci-ink-muted)" }}>Σ finite Res φ</span>
              <span style={{ color: "var(--sci-cyan)" }}>
                {defectSum.re.toFixed(3)} {defectSum.im >= 0 ? "+" : "−"} {Math.abs(defectSum.im).toFixed(3)}i
              </span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
              By Cauchy&apos;s residue theorem on ℂP¹, the sum over all finite poles equals −Res(∞).
              In 4d Chern-Simons theory, poles correspond to surface defects and levels govern the
              Kac-Moody / quantum affine symmetries.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span style={{ color: "var(--sci-ink-soft)" }}>{label}</span>
        <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>
          {value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="sci-slider w-full"
      />
    </label>
  );
}
