"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Atom, FileCode2, Hexagon, Shapes, Sparkles, Waves } from "lucide-react";
import type { MathView } from "../MathematicsApp";

interface MathOverviewProps {
  onNavigate: (view: MathView) => void;
}

const MATH_LABS: Array<{
  view: MathView;
  code: string;
  title: string;
  desc: string;
  tags: string[];
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    view: "lie",
    code: "LAB 01",
    title: "Lie Algebras & Root Systems",
    desc: "Explore rank-2 root lattices (A₂, B₂, C₂, G₂, A₁×A₁), Cartan matrices, Dynkin diagrams, and click any root to trigger live Weyl reflections across its mirror hyperplane.",
    tags: ["A₂ · B₂ · G₂", "Weyl Group", "Dynkin"],
    icon: Hexagon,
  },
  {
    view: "geometry",
    code: "LAB 02",
    title: "Differential Geometry 3D",
    desc: "Orbit 3D parametric manifolds colored by Gaussian curvature K or mean curvature H — including the continuous Catenoid ↔ Helicoid isometric Bonnet deformation.",
    tags: ["Gaussian K", "Bonnet Family", "Minimal Surfaces"],
    icon: Shapes,
  },
  {
    view: "complex",
    code: "LAB 03",
    title: "Riemann Zeta & Conformal Maps",
    desc: "Inspect ζ(σ + it) along the critical line Re(s) = 1/2 with clickable non-trivial zeros and spiral trajectories, then test angle preservation across z², eᶻ, 1/z, and Joukowsky maps.",
    tags: ["Critical Strip", "Zeta Zeros", "Conformal"],
    icon: Sparkles,
  },
  {
    view: "dynamics",
    code: "LAB 04",
    title: "Chaos & Modular Cardioids",
    desc: "Click anywhere on the logistic bifurcation diagram to inspect cobweb dynamics and Lyapunov exponents, or sweep harmonic modular multiplication times-tables on the circle.",
    tags: ["Bifurcation", "Lyapunov", "Cardioids"],
    icon: Waves,
  },
];

export function MathOverview({ onNavigate }: MathOverviewProps) {
  return (
    <div className="space-y-8 sm:space-y-10">
      <section className="sci-card relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[300px] sm:min-h-[360px] flex items-end p-6 sm:p-10">
          <Image
            src="/images/projects_backgrounds/mathematics.jpg"
            alt="Symmetric Lie root star lattice, minimal curved surfaces, and conformal spirals in cosmic blue-violet space"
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
              <Atom size={12} />
              Pure &amp; Applied Mathematics · 4 Interactive Labs
            </span>
            <h1 className="sci-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.06]">
              Mathematical <span className="sci-gradient-text">Structures</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl">
              An interactive visual atlas spanning algebraic Lie symmetry, differential geometry of
              curved surfaces, analytic number theory on the critical strip, and nonlinear dynamical
              systems.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("lie")}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
                style={{ background: "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)" }}
              >
                Explore Lie Root Systems
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("geometry")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/40 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:border-[#00d4ff]/60 transition cursor-pointer"
              >
                3D Differential Geometry
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {MATH_LABS.map((lab) => {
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
        <div className="text-[11px] sci-mono uppercase tracking-[0.18em] mb-1" style={{ color: "var(--sci-cyan)" }}>
          {"// Related Apps & Open Data"}
        </div>
        <h2 className="sci-serif text-2xl font-bold mb-4">Companion Mathematical Tools</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { href: "/apps/fractal-explorer", title: "Fractal Explorer", sub: "10 GPU fractal families & deep zoom" },
            { href: "/apps/graphing-calculator", title: "Graphing Calculator", sub: "Calculus, polar & regression studio" },
            { href: "/apps/sequences", title: "Sequences & Constants", sub: "19 OEIS sequences & π, φ, e, ζ(3)" },
            { href: "/documents/alg_nb/su_n_generators.nb", title: "SU(N) Generators (.nb)", sub: "Structure constants & d-coefficients", download: true },
          ].map((item) =>
            item.download ? (
              <a
                key={item.href}
                href={item.href}
                download
                className="sci-card-alt rounded-xl p-4 hover:border-[var(--sci-border-strong)] transition block"
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FileCode2 size={14} style={{ color: "var(--sci-cyan)" }} />
                  {item.title}
                </div>
                <div className="text-xs mt-1" style={{ color: "var(--sci-ink-muted)" }}>{item.sub}</div>
              </a>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className="sci-card-alt rounded-xl p-4 hover:border-[var(--sci-border-strong)] transition block"
              >
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span>{item.title}</span>
                  <ArrowRight size={13} style={{ color: "var(--sci-cyan)" }} />
                </div>
                <div className="text-xs mt-1" style={{ color: "var(--sci-ink-muted)" }}>{item.sub}</div>
              </Link>
            ),
          )}
        </div>
      </section>
    </div>
  );
}
