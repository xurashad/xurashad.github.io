import type { Metadata } from "next";
import { FeynmanApp } from "./FeynmanApp";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("feynman-diagram");

export default function FeynmanDiagramPage() {
  return (
    <>
      <AppJsonLd slug="feynman-diagram" />
      <FeynmanApp />
    </>
  );
}
