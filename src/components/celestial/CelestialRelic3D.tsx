"use client";

import { useId } from "react";

export type CelestialRelicVariant =
  | "astrolabe"
  | "crystal"
  | "crescent"
  | "solar-compass"
  | "torus";

interface CelestialRelic3DProps {
  variant?: CelestialRelicVariant;
  size?: number;
  className?: string;
}

export function CelestialRelic3D({
  variant = "astrolabe",
  size = 84,
  className = "",
}: CelestialRelic3DProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `relic-grad-${uid}`;

  return (
    <div
      aria-hidden="true"
      style={{ width: size, height: size, perspective: 600 }}
      className={`celestial-relic-float relative flex items-center justify-center pointer-events-none select-none ${className}`}
    >
      {/* Soft zero-blur radial aura */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background:
            variant === "solar-compass"
              ? "radial-gradient(circle, rgba(252,211,77,0.22) 0%, rgba(56,189,248,0.12) 48%, transparent 72%)"
              : variant === "crescent"
              ? "radial-gradient(circle, rgba(165,180,252,0.24) 0%, rgba(192,132,252,0.12) 50%, transparent 72%)"
              : "radial-gradient(circle, rgba(0,229,255,0.20) 0%, rgba(147,51,234,0.14) 50%, transparent 72%)",
        }}
      />

      {/* Tilted 3D CSS orbital ring */}
      <div
        className="absolute inset-1 rounded-full border border-fluor-cyan/30 dark:border-fluor-cyan/35"
        style={{ animation: "celestialOrbitRing 18s linear infinite" }}
      />

      <svg viewBox="0 0 100 100" className="relative z-10 w-[82%] h-[82%] overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00e5ff" />
            <stop offset="50%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#c084fc" />
          </linearGradient>
        </defs>

        {variant === "astrolabe" && (
          <g fill="none" stroke={`url(#${gradId})`}>
            <circle cx="50" cy="50" r="38" strokeWidth="1.3" strokeDasharray="4 4" opacity="0.8" />
            <ellipse cx="50" cy="50" rx="38" ry="15" strokeWidth="1.1" transform="rotate(-24 50 50)" opacity="0.7" />
            <ellipse cx="50" cy="50" rx="38" ry="15" strokeWidth="1.1" transform="rotate(36 50 50)" opacity="0.7" />
            <polygon points="50,24 72,62 28,62" strokeWidth="1.2" opacity="0.8" />
            <polygon points="50,76 72,38 28,38" strokeWidth="1.0" opacity="0.55" />
            <circle cx="50" cy="50" r="5" fill="#fcd34d" stroke="none" opacity="0.9" />
          </g>
        )}

        {variant === "crystal" && (
          <g fill="none" stroke={`url(#${gradId})`}>
            <polygon points="50,12 80,38 68,84 32,84 20,38" strokeWidth="1.4" fill="rgba(0,229,255,0.08)" />
            <polyline points="20,38 50,52 80,38" strokeWidth="1.1" />
            <line x1="50" y1="12" x2="50" y2="84" strokeWidth="1" opacity="0.7" />
            <line x1="50" y1="52" x2="32" y2="84" strokeWidth="0.9" opacity="0.6" />
            <line x1="50" y1="52" x2="68" y2="84" strokeWidth="0.9" opacity="0.6" />
            <circle cx="50" cy="52" r="3.5" fill="#00e5ff" stroke="none" />
          </g>
        )}

        {variant === "crescent" && (
          <g fill="none" stroke={`url(#${gradId})`}>
            <circle cx="50" cy="50" r="36" strokeWidth="1" strokeDasharray="2 5" opacity="0.55" />
            <path
              d="M64 26 A26 26 0 1 0 74 64 A20 20 0 1 1 64 26 Z"
              fill="rgba(165,180,252,0.18)"
              strokeWidth="1.5"
            />
            <polygon points="68,36 70,41 75,43 70,45 68,50 66,45 61,43 66,41" fill="#e0e7ff" stroke="none" />
          </g>
        )}

        {variant === "solar-compass" && (
          <g fill="none" stroke={`url(#${gradId})`}>
            <circle cx="50" cy="50" r="34" strokeWidth="1.2" opacity="0.7" />
            <polygon points="50,10 55,44 90,50 55,56 50,90 45,56 10,50 45,44" fill="rgba(252,211,77,0.14)" strokeWidth="1.2" />
            <circle cx="50" cy="50" r="8" fill="#fcd34d" fillOpacity="0.35" stroke="#fcd34d" strokeWidth="1.2" />
          </g>
        )}

        {variant === "torus" && (
          <g fill="none" stroke={`url(#${gradId})`}>
            <ellipse cx="50" cy="50" rx="38" ry="20" strokeWidth="1.4" />
            <ellipse cx="50" cy="50" rx="28" ry="13" strokeWidth="1" opacity="0.7" />
            <ellipse cx="50" cy="50" rx="18" ry="34" strokeWidth="1.1" opacity="0.65" />
            <ellipse cx="50" cy="50" rx="34" ry="18" strokeWidth="1.1" transform="rotate(60 50 50)" opacity="0.55" />
            <circle cx="50" cy="50" r="4" fill="#c084fc" stroke="none" />
          </g>
        )}
      </svg>
    </div>
  );
}
