import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/resources",
  title: "Resources",
  description:
    "Open scientific datasets, Mathematica research notebooks, General Relativity calculators, and theoretical physics documents.",
  keywords: [
    "physics resources",
    "Mathematica notebooks",
    "General Relativity tools",
    "open science datasets",
    "Rashad Hamidi",
  ],
});

export default function ResourcesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
