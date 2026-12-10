"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import Link from "next/link";
import {
  Atom, LayoutGrid, Zap, GitFork, TrendingUp,
  Hash, Globe, Star, FileText, Bot,
  Search, BookOpen, Download, Shuffle, Type,
  QrCode, Gamepad2, Crown, ExternalLink,
  LayoutList, Filter, Sparkles, Braces, Infinity,
  ImagePlus, Paintbrush, Sigma, Pin, Clapperboard,
} from "lucide-react";
import { WaveDivider } from "@/components/ui";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import { CelestialRelic3D } from "@/components/celestial/CelestialRelic3D";
import { useAuth } from "@/components/auth/AuthProvider";
import { TierBadge } from "@/components/auth/TierBadge";
import { getAppSlugFromPathname, hasTierAccess, type AccountTier } from "@/lib/appAccess";
import { JsonLd } from "@/components/seo/JsonLd";
import { getAppsCollectionJsonLd } from "@/lib/appSeo";

/* ─── Types ───────────────────────────────────────────────────────────────── */
type Category =
  | "All"
  | "Scientific"
  | "Generators"
  | "Professional"
  | "AI"
  | "Utilities"
  | "Games"
  | "External";

type Accent = "quantum" | "olive" | "crimson";

interface App {
  id: string;
  title: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  category: Category;
  accent: Accent;
  tags: string[];
  mine: boolean;
  featured?: boolean;
  image?: string;
  links: { label: string; href: string; newTab?: boolean }[];
}

