import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/science/mathematics",
  title: "Mathematics — Lie Algebras, Geometry, Zeta & Chaos",
  description:
    "Interactive pure & applied mathematics studio: rank-2 Lie algebra root systems and weight diagrams (A₂, B₂, C₂, G₂), 3D differential geometry with Gaussian/mean curvature and Catenoid–Helicoid Bonnet isometry, Riemann zeta critical-strip and conformal maps, and logistic bifurcation/modular cardioids.",
  keywords: [
    "Mathematics",
    "Lie algebras",
    "root systems",
    "Weyl reflections",
    "differential geometry",
    "Gaussian curvature",
    "Riemann zeta",
    "conformal mapping",
    "bifurcation diagram",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/mathematics.jpg",
});

export default function MathematicsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
