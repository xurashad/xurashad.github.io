/**
 * Pure Unicode encoding, grapheme segmentation, and invisible/confusable detection helpers.
 */

export interface Utf8ByteInfo {
  byte: number;
  hex: string;
  binary: string;
  role: "ascii" | "lead" | "continuation";
  prefixBits: number; // number of leading marker bits (e.g., 1 for ASCII '0', 2 for '10', 3 for '110')
}

export interface Utf16UnitInfo {
  unit: number;
  hex: string;
  binary: string;
  role: "bmp" | "high-surrogate" | "low-surrogate";
}

export function getUtf8Bytes(codePoint: number): Utf8ByteInfo[] {
  const ch = String.fromCodePoint(codePoint);
  const bytes = new TextEncoder().encode(ch);
  const isSingle = bytes.length === 1;

  return Array.from(bytes).map((b, idx) => {
    let role: Utf8ByteInfo["role"] = "continuation";
    let prefixBits = 2; // 10xxxxxx
    if (isSingle) {
      role = "ascii";
      prefixBits = 1; // 0xxxxxxx
    } else if (idx === 0) {
      role = "lead";
      prefixBits = bytes.length === 2 ? 3 : bytes.length === 3 ? 4 : 5;
    }
    return {
      byte: b,
      hex: b.toString(16).toUpperCase().padStart(2, "0"),
      binary: b.toString(2).padStart(8, "0"),
      role,
      prefixBits,
    };
  });
}

export function getUtf16Units(codePoint: number): Utf16UnitInfo[] {
  const ch = String.fromCodePoint(codePoint);
  const units: Utf16UnitInfo[] = [];
  for (let i = 0; i < ch.length; i++) {
    const unit = ch.charCodeAt(i);
    let role: Utf16UnitInfo["role"] = "bmp";
    if (ch.length > 1) {
      role = i === 0 ? "high-surrogate" : "low-surrogate";
    }
    units.push({
      unit,
      hex: unit.toString(16).toUpperCase().padStart(4, "0"),
      binary: unit.toString(2).padStart(16, "0"),
      role,
    });
  }
  return units;
}

export function getUtf32Info(codePoint: number): { hex: string; binary: string; plane: number } {
  const hex = codePoint.toString(16).toUpperCase().padStart(8, "0");
  const binary = codePoint.toString(2).padStart(32, "0");
  const plane = Math.floor(codePoint / 0x10000);
  return { hex, binary, plane };
}

export function getUnicodePlaneName(plane: number): string {
  switch (plane) {
    case 0: return "Plane 0 · BMP (Basic Multilingual Plane)";
    case 1: return "Plane 1 · SMP (Supplementary Multilingual Plane)";
    case 2: return "Plane 2 · SIP (Supplementary Ideographic Plane)";
    case 3: return "Plane 3 · TIP (Tertiary Ideographic Plane)";
    case 14: return "Plane 14 · SSP (Supplementary Special-purpose Plane)";
    case 15: return "Plane 15 · SPUA-A (Private Use Area A)";
    case 16: return "Plane 16 · SPUA-B (Private Use Area B)";
    default: return `Plane ${plane}`;
  }
}

/* ─── Invisible / Zero-Width / Bidi / Format / Confusable Dictionary ──────── */
export interface SpecialCharInfo {
  label: string;
  kind: "invisible" | "bidi" | "zwj" | "whitespace" | "confusable";
  description: string;
}

