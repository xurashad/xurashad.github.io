"use client";

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import { Orbit } from "lucide-react";
import { useCelestialQuality } from "@/lib/celestialPerformance";

const CelestialOrrery3D = dynamic(
  () => import("./CelestialOrrery3D").then((m) => m.CelestialOrrery3D),
  { ssr: false }
);

const emptySubscribe = () => () => {};

function AstrolabeFallbackSVG() {
  return (
    <div className="w-full h-full flex items-center justify-center relative select-none">
      <div
        className="absolute w-52 h-52 rounded-full pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(0,229,255,0.22) 0%, rgba(147,51,234,0.16) 52%, transparent 74%)",
        }}
      />
      <svg viewBox="0 0 240 240" className="w-[82%] h-[82%] overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="fallbackOrreryGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00e5ff" />
            <stop offset="50%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#c084fc" />
          </linearGradient>
        </defs>
        <circle cx="120" cy="120" r="94" fill="none" stroke="url(#fallbackOrreryGrad)" strokeWidth="1.2" strokeDasharray="5 5" opacity="0.55" />
        <ellipse cx="120" cy="120" rx="92" ry="38" fill="none" stroke="url(#fallbackOrreryGrad)" strokeWidth="1.2" transform="rotate(-24 120 120)" opacity="0.65" />
        <ellipse cx="120" cy="120" rx="78" ry="34" fill="none" stroke="url(#fallbackOrreryGrad)" strokeWidth="1.1" transform="rotate(36 120 120)" opacity="0.6" />
        <polygon points="120,46 184,156 56,156" fill="none" stroke="#00e5ff" strokeWidth="0.9" opacity="0.35" />
        <polygon points="120,194 184,84 56,84" fill="none" stroke="#c084fc" strokeWidth="0.9" opacity="0.35" />
        <circle cx="120" cy="120" r="22" fill="url(#fallbackOrreryGrad)" fillOpacity="0.25" stroke="url(#fallbackOrreryGrad)" strokeWidth="1.6" />
        <line x1="120" y1="68" x2="120" y2="172" stroke="#00e5ff" strokeWidth="1.4" opacity="0.7" />
      </svg>
    </div>
  );
}

export function CelestialOrreryLoader({
  compact,
  onOpenObservatory,
}: {
  compact?: boolean;
  onOpenObservatory?: () => void;
}) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { quality } = useCelestialQuality();
  const [webglFailed, setWebglFailed] = useState(false);

  const canRender3D = mounted && quality !== "lite" && !webglFailed;
  const sizeClass =
    compact === true
      ? "w-[310px] h-[310px] sm:w-[350px] sm:h-[350px]"
      : compact === false
        ? "w-[430px] h-[430px] 2xl:w-[500px] 2xl:h-[500px]"
        : "w-[310px] h-[310px] sm:w-[350px] sm:h-[350px] xl:w-[430px] xl:h-[430px] 2xl:w-[500px] 2xl:h-[500px]";

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative ${sizeClass}`}
        style={{
          maskImage: "radial-gradient(circle at 50% 50%, black 72%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(circle at 50% 50%, black 72%, transparent 100%)",
        }}
      >
        {/* Blue-to-violet aura behind the 3D scene */}
        <div
          aria-hidden="true"
          className="absolute inset-6 rounded-full pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, rgba(0,229,255,0.16) 0%, rgba(99,102,241,0.14) 48%, transparent 72%)",
          }}
        />

        {canRender3D ? (
          <CelestialOrrery3D
            quality={quality}
            onWebGLFailure={() => setWebglFailed(true)}
          />
        ) : (
          <AstrolabeFallbackSVG />
        )}
      </div>

      {onOpenObservatory && (
        <button
          type="button"
          onClick={onOpenObservatory}
          className="mt-1 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-mono bg-gradient-to-r from-quantum/18 via-aurora/18 to-nebula/22 border border-quantum/40 text-quantum hover:border-fluor-cyan hover:shadow-[0_0_18px_rgba(0,229,255,0.28)] transition-all cursor-pointer"
        >
          <Orbit size={13} />
          <span>Enter 3D Observatory</span>
        </button>
      )}
    </div>
  );
}
