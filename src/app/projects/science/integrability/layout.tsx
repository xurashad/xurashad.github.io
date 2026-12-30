import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/science/integrability",
  title: "Integrability — Twist Functions, Lax Pairs & Solitons",
  description:
    "Interactive research workbench for classical and quantum integrability: complex spectral-plane twist functions and defect sums, Yang-Baxter R-matrix and Toda Lax-pair verifiers, and exact Hirota KdV & Sine-Gordon soliton collisions.",
  keywords: [
    "Integrability",
    "twist function",
    "defect sum",
    "Yang-Baxter equation",
    "Lax pair",
    "Toda lattice",
    "KdV solitons",
    "Sine-Gordon",
    "integrable sigma models",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/integrability.jpg",
});

export default function IntegrabilityLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
