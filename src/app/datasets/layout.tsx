import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/datasets",
  title: "Datasets",
  description:
    "Open research datasets covering quantum physics simulations, astronomical data, and Palestinian demographic studies — all freely available for scientific exploration.",
  keywords: [
    "open scientific datasets",
    "particle physics dataset",
    "chemical elements dataset",
    "prime numbers dataset",
    "Rashad Hamidi",
  ],
});

export default function DatasetsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
