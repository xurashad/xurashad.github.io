"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Compass, Flame, Globe2, Orbit } from "lucide-react";
import { ScienceNavbar, type ScienceNavItem } from "../_shared/ScienceNavbar";
import { ScienceSuiteBar } from "../_shared/ScienceSuiteBar";
import { ScienceCommandPalette, type SciencePaletteItem } from "../_shared/ScienceCommandPalette";
import { readScienceTheme, writeScienceTheme, type ScienceSuiteTheme } from "../_shared/sciencePrefs";
import { PhysicsOverview } from "./_components/PhysicsOverview";
import { SpacetimeGeodesicLab } from "./_components/SpacetimeGeodesicLab";
import { FieldTheoryPhaseLab } from "./_components/FieldTheoryPhaseLab";
import { HolographyAdSLab } from "./_components/HolographyAdSLab";
import { ActionSymmetryLab } from "./_components/ActionSymmetryLab";
import { BOOK_PARTS, formatBookPageLabel } from "./_data/bookTocData";
import "../_shared/science-suite.css";

export type PhysicsView = "overview" | "geodesics" | "qft" | "holography" | "action";

const VALID_VIEWS = new Set<PhysicsView>(["overview", "geodesics", "qft", "holography", "action"]);
const THEME_KEY = "science-physics-theme-v1";
const BOOK_STUDIO_URL = "/books/foundations-of-theoretical-physics";

const NAV_ITEMS: ScienceNavItem<PhysicsView>[] = [
  { id: "overview", label: "Overview", shortLabel: "Home", icon: Compass },
  { id: "geodesics", label: "Geodesics", shortLabel: "GR", icon: Orbit },
  { id: "qft", label: "QFT & RG Flow", shortLabel: "QFT/RG", icon: Flame },
  { id: "holography", label: "AdS₃ / CFT₂", shortLabel: "AdS/CFT", icon: Globe2 },
  { id: "action", label: "Action & Noether", shortLabel: "Action", icon: Activity },
];

function readInitialView(): PhysicsView {
  if (typeof window === "undefined") return "overview";
  const v = new URLSearchParams(window.location.search).get("view") as PhysicsView | null;
  return v && VALID_VIEWS.has(v) ? v : "overview";
}

export function TheoreticalPhysicsApp() {
  const router = useRouter();
  const [activeView, setActiveView] = useState<PhysicsView>(readInitialView);
  const [theme, setTheme] = useState<ScienceSuiteTheme>(() => readScienceTheme(THEME_KEY, "dark"));
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    writeScienceTheme(THEME_KEY, theme);
  }, [theme]);

  // Redirect legacy ?view=book links straight into the dedicated Book Studio
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "book") {
      const forward = new URLSearchParams();
      const page = params.get("page");
      const edition = params.get("edition");
      if (page) forward.set("page", page);
      if (edition === "dark" || edition === "light") forward.set("edition", edition);
      const qs = forward.toString();
      router.replace(`${BOOK_STUDIO_URL}${qs ? `?${qs}` : ""}`);
    }
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "book") return;
    if (activeView === "overview") {
      params.delete("view");
      params.delete("page");
      params.delete("edition");
    } else {
      params.set("view", activeView);
      params.delete("page");
      params.delete("edition");
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  }, [activeView]);

  useEffect(() => {
    const onPop = () => {
      const sp = new URLSearchParams(window.location.search);
      const v = sp.get("view") as PhysicsView | null;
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

  const handleNavigate = useCallback((view: PhysicsView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const openBookStudio = useCallback(
    (page = 1) => {
      router.push(page > 1 ? `${BOOK_STUDIO_URL}?page=${page}` : BOOK_STUDIO_URL);
    },
    [router],
  );

  const paletteItems = useMemo<SciencePaletteItem[]>(
    () => [
      { id: "phys-overview", title: "Theoretical Physics Overview", subtitle: "Treatise preview, four labs & companion archives", group: "Views", action: () => handleNavigate("overview") },
      { id: "phys-book", title: "Foundations of Theoretical Physics (Book Studio)", subtitle: "Open the 658-page book in the dedicated Books Studio", group: "Book", keywords: "book pdf treatise textbook read download 658 pages chapters studio", action: () => openBookStudio(1) },
      ...BOOK_PARTS.map((part) => ({
        id: `phys-book-${part.id}`,
        title: `${part.label}: ${part.title}`,
        subtitle: `Open in Book Studio at page ${formatBookPageLabel(part.pdfPage)} (PDF p. ${part.pdfPage})`,
        group: "Book Parts",
        keywords: `book pdf part ${part.label} ${part.title}`,
        action: () => openBookStudio(part.pdfPage),
      })),
      { id: "phys-geo", title: "Schwarzschild Geodesic Lab", subtitle: "Photon bending, perihelion precession & ISCO orbits", group: "Labs", action: () => handleNavigate("geodesics") },
      { id: "phys-qft", title: "QFT Symmetry Breaking & RG Flow", subtitle: "Mexican-hat Higgs potential & SM vs MSSM running", group: "Labs", action: () => handleNavigate("qft") },
      { id: "phys-holo", title: "AdS₃/CFT₂ Holography & BTZ", subtitle: "Ryu-Takayanagi minimal curves & horizon phase transition", group: "Labs", action: () => handleNavigate("holography") },
      { id: "phys-action", title: "Stationary Action & Noether", subtitle: "Variational path deformations & conserved currents", group: "Labs", action: () => handleNavigate("action") },
    ],
    [handleNavigate, openBookStudio],
  );

  return (
    <div data-theme={theme} className="science-app-root flex min-h-dvh flex-col antialiased">
      <ScienceNavbar
        title="Theoretical Physics"
        subtitle="GR · QFT · Holography · Action"
        icon={Orbit}
        navItems={NAV_ITEMS}
        activeView={activeView}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenSearch={() => setCommandOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-5 lg:px-6 pt-24 pb-[calc(84px+env(safe-area-inset-bottom))] lg:pb-12">
        {activeView === "overview" && (
          <PhysicsOverview theme={theme} onNavigate={handleNavigate} />
        )}
        {activeView === "geodesics" && <SpacetimeGeodesicLab theme={theme} />}
        {activeView === "qft" && <FieldTheoryPhaseLab theme={theme} />}
        {activeView === "holography" && <HolographyAdSLab theme={theme} />}
        {activeView === "action" && <ActionSymmetryLab theme={theme} />}

        <ScienceSuiteBar current="theoretical-physics" className="mt-10" />
      </main>

      <ScienceCommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        title="Theoretical Physics"
        currentAppId="theoretical-physics"
        items={paletteItems}
      />
    </div>
  );
}
