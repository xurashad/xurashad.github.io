"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { useCelestialQuality } from "@/lib/celestialPerformance";

export type CelestialCardVariant =
  | "stellar"
  | "solar"
  | "lunar"
  | "nebula"
  | "quantum"
  | "aurora"
  | "olive"
  | "crimson"
  | "none";

export type CelestialCardDepth = "subtle" | "medium" | "dramatic";

export interface CelestialCard3DProps {
  children: ReactNode;
  className?: string;
  wrapperClassName?: string;
  variant?: CelestialCardVariant;
  depth?: CelestialCardDepth;
  fluxBorder?: boolean;
  cornerSigils?: boolean;
  sigilTone?: "celestial" | "heritage";
  hover?: boolean;
  delay?: number;
  animate?: boolean;
}

const VARIANT_CLASSES: Record<CelestialCardVariant, string> = {
  stellar:
    "border-aurora/25 dark:border-aurora/20 hover:border-aurora/55 dark:hover:border-fluor-cyan/45 hover:shadow-[0_12px_30px_rgba(79,70,229,0.14),0_0_24px_rgba(14,165,233,0.12)] dark:hover:shadow-[0_14px_38px_rgba(2,6,23,0.28),0_0_30px_rgba(0,229,255,0.14),0_0_46px_rgba(147,51,234,0.12)]",
  solar:
    "border-amber-500/30 dark:border-solar-300/22 hover:border-amber-500/60 dark:hover:border-solar-300/55 hover:shadow-[0_12px_30px_rgba(217,119,6,0.14),0_0_24px_rgba(56,189,248,0.10)] dark:hover:shadow-[0_14px_38px_rgba(2,6,23,0.26),0_0_28px_rgba(252,211,77,0.16),0_0_44px_rgba(56,189,248,0.12)]",
  lunar:
    "border-indigo-400/30 dark:border-lunar-300/20 hover:border-indigo-500/55 dark:hover:border-lunar-200/50 hover:shadow-[0_12px_30px_rgba(79,70,229,0.14),0_0_24px_rgba(147,51,234,0.12)] dark:hover:shadow-[0_14px_38px_rgba(2,6,23,0.28),0_0_28px_rgba(165,180,252,0.18),0_0_44px_rgba(192,132,252,0.14)]",
  quantum:
    "border-quantum/25 dark:border-quantum/20 hover:border-quantum/55 dark:hover:border-quantum/45 hover:shadow-[0_12px_30px_rgba(0,126,168,0.14),0_0_24px_rgba(99,102,241,0.10)] dark:hover:shadow-[0_14px_36px_rgba(2,6,23,0.26),0_0_28px_rgba(0,195,245,0.16),0_0_40px_rgba(139,92,246,0.10)]",
  nebula:
    "border-nebula/25 dark:border-nebula/22 hover:border-nebula/55 dark:hover:border-nebula-400/50 hover:shadow-[0_12px_30px_rgba(147,51,234,0.14),0_0_24px_rgba(99,102,241,0.10)] dark:hover:shadow-[0_14px_36px_rgba(2,6,23,0.28),0_0_28px_rgba(147,51,234,0.18),0_0_42px_rgba(99,102,241,0.12)]",
  aurora:
    "border-aurora/25 dark:border-aurora/20 hover:border-aurora/55 dark:hover:border-aurora-400/50 hover:shadow-[0_12px_30px_rgba(99,102,241,0.14),0_0_24px_rgba(14,165,233,0.10)] dark:hover:shadow-[0_14px_36px_rgba(2,6,23,0.26),0_0_28px_rgba(99,102,241,0.18),0_0_42px_rgba(56,189,248,0.10)]",
  olive:
    "border-olive/25 dark:border-olive/20 hover:border-olive/50 hover:shadow-[0_12px_32px_rgba(107,143,39,0.14)]",
  crimson:
    "border-crimson/25 dark:border-crimson/20 hover:border-crimson/50 hover:shadow-[0_12px_32px_rgba(220,20,60,0.14)]",
  none: "",
};

const DEPTH_DEG: Record<CelestialCardDepth, { tilt: number; lift: number }> = {
  subtle: { tilt: 4, lift: -3 },
  medium: { tilt: 7, lift: -5 },
  dramatic: { tilt: 10, lift: -7 },
};

