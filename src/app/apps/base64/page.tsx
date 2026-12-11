import type { Metadata } from "next";
import { Base64App } from "./Base64App";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("base64");

export default function Base64Page() {
  return (
    <div className="min-h-[calc(100dvh-44px)] w-full celestial-bg px-3 sm:px-5 lg:px-6 py-3 sm:py-4 flex flex-col">
      <AppJsonLd slug="base64" />
      <Base64App />
    </div>
  );
}
