import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/palestine",
  title: "Palestine 🇵🇸",
  description:
    "A tribute to Palestinian culture, history, resilience, and the eternal right to freedom. From the river to the sea — with poetry, mathematics, and solidarity.",
  keywords: [
    "Palestine",
    "Palestinian culture",
    "Palestinian history",
    "solidarity",
    "Rashad Hamidi",
  ],
});

export default function PalestineLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
