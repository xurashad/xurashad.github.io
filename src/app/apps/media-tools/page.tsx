import type { Metadata } from "next";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";
import { MediaToolsClient } from "./MediaToolsClient";

export const metadata: Metadata = buildAppMetadata("media-tools");

export default function MediaToolsPage() {
  return (
    <>
      <AppJsonLd slug="media-tools" />

      <div className="min-h-dvh w-full celestial-bg flex flex-col">
        <MediaToolsClient />
      </div>
    </>
  );
}
