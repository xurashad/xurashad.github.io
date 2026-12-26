/** Shared TypeScript types, defaults, style presets, and contrast/intent utilities for QR Generator. */

export type QRType =
  | "URL"
  | "TEXT"
  | "WIFI"
  | "EMAIL"
  | "VCARD"
  | "SMS"
  | "PHONE"
  | "GEO"
  | "EVENT";

export type PixelStyle =
  | "square"
  | "dot"
  | "rounded"
  | "diamond"
  | "star"
  | "classy"
  | "heart";

export type MarkerFrameStyle = "square" | "circle" | "rounded" | "extra-rounded";

export type MarkerInnerStyle =
  | "square"
  | "circle"
  | "rounded"
  | "diamond"
  | "star"
  | "heart";

export type FrameStyle =
  | "none"
  | "simple"
  | "rounded"
  | "bracket"
  | "banner-bottom"
  | "banner-top"
  | "polaroid";

export type GradientDirection = "diagonal" | "vertical" | "horizontal";

export type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export interface WifiData {
  ssid: string;
  password: string;
  encryption: "WPA" | "WEP" | "nopass";
  hidden: boolean;
}

export interface EmailData {
  address: string;
  subject: string;
  body: string;
}

export interface VCardData {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  organization: string;
  url: string;
}

export interface SmsData {
  phone: string;
  message: string;
}

export interface GeoData {
  lat: string;
  lng: string;
  label: string;
}

export interface EventData {
  title: string;
  location: string;
  start: string; // datetime-local string YYYY-MM-DDTHH:mm
  end: string;
  description: string;
}

export interface QRConfig {
  type: QRType;
  // Content
  url: string;
  text: string;
  wifi: WifiData;
  email: EmailData;
  vCard: VCardData;
  sms: SmsData;
  phone: string;
  geo: GeoData;
  event: EventData;
  // Colours
  fgColor: string;
  bgColor: string;
  transparentBg: boolean;
  useGradient: boolean;
  gradientStart: string;
  gradientEnd: string;
  gradientDirection: GradientDirection;
  // Shapes
  pixelStyle: PixelStyle;
  markerStyle: MarkerFrameStyle;
  markerInnerShape: MarkerInnerStyle;
  markerBorderColor?: string;
  markerCenterColor?: string;
  // Logo
  logo?: string;
  logoSize: number;
  logoPadding: number;
  logoBackgroundColor?: string;
  // Frame
  frameStyle: FrameStyle;
  frameColor: string;
  frameText: string;
  frameTextColor: string;
  // Misc
  margin: number;
  ecLevel: ErrorCorrectionLevel;
}

export const DEFAULT_CONFIG: QRConfig = {
  type: "URL",
  url: "https://example.com",
  text: "",
  wifi: { ssid: "", password: "", encryption: "WPA", hidden: false },
  email: { address: "", subject: "", body: "" },
  vCard: { firstName: "", lastName: "", phone: "", email: "", organization: "", url: "" },
  sms: { phone: "", message: "" },
  phone: "",
  geo: { lat: "", lng: "", label: "" },
  event: { title: "", location: "", start: "", end: "", description: "" },
  // High-contrast scannable default palette
  fgColor: "#1e1b4b",
  bgColor: "#ffffff",
  transparentBg: false,
  useGradient: false,
  gradientStart: "#1e3a8a",
  gradientEnd: "#0284c7",
  gradientDirection: "diagonal",
  pixelStyle: "rounded",
  markerStyle: "rounded",
  markerInnerShape: "rounded",
  logoSize: 0.22,
  logoPadding: 1,
  frameStyle: "none",
  frameColor: "#1e1b4b",
  frameText: "SCAN ME",
  frameTextColor: "#ffffff",
  margin: 2,
  ecLevel: "M",
};

export interface StyleTemplate {
  id: string;
  name: string;
  swatch: string;
  patch: Partial<QRConfig>;
}

