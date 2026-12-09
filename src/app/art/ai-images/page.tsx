import type { Metadata } from "next";
import AiImagesClient from "./AiImagesClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/art/ai-images",
  title: "AI Image Generations",
  description:
    "Browse AI-generated artwork — filter by model, tags, and style. View full generation metadata, prompts, and multi-image posts.",
  keywords: [
    "AI generated artwork",
    "AI image gallery",
    "generative art prompts",
    "Flux Midjourney artwork",
    "Rashad Hamidi",
  ],
});

export default function AiImagesPage() {
  return <AiImagesClient />;
}
