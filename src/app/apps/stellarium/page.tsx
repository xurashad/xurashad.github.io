import type { Metadata } from "next";
import ExternalAppViewer from "../_external/ExternalAppViewer";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("stellarium");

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
      />
    </>
  );
}