export const STYLE_TEMPLATES: StyleTemplate[] = [
  {
    id: "indigo-clean",
    name: "Crisp Indigo",
    swatch: "linear-gradient(135deg, #1e1b4b 0%, #3730a3 100%)",
    patch: {
      fgColor: "#1e1b4b",
      bgColor: "#ffffff",
      useGradient: false,
      transparentBg: false,
      pixelStyle: "rounded",
      markerStyle: "rounded",
      markerInnerShape: "rounded",
      markerBorderColor: undefined,
      markerCenterColor: undefined,
      frameColor: "#1e1b4b",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "dark-cosmic",
    name: "Dark Cosmic",
    swatch: "linear-gradient(135deg, #22d3ee 0%, #8b5cf6 50%, #0f172a 100%)",
    patch: {
      fgColor: "#ffffff",
      bgColor: "#0f172a",
      useGradient: true,
      gradientStart: "#22d3ee",
      gradientEnd: "#8b5cf6",
      gradientDirection: "diagonal",
      transparentBg: false,
      pixelStyle: "rounded",
      markerStyle: "circle",
      markerInnerShape: "circle",
      markerBorderColor: undefined,
      markerCenterColor: undefined,
      frameColor: "#22d3ee",
      frameTextColor: "#0f172a",
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    swatch: "linear-gradient(135deg, #0c4a6e 0%, #0284c7 100%)",
    patch: {
      fgColor: "#0c4a6e",
      bgColor: "#f0f9ff",
      useGradient: true,
      gradientStart: "#0c4a6e",
      gradientEnd: "#0369a1",
      gradientDirection: "diagonal",
      transparentBg: false,
      pixelStyle: "dot",
      markerStyle: "extra-rounded",
      markerInnerShape: "circle",
      markerBorderColor: "#0369a1",
      markerCenterColor: "#0c4a6e",
      frameColor: "#0369a1",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "sunset",
    name: "Sunset",
    swatch: "linear-gradient(135deg, #9a3412 0%, #be123c 100%)",
    patch: {
      fgColor: "#9a3412",
      bgColor: "#fff7ed",
      useGradient: true,
      gradientStart: "#9a3412",
      gradientEnd: "#be123c",
      gradientDirection: "horizontal",
      transparentBg: false,
      pixelStyle: "rounded",
      markerStyle: "rounded",
      markerInnerShape: "diamond",
      markerBorderColor: "#be123c",
      markerCenterColor: "#9a3412",
      frameColor: "#be123c",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "emerald",
    name: "Emerald",
    swatch: "linear-gradient(135deg, #064e3b 0%, #047857 100%)",
    patch: {
      fgColor: "#064e3b",
      bgColor: "#ecfdf5",
      useGradient: true,
      gradientStart: "#064e3b",
      gradientEnd: "#047857",
      gradientDirection: "vertical",
      transparentBg: false,
      pixelStyle: "classy",
      markerStyle: "rounded",
      markerInnerShape: "rounded",
      markerBorderColor: undefined,
      markerCenterColor: undefined,
      frameColor: "#047857",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "minimal-mono",
    name: "Minimal Mono",
    swatch: "linear-gradient(135deg, #000000 0%, #3f3f46 100%)",
    patch: {
      fgColor: "#000000",
      bgColor: "#ffffff",
      useGradient: false,
      transparentBg: false,
      pixelStyle: "square",
      markerStyle: "square",
      markerInnerShape: "square",
      markerBorderColor: undefined,
      markerCenterColor: undefined,
      frameColor: "#000000",
      frameTextColor: "#ffffff",
    },
  },
  {
    id: "gold-luxury",
    name: "Gold Luxury",
    swatch: "linear-gradient(135deg, #92400e 0%, #eab308 45%, #111827 100%)",
    patch: {
      fgColor: "#78350f",
      bgColor: "#fffbeb",
      useGradient: true,
      gradientStart: "#78350f",
      gradientEnd: "#b45309",
      gradientDirection: "diagonal",
      transparentBg: false,
      pixelStyle: "diamond",
      markerStyle: "rounded",
      markerInnerShape: "diamond",
      markerBorderColor: "#78350f",
      markerCenterColor: "#b45309",
      frameColor: "#78350f",
      frameTextColor: "#fef3c7",
    },
  },
];

/* ─── Build QR payload string ────────────────────────────────────────────── */
function formatICSDate(localDt: string): string {
  if (!localDt) return "";
  // Input format: YYYY-MM-DDTHH:mm
  const cleaned = localDt.replace(/[-:]/g, "");
  return cleaned.length >= 13 ? `${cleaned.slice(0, 13)}00` : `${cleaned}00`;
}

export function buildQRValue(config: QRConfig): string {
  switch (config.type) {
    case "URL":
      return config.url || "";
    case "TEXT":
      return config.text || "";
    case "WIFI": {
      const { ssid, password, encryption, hidden } = config.wifi;
      if (!ssid) return "";
      const p = password && encryption !== "nopass" ? `P:${password};` : "";
      const e = encryption ? `T:${encryption};` : "";
      const h = hidden ? `H:true;` : "";
      return `WIFI:S:${ssid};${e}${p}${h};`;
    }
    case "EMAIL": {
      const { address, subject, body } = config.email;
      if (!address) return "";
      const s = subject ? `?subject=${encodeURIComponent(subject)}` : "";
      const b = body ? `${s ? "&" : "?"}body=${encodeURIComponent(body)}` : "";
      return `mailto:${address}${s}${b}`;
    }
    case "VCARD": {
      const { firstName, lastName, organization, phone, email, url } = config.vCard;
      if (!firstName && !lastName && !phone && !email) return "";
      const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `N:${lastName};${firstName};;;`,
        `FN:${`${firstName} ${lastName}`.trim()}`,
      ];
      if (organization) lines.push(`ORG:${organization}`);
      if (phone) lines.push(`TEL:${phone}`);
      if (email) lines.push(`EMAIL:${email}`);
      if (url) lines.push(`URL:${url}`);
      lines.push("END:VCARD");
      return lines.join("\n");
    }
    case "SMS": {
      const { phone, message } = config.sms;
      if (!phone) return "";
      return `SMSTO:${phone}:${message || ""}`;
    }
    case "PHONE":
      return config.phone ? `tel:${config.phone.replace(/\s+/g, "")}` : "";
    case "GEO": {
      const { lat, lng, label } = config.geo;
      if (!lat || !lng) return "";
      const q = label ? `?q=${encodeURIComponent(`${lat},${lng}(${label})`)}` : "";
      return `geo:${lat},${lng}${q}`;
    }
    case "EVENT": {
      const { title, location, start, end, description } = config.event;
      if (!title) return "";
      const dtStart = formatICSDate(start);
      const dtEnd = formatICSDate(end || start);
      const lines = [
        "BEGIN:VEVENT",
        `SUMMARY:${title}`,
      ];
      if (dtStart) lines.push(`DTSTART:${dtStart}`);
      if (dtEnd) lines.push(`DTEND:${dtEnd}`);
      if (location) lines.push(`LOCATION:${location}`);
      if (description) lines.push(`DESCRIPTION:${description.replace(/\n/g, "\\n")}`);
      lines.push("END:VEVENT");
      return lines.join("\n");
    }
    default:
      return "";
  }
}

/* ─── WCAG Contrast & Scannability Meter Helpers ─────────────────────────── */
function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r + g + b) ? null : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r + g + b) ? null : [r, g, b];
  }
  return null;
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export const EC_RECOVERY_PCT: Record<ErrorCorrectionLevel, number> = {
  L: 7,
  M: 15,
  Q: 25,
  H: 30,
};

export interface ScannabilityReport {
  minContrast: number;
  fgAvgContrast: number;
  bgLuminance: number;
  fgAvgLuminance: number;
  isInverted: boolean;
  logoCoveragePct: number;
  ecCapacityPct: number;
  logoSafe: boolean;
  grade: "Excellent" | "Good" | "Caution" | "Poor";
  warnings: string[];
}

export function analyzeScannability(config: QRConfig): ScannabilityReport {
  const bg = config.transparentBg ? "#ffffff" : config.bgColor;
  const fgSamples = config.useGradient
    ? [config.gradientStart, config.gradientEnd]
    : [config.fgColor];
  if (config.markerBorderColor) fgSamples.push(config.markerBorderColor);
  if (config.markerCenterColor) fgSamples.push(config.markerCenterColor);

  const ratios = fgSamples.map((c) => contrastRatio(c, bg));
  const minContrast = Math.min(...ratios);
  const fgAvgContrast = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const bgLum = relativeLuminance(bg);
  const fgAvgLum =
    fgSamples.map(relativeLuminance).reduce((a, b) => a + b, 0) / fgSamples.length;
  const isInverted = fgAvgLum > bgLum + 0.08;

  // Approximate logo area coverage relative to QR module grid (assume ~29x29 typical grid)
  const logoSide = config.logo ? config.logoSize + (config.logoPadding * 2) / 29 : 0;
  const logoCoveragePct = config.logo ? Math.min(100, logoSide * logoSide * 100) : 0;
  const ecCapacityPct = EC_RECOVERY_PCT[config.ecLevel];
  const logoSafe = !config.logo || logoCoveragePct <= ecCapacityPct * 0.85;

  const warnings: string[] = [];
  if (config.transparentBg) {
    warnings.push("Transparent background depends on surface color; contrast estimated against white.");
  }
  if (isInverted) {
    warnings.push("Inverted light-on-dark QR: older iOS/Android/hardware scanners may fail.");
  }
  if (minContrast < 3) {
    warnings.push(`Very low contrast (${minContrast.toFixed(1)}:1). Aim for ≥ 4.5:1.`);
  } else if (minContrast < 4.5) {
    warnings.push(`Moderate contrast (${minContrast.toFixed(1)}:1). Higher contrast improves low-light scans.`);
  }
  if (config.margin < 2) {
    warnings.push("Quiet zone margin < 2 modules can make scanning unreliable.");
  }
  if (config.logo && !logoSafe) {
    warnings.push(
      `Logo covers ~${logoCoveragePct.toFixed(0)}% of modules; EC level ${config.ecLevel} recovers ${ecCapacityPct}%. Shrink logo or raise EC to H.`
    );
  }

  let grade: ScannabilityReport["grade"] = "Excellent";
  if (minContrast < 3 || (config.logo && logoCoveragePct > ecCapacityPct)) {
    grade = "Poor";
  } else if (minContrast < 4.5 || isInverted || !logoSafe || config.margin < 1) {
    grade = "Caution";
  } else if (minContrast < 7 || config.margin < 2) {
    grade = "Good";
  }

  return {
    minContrast,
    fgAvgContrast,
    bgLuminance: bgLum,
    fgAvgLuminance: fgAvgLum,
    isInverted,
    logoCoveragePct,
    ecCapacityPct,
    logoSafe,
    grade,
    warnings,
  };
}

/** Parse user natural-language input into a QRConfig patch */
export function parseIntent(input: string): Partial<QRConfig> & { summary: string } {
  const text = input.trim();
  const lower = text.toLowerCase();

  // URL
  if (/^(https?:\/\/[^\s]+|www\.[^\s]+)/i.test(text)) {
    return {
      type: "URL",
      url: text.startsWith("www.") ? `https://${text}` : text,
      summary: "Website URL",
    };
  }
  // Email
  if (/^[\w.-]+@([\w-]+\.)+[\w-]{2,6}$/i.test(text)) {
    return {
      type: "EMAIL",
      email: { address: text, subject: "", body: "" },
      summary: "Email Address",
    };
  }
  // Geo coordinates
  const geoM = text.match(/^(?:geo:)?(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/i);
  if (geoM) {
    return {
      type: "GEO",
      geo: { lat: geoM[1], lng: geoM[2], label: "" },
      summary: `Location (${geoM[1]}, ${geoM[2]})`,
    };
  }
  // SMS
  if (/^sms(?:to)?:/i.test(text)) {
    const rest = text.replace(/^sms(?:to)?:/i, "");
    const [phone = "", message = ""] = rest.split(":");
    return {
      type: "SMS",
      sms: { phone: phone.trim(), message: message.trim() },
      summary: `SMS to ${phone}`,
    };
  }
  // Phone
  if (/^tel:/i.test(text) || /^\+?[\d\s().-]{7,18}$/.test(text)) {
    const phone = text.replace(/^tel:/i, "").trim();
    return { type: "PHONE", phone, summary: `Phone: ${phone}` };
  }
  // WiFi
  if (lower.includes("wifi") || (lower.includes("ssid") && lower.includes("password"))) {
    const ssidM = text.match(/ssid[:\s]+"?([^"'\s]+)"?/i);
    const passM = text.match(/password[:\s]+"?([^"'\s]+)"?/i);
    const parts = text.split(" ");
    const wifiI = parts.findIndex((p) => p.toLowerCase().includes("wifi"));
    const ssid = ssidM ? ssidM[1] : wifiI !== -1 && parts[wifiI + 1] ? parts[wifiI + 1] : "MyNetwork";
    const passI = parts.findIndex((p) => /password|pass/i.test(p));
    const password = passM ? passM[1] : passI !== -1 && parts[passI + 1] ? parts[passI + 1] : "";
    return {
      type: "WIFI",
      wifi: { ssid, password, encryption: "WPA", hidden: false },
      summary: `WiFi: ${ssid}`,
    };
  }
  // vCard
  if (lower.includes("contact") || lower.includes("vcard")) {
    const phoneM = text.match(/(\+?[\d\-() ]{10,})/);
    const emailM = text.match(/[\w.-]+@([\w-]+\.)+[\w-]{2,6}/);
    const words = text.split(" ").filter((w) => !/contact|vcard|phone|email|number/i.test(w));
    return {
      type: "VCARD",
      vCard: {
        firstName: words[0] || "New",
        lastName: words[1] || "Contact",
        phone: phoneM ? phoneM[0].trim() : "",
        email: emailM ? emailM[0] : "",
        organization: "",
        url: "",
      },
      summary: "Contact Card",
    };
  }
  return { type: "TEXT", text, summary: "Plain text" };
}
