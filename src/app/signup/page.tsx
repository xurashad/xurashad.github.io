import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupClient } from "./SignupClient";
import { QuantumLoader } from "@/components/ui";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/signup",
  title: "Create Account",
  description:
    "Create a free private account with your email and customisable username.",
  robots: { index: false, follow: false },
});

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
