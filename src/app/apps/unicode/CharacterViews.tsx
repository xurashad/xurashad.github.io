"use client";

import { memo, useState } from "react";
import { Copy, Check, Star } from "lucide-react";
import { getCategoryName } from "./lib/categories";
import type { UnicodeChar } from "./lib/unicodeService";

/* ─── Shared copy button (always accessible on touch devices!) ───────────── */
function CopyBtn({
  character,
  onCopied,
  large = false,
}: {
  character: UnicodeChar;
  onCopied?: (c: UnicodeChar) => void;
  large?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(character.character).then(() => {
      setCopied(true);
      onCopied?.(character);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={copied ? "Copied!" : `Copy ${character.name}`}
      title={copied ? "Copied!" : "Copy character"}
      className={`inline-flex items-center justify-center rounded-lg transition-colors ${
        large ? "min-w-[40px] min-h-[40px] p-2" : "min-w-[30px] min-h-[30px] p-1"
      } ${
        copied
          ? "text-olive-600 dark:text-olive-300 bg-olive/18"
          : "text-foreground/50 hover:text-quantum hover:bg-quantum/12 bg-background/60 dark:bg-black/30"
      }`}
    >
      {copied ? <Check size={large ? 15 : 12} /> : <Copy size={large ? 15 : 12} />}
    </button>
  );
}

/* ─── Grid card ──────────────────────────────────────────────────────────── */
export const CharacterCard = memo(function CharacterCard({
  character,
  isFavorite = false,
  onSelect,
  onCopied,
  onToggleFavorite,
}: {
  character: UnicodeChar;
  isFavorite?: boolean;
  onSelect: (c: UnicodeChar) => void;
  onCopied?: (c: UnicodeChar) => void;
  onToggleFavorite?: (c: UnicodeChar) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(character)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(character);
        }
      }}
      className="group relative glass-card p-2 pt-3 flex flex-col items-center justify-center text-center cursor-pointer aspect-square transition-all duration-150 hover:border-quantum/40 hover:shadow-[0_0_14px_rgba(0,195,245,0.12)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-quantum/50"
    >
      {/* Always visible on touch devices; fades cleanly on hover-capable desktops */}
      <div className="absolute top-1 right-1 opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 transition-opacity">
        <CopyBtn character={character} onCopied={onCopied} />
      </div>

      {onToggleFavorite && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(character);
          }}
          aria-label={isFavorite ? "Remove favorite" : "Add favorite"}
          className={`absolute top-1 left-1 min-w-[26px] min-h-[26px] flex items-center justify-center rounded-lg transition-all ${
            isFavorite
              ? "opacity-100 text-amber-500"
              : "opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 text-foreground/40 hover:text-amber-500"
          }`}
        >
          <Star size={11} className={isFavorite ? "fill-current" : ""} />
        </button>
      )}

      <div className="text-3xl sm:text-4xl mb-1 flex-grow flex items-center select-none leading-none">
        {character.character}
      </div>
      <p className="text-[10px] font-mono text-quantum truncate w-full text-center">
        U+{character.codePoint}
      </p>
      <p
        className="text-[9px] text-foreground/45 h-4 leading-tight truncate w-full text-center"
        title={character.name}
      >
        {character.name}
      </p>
    </div>
  );
});

/* ─── List row ───────────────────────────────────────────────────────────── */
export const CharacterListItem = memo(function CharacterListItem({
  character,
  isFavorite = false,
  onSelect,
  onCopied,
  onToggleFavorite,
}: {
  character: UnicodeChar;
  isFavorite?: boolean;
  onSelect: (c: UnicodeChar) => void;
  onCopied?: (c: UnicodeChar) => void;
  onToggleFavorite?: (c: UnicodeChar) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(character)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(character);
        }
      }}
      className="group glass-card flex items-center gap-3.5 p-3 cursor-pointer transition-all duration-150 hover:border-quantum/40 hover:shadow-[0_0_14px_rgba(0,195,245,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-quantum/50"
    >
      <div className="w-14 h-14 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/8 flex items-center justify-center text-3xl select-none shrink-0">
        {character.character}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground/85 font-semibold truncate" title={character.name}>
          {character.name}
        </p>
        <p className="text-xs font-mono text-quantum">U+{character.codePoint}</p>
        <p className="text-xs text-foreground/45">{getCategoryName(character.category)}</p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(character);
            }}
            aria-label={isFavorite ? "Remove favorite" : "Add favorite"}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg transition-colors ${
              isFavorite
                ? "text-amber-500 bg-amber-500/12"
                : "text-foreground/45 hover:text-amber-500 hover:bg-foreground/[0.06] dark:hover:bg-white/10"
            }`}
          >
            <Star size={15} className={isFavorite ? "fill-current" : ""} />
          </button>
        )}
        <CopyBtn character={character} onCopied={onCopied} large />
      </div>
    </div>
  );
});
