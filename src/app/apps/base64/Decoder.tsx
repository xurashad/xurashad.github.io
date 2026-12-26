"use client";

import {
  useState,
  useRef,
  useEffect,
  useMemo,
  useDeferredValue,
  useCallback,
  ChangeEvent,
} from "react";
import { Preview } from "./Preview";
import {
  Search,
  Download,
  X,
  ChevronDown,
  ArrowRight,
  Sparkles,
  Copy,
  Check,
  Upload,
} from "lucide-react";
import {
  PREVIEW_CHAR_LIMIT,
  formatBytes,
  normalizeBase64,
  isValidBase64,
  base64ToBytes,
  base64HeadToBytes,
  base64ToUtf8,
  detectMimeFromBytes,
  getExtensionForMime,
  truncateForTextarea,
} from "./lib/base64Utils";

/* ─── MIME options ───────────────────────────────────────────────────────── */
const COMMON_MIME_TYPES = [
  "image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml",
  "image/bmp", "image/avif", "image/x-icon",
  "audio/mpeg", "audio/wav", "audio/ogg", "audio/flac", "audio/aac", "audio/webm",
  "video/mp4", "video/webm", "video/ogg", "video/quicktime",
  "text/plain", "text/html", "text/css", "text/javascript",
  "application/pdf", "application/json", "application/xml",
  "application/zip", "application/gzip", "application/octet-stream",
] as const;

