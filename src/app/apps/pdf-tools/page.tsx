import type { Metadata } from "next";
import Script from "next/script";
import { PdfToolsApp } from "./PdfToolsApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("pdf-tools");

export default function PdfToolsPage() {
  return (
    <>
      <AppJsonLd slug="pdf-tools" />
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
        strategy="afterInteractive"
        crossOrigin="anonymous"
      />

      <div className="min-h-[calc(100dvh-44px)] w-full celestial-bg px-3 sm:px-5 lg:px-6 py-3 sm:py-4">
        <PdfToolsApp />
      </div>
    </>
  );
}
