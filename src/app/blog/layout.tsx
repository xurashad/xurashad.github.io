import type { Metadata } from "next";
import { buildPageMetadata, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/blog",
  title: "Blog",
  titleTemplate: `%s | ${SITE_NAME}`,
  description:
    "Long-form writing on theoretical physics, quantum mechanics, Palestinian culture, and the intersection of science with solidarity and human resilience.",
  keywords: [
    "theoretical physics blog",
    "quantum mechanics essays",
    "cosmic calendar",
    "scale of the universe",
    "physics reading list",
    "Rashad Hamidi",
  ],
});

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
