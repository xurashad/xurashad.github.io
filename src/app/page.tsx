"use client";

import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  Atom, Database, User, Mail,
  ArrowRight, ChevronDown, ChevronUp, Zap, Star, Code2, Sparkles,
  GitFork, Infinity as InfinityIcon, Calendar, Orbit, LayoutGrid, Play, Pause, Compass,
} from "lucide-react";
import { CelestialHeroField } from "@/components/celestial/CelestialHeroField";
import { CelestialOrreryLoader } from "@/components/celestial/CelestialOrreryLoader";
import { HomepageObservatoryLoader } from "@/components/celestial/HomepageObservatoryLoader";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import { QuantumFluxManifold3D, type QuantumEquationId } from "@/components/celestial/QuantumFluxManifold3D";
import { WaveDivider } from "@/components/ui";

/* ─── Typing Headline ─────────────────────────────────────────────────────── */
const TITLES = [
  "Theoretical Physicist",
  "Mathematician",
  "Data Scientist",
  "AI Enthusiast",
];

function TypedTitle() {
  const [index, setIndex] = useState(0);
  const [display, setDisplay] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [pause, setPause] = useState(false);

  useEffect(() => {
    if (pause) {
      const t = setTimeout(() => { setPause(false); setDeleting(true); }, 2000);
      return () => clearTimeout(t);
    }
    const full = TITLES[index % TITLES.length];
    const speed = deleting ? 40 : 80;

    const t = setTimeout(() => {
      if (!deleting) {
        const next = full.slice(0, display.length + 1);
        setDisplay(next);
        if (next === full) setPause(true);
      } else {
        const next = display.slice(0, -1);
        setDisplay(next);
        if (next === "") {
          setDeleting(false);
          setIndex((i) => i + 1);
        }
      }
    }, speed);

    return () => clearTimeout(t);
  }, [display, deleting, index, pause]);

  return (
    <span className="text-quantum font-mono">
      {display}
      <span className="animate-blink border-r-2 border-quantum ml-0.5">&nbsp;</span>
    </span>
  );
}

/* ─── Stats ───────────────────────────────────────────────────────────────── */
const STATS = [
  { value: "3+", label: "Research Papers", icon: Star },
  { value: "3", label: "Open Datasets", icon: Database },
  { value: "26", label: "Apps Built", icon: Code2 },
  { value: "∞", label: "Passion", icon: Zap },
];

/* ─── Quick Links ─────────────────────────────────────────────────────────── */
const QUICK_LINKS = [
  { href: "/apps", icon: Atom, label: "Apps", color: "text-quantum", bg: "bg-quantum/10", variant: "quantum" as const, desc: "Software & tools", subBadges: [] as string[] },
  { href: "/resources", icon: Database, label: "Resources", color: "text-nebula-600 dark:text-nebula-300", bg: "bg-nebula/10", variant: "nebula" as const, desc: "Datasets & documents", subBadges: ["Datasets", "Documents"] },
  { href: "/projects", icon: Compass, label: "Projects", color: "text-[#A8202A] dark:text-[#E86670]", bg: "bg-[#A8202A]/10", variant: "crimson" as const, desc: "Science & Palestinian heritage", subBadges: ["Science", "Palestine"] },
  { href: "/personal", icon: Sparkles, label: "Personal", color: "text-indigo-600 dark:text-lunar-300", bg: "bg-aurora/10", variant: "lunar" as const, desc: "Essays, art & photography", subBadges: ["Blog", "Art", "Photography"] },
  { href: "/cv", icon: User, label: "CV", color: "text-amber-600 dark:text-solar-300", bg: "bg-solar-400/12", variant: "solar" as const, desc: "Orbital career path", subBadges: [] as string[] },
  { href: "/contact", icon: Mail, label: "Contact", color: "text-quantum dark:text-fluor-cyan", bg: "bg-nebula/10", variant: "stellar" as const, desc: "Quantum entanglement", subBadges: [] as string[] },
];

/* ─── Equations ───────────────────────────────────────────────────────────── */
interface PhysicsEquation {
  id: string;
  label: string;
  domain: string;
  eq: string;
  color: string;
  insight: string;
  wavePrimary: [string, string, string];
  waveSecondary: [string, string, string];
  duration: number;
}

