import type { Metadata } from "next";
import { ImageEditorApp } from "./ImageEditorApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("image-editor");

export default function ImageEditorPage() {
  return (
    <div className="h-[calc(100dvh-44px)] w-full celestial-bg p-2 sm:p-3 overflow-hidden flex flex-col">
      <AppJsonLd slug="image-editor" />
      <ImageEditorApp />
    </div>
  );
}
