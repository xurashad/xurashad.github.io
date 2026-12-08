import type { Metadata } from "next";
import { Suspense } from "react";
import { PricingClient } from "./PricingClient";
import { QuantumLoader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Free, Pro & Max Plans",
  description:
    "Compare Explorer Free, Observatory Pro (£10/mo or £60/yr), and Observatory Max (£20/mo or £120/yr). Upgrade via Stripe, buy a gift code, or redeem a promotion code.",
};

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center">
          <QuantumLoader />
        </div>
      }
    >
      <PricingClient />
    </Suspense>
  );
}