const INVISIBLE_MAP: Record<number, SpecialCharInfo> = {
  0x00a0: { label: "NBSP", kind: "whitespace", description: "No-Break Space" },
  0x00ad: { label: "SHY", kind: "invisible", description: "Soft Hyphen (invisible unless wrapped)" },
  0x034f: { label: "CGJ", kind: "invisible", description: "Combining Grapheme Joiner" },
  0x061c: { label: "ALM", kind: "bidi", description: "Arabic Letter Mark" },
  0x180e: { label: "MVS", kind: "invisible", description: "Mongolian Vowel Separator" },
  0x2000: { label: "NQSP", kind: "whitespace", description: "En Quad Space" },
  0x2002: { label: "ENSP", kind: "whitespace", description: "En Space" },
  0x2003: { label: "EMSP", kind: "whitespace", description: "Em Space" },
  0x2007: { label: "FSP", kind: "whitespace", description: "Figure Space" },
  0x2009: { label: "THSP", kind: "whitespace", description: "Thin Space" },
  0x200a: { label: "HSP", kind: "whitespace", description: "Hair Space" },
  0x200b: { label: "ZWSP", kind: "invisible", description: "Zero Width Space" },
  0x200c: { label: "ZWNJ", kind: "zwj", description: "Zero Width Non-Joiner" },
  0x200d: { label: "ZWJ", kind: "zwj", description: "Zero Width Joiner" },
  0x200e: { label: "LRM", kind: "bidi", description: "Left-to-Right Mark" },
  0x200f: { label: "RLM", kind: "bidi", description: "Right-to-Left Mark" },
  0x202a: { label: "LRE", kind: "bidi", description: "Left-to-Right Embedding" },
  0x202b: { label: "RLE", kind: "bidi", description: "Right-to-Left Embedding" },
  0x202c: { label: "PDF", kind: "bidi", description: "Pop Directional Formatting" },
  0x202d: { label: "LRO", kind: "bidi", description: "Left-to-Right Override" },
  0x202e: { label: "RLO", kind: "bidi", description: "Right-to-Left Override (spoof risk)" },
  0x202f: { label: "NNBSP", kind: "whitespace", description: "Narrow No-Break Space" },
  0x2060: { label: "WJ", kind: "invisible", description: "Word Joiner" },
  0x2061: { label: "FA", kind: "invisible", description: "Function Application" },
  0x2062: { label: "IT", kind: "invisible", description: "Invisible Times" },
  0x2063: { label: "IS", kind: "invisible", description: "Invisible Separator" },
  0x2066: { label: "LRI", kind: "bidi", description: "Left-to-Right Isolate" },
  0x2067: { label: "RLI", kind: "bidi", description: "Right-to-Left Isolate" },
  0x2068: { label: "FSI", kind: "bidi", description: "First Strong Isolate" },
  0x2069: { label: "PDI", kind: "bidi", description: "Pop Directional Isolate" },
  0x2028: { label: "LS", kind: "whitespace", description: "Line Separator" },
  0x2029: { label: "PS", kind: "whitespace", description: "Paragraph Separator" },
  0x3000: { label: "IDSP", kind: "whitespace", description: "Ideographic Fullwidth Space" },
  0xfeff: { label: "BOM", kind: "invisible", description: "Byte Order Mark / ZWNBSP" },
};

// Common Cyrillic / Greek homoglyph lookalikes for Latin letters
const CONFUSABLE_MAP: Record<number, string> = {
  0x0410: "Latin 'A' (Cyrillic А)",
  0x0412: "Latin 'B' (Cyrillic В)",
  0x0415: "Latin 'E' (Cyrillic Е)",
  0x041a: "Latin 'K' (Cyrillic К)",
  0x041c: "Latin 'M' (Cyrillic М)",
  0x041d: "Latin 'H' (Cyrillic Н)",
  0x041e: "Latin 'O' (Cyrillic О)",
  0x0420: "Latin 'P' (Cyrillic Р)",
  0x0421: "Latin 'C' (Cyrillic С)",
  0x0422: "Latin 'T' (Cyrillic Т)",
  0x0425: "Latin 'X' (Cyrillic Х)",
  0x0430: "Latin 'a' (Cyrillic а)",
  0x0435: "Latin 'e' (Cyrillic е)",
  0x043e: "Latin 'o' (Cyrillic о)",
  0x0440: "Latin 'p' (Cyrillic р)",
  0x0441: "Latin 'c' (Cyrillic с)",
  0x0443: "Latin 'y' (Cyrillic у)",
  0x0445: "Latin 'x' (Cyrillic х)",
  0x0455: "Latin 's' (Cyrillic ѕ)",
  0x0456: "Latin 'i' (Cyrillic і)",
  0x0458: "Latin 'j' (Cyrillic ј)",
  0x0391: "Latin 'A' (Greek Α)",
  0x0392: "Latin 'B' (Greek Β)",
  0x0395: "Latin 'E' (Greek Ε)",
  0x0397: "Latin 'H' (Greek Η)",
  0x0399: "Latin 'I' (Greek Ι)",
  0x039a: "Latin 'K' (Greek Κ)",
  0x039c: "Latin 'M' (Greek Μ)",
  0x039d: "Latin 'N' (Greek Ν)",
  0x039f: "Latin 'O' (Greek Ο)",
  0x03a1: "Latin 'P' (Greek Ρ)",
  0x03a4: "Latin 'T' (Greek Τ)",
  0x03a7: "Latin 'X' (Greek Χ)",
  0x03bf: "Latin 'o' (Greek ο)",
  0x2010: "ASCII '-' (Unicode Hyphen)",
  0x2013: "ASCII '-' (En Dash)",
  0xff01: "ASCII '!' (Fullwidth)",
  0xff21: "ASCII 'A' (Fullwidth)",
};

