"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Download,
  ExternalLink,
  FileCode2,
  Flame,
  Globe2,
  Moon,
  Orbit,
  Quote,
  Sun,
} from "lucide-react";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import type { PhysicsView } from "../TheoreticalPhysicsApp";
import { BookCitePanel } from "./BookCitePanel";
import { BOOK_META, BOOK_PARTS, formatBookPageLabel } from "../_data/bookTocData";

const BOOK_STUDIO_URL = "/books/foundations-of-theoretical-physics";

interface PhysicsOverviewProps {
  theme: ScienceSuiteTheme;
  onNavigate: (view: PhysicsView) => void;
}

const PHYS_LABS: Array<{
  view: PhysicsView;
  code: string;
  title: string;
  desc: string;
  tags: string[];
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    view: "geodesics",
    code: "LAB 01",
    title: "Schwarzschild Geodesics",
    desc: "Integrate photon and massive orbits around a non-rotating black hole with RK4 precision. Compare with the effective potential V_eff(r), photon sphere, ISCO, and redshift factor.",
    tags: ["General Relativity", "Photon Sphere", "ISCO"],
    icon: Orbit,
  },
  {
    view: "qft",
    code: "LAB 02",
    title: "QFT Symmetry Breaking & RG Flow",
    desc: "Sculpt the 3D Mexican-hat potential to witness spontaneous symmetry breaking and Goldstone modes, then compare 1-loop gauge coupling unification in the Standard Model vs MSSM.",
    tags: ["Higgs SSB", "RG Running", "SM vs MSSM"],
    icon: Flame,
  },
  {
    view: "holography",
    code: "LAB 03",
    title: "AdS₃ / CFT₂ & BTZ Holography",
    desc: "Drag boundary intervals on the Poincaré disk to watch exact Ryu-Takayanagi minimal geodesics wrap a BTZ black hole horizon and trigger homology phase transitions.",
    tags: ["Ryu-Takayanagi", "BTZ Horizon", "Entropy"],
    icon: Globe2,
  },
  {
    view: "action",
    code: "LAB 04",
    title: "Stationary Action & Noether",
    desc: "Deform trial paths away from the classical Euler-Lagrange trajectory and verify δS = 0 numerically, paired with a KaTeX catalog of Noether symmetries and conserved currents.",
    tags: ["δS = 0", "Lagrangians", "Noether"],
    icon: Activity,
  },
];

