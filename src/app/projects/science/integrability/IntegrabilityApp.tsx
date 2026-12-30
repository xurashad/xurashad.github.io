"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Compass, GitFork, Infinity as InfinityIcon, Waves } from "lucide-react";
import { ScienceNavbar, type ScienceNavItem } from "../_shared/ScienceNavbar";
import { ScienceSuiteBar } from "../_shared/ScienceSuiteBar";
import { ScienceCommandPalette, type SciencePaletteItem } from "../_shared/ScienceCommandPalette";
import { readScienceTheme, writeScienceTheme, type ScienceSuiteTheme } from "../_shared/sciencePrefs";
import { IntegrabilityOverview } from "./_components/IntegrabilityOverview";
import { TwistFunctionLab } from "./_components/TwistFunctionLab";
import { LaxYangBaxterLab } from "./_components/LaxYangBaxterLab";
import { SolitonWaveLab } from "./_components/SolitonWaveLab";
import "../_shared/science-suite.css";

export type IntegrabilityView = "overview" | "twist" | "lax" | "solitons";

const VALID_VIEWS = new Set<IntegrabilityView>(["overview", "twist", "lax", "solitons"]);
const THEME_KEY = "science-integrability-theme-v1";

const NAV_ITEMS: ScienceNavItem<IntegrabilityView>[] = [
  { id: "overview", label: "Overview", shortLabel: "Overview", icon: Compass },
  { id: "twist", label: "Twist Functions", shortLabel: "Twist φ(z)", icon: InfinityIcon },
  { id: "lax", label: "Lax & Yang-Baxter", shortLabel: "Lax / YB", icon: GitFork },
  { id: "solitons", label: "Soliton Waves", shortLabel: "Solitons", icon: Waves },
];

function readInitialView(): IntegrabilityView {
  if (typeof window === "undefined") return "overview";
  const v = new URLSearchParams(window.location.search).get("view") as IntegrabilityView | null;
  return v && VALID_VIEWS.has(v) ? v : "overview";
}

export function IntegrabilityApp() {
  const [activeView, setActiveView] = useState<IntegrabilityView>(readInitialView);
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
      const v = new URLSearchParams(window.location.search).get("view") as IntegrabilityView | null;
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

  const handleNavigate = useCallback((view: IntegrabilityView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const paletteItems = useMemo<SciencePaletteItem[]>(
    () => [
      {
        id: "int-overview",
        title: "Integrability Overview",
        subtitle: "Architecture, JHEP 2025 paper & Mathematica notebooks",
        group: "Views",
        keywords: "home overview hub jhep notebooks",
        action: () => handleNavigate("overview"),
      },
      {
        id: "int-twist",
        title: "Twist Function & Spectral Plane",
        subtitle: "Domain coloring of φ(z), zeros, poles, levels & defect sum",
        group: "Labs",
        keywords: "twist phi z pcm wz eta lambda z2 twisted defect sum residues",
        action: () => handleNavigate("twist"),
      },
      {
        id: "int-lax",
        title: "Lax Pair & Yang-Baxter Verifier",
        subtitle: "mCYBE su(2), 8×8 XXX/XXZ QYBE & Toda isospectral flow",
        group: "Labs",
        keywords: "lax pair yang baxter r-matrix mcybe xxz xxx toda eigenvalues",
        action: () => handleNavigate("lax"),
      },
      {
        id: "int-solitons",
        title: "Soliton Wave Laboratory",
        subtitle: "Exact Hirota KdV 2/3-soliton & Sine-Gordon kink/breather collisions",
        group: "Labs",
        keywords: "soliton kdv hirota sine-gordon kink breather collision phase shift",
        action: () => handleNavigate("solitons"),
      },
    ],
    [handleNavigate],
  );

  return (
    <div
      data-theme={theme}
      className="science-app-root flex min-h-dvh flex-col antialiased"
    >
      <ScienceNavbar
        title="Integrability"
        subtitle="Spectral Planes · Lax · Solitons"
        icon={InfinityIcon}
        navItems={NAV_ITEMS}
        activeView={activeView}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenSearch={() => setCommandOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-5 lg:px-6 pt-24 pb-[calc(84px+env(safe-area-inset-bottom))] lg:pb-12">
        {activeView === "overview" && (
          <IntegrabilityOverview onNavigate={handleNavigate} />
        )}
        {activeView === "twist" && <TwistFunctionLab theme={theme} />}
        {activeView === "lax" && <LaxYangBaxterLab theme={theme} />}
        {activeView === "solitons" && <SolitonWaveLab theme={theme} />}

        <ScienceSuiteBar current="integrability" className="mt-10" />
      </main>

      <ScienceCommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        title="Integrability"
        currentAppId="integrability"
        items={paletteItems}
      />
    </div>
  );
}
