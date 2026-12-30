"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Feather, Map, type LucideIcon } from "lucide-react";
import { PalestineBackdrop } from "./_components/PalestineBackdrop";

type PalAccent = "crimson" | "gold" | "olive";

interface ProjectLink {
  label: string;
  href: string;
  primary?: boolean;
}

interface PalestineProject {
  href: string;
  code: string;
  title: string;
  titleAr: string;
  image: string;
  imageAlt: string;
  emblemType?: "tatreez-svg";
  emblemIcon?: LucideIcon;
  desc: string;
  tags: string[];
  accent: PalAccent;
  links: ProjectLink[];
}

const ACCENT_STYLES: Record<
  PalAccent,
  { color: string; bg: string; border: string; glow: string }
> = {
  crimson: {
    color: "var(--pal-crimson)",
    bg: "var(--pal-crimson-soft)",
    border: "rgba(168, 32, 42, 0.3)",
    glow: "rgba(168, 32, 42, 0.22)",
  },
  gold: {
    color: "var(--pal-gold)",
    bg: "var(--pal-gold-soft)",
    border: "rgba(196, 146, 56, 0.35)",
    glow: "rgba(196, 146, 56, 0.22)",
  },
  olive: {
    color: "var(--pal-olive)",
    bg: "var(--pal-olive-soft)",
    border: "rgba(74, 93, 63, 0.32)",
    glow: "rgba(74, 93, 63, 0.22)",
  },
};

const PALESTINE_PROJECTS: PalestineProject[] = [
  {
    href: "/projects/palestine/tatreez",
    code: "01",
    title: "Palestinian Embroidery (Tatreez)",
    titleAr: "طِراز · التطريز الفلسطيني",
    image: "/images/projects_backgrounds/palestinian-embroidery-tatreez.jpg",
    imageAlt:
      "Authentic Palestinian Tatreez cross-stitch embroidery featuring Bethlehem eight-pointed star and Ramallah cypress trees",
    emblemType: "tatreez-svg",
    desc: "Explore and recolor 1,080 traditional Palestinian cross-stitch motifs with DMC floss matching, a live symmetry studio, heritage map, and digital Thobe designer.",
    tags: ["1,080 Motifs", "Stitch Studio", "Thobe Designer"],
    accent: "crimson",
    links: [
      { label: "Open App", href: "/projects/palestine/tatreez", primary: true },
      { label: "Heritage Journal", href: "/projects/palestine/tatreez?view=heritage" },
    ],
  },
  {
    href: "/projects/palestine/literature",
    code: "02",
    title: "Palestine in Literature",
    titleAr: "الديوان · فلسطين في الأدب",
    image: "/images/projects_backgrounds/palestine-in-literature.jpg",
    imageAlt:
      "Antique poetry volumes, unrolled parchment, olive branch, and crimson Tatreez bookmark on Jerusalem stone",
    emblemIcon: Feather,
    desc: "Bilingual literary archive featuring Mahmoud Darwish, Ghassan Kanafani, and Refaat Alareer, 23 illustrated ancient scrolls, a names timeline, and al-Muqaddasi's 985 CE PDF.",
    tags: ["Poetry & Voices", "23 Ancient Scrolls", "985 CE PDF"],
    accent: "gold",
    links: [
      { label: "Open App", href: "/projects/palestine/literature", primary: true },
      { label: "Ancient Scrolls", href: "/projects/palestine/literature?view=scrolls" },
    ],
  },
  {
    href: "/projects/palestine/historical-maps",
    code: "03",
    title: "Historical Maps of Palestine",
    titleAr: "الخريطة · خرائط فلسطين التاريخية",
    image: "/images/projects_backgrounds/historical-maps-of-palestine.jpg",
    imageAlt:
      "Antique hand-tinted Levantine map scroll with brass compass and dividers on walnut desk",
    emblemIcon: Map,
    desc: "Interactive historical cartography atlas with an Open Maps workbench, 36 Survey of Palestine sheets with 1945 statistics, 94 localities, and 82 verified original plates.",
    tags: ["82 Plates", "Open Maps", "36 Survey Sheets"],
    accent: "olive",
    links: [
      { label: "Open App", href: "/projects/palestine/historical-maps", primary: true },
      { label: "Open Maps", href: "/projects/palestine/historical-maps?view=explorer" },
    ],
  },
];

