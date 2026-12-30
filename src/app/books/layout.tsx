import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/books",
  title: "Books",
  description:
    "Open-access scientific treatises and monographs by Rashad Hamidi, including the 658-page Foundations of Theoretical Physics in Light & Dark celestial PDF editions.",
  keywords: [
    "theoretical physics book",
    "Foundations of Theoretical Physics",
    "physics monograph PDF",
    "open access physics textbook",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/theoretical-physics-book-cover-dark.jpg",
});

export default function BooksLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
