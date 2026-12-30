import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/books/foundations-of-theoretical-physics",
  title: "Foundations of Theoretical Physics — Book Studio",
  description:
    "Full-viewport interactive reader for the 658-page Foundations of Theoretical Physics treatise (7 parts, 45 chapters) in natively compiled Light & Dark Celestial PDF editions, with Contents in Brief, full TOC, and BibTeX citation.",
  keywords: [
    "Foundations of Theoretical Physics",
    "theoretical physics book PDF",
    "physics textbook reader",
    "Light and Dark PDF editions",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/theoretical-physics-book-cover-dark.jpg",
});

export default function FoundationsBookStudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