const HERITAGE_STATS = [
  { value: "3 Apps", label: "Live Bilingual Suite", sub: "Tiraz · Al-Kharita · Al-Diwan" },
  { value: "1,080", label: "Tatreez Motifs", sub: "14+ regions & DMC studio" },
  { value: "82 Plates", label: "Historical Maps", sub: "94 localities & 36 sheets" },
  { value: "3,200+ Yrs", label: "Literature & Scrolls", sub: "23 texts · 985 CE PDF" },
];

export default function PalestineProjectsPage() {
  return (
    <div className="palestine-heritage-page relative min-h-dvh">
      <PalestineBackdrop />

      {/* Subtle Top Flag Accent Ribbon */}
      <div className="relative z-10 h-1.5 w-full flex" aria-hidden="true">
        <div className="flex-1 bg-[#1B1815]" />
        <div className="flex-1 bg-[#F7F3EC]" />
        <div className="flex-1 bg-[#4A5D3F]" />
        <div className="flex-1 bg-[#A8202A]" />
      </div>

      <div className="relative z-10 section-container py-10 sm:py-14 pb-28">
        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono" style={{ color: "var(--pal-ink-muted)" }}>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full border transition-colors hover:border-[var(--pal-gold)] hover:text-[var(--pal-crimson)]"
              style={{
                background: "var(--pal-surface)",
                borderColor: "var(--pal-border)",
                color: "var(--pal-ink-soft)",
              }}
            >
              <ArrowLeft size={13} />
              <span>Projects</span>
            </Link>
            <span>/</span>
            <span className="font-semibold" style={{ color: "var(--pal-crimson)" }}>
              Palestine
            </span>
          </div>
        </div>

        {/* Heritage Hero Banner */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="pal-card relative overflow-hidden rounded-3xl mb-10"
        >
          <div className="relative min-h-[340px] sm:min-h-[420px] flex items-end p-6 sm:p-10 lg:p-12">
            <Image
              src="/images/projects_backgrounds/palestine.jpg"
              alt="Palestinian terraced olive hills framed by Jerusalem limestone arches and Tatreez borders"
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(180deg, rgba(27,24,21,0.16) 0%, rgba(27,24,21,0.48) 48%, rgba(22,15,13,0.92) 100%)",
              }}
            />

            <div className="relative z-10 max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-[#A8202A]/90 text-[#FFFDF9] border border-[#E0B45A]/50">
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
                    <path d="M12 2 L22 12 L12 22 L2 12 Z" fill="none" stroke="#FFFDF9" strokeWidth="2.2" />
                    <path d="M12 7 L17 12 L12 17 L7 12 Z" fill="#E0B45A" />
                  </svg>
                  Cultural Heritage Suite · 3 Live Apps
                </span>
                <div className="pal-flag-bar w-20 border border-white/25" aria-hidden="true">
                  <div className="flex-1 bg-[#1B1815]" />
                  <div className="flex-1 bg-[#FFFDF9]" />
                  <div className="flex-1 bg-[#4A5D3F]" />
                  <div className="flex-1 bg-[#A8202A]" />
                </div>
              </div>

              <div>
                <p
                  lang="ar"
                  dir="rtl"
                  className="pal-arabic text-2xl sm:text-3xl font-bold text-[#F2CC78] mb-1 text-left"
                  style={{ lineHeight: 1.5 }}
                >
                  فَلَسْطِين · التراث الحيّ
                </p>
                <h1 className="pal-serif text-4xl sm:text-6xl font-bold text-[#FFFDF9] leading-[1.05]">
                  Palestine &amp; Living Craft
                </h1>
              </div>

              <p className="text-sm sm:text-base text-[#F5EFE6]/88 leading-relaxed max-w-2xl">
                A dedicated sanctuary celebrating Palestinian embroidery, cartography, and literature —
                three standalone bilingual archives dressed in raw linen, Ramallah crimson silk,
                ancient olive groves, and Bethlehem gold.
              </p>
            </div>
          </div>

          {/* Woven stats footer */}
          <div
            className="grid grid-cols-2 lg:grid-cols-4 gap-px border-t"
            style={{
              backgroundColor: "var(--pal-border)",
              borderColor: "var(--pal-border)",
            }}
          >
            {HERITAGE_STATS.map((stat) => (
              <div
                key={stat.label}
                className="pal-weave-strip px-4 py-4 sm:px-6 sm:py-5 text-center sm:text-left"
                style={{ backgroundColor: "var(--pal-surface-alt)" }}
              >
                <div
                  className="pal-serif text-2xl sm:text-3xl font-bold"
                  style={{ color: "var(--pal-crimson)" }}
                >
                  {stat.value}
                </div>
                <div className="text-xs font-semibold mt-0.5" style={{ color: "var(--pal-ink)" }}>
                  {stat.label}
                </div>
                <div className="text-[11px] font-mono mt-0.5" style={{ color: "var(--pal-ink-muted)" }}>
                  {stat.sub}
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        <div className="pal-tatreez-divider my-8 sm:my-10" aria-hidden="true" />

        {/* 2-Column Showcase Cards Grid (matching /projects/science/) */}
        <section className="mt-8 sm:mt-10">
          <div className="mb-6">
            <div
              className="text-xs font-mono tracking-widest uppercase mb-2"
              style={{ color: "var(--pal-crimson)" }}
            >
              {"// Cultural Heritage Suite"}
            </div>
            <h2
              className="text-2xl sm:text-3xl pal-serif font-bold"
              style={{ color: "var(--pal-ink)" }}
            >
              Three Living Heritage Archives
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7">
            {PALESTINE_PROJECTS.map((project, index) => {
              const ac = ACCENT_STYLES[project.accent];
              const EmblemIcon = project.emblemIcon;
              const isCenteredOddLast =
                index === PALESTINE_PROJECTS.length - 1 &&
                PALESTINE_PROJECTS.length % 2 === 1;

              return (
                <motion.article
                  key={project.href}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.06, duration: 0.4 }}
                  className={`pal-card pal-card-hover rounded-2xl p-5 sm:p-6 flex flex-col h-full relative overflow-hidden group ${
                    isCenteredOddLast
                      ? "md:col-span-2 md:max-w-[calc(50%-0.875rem)] md:mx-auto md:w-full"
                      : ""
                  }`}
                >
                  {/* Preview Image */}
                  <Link
                    href={project.href}
                    className="relative w-full aspect-[16/9] rounded-xl overflow-hidden mb-5 border bg-[#1B1815] shadow-inner block"
                    style={{ borderColor: "var(--pal-border)" }}
                  >
                    <Image
                      src={project.image}
                      alt={project.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-[#F2CC78] border border-[#E0B45A]/45">
                        Project {project.code} · Live
                      </span>
                    </div>
                  </Link>

                  {/* Header: Icon + Arabic eyebrow + Title */}
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300"
                      style={{
                        background: ac.bg,
                        borderColor: ac.border,
                        color: ac.color,
                      }}
                    >
                      {project.emblemType === "tatreez-svg" ? (
                        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
                          <path
                            d="M16 4 L28 16 L16 28 L4 16 Z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                          />
                          <path d="M16 10 L22 16 L16 22 L10 16 Z" fill="#C49238" />
                          <circle cx="16" cy="16" r="2" fill="currentColor" />
                        </svg>
                      ) : EmblemIcon ? (
                        <EmblemIcon size={20} />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        lang="ar"
                        dir="rtl"
                        className="pal-arabic-ui text-xs font-medium truncate text-left"
                        style={{ color: ac.color }}
                      >
                        {project.titleAr}
                      </div>
                      <Link href={project.href} className="hover:opacity-85 transition-opacity">
                        <h3
                          className="pal-serif font-bold text-xl sm:text-2xl leading-snug truncate"
                          style={{ color: "var(--pal-ink)" }}
                        >
                          {project.title}
                        </h3>
                      </Link>
                    </div>
                  </div>

                  {/* Description */}
                  <p
                    className="text-xs sm:text-sm leading-relaxed flex-1 mb-4"
                    style={{ color: "var(--pal-ink-soft)" }}
                  >
                    {project.desc}
                  </p>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full border"
                        style={{
                          background: ac.bg,
                          borderColor: ac.border,
                          color: ac.color,
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Action links */}
                  <div
                    className="flex flex-wrap gap-2 mt-auto pt-3 border-t relative z-10"
                    style={{ borderColor: "var(--pal-border)" }}
                  >
                    {project.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-lg border transition-all duration-200 hover:brightness-95 dark:hover:brightness-110"
                        style={
                          link.primary
                            ? {
                                background: ac.bg,
                                borderColor: ac.border,
                                color: ac.color,
                              }
                            : {
                                background: "var(--pal-surface-alt)",
                                borderColor: "var(--pal-border)",
                                color: "var(--pal-ink-soft)",
                              }
                        }
                      >
                        <span>{link.label}</span>
                        {link.primary && <ArrowRight size={11} />}
                      </Link>
                    ))}
                  </div>

                  {/* Subtle hover glow corner */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    style={{ background: ac.glow }}
                  />
                </motion.article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
