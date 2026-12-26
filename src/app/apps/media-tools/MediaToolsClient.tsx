"use client";

import dynamic from "next/dynamic";

function MediaToolsSkeleton() {
  return (
    <div className="min-h-dvh w-full flex flex-col">
      <div className="h-12 w-full border-b border-foreground/10 dark:border-white/10 bg-background/80 backdrop-blur-xl px-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-6 w-14 rounded-lg bg-foreground/10 animate-pulse" />
          <div className="h-6 w-36 rounded-lg bg-foreground/10 animate-pulse" />
        </div>
        <div className="hidden sm:block h-7 w-64 rounded-xl bg-foreground/8 animate-pulse" />
        <div className="flex items-center gap-2">
          <div className="h-7 w-20 rounded-lg bg-foreground/10 animate-pulse" />
          <div className="h-7 w-7 rounded-lg bg-foreground/10 animate-pulse" />
        </div>
      </div>

      <div className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="h-56 sm:h-64 w-full rounded-3xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.04] animate-pulse p-8 flex flex-col justify-center gap-4">
          <div className="h-5 w-48 rounded-full bg-quantum/15" />
          <div className="h-10 w-72 max-w-full rounded-xl bg-foreground/10" />
          <div className="h-4 w-full max-w-xl rounded-lg bg-foreground/8" />
          <div className="flex flex-wrap gap-2 pt-2">
            <div className="h-9 w-36 rounded-xl bg-quantum/20" />
            <div className="h-9 w-32 rounded-xl bg-foreground/10" />
            <div className="h-9 w-36 rounded-xl bg-foreground/10" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-foreground/10 dark:border-white/8 bg-foreground/[0.03] animate-pulse p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-foreground/10" />
                <div className="w-12 h-4 rounded-full bg-foreground/8" />
              </div>
              <div className="h-4 w-3/4 rounded bg-foreground/10" />
              <div className="h-3 w-full rounded bg-foreground/8" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const MediaToolsAppDynamic = dynamic(
  () => import("./MediaToolsApp").then((m) => m.MediaToolsApp),
  {
    ssr: false,
    loading: () => <MediaToolsSkeleton />,
  }
);

export function MediaToolsClient() {
  return <MediaToolsAppDynamic />;
}
