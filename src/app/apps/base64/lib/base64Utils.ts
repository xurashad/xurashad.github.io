/** Modern, chunk-safe Base64, UTF-8, magic-byte MIME detection, and hex inspection utilities. */

export const PREVIEW_CHAR_LIMIT = 250_000;
export const MAX_FILE_SIZE_MB = 50;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder("utf-8", { fatal: false });

export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const dm = Math.max(0, decimals);
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function utf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).length;
}

/** Convert arbitrary Uint8Array to standard Base64 without stack overflow or deprecated APIs. */
export function bytesToBase64Chunked(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000; // 32 KB chunks keep String.fromCharCode fast and stack-safe
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + CHUNK_SIZE);
    let binary = "";
    for (let j = 0; j < chunk.length; j++) {
      binary += String.fromCharCode(chunk[j]);
    }
    parts.push(binary);
  }
  return btoa(parts.join(""));
}

/** Normalize Base64 or Base64URL string (strips whitespace, restores padding). */
export function normalizeBase64(input: string): string {
  let clean = input.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  const mod = clean.length % 4;
  if (mod === 2) clean += "==";
  else if (mod === 3) clean += "=";
  return clean;
}

export function isValidBase64(input: string): boolean {
  const trimmed = input.replace(/\s+/g, "");
  if (!trimmed) return false;
  if (!/^[A-Za-z0-9+/=_-]+$/.test(trimmed)) return false;
  if (trimmed.length % 4 === 1) return false;
  try {
    atob(normalizeBase64(trimmed));
    return true;
  } catch {
    return false;
  }
}

