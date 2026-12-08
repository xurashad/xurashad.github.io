import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountClient } from "./AccountClient";
import { QuantumLoader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Account & Profile",
  description:
    "Manage your customisable username, private email, Free/Pro/Max membership plan, Stripe upgrades, gift codes, and security settings.",
};

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center">
          <QuantumLoader />
        </div>
      }
    >
      <AccountClient />
    </Suspense>
  );
}
