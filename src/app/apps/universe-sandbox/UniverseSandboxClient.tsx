"use client";

import dynamic from "next/dynamic";

const UniverseSandboxApp = dynamic(
  () => import("./UniverseSandboxApp").then((m) => m.UniverseSandboxApp),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full flex flex-col items-center justify-center gap-3 bg-[#03030c] text-slate-200"
        style={{ height: "100dvh" }}
      >
        <div className="w-10 h-10 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
        <div className="text-xs font-mono tracking-widest uppercase text-cyan-300/80">
          Initializing WebGL2 Astrophysics Sandbox…
        </div>
      </div>
    ),
  },
);

export function UniverseSandboxClient() {
  return <UniverseSandboxApp />;
}