const EQUATIONS: PhysicsEquation[] = [
  {
    id: "yang-baxter",
    label: "Yang-Baxter",
    domain: "Integrable Models",
    eq: "R₁₂ R₁₃ R₂₃ = R₂₃ R₁₃ R₁₂",
    color: "text-quantum",
    insight: "Guarantees multi-particle scattering factorizes into two-body interactions, unlocking exact solvability in 1+1D quantum field theories.",
    wavePrimary: [
      "M0,30 C45,8 95,52 150,30 C205,8 255,52 300,30 C345,8 380,22 400,30",
      "M0,30 C45,52 95,8 150,30 C205,52 255,8 300,30 C345,52 380,38 400,30",
      "M0,30 C45,8 95,52 150,30 C205,8 255,52 300,30 C345,8 380,22 400,30",
    ],
    waveSecondary: [
      "M0,30 C40,20 80,40 120,30 C160,20 200,40 240,30 C280,20 320,40 360,30 C380,24 395,28 400,30",
      "M0,30 C40,40 80,20 120,30 C160,40 200,20 240,30 C280,40 320,20 360,30 C380,36 395,32 400,30",
      "M0,30 C40,20 80,40 120,30 C160,20 200,40 240,30 C280,20 320,40 360,30 C380,24 395,28 400,30",
    ],
    duration: 2.8,
  },
  {
    id: "lax",
    label: "Lax Connection",
    domain: "Classical Integrability",
    eq: "∂₊L₋ − ∂₋L₊ + [L₊, L₋] = 0",
    color: "text-nebula-600 dark:text-nebula-300",
    insight: "Zero-curvature condition in light-cone coordinates whose monodromy matrix generates an infinite tower of conserved charges.",
    wavePrimary: [
      "M0,30 C60,12 120,48 200,30 C280,12 340,48 400,30",
      "M0,30 C60,48 120,12 200,30 C280,48 340,12 400,30",
      "M0,30 C60,12 120,48 200,30 C280,12 340,48 400,30",
    ],
    waveSecondary: [
      "M0,30 C50,24 100,36 160,30 C220,24 280,36 340,30 C370,27 385,29 400,30",
      "M0,30 C50,36 100,24 160,30 C220,36 280,24 340,30 C370,33 385,31 400,30",
      "M0,30 C50,24 100,36 160,30 C220,24 280,36 340,30 C370,27 385,29 400,30",
    ],
    duration: 3.4,
  },
  {
    id: "schrodinger",
    label: "Schrödinger",
    domain: "Quantum Mechanics",
    eq: "iℏ ∂ψ/∂t = Ĥψ",
    color: "text-aurora-400",
    insight: "Governs unitary time evolution of quantum states, linking energy eigenstates directly to interference frequencies.",
    wavePrimary: [
      "M0,30 C50,10 100,50 150,30 C200,10 250,50 300,30 C350,10 380,20 400,30",
      "M0,30 C50,50 100,10 150,30 C200,50 250,10 300,30 C350,50 380,40 400,30",
      "M0,30 C50,10 100,50 150,30 C200,10 250,50 300,30 C350,10 380,20 400,30",
    ],
    waveSecondary: [
      "M0,30 C40,22 80,38 120,30 C160,22 200,38 240,30 C280,22 320,38 360,30 C380,24 395,28 400,30",
      "M0,30 C40,38 80,22 120,30 C160,38 200,22 240,30 C280,38 320,22 360,30 C380,36 395,32 400,30",
      "M0,30 C40,22 80,38 120,30 C160,22 200,38 240,30 C280,22 320,38 360,30 C380,24 395,28 400,30",
    ],
    duration: 3.0,
  },
  {
    id: "dirac",
    label: "Dirac",
    domain: "Relativistic Fermions",
    eq: "(iγᵘ∂ᵤ − m)ψ = 0",
    color: "text-quantum",
    insight: "Unifies special relativity and quantum mechanics for spin-½ particles, naturally predicting spinors and antimatter.",
    wavePrimary: [
      "M0,30 C35,14 70,46 105,30 C140,14 175,46 210,30 C245,14 280,46 315,30 C350,14 375,40 400,30",
      "M0,30 C35,46 70,14 105,30 C140,46 175,14 210,30 C245,46 280,14 315,30 C350,46 375,20 400,30",
      "M0,30 C35,14 70,46 105,30 C140,14 175,46 210,30 C245,14 280,46 315,30 C350,14 375,40 400,30",
    ],
    waveSecondary: [
      "M0,30 C30,22 60,38 90,30 C120,22 150,38 180,30 C210,22 240,38 270,30 C300,22 330,38 360,30 C380,25 390,32 400,30",
      "M0,30 C30,38 60,22 90,30 C120,38 150,22 180,30 C210,38 240,22 270,30 C300,38 330,22 360,30 C380,35 390,28 400,30",
      "M0,30 C30,22 60,38 90,30 C120,22 150,38 180,30 C210,22 240,38 270,30 C300,22 330,38 360,30 C380,25 390,32 400,30",
    ],
    duration: 2.3,
  },
  {
    id: "polyakov",
    label: "Polyakov Action",
    domain: "String Theory",
    eq: "S = −T/2 ∫ d²σ √−h hᵃᵇ ∂ₐXᵘ ∂ᵦXᵤ",
    color: "text-olive-600 dark:text-olive-400",
    insight: "Describes a 1D string sweeping out a 2D worldsheet in target spacetime with Weyl and diffeomorphism invariance.",
    wavePrimary: [
      "M0,30 C80,6 160,54 240,30 C300,12 350,42 400,30",
      "M0,30 C80,54 160,6 240,30 C300,48 350,18 400,30",
      "M0,30 C80,6 160,54 240,30 C300,12 350,42 400,30",
    ],
    waveSecondary: [
      "M0,30 C55,16 110,44 175,30 C240,16 300,44 360,30 C380,24 392,28 400,30",
      "M0,30 C55,44 110,16 175,30 C240,44 300,16 360,30 C380,36 392,32 400,30",
      "M0,30 C55,16 110,44 175,30 C240,16 300,44 360,30 C380,24 392,28 400,30",
    ],
    duration: 3.8,
  },
];

/* ─── Featured Publications ───────────────────────────────────────────────── */
const FEATURED_PUBS = [
  {
    title: "Twists of Trigonometric Sigma Models",
    journal: "Journal of High Energy Physics",
    year: "2025",
    tags: ["Integrable Models", "σ-models", "Publication"],
    color: "border-nebula/30",
    link: "https://doi.org/10.1007/JHEP08(2025)090",
  },
];

/* ─── Featured Interactive Lab ────────────────────────────────────────────── */
const FEATURED_LAB_APPS = [
  {
    title: "Particle Physics Visualizer",
    category: "Scientific",
    desc: "Explore 49 particles across the Standard Model, Supersymmetry, and Hadrons — filter and sort by mass, charge, and spin.",
    href: "/apps/particle-physics",
    image: "/images/apps_backgrounds/particle-physics.jfif",
    icon: Atom,
    accent: "text-quantum border-quantum/25 hover:border-quantum/45",
  },
  {
    title: "Feynman Diagram Generator",
    category: "QFT · LaTeX",
    desc: "Compose interactive Feynman diagrams in the browser and export publication-ready TikZ LaTeX code or crisp SVGs.",
    href: "/apps/feynman-diagram",
    image: "/images/apps_backgrounds/feynman-diagram.jfif",
    icon: GitFork,
    accent: "text-nebula-600 dark:text-nebula-300 border-nebula/25 hover:border-nebula/45",
  },
  {
    title: "Fractal Explorer",
    category: "Mathematics · WebGL2",
    desc: "GPU-accelerated fractal observatory spanning 10 complex families, DS64 deep zoom, 3D relief lighting, Orbit Probe Lyapunov analysis, and 4K export.",
    href: "/apps/fractal-explorer",
    image: "/images/apps_backgrounds/fractal-explorer.jfif",
    icon: InfinityIcon,
    accent: "text-aurora-400 border-aurora/25 hover:border-aurora/45",
  },
];

