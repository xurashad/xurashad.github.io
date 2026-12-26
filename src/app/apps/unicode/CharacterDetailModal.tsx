"use client";

import { useEffect, useCallback, useState, useMemo } from "react";
import { X, Copy, Check, ExternalLink, Star, Binary } from "lucide-react";
import { getCategoryName } from "./lib/categories";
import type { UnicodeChar } from "./lib/unicodeService";
import {
  getUtf8Bytes,
  getUtf16Units,
  getUtf32Info,
  getUnicodePlaneName,
} from "./lib/unicodeEncoding";

interface Props {
  character: UnicodeChar;
  blockName?: string;
  isFavorite?: boolean;
  onToggleFavorite?: (char: UnicodeChar) => void;
  onCopied?: (char: UnicodeChar) => void;
  onClose: () => void;
}

interface DetailRowProps {
  label: string;
  value: string | undefined;
}

function DetailRow({ label, value }: DetailRowProps) {
  if (!value?.trim()) return null;
  return (
    <div className="py-2.5 border-b border-foreground/10 dark:border-white/8">
      <p className="text-[11px] font-mono text-foreground/45 uppercase tracking-widest mb-1">
        {label}
      </p>
      <p className="text-sm text-foreground/85 font-medium">{value}</p>
    </div>
  );
}

/* Reusable copy pill with clear "Copied!" confirmation */
function CopyChip({
  value,
  display,
  title,
  onAfterCopy,
}: {
  value: string;
  display?: string;
  title?: string;
  onAfterCopy?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      onAfterCopy?.();
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title ?? `Copy ${value}`}
      className={`inline-flex items-center gap-1.5 text-xs font-mono px-2.5 min-h-[36px] rounded-lg border transition-all ${
        copied
          ? "bg-olive/18 text-olive-700 dark:text-olive-300 border-olive/40 font-semibold"
          : "bg-quantum/10 text-quantum border-quantum/20 hover:bg-quantum/20"
      }`}
    >
      {copied ? <Check size={12} /> : <Copy size={12} className="opacity-70" />}
      <span>{copied ? "Copied!" : display ?? value}</span>
    </button>
  );
}

