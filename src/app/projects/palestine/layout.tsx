import type { Metadata } from "next";
import {
  Amiri,
  Cormorant_Garamond,
  IBM_Plex_Sans_Arabic,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { buildPageMetadata } from "@/lib/seo";
import "./palestine-theme.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-amiri",
  display: "swap",
});

const arabicUi = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-arabic-ui",
  display: "swap",
});

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/palestine",
  title: "Palestine Projects — Tatreez, Historical Maps & Literature",
  description:
    "Explore three live bilingual Palestinian cultural heritage apps: Tiraz (1,080 Tatreez embroidery motifs & studio), Al-Kharita (82 official historical maps & Open Maps workbench), and Al-Diwan (Mahmoud Darwish, Ghassan Kanafani, Refaat Alareer, ancient scrolls & al-Muqaddasi 985 CE PDF).",
  keywords: [
    "Palestine projects",
    "Palestinian embroidery",
    "Tatreez",
    "Tiraz",
    "Historical Maps of Palestine",
    "Al-Kharita",
    "Palestine in Literature",
    "Al-Diwan",
    "Mahmoud Darwish",
    "Ghassan Kanafani",
    "Refaat Alareer",
    "تطريز فلسطيني",
    "خرائط فلسطين التاريخية",
    "الأدب الفلسطيني",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/palestine.jpg",
});

export default function PalestineProjectsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${cormorant.variable} ${jakarta.variable} ${amiri.variable} ${arabicUi.variable}`}
    >
      {children}
    </div>
  );
}
