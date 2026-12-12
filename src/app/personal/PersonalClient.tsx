"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { BookOpen, Sparkles, ArrowRight, ImageIcon, Music, Camera } from "lucide-react";
import { WaveDivider } from "@/components/ui";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import { CelestialRelic3D } from "@/components/celestial/CelestialRelic3D";

interface PreviewThumb {
  src: string;
  alt: string;
}

interface PersonalClientProps {
  postCount: number;
  blogPreviews: PreviewThumb[];
  blogCategories: string[];
  imageCount: number;
  trackCount: number;
  artPreviews: PreviewThumb[];
  photoCount: number;
  photoYearSpan: string;
  photoPreviews: PreviewThumb[];
}

export function PersonalClient({
  postCount,
  blogPreviews,
  blogCategories,
  imageCount,
  trackCount,
  artPreviews,
  photoCount,
  photoYearSpan,
  photoPreviews,
}: PersonalClientProps) {
  const sections = [
    {
      title: "Blog",
      desc: "Long-form essays and study roadmaps exploring theoretical physics, cosmology, mental models, and the ideas at the edge of computation.",
      href: "/blog",
      icon: BookOpen,
      badge: `${postCount} essays`,
      chips: blogCategories,
      previews: blogPreviews,
      cta: "Explore Blog",
      accent: {
        border: "border-quantum/20 hover:border-quantum/50",
        glow: "group-hover:shadow-[0_0_40px_rgba(0,195,245,0.16)]",
        icon: "bg-quantum/12 text-quantum",
        badge: "bg-quantum/10 text-quantum border-quantum/25",
        chip: "bg-quantum/[0.07] text-foreground/70 border-quantum/20",
        arrow: "text-quantum",
        gradient: "from-quantum/18 via-aurora/6 to-transparent",
      },
    },
    {
      title: "Art",
      desc: "A curated gallery of AI-generated visual artwork and ambient compositions — complete with generation metadata, styles, and prompts.",
      href: "/art",
      icon: Sparkles,
      badge: `${imageCount} images · ${trackCount} tracks`,
      chips: ["AI Image Generations", "AI Music Generations"],
      previews: artPreviews,
      cta: "Explore Art Gallery",
      accent: {
        border: "border-nebula/25 hover:border-nebula/55",
        glow: "group-hover:shadow-[0_0_40px_rgba(147,51,234,0.18)]",
        icon: "bg-nebula/12 text-nebula-300",
        badge: "bg-nebula/10 text-nebula-300 border-nebula/25",
        chip: "bg-nebula/[0.07] text-foreground/70 border-nebula/20",
        arrow: "text-nebula-300",
        gradient: "from-nebula/18 via-aurora/6 to-transparent",
      },
    },
    {
      title: "Photography",
      desc: "A personal visual archive of moments captured across travels, seasons, and everyday landscapes — complete with locations, stories, and dates.",
      href: "/photography",
      icon: Camera,
      badge: `${photoCount} photos`,
      chips: [photoYearSpan, "Locations & Stories"],
      previews: photoPreviews,
      cta: "Explore Photography",
      accent: {
        border: "border-amber-500/25 dark:border-solar-300/25 hover:border-amber-500/55 dark:hover:border-solar-300/55",
        glow: "group-hover:shadow-[0_0_40px_rgba(245,158,11,0.18)]",
        icon: "bg-amber-500/12 text-amber-600 dark:text-solar-300",
        badge: "bg-amber-500/10 text-amber-700 dark:text-solar-300 border-amber-500/25 dark:border-solar-300/25",
        chip: "bg-amber-500/[0.07] text-foreground/70 border-amber-500/20 dark:border-solar-300/20",
        arrow: "text-amber-600 dark:text-solar-300",
        gradient: "from-amber-500/18 via-solar-400/6 to-transparent",
      },
    },
  ];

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
            {"// Writing, Imagination & Aesthetics"}
          </div>
          <h1 className="text-5xl sm:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-fluor">Personal</span>
          </h1>
          <p className="text-foreground/60 dark:text-foreground/55 max-w-2xl leading-relaxed">
            Reflections, long-form scientific writing, personal photography, and creative experiments in generative art and music.
          </p>

          {/* Stats */}
          <div className="flex flex-wrap gap-3 mt-6">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <BookOpen size={12} className="text-quantum" />
              {postCount} Essays
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <ImageIcon size={12} className="text-aurora-400" />
              {imageCount} AI Images
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <Music size={12} className="text-nebula-300" />
              {trackCount} Music Tracks
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70">
              <Camera size={12} className="text-amber-600 dark:text-solar-300" />
              {photoCount} Photographs
            </span>
          </div>
        </motion.div>

        <WaveDivider variant="celestial" />

        {/* Subpage Hub Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-8">
          {sections.map((section, i) => {
            const Icon = section.icon;
            const ac = section.accent;
            const cardVariant =
              section.title === "Blog"
                ? "lunar"
                : section.title === "Art"
                  ? "nebula"
                  : "solar";
            const relicVariant =
              section.title === "Blog"
                ? "crescent"
                : section.title === "Art"
                  ? "astrolabe"
                  : "solar-compass";

            return (
              <CelestialCard3D
                key={section.href}
                variant={cardVariant}
                depth="dramatic"
                fluxBorder
                cornerSigils
                delay={0.1 + i * 0.12}
                wrapperClassName="h-full"
                className="h-full relative overflow-hidden"
              >
                <Link href={section.href} className="block h-full group p-8">
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${ac.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`}
                  />

                  <div className="relative z-10 flex flex-col h-full">
                    {/* Icon + relic + badge */}
                    <div className="flex items-center justify-between gap-3 mb-6">
                      <div className="flex items-center gap-3 celestial-z-2">
                        <div
                          className={`w-14 h-14 rounded-2xl ${ac.icon} flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}
                        >
                          <Icon size={26} />
                        </div>
                        <CelestialRelic3D
                          variant={relicVariant}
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

                    {/* Preview thumbnails — subtle 3D fan on hover */}
                    <div className="flex gap-2 mb-5 celestial-z-2">
                      {section.previews.map((thumb, idx) => (
                        <div
                          key={`${thumb.src}-${idx}`}
                          className="w-16 h-16 rounded-xl overflow-hidden border border-foreground/10 dark:border-white/15 relative flex-shrink-0 transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_8px_20px_rgba(99,102,241,0.28)]"
                          style={{ transitionDelay: `${idx * 35}ms` }}
                        >
                          <Image
                            src={thumb.src}
                            alt={thumb.alt}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                            sizes="64px"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Category/sub-gallery chips */}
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
      </div>
    </div>
  );
}
