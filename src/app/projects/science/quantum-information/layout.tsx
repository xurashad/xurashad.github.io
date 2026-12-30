import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/projects/science/quantum-information",
  title: "Quantum Information Science — Bloch, Circuits, Bell & QEC",
  description:
    "Interactive quantum information laboratory: 3D Bloch sphere with Kraus decoherence channels, 2–4 qubit circuit composer with step scrubber and QFT/Grover presets, CHSH Bell test with Werner noise, and distance-3 surface code error correction.",
  keywords: [
    "Quantum Information Science",
    "Bloch sphere",
    "quantum circuit simulator",
    "CHSH Bell inequality",
    "quantum entanglement",
    "surface code",
    "quantum error correction",
    "Rashad Hamidi",
  ],
  image: "/images/projects_backgrounds/quantum-information-science.jpg",
});

export default function QuantumInfoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
