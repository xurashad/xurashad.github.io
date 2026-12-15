import type { Metadata } from "next";
import { UniverseSandboxClient } from "./UniverseSandboxClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("universe-sandbox");

export default function UniverseSandboxPage() {
  return (
    <>
      <AppJsonLd slug="universe-sandbox" />
      <UniverseSandboxClient />
    </>
  );
}
