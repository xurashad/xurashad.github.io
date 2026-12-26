"use client";

import { motion, AnimatePresence } from "framer-motion";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Atom, LayoutGrid, Zap, GitFork, TrendingUp,
  Hash, Globe, Star, FileText, Bot,
  Search, BookOpen, Download, Shuffle, Type,
  QrCode, Gamepad2, Crown, ExternalLink,
  LayoutList, Filter, Sparkles, Braces, Infinity,
  ImagePlus, Paintbrush, Sigma, Pin, Clapperboard,
  X, ArrowUpDown,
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
    id: "universe-sandbox",
    image: "universe-sandbox.jfif",
    title: "Universe Sandbox",
    desc: "Next-generation 3D astrophysics & cosmology sandbox with Float64 N-Body + Barnes-Hut gravity, 1PN/2.5PN General Relativity, LIGO GW strain, SPH giant impacts, planetary climate & cutaway interiors, astrobiology evolution, Kardashev civilizations, Dyson swarms, wormholes, H-R diagram, and AI Science Co-Pilot.",
    icon: Sparkles,
    category: "Scientific",
    accent: "quantum",
    featured: true,
    tags: ["3D Astrophysics", "N-Body & GR", "Climate & Life", "WebGL2", "Sandbox"],
    mine: true,
    links: [{ label: "Open App", href: "/apps/universe-sandbox", newTab: true }],
  },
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
    links: [
      { label: "Focus Studio", href: "/apps/website-builder/editor", newTab: true },
      { label: "Overview", href: "/apps/website-builder" },
    ],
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

