"use client";

import dynamic from "next/dynamic";

const SequencesStudio = dynamic(
  () => import("./SequencesStudio").then((mod) => mod.SequencesStudio),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-5 animate-pulse">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="h-10 w-80 max-w-full rounded-2xl bg-slate-200/70 dark:bg-white/[0.06]" />
          <div className="h-5 w-64 max-w-full rounded-lg bg-slate-200/60 dark:bg-white/[0.04]" />
        </div>
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 xl:col-span-3 h-72 lg:h-[540px] rounded-2xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0b0f1c]/70" />
          <div className="lg:col-span-8 xl:col-span-9 space-y-5">
            <div className="h-44 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0b0f1c]/70" />
            <div className="h-40 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0b0f1c]/70" />
          </div>
        </div>
      </div>
    ),
  }
);

export function SequencesClient() {
  return <SequencesStudio />;
}
