export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "support",
  "system",
  "mod",
  "moderator",
  "official",
  "staff",
  "security",
  "help",
  "billing",
  "pro",
  "free",
  "account",
  "login",
  "signup",
  "auth",
  "api",
  "null",
  "undefined",
]);

const USERNAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{1,22}[a-zA-Z0-9]$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface ValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateUsername(raw: string): ValidationResult {
  const normalized = raw.trim();

  if (normalized.length < 3 || normalized.length > 24) {
    return {
      valid: false,
      normalized,
      error: "Username must be between 3 and 24 characters.",
    };
  }

  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        "Use only letters, numbers, underscores (_), hyphens (-), or dots (.), starting and ending with a letter or number.",
    };
  }

  if (normalized.includes("..")) {
    return {
      valid: false,
      normalized,
      error: "Username cannot contain consecutive dots (..).",
    };
  }

  if (RESERVED_USERNAMES.has(normalized.toLowerCase())) {
    return {
      valid: false,
      normalized,
      error: "This username is reserved. Please choose another.",
    };
  }

  return { valid: true, normalized };
}

export function validateEmail(raw: string): ValidationResult {
  const normalized = raw.trim().toLowerCase();

  if (!normalized) {
    return { valid: false, normalized, error: "Email address is required." };
  }

  if (normalized.length > 254 || !EMAIL_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Please enter a valid email address.",
    };
  }

  return { valid: true, normalized };
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too weak" | "Weak" | "Fair" | "Strong" | "Very strong";
  valid: boolean;
  checks: {
    minLength: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    symbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    minLength: password.length >= 10,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  const classCount = [
    checks.uppercase,
    checks.lowercase,
    checks.number,
    checks.symbol,
  ].filter(Boolean).length;

  const valid =
    (checks.minLength && classCount >= 3) || password.length >= 14;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length === 0) {
    score = 0;
  } else if (password.length < 8) {
    score = 1;
  } else if (!valid) {
    score = 2;
  } else if (password.length >= 14 && classCount === 4) {
    score = 4;
  } else if (checks.minLength && classCount >= 3) {
    score = classCount === 4 || password.length >= 12 ? 4 : 3;
  } else {
    score = 3;
  }

  const labels: Record<PasswordStrength["score"], PasswordStrength["label"]> = {
    0: "Too weak",
    1: "Weak",
    2: "Fair",
    3: "Strong",
    4: "Very strong",
  };

  return {
    score,
    label: labels[score],
    valid,
    checks,
  };
}

/**
 * Restricts post-auth redirects strictly to same-origin relative paths
 * to prevent open-redirect attacks via crafted `?next=` parameters.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = "/account",
): string {
  if (!next) return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(trimmed)) {
    return fallback;
  }
  if (trimmed.startsWith("//") || /^\/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return fallback;
  }
  try {
    const base = "https://xurashad.github.io";
    const parsed = new URL(trimmed, base);
    if (
      parsed.origin !== base ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Translates low-level Supabase / database errors into clean, privacy-safe messages.
 */
export function mapAuthError(err: unknown): string {
  const raw =
    typeof err === "string"
      ? err
      : err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message ?? "")
        : "";

  const msg = raw.toLowerCase();

  if (!msg) return "Something went wrong. Please try again.";
  if (msg.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }
  if (msg.includes("email not confirmed")) {
    return "Please verify your email address from your inbox before signing in.";
  }
  if (msg.includes("user already registered") || msg.includes("already exists")) {
    return "Unable to complete registration with that email. Try signing in or resetting your password.";
  }
  if (
    msg.includes("profiles_username_lower_uidx") ||
    (msg.includes("duplicate key") && msg.includes("username"))
  ) {
    return "That username is already taken. Please choose another.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (msg.includes("same password") || msg.includes("different from the old password")) {
    return "Your new password must be different from your current password.";
  }
  if (msg.includes("insufficient privileges")) {
    return "Protected account fields can only be updated by the site administrator.";
  }
  if (msg.includes("not authenticated") || msg.includes("jwt")) {
    return "Your session expired. Please sign in again.";
  }
  if (msg.includes("invalid or expired promotion code")) {
    return "Invalid or expired promotion code.";
  }
  if (msg.includes("already redeemed this promotion code")) {
    return "You have already redeemed this promotion code.";
  }
  if (msg.includes("too many promotion code attempts")) {
    return "Too many promotion code attempts. Please wait 15 minutes and try again.";
  }
  if (msg.includes("already has lifetime pro access")) {
    return "Your account already has lifetime Pro access.";
  }
  if (msg.includes("already has lifetime max access")) {
    return "Your account already has lifetime Max access.";
  }
  if (msg.includes("already has an active max plan")) {
    return "Your account already has an active Max plan, which includes all Pro benefits.";
  }
  if (msg.includes("already used its 3-day pro trial")) {
    return "Your account has already used its 3-day Pro trial.";
  }
  if (msg.includes("already used a 3-day pro trial")) {
    return "This email address has already used a 3-day Pro trial.";
  }
  if (msg.includes("already has active pro or max access")) {
    return "Your account already has active Pro or Max access.";
  }

  if (msg.includes("recent sign-in required")) {
    return "For your security, please sign out and sign back in before deleting your account.";
  }
  if (msg.includes("verify your email address before starting")) {
    return "Please verify your email address before starting the 3-day Pro trial.";
  }
  if (msg.includes("lifetime pro")) {
    return raw;
  }

  return "Unable to complete that request. Please try again.";
}

const PROMO_CODE_REGEX = /^[A-Z0-9_-]{3,64}$/;

export function validatePromoCode(raw: string): ValidationResult {
  const normalized = raw.trim().toUpperCase();

  if (!normalized) {
    return { valid: false, normalized, error: "Please enter a promotion code." };
  }

  if (!PROMO_CODE_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Promotion codes use 3–64 letters, numbers, hyphens (-), or underscores (_).",
    };
  }

  return { valid: true, normalized };
}

export function validateWebsiteUrl(raw: string): ValidationResult {
  const normalized = raw.trim();

  if (!normalized) {
    return { valid: true, normalized: "" };
  }

  if (normalized.length > 200) {
    return {
      valid: false,
      normalized,
      error: "Website URL must be 200 characters or fewer.",
    };
  }

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        normalized,
        error: "Website URL must start with https:// or http://.",
      };
    }
    return { valid: true, normalized };
  } catch {
    return {
      valid: false,
      normalized,
      error: "Please enter a valid URL starting with https:// or http://.",
    };
  }
}

export function validateOptionalText(
  raw: string,
  maxLen: number,
  label: string,
): ValidationResult {
  const normalized = raw.trim();
  if (normalized.length > maxLen) {
    return {
      valid: false,
      normalized,
      error: `${label} must be ${maxLen} characters or fewer.`,
    };
  }
  return { valid: true, normalized };
}
