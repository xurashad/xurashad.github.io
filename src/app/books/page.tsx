"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Download,
  ExternalLink,
  Moon,
  Orbit,
  Quote,
  Sun,
} from "lucide-react";
import { WaveDivider } from "@/components/ui";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import "../projects/science/_shared/science-suite.css";
import { BookCitePanel } from "../projects/science/theoretical-physics/_components/BookCitePanel";
import {
  BOOK_META,
  BOOK_PARTS,
  formatBookPageLabel,
} from "../projects/science/theoretical-physics/_data/bookTocData";

const emptySubscribe = () => () => {};
const STUDIO_PATH = "/books/foundations-of-theoretical-physics";

export default function BooksPage() {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const siteTheme: "dark" | "light" =
    mounted && resolvedTheme === "light" ? "light" : "dark";
  const isDark = siteTheme === "dark";
  const [citeOpen, setCiteOpen] = useState(false);

  const coverSrc = isDark ? BOOK_META.darkCoverImage : BOOK_META.coverImage;
  const activePdfUrl = isDark ? BOOK_META.darkPdfUrl : BOOK_META.pdfUrl;
  const activeDownload = isDark
    ? BOOK_META.darkDownloadFilename
    : BOOK_META.downloadFilename;
  const altPdfUrl = isDark ? BOOK_META.pdfUrl : BOOK_META.darkPdfUrl;
  const altDownload = isDark
    ? BOOK_META.downloadFilename
    : BOOK_META.darkDownloadFilename;

  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-12 sm:py-16 pb-28">
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2 text-xs font-mono text-foreground/55">
          <Link
            href="/resources"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass border border-foreground/12 dark:border-white/12 hover:border-quantum/45 hover:text-quantum transition-colors"
          >
            <ArrowLeft size={12} />
            Resources
          </Link>
          <span className="text-foreground/30">/</span>
          <span className="text-quantum">Books</span>
        </div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="mb-10"
        >
          <div className="text-xs font-mono text-aurora-500/80 dark:text-quantum/70 tracking-widest uppercase mb-3">
            {"// Open Monographs & Treatises"}
          </div>
          <h1 className="text-5xl sm:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-fluor">Books</span>
          </h1>
          <p className="text-foreground/60 dark:text-foreground/55 max-w-2xl leading-relaxed text-sm sm:text-base">
            Full-length open-access scientific treatises and monographs typeset in modular LaTeX
            with natively compiled Light and Dark celestial PDF editions, a dedicated full-screen
            reading studio, and BibTeX citation support.
          </p>

          <div className="flex flex-wrap gap-2.5 mt-6">
            {[
              "1 Complete Treatise",
              `${BOOK_META.pageCount} Typeset Pages`,
              "Light & Dark PDF Editions",
              "Dedicated Reading Studio",
            ].map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/70"
              >
                <BookOpen size={12} className="text-quantum" />
                {pill}
              </span>
            ))}
          </div>
        </motion.div>

        <WaveDivider variant="celestial" />

        {/* Featured Monograph Card */}
        <section className="mt-8">
          <CelestialCard3D
            variant="aurora"
            depth="subtle"
            fluxBorder
            cornerSigils
            wrapperClassName="w-full"
            className="p-6 sm:p-8 lg:p-10 relative overflow-hidden"
          >
            <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[270px_1fr] gap-7 sm:gap-9 items-center relative z-10">
              <Link
                href={`${STUDIO_PATH}?edition=${siteTheme}`}
                className="group relative mx-auto md:mx-0 w-full max-w-[270px] aspect-[1224/1584] rounded-2xl overflow-hidden border border-quantum/30 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] transition-transform duration-300 hover:-translate-y-1 celestial-z-1 block"
                aria-label={`Open ${BOOK_META.title} Studio`}
              >
                <Image
                  src={coverSrc}
                  alt={`${BOOK_META.title} (${isDark ? "Dark" : "Light"} Celestial Edition) cover by ${BOOK_META.author}`}
                  fill
                  priority
                  sizes="270px"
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
                  <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-quantum mb-1.5">
                    {"// Monograph 01 · Open Access Celestial Treatise"}
                  </div>
                  <h2 className="font-serif text-3xl sm:text-4xl font-bold text-foreground leading-tight">
                    {BOOK_META.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-foreground/65 dark:text-foreground/60 leading-relaxed mt-2">
                    {BOOK_META.subtitle}. By{" "}
                    <span className="font-semibold text-foreground">{BOOK_META.author}</span>.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                  {[
                    `${BOOK_META.partsCount} Parts`,
                    `${BOOK_META.chaptersCount} Chapters`,
                    `${BOOK_META.pageCount} Pages`,
                    "Light & Dark Celestial Editions",
                    `Updated ${BOOK_META.lastUpdatedLabel}`,
                  ].map((stat) => (
                    <span
                      key={stat}
                      className="px-2.5 py-1 rounded-full bg-quantum/10 text-quantum border border-quantum/25"
                    >
                      {stat}
                    </span>
                  ))}
                </div>

                <div className="space-y-2 pt-1">
                  <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-foreground/50">
                    Jump Directly to Any Section:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Link
                      href={`${STUDIO_PATH}?page=9`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.03] dark:bg-white/[0.03] text-[11px] font-medium hover:border-quantum/45 hover:text-quantum transition"
                    >
                      <span className="font-mono font-semibold text-quantum">Brief TOC</span>
                      <span className="opacity-70 font-mono text-[10px]">ix</span>
                    </Link>
                    {BOOK_PARTS.map((part) => (
                      <Link
                        key={part.id}
                        href={`${STUDIO_PATH}?page=${part.pdfPage}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.03] dark:bg-white/[0.03] text-[11px] font-medium hover:border-quantum/45 hover:text-quantum transition"
                        title={`Open ${part.label}: ${part.title} (Book p. ${formatBookPageLabel(part.pdfPage)})`}
                      >
                        <span className="font-mono font-semibold text-quantum">{part.label}</span>
                        <span className="opacity-70 font-mono text-[10px]">
                          p.{formatBookPageLabel(part.pdfPage)}
                        </span>
                      </Link>
                    ))}
                    <Link
                      href={`${STUDIO_PATH}?page=${BOOK_META.pageCount}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.03] dark:bg-white/[0.03] text-[11px] font-medium hover:border-quantum/45 hover:text-quantum transition"
                    >
                      <span className="font-mono font-semibold text-quantum">Back Cover</span>
                      <span className="opacity-70 font-mono text-[10px]">
                        p.{formatBookPageLabel(BOOK_META.pageCount)}
                      </span>
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Link
                    href={`${STUDIO_PATH}?edition=dark`}
                    className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110"
                    style={{
                      background: "linear-gradient(135deg, #0ea5e9, #6366f1 55%, #9333ea)",
                    }}
                  >
                    <Moon size={13} />
                    Read Dark Edition
                    <ArrowRight size={13} />
                  </Link>
                  <Link
                    href={`${STUDIO_PATH}?edition=light`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 dark:border-white/15 bg-foreground/[0.04] dark:bg-white/[0.04] px-4 py-2.5 text-xs font-semibold hover:border-quantum/45 hover:text-quantum transition"
                  >
                    <Sun size={13} />
                    Read Light Edition
                  </Link>
                  <Link
                    href="/projects/science/theoretical-physics"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-quantum/30 bg-quantum/10 px-3.5 py-2.5 text-xs font-semibold text-quantum hover:bg-quantum/18 transition"
                  >
                    <Orbit size={13} />
                    Theoretical Physics Lab
                  </Link>
                  <a
                    href={activePdfUrl}
                    download={activeDownload}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 dark:border-white/15 bg-foreground/[0.04] dark:bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold hover:border-quantum/45 hover:text-quantum transition"
                  >
                    <Download size={13} />
                    {isDark ? "Dark PDF" : "Light PDF"}
                  </a>
                  <a
                    href={altPdfUrl}
                    download={altDownload}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 dark:border-white/15 bg-foreground/[0.04] dark:bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold hover:border-quantum/45 hover:text-quantum transition"
                  >
                    <Download size={13} />
                    {isDark ? "Light PDF" : "Dark PDF"}
                  </a>
                  <a
                    href={activePdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 dark:border-white/15 bg-foreground/[0.04] dark:bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold hover:border-quantum/45 hover:text-quantum transition"
                  >
                    <ExternalLink size={13} />
                    Open PDF
                  </a>
                  <button
                    type="button"
                    onClick={() => setCiteOpen((c) => !c)}
                    aria-expanded={citeOpen}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer ${
                      citeOpen
                        ? "border-quantum/55 bg-quantum/18 text-quantum"
                        : "border-foreground/15 dark:border-white/15 bg-foreground/[0.04] dark:bg-white/[0.04] hover:border-quantum/45 hover:text-quantum"
                    }`}
                  >
                    <Quote size={13} />
                    Cite (BibTeX)
                  </button>
                </div>

                <div className="science-app-root !bg-transparent !bg-none" data-theme={siteTheme}>
                  <BookCitePanel open={citeOpen} onClose={() => setCiteOpen(false)} />
                </div>
              </div>
            </div>
          </CelestialCard3D>
        </section>
      </div>
    </div>
  );
}
