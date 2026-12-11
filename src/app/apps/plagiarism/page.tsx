import type { Metadata } from "next";
import Script from "next/script";
import { PlagiarismApp } from "./PlagiarismApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("plagiarism");

export default function PlagiarismPage() {
  return (
    <>
      <AppJsonLd slug="plagiarism" />
      {/* Load PDF.js and Mammoth asynchronously after page becomes interactive */}
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
        strategy="afterInteractive"
        crossOrigin="anonymous"
      />
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js"
        strategy="afterInteractive"
        crossOrigin="anonymous"
      />

      <div className="min-h-[calc(100dvh-44px)] w-full celestial-bg px-3 sm:px-5 lg:px-6 py-3 sm:py-4">
        <PlagiarismApp />
      </div>
    </>
  );
}
