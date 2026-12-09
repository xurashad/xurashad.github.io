import type { Metadata } from "next";
import { FractalExplorerClient } from "./FractalExplorerClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("fractal-explorer");

export default function FractalExplorerPage() {
  return (
    <>
      <AppJsonLd slug="fractal-explorer" />
      <FractalExplorerClient />
    </>
  );
}
