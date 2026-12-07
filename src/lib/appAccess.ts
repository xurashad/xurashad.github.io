export type AccountTier = "free" | "pro";
export type AccountRole = "user" | "admin";

export interface UserProfile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  plan: AccountTier;
  plan_expires_at: string | null;
  role: AccountRole;
  created_at: string;
  updated_at: string;
  effective_plan?: AccountTier;
}

export interface AppEntitlement {
  slug: string;
  title: string;
  requiredPlan: AccountTier;
  proPitch?: string | null;
}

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
  "particle-physics": {
    slug: "particle-physics",
    title: "Particle Physics Visualizer",
    requiredPlan: "free",
    proPitch: "Standard Model & SUSY particle explorer.",
  },
  "pdf-tools": {
    slug: "pdf-tools",
    title: "PDF Tools",
    requiredPlan: "free",
    proPitch: "Client-side PDF merge, extract, and image conversion.",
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
  return match ? match[1] : null;
}

export function getEffectivePlan(
  profile: UserProfile | null,
  serverNowMs?: number | null,
): AccountTier {
  if (!profile) return "free";
  if (profile.effective_plan === "pro" || profile.effective_plan === "free") {
    return profile.effective_plan;
  }
  const normalizedPlan = String(profile.plan ?? "").trim().toLowerCase();
  if (normalizedPlan !== "pro") return "free";
  if (profile.plan_expires_at) {
    const expiry = Date.parse(profile.plan_expires_at);
    const nowMs = serverNowMs ?? Date.now();
    if (Number.isFinite(expiry) && expiry <= nowMs) {
      return "free";
    }
  }
  return "pro";
}

export function hasTierAccess(
  userPlan: AccountTier,
  requiredPlan: AccountTier,
): boolean {
  if (requiredPlan === "free") return true;
  return userPlan === "pro";
}

export const FREE_PLAN_FEATURES: string[] = [
  "Access to all 24 existing scientific, creative & developer apps",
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
