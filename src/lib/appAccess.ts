export type AccountTier = "free" | "pro" | "max";
export type AccountRole = "user" | "admin";
export type BillingCycle = "trial" | "monthly" | "annual" | "lifetime";

export type AvatarPreset =
  | "nebula"
  | "quantum"
  | "solar"
  | "lunar"
  | "aurora"
  | "emerald"
  | "crimson"
  | "obsidian";

export type AccentColor =
  | "quantum"
  | "nebula"
  | "solar"
  | "olive"
  | "crimson"
  | "aurora";

export type PlanSource =
  | "default"
  | "free_trial"
  | "promo_code"
  | "gift_code"
  | "owner_grant"
  | "subscription"
  | "stripe_checkout";

export const TIER_RANK: Record<AccountTier, number> = {
  free: 0,
  pro: 1,
  max: 2,
};

export const TIER_LABELS: Record<AccountTier, string> = {
  free: "Explorer Free",
  pro: "Observatory Pro",
  max: "Observatory Max",
};

export interface UserPreferences {
  defaultAppsView?: "grid" | "list";
  compactCards?: boolean;
  preferredTheme?: "dark" | "light";
}

export interface PromoRedemptionRecord {
  id: string;
  redeemed_at: string;
  granted_expires_at: string | null;
  duration_days: number | null;
  granted_plan?: AccountTier | null;
  is_gift?: boolean | null;
  description: string | null;
}

export interface GiftPromoOrder {
  id: string;
  code: string;
  target_plan: AccountTier;
  duration_days: number | null;
  billing_cycle: "monthly" | "annual";
  amount_gbp_pence: number;
  created_at: string;
  is_active: boolean;
  is_redeemed: boolean;
  redeemed_at: string | null;
  description: string | null;
}

export interface StripeOrderRecord {
  id: string;
  order_type: "subscription" | "gift_code";
  target_plan: AccountTier;
  billing_cycle: "monthly" | "annual";
  duration_days: number;
  amount_gbp_pence: number;
  currency: string;
  gift_code: string | null;
  status: string;
  created_at: string;
}

export interface AccountActivityItem {
  id: number;
  event_type: string;
  summary: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface UserProfile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  email?: string | null;
  email_confirmed?: boolean;
  email_confirmed_at?: string | null;
  has_password?: boolean;
  password_updated_at?: string | null;
  auth_provider?: string | null;
  last_sign_in_at?: string | null;
  avatar_preset?: AvatarPreset | null;
  avatar_emoji?: string | null;
  accent_color?: AccentColor | null;
  title_badge?: string | null;
  affiliation?: string | null;
  website_url?: string | null;
  preferences?: UserPreferences | null;
  favorite_apps?: string[] | null;
  plan: AccountTier;
  plan_expires_at: string | null;
  plan_source?: PlanSource | null;
  billing_cycle?: BillingCycle | null;
  cancel_at_period_end?: boolean;
  has_stripe_customer?: boolean;
  pro_trial_used?: boolean;
  pro_trial_started_at?: string | null;
  role: AccountRole;
  created_at: string;
  updated_at: string;
  last_seen_at?: string | null;
  effective_plan?: AccountTier;
}

export interface AppEntitlement {
  slug: string;
  title: string;
  requiredPlan: AccountTier;
  proPitch?: string | null;
  minAccountRequired?: boolean;
}

export const AVATAR_PRESETS: Record<
  AvatarPreset,
  { label: string; gradient: string; border: string; text: string }
> = {
  nebula: {
    label: "Nebula",
    gradient: "from-nebula-500/35 via-aurora-500/30 to-fluor-orchid/25",
    border: "border-nebula-400/50",
    text: "text-nebula-200",
  },
  quantum: {
    label: "Quantum",
    gradient: "from-quantum/35 via-sky-500/25 to-aurora-500/25",
    border: "border-quantum/50",
    text: "text-quantum",
  },
  solar: {
    label: "Solar",
    gradient: "from-solar-400/35 via-amber-500/25 to-orange-500/20",
    border: "border-solar-300/55",
    text: "text-solar-300",
  },
  lunar: {
    label: "Lunar",
    gradient: "from-lunar-200/30 via-slate-400/20 to-indigo-400/25",
    border: "border-lunar-300/50",
    text: "text-lunar-200",
  },
  aurora: {
    label: "Aurora",
    gradient: "from-aurora-500/35 via-cyan-400/25 to-emerald-400/20",
    border: "border-aurora-400/50",
    text: "text-aurora-200",
  },
  emerald: {
    label: "Olive",
    gradient: "from-olive-500/35 via-emerald-500/25 to-teal-400/20",
    border: "border-olive-400/50",
    text: "text-olive-300",
  },
  crimson: {
    label: "Crimson",
    gradient: "from-crimson/35 via-rose-500/25 to-nebula-500/20",
    border: "border-crimson/50",
    text: "text-rose-200",
  },
  obsidian: {
    label: "Obsidian",
    gradient: "from-slate-700/60 via-zinc-800/55 to-indigo-950/60",
    border: "border-white/25",
    text: "text-foreground",
  },
};

