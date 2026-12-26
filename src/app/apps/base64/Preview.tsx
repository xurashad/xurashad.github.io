"use client";

import { useState, useMemo } from "react";
import { Eye, Binary, Download } from "lucide-react";
import {
  base64ToUtf8,
  base64HeadToBytes,
  buildHexDump,
  getExtensionForMime,
} from "./lib/base64Utils";

interface PreviewProps {
  src: string;
  mimeType: string;
  /** Optional pre-read head bytes (avoids decoding large data URLs for the Hex inspector). */
  firstBytes?: Uint8Array;
  /** Optional raw text preview (avoids decoding when already available in Encoder text mode). */
  textContent?: string;
}

type InspectorTab = "preview" | "hex";

function extractBase64Payload(src: string): string {
  if (!src.startsWith("data:")) return "";
  const idx = src.indexOf(",");
  return idx >= 0 ? src.slice(idx + 1) : "";
}

export function Preview({ src, mimeType, firstBytes, textContent }: PreviewProps) {
  const [tab, setTab] = useState<InspectorTab>("preview");
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [dimsSrc, setDimsSrc] = useState("");

  const activeDims = dimsSrc === src ? imgDims : null;

  const headBytes = useMemo(() => {
    if (firstBytes && firstBytes.length > 0) return firstBytes.subarray(0, 256);
    const b64 = extractBase64Payload(src);
    if (!b64) return new Uint8Array(0);
    return base64HeadToBytes(b64, 256);
  }, [firstBytes, src]);

  const hexRows = useMemo(() => buildHexDump(headBytes, 256), [headBytes]);

  const decodedText = useMemo(() => {
    if (textContent !== undefined) return textContent;
    const isTextLike =
      mimeType.startsWith("text/") ||
      mimeType === "application/json" ||
      mimeType === "application/xml" ||
      mimeType === "image/svg+xml";
    if (!isTextLike) return "";
    const b64 = extractBase64Payload(src);
    if (!b64) return "";
    // Cap inline preview decode to avoid freezing on multi-MB text payloads
    const capped = b64.length > 260_000 ? b64.slice(0, 260_000) : b64;
    try {
      const text = base64ToUtf8(capped);
      return b64.length > 260_000 ? `${text}\n\n… [Truncated text preview]` : text;
    } catch {
      return "";
    }
  }, [mimeType, src, textContent]);

  const jsonInfo = useMemo(() => {
    if (mimeType !== "application/json" || !decodedText) return null;
    try {
      const parsed = JSON.parse(decodedText);
      return { valid: true, formatted: JSON.stringify(parsed, null, 2) };
    } catch {
      return { valid: false, formatted: decodedText };
    }
  }, [mimeType, decodedText]);

  if (!src || !mimeType) return null;

  const mediaType = mimeType.split("/")[0];
  const isSvg = mimeType === "image/svg+xml";
  const ext = getExtensionForMime(mimeType);

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const aspectLabel = activeDims
    ? (() => {
        const g = gcd(activeDims.w, activeDims.h) || 1;
        return `${activeDims.w / g}:${activeDims.h / g}`;
      })()
    : null;

  return (
    <div className="w-full space-y-3">
      {/* Sub-tabs */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex p-1 gap-1 rounded-xl bg-foreground/[0.05] dark:bg-black/30 border border-foreground/10 dark:border-white/10">
          <button
            type="button"
            onClick={() => setTab("preview")}
            className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-all ${
              tab === "preview"
                ? "bg-quantum/20 text-quantum border border-quantum/30"
                : "text-foreground/55 hover:text-foreground"
            }`}
          >
            <Eye size={13} />
            Preview
          </button>
          <button
            type="button"
            onClick={() => setTab("hex")}
            disabled={hexRows.length === 0}
            className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-all disabled:opacity-35 ${
              tab === "hex"
                ? "bg-quantum/20 text-quantum border border-quantum/30"
                : "text-foreground/55 hover:text-foreground"
            }`}
          >
            <Binary size={13} />
            Hex / ASCII
          </button>
        </div>

        {tab === "preview" && activeDims && mediaType === "image" && (
          <span className="text-[11px] font-mono text-foreground/60 bg-foreground/[0.05] dark:bg-white/[0.06] border border-foreground/10 dark:border-white/10 px-2.5 py-1 rounded-full">
            {activeDims.w} × {activeDims.h} px{aspectLabel && aspectLabel.length <= 7 ? ` · ${aspectLabel}` : ""}
          </span>
        )}
        {tab === "hex" && headBytes.length > 0 && (
          <span className="text-[11px] font-mono text-foreground/55">
            First {headBytes.length} bytes
          </span>
        )}
      </div>

      {tab === "hex" ? (
        <div className="rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/35 p-3 overflow-x-auto">
          {hexRows.length === 0 ? (
            <p className="text-xs font-mono text-foreground/45 text-center py-4">
              No raw byte preview available for this payload.
            </p>
          ) : (
            <table className="w-full font-mono text-[11px] leading-relaxed border-collapse">
              <thead>
                <tr className="text-foreground/40 border-b border-foreground/10 dark:border-white/10 text-left">
                  <th className="pr-3 pb-1.5 font-normal">OFFSET</th>
                  <th className="pr-3 pb-1.5 font-normal">HEX BYTES (00–0F)</th>
                  <th className="pb-1.5 font-normal">ASCII</th>
                </tr>
              </thead>
              <tbody>
                {hexRows.map((row) => (
                  <tr key={row.offset} className="hover:bg-foreground/[0.04] dark:hover:bg-white/[0.04]">
                    <td className="pr-3 py-0.5 text-quantum/80 select-none whitespace-nowrap">
                      0x{row.offset}
                    </td>
                    <td className="pr-3 py-0.5 text-foreground/80 whitespace-nowrap">
                      {row.hex.slice(0, 8).join(" ")}
                      <span className="inline-block w-2" />
                      {row.hex.slice(8).join(" ")}
                    </td>
                    <td className="py-0.5 text-olive-600 dark:text-olive-400 whitespace-pre">
                      {row.ascii}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center w-full">
          {mediaType === "image" ? (
            <div className="w-full flex flex-col items-center gap-2">
              <div className="p-2 rounded-xl border border-foreground/10 dark:border-white/10 bg-[repeating-conic-gradient(rgba(128,128,128,0.12)_0%_25%,transparent_0%_50%)_50%_/_16px_16px] max-w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={isSvg ? "Safe SVG preview" : "Decoded preview"}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth && img.naturalHeight) {
                      setDimsSrc(src);
                      setImgDims({ w: img.naturalWidth, h: img.naturalHeight });
                    }
                  }}
                  className="max-w-full max-h-72 mx-auto rounded-lg object-contain"
                />
              </div>
              {isSvg && (
                <p className="text-[11px] font-mono text-foreground/45">
                  Rendered safely via isolated &lt;img&gt; data URL (scripts disabled).
                </p>
              )}
            </div>
          ) : mediaType === "audio" ? (
            <audio controls src={src} className="w-full rounded-lg">
              Your browser does not support the audio element.
            </audio>
          ) : mediaType === "video" ? (
            <video controls src={src} className="max-w-full max-h-72 mx-auto rounded-xl">
              Your browser does not support the video tag.
            </video>
          ) : mimeType === "application/pdf" ? (
            <div className="w-full space-y-2">
              <iframe
                src={src}
                title="PDF preview"
                className="w-full h-72 rounded-xl border border-foreground/10 dark:border-white/10 bg-white"
              />
              <p className="text-[11px] font-mono text-foreground/45 text-center">
                If your browser blocks inline PDF data URLs, use Download below.
              </p>
            </div>
          ) : mimeType === "application/json" && jsonInfo ? (
            <div className="w-full text-left p-3.5 border border-foreground/12 dark:border-white/10 rounded-xl bg-foreground/[0.03] dark:bg-black/30 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
                  JSON Payload
                </p>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                    jsonInfo.valid
                      ? "bg-olive/10 text-olive-600 dark:text-olive-400 border-olive/30"
                      : "bg-crimson/10 text-crimson border-crimson/30"
                  }`}
                >
                  {jsonInfo.valid ? "Valid JSON" : "Malformed JSON"}
                </span>
              </div>
              <pre className="text-xs font-mono text-foreground/85 whitespace-pre-wrap break-words max-h-64 overflow-auto">
                {jsonInfo.formatted}
              </pre>
            </div>
          ) : mediaType === "text" || mimeType === "application/xml" ? (
            <div className="text-left p-3.5 border border-foreground/12 dark:border-white/10 rounded-xl bg-foreground/[0.03] dark:bg-black/30 w-full">
              <p className="text-[10px] font-mono text-foreground/45 uppercase tracking-widest mb-2">
                Text Content
              </p>
              <pre className="text-xs font-mono text-foreground/80 whitespace-pre-wrap break-words max-h-64 overflow-auto">
                {decodedText || "(empty)"}
              </pre>
            </div>
          ) : (
            <div className="text-center p-4 border border-foreground/12 dark:border-white/12 rounded-xl bg-foreground/[0.03] dark:bg-black/20 w-full">
              <p className="font-semibold text-foreground/80 text-sm">Binary File Ready</p>
              <p className="text-xs text-foreground/50 mt-1 mb-3">
                Inline preview is unavailable for{" "}
                <span className="font-mono text-foreground/75">{mimeType}</span>. Switch to the{" "}
                <button
                  type="button"
                  onClick={() => setTab("hex")}
                  className="text-quantum underline"
                >
                  Hex / ASCII
                </button>{" "}
                tab to inspect the header bytes.
              </p>
              <a
                href={src}
                download={`decoded.${ext}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 min-h-[40px] rounded-lg border border-quantum/30 bg-quantum/10 text-quantum hover:bg-quantum/20 transition-colors"
              >
                <Download size={13} />
                Download .{ext}
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
