"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Atom, Compass, Cpu, Infinity as InfinityIcon, Orbit } from "lucide-react";

export type ScienceSuiteAppId =
  | "hub"
  | "integrability"
  | "quantum-information"
  | "theoretical-physics"
  | "mathematics";

interface ScienceSuiteBarProps {
  current: Exclude<ScienceSuiteAppId, "hub">;
  className?: string;
}

export const SCIENCE_SUITE_APPS: Array<{
  id: ScienceSuiteAppId;
  href: string;
  label: string;
  sub: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: "hub",
    href: "/projects/science",
    label: "Science Hub",
    sub: "All 4 interactive labs",
    icon: Compass,
  },
  {
    id: "integrability",
    href: "/projects/science/integrability",
    label: "Integrability",
    sub: "Twist, Lax & solitons",
    icon: InfinityIcon,
  },
  {
    id: "quantum-information",
    href: "/projects/science/quantum-information",
    label: "Quantum Info",
    sub: "Bloch, circuits & QEC",
    icon: Cpu,
  },
  {
    id: "theoretical-physics",
    href: "/projects/science/theoretical-physics",
    label: "Theoretical Physics",
    sub: "GR, QFT, AdS & action",
    icon: Orbit,
  },
  {
    id: "mathematics",
    href: "/projects/science/mathematics",
    label: "Mathematics",
    sub: "Lie, geometry & zeta",
    icon: Atom,
  },
];

export function ScienceSuiteBar({ current, className = "" }: ScienceSuiteBarProps) {
  return (
    <section
      aria-label="Science Projects Suite Companion Labs"
      className={`rounded-2xl border p-4 sm:p-5 ${className}`}
      style={{
        background: "var(--sci-surface)",
        borderColor: "var(--sci-border)",
        color: "var(--sci-ink)",
      }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span
          className="text-[11px] sci-mono uppercase tracking-[0.18em]"
          style={{ color: "var(--sci-cyan)" }}
        >
          Science Projects Suite · Companion Labs
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {SCIENCE_SUITE_APPS.map((app) => {
          const Icon = app.icon;
          const isActive = app.id === current;
          return (
            <Link
              key={app.id}
              href={app.href}
              aria-current={isActive ? "page" : undefined}
              className="group flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all"
              style={
                isActive
                  ? {
                      background: "linear-gradient(135deg, rgba(14,165,233,0.18), rgba(147,51,234,0.2))",
                      borderColor: "var(--sci-border-strong)",
                      color: "var(--sci-ink)",
                    }
                  : {
                      background: "var(--sci-surface-alt)",
                      borderColor: "var(--sci-border)",
                      color: "var(--sci-ink)",
                    }
              }
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={
                  isActive
                    ? {
                        background: "linear-gradient(135deg, #0ea5e9, #9333ea)",
                        color: "#ffffff",
                      }
                    : {
                        background: "var(--sci-accent-soft)",
                        color: "var(--sci-cyan)",
                      }
                }
              >
                <Icon size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-xs font-semibold truncate">
                  <span className="truncate">{app.label}</span>
                  {!isActive && (
                    <ArrowUpRight
                      size={11}
                      className="shrink-0 opacity-50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  )}
                </span>
                <span
                  className="block text-[10px] truncate"
                  style={{ color: "var(--sci-ink-muted)" }}
                >
                  {isActive ? "Current lab" : app.sub}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
