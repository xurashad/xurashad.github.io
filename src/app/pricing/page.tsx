import type { Metadata } from "next";
import { PricingClient } from "./PricingClient";

export const metadata: Metadata = {
  title: "Free & Pro Plans",
  description:
    "Compare Free and Pro account tiers. All existing apps are free today, with seamless Pro gating ready for upcoming specialised modules.",
};

export default function PricingPage() {
  return <PricingClient />;
}
