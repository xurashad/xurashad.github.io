"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useId } from "react";

interface Tag {
  label: string;
  color?: "quantum" | "olive" | "crimson" | "default";
}

const TAG_STYLES = {
  quantum: "bg-quantum/12 text-quantum border-quantum/25",
  olive:   "bg-olive/12   text-olive-400 border-olive/25",
  crimson: "bg-crimson/12 text-crimson border-crimson/25",
  default: "bg-foreground/[0.04] dark:bg-white/5 text-foreground/50 dark:text-foreground/45 border-foreground/10 dark:border-white/10",
};

export function TagBadge({ label, color = "default" }: Tag) {
  return (
    <span
      className={`inline-flex items-center text-[10px] font-mono px-2 py-0.5 rounded-full border ${TAG_STYLES[color]}`}
    >
      {label}
    </span>
  );
}

interface WaveDividerProps {
  variant?: "quantum" | "olive" | "crimson" | "celestial" | "solar" | "lunar";
}

export function WaveDivider({ variant = "quantum" }: WaveDividerProps) {
  const prefersReducedMotion = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const gradId = `wave-grad-${uid}`;

  const palette = {
    quantum: {
      a: "rgba(56,189,248,0.36)",
      b: "rgba(147,51,234,0.28)",
      c1: "#00e5ff",
      c2: "#6366f1",
      c3: "#c084fc",
      knot: "#38bdf8",
    },
    celestial: {
      a: "rgba(0,229,255,0.42)",
      b: "rgba(192,132,252,0.34)",
      c1: "#00e5ff",
      c2: "#818cf8",
      c3: "#e879f9",
      knot: "#c084fc",
    },
    solar: {
      a: "rgba(252,211,77,0.42)",
      b: "rgba(56,189,248,0.30)",
      c1: "#fcd34d",
      c2: "#38bdf8",
      c3: "#818cf8",
      knot: "#fcd34d",
    },
    lunar: {
      a: "rgba(199,210,254,0.40)",
      b: "rgba(147,51,234,0.30)",
      c1: "#e0e7ff",
      c2: "#818cf8",
      c3: "#c084fc",
      knot: "#c7d2fe",
    },
    olive: {
      a: "rgba(107,143,39,0.3)",
      b: "rgba(0,195,245,0.15)",
      c1: "#6b8f27",
      c2: "#00c3f5",
      c3: "#a8c261",
      knot: "#6b8f27",
    },
    crimson: {
      a: "rgba(220,20,60,0.3)",
      b: "rgba(107,143,39,0.15)",
      c1: "#dc143c",
      c2: "#9333ea",
      c3: "#6b8f27",
      knot: "#dc143c",
    },
  }[variant];

  return (
    <div className="relative h-10 overflow-hidden my-6">
      <svg viewBox="0 0 1440 40" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.c1} stopOpacity="0" />
            <stop offset="25%" stopColor={palette.c1} stopOpacity="0.7" />
            <stop offset="50%" stopColor={palette.c2} stopOpacity="0.9" />
            <stop offset="75%" stopColor={palette.c3} stopOpacity="0.7" />
            <stop offset="100%" stopColor={palette.c3} stopOpacity="0" />
          </linearGradient>
        </defs>

        <motion.path
          d="M0,20 C240,35 480,5 720,20 C960,35 1200,5 1440,20"
          stroke={`url(#${gradId})`}
          strokeWidth="1.5"
          fill="none"
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  d: [
                    "M0,20 C240,35 480,5 720,20 C960,35 1200,5 1440,20",
                    "M0,20 C240,5 480,35 720,20 C960,5 1200,35 1440,20",
                    "M0,20 C240,35 480,5 720,20 C960,35 1200,5 1440,20",
                  ],
                }
          }
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />

        <motion.path
          d="M0,20 C180,10 360,30 540,20 C720,10 900,30 1080,20 C1260,10 1380,24 1440,20"
          stroke={palette.b}
          strokeWidth="1"
          fill="none"
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  d: [
                    "M0,20 C180,10 360,30 540,20 C720,10 900,30 1080,20 C1260,10 1380,24 1440,20",
                    "M0,20 C180,30 360,10 540,20 C720,30 900,10 1080,20 C1260,30 1380,16 1440,20",
                    "M0,20 C180,10 360,30 540,20 C720,10 900,30 1080,20 C1260,10 1380,24 1440,20",
                  ],
                }
          }
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        />

        {/* Traveling fluorescent flux pulse */}
        {!prefersReducedMotion && (
          <path
            d="M0,20 C240,35 480,5 720,20 C960,35 1200,5 1440,20"
            stroke={palette.a}
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
            className="celestial-flux-dash"
          />
        )}
      </svg>

      {/* Centered miniature celestial knot */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <polygon
            points="8,1 10.2,5.8 15,8 10.2,10.2 8,15 5.8,10.2 1,8 5.8,5.8"
            fill={palette.knot}
            fillOpacity="0.55"
          />
          <circle cx="8" cy="8" r="1.6" fill="#ffffff" fillOpacity="0.85" />
        </svg>
      </div>
    </div>
  );
}

export function QuantumLoader() {
  return (
    <div className="flex items-center justify-center gap-1.5 py-8">
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.div
          key={i}
          className="w-1.5 rounded-full bg-quantum"
          animate={{ height: [4, 16, 4] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12 }}
        />
      ))}
    </div>
  );
}