/* ─── Latest Longform Essays ──────────────────────────────────────────────── */
const FEATURED_ESSAYS = [
  {
    id: "physicists-toolkit-sanity-checks",
    title: "The Physicist's Toolkit: 7 Quick Tricks to Check Your Work When There's No Answer Key",
    category: "Theoretical Physics",
    date: "2026-11-09",
    image: "/images/blog/physicists-tricks/physicists-toolkit-hero.jpg",
    excerpt: "Dimensional analysis, compatibility conditions, extreme limits, and Noether symmetry checks for catching errors without an answer key.",
  },
  {
    id: "recommended-physics-reading-list",
    title: "The Theoretical Physicist's Roadmap: Recommended Books & Papers",
    category: "Reading Guides",
    date: "2026-11-01",
    image: "/images/blog/books/physics-library-cover.jpg",
    excerpt: "A curated pedagogical guide from Conformal Field Theory and Integrability to General Relativity, Supersymmetry, and Quantum Gravity.",
  },
  {
    id: "scale-of-the-universe",
    title: "From Planck to the Cosmic Web",
    category: "Cosmology",
    date: "2026-11-01",
    image: "/images/blog/scale/quantum-to-galaxy.jpg",
    excerpt: "Mapping 62 orders of magnitude from spacetime foam at 10⁻³⁵ m to the 93-billion-light-year observable cosmos.",
  },
  {
    id: "the-cosmic-calendar",
    title: "The Cosmic Calendar",
    category: "Cosmology",
    date: "2026-11-01",
    image: "/images/blog/calendar/cosmic-calendar-cover.jpg",
    excerpt: "Compressing 13.8 billion years of cosmic history into a single calendar year — where human history occupies the final ten seconds.",
  },
];