export function PhysicsOverview({ theme, onNavigate }: PhysicsOverviewProps) {
  const isDark = theme === "dark";
  const coverSrc = isDark ? BOOK_META.darkCoverImage : BOOK_META.coverImage;
  const activePdfUrl = isDark ? BOOK_META.darkPdfUrl : BOOK_META.pdfUrl;
  const activeDownload = isDark ? BOOK_META.darkDownloadFilename : BOOK_META.downloadFilename;
  const altDownload = isDark ? BOOK_META.downloadFilename : BOOK_META.darkDownloadFilename;
  const altPdfUrl = isDark ? BOOK_META.pdfUrl : BOOK_META.darkPdfUrl;
  const [citeOpen, setCiteOpen] = useState(false);
  return (
    <div className="space-y-8 sm:space-y-10">
      <section className="sci-card relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[300px] sm:min-h-[360px] flex items-end p-6 sm:p-10">
          <Image
            src="/images/projects_backgrounds/theoretical-physics.jpg"
            alt="Gravitational lensing horizon with luminous cyan-gold geodesics inside a Poincaré holographic disk"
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
              <Orbit size={12} />
              Fundamental Physics Suite · 658-Page Treatise &amp; 4 Interactive Labs
            </span>
            <h1 className="sci-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.06]">
              Theoretical <span className="sci-gradient-text">Physics</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl">
              Read the full 658-page <em>Foundations of Theoretical Physics</em> treatise directly
              in the browser alongside hands-on laboratories spanning curved spacetime geodesics,
              QFT phase transitions and RG flow, AdS₃/CFT₂ holography, and stationary action.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href={BOOK_STUDIO_URL}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110"
                style={{ background: "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)" }}
              >
                <BookOpen size={14} />
                Read Book (658 pp.)
              </Link>
              <button
                type="button"
                onClick={() => onNavigate("geodesics")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/40 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:border-[#00d4ff]/60 transition cursor-pointer"
              >
                Open Geodesic Lab
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("holography")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/40 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:border-[#00d4ff]/60 transition cursor-pointer"
              >
                Explore AdS₃/CFT₂
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Treatise Preview Card */}
      <section className="sci-card rounded-3xl p-5 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr] gap-6 sm:gap-8 items-center">
          <Link
            href={`${BOOK_STUDIO_URL}?edition=${theme}`}
            className="group relative mx-auto md:mx-0 w-full max-w-[260px] aspect-[1224/1584] rounded-2xl overflow-hidden border shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] transition-transform duration-300 hover:-translate-y-1 block"
            style={{ borderColor: "var(--sci-border-strong)" }}
            aria-label={`Open ${BOOK_META.title} Book Studio`}
          >
            <Image
              src={coverSrc}
              alt={`${BOOK_META.title} (${isDark ? "Dark" : "Light"} Celestial Edition) cover by ${BOOK_META.author}`}
              fill
              sizes="260px"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0ea5e9] px-3 py-1 text-[11px] font-semibold text-white shadow">
                <BookOpen size={12} />
                Open Book Studio
              </span>
            </div>
          </Link>

          <div className="space-y-4 min-w-0">
            <div>
              <div
                className="text-[11px] sci-mono uppercase tracking-[0.18em] mb-1.5"
                style={{ color: "var(--sci-cyan)" }}
              >
                {"// Featured Treatise · Live In-Browser PDF Reader"}
              </div>
              <h2 className="sci-serif text-3xl sm:text-4xl font-bold leading-tight">
                {BOOK_META.title}
              </h2>
              <p
                className="text-xs sm:text-sm leading-relaxed mt-2"
                style={{ color: "var(--sci-ink-soft)" }}
              >
                {BOOK_META.subtitle}. Scroll smoothly through all 658 typeset pages in our
                instant native PDF reader with a collapsible 45-chapter Table of Contents,
                natively-compiled Light &amp; Dark celestial editions, and full modular LaTeX
                source included in this repository.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] sci-mono">
              {[
                `${BOOK_META.partsCount} Parts`,
                `${BOOK_META.chaptersCount} Chapters`,
                `${BOOK_META.pageCount} Pages`,
                "Light & Dark Celestial Editions",
                `Updated ${BOOK_META.lastUpdatedLabel}`,
              ].map((stat) => (
                <span
                  key={stat}
                  className="px-2.5 py-1 rounded-full border"
                  style={{
                    background: "var(--sci-accent-soft)",
                    borderColor: "var(--sci-border-strong)",
                    color: "var(--sci-cyan)",
                  }}
                >
                  {stat}
                </span>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <div
                className="text-[10px] sci-mono uppercase tracking-[0.16em]"
                style={{ color: "var(--sci-ink-muted)" }}
              >
                Jump Directly to Any Part:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BOOK_PARTS.map((part) => (
                  <Link
                    key={part.id}
                    href={`${BOOK_STUDIO_URL}?page=${part.pdfPage}`}
                    className="sci-pill inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium"
                    title={`Open ${part.label}: ${part.title} (Book p. ${formatBookPageLabel(part.pdfPage)})`}
                  >
                    <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>
                      {part.label}
                    </span>
                    <span className="opacity-70 sci-mono text-[10px]">
                      p.{formatBookPageLabel(part.pdfPage)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link
                href={`${BOOK_STUDIO_URL}?edition=dark`}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110"
                style={{ background: "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)" }}
              >
                <Moon size={13} />
                Read Dark Edition
                <ArrowRight size={13} />
              </Link>
              <Link
                href={`${BOOK_STUDIO_URL}?edition=light`}
                className="sci-pill inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold"
              >
                <Sun size={13} />
                Read Light Edition
              </Link>
              <a
                href={activePdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sci-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold"
              >
                <ExternalLink size={13} />
                Open PDF
              </a>
              <a
                href={activePdfUrl}
                download={activeDownload}
                className="sci-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold"
              >
                <Download size={13} />
                {isDark ? "Dark PDF" : "Light PDF"}
              </a>
              <a
                href={altPdfUrl}
                download={altDownload}
                className="sci-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold"
              >
                <Download size={13} />
                {isDark ? "Light PDF" : "Dark PDF"}
              </a>
              <button
                type="button"
                onClick={() => setCiteOpen((c) => !c)}
                className={`sci-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold cursor-pointer ${
                  citeOpen ? "sci-pill-active" : ""
                }`}
                aria-expanded={citeOpen}
                title="Show and copy BibTeX citation"
              >
                <Quote size={13} />
                Cite (BibTeX)
              </button>
              <Link
                href="/books"
                className="sci-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold"
              >
                <BookOpen size={13} />
                Books Archive
              </Link>
            </div>

            <BookCitePanel open={citeOpen} onClose={() => setCiteOpen(false)} />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {PHYS_LABS.map((lab) => {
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

      {/* Cross-links to existing site apps & notebooks */}
      <section className="sci-card rounded-2xl p-6 sm:p-8">
        <div className="text-[11px] sci-mono uppercase tracking-[0.18em] mb-1" style={{ color: "var(--sci-cyan)" }}>
          {"// Related Site Tools & Vault"}
        </div>
        <h2 className="sci-serif text-2xl font-bold mb-4">Companion Physics Apps &amp; Notebooks</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { href: "/apps/universe-sandbox", title: "Universe Sandbox", sub: "3D N-Body & 1PN/2.5PN GR" },
            { href: "/apps/feynman-diagram", title: "Feynman Diagrams", sub: "Interactive TikZ & SVG builder" },
            { href: "/apps/particle-physics", title: "Particle Physics", sub: "Standard Model & SUSY explorer" },
            { href: "/documents/metric.nb", title: "GR Metric (.nb)", sub: "Christoffel, Riemann & Einstein", download: true },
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
