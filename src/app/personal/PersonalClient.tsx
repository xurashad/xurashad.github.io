"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { BookOpen, Sparkles, ArrowRight, ImageIcon, Music } from "lucide-react";
import { WaveDivider } from "@/components/ui";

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
}

export function PersonalClient({
  postCount,
  blogPreviews,
  blogCategories,
  imageCount,
  trackCount,
  artPreviews,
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
            <span className="gradient-text-quantum">Personal</span>
          </h1>
          <p className="text-foreground/60 dark:text-foreground/55 max-w-2xl leading-relaxed">
            Reflections, long-form scientific writing, and creative experiments in generative art and music.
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
          </div>
        </motion.div>

        <WaveDivider variant="quantum" />

        {/* Subpage Hub Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
          {sections.map((section, i) => {
            const Icon = section.icon;
            const ac = section.accent;

            return (
              <motion.div
                key={section.href}
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 + i * 0.12, duration: 0.55 }}
              >
                <Link href={section.href} className="block h-full group">
                  <div
                    className={`glass-card border ${ac.border} ${ac.glow} p-8 h-full flex flex-col justify-between transition-all duration-500 relative overflow-hidden`}
                  >
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${ac.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`}
                    />

                    <div className="relative z-10 flex flex-col h-full">
                      {/* Icon + badge */}
                      <div className="flex items-center justify-between gap-3 mb-6">
                        <div
                          className={`w-14 h-14 rounded-2xl ${ac.icon} flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}
                        >
                          <Icon size={26} />
                        </div>
                        <span
                          className={`text-xs font-mono px-3 py-1 rounded-full border ${ac.badge}`}
                        >
                          {section.badge}
                        </span>
                      </div>

                      {/* Title */}
                      <h2 className="text-2xl font-serif font-bold mb-3 text-foreground">
                        {section.title}
                      </h2>

                      {/* Description */}
                      <p className="text-sm text-foreground/60 dark:text-foreground/55 leading-relaxed mb-6">
                        {section.desc}
                      </p>

                      {/* Preview thumbnails */}
                      <div className="flex gap-2 mb-5">
                        {section.previews.map((thumb, idx) => (
                          <div
                            key={`${thumb.src}-${idx}`}
                            className="w-16 h-16 rounded-xl overflow-hidden border border-foreground/10 dark:border-white/10 relative flex-shrink-0"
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
                      <div className="flex flex-wrap gap-2 mb-7">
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
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
