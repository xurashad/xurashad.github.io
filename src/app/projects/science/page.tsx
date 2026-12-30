"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  BookOpen,
  Cpu,
  Database,
  FileText,
  Infinity as InfinityIcon,
  Orbit,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import { CelestialRelic3D } from "@/components/celestial/CelestialRelic3D";
import { WaveDivider } from "@/components/ui";

interface ScienceProjectCard {
  href: string;
  code: string;
  title: string;
  eyebrow: string;
  image: string;
  imageAlt: string;
  icon: LucideIcon;
  variant: "quantum" | "nebula" | "aurora" | "lunar";
  desc: string;
  tags: string[];
  links: Array<{ label: string; href: string; primary?: boolean }>;
}

const SCIENCE_PROJECTS: ScienceProjectCard[] = [
  {
    href: "/projects/science/integrability",
    code: "01",
    title: "Integrability",
    eyebrow: "4d CS · Lax · Solitons",
    image: "/images/projects_backgrounds/integrability.jpg",
    imageAlt:
      "Cosmic translucent spectral plane with intertwined soliton wave ribbons and hyperbolic manifolds",
    icon: InfinityIcon,
    variant: "quantum",
    desc: "Explore complex spectral-plane twist functions and defect sums, verify the su(2) mCYBE and 8×8 XXX/XXZ Yang-Baxter equations, simulate Toda Lax flows, and collide Hirota KdV & Sine-Gordon solitons.",
    tags: ["Twist φ(z)", "Yang-Baxter", "Soliton Waves"],
    links: [
      { label: "Open Lab", href: "/projects/science/integrability", primary: true },
      { label: "Twist Plane", href: "/projects/science/integrability?view=twist" },
      { label: "Lax & YB", href: "/projects/science/integrability?view=lax" },
    ],
  },
  {
    href: "/projects/science/quantum-information",
    code: "02",
    title: "Quantum Information Science",
    eyebrow: "Qubits · Entanglement · QEC",
    image: "/images/projects_backgrounds/quantum-information-science.jpg",
    imageAlt:
      "Glowing crystalline Bloch sphere linked by quantum entanglement filaments in cosmic blue-violet space",
    icon: Cpu,
    variant: "nebula",
    desc: "Manipulate a 3D Bloch sphere with Kraus decoherence channels, compose 2–4 qubit circuits (Bell, GHZ, Grover, Superdense), test the CHSH Bell bound with Werner noise, and decode a distance-3 surface code.",
    tags: ["Bloch Sphere", "Circuit Lab", "Surface Code"],
    links: [
      { label: "Open Lab", href: "/projects/science/quantum-information", primary: true },
      { label: "Circuits", href: "/projects/science/quantum-information?view=circuits" },
      { label: "Bell Test", href: "/projects/science/quantum-information?view=entanglement" },
    ],
  },
  {
    href: "/projects/science/theoretical-physics",
    code: "03",
    title: "Theoretical Physics",
    eyebrow: "Book · GR · QFT · Holography",
    image: "/images/projects_backgrounds/theoretical-physics.jpg",
    imageAlt:
      "Warped spacetime gravitational-lensing horizon bending cyan-gold geodesics inside a Poincaré disk",
    icon: Orbit,
    variant: "aurora",
    desc: "Read the 658-page Foundations of Theoretical Physics treatise (7 parts, 45 chapters) in Light & Dark celestial PDF editions directly in the browser, integrate Schwarzschild geodesics, sculpt the Higgs potential, compare SM vs MSSM RG flow, and drag Ryu-Takayanagi curves with a BTZ horizon.",
    tags: ["QFT & RG Flow", "GR Geodesics", "AdS₃ / CFT₂"],
    links: [
      { label: "Open Lab", href: "/projects/science/theoretical-physics", primary: true },
      { label: "Read Book (658 pp.)", href: "/books/foundations-of-theoretical-physics" },
      { label: "Geodesics", href: "/projects/science/theoretical-physics?view=geodesics" },
    ],
  },
  {
    href: "/projects/science/mathematics",
    code: "04",
    title: "Mathematics",
    eyebrow: "Algebra · Geometry · Analysis",
    image: "/images/projects_backgrounds/mathematics.jpg",
    imageAlt:
      "Symmetric Lie root star lattice, minimal curved surfaces, and conformal spirals in sapphire-violet space",
    icon: Atom,
    variant: "lunar",
    desc: "Inspect rank-2 Lie algebra root lattices (A₂, B₂, C₂, G₂) with Weyl reflections and Dynkin diagrams, orbit 3D surfaces including the Catenoid–Helicoid Bonnet family, probe Riemann ζ(s) zeros, and explore bifurcation & modular cardioids.",
    tags: ["Lie Algebras", "Diff. Geometry", "Riemann ζ(s)"],
    links: [
      { label: "Open Lab", href: "/projects/science/mathematics", primary: true },
      { label: "Root Systems", href: "/projects/science/mathematics?view=lie" },
      { label: "Zeta & Maps", href: "/projects/science/mathematics?view=complex" },
    ],
  },
];

