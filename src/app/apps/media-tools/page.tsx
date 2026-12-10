import type { Metadata } from "next";
import Script from "next/script";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";
import { MediaToolsApp } from "./MediaToolsApp";

export const metadata: Metadata = buildAppMetadata("media-tools");

export default function MediaToolsPage() {
  return (
    <>
      <AppJsonLd slug="media-tools" />
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
        strategy="afterInteractive"
        crossOrigin="anonymous"
      />

      <div className="min-h-dvh w-full celestial-bg flex flex-col">
        <MediaToolsApp />
      </div>
    </>
  );
}
