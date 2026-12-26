import type { Metadata } from "next";
import ExternalAppViewer from "../_external/ExternalAppViewer";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("stellarium");

const STELLARIUM_CONTROLS = [
  { key: "Click / Tap", action: "Select sky object" },
  { key: "Scroll / Pinch", action: "Zoom field of view" },
  { key: "Space", action: "Center selected object" },
  { key: "/", action: "Search sky catalog" },
  { key: "A", action: "Toggle atmosphere" },
  { key: "G", action: "Toggle ground / horizon" },
  { key: "C", action: "Toggle constellation lines" },
  { key: "E", action: "Toggle equatorial grid" },
];

const STELLARIUM_TARGETS = [
  {
    name: "M31 · Andromeda Galaxy",
    query: "M31",
    category: "Deep Sky",
    note: "Brightest spiral galaxy visible to the unaided eye under dark skies.",
  },
  {
    name: "M42 · Orion Nebula",
    query: "M42",
    category: "Deep Sky",
    note: "Active stellar nursery glowing inside Orion's Sword.",
  },
  {
    name: "M45 · Pleiades",
    query: "M45",
    category: "Deep Sky",
    note: "The Seven Sisters — a sparkling open cluster in Taurus.",
  },
  {
    name: "M13 · Hercules Cluster",
    query: "M13",
    category: "Deep Sky",
    note: "Dense globular cluster packing hundreds of thousands of ancient stars.",
  },
  {
    name: "Jupiter",
    query: "Jupiter",
    category: "Planets",
    note: "King of planets with the Great Red Spot and four Galilean moons.",
  },
  {
    name: "Saturn",
    query: "Saturn",
    category: "Planets",
    note: "Classic telescope showpiece framed by its bright icy ring system.",
  },
  {
    name: "Sirius",
    query: "Sirius",
    category: "Stars",
    note: "Brightest star in Earth's night sky (Canis Major, mag −1.46).",
  },
  {
    name: "Vega",
    query: "Vega",
    category: "Stars",
    note: "Brilliant blue-white anchor of the Summer Triangle in Lyra.",
  },
  {
    name: "Polaris",
    query: "Polaris",
    category: "Stars",
    note: "The North Star — less than a degree from the north celestial pole.",
  },
];

export default function StellariumPage() {
  return (
    <>
      <AppJsonLd slug="stellarium" />
      <ExternalAppViewer
        src="https://stellarium-web.org/"
        title="Stellarium"
        description="Open-source planetarium showing a realistic 3D sky. Explore stars, constellations, planets, and deep-sky objects."
        projectUrl="https://stellarium.org/"
        projectName="Stellarium Team"
        tags={["Astronomy", "Planetarium", "Sky", "Open Source", "Constellations"]}
        allowPermissions="fullscreen; geolocation; accelerometer; gyroscope; magnetometer"
        preconnectOrigins={["https://stellarium-web.org"]}
        controlsGuide={STELLARIUM_CONTROLS}
        quickTargets={STELLARIUM_TARGETS}
        supportsNightVision
        bortleRef
      />
    </>
  );
}
