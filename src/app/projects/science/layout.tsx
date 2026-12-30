import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/science",
  title: "Science Projects — Integrability, Quantum Info, Physics & Math",
  description:
    "Explore four live interactive scientific laboratories by Rashad Hamidi: Integrability (twist functions, Yang-Baxter, solitons), Quantum Information Science (Bloch sphere, circuits, Bell test, surface code), Theoretical Physics (GR geodesics, QFT RG flow, AdS₃/CFT₂, action), and Mathematics (Lie algebras, differential geometry, Riemann zeta, chaos).",
  keywords: [
    "Science projects",
    "Integrability",
    "Quantum Information Science",
    "Theoretical Physics",
    "Mathematics",
    "Yang-Baxter",
    "Ryu-Takayanagi",
    "Lie algebras",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/science.jpg",
});

export default function ScienceProjectsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
