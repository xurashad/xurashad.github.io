import type { Metadata } from "next";
import { PlagiarismApp } from "./PlagiarismApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("plagiarism");

export default function PlagiarismPage() {
  return (
    <>
      <AppJsonLd slug="plagiarism" />
      <div className="min-h-[calc(100dvh-44px)] w-full celestial-bg px-3 sm:px-5 lg:px-6 py-3 sm:py-4">
        <PlagiarismApp />
      </div>
    </>
  );
}
