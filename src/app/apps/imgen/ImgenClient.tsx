"use client";

import dynamic from "next/dynamic";

const ImgenApp = dynamic(() => import("./ImgenApp"), {
  ssr: false,
  loading: () => (
    <div
      className="bg-slate-50 text-slate-600 dark:bg-[#0a0a12] dark:text-[#9898b8]"
      style={{
        height: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
        fontSize: "0.9rem",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>🎨</div>
        <div>Loading ArtForge AI…</div>
      </div>
    </div>
  ),
});

export default function ImgenClient() {
  return <ImgenApp />;
}
