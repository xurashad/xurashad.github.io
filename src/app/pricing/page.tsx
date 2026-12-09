import type { Metadata } from "next";
import { PricingClient } from "./PricingClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/pricing",
  title: "Free, Pro & Max Plans",
  description:
    "Compare Explorer Free, Observatory Pro (£10/mo or £60/yr), and Observatory Max (£20/mo or £120/yr). Upgrade via Stripe, buy a gift code, or redeem a promotion code.",
  keywords: [
    "Observatory Pro",
    "Observatory Max",
    "Explorer Free",
    "membership plans",
    "pricing",
    "Rashad Hamidi",
  ],
});

export default function PricingPage() {
  return <PricingClient />;
}
