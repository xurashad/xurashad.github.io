import type { Metadata } from "next";
import AiMusicClient from "./AiMusicClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/art/ai-music",
  title: "AI Music Generations",
  description:
    "Listen to AI-composed music tracks with full generation metadata, prompts, and parameters.",
  keywords: [
    "AI composed music",
    "AI music gallery",
    "generative audio",
    "Suno Udio tracks",
    "Rashad Hamidi",
  ],
});

export default function AiMusicPage() {
  return <AiMusicClient />;
}
