import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects",
  title: "Projects",
  description:
    "Dedicated research and cultural heritage projects by Rashad Hamidi — four live Science interactive laboratories (Integrability, Quantum Information Science, Theoretical Physics, Mathematics) and three Palestinian heritage apps.",
  keywords: [
    "Rashad Hamidi projects",
    "theoretical physics projects",
    "Palestinian heritage projects",
    "Tatreez embroidery archive",
    "Tiraz atelier",
  ],
  image: "/images/projects_backgrounds/science.jpg",
});

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
