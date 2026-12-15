import type { Metadata } from "next";
import { AppAccessGate } from "@/components/auth/AppAccessGate";
import { FocusAppBar } from "@/components/FocusAppBar";
import { buildPageMetadata, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/apps",
  title: "Apps",
  titleTemplate: `%s | ${SITE_NAME}`,
  description:
    "26 free browser-based web applications built with physics-grade engineering — Universe Sandbox 3D astrophysics simulator, MediaForge 108-tool multimedia studio, Feynman diagram studio, online LaTeX compiler, WebGL2 fractal explorer, 3D periodic table, graphing calculator, AI tools, and games.",
  keywords: [
    "scientific web apps",
    "online physics tools",
    "online LaTeX compiler",
    "Feynman diagram generator",
    "fractal explorer WebGL2",
    "interactive periodic table 3D",
    "graphing calculator online",
    "free browser utilities",
    "Rashad Hamidi apps",
  ],
});

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppAccessGate>
      <FocusAppBar />
      {children}
    </AppAccessGate>
  );
}
