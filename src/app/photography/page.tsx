import type { Metadata } from "next";
import PhotographyClient from "./PhotographyClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/photography",
  title: "Photography",
  description:
    "A curated personal photography archive spanning over a decade — browse moments with locations, stories, and dates.",
  keywords: [
    "photography",
    "photo gallery",
    "Rashad Hamidi photography",
    "personal archive",
  ],
});

export default function PhotographyPage() {
  return <PhotographyClient />;
}