export const ACCENT_COLOR_OPTIONS: Record<
  AccentColor,
  {
    label: string;
    swatch: string;
    ring: string;
    text: string;
    badge: string;
    glow: string;
    primary: string;
    secondary: string;
    softBg: string;
    border: string;
    cssGlow: string;
  }
> = {
  quantum: {
    label: "Quantum Cyan",
    swatch: "bg-quantum",
    ring: "border-quantum/45",
    text: "text-quantum",
    badge: "bg-quantum/12 text-quantum border-quantum/30",
    glow: "shadow-[0_0_32px_rgba(0,195,245,0.14)]",
    primary: "#00c3f5",
    secondary: "#6366f1",
    softBg: "rgba(0, 195, 245, 0.12)",
    border: "rgba(0, 195, 245, 0.38)",
    cssGlow: "rgba(0, 195, 245, 0.22)",
  },
  nebula: {
    label: "Nebula Violet",
    swatch: "bg-nebula-400",
    ring: "border-nebula-400/45",
    text: "text-nebula-300",
    badge: "bg-nebula-400/12 text-nebula-300 border-nebula-400/30",
    glow: "shadow-[0_0_32px_rgba(147,51,234,0.16)]",
    primary: "#c084fc",
    secondary: "#7b2ff7",
    softBg: "rgba(192, 132, 252, 0.13)",
    border: "rgba(192, 132, 252, 0.40)",
    cssGlow: "rgba(147, 51, 234, 0.25)",
  },
  solar: {
    label: "Solar Gold",
    swatch: "bg-solar-400",
    ring: "border-solar-300/45",
    text: "text-solar-300",
    badge: "bg-solar-400/12 text-solar-300 border-solar-300/30",
    glow: "shadow-[0_0_32px_rgba(251,191,36,0.16)]",
    primary: "#fbbf24",
    secondary: "#f59e0b",
    softBg: "rgba(251, 191, 36, 0.13)",
    border: "rgba(252, 211, 77, 0.42)",
    cssGlow: "rgba(245, 158, 11, 0.24)",
  },
  olive: {
    label: "Olive Emerald",
    swatch: "bg-olive-400",
    ring: "border-olive-400/45",
    text: "text-olive-400",
    badge: "bg-olive-400/12 text-olive-400 border-olive-400/30",
    glow: "shadow-[0_0_32px_rgba(107,143,39,0.16)]",
    primary: "#8bac35",
    secondary: "#537120",
    softBg: "rgba(139, 172, 53, 0.13)",
    border: "rgba(139, 172, 53, 0.40)",
    cssGlow: "rgba(107, 143, 39, 0.24)",
  },
  crimson: {
    label: "Crimson Rose",
    swatch: "bg-crimson",
    ring: "border-crimson/45",
    text: "text-crimson",
    badge: "bg-crimson/12 text-crimson border-crimson/30",
    glow: "shadow-[0_0_32px_rgba(220,20,60,0.16)]",
    primary: "#f87171",
    secondary: "#dc143c",
    softBg: "rgba(220, 20, 60, 0.13)",
    border: "rgba(248, 113, 113, 0.42)",
    cssGlow: "rgba(220, 20, 60, 0.24)",
  },
  aurora: {
    label: "Aurora Indigo",
    swatch: "bg-aurora-400",
    ring: "border-aurora-400/45",
    text: "text-aurora-300",
    badge: "bg-aurora-400/12 text-aurora-300 border-aurora-400/30",
    glow: "shadow-[0_0_32px_rgba(99,102,241,0.16)]",
    primary: "#818cf8",
    secondary: "#4f46e5",
    softBg: "rgba(129, 140, 248, 0.13)",
    border: "rgba(129, 140, 248, 0.40)",
    cssGlow: "rgba(99, 102, 241, 0.24)",
  },
};

