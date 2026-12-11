import { Suspense } from "react";
import type { Metadata } from "next";
import { SequencesStudio } from "./SequencesStudio";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("sequences");

export default function SequencesPage() {
  return (
    <div className="min-h-[calc(100dvh-44px)] w-full celestial-bg px-3 sm:px-5 lg:px-6 py-3 sm:py-4">
      <AppJsonLd slug="sequences" />
      <Suspense
        fallback={
          <div className="p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0b0f1c]/70 text-sm font-mono text-slate-500">
            Loading Sequences &amp; Constants Studio…
          </div>
        }
      >
        <SequencesStudio />
      </Suspense>
    </div>
  );
}
