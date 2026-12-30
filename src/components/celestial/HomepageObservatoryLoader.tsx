"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { useCelestialQuality } from "@/lib/celestialPerformance";
import { PORTAL_REALMS } from "./observatoryShaders";

const HomepageObservatory3D = dynamic(
  () => import("./HomepageObservatory3D").then((m) => m.HomepageObservatory3D),
  { ssr: false }
);

const emptySubscribe = () => () => {};

function LiteObservatoryFallback({ onSwitchToClassic }: { onSwitchToClassic: () => void }) {
  return (
    <div
      data-allow-scroll="true"
      className="w-full h-full overflow-y-auto flex flex-col items-center justify-center px-4 pt-56 pb-10 text-center"
    >
      <div className="glass-card border border-quantum/25 p-6 max-w-2xl w-full">
        <div className="text-xs font-mono uppercase tracking-widest text-quantum mb-2">
          Celestial Navigation
        </div>
        <p className="text-xs text-foreground/60 mb-5">
          Explore every realm directly below, or switch to Classic View for the full scrolling portfolio.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left">
          {PORTAL_REALMS.map((r) => (
            <Link
              key={r.id}
              href={r.href}
              className="p-3.5 rounded-xl glass border border-foreground/10 dark:border-white/10 hover:border-quantum/45 transition-all flex items-center justify-between gap-2 group"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: r.color }}
                  />
                  <span className="truncate">{r.label}</span>
                </div>
                <div className="text-[10px] font-mono text-foreground/45 truncate mt-0.5">
                  {r.subtitle}
                </div>
              </div>
              <ArrowRight size={13} className="text-quantum group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
            </Link>
          ))}
        </div>
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onSwitchToClassic}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full glass border border-quantum/35 text-xs font-mono text-quantum hover:border-fluor-cyan transition-all cursor-pointer"
          >
            <LayoutGrid size={12} />
            <span>Switch to Classic View</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function HomepageObservatoryLoader({
  onSwitchToClassic,
  introCollapsed = false,
  paused = false,
  onTogglePause,
  onFocusChange,
}: {
  onSwitchToClassic: () => void;
  introCollapsed?: boolean;
  paused?: boolean;
  onTogglePause?: () => void;
  onFocusChange?: (focused: boolean) => void;
}) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { quality } = useCelestialQuality();

  if (!mounted || quality === "lite") {
    return <LiteObservatoryFallback onSwitchToClassic={onSwitchToClassic} />;
  }

  return (
    <HomepageObservatory3D
      quality={quality}
      introCollapsed={introCollapsed}
      paused={paused}
      onTogglePause={onTogglePause}
      onFocusChange={onFocusChange}
    />
  );
}
