"use client";

import dynamic from "next/dynamic";
import { Compass, Loader2 } from "lucide-react";

const HistoricalMapsApp = dynamic(
  () => import("../HistoricalMapsApp").then((m) => m.HistoricalMapsApp),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-[#0F0B0A] px-6 text-center text-[#F5EFE6]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 65% 50% at 50% 42%, rgba(168,32,42,0.18), transparent 68%), radial-gradient(ellipse 45% 35% at 50% 60%, rgba(196,146,56,0.12), transparent 70%)",
        }}
      >
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E8BE68]/40 bg-[#A8202A] shadow-[0_12px_36px_-10px_rgba(168,32,42,0.65)]">
          <Compass className="absolute h-10 w-10 opacity-25 text-[#E8BE68]" />
          <Loader2 className="relative h-7 w-7 animate-spin text-[#F5EFE6]" />
        </div>
        <div>
          <p className="font-serif text-3xl font-bold tracking-tight text-[#F5EFE6]">
            Al-Kharita · <span className="text-[#F05662]">الخريطة</span>
          </p>
          <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C9B396]">
            Opening Palestine Historical Maps Atlas…
          </p>
        </div>
      </div>
    ),
  },
);

export function HistoricalMapsClient() {
  return <HistoricalMapsApp />;
}
