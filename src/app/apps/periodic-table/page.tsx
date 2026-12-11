import type { Metadata } from "next";
import { PeriodicTableApp } from "./PeriodicTableApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("periodic-table");

export default function PeriodicTablePage() {
  return (
    <div className="min-h-[calc(100dvh-44px)] w-full celestial-bg px-3 sm:px-5 py-3 sm:py-4">
      <AppJsonLd slug="periodic-table" />
      <PeriodicTableApp />
    </div>
  );
}