export function CharacterDetailModal({
  character,
  blockName,
  isFavorite = false,
  onToggleFavorite,
  onCopied,
  onClose,
}: Props) {
  const [copiedChar, setCopiedChar] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose]
  );

  const hexValue = parseInt(character.codePoint, 16);

  const encoding = useMemo(() => {
    if (Number.isNaN(hexValue)) return null;
    return {
      utf8: getUtf8Bytes(hexValue),
      utf16: getUtf16Units(hexValue),
      utf32: getUtf32Info(hexValue),
    };
  }, [hexValue]);

  const handleCopyChar = () => {
    navigator.clipboard.writeText(character.character).then(() => {
      setCopiedChar(true);
      onCopied?.(character);
      setTimeout(() => setCopiedChar(false), 2000);
    });
  };

  const handleCopyCodePoint = () => {
    navigator.clipboard.writeText(`U+${character.codePoint}`).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const wikiUrl = `https://www.compart.com/en/unicode/U+${character.codePoint}`;

  const utf8HexStr = encoding?.utf8.map((b) => `0x${b.hex}`).join(" ") ?? "";
  const utf16HexStr = encoding?.utf16.map((u) => `0x${u.hex}`).join(" ") ?? "";
  const utf32HexStr = encoding ? `0x${encoding.utf32.hex}` : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${character.name}`}
    >
      <div className="glass-card w-full max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl border border-foreground/15 dark:border-white/12 animate-[fadeIn_0.18s_ease-out]">
        {/* Header */}
        <div className="sticky top-0 glass flex items-center justify-between gap-2 p-4 sm:p-5 border-b border-foreground/10 dark:border-white/8 z-10">
          <h2 className="font-semibold text-foreground/90 truncate text-sm sm:text-base">
            {character.name}
          </h2>
          <div className="flex items-center gap-1 shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(character)}
                aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg transition-colors ${
                  isFavorite
                    ? "text-amber-500 bg-amber-500/15"
                    : "text-foreground/45 hover:text-amber-500 hover:bg-foreground/[0.06] dark:hover:bg-white/10"
                }`}
              >
                <Star size={17} className={isFavorite ? "fill-current" : ""} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-foreground/50 hover:text-foreground hover:bg-foreground/[0.06] dark:hover:bg-white/10 transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          {/* Character display */}
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="w-28 h-28 rounded-2xl bg-foreground/[0.05] dark:bg-black/35 border border-foreground/12 dark:border-white/12 flex items-center justify-center text-7xl select-none shrink-0">
              {character.character}
            </div>
            <div className="flex-1 space-y-3 text-center sm:text-left min-w-0">
              <div className="flex items-center justify-center sm:justify-start gap-3 flex-wrap">
                <span className="text-2xl font-mono text-quantum font-bold">
                  U+{character.codePoint}
                </span>
                <span className="text-xs font-mono text-foreground/50">
                  Dec: {hexValue.toLocaleString()}
                </span>
                {encoding && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/8 text-foreground/65">
                    Plane {encoding.utf32.plane}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyChar}
                  className={`flex items-center gap-1.5 text-xs font-medium px-3.5 min-h-[40px] rounded-lg border transition-all ${
                    copiedChar
                      ? "bg-olive/18 text-olive-700 dark:text-olive-300 border-olive/40 font-semibold"
                      : "bg-quantum/12 text-quantum border-quantum/30 hover:bg-quantum/22"
                  }`}
                >
                  {copiedChar ? <Check size={14} /> : <Copy size={14} />}
                  {copiedChar ? "Copied!" : "Copy character"}
                </button>
                <button
                  type="button"
                  onClick={handleCopyCodePoint}
                  className={`flex items-center gap-1.5 text-xs font-medium px-3.5 min-h-[40px] rounded-lg border transition-all ${
                    copiedCode
                      ? "bg-olive/18 text-olive-700 dark:text-olive-300 border-olive/40 font-semibold"
                      : "border-foreground/12 dark:border-white/10 bg-foreground/[0.05] dark:bg-white/5 text-foreground/70 hover:bg-foreground/10 dark:hover:bg-white/10"
                  }`}
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  {copiedCode ? "Copied!" : "Copy U+code"}
                </button>
                <a
                  href={wikiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs font-medium px-3.5 min-h-[40px] rounded-lg border border-foreground/12 dark:border-white/10 bg-foreground/[0.05] dark:bg-white/5 text-foreground/70 hover:bg-foreground/10 dark:hover:bg-white/10 transition-all"
                >
                  <ExternalLink size={14} />
                  compart.com
                </a>
              </div>
            </div>
          </div>

          {/* UTF-8 / UTF-16 / UTF-32 Bit & Byte Visualizer */}
          {encoding && (
            <div className="p-4 rounded-xl bg-foreground/[0.03] dark:bg-black/25 border border-foreground/10 dark:border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs font-mono font-semibold text-foreground/80 uppercase tracking-widest flex items-center gap-1.5">
                  <Binary size={14} className="text-quantum" />
                  UTF-8 / UTF-16 / UTF-32 Bit &amp; Byte Visualizer
                </h3>
                <span className="text-[10px] font-mono text-foreground/50">
                  {getUnicodePlaneName(encoding.utf32.plane)}
                </span>
              </div>

              {/* UTF-8 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-foreground/75">
                    UTF-8 ({encoding.utf8.length} byte{encoding.utf8.length !== 1 ? "s" : ""})
                  </span>
                  <CopyChip value={utf8HexStr} display={utf8HexStr} title="Copy UTF-8 hex bytes" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {encoding.utf8.map((b, idx) => {
                    const roleClass =
                      b.role === "ascii"
                        ? "border-emerald-500/40 bg-emerald-500/10"
                        : b.role === "lead"
                        ? "border-quantum/45 bg-quantum/12"
                        : "border-amber-500/40 bg-amber-500/10";
                    const badgeClass =
                      b.role === "ascii"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : b.role === "lead"
                        ? "text-quantum"
                        : "text-amber-700 dark:text-amber-300";
                    return (
                      <div
                        key={idx}
                        className={`px-3 py-2 rounded-xl border ${roleClass} font-mono space-y-1 min-w-[102px]`}
                      >
                        <div className="flex items-center justify-between text-[10px] uppercase">
                          <span className={`font-bold ${badgeClass}`}>{b.role}</span>
                          <span className="text-foreground/60">0x{b.hex}</span>
                        </div>
                        <div className="text-xs tracking-wider">
                          <span className={`font-bold underline decoration-2 ${badgeClass}`}>
                            {b.binary.slice(0, b.prefixBits)}
                          </span>
                          <span className="text-foreground/80">
                            {b.binary.slice(b.prefixBits)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* UTF-16 */}
              <div className="space-y-2 pt-2 border-t border-foreground/8 dark:border-white/6">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-foreground/75">
                    UTF-16 ({encoding.utf16.length} unit{encoding.utf16.length !== 1 ? "s" : ""}
                    {encoding.utf16.length === 2 ? " · Surrogate Pair" : " · BMP"})
                  </span>
                  <CopyChip value={utf16HexStr} display={utf16HexStr} title="Copy UTF-16 code units" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {encoding.utf16.map((u, idx) => (
                    <div
                      key={idx}
                      className={`px-3 py-2 rounded-xl border font-mono space-y-1 ${
                        u.role === "high-surrogate"
                          ? "border-purple-500/40 bg-purple-500/12"
                          : u.role === "low-surrogate"
                          ? "border-sky-500/40 bg-sky-500/12"
                          : "border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] uppercase">
                        <span className="font-bold text-foreground/70">
                          {u.role === "bmp" ? "BMP Unit" : u.role.replace("-", " ")}
                        </span>
                        <span className="text-quantum font-semibold">0x{u.hex}</span>
                      </div>
                      <div className="text-[11px] text-foreground/75 tracking-wide">
                        {u.binary.replace(/(.{4})/g, "$1 ").trim()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* UTF-32 */}
              <div className="space-y-2 pt-2 border-t border-foreground/8 dark:border-white/6">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-foreground/75">UTF-32 (4 bytes)</span>
                  <CopyChip value={utf32HexStr} display={utf32HexStr} title="Copy UTF-32 hex" />
                </div>
                <div className="px-3 py-2 rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/[0.04] font-mono text-[11px] text-foreground/75 overflow-x-auto">
                  {encoding.utf32.binary.replace(/(.{8})/g, "$1 ").trim()}
                </div>
              </div>
            </div>
          )}

          {/* Details grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
            <DetailRow label="Script / Block" value={blockName} />
            <DetailRow
              label="General Category"
              value={`${getCategoryName(character.category)} (${character.category})`}
            />
            <DetailRow label="Bidi Class" value={character.bidiClass} />
            <DetailRow label="Canonical Combining Class" value={character.combiningClass} />
            <DetailRow label="Bidi Mirrored" value={character.bidiMirrored} />
            <DetailRow label="Decomposition" value={character.decomposition} />
            <DetailRow label="Numeric Value" value={character.numericValue} />
            <DetailRow
              label="Simple Uppercase"
              value={character.uppercase ? `U+${character.uppercase}` : undefined}
            />
            <DetailRow
              label="Simple Lowercase"
              value={character.lowercase ? `U+${character.lowercase}` : undefined}
            />
            <DetailRow
              label="Simple Titlecase"
              value={character.titlecase ? `U+${character.titlecase}` : undefined}
            />
          </div>

          {/* HTML / JS / CSS Encodings — every chip has "Copied!" confirmation */}
          <div className="p-3.5 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/8 space-y-2">
            <p className="text-[11px] font-mono text-foreground/50 uppercase tracking-widest">
              HTML &amp; Code Encodings (click to copy)
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                `&#x${character.codePoint};`,
                `&#${hexValue};`,
                character.codePoint.length <= 4
                  ? `\\u${character.codePoint.padStart(4, "0")}`
                  : `\\u{${character.codePoint}}`,
                `\\${character.codePoint.toLowerCase()}`,
              ].map((enc) => (
                <CopyChip key={enc} value={enc} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
