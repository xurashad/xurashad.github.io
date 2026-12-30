"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Atom, Compass, Sparkles, Scissors } from "lucide-react";
import { WaveDivider } from "@/components/ui";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import { CelestialRelic3D } from "@/components/celestial/CelestialRelic3D";

export default function ProjectsPage() {
  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-12 sm:py-16 pb-28 sm:pb-32">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="mb-10 sm:mb-12"
        >
          <div className="text-xs font-mono text-aurora-500/80 dark:text-quantum/70 tracking-widest uppercase mb-3">
            {"// Research & Cultural Heritage"}
          </div>
          <h1 className="text-4xl sm:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-fluor">Projects</span>
          </h1>
          <p className="text-foreground/60 dark:text-foreground/55 max-w-2xl leading-relaxed text-sm sm:text-base">
            Focused long-term initiatives bridging theoretical physics research and living
            Palestinian cultural preservation — crafted with dedicated visual identities and
            interactive browser-native tooling.
          </p>

          <div className="flex flex-wrap gap-2.5 sm:gap-3 mt-6">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <Compass size={12} className="text-quantum" />
              2 Dedicated Tracks
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <Scissors size={12} className="text-[#C83743] dark:text-[#E85B66]" />
              3 Live Palestine Heritage Apps
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <Atom size={12} className="text-quantum" />
              4 Live Science Labs
            </span>
          </div>
        </motion.div>

        <WaveDivider variant="celestial" />

        {/* Two Thematic Project Track Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mt-8">
          {/* 1. Science (Coming Soon — Cosmic Celestial Blue-Violet) */}
          <CelestialCard3D
            variant="quantum"
            depth="dramatic"
            fluxBorder
            cornerSigils
            delay={0.08}
            wrapperClassName="h-full"
            className="h-full relative overflow-hidden"
          >
            <Link href="/projects/science" className="flex flex-col h-full group p-5 sm:p-7">
              <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden mb-6 border border-quantum/25 bg-[#050818] shadow-inner celestial-z-1">
                <Image
                  src="/images/projects_backgrounds/science.jpg"
                  alt="Science Projects — cosmic integrable manifolds and quantum waves"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                  className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050818]/80 via-[#050818]/15 to-transparent pointer-events-none" />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-3 py-1 rounded-full bg-black/65 backdrop-blur-md text-quantum border border-quantum/40">
                    <Sparkles size={11} />
                    Live · 4 Interactive Labs
                  </span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/80">
                    Integrability · Quantum Info · Physics · Math
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 mb-4 celestial-z-2">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-quantum/12 text-quantum flex items-center justify-center group-hover:scale-110 transition-transform duration-300 border border-quantum/20">
                    <Atom size={24} />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-widest text-quantum/80">
                      Track 01
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-serif font-bold text-foreground">
                      Science
                    </h2>
                  </div>
                </div>
                <CelestialRelic3D variant="astrolabe" size={46} className="hidden sm:flex" />
              </div>

              <p className="text-sm text-foreground/65 dark:text-foreground/60 leading-relaxed mb-6 flex-1">
                Four standalone interactive research laboratories spanning{" "}
                <strong className="font-semibold text-quantum">Integrability</strong>,{" "}
                <strong className="font-semibold text-quantum">Quantum Information Science</strong>,{" "}
                <strong className="font-semibold text-quantum">Theoretical Physics</strong>, and{" "}
                <strong className="font-semibold text-quantum">Mathematics</strong> — featuring
                live spectral planes, quantum circuits, black hole geodesics, and Lie root lattices.
              </p>

              <div className="flex flex-wrap gap-2 mb-6 celestial-z-1">
                {["Integrability", "Quantum Information", "Theoretical Physics", "Mathematics"].map(
                  (chip) => (
                    <span
                      key={chip}
                      className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-quantum/[0.08] text-foreground/75 border border-quantum/20"
                    >
                      {chip}
                    </span>
                  ),
                )}
              </div>

              <div className="mt-auto flex items-center gap-2 text-sm font-semibold text-quantum group-hover:gap-3 transition-all duration-300">
                <span>Explore Science Projects</span>
                <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          </CelestialCard3D>

          {/* 2. Palestine (Live — Distinct Palestinian Heritage Crimson/Olive/Gold Theme) */}
          <CelestialCard3D
            variant="none"
            depth="dramatic"
            fluxBorder
            cornerSigils
            sigilTone="heritage"
            delay={0.16}
            wrapperClassName="h-full"
            className="h-full relative overflow-hidden rounded-2xl border border-[#A8202A]/35 dark:border-[#C9414C]/40 bg-gradient-to-br from-[#FFFDF9] via-[#F7F3EC] to-[#EFE8DC] dark:from-[#1B1412] dark:via-[#15100E] dark:to-[#100C0B] hover:border-[#C49238]/70 hover:shadow-[0_18px_48px_rgba(168,32,42,0.18)]"
          >
            <Link href="/projects/palestine" className="flex flex-col h-full group p-5 sm:p-7">
              <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden mb-6 border border-[#C49238]/40 bg-[#1B1815] shadow-inner celestial-z-1">
                <Image
                  src="/images/projects_backgrounds/palestine.jpg"
                  alt="Palestine Heritage — terraced olive hills framed by Jerusalem limestone arches and Tatreez borders"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                  className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1B1815]/78 via-[#1B1815]/10 to-transparent pointer-events-none" />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-3 py-1 rounded-full bg-[#A8202A]/90 backdrop-blur-md text-[#FFFDF9] border border-[#C49238]/55 shadow-sm">
                    <Sparkles size={11} className="text-[#F3CE7E]" />
                    Live · 3 Interactive Apps
                  </span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#F7F3EC]/90">
                    Heritage · Living Craft · Archive
                  </span>
                  <div className="flex h-2 w-12 rounded-full overflow-hidden border border-white/25">
                    <div className="flex-1 bg-[#1B1815]" />
                    <div className="flex-1 bg-[#FFFDF9]" />
                    <div className="flex-1 bg-[#4A5D3F]" />
                    <div className="flex-1 bg-[#A8202A]" />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 mb-4 celestial-z-2">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#A8202A] text-[#FFFDF9] flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-sm">
                    <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
                      <path
                        d="M16 4 L28 16 L16 28 L4 16 Z"
                        fill="none"
                        stroke="#F7F3EC"
                        strokeWidth="2.3"
                      />
                      <path d="M16 10 L22 16 L16 22 L10 16 Z" fill="#C49238" />
                      <circle cx="16" cy="16" r="2" fill="#FFFDF9" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-widest text-[#A8202A] dark:text-[#E86670]">
                      Track 02 · فلسطين
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#1B1815] dark:text-[#F5EFE6]">
                      Palestine
                    </h2>
                  </div>
                </div>
                <span
                  lang="ar"
                  dir="rtl"
                  className="text-xl sm:text-2xl font-bold text-[#A8202A] dark:text-[#E0B45A] pr-1"
                  style={{ fontFamily: '"DecoTypeThuluth", serif', lineHeight: 1.5 }}
                >
                  تراث وهوية
                </span>
              </div>

              <div
                aria-hidden="true"
                className="h-2.5 w-full mb-4 opacity-80"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='10' viewBox='0 0 20 10'%3E%3Cpath d='M10 1 L14 5 L10 9 L6 5 Z' fill='none' stroke='%23A8202A' stroke-width='1.1' stroke-opacity='0.55'/%3E%3Ccircle cx='0' cy='5' r='1.2' fill='%23C49238' fill-opacity='0.7'/%3E%3Ccircle cx='20' cy='5' r='1.2' fill='%23C49238' fill-opacity='0.7'/%3E%3C/svg%3E")`,
                  backgroundRepeat: "repeat-x",
                  backgroundPosition: "center",
                }}
              />

              <p className="text-sm text-[#4A423A] dark:text-[#D5C9BC] leading-relaxed mb-6 flex-1">
                A dedicated Palestinian cultural suite celebrating living heritage — featuring{" "}
                <strong className="font-semibold text-[#A8202A] dark:text-[#F07A84]">
                  Tiraz (Tatreez Embroidery)
                </strong>
                ,{" "}
                <strong className="font-semibold text-[#A8202A] dark:text-[#F07A84]">
                  Al-Kharita (82 Historical Maps)
                </strong>
                , and{" "}
                <strong className="font-semibold text-[#A8202A] dark:text-[#F07A84]">
                  Al-Diwan (Palestine in Literature)
                </strong>
                .
              </p>

              <div className="flex flex-wrap gap-2 mb-6 celestial-z-1">
                {["Palestinian Embroidery", "Palestine in Literature", "Historical Maps", "Heritage Theme"].map(
                  (chip) => (
                    <span
                      key={chip}
                      className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[#4A5D3F]/10 dark:bg-[#789B62]/15 text-[#37482E] dark:text-[#B8D4A4] border border-[#4A5D3F]/25 dark:border-[#789B62]/35"
                    >
                      {chip}
                    </span>
                  ),
                )}
              </div>

              <div className="mt-auto flex items-center gap-2 text-sm font-semibold text-[#A8202A] dark:text-[#E0B45A] group-hover:gap-3 transition-all duration-300">
                <span>Explore Palestine Projects</span>
                <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          </CelestialCard3D>
        </div>
      </div>
    </div>
  );
}