export function inspectSpecialChar(codePoint: number): SpecialCharInfo | null {
  if (codePoint in INVISIBLE_MAP) return INVISIBLE_MAP[codePoint];
  if (codePoint in CONFUSABLE_MAP) {
    return {
      label: "LOOKALIKE",
      kind: "confusable",
      description: `Confusable with ${CONFUSABLE_MAP[codePoint]}`,
    };
  }
  if (codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f)) {
    return {
      label: "CTRL",
      kind: "invisible",
      description: "Control Character",
    };
  }
  if (codePoint >= 0xfe00 && codePoint <= 0xfe0f) {
    return {
      label: `VS${codePoint - 0xfe00 + 1}`,
      kind: "invisible",
      description: "Variation Selector",
    };
  }
  return null;
}

export interface InspectedCodePoint {
  char: string;
  codePoint: number;
  hex: string; // padded 4+ uppercase
  utf8Bytes: number;
  utf16Units: number;
  special: SpecialCharInfo | null;
}

export interface InspectedGrapheme {
  segment: string;
  codePoints: InspectedCodePoint[];
  hasSpecial: boolean;
}

/** Splits text into grapheme clusters via Intl.Segmenter with safe code-point fallback. */
export function segmentGraphemes(input: string): string[] {
  if (!input) return [];
  const seg = (Intl as unknown as {
    Segmenter?: new (
      locale?: string,
      options?: { granularity: "grapheme" }
    ) => { segment(s: string): Iterable<{ segment: string }> };
  }).Segmenter;

  if (typeof seg === "function") {
    const segmenter = new seg(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(input), (item) => item.segment);
  }
  return Array.from(input);
}

export function analyzeString(input: string): {
  graphemes: InspectedGrapheme[];
  totalCodePoints: number;
  utf8ByteCount: number;
  utf16UnitCount: number;
  invisibleCount: number;
  confusableCount: number;
  strippedString: string;
} {
  const segments = segmentGraphemes(input);
  let totalCodePoints = 0;
  let invisibleCount = 0;
  let confusableCount = 0;
  const kept: string[] = [];

  const encoder = new TextEncoder();
  const utf8ByteCount = encoder.encode(input).length;
  const utf16UnitCount = input.length;

  const graphemes: InspectedGrapheme[] = segments.map((segment) => {
    const cps: InspectedCodePoint[] = Array.from(segment).map((ch) => {
      const cp = ch.codePointAt(0) ?? 0;
      const special = inspectSpecialChar(cp);
      totalCodePoints++;
      if (special) {
        if (special.kind === "confusable") confusableCount++;
        else if (special.kind === "invisible" || special.kind === "bidi" || special.kind === "zwj") {
          invisibleCount++;
        }
      }
      if (
        !special ||
        (special.kind !== "invisible" && special.kind !== "bidi" && special.kind !== "zwj")
      ) {
        kept.push(ch);
      }
      return {
        char: ch,
        codePoint: cp,
        hex: cp.toString(16).toUpperCase().padStart(4, "0"),
        utf8Bytes: getUtf8Bytes(cp).length,
        utf16Units: cp > 0xffff ? 2 : 1,
        special,
      };
    });
    return {
      segment,
      codePoints: cps,
      hasSpecial: cps.some((c) => c.special !== null),
    };
  });

  return {
    graphemes,
    totalCodePoints,
    utf8ByteCount,
    utf16UnitCount,
    invisibleCount,
    confusableCount,
    strippedString: kept.join(""),
  };
}
