"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { Database, FileText, ArrowRight, Sparkles, Atom, BookOpen } from "lucide-react";
import { WaveDivider } from "@/components/ui";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import { CelestialRelic3D } from "@/components/celestial/CelestialRelic3D";

const RESOURCE_SECTIONS = [
  {
    title: "Datasets",
    desc: "Curated open scientific datasets covering the Standard Model & SUSY particle spectrum, the first 1,000,000 prime numbers, and all 118 chemical elements.",
    href: "/datasets",
    image: "/images/resources_backgrounds/datasets.jpg",
    imageAlt: "Luminous cosmic constellation of particle tracks, prime-number spirals, and crystalline lattice nodes",
    icon: Database,
    accent: "quantum" as const,
    badge: "3 datasets · CC0",
    chips: ["61 Particles & SUSY", "1M Prime Numbers", "118 Elements", "JSON · Python"],
    cta: "Explore Datasets",
  },
  {
    title: "Documents",
    desc: "Research Mathematica notebooks for JHEP 2025 twisted trigonometric sigma models, General Relativity tensor calculators, SU(N) algebras, and coursework PDFs.",
    href: "/documents",
    image: "/images/resources_backgrounds/documents.jpg",
    imageAlt: "Translucent celestial glass manuscript tablets with abstract geometric grids and astrolabe rings",
    icon: FileText,
    accent: "nebula" as const,
    badge: "Notebooks & PDFs",
    chips: ["Integrability (.nb)", "General Relativity", "SU(N) Algebras", "QFT & GR PDFs"],
    cta: "Explore Documents",
  },
  {
    title: "Books",
    desc: "Full-length open-access treatises and monographs, led by the 658-page Foundations of Theoretical Physics in natively compiled Light & Dark celestial PDF editions.",
    href: "/books",
    image: "/images/resources_backgrounds/books.jpg",
    imageAlt: "Floating deep-sapphire and indigo hardcover monographs with glowing cyan-to-violet geometric emblems",
    icon: BookOpen,
    accent: "aurora" as const,
    badge: "1 Treatise · 658 pp.",
    chips: ["Theoretical Physics", "Light & Dark PDFs", "45 Chapters", "BibTeX & LaTeX"],
    cta: "Explore Books",
  },
];

const ACCENT_STYLES = {
  quantum: {
    border: "border-quantum/20 hover:border-quantum/50",
    glow: "group-hover:shadow-[0_0_40px_rgba(0,195,245,0.16)]",
    icon: "bg-quantum/12 text-quantum",
    badge: "bg-quantum/10 text-quantum border-quantum/25",
    chip: "bg-quantum/[0.07] text-foreground/70 border-quantum/20",
    arrow: "text-quantum",
    gradient: "from-quantum/18 via-sky-500/6 to-transparent",
  },
  nebula: {
    border: "border-nebula/25 hover:border-nebula/55",
    glow: "group-hover:shadow-[0_0_40px_rgba(147,51,234,0.18)]",
    icon: "bg-nebula/12 text-nebula-300",
    badge: "bg-nebula/10 text-nebula-300 border-nebula/25",
    chip: "bg-nebula/[0.07] text-foreground/70 border-nebula/20",
    arrow: "text-nebula-300",
    gradient: "from-nebula/18 via-aurora/6 to-transparent",
  },
  aurora: {
    border: "border-aurora/25 hover:border-aurora/55",
    glow: "group-hover:shadow-[0_0_40px_rgba(99,102,241,0.18)]",
    icon: "bg-aurora/12 text-aurora-400",
    badge: "bg-aurora/10 text-aurora-400 border-aurora/25",
    chip: "bg-aurora/[0.07] text-foreground/70 border-aurora/20",
    arrow: "text-aurora-400",
    gradient: "from-aurora/18 via-quantum/6 to-transparent",
  },
};