export const COSMIC_EMOJIS: string[] = [
  "⚛️",
  "🌌",
  "🔭",
  "🦊",
  "✨",
  "🪐",
  "⚡",
  "🧬",
  "📐",
  "🌙",
  "☀️",
  "💎",
];

export const PLAN_SOURCE_LABELS: Record<PlanSource, string> = {
  default: "Standard Free",
  free_trial: "3-Day Free Trial",
  promo_code: "Promotion Code",
  gift_code: "Gift Code",
  owner_grant: "Owner Grant",
  subscription: "Stripe Subscription",
  stripe_checkout: "Stripe Checkout",
};

/**
 * Default client-side app entitlements matching all 24 app routes under `src/app/apps/*`.
 * Every existing app is FREE by default; live overrides from `public.app_entitlements`
 * in Supabase automatically supersede these defaults without needing a rebuild.
 */
export const DEFAULT_APP_ENTITLEMENTS: Record<string, AppEntitlement> = {
  "2048": {
    slug: "2048",
    title: "2048 Studio",
    requiredPlan: "free",
    proPitch: "All puzzle modes, Expectimax AI coach, and themes.",
  },
  "ai-chatbot": {
    slug: "ai-chatbot",
    title: "AI Chatbot",
    requiredPlan: "free",
    proPitch: "Multi-model AI reasoning, vision, and chat exports.",
  },
  base64: {
    slug: "base64",
    title: "Multimedia Base64 Converter",
    requiredPlan: "free",
    proPitch: "Client-side multimedia encoding and decoding.",
  },
  celestia: {
    slug: "celestia",
    title: "Celestia",
    requiredPlan: "free",
    proPitch: "Interactive 3D space observatory viewer.",
  },
  chess: {
    slug: "chess",
    title: "Celestial Chess",
    requiredPlan: "free",
    proPitch: "Full 2D/3D chess engine and AI opponent.",
  },
  "earth-explorer": {
    slug: "earth-explorer",
    title: "Earth Explorer",
    requiredPlan: "free",
    proPitch: "Interactive 3D CesiumJS globe and landmarks.",
  },
  "feynman-diagram": {
    slug: "feynman-diagram",
    title: "Feynman Diagram Generator",
    requiredPlan: "free",
    proPitch: "QFT diagram composer with TikZ & SVG export.",
  },
  "font-generator": {
    slug: "font-generator",
    title: "Unicode Font Generator",
    requiredPlan: "free",
    proPitch: "Stylised Unicode text transformations.",
  },
  "fractal-explorer": {
    slug: "fractal-explorer",
    title: "Fractal Explorer",
    requiredPlan: "free",
    proPitch: "WebGL2 GPU & Float64 deep-zoom fractal lab.",
  },
  "graphing-calculator": {
    slug: "graphing-calculator",
    title: "Graphing Calculator",
    requiredPlan: "free",
    proPitch: "Real-time explicit and implicit plotter.",
  },
  "hisab-jummal": {
    slug: "hisab-jummal",
    title: "Hisab Al-Jummal",
    requiredPlan: "free",
    proPitch: "Arabic Abjad gematria and chronogram solver.",
  },
  "image-editor": {
    slug: "image-editor",
    title: "Image Editor",
    requiredPlan: "free",
    proPitch: "Client-side photo editor, filters, and export.",
  },
  imgen: {
    slug: "imgen",
    title: "ArtForge AI Image Generator",
    requiredPlan: "free",
    proPitch: "AI text-to-image synthesis across 25+ styles.",
  },
  "markdown-studio": {
    slug: "markdown-studio",
    title: "Markdown Studio",
    requiredPlan: "free",
    proPitch: "Multi-file Markdown IDE with KaTeX, Mermaid & slides.",
  },
  "media-tools": {
    slug: "media-tools",
    title: "MediaForge — All-in-One Media Tools",
    requiredPlan: "free",
    proPitch: "108 client-side video, video effects, audio, image, GIF & media utility tools.",
  },
  "particle-physics": {
    slug: "particle-physics",
    title: "Particle Physics Visualizer",
    requiredPlan: "free",
    proPitch: "Standard Model & SUSY particle explorer.",
  },
  "pdf-tools": {
    slug: "pdf-tools",
    title: "PDF & Image Toolkit",
    requiredPlan: "free",
    proPitch: "30 client-side PDF, OCR, Office conversion, editing & security tools.",
  },
  "periodic-table": {
    slug: "periodic-table",
    title: "Interactive Periodic Table",
    requiredPlan: "free",
    proPitch: "118 elements, 3D orbitals, spectra & thermal sim.",
  },
  plagiarism: {
    slug: "plagiarism",
    title: "Plagiarism Checker",
    requiredPlan: "free",
    proPitch: "Text similarity and originality analysis.",
  },
  "qr-generator": {
    slug: "qr-generator",
    title: "QR Code Generator",
    requiredPlan: "free",
    proPitch: "Customisable QR code studio and vector export.",
  },
  sequences: {
    slug: "sequences",
    title: "Sequences & Constants Studio",
    requiredPlan: "free",
    proPitch: "OEIS sequences, prime sieves, and irrational digits.",
  },
  stellarium: {
    slug: "stellarium",
    title: "Stellarium",
    requiredPlan: "free",
    proPitch: "Interactive web planetarium and night sky.",
  },
  unicode: {
    slug: "unicode",
    title: "Unicode Explorer",
    requiredPlan: "free",
    proPitch: "Full Unicode script, block, and symbol inspector.",
  },
  "universe-sandbox": {
    slug: "universe-sandbox",
    title: "Universe Sandbox",
    requiredPlan: "free",
    proPitch: "Next-gen 3D astrophysics, General Relativity, climate & astrobiology simulator.",
  },
  "website-builder": {
    slug: "website-builder",
    title: "Website Builder Pro",
    requiredPlan: "free",
    proPitch: "Visual web studio with responsive previews & ZIP export.",
  },
  wetex: {
    slug: "wetex",
    title: "WeTeX — Online LaTeX Studio",
    requiredPlan: "free",
    proPitch: "Real TeX Live PDF compiler, BibTeX, TikZ & SyncTeX.",
  },
};

