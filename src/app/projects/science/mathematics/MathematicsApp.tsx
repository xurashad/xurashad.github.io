"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Atom, Compass, Hexagon, Shapes, Sparkles, Waves } from "lucide-react";
import { ScienceNavbar, type ScienceNavItem } from "../_shared/ScienceNavbar";
import { ScienceSuiteBar } from "../_shared/ScienceSuiteBar";
import { ScienceCommandPalette, type SciencePaletteItem } from "../_shared/ScienceCommandPalette";
import { readScienceTheme, writeScienceTheme, type ScienceSuiteTheme } from "../_shared/sciencePrefs";
import { MathOverview } from "./_components/MathOverview";
import { LieAlgebraLab } from "./_components/LieAlgebraLab";
import { DifferentialGeometryLab } from "./_components/DifferentialGeometryLab";
import { ComplexZetaLab } from "./_components/ComplexZetaLab";
import { ChaosNumberTheoryLab } from "./_components/ChaosNumberTheoryLab";
import "../_shared/science-suite.css";

export type MathView = "overview" | "lie" | "geometry" | "complex" | "dynamics";

const VALID_VIEWS = new Set<MathView>(["overview", "lie", "geometry", "complex", "dynamics"]);
const THEME_KEY = "science-math-theme-v1";

const NAV_ITEMS: ScienceNavItem<MathView>[] = [
  { id: "overview", label: "Overview", shortLabel: "Home", icon: Compass },
  { id: "lie", label: "Lie Algebras", shortLabel: "Lie", icon: Hexagon },
  { id: "geometry", label: "Diff. Geometry", shortLabel: "Geom", icon: Shapes },
  { id: "complex", label: "Zeta & Conformal", shortLabel: "Zeta", icon: Sparkles },
  { id: "dynamics", label: "Chaos & Modular", shortLabel: "Chaos", icon: Waves },
];

function readInitialView(): MathView {
  if (typeof window === "undefined") return "overview";
  const v = new URLSearchParams(window.location.search).get("view") as MathView | null;
  return v && VALID_VIEWS.has(v) ? v : "overview";
}

export function MathematicsApp() {
  const [activeView, setActiveView] = useState<MathView>(readInitialView);
  const [theme, setTheme] = useState<ScienceSuiteTheme>(() => readScienceTheme(THEME_KEY, "dark"));
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    writeScienceTheme(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (activeView === "overview") params.delete("view");
    else params.set("view", activeView);
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  }, [activeView]);

  useEffect(() => {
    const onPop = () => {
      const v = new URLSearchParams(window.location.search).get("view") as MathView | null;
      setActiveView(v && VALID_VIEWS.has(v) ? v : "overview");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleNavigate = useCallback((view: MathView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const paletteItems = useMemo<SciencePaletteItem[]>(
    () => [
      { id: "math-overview", title: "Mathematics Overview", subtitle: "Studio hub & companion apps/notebooks", group: "Views", action: () => handleNavigate("overview") },
      { id: "math-lie", title: "Lie Algebra Root Systems", subtitle: "A₂, B₂, C₂, G₂ roots, Weyl reflections & irreps", group: "Labs", action: () => handleNavigate("lie") },
      { id: "math-geom", title: "Differential Geometry 3D", subtitle: "Torus, Catenoid–Helicoid Bonnet family & curvature", group: "Labs", action: () => handleNavigate("geometry") },
      { id: "math-complex", title: "Riemann Zeta & Conformal Maps", subtitle: "Critical-line zeros, spiral plot & z²/eᶻ/Joukowsky", group: "Labs", action: () => handleNavigate("complex") },
      { id: "math-dynamics", title: "Chaos & Modular Cardioids", subtitle: "Logistic bifurcation, cobweb, Lyapunov & times tables", group: "Labs", action: () => handleNavigate("dynamics") },
    ],
    [handleNavigate],
  );

  return (
    <div data-theme={theme} className="science-app-root flex min-h-dvh flex-col antialiased">
      <ScienceNavbar
        title="Mathematics"
        subtitle="Lie · Geometry · Zeta · Chaos"
        icon={Atom}
        navItems={NAV_ITEMS}
        activeView={activeView}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenSearch={() => setCommandOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-5 lg:px-6 pt-24 pb-[calc(84px+env(safe-area-inset-bottom))] lg:pb-12">
        {activeView === "overview" && <MathOverview onNavigate={handleNavigate} />}
        {activeView === "lie" && <LieAlgebraLab theme={theme} />}
        {activeView === "geometry" && <DifferentialGeometryLab theme={theme} />}
        {activeView === "complex" && <ComplexZetaLab theme={theme} />}
        {activeView === "dynamics" && <ChaosNumberTheoryLab theme={theme} />}

        <ScienceSuiteBar current="mathematics" className="mt-10" />
      </main>

      <ScienceCommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        title="Mathematics"
        currentAppId="mathematics"
        items={paletteItems}
      />
    </div>
  );
}
