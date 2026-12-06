import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupClient } from "./SignupClient";
import { QuantumLoader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create a free private account with your email and customisable username.",
};

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center">
          <QuantumLoader />
        </div>
      }
    >
      <SignupClient />
    </Suspense>
  );
}
