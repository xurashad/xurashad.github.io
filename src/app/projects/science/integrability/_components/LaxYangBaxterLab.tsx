"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Pause, Play, RotateCcw, ShieldAlert } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";

interface LaxYangBaxterLabProps {
  theme: ScienceSuiteTheme;
}

type CMat = Array<Array<[number, number]>>; // [re, im]

function cMul(a: [number, number], b: [number, number]): [number, number] {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}
function cAdd(a: [number, number], b: [number, number]): [number, number] {
  return [a[0] + b[0], a[1] + b[1]];
}
function cSub(a: [number, number], b: [number, number]): [number, number] {
  return [a[0] - b[0], a[1] - b[1]];
}
function cSin(x: number): [number, number] {
  return [Math.sin(x), 0];
}
function cSinh(x: number): [number, number] {
  return [Math.sinh(x), 0];
}
function matMul(A: CMat, B: CMat): CMat {
  const n = A.length;
  const out: CMat = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => [0, 0] as [number, number]),
  );
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const aik = A[i][k];
      if (aik[0] === 0 && aik[1] === 0) continue;
      for (let j = 0; j < n; j++) {
        const bkj = B[k][j];
        if (bkj[0] === 0 && bkj[1] === 0) continue;
        out[i][j] = cAdd(out[i][j], cMul(aik, bkj));
      }
    }
  }
  return out;
}
function matFrobDiff(A: CMat, B: CMat): number {
  let s = 0;
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < A[i].length; j++) {
      const d = cSub(A[i][j], B[i][j]);
      s += d[0] * d[0] + d[1] * d[1];
    }
  }
  return Math.sqrt(s);
}

// Embed 4x4 2-site R matrix into 8x8 3-site space
function embed12(R: CMat): CMat {
  const out: CMat = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => [0, 0] as [number, number]),
  );
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let ap = 0; ap < 2; ap++)
        for (let bp = 0; bp < 2; bp++)
          for (let c = 0; c < 2; c++) {
            out[a * 4 + b * 2 + c][ap * 4 + bp * 2 + c] = R[a * 2 + b][ap * 2 + bp];
          }
  return out;
}
function embed23(R: CMat): CMat {
  const out: CMat = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => [0, 0] as [number, number]),
  );
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let c = 0; c < 2; c++)
        for (let bp = 0; bp < 2; bp++)
          for (let cp = 0; cp < 2; cp++) {
            out[a * 4 + b * 2 + c][a * 4 + bp * 2 + cp] = R[b * 2 + c][bp * 2 + cp];
          }
  return out;
}
function embed13(R: CMat): CMat {
  const out: CMat = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => [0, 0] as [number, number]),
  );
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let c = 0; c < 2; c++)
        for (let ap = 0; ap < 2; ap++)
          for (let cp = 0; cp < 2; cp++) {
            out[a * 4 + b * 2 + c][ap * 4 + b * 2 + cp] = R[a * 2 + c][ap * 2 + cp];
          }
  return out;
}

function buildRMatrix(kind: "xxx" | "xxz", u: number, eta: number): CMat {
  const zero: [number, number] = [0, 0];
  if (kind === "xxx") {
    const a: [number, number] = [u + eta, 0];
    const b: [number, number] = [u, 0];
    const c: [number, number] = [eta, 0];
    return [
      [a, zero, zero, zero],
      [zero, b, c, zero],
      [zero, c, b, zero],
      [zero, zero, zero, a],
    ];
  }
  // XXZ 6-vertex R-matrix: a = sinh(u + eta), b = sinh(u), c = sinh(eta)
  const a = cSinh(u + eta);
  const b = cSinh(u);
  const c = cSinh(eta);
  return [
    [a, zero, zero, zero],
    [zero, b, c, zero],
    [zero, c, b, zero],
    [zero, zero, zero, a],
  ];
}

