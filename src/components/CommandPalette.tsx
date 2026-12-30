"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search, X, ArrowRight, Compass, Atom, BookOpen, Database,
  FileText, User, Sun, Moon, Download, CornerDownLeft, Sparkles,
  Crown, LogIn, LogOut, Settings, UserPlus,
} from "lucide-react";
import { useAuth } from "./auth/AuthProvider";
import { toggleKitsuneGlobal } from "@/lib/kitsuneState";
import { cycleCelestialQualityGlobal, useCelestialQuality } from "@/lib/celestialPerformance";
import { getLunarPhase } from "@/lib/celestialAstronomy";

type ItemGroup = "Actions" | "Pages" | "Apps" | "Blog" | "Datasets" | "Documents" | "CV";

interface PaletteItem {
  id: string;
  title: string;
  subtitle: string;
  group: ItemGroup;
  keywords: string;
  href?: string;
  download?: string;
  action?: () => void;
}

const PAGES_AND_CONTENT: Omit<PaletteItem, "action">[] = [
  // Pages
  { id: "page-home", title: "Home", subtitle: "Portfolio & research overview", group: "Pages", keywords: "home hero physics quantum", href: "/" },
  { id: "page-apps", title: "Apps & Tools", subtitle: "26 interactive browser applications", group: "Pages", keywords: "apps tools lab software interactive", href: "/apps" },
  { id: "page-resources", title: "Resources", subtitle: "Hub for open datasets & research documents", group: "Pages", keywords: "resources datasets documents notebooks archive", href: "/resources" },
  { id: "page-datasets", title: "Datasets", subtitle: "Resources · Open scientific datasets (CC0)", group: "Pages", keywords: "resources datasets data json primes particles elements", href: "/datasets" },
  { id: "page-documents", title: "Documents", subtitle: "Resources · Mathematica notebooks & academic papers", group: "Pages", keywords: "resources documents mathematica notebooks pdf papers", href: "/documents" },
  { id: "page-books", title: "Books", subtitle: "Resources · Open treatises & monographs (658-page physics book)", group: "Pages", keywords: "resources books treatise monograph textbook pdf theoretical physics", href: "/books" },
  { id: "page-projects", title: "Projects", subtitle: "Science initiatives & Palestinian cultural heritage", group: "Pages", keywords: "projects science palestine tatreez embroidery heritage", href: "/projects" },
  { id: "page-projects-science", title: "Science Projects", subtitle: "Projects · Integrability, Quantum Info, Theoretical Physics & Math", group: "Pages", keywords: "projects science physics integrability quantum information mathematics", href: "/projects/science" },
  { id: "page-science-integrability", title: "Integrability Lab", subtitle: "Projects · Science · Twist functions, Yang-Baxter, Lax & solitons", group: "Pages", keywords: "science integrability twist function yang baxter lax toda kdv soliton", href: "/projects/science/integrability" },
  { id: "page-science-qis", title: "Quantum Information Science Lab", subtitle: "Projects · Science · Bloch sphere, circuits, Bell CHSH & QEC", group: "Pages", keywords: "science quantum information bloch circuit bell chsh entanglement surface code qec", href: "/projects/science/quantum-information" },
  { id: "page-science-physics", title: "Theoretical Physics Lab", subtitle: "Projects · Science · Book preview, GR geodesics, QFT RG flow & AdS₃/CFT₂", group: "Pages", keywords: "science theoretical physics book pdf treatise geodesics schwarzschild qft higgs rg flow ads cft btz noether", href: "/projects/science/theoretical-physics" },
  { id: "page-science-physics-book", title: "Foundations of Theoretical Physics — Book Studio (658 pp.)", subtitle: "Books · Light & Dark celestial PDF editions, 7 parts, 45 chapters", group: "Documents", keywords: "foundations of theoretical physics book pdf dark mode light mode treatise textbook read download 658 pages chapters studio", href: "/books/foundations-of-theoretical-physics" },
  { id: "page-science-math", title: "Mathematics Studio", subtitle: "Projects · Science · Lie algebras, differential geometry, zeta & chaos", group: "Pages", keywords: "science mathematics lie algebra root system differential geometry riemann zeta conformal chaos", href: "/projects/science/mathematics" },
  { id: "page-projects-palestine", title: "Palestine Projects", subtitle: "Projects · Tiraz (Tatreez), Al-Kharita (Maps) & Al-Diwan (Literature)", group: "Pages", keywords: "projects palestine heritage culture tatreez tiraz maps literature embroidery", href: "/projects/palestine" },
  { id: "page-tatreez", title: "Palestinian Embroidery (Tatreez — Tiraz)", subtitle: "Projects · Palestine · 1,080 motifs, cross-stitch studio, map & Thobe designer", group: "Pages", keywords: "tatreez tiraz palestinian embroidery cross stitch thobe map motifs", href: "/projects/palestine/tatreez" },
  { id: "page-palestine-literature", title: "Palestine in Literature (Al-Diwan)", subtitle: "Projects · Palestine · Darwish, Kanafani, Alareer, ancient scrolls, names timeline & 985 CE PDF", group: "Pages", keywords: "palestine literature al-diwan poetry darwish kanafani alareer books novels scrolls muqaddasi peleset", href: "/projects/palestine/literature" },
  { id: "page-palestine-maps", title: "Historical Maps of Palestine (Al-Kharita)", subtitle: "Projects · Palestine · Open Maps workbench, Survey Explorer & 82 official plates", group: "Pages", keywords: "palestine historical maps al-kharita cartography villages ottoman mandate atlas survey", href: "/projects/palestine/historical-maps" },
  { id: "page-personal", title: "Personal", subtitle: "Hub for blog essays, photography & AI art galleries", group: "Pages", keywords: "personal blog essays photography art music writing", href: "/personal" },
  { id: "page-blog", title: "Blog", subtitle: "Personal · Long-form physics, cosmology & mental model essays", group: "Pages", keywords: "personal blog articles essays writing", href: "/blog" },
  { id: "page-art", title: "Art Gallery", subtitle: "Personal · AI-generated visual artwork and music", group: "Pages", keywords: "personal art gallery images music ai", href: "/art" },
  { id: "page-photography", title: "Photography", subtitle: "Personal · Curated personal photography archive", group: "Pages", keywords: "personal photography photos gallery pictures camera locations", href: "/photography" },
  { id: "page-art-images", title: "AI Image Generations", subtitle: "Personal · Art · Curated diffusion & generative visual gallery", group: "Pages", keywords: "personal art ai images gallery prompts", href: "/art/ai-images" },
  { id: "page-art-music", title: "AI Music Generations", subtitle: "Personal · Art · Levantine & Celtic ambient compositions", group: "Pages", keywords: "personal art ai music audio tracks", href: "/art/ai-music" },
  { id: "page-cv", title: "Curriculum Vitae", subtitle: "Academic profile, publications, talks & coursework", group: "Pages", keywords: "cv resume durham publications education", href: "/cv" },
  { id: "page-pricing", title: "Free, Pro & Max Plans", subtitle: "Upgrade via Stripe, buy a gift code, or redeem a promo code", group: "Pages", keywords: "pricing plans free pro max stripe upgrade gift code membership tier", href: "/pricing" },
  { id: "page-account", title: "Account & Profile", subtitle: "Manage username, email, plan status & security", group: "Pages", keywords: "account profile username password delete security", href: "/account" },
  { id: "page-contact", title: "Contact", subtitle: "Collaborations, postdoc & direct channels", group: "Pages", keywords: "contact email github linkedin message", href: "/contact" },

  // Apps (all 24)
  { id: "app-universe-sandbox", title: "Universe Sandbox", subtitle: "3D astrophysics simulator: N-Body, GR, SPH impacts, climate, life & Dyson swarms", group: "Apps", keywords: "universe sandbox astrophysics gravity general relativity black hole planets climate astrobiology dyson swarm wormhole", href: "/apps/universe-sandbox" },
  { id: "app-wetex", title: "WeTeX — Online LaTeX Studio", subtitle: "Multi-file LaTeX IDE, live compiler, BibTeX, TikZ, SyncTeX & PDF export", group: "Apps", keywords: "wetex latex tex editor compiler pdf bibtex tikz math equations overleaf scientific writing", href: "/apps/wetex" },
  { id: "app-markdown-studio", title: "Markdown Studio", subtitle: "Multi-file Markdown IDE with GFM, KaTeX, Mermaid SVG, Slide Decks & PDF/HTML/ZIP export", group: "Apps", keywords: "markdown studio writer editor gfm mermaid katex slides tables frontmatter export", href: "/apps/markdown-studio" },
  { id: "app-fractal", title: "Fractal Explorer", subtitle: "WebGL2 GPU + Float64 observatory across 10 fractal families", group: "Apps", keywords: "fractal mandelbrot julia burning ship newton webgl2 3d lighting deep zoom", href: "/apps/fractal-explorer" },
  { id: "app-particle", title: "Particle Physics Visualizer", subtitle: "Standard Model, SUSY & 49 particles", group: "Apps", keywords: "particle physics standard model susy", href: "/apps/particle-physics" },
  { id: "app-periodic", title: "Interactive Periodic Table", subtitle: "118 elements, 3D Bohr & quantum orbitals, spectra & temperature simulator", group: "Apps", keywords: "periodic table chemistry elements orbitals spectra temperature", href: "/apps/periodic-table" },
  { id: "app-feynman", title: "Feynman Diagram Generator", subtitle: "QFT diagrams with TikZ LaTeX & SVG export", group: "Apps", keywords: "feynman diagram qft latex tikz svg", href: "/apps/feynman-diagram" },
  { id: "app-earth", title: "Earth Explorer", subtitle: "Interactive 3D globe via CesiumJS", group: "Apps", keywords: "earth globe 3d cesium maps", href: "/apps/earth-explorer" },
  { id: "app-sequences", title: "Sequences & Constants Studio", subtitle: "19 OEIS sequences (Fibonacci, Primes, Catalan) & 15 irrational constants (π, φ, e)", group: "Apps", keywords: "fibonacci prime sieve pi phi golden ratio euler irrational constants sequences oeis ulam spiral", href: "/apps/sequences" },
  { id: "app-wb", title: "Website Builder Pro", subtitle: "Visual drag-and-drop builder & ZIP export", group: "Apps", keywords: "website builder wysiwyg no code html", href: "/apps/website-builder" },
  { id: "app-img-edit", title: "Image Editor", subtitle: "Client-side crop, filters, adjustments & drawing", group: "Apps", keywords: "image editor photo filters crop canvas", href: "/apps/image-editor" },
  { id: "app-media-tools", title: "MediaForge — All-in-One Media Tools", subtitle: "108 tools: video editor, recorders, LUTs, audio EQ/8D/stems, image layers, GIF & inspector", group: "Apps", keywords: "media tools video editor trim merge screen recorder webcam chroma key lut vhs glitch audio equalizer 8d stem splitter vocal remover background remover gif maker exif inspector", href: "/apps/media-tools" },
  { id: "app-imgen", title: "ArtForge AI Image Generator", subtitle: "25+ styles & multi-model text-to-image", group: "Apps", keywords: "ai image generator artforge pollinations", href: "/apps/imgen" },
  { id: "app-chat", title: "AI Chatbot", subtitle: "20+ LLMs, reasoning, vision & markdown", group: "Apps", keywords: "ai chatbot llm coding reasoning", href: "/apps/ai-chatbot" },
  { id: "app-jummal", title: "Hisab Al-Jummal (حساب الجُمَّل)", subtitle: "Arabic Abjad gematria & chronogram solver", group: "Apps", keywords: "hisab jummal arabic abjad gematria", href: "/apps/hisab-jummal" },
  { id: "app-plag", title: "Plagiarism Checker", subtitle: "Text similarity & originality analysis", group: "Apps", keywords: "plagiarism checker nlp text academic", href: "/apps/plagiarism" },
  { id: "app-unicode", title: "Unicode Explorer", subtitle: "Browse all scripts, symbols & emoji", group: "Apps", keywords: "unicode explorer characters symbols", href: "/apps/unicode" },
  { id: "app-pdf", title: "PDF & Image Toolkit", subtitle: "30 tools: merge, split, OCR, Office ↔ PDF, edit, forms, sign, redact & protect", group: "Apps", keywords: "pdf tools merge split extract organize scan compress repair ocr word powerpoint excel html pdfa rotate watermark crop edit forms unlock protect sign redact compare", href: "/apps/pdf-tools" },
  { id: "app-base64", title: "Multimedia Base64 Converter", subtitle: "Encode & decode multimedia Base64", group: "Apps", keywords: "base64 encoder decoder files", href: "/apps/base64" },
  { id: "app-font", title: "Unicode Font Generator", subtitle: "Bold, italic, script, fraktur & monospace", group: "Apps", keywords: "unicode font generator typography", href: "/apps/font-generator" },
  { id: "app-qr", title: "QR Code Generator", subtitle: "Customisable QR codes & error correction", group: "Apps", keywords: "qr code generator", href: "/apps/qr-generator" },
  { id: "app-graph", title: "Graphing Calculator", subtitle: "Full-viewport Desmos-grade calculus, polar, implicit & regression studio", group: "Apps", keywords: "graphing calculator plot equations polar parametric calculus regression katex math", href: "/apps/graphing-calculator" },
  { id: "app-2048", title: "2048 Tile", subtitle: "Classic sliding tile math puzzle", group: "Apps", keywords: "2048 game puzzle", href: "/apps/2048" },
  { id: "app-chess", title: "Celestial Chess", subtitle: "2D/3D chess with full rules & AI", group: "Apps", keywords: "chess game 3d strategy", href: "/apps/chess" },
  { id: "app-celestia", title: "Celestia", subtitle: "3D space simulation (external viewer)", group: "Apps", keywords: "celestia astronomy 3d space", href: "/apps/celestia" },
  { id: "app-stellarium", title: "Stellarium", subtitle: "Web planetarium & night sky (external viewer)", group: "Apps", keywords: "stellarium planetarium stars sky", href: "/apps/stellarium" },

  // Blog posts
  { id: "blog-reading", title: "The Theoretical Physicist's Roadmap", subtitle: "Recommended books & papers across physics domains", group: "Blog", keywords: "reading list books papers cft integrability gr susy", href: "/blog/recommended-physics-reading-list" },
  { id: "blog-scale", title: "From Planck to the Cosmic Web", subtitle: "62 orders of magnitude from quantum foam to multiverse", group: "Blog", keywords: "scale universe planck cosmic web cosmology", href: "/blog/scale-of-the-universe" },
  { id: "blog-calendar", title: "The Cosmic Calendar", subtitle: "13.8 billion years compressed into one cosmic year", group: "Blog", keywords: "cosmic calendar carl sagan cosmology timeline", href: "/blog/the-cosmic-calendar" },
  { id: "blog-toolkit", title: "The Physicist's Toolkit: 7 Sanity Checks", subtitle: "Dimensional analysis, limits, Noether & toy models", group: "Blog", keywords: "physicist toolkit sanity checks mental models limits", href: "/blog/physicists-toolkit-sanity-checks" },

  // Datasets
  { id: "ds-particles", title: "Fundamental & Supersymmetric Particles", subtitle: "61 particles · 24 SUSY partners (JSON, CC0)", group: "Datasets", keywords: "dataset particles susy physics json", href: "/datasets" },
  { id: "ds-primes", title: "First 1M Prime Numbers", subtitle: "1,000,000 primes up to 15,485,863 (JSON, CC0)", group: "Datasets", keywords: "dataset prime numbers mathematics json", href: "/datasets" },
  { id: "ds-elements", title: "Chemical Elements", subtitle: "118 periodic table elements & properties (JSON, CC0)", group: "Datasets", keywords: "dataset chemical elements chemistry periodic", href: "/datasets" },

  // Documents
  { id: "doc-defect", title: "Defect Sum (Mathematica)", subtitle: "Twist function zeros, poles, levels & defect sum", group: "Documents", keywords: "defect sum twist function integrability notebook", href: "/documents" },
  { id: "doc-twisted", title: "SU(2) Twisted η/λ Sigma Models", subtitle: "Lax matrix, Lagrangian & metric notebooks (JHEP 2025)", group: "Documents", keywords: "su2 eta lambda twisted sigma model jhep notebook", href: "/documents" },
  { id: "doc-metric", title: "General Relativity Metric Calculator", subtitle: "Christoffel, Riemann, Ricci & Einstein tensors (.nb)", group: "Documents", keywords: "metric general relativity tensors riemann notebook", href: "/documents" },
  { id: "doc-sun", title: "SU(N) Generators (Mathematica)", subtitle: "Fundamental representation, structure constants & d-coefficients", group: "Documents", keywords: "su n lie algebra generators notebook", href: "/documents" },
  { id: "doc-academic", title: "Academic Exams & Problem Sets", subtitle: "QED, QFT I/II, GR, Group Theory, Standard Model PDFs", group: "Documents", keywords: "academic homework exam qed qft gr standard model pdf", href: "/documents" },

  // CV sections
  { id: "cv-profile", title: "CV: Research Profile & Interests", subtitle: "Integrable sigma models, QFT & string theory", group: "CV", keywords: "cv profile research interests", href: "/cv#profile" },
  { id: "cv-education", title: "CV: Education & Degrees", subtitle: "PhD & MSc Durham University, BSc Birzeit University", group: "CV", keywords: "cv education phd msc bsc durham birzeit", href: "/cv#education" },
  { id: "cv-publications", title: "CV: Publications & Preprints", subtitle: "Twists of Trigonometric Sigma Models (JHEP 2025)", group: "CV", keywords: "cv publications jhep arxiv paper", href: "/cv#publications" },
  { id: "cv-experience", title: "CV: Experience & Teaching", subtitle: "7 physics & math modules taught at Durham", group: "CV", keywords: "cv teaching assistant durham experience", href: "/cv#experience" },
  { id: "cv-awards", title: "CV: Honours, Awards & Grants", subtitle: "UKRI STFC Studentship, Global Masters, Distinction", group: "CV", keywords: "cv awards grants stfc scholarship", href: "/cv#awards-grants" },
  { id: "cv-skills", title: "CV: Technical & Scientific Skills", subtitle: "Mathematica, Python, TypeScript, Next.js & physics", group: "CV", keywords: "cv skills technical python mathematica", href: "/cv#skills" },
  { id: "cv-referees", title: "CV: Academic Referees", subtitle: "Faculty contacts & references", group: "CV", keywords: "cv referees references contacts", href: "/cv#referees" },
];

