import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { TatreezClient } from "./TatreezClient";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/palestine/tatreez",
  title: "Palestinian Embroidery (Tatreez) — Tiraz Atelier",
  description:
    "Explore 1,080 documented Palestinian Tatreez embroidery motifs converted into live recolorable matrices. Design your own motifs with symmetry mirroring, explore historic regional traditions on an interactive map, and dress a digital Palestinian Thobe.",
  keywords: [
    "Palestinian embroidery",
    "Tatreez",
    "Tiraz",
    "تطريز فلسطيني",
    "Palestinian heritage",
    "cross-stitch archive",
    "digital thobe designer",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/palestinian-embroidery-tatreez.jpg",
});

export default function TatreezPage() {
  return <TatreezClient />;
}
