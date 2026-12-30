"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Compass, Cpu, GitBranch, Globe, ShieldCheck, Share2 } from "lucide-react";
import { ScienceNavbar, type ScienceNavItem } from "../_shared/ScienceNavbar";
import { ScienceSuiteBar } from "../_shared/ScienceSuiteBar";
import { ScienceCommandPalette, type SciencePaletteItem } from "../_shared/ScienceCommandPalette";
import { readScienceTheme, writeScienceTheme, type ScienceSuiteTheme } from "../_shared/sciencePrefs";
import { QuantumOverview } from "./_components/QuantumOverview";
import { BlochSphereLab } from "./_components/BlochSphereLab";
import { QuantumCircuitLab } from "./_components/QuantumCircuitLab";
import { EntanglementBellLab } from "./_components/EntanglementBellLab";
import { QuantumErrorCorrectionLab } from "./_components/QuantumErrorCorrectionLab";
import "../_shared/science-suite.css";

export type QuantumView = "overview" | "bloch" | "circuits" | "entanglement" | "qec";

const VALID_VIEWS = new Set<QuantumView>(["overview", "bloch", "circuits", "entanglement", "qec"]);
const THEME_KEY = "science-qis-theme-v1";

const NAV_ITEMS: ScienceNavItem<QuantumView>[] = [
  { id: "overview", label: "Overview", shortLabel: "Home", icon: Compass },
  { id: "bloch", label: "Bloch Sphere", shortLabel: "Bloch", icon: Globe },
  { id: "circuits", label: "Circuit Lab", shortLabel: "Circuits", icon: GitBranch },
  { id: "entanglement", label: "Bell & CHSH", shortLabel: "Bell", icon: Share2 },
  { id: "qec", label: "Error Correction", shortLabel: "QEC", icon: ShieldCheck },
];

function readInitialView(): QuantumView {
  if (typeof window === "undefined") return "overview";
  const v = new URLSearchParams(window.location.search).get("view") as QuantumView | null;
  return v && VALID_VIEWS.has(v) ? v : "overview";
}

export function QuantumInfoApp() {
  const [activeView, setActiveView] = useState<QuantumView>(readInitialView);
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
      const v = new URLSearchParams(window.location.search).get("view") as QuantumView | null;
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

  const handleNavigate = useCallback((view: QuantumView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const paletteItems = useMemo<SciencePaletteItem[]>(
    () => [
      { id: "qis-overview", title: "Quantum Information Overview", subtitle: "Suite hub & core axioms", group: "Views", action: () => handleNavigate("overview") },
      { id: "qis-bloch", title: "3D Bloch Sphere & Decoherence", subtitle: "Gates, θ/φ angles, Kraus noise channels & purity", group: "Labs", action: () => handleNavigate("bloch") },
      { id: "qis-circuits", title: "Quantum Circuit Composer", subtitle: "2–4 qubits, Bell/GHZ/Grover/QFT/Teleportation presets", group: "Labs", action: () => handleNavigate("circuits") },
      { id: "qis-bell", title: "Entanglement & CHSH Bell Test", subtitle: "Tsirelson bound 2√2, Werner noise & Monte Carlo shots", group: "Labs", action: () => handleNavigate("entanglement") },
      { id: "qis-qec", title: "Quantum Error Correction Lab", subtitle: "3-qubit bit/phase flip & distance-3 surface code", group: "Labs", action: () => handleNavigate("qec") },
    ],
    [handleNavigate],
  );

  return (
    <div data-theme={theme} className="science-app-root flex min-h-dvh flex-col antialiased">
      <ScienceNavbar
        title="Quantum Information"
        subtitle="Bloch · Circuits · Bell · QEC"
        icon={Cpu}
        navItems={NAV_ITEMS}
        activeView={activeView}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenSearch={() => setCommandOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-5 lg:px-6 pt-24 pb-[calc(84px+env(safe-area-inset-bottom))] lg:pb-12">
        {activeView === "overview" && <QuantumOverview onNavigate={handleNavigate} />}
        {activeView === "bloch" && <BlochSphereLab theme={theme} />}
        {activeView === "circuits" && <QuantumCircuitLab theme={theme} />}
        {activeView === "entanglement" && <EntanglementBellLab />}
        {activeView === "qec" && <QuantumErrorCorrectionLab />}

        <ScienceSuiteBar current="quantum-information" className="mt-10" />
      </main>

      <ScienceCommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        title="Quantum Information"
        currentAppId="quantum-information"
        items={paletteItems}
      />
    </div>
  );
}
