import type { Metadata } from "next";
import { WeTeXClient } from "../WeTeXClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("wetex/editor");

export default function WeTeXEditorPage() {
  return (
    <>
      <AppJsonLd slug="wetex/editor" />
      <WeTeXClient />
    </>
  );
}