/* ─── Real Data ───────────────────────────────────────────────────────────── */
const APPS: App[] = [
  /* ── Scientific ──────────────────────────────────── */
  {
    id: "fractal-explorer",
    image: "fractal-explorer.jfif",
    title: "Fractal Explorer",
    desc: "WebGL2 GPU & multi-core Float64 fractal observatory with 10 families (Mandelbrot, Burning Ship, Newton, Magnet I, Logistic), DS64 deep zoom, 3D Blinn-Phong lighting, Orbit Probe with Lyapunov analysis, live Split Julia coupling, WebM recording, and 4K export.",
    icon: Infinity,
    category: "Scientific",
    accent: "quantum",
    featured: true,
    tags: ["WebGL2 GPU", "10 Fractals", "3D Lighting", "Deep Zoom", "Mathematics"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/fractal-explorer", newTab: true }],
  },
  {
    id: "particle-physics-visualizer",
    image: "particle-physics.jfif",
    title: "Particle Physics Visualizer",
    desc: "Explore the fundamental building blocks of the universe — Standard Model, Supersymmetry, and Hadrons. Search, filter, and sort 49 particles by mass, charge, spin, and family.",
    icon: Atom,
    category: "Scientific",
    accent: "quantum",
    featured: true,
    tags: ["Physics", "Standard Model", "Particles", "Science", "Visualizer"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/particle-physics", newTab: true }],
  },
  {
    id: "interactive-periodic-table",
    image: "periodic-table.jfif",
    title: "Interactive Periodic Table",
    desc: "Explore all 118 elements with 3D packed-nucleon Bohr models & quantum orbital clouds, live 0–6500 K state-of-matter simulation, optical emission spectra, cosmic origins, discovery time-lapse, periodic trends charts, and 18/32-column views.",
    icon: LayoutGrid,
    category: "Scientific",
    accent: "quantum",
    featured: true,
    tags: ["Chemistry", "3D Quantum", "Spectroscopy", "Trends", "Science"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/periodic-table", newTab: true }],
  },

  {
    id: "feynman-diagram-generator",
    image: "feynman-diagram.jfif",
    title: "Feynman Diagram Generator",
    desc: "A tool for creating Feynman diagrams easily and intuitively. Export your diagrams directly as TikZ LaTeX code for use in papers, or as high-quality SVGs.",
    icon: GitFork,
    category: "Scientific",
    accent: "quantum",
    featured: true,
    tags: ["Physics", "QFT", "LaTeX", "SVG", "Diagrams"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/feynman-diagram", newTab: true }],
  },
  {
    id: "earth-explorer",
    image: "earth-explorer.jfif",
    title: "Earth Explorer",
    desc: "Interactive 3D globe powered by CesiumJS and OpenStreetMap. Explore Earth with satellite imagery, location search, fly-to animations, day/night lighting, and bookmarked landmarks — a Google Earth-like experience in your browser.",
    icon: Globe,
    category: "Scientific",
    accent: "quantum",
    featured: true,
    tags: ["3D Globe", "Maps", "Geography", "CesiumJS", "OpenStreetMap"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/earth-explorer", newTab: true }],
  },


  /* ── Generators ──────────────────────────────────── */
  {
    id: "sequences-constants-studio",
    image: "fibonacci.jfif",
    title: "Sequences & Constants Studio",
    desc: "Compute 19 famous OEIS integer sequences (Fibonacci, Lucas, Segmented-Sieve Primes, Mersenne, Catalan, Partitions, Recamán) and 15 arbitrary-precision irrational constants (π, φ, e, √2, ln 2, ζ(3), G, γ) in a Web Worker — with Ulam/Sacks spirals, digit normality analysis, and Number Theory Lab.",
    icon: Zap,
    category: "Generators",
    accent: "quantum",
    featured: true,
    tags: ["Fibonacci", "Primes", "Irrational Constants", "OEIS", "Web Worker"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/sequences", newTab: true }],
  },

  /* ── Professional ────────────────────────────────── */
  {
    id: "wetex",
    image: "wetex.jfif",
    title: "WeTeX — Online LaTeX Studio",
    desc: "Multi-file online LaTeX IDE & real-time compiler with Real TeX Live 2026 PDF compilation, instant KaTeX mathematical typesetting, BibTeX & DOI citations, TikZ vector diagrams, SyncTeX navigation, 9 templates, visual table & equation builders, version history, and PDF/ZIP/TeXLive.net export.",
    icon: Sigma,
    category: "Professional",
    accent: "quantum",
    featured: true,
    tags: ["LaTeX", "Online Compiler", "BibTeX", "TikZ", "PDF Export"],
    mine: true,
    links: [
      { label: "Focus Studio", href: "/apps/wetex/editor", newTab: true },
      { label: "Overview", href: "/apps/wetex" },
    ],
  },
  {
    id: "markdown-studio",
    image: "markdown-studio.jfif",
    title: "Markdown Studio",
    desc: "Illuminated multi-file Markdown IDE & writing suite with live GFM preview, 13 callouts, KaTeX math, client-side Mermaid & Chart SVGs, interactive task lists, 16:9 Slide Deck mode, visual builders, readability linter, and PDF/HTML/ZIP export.",
    icon: FileText,
    category: "Professional",
    accent: "quantum",
    featured: true,
    tags: ["Markdown", "GFM", "KaTeX", "Mermaid", "Slide Deck"],
    mine: true,
    links: [
      { label: "Focus Studio", href: "/apps/markdown-studio/editor", newTab: true },
      { label: "Overview", href: "/apps/markdown-studio" },
    ],
  },
  {
    id: "website-builder-pro",
    image: "website-builder.jfif",
    title: "Website Builder Pro",
    desc: "Studio-grade visual website builder with 27 modular elements, 24 section templates, 7 starter website kits, responsive breakpoint overrides, SEO/accessibility audit, live HTML/CSS/JS inspector, and multi-page ZIP export.",
    icon: Braces,
    category: "Professional",
    accent: "quantum",
    featured: true,
    tags: ["Web Dev", "No-Code", "Responsive", "SEO Audit", "ZIP Export"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/website-builder" }],
  },
  {
    id: "image-editor",
    image: "image-editor.jfif",
    title: "Image Editor",
    desc: "Professional-grade image editor with crop, resize, rotate, flip, 12 filters, 10 adjustment sliders, freehand drawing, text overlays, undo/redo history, and multi-format export. 100% client-side.",
    icon: Paintbrush,
    category: "Professional",
    accent: "quantum",
    featured: true,
    tags: ["Image Editing", "Filters", "Crop", "Photo", "Canvas"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/image-editor", newTab: true }],
  },
  {
    id: "media-tools",
    image: "media-tools.jfif",
    title: "MediaForge — All-in-One Media Tools",
    desc: "108-tool browser multimedia studio: timeline video editor, screen + webcam recorder, 20 video effects & LUTs, chroma key, audio EQ/8D/stem splitter, layered image editor, smart cutout, GIF suite & codec inspector. 100% client-side.",
    icon: Clapperboard,
    category: "Professional",
    accent: "quantum",
    featured: true,
    tags: ["108 Media Tools", "Video Editor", "Audio Studio", "Image & GIF"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/media-tools", newTab: true }],
  },

  /* ── AI ──────────────────────────────────────────── */
  {
    id: "artforge-imgen",
    image: "imgen.jfif",
    title: "ArtForge AI Image Generator",
    desc: "Generate stunning AI images with advanced controls — anime, realistic, fantasy, cyberpunk and 25+ art styles. Multiple AI models, custom dimensions, prompt enhancement, and batch generation. Powered by Pollinations.ai, 100% free.",
    icon: ImagePlus,
    category: "AI",
    accent: "crimson",
    featured: true,
    tags: ["AI", "Image Generation", "Art", "Anime", "Text-to-Image"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/imgen", newTab: true }],
  },
  {
    id: "ai-chatbot",
    image: "ai-chatbot.jfif",
    title: "AI Chatbot",
    desc: "Multi-model AI chatbot with 20+ LLMs: reasoning, coding, vision, and Pixazo AI image generation. Full chat history, markdown rendering, and HTML export.",
    icon: Bot,
    category: "AI",
    accent: "crimson",
    featured: true,
    tags: ["AI", "LLM", "Chatbot", "Multi-modal", "Vision", "Image Gen"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/ai-chatbot", newTab: true }],
  },

  /* ── Utilities ───────────────────────────────────── */
  {
    id: "hisab-jummal",
    image: "hisab-jummal.jfif",
    title: "Hisab Al-Jummal (حساب الجُمَّل)",
    desc: "Calculate the numerical value of Arabic words, sentences, and poetry verses using Mashriqi and Maghrebi Abjad systems. Features deep character breakdowns, digital roots, minor/bast values, chronogram solver, and an extensive historical guide.",
    icon: Hash,
    category: "Utilities",
    accent: "olive",
    tags: ["Arabic", "Abjad", "Gematria", "History", "Linguistics", "Poetry"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/hisab-jummal", newTab: true }],
  },
  {
    id: "plagiarism-checker",
    image: "plagiarism-checker.jfif",
    title: "Plagiarism Checker",
    desc: "Check your text for potential plagiarism and ensure originality. Advanced analysis to identify similar passages and flag suspicious content.",
    icon: Search,
    category: "Utilities",
    accent: "olive",
    tags: ["Text Analysis", "Writing", "Academic", "NLP"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/plagiarism", newTab: true }],
  },
  {
    id: "unicode-explorer",
    image: "unicode.jfif",
    title: "Unicode Explorer",
    desc: "Explore and visualise Unicode characters and their properties. Search the full Unicode library covering all scripts, symbols, and emoji.",
    icon: BookOpen,
    category: "Utilities",
    accent: "quantum",
    tags: ["Unicode", "Characters", "Typography", "Database"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/unicode", newTab: true }],
  },
  {
    id: "pdf-tools",
    image: "pdf-tools.jfif",
    title: "PDF & Image Toolkit",
    desc: "30-tool client-side PDF & Office suite: merge, split, organize, scan, compress, repair, OCR, convert Word/PPT/Excel/HTML/Images, edit, forms, AES-256 protect, sign, redact, PDF/A & compare.",
    icon: Download,
    category: "Utilities",
    accent: "olive",
    tags: ["30 PDF Tools", "OCR & Forms", "Office ↔ PDF", "Sign & Redact"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/pdf-tools", newTab: true }],
  },
  {
    id: "base64-converter",
    image: "base64.jfif",
    title: "Multimedia Base64 Converter",
    desc: "Encode files to Base64 and decode Base64 strings back to files. Supports all common multimedia formats with drag-and-drop interface.",
    icon: Shuffle,
    category: "Utilities",
    accent: "olive",
    tags: ["Encoding", "Base64", "Files", "Converter"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/base64", newTab: true }],
  },
  {
    id: "unicode-font-generator",
    image: "font-generator.jfif",
    title: "Unicode Font Generator",
    desc: "Generate text in various Unicode font styles — bold, italic, script, fraktur, monospace, and more. Works across all platforms and copy-paste ready.",
    icon: Type,
    category: "Utilities",
    accent: "quantum",
    tags: ["Unicode", "Typography", "Fonts", "Text"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/font-generator", newTab: true }],
  },
  {
    id: "qr-code-generator",
    image: "qr-generator.jfif",
    title: "QR Code Generator",
    desc: "Generate QR codes easily and quickly with full customisation — size, colours, error-correction level, and download in multiple formats.",
    icon: QrCode,
    category: "Utilities",
    accent: "olive",
    tags: ["QR Code", "Generator", "Utility", "Encoding"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/qr-generator", newTab: true }],
  },
  {
    id: "graphing-calculator",
    image: "graphing-calculator.jfif",
    title: "Graphing Calculator",
    desc: "Full-viewport Desmos-grade graphing studio with explicit, implicit, polar, parametric & 2D inequality plotting, live KaTeX math preview, derivatives f'(x), definite integrals, Fourier/Taylor series, data tables with regression (R²), interactive sliders, and 4K PNG/SVG export.",
    icon: TrendingUp,
    category: "Utilities",
    accent: "quantum",
    tags: ["Graphing", "Calculus", "Polar", "Regression", "KaTeX"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/graphing-calculator", newTab: true }],
  },

  /* ── Games ───────────────────────────────────────── */
  {
    id: "2048-tile",
    image: "2048.jfif",
    title: "2048 Studio",
    desc: "Enhanced sliding-tile puzzle studio with 3×3–6×6 grids, Classic, Fibonacci, Zen & Singularity modes, seeded Daily Challenges, Expectimax AI Coach & Auto-Play, power-ups, 5 themes, and Web Audio SFX.",
    icon: Gamepad2,
    category: "Games",
    accent: "crimson",
    featured: true,
    tags: ["Game", "Puzzle", "Expectimax AI", "Daily Challenge", "Fibonacci"],
    mine: true,
    links: [{ label: "Play", href: "/apps/2048", newTab: true }],
  },
  {
    id: "celestial-chess",
    image: "chess.jfif",
    title: "Celestial Chess",
    desc: "A strategic chess game set in a beautiful celestial theme. Full rules engine with all standard moves, castling, en passant, and promotion.",
    icon: Crown,
    category: "Games",
    accent: "quantum",
    featured: true,
    tags: ["Chess", "Game", "Strategy", "Celestial"],
    mine: true,
    links: [{ label: "Play", href: "/apps/chess", newTab: true }],
  },

  /* ── External ─────────────────────────────────────── */
  {
    id: "celestia",
    image: "celestia.jfif",
    title: "Celestia",
    desc: "Real-time 3D space simulation by the Celestia Development Team. Explore the universe in three dimensions at any point in space and time. Screened and embedded for convenience — not affiliated with this site.",
    icon: Globe,
    category: "External",
    accent: "quantum",
    tags: ["Astronomy", "3D", "Simulation", "Space", "External"],
    mine: false,
    links: [
      { label: "Launch", href: "/apps/celestia" },
      { label: "Project Site", href: "https://celestiaproject.space/" },
    ],
  },
  {
    id: "stellarium",
    image: "stellarium.jfif",
    title: "Stellarium",
    desc: "Open-source web planetarium by the Stellarium Team. Renders a realistic sky in 3D — stars, constellations, planets and deep-sky objects. Screened and embedded for convenience — not affiliated with this site.",
    icon: Star,
    category: "External",
    accent: "olive",
    tags: ["Astronomy", "Planetarium", "Sky", "Open Source", "External"],
    mine: false,
    links: [
      { label: "Launch", href: "/apps/stellarium" },
      { label: "Project Site", href: "https://stellarium.org/" },
    ],
  },
];

/* ─── Category config ─────────────────────────────────────────────────────── */
const CATEGORIES: { label: Category; emoji: string; desc: string }[] = [
  { label: "All", emoji: "⚛️", desc: `All ${APPS.length} projects` },
  { label: "Scientific", emoji: "🔬", desc: "Physics, maths & science tools" },
  { label: "Generators", emoji: "♾️", desc: "Mathematical sequences & irrational constants" },
  { label: "Professional", emoji: "💼", desc: "Professional-grade builders" },
  { label: "AI", emoji: "🤖", desc: "AI-powered applications" },
  { label: "Utilities", emoji: "🔧", desc: "Practical everyday tools" },
  { label: "Games", emoji: "🎮", desc: "Interactive games & puzzles" },
  { label: "External", emoji: "🌐", desc: "Third-party projects I recommend" },
];

/* ─── App Card ────────────────────────────────────────────────────────────── */
const ACCENT = {
  quantum: {
    border: "hover:border-quantum/40 hover:shadow-[0_0_28px_rgba(0,195,245,0.13)]",
    icon: "bg-quantum/12 text-quantum",
    text: "text-quantum",
    link: "bg-quantum/12 text-quantum hover:bg-quantum/22 border-quantum/20",
    glow: "bg-quantum/20",
    tag: "bg-quantum/10 text-quantum border-quantum/20",
  },
  olive: {
    border: "hover:border-olive/40 hover:shadow-[0_0_28px_rgba(107,143,39,0.11)]",
    icon: "bg-olive/12 text-olive-400",
    text: "text-olive-400",
    link: "bg-olive/12 text-olive-400 hover:bg-olive/22 border-olive/20",
    glow: "bg-olive/15",
    tag: "bg-olive/10 text-olive-400 border-olive/20",
  },
  crimson: {
    border: "hover:border-crimson/40 hover:shadow-[0_0_28px_rgba(220,20,60,0.11)]",
    icon: "bg-crimson/12 text-crimson",
    text: "text-crimson",
    link: "bg-crimson/12 text-crimson hover:bg-crimson/22 border-crimson/20",
    glow: "bg-crimson/15",
    tag: "bg-crimson/10 text-crimson border-crimson/20",
  },
};

function AppCard({
  app,
  index,
  requiredPlan,
  locked,
  compact,
  canPin,
  pinned,
  onTogglePin,
}: {
  app: App;
  index: number;
  requiredPlan: AccountTier;
  locked: boolean;
  compact: boolean;
  canPin: boolean;
  pinned: boolean;
  onTogglePin?: () => void;
}) {
  const Icon = app.icon;
  const ac = ACCENT[app.accent];

  return (
    <CelestialCard3D
      variant={app.featured ? "solar" : app.accent}
      depth="subtle"
      fluxBorder
      delay={Math.min(index * 0.04, 0.32)}
      wrapperClassName="h-full"
      className={`${compact ? "p-3.5" : "p-4 sm:p-5"} flex flex-col h-full relative overflow-hidden group`}
    >
      {/* Preview Image */}
      {app.image && (
        <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden mb-4 border border-foreground/10 dark:border-white/10 bg-foreground/[0.06] dark:bg-black/40 shadow-inner celestial-z-1">
          <img
            src={`/images/apps_backgrounds/${app.image}`}
            alt={`${app.title} preview`}
            loading="lazy"
            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
          />
          {/* Subtle vignette gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

          {/* Badges on top of image */}
          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
            <TierBadge tier={requiredPlan} locked={locked} />
            {canPin && onTogglePin && (
              <button
                type="button"
                onClick={onTogglePin}
                title={pinned ? "Unpin app" : "Pin to account"}
                aria-label={pinned ? `Unpin ${app.title}` : `Pin ${app.title}`}
                className={`w-6 h-6 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${pinned
                    ? "bg-quantum/25 border-quantum/55 text-quantum"
                    : "bg-black/60 border-white/20 text-white/85 hover:text-quantum"
                  }`}
              >
                <Pin size={11} />
              </button>
            )}
          </div>
          <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1 z-10">
            {app.featured && (
              <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-solar-300 border border-solar-300/45 uppercase tracking-widest font-semibold shadow-sm">
                Featured
              </span>
            )}
            {!app.mine && (
              <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-white/85 border border-white/15 uppercase tracking-widest">
                External
              </span>
            )}
          </div>
        </div>
      )}

      {/* Header: Icon + Category + Title */}
      <div className="flex items-center gap-3 mb-2.5 celestial-z-2">
        <div className={`w-9 h-9 rounded-xl ${ac.icon} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300`}>
          <Icon size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className={`text-[9px] font-mono uppercase tracking-widest ${ac.text}`}>
            {app.category}
          </div>
          <h3 className="font-semibold text-sm leading-snug truncate text-foreground/90">{app.title}</h3>
        </div>
      </div>

      {/* Description */}
      <p className="text-xs text-foreground/55 leading-relaxed flex-1 mb-4 line-clamp-3">{app.desc}</p>

      {/* Tags */}
      <div className="flex flex-wrap gap-1 mb-4">
        {app.tags.slice(0, 3).map((t) => (
          <span key={t} className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full border ${ac.tag}`}>
            {t}
          </span>
        ))}
      </div>

      {/* Links */}
      <div className="flex flex-wrap gap-2 mt-auto relative z-10">
        {app.links.map((l) => {
          const isExternal = l.href.startsWith("http") || Boolean(l.newTab);
          const cls = `flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-lg border transition-all duration-200 ${l.label === "Open App" || l.label === "Play" || l.label === "Launch" || l.label === "Focus Studio"
            ? ac.link
            : "bg-foreground/[0.05] dark:bg-white/5 text-foreground/65 hover:text-foreground hover:bg-foreground/10 dark:hover:bg-white/10 border-foreground/10 dark:border-white/10"
            }`;
          return isExternal ? (
            <a
              key={l.label}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className={cls}
            >
              <ExternalLink size={10} />
              {l.label}
            </a>
          ) : (
            <Link key={l.label} href={l.href} className={cls}>
              {l.label}
            </Link>
          );
        })}
      </div>

      {/* Glow corner */}
      <div className={`pointer-events-none absolute -bottom-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 ${ac.glow}`} />
    </CelestialCard3D>
  );
}

/* ─── List row ────────────────────────────────────────────────────────────── */
function AppRow({
  app,
  index,
  requiredPlan,
  locked,
  canPin,
  pinned,
  onTogglePin,
}: {
  app: App;
  index: number;
  requiredPlan: AccountTier;
  locked: boolean;
  canPin: boolean;
  pinned: boolean;
  onTogglePin?: () => void;
}) {
  const Icon = app.icon;
  const ac = ACCENT[app.accent];

  return (
    <motion.div
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04, duration: 0.35 }}
      className={`glass-card border border-foreground/10 dark:border-white/6 p-3 sm:p-4 transition-all duration-300 ${ac.border} group`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {/* Preview Thumbnail in List View */}
        {app.image && (
          <div className="relative w-full sm:w-36 aspect-[16/10] sm:aspect-auto sm:h-22 rounded-lg overflow-hidden flex-shrink-0 border border-foreground/10 dark:border-white/8 bg-foreground/[0.06] dark:bg-black/40">
            <img
              src={`/images/apps_backgrounds/${app.image}`}
              alt={`${app.title} preview`}
              loading="lazy"
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
            <div className={`absolute bottom-1.5 left-1.5 w-6 h-6 rounded-md ${ac.icon} flex items-center justify-center shadow`}>
              <Icon size={12} />
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-foreground/90">{app.title}</span>
              <TierBadge tier={requiredPlan} locked={locked} />
              {app.featured && (
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-quantum/12 text-quantum border border-quantum/20">Featured</span>
              )}
              {!app.mine && (
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-foreground/[0.05] dark:bg-white/5 text-foreground/45 dark:text-foreground/35 border border-foreground/10 dark:border-white/8">External</span>
              )}
            </div>
            <span className={`text-[10px] font-mono uppercase tracking-widest ${ac.icon.split(" ")[1]}`}>{app.category}</span>
          </div>
          <p className="text-xs text-foreground/55 dark:text-foreground/45 mb-2 line-clamp-1">{app.desc}</p>
          <div className="flex flex-wrap gap-1">
            {app.tags.slice(0, 3).map((t) => (
              <span key={t} className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-foreground/[0.05] dark:bg-white/5 text-foreground/50 dark:text-foreground/35 border border-foreground/10 dark:border-white/8">{t}</span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
          {canPin && onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              title={pinned ? "Unpin app" : "Pin to account"}
              aria-label={pinned ? `Unpin ${app.title}` : `Pin ${app.title}`}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${pinned
                  ? "bg-quantum/18 border-quantum/45 text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/55 hover:text-quantum"
                }`}
            >
              <Pin size={12} />
            </button>
          )}
          {app.links[0].href.startsWith("http") || Boolean(app.links[0].newTab) ? (
            <a
              href={app.links[0].href}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-lg border transition-all ${ac.link}`}
            >
              <ExternalLink size={10} /> {app.links[0].label}
            </a>
          ) : (
            <Link
              href={app.links[0].href}
              className={`flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-lg border transition-all ${ac.link}`}
            >
              {app.links[0].label}
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/* ─── Page ────────────────────────────────────────────────────────────────── */
export default function AppsPage() {
  const { user, profile, entitlements, effectivePlan, toggleFavoriteApp } = useAuth();
  const [viewOverride, setViewOverride] = useState<"grid" | "list" | null>(null);
  const [category, setCategory] = useState<Category>("All");
  const [tierFilter, setTierFilter] = useState<"all" | "free" | "pro" | "max" | "pinned">("all");
  const [search, setSearch] = useState("");

  const view = viewOverride ?? profile?.preferences?.defaultAppsView ?? "grid";
  const compact = Boolean(profile?.preferences?.compactCards);
  const pinnedSlugs = profile?.favorite_apps ?? [];

  const getAppSlug = (app: App): string | null =>
    getAppSlugFromPathname(app.links[0]?.href);

  const getAppTier = (app: App): AccountTier => {
    const slug = getAppSlug(app);
    return (slug ? entitlements[slug]?.requiredPlan : undefined) ?? "free";
  };

  const filtered = APPS.filter((a) => {
    const matchCat = category === "All" || a.category === category;
    const slug = getAppSlug(a);
    const tier = getAppTier(a);
    const matchTier =
      tierFilter === "all" ||
      (tierFilter === "pinned"
        ? Boolean(slug && pinnedSlugs.includes(slug))
        : tier === tierFilter);
    const matchSearch = !search ||
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.desc.toLowerCase().includes(search.toLowerCase()) ||
      a.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchTier && matchSearch;
  });

  const featured = APPS.filter(
    (a) =>
      a.featured &&
      (category === "All" || a.category === category) &&
      (tierFilter === "all" || getAppTier(a) === tierFilter),
  );

  return (
    <div className="min-h-screen celestial-bg">
      <JsonLd data={getAppsCollectionJsonLd()} />
      <div className="section-container py-10 sm:py-16 pb-24">

        {/* ── Header ───────────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="mb-8 sm:mb-12 flex items-start justify-between gap-6"
        >
          <div>
            <div className="text-xs font-mono text-quantum/55 tracking-widest uppercase mb-3">
              {"// Applications"}
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-bold mb-4">
              <span className="gradient-text-fluor">Apps & Tools</span>
            </h1>
            <p className="text-foreground/50 max-w-2xl leading-relaxed">
              A collection of web applications spanning physics visualisation, mathematics, AI, utilities,
              and games. All accessible directly in the browser — no installation required.
            </p>

            {/* Aggregate stats */}
            <div className="flex flex-wrap gap-6 mt-5">
              {[
                { label: `${APPS.filter((a) => a.mine).length} own apps` },
                { label: `${APPS.filter((a) => !a.mine).length} recommended` },
                { label: `${APPS.filter((a) => a.featured).length} featured` },
                { label: "100% browser-based" },
              ].map(({ label }) => (
                <div key={label} className="flex items-center gap-2 text-sm text-foreground/40">
                  <Sparkles size={12} className="text-quantum/50" />
                  {label}
                </div>
              ))}
            </div>
          </div>
          <CelestialRelic3D variant="astrolabe" size={96} className="hidden md:flex flex-shrink-0 mt-2" />
        </motion.div>

        {/* ── Category tabs (scrollable single rail on mobile) ────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 mb-6 sm:mb-8 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {CATEGORIES.map((cat) => {
            const count = cat.label === "All" ? APPS.length : APPS.filter((a) => a.category === cat.label).length;
            const active = category === cat.label;
            return (
              <button
                key={cat.label}
                onClick={() => setCategory(cat.label)}
                className={`shrink-0 relative flex items-center gap-2 text-xs font-mono px-3 py-2 rounded-xl border transition-all duration-200 cursor-pointer ${active
                  ? "text-quantum border-quantum/40 shadow-[0_0_18px_rgba(0,229,255,0.16)]"
                  : "border-foreground/10 dark:border-white/8 text-foreground/55 hover:border-foreground/25 dark:hover:border-white/18 hover:text-foreground/85"
                  }`}
              >
                {active && (
                  <motion.span
                    layoutId="apps-cat-glow"
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-quantum/16 via-aurora/12 to-nebula/16 pointer-events-none"
                  />
                )}
                <span className="relative z-10">{cat.emoji}</span>
                <span className="relative z-10">{cat.label}</span>
                <span className={`relative z-10 text-[10px] opacity-60 ${active ? "text-quantum" : ""}`}>({count})</span>
              </button>
            );
          })}
        </motion.div>

        {/* ── Search + tier + view toggle ──────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col sm:flex-row gap-3 mb-8"
        >
          <div className="relative flex-1 max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/30" />
            <input
              type="text"
              placeholder="Search apps, tags…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl glass border border-foreground/10 dark:border-white/8 bg-transparent text-base sm:text-sm text-foreground/85 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/40 transition-all"
            />
          </div>
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-1 glass rounded-xl p-1 border border-foreground/10 dark:border-white/8 max-w-full overflow-x-auto no-scrollbar">
              {(["all", "free", "pro", "max", ...(user ? ["pinned" as const] : [])] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-mono uppercase transition-all cursor-pointer ${tierFilter === tier
                      ? tier === "max"
                        ? "bg-nebula-500/20 text-nebula-600 dark:text-nebula-200"
                        : tier === "pro"
                          ? "bg-amber-500/20 text-amber-700 dark:bg-solar-400/20 dark:text-solar-300"
                          : "bg-quantum/20 text-quantum"
                      : "text-foreground/55 hover:text-foreground/85"
                    }`}
                >
                  {tier === "pinned" ? `pinned (${pinnedSlugs.length})` : tier}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 glass rounded-xl p-1 border border-foreground/10 dark:border-white/8 shrink-0">
              {(["grid", "list"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setViewOverride(v)}
                  className={`p-2 rounded-lg transition-all duration-200 ${view === v ? "bg-quantum/20 text-quantum" : "text-foreground/40 hover:text-foreground/70"}`}
                  aria-label={v === "grid" ? "Grid view" : "List view"}
                >
                  {v === "grid" ? <LayoutGrid size={15} /> : <LayoutList size={15} />}
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* ── Results count ─────────────────────────────────────────────── */}
        <div className="text-xs font-mono text-foreground/30 mb-6 flex items-center gap-3">
          <Filter size={11} className="text-foreground/20" />
          Showing {filtered.length} of {APPS.length} apps
          {(search || category !== "All" || tierFilter !== "all") && (
            <button
              onClick={() => { setSearch(""); setCategory("All"); setTierFilter("all"); }}
              className="text-quantum/60 hover:text-quantum underline transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <WaveDivider variant="celestial" />

        {/* ── Featured row (only when "All" category & no search) ────────── */}
        <AnimatePresence mode="wait">
          {category === "All" && tierFilter === "all" && !search && featured.length > 0 && view === "grid" && (
            <motion.div
              key="featured"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mb-12"
            >
              <div className="text-xs font-mono text-foreground/30 uppercase tracking-widest mb-5">
                {"// Featured"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {featured.map((app, i) => {
                  const slug = getAppSlug(app);
                  const tier = getAppTier(app);
                  return (
                    <AppCard
                      key={app.id}
                      app={app}
                      index={i}
                      requiredPlan={tier}
                      locked={!hasTierAccess(effectivePlan, tier)}
                      compact={compact}
                      canPin={Boolean(user && slug)}
                      pinned={Boolean(slug && pinnedSlugs.includes(slug))}
                      onTogglePin={slug ? () => void toggleFavoriteApp(slug) : undefined}
                    />
                  );
                })}
              </div>
              <WaveDivider variant="olive" />
              <div className="text-xs font-mono text-foreground/30 uppercase tracking-widest mb-5">
                {"// All Applications"}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main grid / list ──────────────────────────────────────────── */}
        <AnimatePresence mode="wait">
          {filtered.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center py-20 text-foreground/30 font-mono"
            >
              <Atom size={40} className="mx-auto mb-4 text-foreground/15" />
              <p>No apps match your query.</p>
              <p className="text-xs mt-1">The wavefunction collapsed — try different parameters.</p>
            </motion.div>
          ) : (
            <motion.div
              key={`${view}-${category}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={view === "grid" ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5" : "flex flex-col gap-3"}
            >
              {filtered.map((app, i) => {
                const slug = getAppSlug(app);
                const tier = getAppTier(app);
                const locked = !hasTierAccess(effectivePlan, tier);
                const canPin = Boolean(user && slug);
                const pinned = Boolean(slug && pinnedSlugs.includes(slug));
                const onTogglePin = slug ? () => void toggleFavoriteApp(slug) : undefined;
                return view === "grid" ? (
                  <AppCard
                    key={app.id}
                    app={app}
                    index={i}
                    requiredPlan={tier}
                    locked={locked}
                    compact={compact}
                    canPin={canPin}
                    pinned={pinned}
                    onTogglePin={onTogglePin}
                  />
                ) : (
                  <AppRow
                    key={app.id}
                    app={app}
                    index={i}
                    requiredPlan={tier}
                    locked={locked}
                    canPin={canPin}
                    pinned={pinned}
                    onTogglePin={onTogglePin}
                  />
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Footer note ───────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="mt-16 text-center"
        >
          <p className="text-xs font-mono text-foreground/20">
            All apps run directly in the browser — no installation required.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