const GROUP_ICON: Record<ItemGroup, typeof Compass> = {
  Actions: Sun,
  Pages: Compass,
  Apps: Atom,
  Blog: BookOpen,
  Datasets: Database,
  Documents: FileText,
  CV: User,
};

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

function CommandPaletteDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { user, profile, effectivePlan, signOut } = useAuth();
  const { quality, setting } = useCelestialQuality();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lunar = useMemo(() => getLunarPhase(), []);

  const items: PaletteItem[] = useMemo(() => {
    const isDark = resolvedTheme !== "light";
    const qualityLabel = setting === "auto" ? `Auto (${quality})` : setting;
    const actionItems: PaletteItem[] = [
      {
        id: "action-theme",
        title: `Switch to ${isDark ? "Light (Solstice)" : "Dark (Lunar)"} Theme`,
        subtitle: "Toggle Celestial Mirage colour scheme",
        group: "Actions",
        keywords: "theme dark light solar lunar mode toggle switch",
        action: () => setTheme(isDark ? "light" : "dark"),
      },
      {
        id: "action-quality",
        title: `Cycle Celestial Visual Quality (${qualityLabel})`,
        subtitle: "Switch between Auto, High 3D, Balanced, or Lite performance tiers",
        group: "Actions",
        keywords: "celestial quality performance 3d lite balanced high fps gpu",
        action: () => cycleCelestialQualityGlobal(),
      },
      {
        id: "action-kitsune",
        title: "Toggle Azurite Kitsune (3D Companion)",
        subtitle: "Show or hide the 3D nine-tailed fox companion",
        group: "Actions",
        keywords: "kitsune fox azurite 3d pet companion toggle",
        action: () => toggleKitsuneGlobal(),
      },
      {
        id: "action-cv-full",
        title: "Download Full CV (PDF)",
        subtitle: "Rashad_Hamidi_CV.pdf",
        group: "Actions",
        keywords: "download full cv pdf resume",
        href: "/documents/cv.pdf",
        download: "Rashad_Hamidi_CV.pdf",
      },
      {
        id: "action-cv-short",
        title: "Download Short CV (PDF)",
        subtitle: "Rashad_Hamidi_CV_Short.pdf",
        group: "Actions",
        keywords: "download short concise cv pdf",
        href: "/documents/cv-short.pdf",
        download: "Rashad_Hamidi_CV_Short.pdf",
      },
      ...(user
        ? [
          {
            id: "action-account",
            title: `Manage Account (@${profile?.username ?? "explorer"} · ${effectivePlan.toUpperCase()})`,
            subtitle: "Edit username, inspect Free/Pro plan, or update security",
            group: "Actions" as const,
            keywords: "account profile username plan pro free settings",
            href: "/account",
          },
          {
            id: "action-signout",
            title: "Sign Out",
            subtitle: `End session for ${user.email ?? "current account"}`,
            group: "Actions" as const,
            keywords: "sign out logout session",
            action: () => {
              void signOut();
            },
          },
        ]
        : [
          {
            id: "action-signin",
            title: "Sign In",
            subtitle: "Log in with your email and password",
            group: "Actions" as const,
            keywords: "sign in login account email",
            href: "/login",
          },
          {
            id: "action-signup",
            title: "Create Free Account",
            subtitle: "Sign up with email and a customisable username",
            group: "Actions" as const,
            keywords: "sign up register create account username free",
            href: "/signup",
          },
        ]),
    ];
    return [...actionItems, ...PAGES_AND_CONTENT];
  }, [resolvedTheme, setTheme, quality, setting, user, profile?.username, effectivePlan, signOut]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    const terms = q.split(/\s+/);
    return items.filter((item) => {
      const hay = `${item.title} ${item.subtitle} ${item.group} ${item.keywords}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [items, query]);

  useEffect(() => {
    const prevActive = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = prevOverflow;
      if (prevActive && typeof prevActive.focus === "function") {
        prevActive.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(`[data-palette-index="${selectedIndex}"]`);
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const executeItem = useCallback(
    (item: PaletteItem) => {
      onClose();
      if (item.action) {
        item.action();
        return;
      }
      if (item.download && item.href) {
        const a = document.createElement("a");
        a.href = item.href;
        a.download = item.download;
        a.click();
        return;
      }
      if (item.href) {
        router.push(item.href);
      }
    },
    [onClose, router]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const dialog = e.currentTarget as HTMLElement;
        const focusables = dialog.querySelectorAll<HTMLElement>(
          'input, button, a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if (filtered.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % filtered.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const target = filtered[selectedIndex];
        if (target) executeItem(target);
      }
    },
    [filtered, selectedIndex, executeItem, onClose]
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/45 dark:bg-black/70 backdrop-blur-md" />

      {/* Modal */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -12 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-modal="true"
        aria-label="Quantum Command Palette"
        className="relative z-10 w-full max-w-2xl glass-card border border-nebula/30 dark:border-quantum/25 shadow-2xl overflow-hidden"
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-foreground/10 dark:border-white/10">
          <Search size={17} className="text-quantum flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search apps, essays, datasets, CV sections, or actions..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-foreground/35 focus:outline-none font-sans"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedIndex(0);
              }}
              className="p-1 text-foreground/40 hover:text-foreground transition-colors cursor-pointer"
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-[10px] font-mono px-2 py-1 rounded-md bg-foreground/5 dark:bg-white/5 border border-foreground/10 dark:border-white/10 text-foreground/50 hover:text-foreground cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Results list */}
        <div ref={listRef} className="max-h-[58vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs font-mono text-foreground/40">
              No matching destinations or actions for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              const GroupIcon =
                item.id === "action-theme"
                  ? resolvedTheme !== "light"
                    ? Sun
                    : Moon
                  : item.id === "action-kitsune" || item.id === "action-quality"
                    ? Sparkles
                    : item.id === "action-account" || item.id === "page-pricing"
                      ? Crown
                      : item.id === "action-signin"
                        ? LogIn
                        : item.id === "action-signup"
                          ? UserPlus
                          : item.id === "action-signout"
                            ? LogOut
                            : item.id === "page-account"
                              ? Settings
                              : item.download
                                ? Download
                                : GROUP_ICON[item.group];

              return (
                <button
                  key={item.id}
                  type="button"
                  data-palette-index={idx}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`w-full text-left flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer ${active
                    ? "bg-quantum/15 border border-quantum/35"
                    : "border border-transparent hover:bg-foreground/[0.05] dark:hover:bg-white/5"
                    }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${active
                      ? "bg-quantum/20 text-quantum"
                      : "bg-foreground/[0.06] dark:bg-white/5 text-foreground/55"
                      }`}
                  >
                    <GroupIcon size={15} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-foreground/45 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/5 border border-foreground/10 dark:border-white/8 text-foreground/55 flex-shrink-0">
                    {item.group}
                  </span>
                  {active && (
                    <ArrowRight size={13} className="text-quantum flex-shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2.5 border-t border-foreground/10 dark:border-white/8 bg-foreground/[0.04] dark:bg-black/20 flex items-center justify-between gap-2 text-[11px] font-mono text-foreground/45">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-foreground/5 dark:bg-white/5 border border-foreground/10 dark:border-white/10">↑↓</kbd> Navigate
            </span>
            <span className="flex items-center gap-1">
              <CornerDownLeft size={11} /> Open
            </span>
            <span className="hidden sm:inline text-lunar-400 dark:text-lunar-300/75">
              {lunar.emoji} {lunar.name} ({lunar.illumination}%)
            </span>
          </div>
          <span>{filtered.length} results</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  return (
    <AnimatePresence>
      {open && <CommandPaletteDialog onClose={onClose} />}
    </AnimatePresence>
  );
}
