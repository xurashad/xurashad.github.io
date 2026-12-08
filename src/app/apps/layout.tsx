import type { Metadata } from "next";
import { AppAccessGate } from "@/components/auth/AppAccessGate";
import { FocusAppBar } from "@/components/FocusAppBar";

export const metadata: Metadata = {
  title: "Apps",
  description:
    "A showcase of software projects, tools, and applications built with physics-grade engineering — from quantum simulation to scientific data pipelines.",
};

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppAccessGate>
      <FocusAppBar />
      {children}
    </AppAccessGate>
  );
}