// Verify su(2) mCYBE: [RX, RY] - R([RX, Y] + [X, RY]) + c^2 [X, Y] = 0
function verifyMCYBE(mode: "non-split" | "jordanian"): number {
  // Basis (H, E+, E-) with [H, E+] = 2E+, [H, E-] = -2E-, [E+, E-] = H
  const bracket = (x: number[], y: number[]) => [
    x[1] * y[2] - x[2] * y[1],
    2 * (x[0] * y[1] - x[1] * y[0]),
    -2 * (x[0] * y[2] - x[2] * y[0]),
  ];
  const applyR = (x: number[]) =>
    mode === "non-split"
      ? [0, -x[1], x[2]] // Drinfel'd-Jimbo R(H)=0, R(E+)=-E+, R(E-)=E- => c^2 = -1 (or c = i)
      : [x[1], -x[0], 0]; // Triangular / Jordanian R(E+)=H, R(H)=-E+ => c = 0
  // Note: With [RX,RY]-R([RX,Y]+[X,RY]) = -c^2 [X,Y], DJ satisfies with c=i (-c^2 = +1 => LHS = [X,Y])
  const c2Sign = mode === "non-split" ? -1 : 0;
  const basis = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  let maxErr = 0;
  for (const X of basis) {
    for (const Y of basis) {
      const RX = applyR(X);
      const RY = applyR(Y);
      const lhs1 = bracket(RX, RY);
      const sum = bracket(RX, Y).map((v, i) => v + bracket(X, RY)[i]);
      const lhs2 = applyR(sum);
      const rhs = bracket(X, Y).map((v) => -c2Sign * v);
      for (let i = 0; i < 3; i++) {
        maxErr = Math.max(maxErr, Math.abs(lhs1[i] - lhs2[i] - rhs[i]));
      }
    }
  }
  // Just keep cSin referenced nicely in case of future trig extension
  void cSin;
  return maxErr;
}

// Compute real symmetric 3x3 eigenvalues via Jacobi rotations
function eigSym3(M: number[][]): [number, number, number] {
  const A = M.map((r) => [...r]);
  for (let iter = 0; iter < 30; iter++) {
    let p = 0, q = 1;
    let maxVal = Math.abs(A[0][1]);
    if (Math.abs(A[0][2]) > maxVal) { p = 0; q = 2; maxVal = Math.abs(A[0][2]); }
    if (Math.abs(A[1][2]) > maxVal) { p = 1; q = 2; maxVal = Math.abs(A[1][2]); }
    if (maxVal < 1e-12) break;
    const phi = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]);
    const c = Math.cos(phi), s = Math.sin(phi);
    const app = A[p][p], aqq = A[q][q], apq = A[p][q];
    A[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    A[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    A[p][q] = A[q][p] = 0;
    const r = 3 - p - q;
    const arp = A[r][p], arq = A[r][q];
    A[r][p] = A[p][r] = c * arp - s * arq;
    A[r][q] = A[q][r] = s * arp + c * arq;
  }
  const ev = [A[0][0], A[1][1], A[2][2]].sort((a, b) => a - b);
  return [ev[0], ev[1], ev[2]];
}

interface TodaState {
  q: [number, number, number];
  p: [number, number, number];
}

function todaDeriv(s: TodaState, eps: number): TodaState {
  const [q1, q2, q3] = s.q;
  const f12 = Math.exp(q1 - q2);
  const f23 = Math.exp(q2 - q3);
  // Weak harmonic wall + integrability-breaking cubic term proportional to eps
  const brk1 = eps * (q1 * q1 * 0.4 + 0.35 * (q1 - q3));
  const brk2 = eps * (-0.3 * q2 * q2 + 0.25 * (q2 - q1));
  const brk3 = eps * (-0.4 * q3 * q3 - 0.35 * (q1 - q3));
  return {
    q: [s.p[0], s.p[1], s.p[2]],
    p: [-f12 - brk1, f12 - f23 - brk2, f23 - brk3],
  };
}