/** Decode Base64/Base64URL into a Uint8Array. */
export function base64ToBytes(b64: string): Uint8Array {
  const normalized = normalizeBase64(b64);
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Decode only the first N bytes of a Base64 string (fast for magic-byte / hex inspection). */
export function base64HeadToBytes(b64: string, maxBytes = 256): Uint8Array {
  const stripped = b64.replace(/\s+/g, "");
  const charsNeeded = Math.ceil(maxBytes / 3) * 4;
  const slice = stripped.slice(0, charsNeeded);
  try {
    return base64ToBytes(slice).slice(0, maxBytes);
  } catch {
    return new Uint8Array(0);
  }
}

export function utf8ToBase64(text: string): string {
  return bytesToBase64Chunked(utf8Encoder.encode(text));
}

export function base64ToUtf8(b64: string): string {
  return utf8Decoder.decode(base64ToBytes(b64));
}

/** Convert standard Base64 to URL-safe Base64URL (RFC 4648 §5, unpadded). */
export function toBase64Url(b64: string): string {
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Wrap Base64 payload at 76 characters per line (RFC 2045 MIME style). */
export function wrapMime76(b64: string): string {
  if (!b64) return "";
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    lines.push(b64.slice(i, i + 76));
  }
  return lines.join("\n");
}

export interface TransformOptions {
  urlSafe: boolean;
  wrap76: boolean;
}

export function applyBase64Options(rawBase64: string, opts: TransformOptions): string {
  let out = opts.urlSafe ? toBase64Url(rawBase64) : rawBase64;
  if (opts.wrap76) out = wrapMime76(out);
  return out;
}

export function calcMimeWrappedSize(rawB64Len: number): number {
  if (rawB64Len <= 0) return 0;
  const lineBreaks = Math.max(0, Math.ceil(rawB64Len / 76) - 1);
  return rawB64Len + lineBreaks * 2; // RFC 2045 CRLF overhead
}

export interface DetectedMime {
  mime: string;
  label: string;
  confidence: "Magic bytes" | "Signature" | "Heuristic";
}

function matchAscii(bytes: Uint8Array, offset: number, str: string): boolean {
  if (bytes.length < offset + str.length) return false;
  for (let i = 0; i < str.length; i++) {
    if (bytes[offset + i] !== str.charCodeAt(i)) return false;
  }
  return true;
}

function matchHex(bytes: Uint8Array, offset: number, sig: number[]): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

/** Detect MIME type directly from decoded header bytes. */
export function detectMimeFromBytes(bytes: Uint8Array): DetectedMime | null {
  if (!bytes || bytes.length === 0) return null;

  // Binary image formats
  if (matchHex(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", label: "PNG Image", confidence: "Magic bytes" };
  }
  if (matchHex(bytes, 0, [0xff, 0xd8, 0xff])) {
    return { mime: "image/jpeg", label: "JPEG Image", confidence: "Magic bytes" };
  }
  if (matchAscii(bytes, 0, "GIF87a") || matchAscii(bytes, 0, "GIF89a")) {
    return { mime: "image/gif", label: "GIF Image", confidence: "Magic bytes" };
  }
  if (matchAscii(bytes, 0, "RIFF") && matchAscii(bytes, 8, "WEBP")) {
    return { mime: "image/webp", label: "WebP Image", confidence: "Magic bytes" };
  }
  if (matchHex(bytes, 0, [0x42, 0x4d])) {
    return { mime: "image/bmp", label: "BMP Image", confidence: "Magic bytes" };
  }
  if (matchHex(bytes, 0, [0x00, 0x00, 0x01, 0x00])) {
    return { mime: "image/x-icon", label: "ICO Icon", confidence: "Magic bytes" };
  }
  if (matchAscii(bytes, 4, "ftyp")) {
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    if (brand === "avif" || brand === "avis") {
      return { mime: "image/avif", label: "AVIF Image", confidence: "Magic bytes" };
    }
    return { mime: "video/mp4", label: "MP4 Video", confidence: "Magic bytes" };
  }

  // Documents & archives
  if (matchAscii(bytes, 0, "%PDF-")) {
    return { mime: "application/pdf", label: "PDF Document", confidence: "Magic bytes" };
  }
  if (
    matchHex(bytes, 0, [0x50, 0x4b, 0x03, 0x04]) ||
    matchHex(bytes, 0, [0x50, 0x4b, 0x05, 0x06]) ||
    matchHex(bytes, 0, [0x50, 0x4b, 0x07, 0x08])
  ) {
    return { mime: "application/zip", label: "ZIP Archive", confidence: "Magic bytes" };
  }
  if (matchHex(bytes, 0, [0x1f, 0x8b])) {
    return { mime: "application/gzip", label: "GZIP Archive", confidence: "Magic bytes" };
  }

  // Audio / Video
  if (matchAscii(bytes, 0, "RIFF") && matchAscii(bytes, 8, "WAVE")) {
    return { mime: "audio/wav", label: "WAV Audio", confidence: "Magic bytes" };
  }
  if (matchAscii(bytes, 0, "ID3") || (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) {
    return { mime: "audio/mpeg", label: "MP3 Audio", confidence: "Magic bytes" };
  }
  if (matchAscii(bytes, 0, "OggS")) {
    return { mime: "audio/ogg", label: "OGG Media", confidence: "Magic bytes" };
  }
  if (matchAscii(bytes, 0, "fLaC")) {
    return { mime: "audio/flac", label: "FLAC Audio", confidence: "Magic bytes" };
  }
  if (matchHex(bytes, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    return { mime: "video/webm", label: "WebM / MKV Video", confidence: "Magic bytes" };
  }

  // Text-based signature checks
  const headText = utf8Decoder.decode(bytes.slice(0, 256)).trimStart();
  const lower = headText.toLowerCase();
  if (lower.startsWith("<svg") || (lower.startsWith("<?xml") && lower.includes("<svg"))) {
    return { mime: "image/svg+xml", label: "SVG Vector", confidence: "Signature" };
  }
  if (lower.startsWith("<!doctype html") || lower.startsWith("<html")) {
    return { mime: "text/html", label: "HTML Document", confidence: "Signature" };
  }
  if (lower.startsWith("<?xml")) {
    return { mime: "application/xml", label: "XML Document", confidence: "Signature" };
  }
  if (headText.startsWith("{") || headText.startsWith("[")) {
    return { mime: "application/json", label: "JSON Data", confidence: "Heuristic" };
  }

  // Printable ASCII/UTF-8 check
  let printable = 0;
  const sampleLen = Math.min(bytes.length, 128);
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d || b >= 0xc0) {
      printable++;
    }
  }
  if (sampleLen > 0 && printable / sampleLen > 0.85) {
    return { mime: "text/plain", label: "UTF-8 Text", confidence: "Heuristic" };
  }

  return null;
}

export function getExtensionForMime(mime: string): string {
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "image/bmp": "bmp",
    "image/avif": "avif",
    "image/x-icon": "ico",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/ogg": "ogg",
    "audio/flac": "flac",
    "audio/aac": "aac",
    "audio/webm": "weba",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/ogg": "ogv",
    "video/quicktime": "mov",
    "text/plain": "txt",
    "text/html": "html",
    "text/css": "css",
    "text/javascript": "js",
    "application/pdf": "pdf",
    "application/json": "json",
    "application/xml": "xml",
    "application/zip": "zip",
    "application/gzip": "gz",
  };
  return map[mime] ?? (mime.split("/")[1]?.split("+")[0] || "bin");
}

export interface HexRow {
  offset: string;
  hex: string[];
  ascii: string;
}

/** Build a compact Hex + ASCII dump for up to maxBytes (default 256). */
export function buildHexDump(bytes: Uint8Array, maxBytes = 256): HexRow[] {
  const slice = bytes.subarray(0, maxBytes);
  const rows: HexRow[] = [];
  for (let i = 0; i < slice.length; i += 16) {
    const rowBytes = slice.subarray(i, i + 16);
    const hex: string[] = [];
    let ascii = "";
    for (let j = 0; j < 16; j++) {
      if (j < rowBytes.length) {
        const b = rowBytes[j];
        hex.push(b.toString(16).padStart(2, "0").toUpperCase());
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : ".";
      } else {
        hex.push("  ");
        ascii += " ";
      }
    }
    rows.push({
      offset: i.toString(16).padStart(4, "0").toUpperCase(),
      hex,
      ascii,
    });
  }
  return rows;
}

export type SnippetFormat = "datauri" | "raw" | "html" | "css" | "json";

export function buildCodeSnippet(
  format: SnippetFormat,
  mimeType: string,
  transformedB64: string,
  dataUri: string,
  meta: { name?: string; sizeBytes: number }
): string {
  switch (format) {
    case "raw":
      return transformedB64;
    case "datauri":
      return dataUri;
    case "html": {
      const safeName = (meta.name ?? "embedded-asset").replace(/"/g, "&quot;");
      if (mimeType.startsWith("image/")) {
        return `<img src="${dataUri}" alt="${safeName}" loading="lazy" />`;
      }
      if (mimeType.startsWith("audio/")) {
        return `<audio controls src="${dataUri}"></audio>`;
      }
      if (mimeType.startsWith("video/")) {
        return `<video controls src="${dataUri}"></video>`;
      }
      if (mimeType === "application/pdf") {
        return `<iframe src="${dataUri}" title="${safeName}" width="100%" height="600"></iframe>`;
      }
      return `<a href="${dataUri}" download="${safeName}">Download ${safeName}</a>`;
    }
    case "css":
      return `.asset {\n  background-image: url("${dataUri}");\n  background-size: contain;\n  background-repeat: no-repeat;\n}`;
    case "json":
      return JSON.stringify(
        {
          name: meta.name ?? "payload",
          mimeType,
          sizeBytes: meta.sizeBytes,
          dataUri,
        },
        null,
        2
      );
  }
}

export function truncateForTextarea(text: string, limit = PREVIEW_CHAR_LIMIT): {
  preview: string;
  truncated: boolean;
} {
  if (text.length <= limit) return { preview: text, truncated: false };
  return {
    preview: `${text.slice(0, limit)}\n\n… [Preview truncated at ${formatBytes(limit)} for performance. Full ${formatBytes(text.length)} payload is ready for Copy & Download.]`,
    truncated: true,
  };
}