export default function ResourcesPage() {
  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-16 pb-32">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="mb-12"
        >
          <div className="text-xs font-mono text-aurora-500/80 dark:text-quantum/70 tracking-widest uppercase mb-3">
            {"// Research & Open Archive"}
          </div>
          <h1 className="text-5xl sm:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-fluor">Resources</span>
          </h1>
          <p className="text-foreground/60 dark:text-foreground/55 max-w-2xl leading-relaxed">
            Open scientific data nodes, symbolic Mathematica notebooks, and academic reference
            documents spanning theoretical physics, mathematics, and chemistry.
          </p>

          {/* Summary stats */}
          <div className="flex flex-wrap gap-3 mt-6">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <Database size={12} className="text-quantum" />
              3 Open Datasets
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <Sparkles size={12} className="text-aurora-400" />
              1M+ Data Points
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <FileText size={12} className="text-nebula-300" />
              Notebooks &amp; PDFs
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <BookOpen size={12} className="text-aurora-400" />
              1 Full Treatise (658 pp.)
            </span>
          </div>
        </motion.div>

        <WaveDivider variant="celestial" />

        {/* Subpage Hub Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 mt-8">
          {RESOURCE_SECTIONS.map((section, i) => {
            const Icon = section.icon;
            const ac = ACCENT_STYLES[section.accent];

            return (
              <CelestialCard3D
                key={section.href}
                variant={section.accent}
                depth="dramatic"
                fluxBorder
                cornerSigils
                delay={0.1 + i * 0.12}
                wrapperClassName="h-full"
                className="h-full relative overflow-hidden"
              >
                <Link href={section.href} className="block h-full group p-6 sm:p-7">
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${ac.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`}
                  />

                  <div className="relative z-10 flex flex-col h-full">
                    {/* 16:9 Cosmic Cover Preview */}
                    <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden mb-5 border border-quantum/20 bg-[#050818] shadow-inner celestial-z-1">
                      <Image
                        src={section.image}
                        alt={section.imageAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#040717]/65 via-transparent to-transparent pointer-events-none" />
                    </div>

                    {/* Icon + relic + badge */}
                    <div className="flex items-center justify-between gap-3 mb-6">
                      <div className="flex items-center gap-3 celestial-z-2">
                        <div
                          className={`w-14 h-14 rounded-2xl ${ac.icon} flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}
                        >
                          <Icon size={26} />
                        </div>
                        <CelestialRelic3D
                          variant={
                            section.accent === "quantum"
                              ? "crystal"
                              : section.accent === "nebula"
                                ? "torus"
                                : "astrolabe"
                          }
                          size={44}
                        />
                      </div>
                      <span
                        className={`text-xs font-mono px-3 py-1 rounded-full border celestial-z-1 ${ac.badge}`}
                      >
                        {section.badge}
                      </span>
                    </div>

                    {/* Title */}
                    <h2 className="text-2xl font-serif font-bold mb-3 text-foreground celestial-z-2">
                      {section.title}
                    </h2>

                    {/* Description */}
                    <p className="text-sm text-foreground/60 dark:text-foreground/55 leading-relaxed mb-6">
                      {section.desc}
                    </p>

                    {/* Preview chips */}
                    <div className="flex flex-wrap gap-2 mb-7 celestial-z-1">
                      {section.chips.map((chip) => (
                        <span
                          key={chip}
                          className={`text-[11px] font-mono px-2.5 py-1 rounded-lg border ${ac.chip}`}
                        >
                          {chip}
                        </span>
                      ))}
                    </div>

                    {/* CTA */}
                    <div
                      className={`mt-auto flex items-center gap-2 text-sm font-medium ${ac.arrow} group-hover:gap-3 transition-all duration-300`}
                    >
                      <span>{section.cta}</span>
                      <ArrowRight
                        size={16}
                        className="group-hover:translate-x-1 transition-transform duration-300"
                      />
                    </div>
                  </div>
                </Link>
              </CelestialCard3D>
            );
          })}
        </div>

        {/* Subtle bottom note */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="mt-12 glass p-5 flex items-center gap-3 text-xs font-mono text-foreground/50"
        >
          <Atom size={15} className="text-quantum flex-shrink-0" />
          <span>
            All open datasets are published under CC0; Mathematica notebooks accompany published research and coursework.
          </span>
        </motion.div>
      </div>
    </div>
  );
}
