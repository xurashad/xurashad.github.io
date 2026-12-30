import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/palestine/literature",
  title: "Palestine in Literature — Al-Diwan · الديوان",
  description:
    "Explore Al-Diwan, an interactive bilingual archive of Palestinian poetry, sayings, ancient scrolls, historical names of Palestine, and classical manuscripts — featuring Mahmoud Darwish, Ghassan Kanafani, Refaat Alareer, Herodotus, Ovid, and al-Muqaddasi's 985 CE Ahsan al-Taqasim PDF.",
  keywords: [
    "Palestine in Literature",
    "Al-Diwan",
    "Palestinian poetry",
    "Mahmoud Darwish",
    "Ghassan Kanafani",
    "Refaat Alareer",
    "If I Must Die",
    "Ancient mentions of Palestine",
    "Peleset",
    "Names of Palestine timeline",
    "Ahsan al-Taqasim",
    "al-Muqaddasi",
    "أحسن التقاسيم في معرفة الأقاليم",
    "الأدب الفلسطيني",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/palestine-in-literature.jpg",
});

export default function PalestineLiteratureLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