const DATA_URL_REGEX =
  /^data:([a-zA-Z0-9][a-zA-Z0-9!#$&\-^_]*\/[a-zA-Z0-9][a-zA-Z0-9!#$&\-^_.+]*(?:;[^;,]+)*);base64,([\s\S]+)$/;

interface DecodedState {
  src: string;
  mimeType: string;
  byteLength: number;
  firstBytes: Uint8Array;
  detectedLabel?: string;
  isText?: boolean;
}

export function Decoder() {
  const [inputPreview, setInputPreview] = useState("");
  const [inputTruncated, setInputTruncated] = useState(false);
  const [inputFullLen, setInputFullLen] = useState(0);
  const [manualMime, setManualMime] = useState("image/png");
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [error, setError] = useState("");
  const [decoded, setDecoded] = useState<DecodedState | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const rawInputRef = useRef<string>("");
  const activeUrlRef = useRef<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const revokeUrl = useCallback(() => {
    if (activeUrlRef.current && activeUrlRef.current.startsWith("blob:")) {
      URL.revokeObjectURL(activeUrlRef.current);
    }
    activeUrlRef.current = "";
  }, []);

  useEffect(() => {
    return () => {
      revokeUrl();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [revokeUrl]);

  // Live magic-byte detection on deferred preview snippet (never blocks typing)
  const deferredInput = useDeferredValue(inputPreview);
  const liveDetection = useMemo(() => {
    const trimmed = deferredInput.trim();
    if (trimmed.length < 8) return null;
    if (trimmed.startsWith("data:")) {
      const m = DATA_URL_REGEX.exec(trimmed);
      if (m) {
        const mime = m[1].split(";")[0];
        return { mime, label: mime, confidence: "Data URI header" as const };
      }
      return null;
    }
    const sample = trimmed.slice(0, 512);
    const bytes = base64HeadToBytes(sample, 256);
    return detectMimeFromBytes(bytes);
  }, [deferredInput]);

  const setInputValue = useCallback((full: string) => {
    rawInputRef.current = full;
    const { preview, truncated } = truncateForTextarea(full, PREVIEW_CHAR_LIMIT);
    setInputPreview(preview);
    setInputTruncated(truncated);
    setInputFullLen(full.length);
  }, []);

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    setError("");
    setCopiedText(false);
  };

  const handleFileLoad = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setInputValue(text);
      setError("");
      showToast(`Loaded ${file.name} (${formatBytes(text.length)})`);
    } catch {
      setError("Failed to read text file.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleClear = () => {
    revokeUrl();
    rawInputRef.current = "";
    setInputPreview("");
    setInputTruncated(false);
    setInputFullLen(0);
    setError("");
    setDecoded(null);
    setCopiedText(false);
  };

  const handleDecode = () => {
    setError("");
    revokeUrl();
    setDecoded(null);
    const trimmed = rawInputRef.current.trim();
    if (!trimmed) {
      setError("Please paste a Base64 string, Base64URL token, or data URL.");
      return;
    }

    let mimeType = manualMime;
    let b64Payload = trimmed;
    let detectedLabel: string | undefined;

    if (trimmed.startsWith("data:")) {
      const match = DATA_URL_REGEX.exec(trimmed);
      if (!match) {
        setError("Invalid data URL format. Expected: data:<mime>;base64,<data>");
        return;
      }
      mimeType = match[1].split(";")[0];
      b64Payload = match[2];
      detectedLabel = "From Data URI header";
    } else if (mode === "auto") {
      if (!isValidBase64(b64Payload)) {
        setError("Input is not valid Base64 / Base64URL. Check for stray characters.");
        return;
      }
      const head = base64HeadToBytes(b64Payload, 256);
      const det = detectMimeFromBytes(head);
      if (det) {
        mimeType = det.mime;
        detectedLabel = `${det.label} (${det.confidence})`;
      } else {
        mimeType = "application/octet-stream";
        detectedLabel = "Unknown binary (switch to Manual MIME if needed)";
      }
    }

    if (!isValidBase64(b64Payload)) {
      setError("The Base64 payload is corrupted or invalid.");
      return;
    }

    try {
      const bytes = base64ToBytes(b64Payload);
      const normalized = normalizeBase64(b64Payload);
      const firstBytes = bytes.slice(0, 256);

      // Use Blob ObjectURL for large payloads (>500 KB) or PDFs to keep DOM light; data URL for small SVGs/images
      const isText =
        mimeType.startsWith("text/") ||
        mimeType === "application/json" ||
        mimeType === "application/xml";
      let src: string;
      if (bytes.length > 500_000 || mimeType === "application/pdf") {
        const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mimeType });
        src = URL.createObjectURL(blob);
        activeUrlRef.current = src;
      } else {
        src = `data:${mimeType};base64,${normalized}`;
      }

      setDecoded({
        src,
        mimeType,
        byteLength: bytes.length,
        firstBytes,
        detectedLabel,
        isText,
      });
      showToast(`Decoded ${formatBytes(bytes.length)} as ${mimeType}`);
    } catch {
      setError("Failed to decode Base64 payload.");
    }
  };

  const handleDownload = () => {
    if (!decoded) return;
    const ext = getExtensionForMime(decoded.mimeType);
    const a = document.createElement("a");
    if (decoded.src.startsWith("blob:")) {
      a.href = decoded.src;
      a.download = `decoded.${ext}`;
      a.click();
    } else {
      const idx = decoded.src.indexOf(",");
      const bytes = base64ToBytes(idx >= 0 ? decoded.src.slice(idx + 1) : "");
      const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: decoded.mimeType });
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = `decoded.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    showToast(`Downloaded decoded.${ext}`);
  };

  const handleCopyDecodedText = () => {
    if (!decoded) return;
    const raw = rawInputRef.current.trim();
    const b64 = raw.startsWith("data:") ? raw.slice(raw.indexOf(",") + 1) : raw;
    try {
      const text = base64ToUtf8(b64);
      navigator.clipboard.writeText(text).then(() => {
        setCopiedText(true);
        showToast("Copied decoded UTF-8 text");
        setTimeout(() => setCopiedText(false), 2000);
      });
    } catch {
      setError("Could not copy payload as UTF-8 text.");
    }
  };

  const switchMode = (m: "auto" | "manual") => {
    if (m !== mode) {
      setMode(m);
      setError("");
    }
  };

  return (
    <div className="space-y-5 relative pb-20 lg:pb-0">
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 px-3.5 py-2 rounded-xl bg-foreground text-background text-xs font-medium shadow-lg flex items-center gap-2 pointer-events-none"
        >
          <Check size={13} />
          {toast}
        </div>
      )}

      {/* Mode tabs */}
      <div className="flex p-1 gap-1 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/10 max-w-sm mx-auto">
        {(
          [
            { id: "auto", label: "Auto-Detect (Magic Bytes)" },
            { id: "manual", label: "Manual MIME" },
          ] as const
        ).map((m) => (
          <button
            type="button"
            key={m.id}
            onClick={() => switchMode(m.id)}
            className={`flex-1 py-2 px-2 min-h-[40px] text-xs font-semibold rounded-lg transition-all duration-200 ${
              mode === m.id
                ? "bg-quantum/20 text-quantum border border-quantum/30"
                : "text-foreground/55 hover:text-foreground border border-transparent"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Responsive 2-col split on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* LEFT: Input */}
        <div className="space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label
              htmlFor="dec-input"
              className="text-xs font-mono text-foreground/55 uppercase tracking-widest"
            >
              Paste Data URL, Base64, or Base64URL
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.b64,.base64,text/plain"
                className="hidden"
                onChange={handleFileLoad}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 min-h-[34px] px-2.5 text-[11px] font-mono rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.03] dark:bg-white/[0.03] text-foreground/65 hover:text-quantum hover:border-quantum/35 transition-colors"
              >
                <Upload size={12} /> Load .txt/.b64
              </button>
              {inputFullLen > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="flex items-center gap-1 min-h-[34px] px-2.5 text-[11px] font-mono rounded-lg border border-foreground/12 dark:border-white/12 text-foreground/55 hover:text-crimson hover:border-crimson/30 transition-colors"
                >
                  <X size={12} /> Clear
                </button>
              )}
            </div>
          </div>

          <textarea
            id="dec-input"
            value={inputPreview}
            onChange={handleInputChange}
            className="w-full h-56 lg:h-64 p-3.5 font-mono text-xs bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-quantum/40 focus:border-quantum/40 focus:outline-none transition-colors resize-y text-foreground/85 placeholder:text-foreground/35 break-all"
            placeholder="data:image/png;base64,iVBORw0KGgo…  OR  raw Base64 / Base64URL string"
          />

          {inputTruncated && (
            <p className="text-[11px] font-mono text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
              Showing truncated preview (full {formatBytes(inputFullLen)} held in memory for decoding).
            </p>
          )}

          {/* Live magic-byte detection banner */}
          {liveDetection && (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-quantum/25 bg-quantum/[0.07] text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles size={14} className="text-quantum shrink-0" />
                <span className="text-foreground/80 truncate">
                  Detected: <strong className="font-mono text-quantum">{liveDetection.mime}</strong>{" "}
                  <span className="text-foreground/50">· {liveDetection.confidence}</span>
                </span>
              </div>
              {mode === "manual" && manualMime !== liveDetection.mime && (
                <button
                  type="button"
                  onClick={() => setManualMime(liveDetection.mime)}
                  className="shrink-0 min-h-[32px] px-2.5 rounded-lg bg-quantum/15 border border-quantum/35 text-quantum font-mono text-[11px] hover:bg-quantum/25 transition-colors"
                >
                  Apply
                </button>
              )}
            </div>
          )}

          {/* Manual MIME selector */}
          {mode === "manual" && (
            <div className="space-y-1.5">
              <label
                htmlFor="dec-mime"
                className="text-xs font-mono text-foreground/55 uppercase tracking-widest block"
              >
                MIME type
              </label>
              <div className="relative">
                <select
                  id="dec-mime"
                  value={manualMime}
                  onChange={(e) => setManualMime(e.target.value)}
                  className="w-full appearance-none min-h-[42px] p-2.5 pl-3.5 pr-10 font-mono text-sm bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-quantum/40 focus:border-quantum/40 focus:outline-none text-foreground/90"
                >
                  {COMMON_MIME_TYPES.map((m) => (
                    <option key={m} value={m} className="bg-background text-foreground">
                      {m}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 pointer-events-none"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleDecode}
            disabled={!inputPreview.trim()}
            className="w-full flex items-center justify-center gap-2 min-h-[44px] bg-quantum/15 hover:bg-quantum/25 text-quantum font-semibold py-2.5 px-6 rounded-xl border border-quantum/35 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Search size={15} />
            Decode &amp; Inspect
            <ArrowRight size={14} className="opacity-70" />
          </button>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl border border-crimson/30 bg-crimson/10 text-crimson text-sm">
              <X size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* RIGHT: Decoded Preview + Inspector */}
        <div className="min-w-0">
          {decoded ? (
            <div className="rounded-2xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/25 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground/85">Decoded Output</h3>
                  <p className="text-[11px] font-mono text-foreground/50 truncate">
                    {formatBytes(decoded.byteLength)}
                    {decoded.detectedLabel ? ` · ${decoded.detectedLabel}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-mono text-quantum bg-quantum/10 border border-quantum/25 px-2.5 py-1 rounded-full">
                    {decoded.mimeType}
                  </span>
                  <div className="hidden lg:flex items-center gap-1.5">
                    {decoded.isText && (
                      <button
                        type="button"
                        onClick={handleCopyDecodedText}
                        className="flex items-center gap-1.5 min-h-[38px] text-xs font-medium px-3 py-1.5 rounded-lg border border-quantum/30 bg-quantum/10 text-quantum hover:bg-quantum/20 transition-colors"
                      >
                        {copiedText ? <Check size={13} /> : <Copy size={13} />}
                        {copiedText ? "Copied" : "Copy text"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="flex items-center gap-1.5 min-h-[38px] text-xs font-medium px-3 py-1.5 rounded-lg border border-olive/30 bg-olive/10 text-olive-600 dark:text-olive-400 hover:bg-olive/20 transition-colors"
                    >
                      <Download size={13} />
                      Download
                    </button>
                  </div>
                </div>
              </div>

              <Preview
                src={decoded.src}
                mimeType={decoded.mimeType}
                firstBytes={decoded.firstBytes}
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-foreground/15 dark:border-white/12 bg-foreground/[0.02] dark:bg-black/15 min-h-[16rem] flex flex-col items-center justify-center p-6 text-center gap-2">
              <Search size={24} className="text-foreground/25" />
              <p className="text-sm font-medium text-foreground/55">
                Ready to decode
              </p>
              <p className="text-xs text-foreground/40 max-w-xs">
                Auto-detects PNG, JPEG, GIF, WebP, SVG, PDF, ZIP, MP3, MP4, WAV, OGG, FLAC, JSON, HTML &amp; UTF-8 text from magic bytes.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Sticky mobile action strip */}
      {decoded && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] bg-background/90 backdrop-blur-md border-t border-foreground/12 dark:border-white/10 flex gap-2">
          {decoded.isText && (
            <button
              type="button"
              onClick={handleCopyDecodedText}
              className="flex items-center justify-center gap-1.5 min-h-[44px] flex-1 rounded-xl border border-quantum/35 bg-quantum/15 text-quantum text-xs font-semibold"
            >
              {copiedText ? <Check size={15} /> : <Copy size={15} />}
              {copiedText ? "Copied!" : "Copy Text"}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center justify-center gap-1.5 min-h-[44px] flex-1 rounded-xl border border-olive/35 bg-olive/15 text-olive-600 dark:text-olive-400 text-xs font-semibold"
          >
            <Download size={15} />
            Download .{getExtensionForMime(decoded.mimeType)}
          </button>
        </div>
      )}
    </div>
  );
}
