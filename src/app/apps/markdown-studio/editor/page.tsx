import type { Metadata } from "next";
import { MarkdownClient } from "../MarkdownClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("markdown-studio/editor");

export default function MarkdownStudioEditorPage() {
  return (
    <>
      <AppJsonLd slug="markdown-studio/editor" />
      <MarkdownClient />
    </>
  );
}
