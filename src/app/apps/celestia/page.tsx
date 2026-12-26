import type { Metadata } from "next";
import ExternalAppViewer from "../_external/ExternalAppViewer";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("celestia");

const CELESTIA_CONTROLS = [
  { key: "G", action: "Go To selected object" },
  { key: "F", action: "Follow selected object" },
  { key: "C", action: "Center selected object" },
  { key: "L / K", action: "Time warp faster / slower" },
  { key: "Space", action: "Pause / resume simulation time" },
  { key: "T", action: "Track selected object" },
  { key: "Enter", action: "Search target by name" },
  { key: "Esc", action: "Cancel motion / deselect" },
];

const CELESTIA_TARGETS = [
  {
    name: "Earth",
    query: "Earth",
    category: "Solar System",
    note: "Home world with atmospheric scattering, clouds, and night-side lights.",
  },
  {
    name: "Saturn",
    query: "Saturn",
    category: "Solar System",
    note: "Ringed gas giant — fly edge-on across the Cassini Division.",
  },
  {
    name: "Titan",
    query: "Titan",
    category: "Solar System",
    note: "Saturn's largest moon wrapped in a dense orange nitrogen haze.",
  },
  {
    name: "Voyager 1",
    query: "Voyager 1",
    category: "Spacecraft",
    note: "Humanity's farthest spacecraft, cruising through interstellar space.",
  },
  {
    name: "TRAPPIST-1",
    query: "TRAPPIST-1",
    category: "Exoplanet",
    note: "Ultra-cool dwarf star hosting seven Earth-sized rocky worlds.",
  },
  {
    name: "Sagittarius A*",
    query: "Sgr A*",
    category: "Deep Space",
    note: "Supermassive black hole anchoring the center of the Milky Way.",
  },
  {
    name: "Pillars of Creation",
    query: "M 16",
    category: "Deep Space",
    note: "Eagle Nebula star-forming columns sculpted by young massive stars.",
  },
  {
    name: "Andromeda Galaxy",
    query: "M 31",
    category: "Deep Space",
    note: "Nearest major spiral galaxy, 2.5 million light-years away.",
  },
];

export default function CelestiaPage() {
  return (
    <>
      <AppJsonLd slug="celestia" />
      <ExternalAppViewer
        src="https://celestia.mobi/web"
        title="Celestia"
        description="Real-time 3D space simulation. Explore the universe from any point in space and time."
        projectUrl="https://celestiaproject.space/"
        projectName="Celestia Development Team"
        tags={["Astronomy", "3D", "Simulation", "Space", "Open Source"]}
        allowPermissions="fullscreen; pointer-lock"
        extraSandbox="allow-pointer-lock"
        preconnectOrigins={["https://celestia.mobi"]}
        controlsGuide={CELESTIA_CONTROLS}
        quickTargets={CELESTIA_TARGETS}
      />
    </>
  );
}
