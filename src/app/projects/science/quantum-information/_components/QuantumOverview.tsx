"use client";

import React from "react";
import Image from "next/image";
import { ArrowRight, Cpu, GitBranch, Globe, Share2, ShieldCheck } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";
import type { QuantumView } from "../QuantumInfoApp";

interface QuantumOverviewProps {
  onNavigate: (view: QuantumView) => void;
}

const QIS_LABS: Array<{
  view: QuantumView;
  code: string;
  title: string;
  desc: string;
  tags: string[];
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    view: "bloch",
    code: "LAB 01",
    title: "3D Bloch Sphere & Decoherence",
    desc: "Apply single-qubit unitaries (H, X, Y, Z, S, T, Rx/Ry/Rz) and dial depolarizing, phase-damping, and amplitude-damping Kraus channels to watch the Bloch vector contract inside the sphere.",
    tags: ["Density Matrix", "Kraus Noise", "Purity"],
    icon: Globe,
  },
  {
    view: "circuits",
    code: "LAB 02",
    title: "Quantum Circuit Composer",
    desc: "Compose 2–4 qubit circuits across 8 columns, load Bell, GHZ, W, Grover, Teleportation, or QFT presets, scrub step-by-step, and inspect amplitude phase wheels & entanglement entropy.",
    tags: ["2–4 Qubits", "Grover & QFT", "Shot Sampler"],
    icon: GitBranch,
  },
  {
    view: "entanglement",
    code: "LAB 03",
    title: "Bell Inequality & CHSH Lab",
    desc: "Tune polarization measurement angles to beat the classical bound of 2 and reach the Tsirelson limit 2√2. Add Werner noise and run live Monte Carlo photon-pair experiments.",
    tags: ["CHSH ≤ 2√2", "Werner Noise", "Concurrence"],
    icon: Share2,
  },
  {
    view: "qec",
    code: "LAB 04",
    title: "Quantum Error Correction",
    desc: "Inject Pauli X, Z, or Y errors on the 3-qubit bit/phase-flip codes and a distance-3 surface code. Watch star/plaquette syndromes trigger and run automatic syndrome decoding.",
    tags: ["Surface Code", "Stabilizers", "Syndromes"],
    icon: ShieldCheck,
  },
];

const CORE_FORMULAS = [
  {
    label: "Single-Qubit Density Matrix",
    tex: String.raw`\rho = \frac{1}{2}\left(I + \vec{r}\cdot\vec{\sigma}\right), \quad \operatorname{Tr}(\rho^2) = \frac{1 + |\vec{r}|^2}{2}`,
  },
  {
    label: "Von Neumann Entropy",
    tex: String.raw`S(\rho_A) = -\operatorname{Tr}\!\left(\rho_A \log_2 \rho_A\right), \quad \rho_A = \operatorname{Tr}_B(\rho_{AB})`,
  },
  {
    label: "CHSH Tsirelson Bound",
    tex: String.raw`S = \big|E(a,b) - E(a,b') + E(a',b) + E(a',b')\big| \le 2\sqrt{2}`,
  },
];

export function QuantumOverview({ onNavigate }: QuantumOverviewProps) {
  return (
    <div className="space-y-8 sm:space-y-10">
      <section className="sci-card relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[300px] sm:min-h-[360px] flex items-end p-6 sm:p-10">
          <Image
            src="/images/projects_backgrounds/quantum-information-science.jpg"
            alt="Glowing crystalline Bloch sphere and entangled photonic filaments in cosmic blue-violet space"
            fill
            priority
            sizes="(max-width: 1440px) 100vw, 1440px"
            className="object-cover"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(180deg, rgba(4,7,22,0.16) 0%, rgba(4,7,22,0.52) 48%, rgba(4,7,22,0.94) 100%)",
            }}
          />
          <div className="relative z-10 max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#00d4ff]/45 bg-[#040716]/70 px-3.5 py-1 text-[11px] sci-mono uppercase tracking-wider text-[#67e8f9] backdrop-blur-md">
              <Cpu size={12} />
              Quantum Computing Suite · 4 Interactive Labs
            </span>
            <h1 className="sci-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.06]">
              Quantum <span className="sci-gradient-text">Information Science</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl">
              From geometric qubit control and noisy open-system channels to multi-qubit circuits,
              nonlocal Bell tests, and topological surface-code error correction — all running live
              in your browser.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("bloch")}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
                style={{ background: "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)" }}
              >
                Open Bloch Sphere Lab
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("circuits")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/40 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:border-[#00d4ff]/60 transition cursor-pointer"
              >
                Circuit Composer
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {QIS_LABS.map((lab) => {
          const Icon = lab.icon;
          return (
            <button
              key={lab.view}
              type="button"
              onClick={() => onNavigate(lab.view)}
              className="sci-card group rounded-2xl p-6 text-left flex flex-col h-full transition-all hover:border-[var(--sci-border-strong)] hover:-translate-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between mb-4">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-110"
                  style={{ background: "var(--sci-accent-soft)", color: "var(--sci-cyan)" }}
                >
                  <Icon size={20} />
                </span>
                <span className="sci-mono text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>
                  {lab.code}
                </span>
              </div>
              <h2 className="sci-serif text-xl font-bold mb-2">{lab.title}</h2>
              <p className="text-xs sm:text-sm leading-relaxed flex-1 mb-4" style={{ color: "var(--sci-ink-soft)" }}>
                {lab.desc}
              </p>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {lab.tags.map((t) => (
                  <span
                    key={t}
                    className="sci-mono text-[10px] px-2 py-0.5 rounded-full border"
                    style={{
                      background: "var(--sci-violet-soft)",
                      borderColor: "var(--sci-border)",
                      color: "var(--sci-violet)",
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
              <span className="mt-auto inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--sci-cyan)" }}>
                Enter Lab
                <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          );
        })}
      </section>

      <section className="sci-card rounded-2xl p-6 sm:p-8">
        <div className="text-[11px] sci-mono uppercase tracking-[0.18em] mb-1" style={{ color: "var(--sci-violet)" }}>
          {"// Mathematical Foundations"}
        </div>
        <h2 className="sci-serif text-2xl font-bold mb-5">Core Quantum Information Relations</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {CORE_FORMULAS.map((f) => (
            <div key={f.label} className="sci-card-alt rounded-xl p-4">
              <div className="text-[11px] sci-mono uppercase tracking-wider mb-2" style={{ color: "var(--sci-cyan)" }}>
                {f.label}
              </div>
              <div className="text-sm overflow-x-auto py-1">
                <KatexMath tex={f.tex} displayMode />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
