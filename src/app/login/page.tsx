import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginClient } from "./LoginClient";
import { QuantumLoader } from "@/components/ui";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/login",
  title: "Sign In",
  description:
    "Sign in to your private Rashad Hamidi account using your email address and password.",
  robots: { index: false, follow: false },
});

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center">
          <QuantumLoader />
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
