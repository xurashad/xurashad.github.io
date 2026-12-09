import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/cv",
  title: "CV",
  description:
    "Curriculum Vitae of Rashad Hamidi — PhD researcher in Mathematical and Theoretical Physics at Durham University, specialising in integrable sigma models, string theory, and supersymmetry.",
  keywords: [
    "Rashad Hamidi CV",
    "Durham University theoretical physics PhD",
    "integrable sigma models",
    "academic curriculum vitae",
    "string theory researcher",
  ],
});

export default function CVLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
