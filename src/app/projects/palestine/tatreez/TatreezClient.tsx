"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const TatreezApp = dynamic(
  () => import("./TatreezApp").then((m) => m.TatreezApp),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-[#0F0B0A] px-6 text-center text-[#F5EFE6]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 65% 50% at 50% 42%, rgba(168,32,42,0.18), transparent 68%), radial-gradient(ellipse 45% 35% at 50% 60%, rgba(196,146,56,0.10), transparent 70%)",
        }}
      >
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E8BE68]/40 bg-[#A8202A] shadow-[0_12px_36px_-10px_rgba(168,32,42,0.65)]">
          <svg
            viewBox="0 0 36 36"
            className="absolute inset-0 h-full w-full opacity-35"
            aria-hidden="true"
          >
            <path d="M18 3 L33 18 L18 33 L3 18 Z" fill="none" stroke="#E8BE68" strokeWidth="1" />
          </svg>
          <Loader2 className="relative h-7 w-7 animate-spin text-[#F5EFE6]" />
        </div>
        <div>
          <p className="font-serif text-3xl font-bold tracking-tight text-[#F5EFE6]">
            Tiraz · <span className="text-[#F05662]">طراز</span>
          </p>
          <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C9B396]">
            Opening Palestinian Tatreez Atelier…
          </p>
        </div>
      </div>
    ),
  },
);

export function TatreezClient() {
  return <TatreezApp />;
}