function rk4Toda(s: TodaState, dt: number, eps: number): TodaState {
  const add = (a: TodaState, b: TodaState, k: number): TodaState => ({
    q: [a.q[0] + b.q[0] * k, a.q[1] + b.q[1] * k, a.q[2] + b.q[2] * k],
    p: [a.p[0] + b.p[0] * k, a.p[1] + b.p[1] * k, a.p[2] + b.p[2] * k],
  });
  const k1 = todaDeriv(s, eps);
  const k2 = todaDeriv(add(s, k1, dt / 2), eps);
  const k3 = todaDeriv(add(s, k2, dt / 2), eps);
  const k4 = todaDeriv(add(s, k3, dt), eps);
  return {
    q: [
      s.q[0] + (dt / 6) * (k1.q[0] + 2 * k2.q[0] + 2 * k3.q[0] + k4.q[0]),
      s.q[1] + (dt / 6) * (k1.q[1] + 2 * k2.q[1] + 2 * k3.q[1] + k4.q[1]),
      s.q[2] + (dt / 6) * (k1.q[2] + 2 * k2.q[2] + 2 * k3.q[2] + k4.q[2]),
    ],
    p: [
      s.p[0] + (dt / 6) * (k1.p[0] + 2 * k2.p[0] + 2 * k3.p[0] + k4.p[0]),
      s.p[1] + (dt / 6) * (k1.p[1] + 2 * k2.p[1] + 2 * k3.p[1] + k4.p[1]),
      s.p[2] + (dt / 6) * (k1.p[2] + 2 * k2.p[2] + 2 * k3.p[2] + k4.p[2]),
    ],
  };
}

function buildTodaL(s: TodaState): number[][] {
  const a1 = 0.5 * Math.exp(0.5 * (s.q[0] - s.q[1]));
  const a2 = 0.5 * Math.exp(0.5 * (s.q[1] - s.q[2]));
  const b1 = -0.5 * s.p[0];
  const b2 = -0.5 * s.p[1];
  const b3 = -0.5 * s.p[2];
  return [
    [b1, a1, 0],
    [a1, b2, a2],
    [0, a2, b3],
  ];
}

const INIT_TODA: TodaState = { q: [-1.4, 0.0, 1.4], p: [1.35, -0.45, -0.9] };

