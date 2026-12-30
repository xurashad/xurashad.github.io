"use client";

import { useEffect, useCallback, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { VolumeX } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { isAmbientMusicAllowedPath } from "@/lib/focusMode";

const TRACKS = [
  { src: "/art/ai_music/0000000001.mp3", title: "Levantine Mirage" },
  { src: "/art/ai_music/0000000002.mp3", title: "Ancient Sands & Emerald Isles" },
  { src: "/art/ai_music/0000000003.mp3", title: "Levantine Mystic Fantasy" },
  { src: "/art/ai_music/0000000004.mp3", title: "Ancient Sands & Harps" },
];

const DISABLED_STORAGE_KEY = "quantum-music-disabled";
const PREF_EVENT_NAME = "quantum-music-change";
const emptySubscribe = () => () => {};

/* ─── External Store: Music Preference (Defaults ON unless user toggles OFF) ─ */
function subscribePreference(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener(PREF_EVENT_NAME, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PREF_EVENT_NAME, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getPreferenceSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(DISABLED_STORAGE_KEY) !== "true";
  } catch {
    return true;
  }
}

function getPreferenceServerSnapshot(): boolean {
  return true;
}

function writeStoredEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISABLED_STORAGE_KEY, enabled ? "false" : "true");
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(PREF_EVENT_NAME));
}

/* ─── Module-level Audio Singleton & Playback Store ───────────────────────── */
let _audio: HTMLAudioElement | null = null;
let _trackIndex = -1;
let _isAudioPlaying = false;
let _playInFlight = false;
let _currentTrackTitle = "";
const _playbackListeners = new Set<() => void>();

function notifyPlayback(): void {
  _playbackListeners.forEach((cb) => cb());
}

function subscribePlayback(callback: () => void): () => void {
  _playbackListeners.add(callback);
  return () => {
    _playbackListeners.delete(callback);
  };
}

function getPlayingSnapshot(): boolean {
  return _isAudioPlaying;
}

function getTrackTitleSnapshot(): string {
  return _currentTrackTitle;
}

function getServerFalse(): boolean {
  return false;
}

function getServerEmpty(): string {
  return "";
}

export function pauseAmbientMusic(): void {
  _playInFlight = false;
  if (_audio && !_audio.paused) {
    _audio.pause();
  }
}

function getAudio(): HTMLAudioElement {
  if (!_audio) {
    _audio = new Audio();
    _audio.volume = 0.3;
    _audio.preload = "none";

    _trackIndex = Math.floor(Math.random() * TRACKS.length);
    _audio.src = encodeURI(TRACKS[_trackIndex].src);
    _currentTrackTitle = TRACKS[_trackIndex].title;

    _audio.addEventListener("playing", () => {
      _playInFlight = false;
      _isAudioPlaying = true;
      if (_trackIndex >= 0 && TRACKS[_trackIndex]) {
        _currentTrackTitle = TRACKS[_trackIndex].title;
      }
      notifyPlayback();
    });

    _audio.addEventListener("pause", () => {
      _playInFlight = false;
      _isAudioPlaying = false;
      notifyPlayback();
    });

    _audio.addEventListener("error", () => {
      _playInFlight = false;
      _isAudioPlaying = false;
      notifyPlayback();
    });

    _audio.addEventListener("ended", () => {
      _playInFlight = false;
      _isAudioPlaying = false;
      _trackIndex = (_trackIndex + 1) % TRACKS.length;
      if (_audio) {
        _audio.src = encodeURI(TRACKS[_trackIndex].src);
        _currentTrackTitle = TRACKS[_trackIndex].title;
        notifyPlayback();
        if (getPreferenceSnapshot() && isAmbientMusicAllowedPath(window.location.pathname)) {
          _audio.play().catch(() => {});
        }
      }
    });
  }
  return _audio;
}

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
  const pathname = usePathname();
  const musicAllowed = isAmbientMusicAllowedPath(pathname);

  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const enabled = useSyncExternalStore(
    subscribePreference,
    getPreferenceSnapshot,
    getPreferenceServerSnapshot
  );
  const isActuallyPlaying = useSyncExternalStore(
    subscribePlayback,
    getPlayingSnapshot,
    getServerFalse
  );
  const trackTitle = useSyncExternalStore(
    subscribePlayback,
    getTrackTitleSnapshot,
    getServerEmpty
  );

  /* Race-free autoplay attempt + mobile/desktop first-gesture unlock */
  useEffect(() => {
    if (!musicAllowed || !enabled) {
      pauseAmbientMusic();
      return;
    }

    const audio = getAudio();
    if (_isAudioPlaying && !audio.paused) return;

    let disposed = false;

    const cleanup = () => {
      document.removeEventListener("pointerdown", onFirstGesture, true);
      document.removeEventListener("touchstart", onFirstGesture, true);
      document.removeEventListener("touchend", onFirstGesture, true);
      document.removeEventListener("mousedown", onFirstGesture, true);
      document.removeEventListener("click", onFirstGesture, true);
      document.removeEventListener("keydown", onFirstGesture, true);
      window.removeEventListener("pageshow", onResumeAttempt);
      document.removeEventListener("visibilitychange", onResumeAttempt);
    };

    const tryPlayAudio = (fromGesture: boolean) => {
      if (disposed || !getPreferenceSnapshot() || !isAmbientMusicAllowedPath(window.location.pathname)) {
        cleanup();
        return;
      }
      if (_isAudioPlaying && !audio.paused) {
        cleanup();
        return;
      }
      if (!fromGesture && _playInFlight) {
        return;
      }

      _playInFlight = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            _playInFlight = false;
            _isAudioPlaying = true;
            notifyPlayback();
            cleanup();
          })
          .catch(() => {
            _playInFlight = false;
            _isAudioPlaying = false;
            notifyPlayback();
          });
      }
    };

    function onFirstGesture(e: Event) {
      const target = e.target;
      if (target instanceof Element && target.closest('[data-music-toggle="true"]')) {
        // Ignore clicks on the music toggle itself so muting doesn't race with unlock
        return;
      }
      tryPlayAudio(true);
    }

    function onResumeAttempt() {
      if (!document.hidden && !_isAudioPlaying) {
        tryPlayAudio(false);
      }
    }

    // Arm unlock listeners BEFORE calling initial play() so StrictMode or blocked autoplay never misses a gesture
    document.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("touchstart", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("touchend", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("mousedown", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("click", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("keydown", onFirstGesture, { capture: true, passive: true });
    window.addEventListener("pageshow", onResumeAttempt);
    document.addEventListener("visibilitychange", onResumeAttempt);

    tryPlayAudio(false);

    return () => {
      disposed = true;
      cleanup();
    };
  }, [musicAllowed, enabled]);

  /* Manual toggle via button */
  const toggleMusic = useCallback(() => {
    const audio = getAudio();

    if (enabled) {
      _playInFlight = false;
      audio.pause();
      writeStoredEnabled(false);
    } else {
      writeStoredEnabled(true);
      if (isAmbientMusicAllowedPath(window.location.pathname)) {
        _playInFlight = true;
        audio
          .play()
          .then(() => {
            _playInFlight = false;
            _isAudioPlaying = true;
            notifyPlayback();
          })
          .catch(() => {
            _playInFlight = false;
            _isAudioPlaying = false;
            notifyPlayback();
          });
      }
    }
  }, [enabled]);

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
      onClick={toggleMusic}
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
