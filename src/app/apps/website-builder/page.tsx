import type { Metadata } from "next";
import WebsiteBuilderLauncher from "./WebsiteBuilderLauncher";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("website-builder");

export default function WebsiteBuilderPage() {
  return (
    <>
      <AppJsonLd slug="website-builder" />
      <WebsiteBuilderLauncher />
    </>
  );
}
