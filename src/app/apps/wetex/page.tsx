import type { Metadata } from "next";
import { WeTeXLauncher } from "./WeTeXLauncher";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("wetex");

export default function WeTeXPage() {
  return (
    <>
      <AppJsonLd slug="wetex" />
      <WeTeXLauncher />
    </>
  );
}
