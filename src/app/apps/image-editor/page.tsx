import type { Metadata } from "next";
import { ImageEditorApp } from "./ImageEditorApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("image-editor");

export default function ImageEditorPage() {
  return (
    <div className="min-h-screen celestial-bg">
      <AppJsonLd slug="image-editor" />
      <div className="section-container py-4 sm:py-8 pb-10 sm:pb-16">
        <div className="mb-3 sm:mb-6">
          <div className="text-[10px] sm:text-xs font-mono text-quantum/60 tracking-widest uppercase mb-1 sm:mb-2">
            {"// Creative Tools"}
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold mb-1.5 sm:mb-3">
            <span className="gradient-text-quantum">Image Editor</span>
          </h1>
          <p className="text-foreground/45 max-w-2xl leading-relaxed text-xs sm:text-sm hidden sm:block">
            Professional-grade image editing right in your browser. Crop, resize, apply filters,
            adjust colours, draw, add text — then export in PNG, JPEG, or WebP. Everything runs
            locally — your images never leave your device.
          </p>
        </div>

        <ImageEditorApp />
      </div>
    </div>
  );
}
