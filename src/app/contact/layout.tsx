import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/contact",
  title: "Contact",
  description:
    "Reach out for research collaborations, postdoctoral opportunities, public lectures, or Palestine initiative inquiries. Quantum entanglement across any distance.",
  keywords: [
    "contact Rashad Hamidi",
    "theoretical physics collaboration",
    "Durham University physics",
    "academic inquiries",
  ],
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