export function CelestialCard3D({
  children,
  className = "",
  wrapperClassName = "",
  variant = "stellar",
  depth = "medium",
  fluxBorder = true,
  cornerSigils = false,
  sigilTone = "celestial",
  hover = true,
  delay = 0,
  animate = true,
}: CelestialCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { quality } = useCelestialQuality();
  const stateRef = useRef({
    targetRx: 0,
    targetRy: 0,
    targetTy: 0,
    curRx: 0,
    curRy: 0,
    curTy: 0,
    gx: 50,
    gy: 50,
    rafId: 0,
    active: false,
  });

  useEffect(() => {
    const el = cardRef.current;
    if (!el || !hover) return;

    const fineMq = window.matchMedia("(pointer: fine)");
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canTilt = quality === "high" && fineMq.matches && !reducedMq.matches;
    const canGlare = quality !== "lite" && fineMq.matches && !reducedMq.matches;

    if (!canTilt && !canGlare) {
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
      el.style.removeProperty("--ty");
      el.removeAttribute("data-tilting");
      return;
    }

    const cfg = DEPTH_DEG[depth];
    const st = stateRef.current;

    const step = () => {
      st.curRx += (st.targetRx - st.curRx) * 0.16;
      st.curRy += (st.targetRy - st.curRy) * 0.16;
      st.curTy += (st.targetTy - st.curTy) * 0.18;

      if (canTilt) {
        el.style.setProperty("--rx", `${st.curRx.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${st.curRy.toFixed(2)}deg`);
        el.style.setProperty("--ty", `${st.curTy.toFixed(2)}px`);
      }
      el.style.setProperty("--gx", `${st.gx.toFixed(1)}%`);
      el.style.setProperty("--gy", `${st.gy.toFixed(1)}%`);

      const settled =
        !st.active &&
        Math.abs(st.curRx) < 0.03 &&
        Math.abs(st.curRy) < 0.03 &&
        Math.abs(st.curTy) < 0.05;

      if (settled) {
        st.curRx = 0;
        st.curRy = 0;
        st.curTy = 0;
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
        el.style.setProperty("--ty", "0px");
        el.removeAttribute("data-tilting");
        st.rafId = 0;
        return;
      }

      st.rafId = requestAnimationFrame(step);
    };

    const ensureLoop = () => {
      if (st.rafId === 0) {
        st.rafId = requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

      st.gx = nx * 100;
      st.gy = ny * 100;

      if (canTilt) {
        st.targetRy = (nx - 0.5) * 2 * cfg.tilt;
        st.targetRx = (0.5 - ny) * 2 * cfg.tilt;
        st.targetTy = cfg.lift;
      }

      st.active = true;
      el.dataset.tilting = "true";
      ensureLoop();
    };

    const onPointerLeave = () => {
      st.active = false;
      st.targetRx = 0;
      st.targetRy = 0;
      st.targetTy = 0;
      ensureLoop();
    };

    el.addEventListener("pointermove", onPointerMove, { passive: true });
    el.addEventListener("pointerleave", onPointerLeave, { passive: true });

    return () => {
      if (st.rafId !== 0) {
        cancelAnimationFrame(st.rafId);
        st.rafId = 0;
      }
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [hover, quality, depth]);

  const cardContent = (
    <div
      ref={cardRef}
      data-celestial-card={hover ? "true" : undefined}
      className={`
        celestial-card-3d glass-card border
        ${hover && fluxBorder && quality !== "lite" ? "celestial-flux-border" : ""}
        ${sigilTone === "heritage" ? "celestial-card-heritage" : ""}
        ${hover ? VARIANT_CLASSES[variant] : "border-foreground/10 dark:border-white/8"}
        ${className}
      `}
    >
      {/* Pointer-tracked blue-to-violet specular foil */}
      {hover && quality !== "lite" && <div aria-hidden="true" className="celestial-card-foil" />}

      {/* Faint astrolabe corner ticks */}
      {cornerSigils && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-35 dark:opacity-45 z-[1]"
        >
          <path
            d="M2 10 L2 2 L10 2"
            fill="none"
            stroke={sigilTone === "heritage" ? "rgba(224,180,90,0.7)" : "rgba(56,189,248,0.55)"}
            strokeWidth="0.6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M90 2 L98 2 L98 10"
            fill="none"
            stroke={sigilTone === "heritage" ? "rgba(168,32,42,0.65)" : "rgba(192,132,252,0.55)"}
            strokeWidth="0.6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M2 90 L2 98 L10 98"
            fill="none"
            stroke={sigilTone === "heritage" ? "rgba(74,93,63,0.6)" : "rgba(165,180,252,0.45)"}
            strokeWidth="0.6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M90 98 L98 98 L98 90"
            fill="none"
            stroke={sigilTone === "heritage" ? "rgba(196,146,56,0.65)" : "rgba(252,211,77,0.45)"}
            strokeWidth="0.6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}

      {children}
    </div>
  );

  if (!animate) {
    return cardContent;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "-36px" }}
      transition={{ delay, duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      className={wrapperClassName}
    >
      {cardContent}
    </motion.div>
  );
}
