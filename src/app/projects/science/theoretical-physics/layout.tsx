import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/science/theoretical-physics",
  title: "Theoretical Physics — 658-Page Treatise, Geodesics, QFT & AdS/CFT",
  description:
    "Read the 658-page Foundations of Theoretical Physics treatise (7 parts, 45 chapters) in both Light and Dark Celestial PDF editions directly in the browser, plus interactive studios for Schwarzschild geodesics, Higgs SSB & 1-loop RG flow, AdS₃/CFT₂ holography, and stationary action.",
  keywords: [
    "Theoretical Physics",
    "Foundations of Theoretical Physics",
    "theoretical physics PDF book",
    "Schwarzschild geodesics",
    "general relativity",
    "quantum field theory",
    "renormalization group",
    "Higgs potential",
    "AdS/CFT",
    "Ryu-Takayanagi",
    "Noether theorem",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/theoretical-physics.jpg",
});

export default function TheoreticalPhysicsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
