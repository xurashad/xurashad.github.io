import type { Metadata } from "next";
import { Game2048Client } from "./Game2048Client";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("2048");

export default function Page2048() {
  return (
    <div className="min-h-[calc(100dvh-44px)] w-full celestial-bg flex flex-col px-3 sm:px-5 lg:px-6 py-3 sm:py-4">
      <AppJsonLd slug="2048" />
      <Game2048Client />
    </div>
  );
}
