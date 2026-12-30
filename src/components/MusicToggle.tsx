"use client";

import { useSyncExternalStore } from "react";
import { VolumeX } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  getPlayingSnapshot,
  getPreferenceServerSnapshot,
  getPreferenceSnapshot,
  getTrackTitleSnapshot,
  pauseAmbientMusic,
  subscribePlayback,
  subscribePreference,
  toggleAmbientMusic,
} from "@/lib/ambientAudio";

export { pauseAmbientMusic };

const emptySubscribe = () => () => {};
const getServerFalse = () => false;
const getServerEmpty = () => "";

export interface MusicToggleProps {
  variant?: "cosmic" | "science" | "heritage";
  theme?: "dark" | "light";
  lang?: "en" | "ar";
  className?: string;
}

export function MusicToggle({
  variant = "cosmic",
  theme = "dark",
  lang = "en",
  className = "",
}: MusicToggleProps = {}) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const enabled = useSyncExternalStore(
    subscribePreference,
    getPreferenceSnapshot,
    getPreferenceServerSnapshot,
  );
  const isActuallyPlaying = useSyncExternalStore(
    subscribePlayback,
    getPlayingSnapshot,
    getServerFalse,
  );
  const trackTitle = useSyncExternalStore(
    subscribePlayback,
    getTrackTitleSnapshot,
    getServerEmpty,
  );

  const isCosmic = variant === "cosmic";
  const isScience = variant === "science";
  const isHeritage = variant === "heritage";
  const isLightHeritage = theme === "light";
  const isAr = lang === "ar";

  const sizeClass = isCosmic ? "w-10 h-10" : className || "h-9 w-9";

  const buttonStyle = isScience
    ? enabled
      ? {
          background: "var(--sci-accent-soft)",
          borderColor: "var(--sci-border-strong)",
          color: "var(--sci-cyan)",
        }
      : {
          background: "var(--sci-surface-alt)",
          borderColor: "var(--sci-border)",
          color: "var(--sci-ink-muted)",
        }
    : isHeritage
      ? isLightHeritage
        ? enabled
          ? {
              background: "rgba(168,32,42,0.12)",
              borderColor: "rgba(168,32,42,0.45)",
              color: "#A8202A",
            }
          : {
              background: "#FFFDF9",
              borderColor: "#E6DDD0",
              color: "#4A423A",
            }
        : enabled
          ? {
              background: "rgba(232,190,104,0.16)",
              borderColor: "rgba(232,190,104,0.52)",
              color: "#E8BE68",
            }
          : {
              background: "#1E1715",
              borderColor: "rgba(232,190,104,0.2)",
              color: "#B8A691",
            }
      : undefined;

  const pulseStyle = isScience
    ? { borderColor: "var(--sci-cyan)", opacity: 0.35 }
    : isHeritage
      ? {
          borderColor: isLightHeritage ? "rgba(168,32,42,0.35)" : "rgba(232,190,104,0.4)",
        }
      : undefined;

  if (!mounted) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-full ${isCosmic ? "glass" : "border"} flex items-center justify-center opacity-50`}
        style={buttonStyle}
      />
    );
  }

  const tooltip = isAr
    ? !enabled
      ? "تشغيل الموسيقى الهادئة"
      : isActuallyPlaying
        ? `قيد التشغيل: ${trackTitle || "موسيقى هادئة"} — انقر للكتم`
        : "الموسيقى الهادئة: مفعّلة (تبدأ عند النقر) — انقر للكتم"
    : !enabled
      ? "Play ambient music"
      : isActuallyPlaying
        ? `Playing: ${trackTitle || "Ambient Music"} — Click to mute`
        : "Ambient music: On (starts on tap/click) — Click to mute";

  const ariaLabel = isAr
    ? enabled
      ? "كتم الموسيقى"
      : "تشغيل الموسيقى"
    : enabled
      ? "Mute music"
      : "Play music";

  const buttonClasses = isCosmic
    ? `relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 overflow-hidden cursor-pointer ${
        enabled
          ? "bg-quantum/15 border border-quantum/40 text-quantum hover:border-quantum/70"
          : "bg-foreground/5 border border-foreground/15 text-foreground/60 hover:border-foreground/30 hover:text-foreground dark:bg-cosmos-800 dark:border-quantum/20 dark:text-foreground/45 dark:hover:border-quantum/40 dark:hover:text-foreground/75"
      }`
    : `relative ${sizeClass} shrink-0 rounded-full border flex items-center justify-center transition-all duration-300 overflow-hidden cursor-pointer`;

  return (
    <motion.button
      type="button"
      data-music-toggle="true"
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      onClick={toggleAmbientMusic}
      title={tooltip}
      aria-pressed={enabled}
      style={buttonStyle}
      className={buttonClasses}
      aria-label={ariaLabel}
    >
      {enabled && (
        <motion.span
          className={`absolute inset-0 rounded-full border ${isCosmic ? "border-quantum/30" : ""}`}
          style={pulseStyle}
          initial={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 1.5, opacity: 0 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
        />
      )}

      <AnimatePresence mode="wait">
        {enabled ? (
          <motion.div
            key="playing"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-[2px]"
          >
            <div className="flex items-end gap-[2px] h-4">
              {[0, 1, 2, 3].map((i) => (
                <motion.span
                  key={i}
                  className="w-[2.5px] h-3.5 origin-bottom rounded-full bg-current"
                  animate={
                    isActuallyPlaying
                      ? { scaleY: [0.3, 1, 0.42, 0.85, 0.3] }
                      : { scaleY: 0.35 }
                  }
                  transition={
                    isActuallyPlaying
                      ? {
                          duration: 0.8 + i * 0.15,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: i * 0.1,
                        }
                      : { duration: 0.2 }
                  }
                />
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="muted"
            initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
            transition={{ duration: 0.2 }}
          >
            <VolumeX size={16} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