export function getAppSlugFromPathname(pathname: string | null | undefined): string | null {
  if (!pathname) return null;
  const clean = pathname.split("?")[0].split("#")[0];
  const match = clean.match(/^\/apps\/([^/]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]).toLowerCase();
  } catch {
    return match[1].toLowerCase();
  }
}

export function getEffectivePlan(
  profile: UserProfile | null,
  serverNowMs?: number | null,
): AccountTier {
  if (!profile) return "free";
  if (profile.plan_expires_at) {
    const expiry = Date.parse(profile.plan_expires_at);
    const nowMs = serverNowMs ?? Date.now();
    if (Number.isFinite(expiry) && expiry <= nowMs) {
      return "free";
    }
  }
  if (
    profile.effective_plan === "max" ||
    profile.effective_plan === "pro" ||
    profile.effective_plan === "free"
  ) {
    return profile.effective_plan;
  }
  const normalizedPlan = String(profile.plan ?? "").trim().toLowerCase();
  if (normalizedPlan !== "pro" && normalizedPlan !== "max") return "free";
  return normalizedPlan === "max" ? "max" : "pro";
}

export function hasTierAccess(
  userPlan: AccountTier,
  requiredPlan: AccountTier,
): boolean {
  return TIER_RANK[userPlan] >= TIER_RANK[requiredPlan];
}

export const FREE_PLAN_FEATURES: string[] = [
  "Access to all 26 existing scientific, creative & developer apps",
  "Private encrypted email authentication & customisable @username",
  "Self-service profile editor, password recovery & account deletion",
  "Open datasets, Mathematica notebooks, essays & research archive",
];

export const PRO_PLAN_FEATURES: string[] = [
  "Everything in the Free tier, always included",
  "Instant access to Pro-designated apps & specialised research tools",
  "Priority access to upcoming premium scientific & AI studio modules",
  "Pro badge across your account portal and navigation menu",
];

export const MAX_PLAN_FEATURES: string[] = [
  "Everything in Observatory Pro, fully unlocked",
  "Exclusive access to Max-tier heavy compute, AI & research modules",
  "Highest priority queue, extended export quotas & early experimental builds",
  "Cosmic Max emblem across your avatar, account portal & navigation",
];
