import type { Metadata } from "next";
import { QRGeneratorApp } from "./QRGeneratorApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("qr-generator");

export default function QRGeneratorPage() {
  return (
    <div className="min-h-screen celestial-bg">
      <AppJsonLd slug="qr-generator" />
      <div className="section-container py-8 sm:py-10 pb-20">
        <div className="mb-12">
          <div className="text-xs font-mono text-quantum/55 tracking-widest uppercase mb-3">{"// Utilities"}</div>
          <h1 className="text-5xl sm:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-quantum">OmniQR</span>
          </h1>
          <p className="text-foreground/50 max-w-xl leading-relaxed">
            Generate beautiful QR codes for URLs, WiFi, email, contacts, and plain text.
            Customise pixel styles, gradients, eye shapes, logo overlays, and decorative frames.
            Export to SVG, PNG, or JPEG — all locally in your browser.
          </p>
        </div>

        <QRGeneratorApp />
      </div>
    </div>
  );
}