/* ─── Interactive Quantum State Analysis Card ────────────────────────────── */
function QuantumStateCard({
  selectedId,
  onSelect,
}: {
  selectedId: QuantumEquationId;
  onSelect: (id: QuantumEquationId) => void;
}) {
  const activeEq = EQUATIONS.find((e) => e.id === selectedId) ?? EQUATIONS[0];

  return (
    <CelestialCard3D
      variant="stellar"
      depth="subtle"
      fluxBorder
      cornerSigils
      animate={false}
      className="p-6 sm:p-8 relative overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 mb-5 relative z-10">
        <div className="text-xs font-mono text-foreground/45 tracking-widest">
          Ψ(x,t) — 3D QUANTUM FLUX MANIFOLD
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-quantum/10 text-quantum border border-quantum/25">
          {activeEq.domain}
        </span>
      </div>

      {/* Live 3D projected manifold canvas modulated by selected equation */}
      <div className="relative h-36 mb-5 overflow-hidden rounded-xl bg-foreground/[0.04] dark:bg-black/35 border border-foreground/10 dark:border-white/10 celestial-z-1">
        <QuantumFluxManifold3D equationId={activeEq.id as QuantumEquationId} />
        <div className="pointer-events-none absolute bottom-2 right-2.5 text-[9px] font-mono uppercase tracking-widest text-foreground/40">
          3D Projection · Move pointer to tilt
        </div>
      </div>

      {/* Interactive Equations List */}
      <div className="space-y-1.5 relative z-10" role="listbox" aria-label="Select physics equation">
        {EQUATIONS.map((eq) => {
          const isSelected = eq.id === activeEq.id;
          return (
            <motion.button
              key={eq.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => onSelect(eq.id as QuantumEquationId)}
              whileHover={{ x: 4 }}
              className={`w-full flex items-center justify-between gap-3 text-xs font-mono px-3 py-2 rounded-lg border transition-all cursor-pointer text-left ${isSelected
                ? "bg-quantum/12 border-quantum/40 shadow-[0_0_16px_rgba(0,229,255,0.12)]"
                : "border-transparent hover:bg-nebula/8 hover:border-nebula/20"
                }`}
            >
              <span className={isSelected ? "text-foreground/90 font-semibold" : "text-foreground/50"}>
                {eq.label}
              </span>
              <span className={`${eq.color} tracking-wider truncate`}>{eq.eq}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Physical Insight Panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeEq.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="mt-4 p-3.5 rounded-xl bg-foreground/[0.03] dark:bg-black/30 border border-foreground/10 dark:border-white/10 relative z-10"
        >
          <div className="text-[10px] font-mono uppercase tracking-widest text-quantum/85 mb-1">
            {"// "}{activeEq.label} · {activeEq.domain}
          </div>
          <p className="text-xs text-foreground/65 leading-relaxed">
            {activeEq.insight}
          </p>
        </motion.div>
      </AnimatePresence>

      {/* Decorative glows — celestial */}
      <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-nebula/10 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-8 -left-8 w-28 h-28 rounded-full bg-aurora/10 blur-2xl pointer-events-none" />
      <div className="absolute top-1/2 right-1/4 w-20 h-20 rounded-full bg-quantum/8 blur-xl pointer-events-none" />
    </CelestialCard3D>
  );
}

/* ─── Floating Cosmic Elements ───────────────────────────────────────────── */
function FloatingCosmicElements() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* Faceted Azurite Crystal */}
      <motion.div
        className="absolute top-[14%] left-[7%]"
        animate={{
          y: [-10, 10, -10],
          rotate: [-8, 12, -8],
          opacity: [0.28, 0.65, 0.28],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg width="20" height="26" viewBox="0 0 20 26" fill="none" aria-hidden="true">
          <polygon points="10,1 18,9 14,25 6,25 2,9" fill="rgba(0,229,255,0.14)" stroke="rgba(0,229,255,0.45)" strokeWidth="1" />
          <line x1="10" y1="1" x2="10" y2="25" stroke="rgba(192,132,252,0.4)" strokeWidth="0.7" />
        </svg>
      </motion.div>

      {/* Crescent Moonstone */}
      <motion.div
        className="absolute top-[33%] right-[10%]"
        animate={{
          y: [0, -14, 0],
          rotate: [0, 15, 0],
          opacity: [0.25, 0.6, 0.25],
        }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay: 1 }}
      >
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M14 4A7 7 0 1 0 17 14A5.5 5.5 0 1 1 14 4Z" fill="rgba(165,180,252,0.22)" stroke="rgba(199,210,254,0.48)" strokeWidth="1" />
        </svg>
      </motion.div>

      {/* Solar Diamond Star */}
      <motion.div
        className="absolute bottom-[24%] left-[14%]"
        animate={{
          y: [0, -18, 0],
          scale: [1, 1.15, 1],
          opacity: [0.22, 0.55, 0.22],
        }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
      >
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <polygon points="10,1 12.2,7.8 19,10 12.2,12.2 10,19 7.8,12.2 1,10 7.8,7.8" fill="rgba(252,211,77,0.22)" stroke="rgba(252,211,77,0.45)" strokeWidth="0.8" />
        </svg>
      </motion.div>

      <motion.div
        className="absolute top-[60%] right-[20%] w-1.5 h-1.5 bg-stardust/40 rounded-full"
        animate={{
          y: [0, -12, 0],
          opacity: [0.25, 0.7, 0.25],
        }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 3 }}
      />
      <motion.div
        className="absolute top-[80%] left-[40%]"
        animate={{ rotate: 360, opacity: [0.15, 0.45, 0.15] }}
        transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
      >
        <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <polygon points="10,0 12.5,7.5 20,10 12.5,12.5 10,20 7.5,12.5 0,10 7.5,7.5" fill="rgba(192,132,252,0.22)" />
        </svg>
      </motion.div>
    </div>
  );
}

function HomeViewSwitcher({
  view,
  onChange,
}: {
  view: "observatory" | "classic";
  onChange: (next: "observatory" | "classic") => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Homepage view mode"
      className="pointer-events-auto inline-flex items-center p-1 rounded-full glass border border-quantum/35 backdrop-blur-xl shadow-[0_0_24px_rgba(37,99,235,0.22)]"
    >
      <button
        type="button"
        role="tab"
        aria-selected={view === "observatory"}
        onClick={() => onChange("observatory")}
        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono transition-all cursor-pointer ${view === "observatory"
            ? "bg-gradient-to-r from-quantum/90 via-indigo-500/90 to-fluor-violet/90 text-white shadow-[0_0_16px_rgba(124,58,237,0.45)]"
            : "text-foreground/70 dark:text-white/70 hover:text-foreground dark:hover:text-white"
          }`}
      >
        <Orbit size={13} />
        <span>3D Observatory</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === "classic"}
        onClick={() => onChange("classic")}
        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono transition-all cursor-pointer ${view === "classic"
            ? "bg-gradient-to-r from-quantum/90 via-indigo-500/90 to-fluor-violet/90 text-white shadow-[0_0_16px_rgba(124,58,237,0.45)]"
            : "text-foreground/70 dark:text-white/70 hover:text-foreground dark:hover:text-white"
          }`}
      >
        <LayoutGrid size={13} />
        <span>Classic View</span>
      </button>
    </div>
  );
}

/* ─── Main Hero Page ─────────────────────────────────────────────────────── */
export default function HomePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [homeView, setHomeView] = useState<"observatory" | "classic">("observatory");
  const [introCollapsed, setIntroCollapsed] = useState(false);
  const [orbitsPaused, setOrbitsPaused] = useState(false);
  const [planetFocused, setPlanetFocused] = useState(false);
  const [selectedEqId, setSelectedEqId] = useState<QuantumEquationId>("yang-baxter");
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);
  const heroOp = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  useEffect(() => {
    if (homeView === "observatory") {
      window.scrollTo(0, 0);
      document.body.dataset.observatoryFullpage = "true";
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      document.documentElement.style.overscrollBehavior = "none";
      document.body.style.overscrollBehavior = "none";
    } else {
      delete document.body.dataset.observatoryFullpage;
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      document.documentElement.style.overscrollBehavior = "";
      document.body.style.overscrollBehavior = "";
    }

    return () => {
      delete document.body.dataset.observatoryFullpage;
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      document.documentElement.style.overscrollBehavior = "";
      document.body.style.overscrollBehavior = "";
    };
  }, [homeView]);

  const switchToObservatory = () => {
    setHomeView("observatory");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const switchToClassic = () => {
    setHomeView("classic");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleHeroEqClick = (id: QuantumEquationId) => {
    setSelectedEqId(id);
    const el = document.getElementById("quantum-manifold");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <div ref={containerRef} className="relative overflow-x-hidden">
      {homeView === "observatory" ? (
        <section
          aria-label="Celestial 3D Observatory Home"
          className="fixed inset-0 z-10 w-screen h-[100dvh] overflow-hidden"
        >
          {/* Full-Viewport Transparent Interactive 3D Planetary Observatory */}
          <div className="absolute inset-0 w-full h-full">
            <HomepageObservatoryLoader
              onSwitchToClassic={switchToClassic}
              introCollapsed={introCollapsed}
              paused={orbitsPaused}
              onTogglePause={() => setOrbitsPaused((p) => !p)}
              onFocusChange={setPlanetFocused}
            />
          </div>

          {/* Floating Clear Top Personal Introduction (pointer-events-none wrapper lets empty-space clicks trigger CosmicBackdrop waves & 3D orbit/zoom) */}
          <header className="pointer-events-none absolute top-0 inset-x-0 z-20 pt-[4.75rem] sm:pt-20 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0 max-w-xl">
                <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-0.5">
                  <h1 className="font-serif font-bold leading-tight">
                    <span className="text-2xl sm:text-3xl lg:text-4xl gradient-text-fluor drop-shadow-[0_0_24px_rgba(56,189,248,0.18)]">
                      Rashad Hamidi
                    </span>
                  </h1>
                  <span
                    className={`${planetFocused ? "hidden sm:inline " : ""}text-xl sm:text-2xl lg:text-[2rem] font-bold gradient-text-fluor overflow-visible pb-0.5 drop-shadow-[0_0_20px_rgba(192,132,252,0.16)]`}
                    style={{
                      fontFamily: '"DecoTypeThuluth", serif',
                      lineHeight: 1.35,
                      direction: "rtl",
                    }}
                    lang="ar"
                  >
                    رشاد حميدي
                  </span>
                </div>

                {!introCollapsed && (
                  <div className={planetFocused ? "hidden sm:block mt-1 space-y-1" : "mt-1 space-y-1"}>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm font-medium text-quantum dark:text-fluor-cyan">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full glass border border-quantum/30 text-[10px] font-mono text-quantum">
                        <Sparkles size={10} className="text-fluor-violet" />
                        Physics × Math × Code
                      </span>
                      <TypedTitle />
                    </div>

                    <p className="text-xs text-foreground/75 dark:text-white/75 leading-relaxed max-w-lg">
                      PhD Researcher in Theoretical Physics at Durham University — integrable sigma
                      models, quantum field theories, string theory, and interactive science &amp; AI.
                    </p>
                  </div>
                )}
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2 self-start">
                <button
                  type="button"
                  onClick={() => setOrbitsPaused((p) => !p)}
                  title={orbitsPaused ? "Resume orbits (Space)" : "Pause orbits (Space)"}
                  aria-label={orbitsPaused ? "Resume orbits" : "Pause orbits"}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass border border-quantum/35 hover:border-fluor-cyan/60 text-xs font-mono text-foreground/80 dark:text-white/85 hover:text-quantum transition-all cursor-pointer"
                >
                  {orbitsPaused ? <Play size={12} /> : <Pause size={12} />}
                  <span className="hidden sm:inline">{orbitsPaused ? "Play" : "Pause"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIntroCollapsed((prev) => !prev)}
                  title={introCollapsed ? "Show introduction" : "Hide introduction"}
                  aria-label={introCollapsed ? "Show introduction" : "Hide introduction"}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full glass border border-quantum/30 hover:border-fluor-cyan/60 text-xs font-mono text-foreground/75 dark:text-white/80 hover:text-quantum transition-all cursor-pointer"
                >
                  {introCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                  <span className="hidden sm:inline">{introCollapsed ? "Show Intro" : "Hide Intro"}</span>
                </button>
                <HomeViewSwitcher view={homeView} onChange={setHomeView} />
              </div>
            </div>
          </header>
        </section>
      ) : (
        <>
          <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <HomeViewSwitcher view={homeView} onChange={setHomeView} />
          </div>

          {/* ═══════════════════════════════════════════════════════════════════
          HERO SECTION
      ═══════════════════════════════════════════════════════════════════ */}
          <section className="relative min-h-screen flex items-center celestial-bg overflow-hidden">

            {/* Unified Single-Canvas Celestial Hero Field (stars, constellations, flux ribbons) */}
            <motion.div
              className="absolute inset-0"
              style={{ y: heroY, opacity: heroOp }}
            >
              <CelestialHeroField />
            </motion.div>

            {/* Zero-blur ambient hero spotlight */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(ellipse 56% 52% at 50% 48%, rgba(56,189,248,0.06) 0%, rgba(99,102,241,0.05) 36%, rgba(147,51,234,0.03) 58%, transparent 75%)",
              }}
            />

            {/* Floating cosmic elements */}
            <FloatingCosmicElements />

            {/* Content */}
            <div className="section-container relative z-10 py-20 w-full">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-12 items-center min-h-[80vh]">

                {/* Left copy */}
                <div>
                  {/* Badge */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass border border-nebula/20 text-xs font-mono text-quantum/80 mb-6"
                  >
                    <Sparkles size={12} className="text-nebula-600 dark:text-nebula-300" />
                    Physics × Math × Code
                    <span className="w-2 h-2 rounded-full bg-nebula-400 animate-pulse" />
                  </motion.div>

                  {/* Crest Medallion + Name — English + Arabic */}
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.1, ease: [0.34, 1.56, 0.64, 1] }}
                    className="mb-4"
                  >
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-quantum/30 bg-[#030b20] shadow-[0_0_32px_rgba(0,195,245,0.22)] mx-auto mb-4">
                      <Image
                        src="/images/logo-256.png"
                        alt="Rashad Hamidi crest"
                        width={96}
                        height={96}
                        priority
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h1 className="font-serif font-bold leading-tight text-center">
                      <span className="block text-5xl sm:text-6xl lg:text-7xl gradient-text-fluor drop-shadow-[0_0_24px_rgba(56,189,248,0.18)]">
                        Rashad Hamidi
                      </span>
                      <span
                        className="block text-4xl sm:text-5xl lg:text-6xl gradient-text-fluor overflow-visible pb-6 drop-shadow-[0_0_20px_rgba(192,132,252,0.16)]"
                        style={{
                          fontFamily: '"DecoTypeThuluth", serif',
                          lineHeight: 1.6,
                          textAlign: "center",
                          direction: "rtl",
                        }}
                      >
                        رشاد حميدي
                      </span>
                    </h1>
                  </motion.div>

                  {/* Typed subtitle */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.3 }}
                    className="text-xl sm:text-2xl mb-5 h-8 font-light"
                  >
                    <TypedTitle />
                  </motion.div>

                  {/* Description */}
                  <motion.p
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.4 }}
                    className="text-base text-foreground/55 leading-relaxed mb-3 max-w-2xl"
                  >
                    I&apos;m a Theoretical Physicist. My work focuses on integrable models, string
                    theory and quantum field theories. My hobbies are in the realms of programming
                    and AI. My portfolio lives at the confluence of
                    fundamental <span className="text-quantum font-medium">science</span>,
                    tomorrow&apos;s <span className="text-nebula-600 dark:text-nebula-300 font-medium">technologies</span>,
                    and human <span className="text-indigo-600 dark:text-aurora-400 font-medium">thought</span>.
                    Welcome; feel free to explore and connect.
                  </motion.p>

                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.5 }}
                    className="text-xs text-foreground/35 font-mono mb-8 tracking-wide"
                  >
                    &gt; PhD Researcher · Theoretical Physics · Durham University · UK
                  </motion.p>

                  {/* CTAs */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.55 }}
                    className="flex flex-wrap gap-3"
                  >
                    <Link href="/apps">
                      <motion.button
                        whileHover={{ scale: 1.05, boxShadow: "0 0 30px rgba(147,51,234,0.3), 0 0 50px rgba(0,195,245,0.2)" }}
                        whileTap={{ scale: 0.97 }}
                        className="flex items-center gap-2 px-6 py-3 rounded-xl text-white font-semibold text-sm"
                        style={{
                          background: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 50%, #9333ea 100%)",
                        }}
                      >
                        <Atom size={15} />
                        Explore My Work
                        <ArrowRight size={13} />
                      </motion.button>
                    </Link>
                    {/*<Link href="/palestine">
                  <motion.button
                    whileHover={{ scale: 1.05, boxShadow: "0 0 25px rgba(107,143,39,0.3)" }}
                    whileTap={{ scale: 0.97 }}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl glass border border-olive/30 hover:border-olive/60 text-foreground/80 hover:text-olive-400 font-semibold text-sm transition-all duration-300"
                  >
                    🌿 Palestine
                  </motion.button>
                </Link>*/}
                    <Link href="/cv">
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.97 }}
                        className="flex items-center gap-2 px-6 py-3 rounded-xl glass border border-nebula/15 hover:border-nebula/40 text-foreground/65 hover:text-foreground font-semibold text-sm transition-all duration-300 cursor-pointer"
                      >
                        <User size={13} />
                        View CV
                      </motion.button>
                    </Link>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.05, boxShadow: "0 0 24px rgba(0,229,255,0.28)" }}
                      whileTap={{ scale: 0.97 }}
                      onClick={switchToObservatory}
                      className="flex items-center gap-2 px-5 py-3 rounded-xl glass border border-quantum/35 hover:border-fluor-cyan/70 text-quantum font-semibold text-sm transition-all duration-300 cursor-pointer"
                    >
                      <Orbit size={15} />
                      3D Cosmos View
                    </motion.button>
                  </motion.div>

                  {/* Clickable Mini Equations — jump straight to 3D Manifold */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.8, duration: 0.5 }}
                    className="flex flex-wrap gap-2 mt-8"
                  >
                    {EQUATIONS.map((eq) => (
                      <motion.button
                        key={eq.label}
                        type="button"
                        onClick={() => handleHeroEqClick(eq.id as QuantumEquationId)}
                        className={`text-xs font-mono px-2.5 py-1 rounded-md glass border border-nebula/15 cursor-pointer ${eq.color}`}
                        title={`Inspect ${eq.label} in 3D Quantum Manifold`}
                        whileHover={{
                          scale: 1.04,
                          borderColor: "rgba(0,229,255,0.45)",
                          boxShadow: "0 0 14px rgba(147,51,234,0.22)",
                        }}
                        whileTap={{ scale: 0.97 }}
                      >
                        {eq.eq}
                      </motion.button>
                    ))}
                  </motion.div>
                </div>

                {/* Right / Below: Single Responsive Interactive 3D Celestial Orrery */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.85, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-10 xl:mt-0 flex justify-center items-center"
                >
                  <CelestialOrreryLoader onOpenObservatory={switchToObservatory} />
                </motion.div>
              </div>
            </div>

            {/* Scroll cue */}
            <motion.div
              className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-foreground/25"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, y: [0, 6, 0] }}
              transition={{ delay: 2, duration: 2, repeat: Infinity }}
            >
              <span className="text-[10px] font-mono tracking-widest">SCROLL</span>
              <ChevronDown size={14} />
            </motion.div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
          STATS STRIP
      ═══════════════════════════════════════════════════════════════════ */}
          <section className="py-14 relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-sky-400/35 to-transparent pointer-events-none" />
            <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-nebula-400/35 to-transparent pointer-events-none" />
            <div className="absolute inset-0 aurora-gradient opacity-65 pointer-events-none" />
            <div className="section-container relative z-10">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
                {STATS.map((s, i) => {
                  const Icon = s.icon;
                  return (
                    <CelestialCard3D
                      key={s.label}
                      variant="stellar"
                      depth="subtle"
                      fluxBorder
                      delay={i * 0.08}
                      className="p-5 sm:p-6 text-center group"
                    >
                      <div className="flex justify-center mb-2 celestial-z-1">
                        <motion.div
                          whileHover={{ scale: 1.2, rotate: 15 }}
                          transition={{ type: "spring", stiffness: 300, damping: 15 }}
                        >
                          <Icon size={16} className="text-foreground/40 group-hover:text-fluor-cyan transition-colors duration-300" />
                        </motion.div>
                      </div>
                      <div className="text-4xl font-serif font-bold gradient-text-fluor mb-1 celestial-z-2">
                        {s.value}
                      </div>
                      <div className="text-xs text-foreground/45 uppercase tracking-widest">{s.label}</div>
                    </CelestialCard3D>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
          QUICK LINKS GRID
      ═══════════════════════════════════════════════════════════════════ */}
          <section className="py-20 celestial-bg relative">
            <div className="section-container relative z-10">
              {/* Section header */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mb-12 flex flex-wrap items-end justify-between gap-4"
              >
                <div>
                  <div className="text-xs font-mono text-nebula-600/75 dark:text-nebula-300/50 tracking-widest uppercase mb-2">
                    {"// Navigate the field"}
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-serif font-bold">
                    Explore the <span className="gradient-text-celestial">Portfolio</span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={switchToObservatory}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass border border-quantum/35 hover:border-fluor-cyan text-xs font-mono text-quantum hover:shadow-[0_0_20px_rgba(0,229,255,0.22)] transition-all cursor-pointer"
                >
                  <Orbit size={13} />
                  <span>Explore in 3D</span>
                </button>
              </motion.div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {QUICK_LINKS.map(({ href, icon: Icon, label, color, bg, variant, desc, subBadges }, i) => (
                  <CelestialCard3D
                    key={href}
                    variant={variant}
                    depth="medium"
                    fluxBorder
                    cornerSigils
                    delay={i * 0.06}
                    wrapperClassName="h-full"
                    className="h-full"
                  >
                    <Link href={href} className="block h-full p-6 flex flex-col cursor-pointer group">
                      <div className={`w-10 h-10 rounded-xl ${bg} border border-foreground/10 dark:border-white/10 group-hover:border-current flex items-center justify-center mb-4 transition-all duration-300 group-hover:scale-110 celestial-z-2`}>
                        <Icon size={20} className={color} />
                      </div>
                      <h3 className="font-semibold text-sm mb-1 celestial-z-1">{label}</h3>
                      <p className="text-xs text-foreground/50 leading-relaxed">{desc}</p>
                      {subBadges.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3 celestial-z-1">
                          {subBadges.map((sub) => (
                            <span
                              key={sub}
                              className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-foreground/[0.04] dark:bg-white/5 border border-foreground/10 dark:border-white/10 text-foreground/55"
                            >
                              {sub}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="mt-auto pt-4 flex items-center gap-1 text-xs text-foreground/35 group-hover:text-fluor-cyan transition-colors duration-200">
                        <span>Open</span>
                        <ArrowRight size={10} className="group-hover:translate-x-1 transition-transform duration-200" />
                      </div>
                    </Link>
                  </CelestialCard3D>
                ))}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
          ABOUT + QUANTUM CARD
      ═══════════════════════════════════════════════════════════════════ */}
          <section className="py-24 relative overflow-hidden">
            {/* Lightweight zero-blur radial accents */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle 280px at 88% 18%, rgba(147,51,234,0.08), transparent 72%), radial-gradient(circle 240px at 12% 84%, rgba(56,189,248,0.07), transparent 72%)",
              }}
            />

            <FloatingCosmicElements />

            <div className="section-container relative z-10">
              <div className="mb-12">
                <WaveDivider variant="celestial" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

                {/* Left: About text */}
                <motion.div
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, ease: [0.34, 1.56, 0.64, 1] }}
                >
                  <div className="text-xs font-mono text-nebula-600/75 dark:text-nebula-300/50 tracking-widest uppercase mb-3">
                    {"// About Me"}
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-serif font-bold mb-6 leading-tight">
                    Theoretical Physics{" "}
                    <span className="gradient-text-celestial">Researcher.</span>
                  </h2>
                  <div className="space-y-4 text-foreground/55 leading-relaxed text-sm sm:text-base">
                    <p>
                      I am a PhD candidate in{" "}
                      <span className="text-quantum font-medium">theoretical physics</span>{" "}
                      at Durham University.
                      My research focuses on integrable field theories, and spans quantum field theories
                      and string theory.
                    </p>
                    {/*<p>
                  Beyond physics, I carry the identity of a{" "}
                  <span className="text-olive-400 font-medium">Palestinian</span> — a people
                  whose intellectual tradition, cultural resilience, and enduring presence
                  mirrors the most fundamental laws of nature: conserved, invariant, and
                  impossible to erase.
                </p>*/}
                    <p>
                      This portfolio is my lab notebook, my archive, and my act of memory.
                    </p>
                  </div>
                  <div className="mt-8 flex gap-4">
                    <Link href="/cv">
                      <motion.button
                        whileHover={{ scale: 1.04, x: 4 }}
                        whileTap={{ scale: 0.97 }}
                        className="flex items-center gap-2 text-sm font-semibold text-nebula-600 hover:text-nebula-500 dark:text-nebula-300 dark:hover:text-nebula-200 transition-colors"
                      >
                        View full CV <ArrowRight size={14} />
                      </motion.button>
                    </Link>
                    <Link href="/contact">
                      <motion.button
                        whileHover={{ scale: 1.04, x: 4 }}
                        whileTap={{ scale: 0.97 }}
                        className="flex items-center gap-2 text-sm font-semibold text-foreground/40 hover:text-foreground/70 transition-colors"
                      >
                        Say hello <Mail size={13} />
                      </motion.button>
                    </Link>
                  </div>
                </motion.div>

                {/* Right: Quantum equation card */}
                <motion.div
                  id="quantum-manifold"
                  initial={{ opacity: 0, x: 30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: 0.15, ease: [0.34, 1.56, 0.64, 1] }}
                  className="relative scroll-mt-24"
                >
                  <QuantumStateCard selectedId={selectedEqId} onSelect={setSelectedEqId} />
                </motion.div>
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
          FEATURED PUBLICATIONS
      ═══════════════════════════════════════════════════════════════════ */}
          <section className="py-20 celestial-bg relative">
            <div className="section-container relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mb-10"
              >
                <div className="text-xs font-mono text-nebula-600/75 dark:text-nebula-300/50 tracking-widest uppercase mb-2">
                  {"// Recent Research"}
                </div>
                <div className="flex items-end justify-between gap-4">
                  <h2 className="text-3xl font-serif font-bold">
                    Featured <span className="gradient-text-celestial">Publications</span>
                  </h2>
                  <Link href="/documents" className="text-xs text-foreground/50 hover:text-nebula-600 dark:hover:text-nebula-300 transition-colors font-mono flex items-center gap-1">
                    View all <ArrowRight size={10} />
                  </Link>
                </div>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-1 gap-6 max-w-2xl">
                {FEATURED_PUBS.map((pub, i) => (
                  <CelestialCard3D
                    key={pub.title}
                    variant="solar"
                    depth="subtle"
                    fluxBorder
                    cornerSigils
                    delay={i * 0.1}
                    className="h-full"
                  >
                    <a
                      href={(pub as { link?: string }).link ?? "/documents"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-6 h-full flex flex-col cursor-pointer block"
                    >
                      <div className="flex-1">
                        <div className="flex flex-wrap gap-1.5 mb-3 celestial-z-1">
                          {pub.tags.map((tag) => (
                            <span key={tag} className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-nebula/10 text-foreground/65 border border-nebula/20">
                              {tag}
                            </span>
                          ))}
                        </div>
                        <h3 className="text-base font-semibold leading-snug mb-3 text-foreground/90 celestial-z-2">
                          {pub.title}
                        </h3>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-xs text-foreground/45 font-mono">
                        <span className="italic">{pub.journal}</span>
                        <span className="text-amber-600 dark:text-solar-300">{pub.year}</span>
                      </div>
                    </a>
                  </CelestialCard3D>
                ))}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
          FEATURED INTERACTIVE LAB
      ═══════════════════════════════════════════════════════════════════ */}
          <section className="py-20 relative border-t border-nebula/10">
            <div className="section-container relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mb-10"
              >
                <div className="text-xs font-mono text-quantum/60 tracking-widest uppercase mb-2">
                  {"// Browser-Native Science & Engineering"}
                </div>
                <div className="flex items-end justify-between gap-4">
                  <h2 className="text-3xl font-serif font-bold">
                    Featured <span className="gradient-text-quantum">Interactive Lab</span>
                  </h2>
                  <Link href="/apps" className="text-xs text-foreground/45 hover:text-quantum transition-colors font-mono flex items-center gap-1">
                    All 26 apps <ArrowRight size={10} />
                  </Link>
                </div>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {FEATURED_LAB_APPS.map((app, i) => {
                  const Icon = app.icon;
                  return (
                    <CelestialCard3D
                      key={app.href}
                      variant={i === 1 ? "nebula" : i === 2 ? "aurora" : "quantum"}
                      depth="subtle"
                      fluxBorder
                      delay={i * 0.08}
                      wrapperClassName="h-full"
                      className="h-full"
                    >
                      <Link href={app.href} className="p-5 h-full flex flex-col group">
                        <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden mb-4 border border-foreground/10 dark:border-white/10 bg-foreground/[0.05] dark:bg-black/40 celestial-z-1">
                          <Image
                            src={app.image}
                            alt={app.title}
                            fill
                            sizes="(max-width: 768px) 100vw, 33vw"
                            className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                          <span className="absolute top-2.5 left-2.5 text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-white/85 border border-white/15">
                            {app.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 mb-2 celestial-z-2">
                          <Icon size={16} className="flex-shrink-0 text-quantum" />
                          <h3 className="font-semibold text-sm text-foreground/90 group-hover:text-quantum transition-colors">
                            {app.title}
                          </h3>
                        </div>
                        <p className="text-xs text-foreground/55 leading-relaxed flex-1 mb-4">
                          {app.desc}
                        </p>
                        <div className="flex items-center gap-1 text-xs font-mono text-quantum/80 group-hover:gap-2 transition-all">
                          <span>Launch tool</span>
                          <ArrowRight size={11} />
                        </div>
                      </Link>
                    </CelestialCard3D>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
          LATEST LONGFORM ESSAYS
      ═══════════════════════════════════════════════════════════════════ */}
          <section className="py-20 celestial-bg relative border-t border-nebula/10">
            <div className="section-container relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mb-10"
              >
                <div className="text-xs font-mono text-nebula-600/75 dark:text-nebula-300/60 tracking-widest uppercase mb-2">
                  {"// Essays & Research Notes"}
                </div>
                <div className="flex items-end justify-between gap-4">
                  <h2 className="text-3xl font-serif font-bold">
                    Latest <span className="gradient-text-celestial">Longform Essays</span>
                  </h2>
                  <Link href="/blog" className="text-xs text-foreground/50 hover:text-nebula-600 dark:hover:text-nebula-300 transition-colors font-mono flex items-center gap-1">
                    Read all essays <ArrowRight size={10} />
                  </Link>
                </div>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {FEATURED_ESSAYS.map((essay, i) => (
                  <CelestialCard3D
                    key={essay.id}
                    variant={i % 2 === 0 ? "lunar" : "stellar"}
                    depth="subtle"
                    fluxBorder
                    delay={i * 0.08}
                    wrapperClassName="h-full"
                    className="h-full"
                  >
                    <Link href={`/blog/${essay.id}`} className="p-5 h-full flex flex-col sm:flex-row gap-4 group">
                      <div className="relative w-full sm:w-40 aspect-[16/10] sm:aspect-square rounded-xl overflow-hidden flex-shrink-0 border border-foreground/10 dark:border-white/10 celestial-z-1">
                        <Image
                          src={essay.image}
                          alt={essay.title}
                          fill
                          sizes="(max-width: 640px) 100vw, 160px"
                          className="object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="flex flex-col flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-foreground/45 mb-2">
                          <span className="px-2 py-0.5 rounded-full bg-quantum/10 text-quantum border border-quantum/25 uppercase">
                            {essay.category}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar size={10} /> {essay.date}
                          </span>
                        </div>
                        <h3 className="font-serif font-bold text-base leading-snug mb-2 text-foreground/90 group-hover:text-quantum transition-colors line-clamp-2 celestial-z-1">
                          {essay.title}
                        </h3>
                        <p className="text-xs text-foreground/55 leading-relaxed line-clamp-2 flex-1 mb-3">
                          {essay.excerpt}
                        </p>
                        <div className="flex items-center gap-1 text-xs font-mono text-quantum group-hover:gap-2 transition-all mt-auto">
                          <span>Read essay</span>
                          <ArrowRight size={11} />
                        </div>
                      </div>
                    </Link>
                  </CelestialCard3D>
                ))}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
          SOLIDARITY BANNER
      ═══════════════════════════════════════════════════════════════════
      <section className="py-16 relative overflow-hidden">
        //Overlay//
        <div className="absolute inset-0 bg-gradient-to-r from-olive-50 via-white to-olive-50 dark:from-black dark:via-void-50 dark:to-black" />
        //Keffiyeh grid on top//
        <div className="absolute inset-0 keffiyeh-bg opacity-30 dark:opacity-60" />

        //Palestinian flag vertical stripes//
        <div className="absolute left-0 top-0 bottom-0 flex">
          <div className="w-3 bg-black/80" />
          <div className="w-3 bg-white/15" />
          <div className="w-3 bg-olive/60" />
          <div className="w-3 bg-crimson/60" />
        </div>
        <div className="absolute right-0 top-0 bottom-0 flex">
          <div className="w-3 bg-crimson/60" />
          <div className="w-3 bg-olive/60" />
          <div className="w-3 bg-white/15" />
          <div className="w-3 bg-black/80" />
        </div>
        
        <div className="section-container relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="space-y-4"
          >
            <div className="text-4xl mb-2">🇵🇸</div>
            <p className="text-2xl sm:text-3xl font-serif text-foreground dark:text-white font-bold leading-tight">
              <span className="text-olive-400">Palestine</span> will be{" "}
              <span className="text-crimson">free</span>.
            </p>
            <p className="text-sm text-foreground/40 dark:text-white/40 font-mono max-w-lg mx-auto leading-relaxed">
              Science cannot be separated from conscience.
              Knowledge without justice is noise.
              <br className="hidden sm:block" />
              The wave-function of justice does not collapse — it only superimposes.
            </p>
            <Link href="/palestine">
              <motion.button
                whileHover={{ scale: 1.05, boxShadow: "0 0 25px rgba(107,143,39,0.3)" }}
                whileTap={{ scale: 0.97 }}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-olive/40 hover:border-olive/70 text-olive-400 text-sm font-semibold transition-all duration-300"
              >
                🌿 Explore the Palestine Tribute
                <ArrowRight size={13} />
              </motion.button>
            </Link>
          </motion.div>
        </div>
      </section >
      */}
        </>
      )}
    </div >
  );
}
