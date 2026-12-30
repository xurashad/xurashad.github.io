"use client";

import dynamic from "next/dynamic";
import { Loader2, Orbit } from "lucide-react";

const TheoreticalPhysicsApp = dynamic(
  () => import("./TheoreticalPhysicsApp").then((m) => m.TheoreticalPhysicsApp),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-[#040716] px-6 text-center text-[#f0f5ff]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 65% 50% at 50% 42%, rgba(0,212,255,0.14), transparent 68%), radial-gradient(ellipse 45% 35% at 50% 60%, rgba(168,85,247,0.14), transparent 70%)",
        }}
      >
        <div
          className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#00d4ff]/40 shadow-[0_12px_36px_-10px_rgba(99,102,241,0.65)]"
          style={{ background: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 52%, #9333ea 100%)" }}
        >
          <Orbit className="absolute h-10 w-10 opacity-25 text-white" />
          <Loader2 className="relative h-7 w-7 animate-spin text-white" />
        </div>
        <div>
          <p className="font-serif text-3xl font-bold tracking-tight text-[#f0f5ff]">
            Theoretical <span className="text-[#00d4ff]">Physics</span>
          </p>
          <p className="mt-1.5 text-[11px] font-mono uppercase tracking-[0.22em] text-[#9fb2dc]">
            Warping spacetime, RG flows &amp; holographic bulks…
          </p>
        </div>
      </div>
    ),
  },
);

export function TheoreticalPhysicsClient() {
  return <TheoreticalPhysicsApp />;
}