const AppCard = memo(function AppCard({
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
      variant={app.accent}
      depth="subtle"
      fluxBorder
      delay={Math.min(index * 0.03, 0.24)}
      wrapperClassName="h-full"
      className={`${compact ? "p-3.5" : "p-4 sm:p-5"} flex flex-col h-full relative overflow-hidden group`}
    >
      {/* Preview Image */}
      {app.image && (
        <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden mb-4 border border-foreground/10 dark:border-white/10 bg-foreground/[0.06] dark:bg-black/40 shadow-inner celestial-z-1">
          <img
            src={`/images/apps_backgrounds/${app.image}`}
            alt={`${app.title} preview`}
            width={640}
            height={400}
            loading="lazy"
            decoding="async"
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
                className={`w-8 h-8 sm:w-7 sm:h-7 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${pinned
                  ? "bg-quantum/25 border-quantum/55 text-quantum"
                  : "bg-black/60 border-white/20 text-white/85 hover:text-quantum"
                  }`}
              >
                <Pin size={12} />
              </button>
            )}
          </div>
          {!app.mine && (
            <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1 z-10">
              <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-white/85 border border-white/15 uppercase tracking-widest">
                External
              </span>
            </div>
          )}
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
          const cls = `flex items-center gap-1.5 text-[11px] font-medium px-3 py-2 sm:py-1.5 rounded-lg border transition-all duration-200 ${l.label === "Open App" || l.label === "Play" || l.label === "Launch" || l.label === "Focus Studio"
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
});

/* ─── List row ────────────────────────────────────────────────────────────── */
const AppRow = memo(function AppRow({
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
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: Math.min(index * 0.025, 0.2), duration: 0.28 }}
      className={`glass-card border border-foreground/10 dark:border-white/6 p-3 sm:p-4 transition-all duration-300 ${ac.border} group`}
    >
      <div className="flex flex-row items-center gap-3 sm:gap-4">
        {/* Compact horizontal thumbnail on mobile */}
        {app.image && (
          <div className="relative w-24 h-16 sm:w-36 sm:h-22 rounded-lg overflow-hidden flex-shrink-0 border border-foreground/10 dark:border-white/8 bg-foreground/[0.06] dark:bg-black/40">
            <img
              src={`/images/apps_backgrounds/${app.image}`}
              alt={`${app.title} preview`}
              width={640}
              height={400}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
            <div className={`absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 w-5 h-5 sm:w-6 sm:h-6 rounded-md ${ac.icon} flex items-center justify-center shadow`}>
              <Icon size={11} />
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-0.5 sm:mb-1">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-semibold text-xs sm:text-sm text-foreground/90 truncate">{app.title}</span>
              <TierBadge tier={requiredPlan} locked={locked} />
              {!app.mine && (
                <span className="hidden sm:inline-flex text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-foreground/[0.05] dark:bg-white/5 text-foreground/45 dark:text-foreground/35 border border-foreground/10 dark:border-white/8">External</span>
              )}
            </div>
            <span className={`hidden sm:inline text-[10px] font-mono uppercase tracking-widest ${ac.icon.split(" ")[1]}`}>{app.category}</span>
          </div>
          <p className="text-[11px] sm:text-xs text-foreground/55 dark:text-foreground/45 mb-1.5 sm:mb-2 line-clamp-1">{app.desc}</p>
          <div className="hidden sm:flex flex-wrap gap-1">
            {app.tags.slice(0, 3).map((t) => (
              <span key={t} className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-foreground/[0.05] dark:bg-white/5 text-foreground/50 dark:text-foreground/35 border border-foreground/10 dark:border-white/8">{t}</span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {canPin && onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              title={pinned ? "Unpin app" : "Pin to account"}
              aria-label={pinned ? `Unpin ${app.title}` : `Pin ${app.title}`}
              className={`w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${pinned
                ? "bg-quantum/18 border-quantum/45 text-quantum"
                : "border-foreground/12 dark:border-white/10 text-foreground/55 hover:text-quantum"
                }`}
            >
              <Pin size={13} />
            </button>
          )}
          {app.links[0].href.startsWith("http") || Boolean(app.links[0].newTab) ? (
            <a
              href={app.links[0].href}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg border transition-all ${ac.link}`}
            >
              <ExternalLink size={10} /> <span className="hidden sm:inline">{app.links[0].label}</span><span className="sm:hidden">Open</span>
            </a>
          ) : (
            <Link
              href={app.links[0].href}
              className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg border transition-all ${ac.link}`}
            >
              {app.links[0].label}
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
});

type SortMode = "featured" | "az" | "category";

const VALID_CATEGORIES = new Set<string>(CATEGORIES.map((c) => c.label));

/* ─── Page ────────────────────────────────────────────────────────────────── */
export default function AppsPage() {
  const { user, profile, entitlements, effectivePlan, toggleFavoriteApp } = useAuth();
  const [viewOverride, setViewOverride] = useState<"grid" | "list" | null>(null);
  const [category, setCategory] = useState<Category>("All");
  const [tierFilter, setTierFilter] = useState<"all" | "free" | "pro" | "max" | "pinned">("all");
  const [sortMode, setSortMode] = useState<SortMode>("featured");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const urlInitializedRef = useRef(false);

  const view = viewOverride ?? profile?.preferences?.defaultAppsView ?? "grid";
  const compact = Boolean(profile?.preferences?.compactCards);
  const pinnedSlugs = useMemo(() => profile?.favorite_apps ?? [], [profile?.favorite_apps]);

  // Hydrate initial filters from URL query without useSearchParams (static export safe)
  useEffect(() => {
    if (urlInitializedRef.current || typeof window === "undefined") return;
    urlInitializedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const urlCat = params.get("cat");
    const urlQuery = params.get("q");
    const urlSort = params.get("sort");
    if (urlCat && VALID_CATEGORIES.has(urlCat)) {
      queueMicrotask(() => setCategory(urlCat as Category));
    }
    if (urlQuery) {
      queueMicrotask(() => setSearch(urlQuery));
    }
    if (urlSort === "az" || urlSort === "category" || urlSort === "featured") {
      queueMicrotask(() => setSortMode(urlSort));
    }
  }, []);

  // Sync filters to URL query cleanly
  useEffect(() => {
    if (!urlInitializedRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (category !== "All") params.set("cat", category);
    if (deferredSearch.trim()) params.set("q", deferredSearch.trim());
    if (sortMode !== "featured") params.set("sort", sortMode);
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  }, [category, deferredSearch, sortMode]);

  // Press '/' to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (e.key === "/" && !inInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = APPS.filter((a) => {
      const matchCat = category === "All" || a.category === category;
      const slug = getAppSlugFromPathname(a.links[0]?.href);
      const tier = (slug ? entitlements[slug]?.requiredPlan : undefined) ?? "free";
      const matchTier =
        tierFilter === "all" ||
        (tierFilter === "pinned"
          ? Boolean(slug && pinnedSlugs.includes(slug))
          : tier === tierFilter);
      const matchSearch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.desc.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q));
      return matchCat && matchTier && matchSearch;
    });
    if (sortMode === "az") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortMode === "category") {
      return [...list].sort(
        (a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title),
      );
    }
    return list;
  }, [category, tierFilter, deferredSearch, sortMode, entitlements, pinnedSlugs]);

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

        {/* ── Category tabs (scrollable single rail on mobile with edge fades) ── */}
        <div className="relative -mx-4 sm:mx-0 mb-6 sm:mb-8">
          <div className="pointer-events-none sm:hidden absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-background to-transparent z-10" />
          <div className="pointer-events-none sm:hidden absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-background to-transparent z-10" />
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-2 px-4 sm:px-0"
          >
            {CATEGORIES.map((cat) => {
              const count = cat.label === "All" ? APPS.length : APPS.filter((a) => a.category === cat.label).length;
              const active = category === cat.label;
              return (
                <button
                  key={cat.label}
                  onClick={() => setCategory(cat.label)}
                  className={`shrink-0 relative flex items-center gap-2 text-xs font-mono px-3 py-2.5 sm:py-2 rounded-xl border transition-all duration-200 cursor-pointer ${active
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
        </div>

        {/* ── Search + sort + tier + view toggle ──────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col lg:flex-row gap-3 mb-8"
        >
          <div className="relative flex-1 max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/35 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search apps, tags… (press /)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-9 py-2.5 rounded-xl glass border border-foreground/10 dark:border-white/8 bg-transparent text-base sm:text-sm text-foreground/85 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/40 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-foreground/45 hover:text-foreground hover:bg-foreground/[0.06] cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-start gap-2">
            <div className="flex items-center gap-1 glass rounded-xl p-1 border border-foreground/10 dark:border-white/8 max-w-full overflow-x-auto no-scrollbar">
              {(["all", "free", "pro", "max", ...(user ? ["pinned" as const] : [])] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`shrink-0 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-mono uppercase transition-all cursor-pointer ${tierFilter === tier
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
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex items-center glass rounded-xl border border-foreground/10 dark:border-white/8">
                <ArrowUpDown size={12} className="absolute left-2.5 text-foreground/45 pointer-events-none" />
                <select
                  aria-label="Sort apps"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="appearance-none bg-transparent pl-7 pr-6 py-2 sm:py-1.5 text-xs font-mono text-foreground/75 focus:outline-none cursor-pointer rounded-xl"
                >
                  <option value="featured" className="bg-background text-foreground">Featured</option>
                  <option value="az" className="bg-background text-foreground">A–Z</option>
                  <option value="category" className="bg-background text-foreground">Category</option>
                </select>
              </div>
              <div className="flex items-center gap-1 glass rounded-xl p-1 border border-foreground/10 dark:border-white/8 shrink-0">
                {(["grid", "list"] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setViewOverride(v)}
                    className={`p-2 rounded-lg transition-all duration-200 cursor-pointer ${view === v ? "bg-quantum/20 text-quantum" : "text-foreground/40 hover:text-foreground/70"}`}
                    aria-label={v === "grid" ? "Grid view" : "List view"}
                  >
                    {v === "grid" ? <LayoutGrid size={15} /> : <LayoutList size={15} />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── Results count ─────────────────────────────────────────────── */}
        <div className="text-xs font-mono text-foreground/30 mb-6 flex items-center gap-3">
          <Filter size={11} className="text-foreground/20" />
          Showing {filtered.length} of {APPS.length} apps
          {(search || category !== "All" || tierFilter !== "all" || sortMode !== "featured") && (
            <button
              onClick={() => { setSearch(""); setCategory("All"); setTierFilter("all"); setSortMode("featured"); }}
              className="text-quantum/60 hover:text-quantum underline transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <WaveDivider variant="celestial" />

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
              key={view}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className={view === "grid" ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5" : "flex flex-col gap-3"}
            >
              {filtered.map((app, i) => {
                const slug = getAppSlugFromPathname(app.links[0]?.href);
                const tier = (slug ? entitlements[slug]?.requiredPlan : undefined) ?? "free";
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
