"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ExternalLink, FileCode2, GitFork, Infinity as InfinityIcon, Waves } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";
import type { IntegrabilityView } from "../IntegrabilityApp";
import {
  CORE_INTEGRABILITY_EQUATIONS,
  INTEGRABILITY_NOTEBOOKS,
} from "../_data/integrabilityData";

interface IntegrabilityOverviewProps {
  onNavigate: (view: IntegrabilityView) => void;
}

const LAB_CARDS: Array<{
  view: IntegrabilityView;
  code: string;
  title: string;
  desc: string;
  tags: string[];
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    view: "twist",
    code: "LAB 01",
    title: "Twist Function & Spectral Plane",
    desc: "Explore complex domain-coloring of φ(z) across PCM, WZ, η, λ, ℤ₂-twisted η, and coupled 2-site models. Inspect zeros, poles, levels, and the exact defect sum live.",
    tags: ["Domain Coloring", "Defect Sum", "ℤ₂ Twist"],
    icon: InfinityIcon,
  },
  {
    view: "lax",
    code: "LAB 02",
    title: "Lax Pairs & Yang-Baxter Verifier",
    desc: "Numerically verify the su(2) mCYBE and 8×8 XXX/XXZ quantum Yang-Baxter equations, then run a real-time 3-body Toda lattice Lax flow and break integrability on demand.",
    tags: ["mCYBE", "8×8 QYBE", "Toda Flow"],
    icon: GitFork,
  },
  {
    view: "solitons",
    code: "LAB 03",
    title: "Soliton Wave Collisions",
    desc: "Animate exact Hirota tau-function KdV 2- & 3-soliton overtaking collisions and Sine-Gordon kink/antikink/breather bound states with (x,t) spacetime heatmaps.",
    tags: ["KdV Hirota", "Sine-Gordon", "Invariants"],
    icon: Waves,
  },
];

export function IntegrabilityOverview({ onNavigate }: IntegrabilityOverviewProps) {
  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Hero Banner */}
      <section className="sci-card relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[300px] sm:min-h-[360px] flex items-end p-6 sm:p-10">
          <Image
            src="/images/projects_backgrounds/integrability.jpg"
            alt="Cosmic spectral planes, intertwined soliton wave ribbons, and hyperbolic integrable manifolds"
            fill
            priority
            sizes="(max-width: 1440px) 100vw, 1440px"
            className="object-cover"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(180deg, rgba(4,7,22,0.18) 0%, rgba(4,7,22,0.52) 48%, rgba(4,7,22,0.94) 100%)",
            }}
          />

          <div className="relative z-10 max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#00d4ff]/45 bg-[#040716]/70 px-3.5 py-1 text-[11px] sci-mono uppercase tracking-wider text-[#67e8f9] backdrop-blur-md">
              <InfinityIcon size={12} />
              Research Workbench · 3 Interactive Labs
            </span>
            <h1 className="sci-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.06]">
              Integrability &amp; <span className="sci-gradient-text">Exact Solvability</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl">
              An interactive studio rooted in 4d Chern-Simons theory, integrable sigma-model
              deformations, Yang-Baxter R-matrices, isospectral Lax flows, and exact nonlinear
              soliton scattering.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("twist")}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
                style={{ background: "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)" }}
              >
                Launch Twist Function Lab
                <ArrowRight size={14} />
              </button>
              <a
                href="https://doi.org/10.1007/JHEP08(2025)090"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/40 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:border-[#00d4ff]/60 transition"
              >
                JHEP 2025 Paper
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Lab Cards */}
      <section>
        <div className="mb-4">
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Interactive Laboratories"}
          </div>
          <h2 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Explore Three Pillars of Integrability
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {LAB_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.view}
                type="button"
                onClick={() => onNavigate(card.view)}
                className="sci-card group rounded-2xl p-6 text-left flex flex-col h-full transition-all hover:border-[var(--sci-border-strong)] hover:-translate-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between mb-4">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-110"
                    style={{ background: "var(--sci-accent-soft)", color: "var(--sci-cyan)" }}
                  >
                    <Icon size={20} />
                  </span>
                  <span className="sci-mono text-[10px] tracking-widest" style={{ color: "var(--sci-ink-muted)" }}>
                    {card.code}
                  </span>
                </div>
                <h3 className="sci-serif text-xl font-bold mb-2">{card.title}</h3>
                <p className="text-xs sm:text-sm leading-relaxed flex-1 mb-4" style={{ color: "var(--sci-ink-soft)" }}>
                  {card.desc}
                </p>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {card.tags.map((t) => (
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
                  Open Laboratory
                  <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Core Equations */}
      <section className="sci-card rounded-2xl p-6 sm:p-8">
        <div className="text-[11px] sci-mono uppercase tracking-[0.18em] mb-1" style={{ color: "var(--sci-violet)" }}>
          {"// Governing Equations"}
        </div>
        <h2 className="sci-serif text-2xl font-bold mb-5">Fundamental Integrability Identities</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {CORE_INTEGRABILITY_EQUATIONS.map((eq) => (
            <div key={eq.label} className="sci-card-alt rounded-xl p-4 flex flex-col gap-2">
              <div className="text-[11px] sci-mono uppercase tracking-wider" style={{ color: "var(--sci-cyan)" }}>
                {eq.label}
              </div>
              <div className="py-2 text-sm overflow-x-auto">
                <KatexMath tex={eq.tex} displayMode />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
                {eq.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Companion Mathematica Notebooks */}
      <section className="sci-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
              {"// Symbolic Archive"}
            </div>
            <h2 className="sci-serif text-2xl font-bold mt-1">Companion Mathematica Notebooks</h2>
          </div>
          <Link href="/documents" className="sci-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold">
            View All Documents
            <ArrowRight size={12} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {INTEGRABILITY_NOTEBOOKS.map((nb) => (
            <a
              key={nb.file}
              href={nb.href}
              download
              className="sci-card-alt group rounded-xl p-4 flex items-start gap-3 transition hover:border-[var(--sci-border-strong)]"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg mt-0.5"
                style={{ background: "var(--sci-accent-soft)", color: "var(--sci-cyan)" }}
              >
                <FileCode2 size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold truncate">{nb.title}</span>
                  <span className="sci-mono text-[10px] shrink-0" style={{ color: "var(--sci-cyan)" }}>
                    .nb
                  </span>
                </div>
                <p className="text-xs leading-relaxed mt-1" style={{ color: "var(--sci-ink-muted)" }}>
                  {nb.desc}
                </p>
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
