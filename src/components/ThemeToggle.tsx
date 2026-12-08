"use client";

import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

function LunarCrescentOrb() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="lunarOrbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="55%" stopColor="#a5b4fc" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
      </defs>
      {/* Orbiting micro-star */}
      <circle cx="18.2" cy="6.2" r="1.2" fill="#00e5ff" />
      <path d="M18.2 3.8V8.6M15.8 6.2H20.6" stroke="#c084fc" strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
      {/* Crescent Moon */}
      <path
        d="M19.5 14.2A7.5 7.5 0 0 1 9.8 4.5a7.5 7.5 0 1 0 9.7 9.7Z"
        fill="url(#lunarOrbGrad)"
        fillOpacity="0.22"
        stroke="url(#lunarOrbGrad)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SolarCoronaOrb() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="solarOrbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="60%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      {/* Slowly rotating corona rays */}
      <g stroke="url(#solarOrbGrad)" strokeWidth="1.5" strokeLinecap="round">
        <line x1="12" y1="2.2" x2="12" y2="4.2" />
        <line x1="12" y1="19.8" x2="12" y2="21.8" />
        <line x1="2.2" y1="12" x2="4.2" y2="12" />
        <line x1="19.8" y1="12" x2="21.8" y2="12" />
        <line x1="5.1" y1="5.1" x2="6.5" y2="6.5" />
        <line x1="17.5" y1="17.5" x2="18.9" y2="18.9" />
        <line x1="18.9" y1="5.1" x2="17.5" y2="6.5" />
        <line x1="6.5" y1="17.5" x2="5.1" y2="18.9" />
      </g>
      <circle
        cx="12"
        cy="12"
        r="4.4"
        fill="#fcd34d"
        fillOpacity="0.28"
        stroke="url(#solarOrbGrad)"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [pulseKey, setPulseKey] = useState(0);

  if (!mounted) {
    return (
      <div className="w-10 h-10 rounded-full glass flex items-center justify-center opacity-50" />
    );
  }

  const isDark = resolvedTheme !== "light";

  const handleToggle = () => {
    setPulseKey((k) => k + 1);
    setTheme(isDark ? "light" : "dark");
  };

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.1, rotate: isDark ? 12 : -12 }}
      whileTap={{ scale: 0.9 }}
      onClick={handleToggle}
      title={isDark ? "Switch to Solstice Light Mode" : "Switch to Lunar Astral Dark Mode"}
      aria-pressed={isDark}
      className={`
        relative w-10 h-10 rounded-full flex items-center justify-center
        transition-all duration-300 overflow-hidden cursor-pointer
        ${isDark
          ? "bg-cosmos-800/85 border border-aurora/40 text-lunar-200 shadow-[0_0_18px_rgba(99,102,241,0.28),0_0_28px_rgba(0,229,255,0.12)] hover:border-nebula-400/70"
          : "bg-white/90 border border-aurora/30 text-aurora-600 shadow-[0_2px_14px_rgba(79,70,229,0.14),0_0_18px_rgba(245,158,11,0.12)] hover:border-solar-400/60"
        }
      `}
      aria-label="Toggle theme"
    >
      {pulseKey > 0 && (
        <span
          key={pulseKey}
          className={`celestial-eclipse-burst absolute inset-0 rounded-full border pointer-events-none ${
            isDark ? "border-fluor-cyan/70" : "border-solar-400/75"
          }`}
        />
      )}
      <AnimatePresence mode="wait">
        {isDark ? (
          <motion.div
            key="moon"
            initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
            transition={{ duration: 0.22 }}
          >
            <LunarCrescentOrb />
          </motion.div>
        ) : (
          <motion.div
            key="sun"
            initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
            transition={{ duration: 0.22 }}
          >
            <SolarCoronaOrb />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