const SUITE_STATS = [
  { value: "4 Labs", label: "Live Focus-Mode Apps", sub: "Integrability · QIS · Physics · Math" },
  { value: "15", label: "Interactive Studios", sub: "Simulators, solvers & plotters" },
  { value: "KaTeX", label: "Exact Formalism", sub: "Equations, invariants & theorems" },
  { value: "100%", label: "Browser-Native", sub: "Canvas 2D, RK4 & linear algebra" },
];

export default function ScienceProjectsPage() {
  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-10 sm:py-14 pb-28">
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2 text-xs font-mono text-foreground/55">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass border border-foreground/12 dark:border-white/12 hover:border-quantum/45 hover:text-quantum transition-colors"
          >
            <ArrowLeft size={12} />
            Projects
          </Link>
          <span className="text-foreground/30">/</span>
          <span className="text-quantum">Science</span>
        </div>

        {/* Cosmic Hero Showcase */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="relative overflow-hidden rounded-3xl border border-quantum/25 bg-[#050818] shadow-[0_24px_80px_rgba(3,7,28,0.42)] mb-10"
        >
          <div className="relative min-h-[320px] sm:min-h-[400px] flex items-end p-6 sm:p-10 lg:p-12">
            <Image
              src="/images/projects_backgrounds/science.jpg"
              alt="Science Projects cosmic geometric manifolds backdrop"
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#040717]/95 via-[#040717]/55 to-[#040717]/18 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#040717]/80 via-transparent to-[#040717]/30 pointer-events-none" />

            <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-quantum/15 backdrop-blur-md border border-quantum/45 text-quantum text-xs font-mono mb-4">
                  <Sparkles size={13} />
                  <span>Live Scientific Suite · 4 Interactive Labs</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-white mb-4 leading-tight">
                  Science <span className="gradient-text-fluor">Projects</span>
                </h1>

                <p className="text-sm sm:text-base text-slate-200/85 leading-relaxed">
                  Four standalone, browser-native interactive laboratories bridging integrable field
                  theories, quantum information science, theoretical physics, and pure mathematics —
                  styled in a unified blue-to-violet cosmic workspace.
                </p>
              </div>

              <div className="hidden sm:flex items-center gap-4 flex-shrink-0">
                <CelestialRelic3D variant="astrolabe" size={88} />
              </div>
            </div>
          </div>

          {/* Stats Footer Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px border-t border-quantum/20 bg-quantum/15">
            {SUITE_STATS.map((stat) => (
              <div
                key={stat.label}
                className="bg-[#070d24]/92 px-4 py-4 sm:px-6 sm:py-5 text-center sm:text-left"
              >
                <div className="font-serif text-2xl sm:text-3xl font-bold text-quantum">
                  {stat.value}
                </div>
                <div className="text-xs font-semibold text-white mt-0.5">{stat.label}</div>
                <div className="text-[11px] font-mono text-slate-300/70 mt-0.5">{stat.sub}</div>
              </div>
            ))}
          </div>
        </motion.section>

        <WaveDivider variant="celestial" />

        {/* 2x2 Project Cards Grid */}
        <section className="mt-10 mb-14">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7">
            {SCIENCE_PROJECTS.map((project, idx) => {
              const Icon = project.icon;
              return (
                <CelestialCard3D
                  key={project.href}
                  variant={project.variant}
                  depth="subtle"
                  fluxBorder
                  delay={idx * 0.06}
                  wrapperClassName="h-full"
                  className="p-5 sm:p-6 h-full flex flex-col relative overflow-hidden group"
                >
                  <Link
                    href={project.href}
                    className="relative w-full aspect-[16/9] rounded-xl overflow-hidden mb-5 border border-quantum/25 bg-[#050818] shadow-inner block celestial-z-1"
                  >
                    <Image
                      src={project.image}
                      alt={project.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#040717]/75 via-[#040717]/10 to-transparent pointer-events-none" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-quantum border border-quantum/40">
                        Project {project.code} · Live
                      </span>
                    </div>
                  </Link>

                  <div className="flex items-center gap-3 mb-3 celestial-z-2">
                    <div className="w-11 h-11 rounded-xl bg-quantum/12 text-quantum flex items-center justify-center border border-quantum/20 group-hover:scale-110 transition-transform duration-300 shrink-0">
                      <Icon size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-widest text-quantum/80">
                        {project.eyebrow}
                      </div>
                      <Link href={project.href} className="hover:opacity-85 transition-opacity">
                        <h2 className="font-serif font-bold text-xl sm:text-2xl text-foreground truncate">
                          {project.title}
                        </h2>
                      </Link>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-foreground/65 leading-relaxed flex-1 mb-4">
                    {project.desc}
                  </p>

                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {project.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-quantum/10 text-quantum border border-quantum/20"
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 mt-auto pt-3 border-t border-foreground/10 dark:border-white/10 relative z-10">
                    {project.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-lg border transition-all duration-200 ${
                          link.primary
                            ? "bg-quantum/15 text-quantum border-quantum/35 hover:bg-quantum/25"
                            : "bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/70 border-foreground/10 dark:border-white/10 hover:border-quantum/40 hover:text-quantum"
                        }`}
                      >
                        <span>{link.label}</span>
                        {link.primary && <ArrowRight size={11} />}
                      </Link>
                    ))}
                  </div>
                </CelestialCard3D>
              );
            })}
          </div>
        </section>

        {/* Explore Live Science Resources */}
        <section className="glass-card border border-quantum/20 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="text-xs font-mono text-quantum/70 tracking-widest uppercase mb-1 flex items-center gap-1.5">
                <Sparkles size={12} /> Companion Site Resources
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-foreground">
                Explore Live Scientific Tools &amp; Archives
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                href: "/apps",
                icon: Atom,
                title: "26 Interactive Apps",
                desc: "Universe Sandbox, Particle Physics, Feynman Diagrams & Fractals.",
              },
              {
                href: "/datasets",
                icon: Database,
                title: "Open Datasets",
                desc: "CC0 particle spectra, 1M primes, and 118 chemical elements.",
              },
              {
                href: "/documents",
                icon: FileText,
                title: "Research Notebooks",
                desc: "JHEP 2025 Mathematica notebooks and physics reference PDFs.",
              },
              {
                href: "/books",
                icon: BookOpen,
                title: "Open Books",
                desc: "658-page Foundations of Theoretical Physics treatise in Light & Dark PDFs.",
              },
            ].map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="p-4 rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.03] dark:bg-white/[0.03] hover:border-quantum/45 hover:bg-quantum/[0.06] transition-all group flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <Icon size={18} className="text-quantum" />
                    <ArrowRight
                      size={14}
                      className="text-foreground/35 group-hover:text-quantum group-hover:translate-x-1 transition-all"
                    />
                  </div>
                  <div className="font-semibold text-sm text-foreground">{link.title}</div>
                  <p className="text-xs text-foreground/55 leading-relaxed">{link.desc}</p>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
