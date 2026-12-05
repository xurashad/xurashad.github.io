"use client";

import type { ReactNode } from "react";
import { CelestialCard3D } from "./celestial/CelestialCard3D";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  accent?: "quantum" | "nebula" | "aurora" | "olive" | "crimson" | "none";
  hover?: boolean;
  delay?: number;
  animate?: boolean;
}

export function GlassCard({
  children,
  className = "",
  accent = "quantum",
  hover = true,
  delay = 0,
  animate = true,
}: GlassCardProps) {
  return (
    <CelestialCard3D
      variant={accent}
      depth="subtle"
      fluxBorder={hover && accent !== "none"}
      hover={hover}
      delay={delay}
      animate={animate}
      className={className}
    >
      {children}
    </CelestialCard3D>
  );
}
