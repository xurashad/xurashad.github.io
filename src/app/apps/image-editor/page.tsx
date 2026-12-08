import type { Metadata } from "next";
import { ImageEditorApp } from "./ImageEditorApp";

export const metadata: Metadata = {
  title: "Image Editor — Professional Browser-Based Editing",
  description:
    "A powerful, fully client-side image editor with crop, resize, rotate, flip, 12 professional filters, 10 adjustment sliders, drawing tools, text overlays, and multi-format export. All processing happens locally in your browser.",
  keywords: [
    "image editor",
    "photo editor",
    "crop image",
    "resize image",
    "photo filters",
    "image adjustments",
    "browser image editor",
    "online photo editor",
  ],
};

export default function ImageEditorPage() {
  return (
    <div className="min-h-screen celestial-bg">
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
