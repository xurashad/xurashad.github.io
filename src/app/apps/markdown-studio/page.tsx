import type { Metadata } from "next";
import { MarkdownLauncher } from "./MarkdownLauncher";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("markdown-studio");

export default function MarkdownStudioPage() {
  return (
    <>
      <AppJsonLd slug="markdown-studio" />
      <MarkdownLauncher />
    </>
  );
}
