import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/palestine/historical-maps",
  title: "Historical Maps of Palestine — Live Interactive Atlas & 82 Original Plates",
  description:
    "Interactive standalone Al-Kharita atlas app of historic Palestine with built-in Open Maps explorer, Survey Sheet key-map, 16 official 1945 sub-districts, 94 localities, 82 verified original archival maps (c. 150 CE–1950), and 18 world cartographic archives.",
  keywords: [
    "Historical Maps of Palestine",
    "Interactive Palestine Map",
    "Palestine Open Maps",
    "Survey of Palestine",
    "1945 Village Statistics",
    "Mercator 1537 Palestine",
    "Breydenbach 1486 Jerusalem",
    "Ptolemy Palestine map",
    "Al-Idrisi Tabula Rogeriana",
    "PEF Western Palestine",
    "خرائط فلسطين التاريخية",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/historical-maps-of-palestine.jpg",
});

export default function HistoricalMapsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
