import type { Metadata } from "next";
import { buildPageMetadata, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/art",
  title: "Art",
  titleTemplate: `%s | ${SITE_NAME}`,
  description:
    "Explore curated AI-generated visual art and AI-composed music galleries with full generation prompts, models, and creative metadata.",
  keywords: [
    "AI art gallery",
    "AI generated images",
    "AI composed music",
    "generative art",
    "Rashad Hamidi",
  ],
});

export default function ArtLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
