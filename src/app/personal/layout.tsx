import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/personal",
  title: "Personal",
  description:
    "Long-form essays on theoretical physics and cosmology alongside curated AI-generated visual art and music.",
  keywords: [
    "Rashad Hamidi essays",
    "theoretical physics writing",
    "AI art and music",
    "personal portfolio",
  ],
});

export default function PersonalLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
