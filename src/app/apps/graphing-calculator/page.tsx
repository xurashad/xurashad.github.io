import type { Metadata } from "next";
import { GraphingCalculatorClient } from "./GraphingCalculatorClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("graphing-calculator");

export default function GraphingCalculatorPage() {
  return (
    <>
      <AppJsonLd slug="graphing-calculator" />
      <GraphingCalculatorClient />
    </>
  );
}
