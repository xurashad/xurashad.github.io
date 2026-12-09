// ============================================================
// Website Builder Pro — Editor Page (Server Component Entry)
// ============================================================

import type { Metadata } from "next";
import BuilderClient from "../BuilderClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("website-builder/editor");

export default function EditorPage() {
  return (
    <>
      <AppJsonLd slug="website-builder/editor" />
      <BuilderClient />
    </>
  );
}
