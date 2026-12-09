import type { Metadata } from "next";
import Script from "next/script";
import { PdfToolsApp } from "./PdfToolsApp";
import {
  Combine,
  Minimize2,
  FileText,
  PenTool,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("pdf-tools");

const CATEGORIES_SUMMARY = [
  { icon: Combine, label: "Organize PDF", desc: "Merge, split, extract, remove, organize & scan." },
  { icon: Minimize2, label: "Optimize PDF", desc: "Compress size, repair corrupt files & OCR text." },
  { icon: FileText, label: "Convert to PDF", desc: "JPG, Word, PowerPoint, Excel & HTML to PDF." },
  { icon: PenTool, label: "Edit PDF", desc: "Rotate, page numbers, watermark, crop, draw & forms." },
  { icon: Lock, label: "PDF Security", desc: "Unlock, AES-256 protect, sign, redact & compare." },
  { icon: ShieldCheck, label: "100% Private", desc: "Runs locally in your browser — zero file uploads." },
];

export default function PdfToolsPage() {
  return (
    <>
      <AppJsonLd slug="pdf-tools" />
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
        strategy="afterInteractive"
        crossOrigin="anonymous"
      />

      <div className="min-h-screen celestial-bg">
        <div className="section-container py-8 sm:py-10 pb-20">
          {/* ── Header ── */}
          <div className="mb-10">
            <div className="text-xs font-mono text-quantum/65 tracking-widest uppercase mb-3">
              {"// Utilities · 30 Client-Side Tools"}
            </div>
            <h1 className="text-4xl sm:text-6xl font-serif font-bold mb-4">
              <span className="gradient-text-quantum">PDF &amp; Image Toolkit</span>
            </h1>
            <p className="text-foreground/60 max-w-2xl leading-relaxed">
              A complete 30-tool browser suite for every PDF workflow — organize, optimize, OCR,
              convert Office &amp; HTML documents, edit pages, build forms, sign, redact, and encrypt
              with AES-256. Everything executes locally on your device.
            </p>

            {/* Category highlights */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-7">
              {CATEGORIES_SUMMARY.map(({ icon: Icon, label, desc }) => (
                <div
                  key={label}
                  className="glass-card p-3 flex flex-col gap-1.5 hover:border-quantum/30 transition-colors duration-300"
                >
                  <div className="flex items-center gap-2 text-quantum">
                    <Icon size={14} />
                    <span className="text-xs font-semibold text-foreground/85">{label}</span>
                  </div>
                  <p className="text-[11px] text-foreground/50 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── App ── */}
          <PdfToolsApp />

          <p className="mt-12 text-center text-xs font-mono text-foreground/35">
            Powered by @cantoo/pdf-lib · PDF.js · Tesseract.js · Mammoth · docx · SheetJS · JSZip — 100% private in-browser.
          </p>
        </div>
      </div>
    </>
  );
}