export function LaxYangBaxterLab({ theme }: LaxYangBaxterLabProps) {
  const [tab, setTab] = useState<"yb" | "toda">("yb");
  const [rKind, setRKind] = useState<"xxx" | "xxz">("xxz");
  const [uParam, setUParam] = useState(1.1);
  const [vParam, setVParam] = useState(0.45);
  const [etaParam, setEtaParam] = useState(0.55);

  const [eps, setEps] = useState(0);
  const [running, setRunning] = useState(true);
  const [todaSnapshot, setTodaSnapshot] = useState<{
    t: number;
    eigs: [number, number, number];
    eigs0: [number, number, number];
    q: [number, number, number];
  }>(() => {
    const e0 = eigSym3(buildTodaL(INIT_TODA));
    return { t: 0, eigs: e0, eigs0: e0, q: INIT_TODA.q };
  });

  const simRef = useRef<{
    state: TodaState;
    t: number;
    history: Array<[number, number, number]>;
    eigs0: [number, number, number];
  }>({
    state: INIT_TODA,
    t: 0,
    history: [eigSym3(buildTodaL(INIT_TODA))],
    eigs0: eigSym3(buildTodaL(INIT_TODA)),
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const ybResult = useMemo(() => {
    const R12 = embed12(buildRMatrix(rKind, uParam - vParam, etaParam));
    const R13 = embed13(buildRMatrix(rKind, uParam, etaParam));
    const R23 = embed23(buildRMatrix(rKind, vParam, etaParam));
    const lhs = matMul(matMul(R12, R13), R23);
    const rhs = matMul(matMul(R23, R13), R12);
    const err = matFrobDiff(lhs, rhs);
    const mcybeDJ = verifyMCYBE("non-split");
    const mcybeJ = verifyMCYBE("jordanian");
    return { lhs, err, mcybeDJ, mcybeJ };
  }, [rKind, uParam, vParam, etaParam]);

  const resetToda = () => {
    const e0 = eigSym3(buildTodaL(INIT_TODA));
    simRef.current = { state: INIT_TODA, t: 0, history: [e0], eigs0: e0 };
    setTodaSnapshot({ t: 0, eigs: e0, eigs0: e0, q: INIT_TODA.q });
  };

  useEffect(() => {
    if (tab !== "toda") return;
    let raf = 0;
    let frameCount = 0;

    const tick = () => {
      const sim = simRef.current;
      if (running) {
        for (let i = 0; i < 3; i++) {
          sim.state = rk4Toda(sim.state, 0.012, eps);
          sim.t += 0.012;
        }
        const eigs = eigSym3(buildTodaL(sim.state));
        sim.history.push(eigs);
        if (sim.history.length > 260) sim.history.shift();
        frameCount++;
        if (frameCount % 4 === 0) {
          setTodaSnapshot({
            t: sim.t,
            eigs,
            eigs0: sim.eigs0,
            q: sim.state.q,
          });
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = Math.round(rect.width * dpr);
          canvas.height = Math.round(rect.height * dpr);
          const ctx = canvas.getContext("2d");
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const isDark = theme === "dark";
            ctx.clearRect(0, 0, w, h);

            // Top band: particle positions
            const trackY = h * 0.22;
            ctx.strokeStyle = isDark ? "rgba(148,163,184,0.22)" : "rgba(51,65,85,0.22)";
            ctx.lineWidth = 2 * dpr;
            ctx.beginPath();
            ctx.moveTo(w * 0.08, trackY);
            ctx.lineTo(w * 0.92, trackY);
            ctx.stroke();

            const qColors = ["#00d4ff", "#818cf8", "#e879f9"];
            const mapX = (q: number) => w * 0.5 + (q / 5.5) * (w * 0.4);
            // Springs between particles
            ctx.strokeStyle = isDark ? "rgba(99,102,241,0.55)" : "rgba(79,70,229,0.45)";
            ctx.lineWidth = 1.6 * dpr;
            ctx.beginPath();
            ctx.moveTo(mapX(sim.state.q[0]), trackY);
            ctx.lineTo(mapX(sim.state.q[1]), trackY);
            ctx.lineTo(mapX(sim.state.q[2]), trackY);
            ctx.stroke();

            sim.state.q.forEach((q, i) => {
              const x = mapX(q);
              ctx.beginPath();
              ctx.arc(x, trackY, 10 * dpr, 0, Math.PI * 2);
              ctx.fillStyle = qColors[i];
              ctx.fill();
              ctx.fillStyle = "#040716";
              ctx.font = `bold ${Math.round(10 * dpr)}px "JetBrains Mono", monospace`;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(`q${i + 1}`, x, trackY);
            });

            // Bottom area: Eigenvalue traces
            const plotTop = h * 0.42;
            const plotBot = h * 0.9;
            const plotL = w * 0.08;
            const plotR = w * 0.94;
            ctx.strokeStyle = isDark ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.15)";
            ctx.lineWidth = dpr;
            ctx.strokeRect(plotL, plotTop, plotR - plotL, plotBot - plotTop);

            const all = sim.history.flat();
            const minE = Math.min(...all, -1.2) - 0.15;
            const maxE = Math.max(...all, 1.2) + 0.15;
            const mapEY = (e: number) => plotBot - ((e - minE) / (maxE - minE)) * (plotBot - plotTop);

            // Baseline initial eigenvalues
            ctx.setLineDash([4 * dpr, 4 * dpr]);
            sim.eigs0.forEach((e0, i) => {
              ctx.strokeStyle = `${qColors[i]}55`;
              ctx.beginPath();
              ctx.moveTo(plotL, mapEY(e0));
              ctx.lineTo(plotR, mapEY(e0));
              ctx.stroke();
            });
            ctx.setLineDash([]);

            // History curves
            [0, 1, 2].forEach((k) => {
              ctx.strokeStyle = qColors[k];
              ctx.lineWidth = 2.2 * dpr;
              ctx.beginPath();
              sim.history.forEach((pt, idx) => {
                const x = plotL + (idx / Math.max(1, sim.history.length - 1)) * (plotR - plotL);
                const y = mapEY(pt[k]);
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              });
              ctx.stroke();
            });

            ctx.fillStyle = isDark ? "#b8c7e8" : "#334155";
            ctx.textAlign = "left";
            ctx.font = `${Math.round(11 * dpr)}px "JetBrains Mono", monospace`;
            ctx.fillText(
              eps === 0 ? "Isospectral Flow: dλᵢ/dt = 0 (Conserved)" : `Broken Integrability (ε = ${eps.toFixed(2)}): eigenvalues drift`,
              plotL,
              plotTop - 10 * dpr,
            );
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [tab, running, eps, theme]);

  const maxEntry = Math.max(
    ...ybResult.lhs.flat().map((v) => Math.hypot(v[0], v[1])),
    1e-6,
  );
  const maxDrift = Math.max(
    Math.abs(todaSnapshot.eigs[0] - todaSnapshot.eigs0[0]),
    Math.abs(todaSnapshot.eigs[1] - todaSnapshot.eigs0[1]),
    Math.abs(todaSnapshot.eigs[2] - todaSnapshot.eigs0[2]),
  );

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 02 · Algebraic & Isospectral Integrability"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Lax Pairs <span className="sci-gradient-text">&amp; Yang-Baxter Verifier</span>
          </h1>
        </div>

        <div className="flex gap-1.5 rounded-full border p-1" style={{ borderColor: "var(--sci-border)", background: "var(--sci-surface-alt)" }}>
          <button
            type="button"
            onClick={() => setTab("yb")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              tab === "yb" ? "sci-pill-active" : ""
            }`}
          >
            R-Matrix &amp; QYBE
          </button>
          <button
            type="button"
            onClick={() => setTab("toda")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              tab === "toda" ? "sci-pill-active" : ""
            }`}
          >
            Toda Lax Flow
          </button>
        </div>
      </div>

      {tab === "yb" ? (
        <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
          <div className="sci-card rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="sci-serif text-xl font-bold">8×8 Yang-Baxter Product Heatmap</h2>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRKind("xxx")}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${rKind === "xxx" ? "sci-pill-active" : "sci-pill"}`}
                >
                  XXX (Rational)
                </button>
                <button
                  type="button"
                  onClick={() => setRKind("xxz")}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${rKind === "xxz" ? "sci-pill-active" : "sci-pill"}`}
                >
                  XXZ (Trig.)
                </button>
              </div>
            </div>

            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto">
              <KatexMath
                tex={String.raw`R_{12}(u-v)\,R_{13}(u)\,R_{23}(v) = R_{23}(v)\,R_{13}(u)\,R_{12}(u-v)`}
                displayMode
              />
            </div>

            <div className="grid grid-cols-8 gap-1 aspect-square max-w-[380px] mx-auto">
              {ybResult.lhs.map((row, i) =>
                row.map((val, j) => {
                  const m = Math.hypot(val[0], val[1]);
                  const intensity = Math.min(1, m / maxEntry);
                  return (
                    <div
                      key={`${i}-${j}`}
                      title={`(${i},${j}): ${val[0].toFixed(3)}`}
                      className="rounded-md flex items-center justify-center text-[9px] sci-mono border"
                      style={{
                        borderColor: "var(--sci-border)",
                        background:
                          intensity > 0.001
                            ? `linear-gradient(135deg, rgba(0,212,255,${0.18 + intensity * 0.65}), rgba(168,85,247,${0.12 + intensity * 0.55}))`
                            : "var(--sci-surface-alt)",
                        color: intensity > 0.45 ? "#ffffff" : "var(--sci-ink-muted)",
                      }}
                    >
                      {m > 0.01 ? val[0].toFixed(1) : "·"}
                    </div>
                  );
                }),
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="sci-card rounded-2xl p-5 space-y-4">
              <h2 className="sci-serif text-lg font-bold">Spectral &amp; Anisotropy Controls</h2>
              <SliderRow label="Spectral u" value={uParam} min={-2.0} max={2.0} step={0.05} onChange={setUParam} />
              <SliderRow label="Spectral v" value={vParam} min={-2.0} max={2.0} step={0.05} onChange={setVParam} />
              <SliderRow label={rKind === "xxx" ? "Scale η" : "Anisotropy η"} value={etaParam} min={0.1} max={1.5} step={0.05} onChange={setEtaParam} />
            </div>

            <div className="sci-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#34d399]">
                <CheckCircle2 size={16} />
                <span>Exact Verification Residuals</span>
              </div>
              <div className="space-y-2 text-xs sci-mono">
                <div className="sci-card-alt rounded-lg px-3 py-2 flex justify-between">
                  <span>||LHS − RHS||_F (8×8 QYBE)</span>
                  <span style={{ color: "var(--sci-cyan)" }}>{ybResult.err.toExponential(2)}</span>
                </div>
                <div className="sci-card-alt rounded-lg px-3 py-2 flex justify-between">
                  <span>su(2) mCYBE (non-split c = i)</span>
                  <span style={{ color: "var(--sci-emerald)" }}>{ybResult.mcybeDJ.toExponential(2)}</span>
                </div>
                <div className="sci-card-alt rounded-lg px-3 py-2 flex justify-between">
                  <span>su(2) CYBE (Jordanian c = 0)</span>
                  <span style={{ color: "var(--sci-emerald)" }}>{ybResult.mcybeJ.toExponential(2)}</span>
                </div>
              </div>
            </div>

            {/* Braid Equivalence Graphic */}
            <div className="sci-card rounded-2xl p-5">
              <div className="text-[11px] sci-mono uppercase tracking-wider mb-3" style={{ color: "var(--sci-violet)" }}>
                Reidemeister III · Factorized Scattering
              </div>
              <svg viewBox="0 0 360 110" className="w-full h-auto" aria-label="Yang-Baxter 3-strand scattering equivalence">
                <g fill="none" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M20 95 L130 15" stroke="#00d4ff" />
                  <path d="M20 15 L75 55 L130 95" stroke="#818cf8" />
                  <path d="M75 15 L25 55 L75 95" stroke="#e879f9" />
                  <text x="172" y="60" fill="currentColor" fontSize="22" fontFamily="serif">=</text>
                  <path d="M225 95 L335 15" stroke="#00d4ff" />
                  <path d="M225 15 L280 55 L335 95" stroke="#818cf8" />
                  <path d="M280 15 L330 55 L280 95" stroke="#e879f9" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_330px] gap-6">
          <div className="sci-card rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="sci-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  {running ? <Pause size={12} /> : <Play size={12} />}
                  {running ? "Pause" : "Resume"}
                </button>
                <button
                  type="button"
                  onClick={resetToda}
                  className="sci-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw size={12} />
                  Reset
                </button>
              </div>
              <span className="sci-mono text-xs" style={{ color: "var(--sci-ink-muted)" }}>
                t = {todaSnapshot.t.toFixed(2)}
              </span>
            </div>

            <div className="sci-canvas-box h-[380px] sm:h-[420px]">
              <canvas ref={canvasRef} className="w-full h-full block" />
            </div>
          </div>

          <div className="space-y-4">
            <div className="sci-card rounded-2xl p-5 space-y-4">
              <h2 className="sci-serif text-lg font-bold">Toda Lax Equation</h2>
              <div className="sci-card-alt rounded-xl p-2.5 overflow-x-auto text-sm">
                <KatexMath tex={String.raw`\frac{dL}{dt} = [B, L] \implies \frac{d}{dt}\operatorname{Tr}(L^k) = 0`} displayMode />
              </div>
              <SliderRow
                label="Integrability-Breaking ε"
                value={eps}
                min={0}
                max={0.4}
                step={0.01}
                onChange={setEps}
              />
              <div
                className="rounded-xl border px-3 py-2 text-xs flex items-start gap-2"
                style={{
                  borderColor: eps === 0 ? "rgba(52,211,153,0.4)" : "rgba(251,113,133,0.45)",
                  background: eps === 0 ? "rgba(52,211,153,0.08)" : "rgba(251,113,133,0.08)",
                }}
              >
                {eps === 0 ? (
                  <CheckCircle2 size={14} className="text-[#34d399] shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert size={14} className="text-[#fb7185] shrink-0 mt-0.5" />
                )}
                <span>
                  Max eigenvalue drift: <strong className="sci-mono">{maxDrift.toExponential(2)}</strong>
                </span>
              </div>
            </div>

            <div className="sci-card rounded-2xl p-5 space-y-2.5">
              <h3 className="sci-serif text-base font-bold">Live Eigenvalues of L(t)</h3>
              {["#00d4ff", "#818cf8", "#e879f9"].map((col, i) => (
                <div key={i} className="sci-card-alt rounded-lg px-3 py-2 flex items-center justify-between text-xs sci-mono">
                  <span style={{ color: col }}>λ_{i + 1}(t)</span>
                  <span>{todaSnapshot.eigs[i].toFixed(5)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SliderRow({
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
