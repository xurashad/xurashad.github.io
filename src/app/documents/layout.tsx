import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/documents",
  title: "Documents",
  description:
    "A vault of research papers, whitepapers, lecture notes, and archived documents spanning theoretical physics and interdisciplinary studies.",
  keywords: [
    "theoretical physics papers",
    "Mathematica notebooks",
    "physics lecture notes",
    "research whitepapers",
    "Rashad Hamidi",
  ],
});

export default function DocumentsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
