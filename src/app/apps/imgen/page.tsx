import type { Metadata } from "next";
import ImgenClient from "./ImgenClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("imgen");

export default function ImgenPage() {
  return (
    <>
      <AppJsonLd slug="imgen" />
      <ImgenClient />
    </>
  );
}
