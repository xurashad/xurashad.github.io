import type { Metadata } from "next";
import ExternalAppViewer from "../_external/ExternalAppViewer";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("celestia");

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
      />
    </>
  );
}
