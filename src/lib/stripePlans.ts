export type BillingInterval = "monthly" | "annual";
export type PaidTier = "pro" | "max";
export type CheckoutMode = "subscription" | "gift";

export const STRIPE_PAYMENT_LINKS: Record<
  PaidTier,
  Record<BillingInterval, string>
> = {
  pro: {
    monthly: "https://buy.stripe.com/eVqfZh8v67eQeNfeYXcMM00",
    annual: "https://buy.stripe.com/14A7sLeTugPqdJb7wvcMM02",
  },
  max: {
    monthly: "https://buy.stripe.com/dRmbJ13aMbv6bB34kjcMM01",
    annual: "https://buy.stripe.com/fZu6oH5iUgPq5cF6srcMM03",
  },
};

export const STRIPE_GIFT_PAYMENT_LINKS: Record<
  PaidTier,
  Record<BillingInterval, string>
> = {
  pro: {
    monthly:
      process.env.NEXT_PUBLIC_STRIPE_GIFT_PRO_MONTHLY ||
      STRIPE_PAYMENT_LINKS.pro.monthly,
    annual:
      process.env.NEXT_PUBLIC_STRIPE_GIFT_PRO_ANNUAL ||
      STRIPE_PAYMENT_LINKS.pro.annual,
  },
  max: {
    monthly:
      process.env.NEXT_PUBLIC_STRIPE_GIFT_MAX_MONTHLY ||
      STRIPE_PAYMENT_LINKS.max.monthly,
    annual:
      process.env.NEXT_PUBLIC_STRIPE_GIFT_MAX_ANNUAL ||
      STRIPE_PAYMENT_LINKS.max.annual,
  },
};

export interface PlanPricingSpec {
  tier: PaidTier;
  interval: BillingInterval;
  amountGbp: number;
  amountPence: number;
  monthlyEquivalentGbp: number;
  durationDays: number;
  intervalLabel: string;
  shortPriceLabel: string;
  giftDurationLabel: string;
  savingsBadge?: string;
}

export const PLAN_PRICING: Record<
  PaidTier,
  Record<BillingInterval, PlanPricingSpec>
> = {
  pro: {
    monthly: {
      tier: "pro",
      interval: "monthly",
      amountGbp: 10,
      amountPence: 1000,
      monthlyEquivalentGbp: 10,
      durationDays: 30,
      intervalLabel: "per month",
      shortPriceLabel: "£10/mo",
      giftDurationLabel: "1 Month",
    },
    annual: {
      tier: "pro",
      interval: "annual",
      amountGbp: 60,
      amountPence: 6000,
      monthlyEquivalentGbp: 5,
      durationDays: 365,
      intervalLabel: "per year",
      shortPriceLabel: "£60/yr",
      giftDurationLabel: "1 Year",
      savingsBadge: "Save 50%",
    },
  },
  max: {
    monthly: {
      tier: "max",
      interval: "monthly",
      amountGbp: 20,
      amountPence: 2000,
      monthlyEquivalentGbp: 20,
      durationDays: 30,
      intervalLabel: "per month",
      shortPriceLabel: "£20/mo",
      giftDurationLabel: "1 Month",
    },
    annual: {
      tier: "max",
      interval: "annual",
      amountGbp: 120,
      amountPence: 12000,
      monthlyEquivalentGbp: 10,
      durationDays: 365,
      intervalLabel: "per year",
      shortPriceLabel: "£120/yr",
      giftDurationLabel: "1 Year",
      savingsBadge: "Save 50%",
    },
  },
};

export function formatGbp(pence: number): string {
  const gbp = pence / 100;
  return Number.isInteger(gbp) ? `£${gbp}` : `£${gbp.toFixed(2)}`;
}

export function buildStripeCheckoutUrl(params: {
  tier: PaidTier;
  interval: BillingInterval;
  mode: CheckoutMode;
  userId?: string | null;
  email?: string | null;
  claimToken?: string | null;
}): string {
  const baseUrl =
    params.mode === "gift"
      ? STRIPE_GIFT_PAYMENT_LINKS[params.tier][params.interval]
      : STRIPE_PAYMENT_LINKS[params.tier][params.interval];

  const url = new URL(baseUrl);

  if (params.mode === "gift") {
    const token = (params.claimToken ?? "").trim();
    if (params.userId && token) {
      url.searchParams.set("client_reference_id", `gift_u_${params.userId}_${token}`);
    } else if (token) {
      url.searchParams.set("client_reference_id", `gift_g_${token}`);
    }
  } else if (params.userId) {
    url.searchParams.set("client_reference_id", `sub_u_${params.userId}`);
  }

  if (params.email) {
    url.searchParams.set("prefilled_email", params.email);
  }

  return url.toString();
}

const PENDING_GIFT_STORAGE_KEY = "observatory_pending_gift_claim";

export interface PendingGiftClaim {
  claimToken: string;
  tier: PaidTier;
  interval: BillingInterval;
  createdAt: number;
}

export function generateClaimToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
}

export function savePendingGiftClaim(claim: PendingGiftClaim): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_GIFT_STORAGE_KEY, JSON.stringify(claim));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function readPendingGiftClaim(): PendingGiftClaim | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_GIFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingGiftClaim>;
    if (
      typeof parsed.claimToken !== "string" ||
      parsed.claimToken.length < 12 ||
      (parsed.tier !== "pro" && parsed.tier !== "max") ||
      (parsed.interval !== "monthly" && parsed.interval !== "annual") ||
      typeof parsed.createdAt !== "number"
    ) {
      return null;
    }
    // Expire pending local tokens after 24 hours
    if (Date.now() - parsed.createdAt > 86_400_000) {
      window.localStorage.removeItem(PENDING_GIFT_STORAGE_KEY);
      return null;
    }
    return parsed as PendingGiftClaim;
  } catch {
    return null;
  }
}

export function clearPendingGiftClaim(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_GIFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
