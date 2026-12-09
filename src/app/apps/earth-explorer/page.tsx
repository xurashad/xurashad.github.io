import type { Metadata } from "next";
import EarthExplorer from "./EarthExplorer";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("earth-explorer");

export default function EarthExplorerPage() {
  return (
    <>
      <AppJsonLd slug="earth-explorer" />
      <EarthExplorer />
    </>
  );
}
