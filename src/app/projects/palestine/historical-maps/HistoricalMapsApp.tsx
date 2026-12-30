"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  HISTORICAL_MAPS,
  SUB_DISTRICTS_1945,
  type HistoricalMapEntry,
  type MapCollectionSource,
  type MapEraId,
  type MapLang,
} from "./_data/historicalMapsData";
import {
  readSuiteLang,
  readSuiteTheme,
  writeSuiteLang,
  writeSuiteTheme,
} from "../_shared/palestinePrefs";
import { PalestineSuiteBar } from "../_shared/PalestineSuiteBar";
import type { PalestineLocality } from "./_data/palestineGazetteerData";
import { AtlasNavbar, type AtlasTheme, type AtlasView } from "./_components/AtlasNavbar";
import { AtlasCommandPalette } from "./_components/AtlasCommandPalette";
import { AtlasHomeView } from "./_components/AtlasHomeView";
import {
  OpenMapsExplorerView,
  type ExplorerTarget,
} from "./_components/OpenMapsExplorerView";
import { SurveyExplorerView } from "./_components/SurveyExplorerView";
import { ArchiveLibraryView } from "./_components/ArchiveLibraryView";
import { MapCompareStudio } from "./_components/MapCompareStudio";
import { SourcesView } from "./_components/SourcesView";
import { MapInspectorModal } from "./_components/MapInspectorModal";
import "./historical-maps.css";

const VALID_VIEWS = new Set<AtlasView>([
  "home",
  "explorer",
  "sheets",
  "archive",
  "compare",
  "sources",
]);

const THEME_KEY = "al-kharita-theme-v1";
const LANG_KEY = "al-kharita-lang-v1";
const FAVS_KEY = "al-kharita-favs-v1";

function getInitialView(): AtlasView {
  if (typeof window === "undefined") return "home";
  const v = new URLSearchParams(window.location.search).get("view") as AtlasView | null;
  if (v && VALID_VIEWS.has(v)) return v;
  return "home";
}

function getInitialFavs(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(FAVS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.filter((x) => typeof x === "string"));
  } catch {
    // ignore
  }
  return new Set();
}

export function HistoricalMapsApp() {
  const [activeView, setActiveView] = useState<AtlasView>(getInitialView);
  const [lang, setLang] = useState<MapLang>(() => readSuiteLang(LANG_KEY, "en"));
  const [theme, setTheme] = useState<AtlasTheme>(() => readSuiteTheme(THEME_KEY, "dark"));
  const [favorites, setFavorites] = useState<Set<string>>(getInitialFavs);
  const [commandOpen, setCommandOpen] = useState(false);

  const [explorerTarget, setExplorerTarget] = useState<ExplorerTarget | null>(null);
  const [explorerKey, setExplorerKey] = useState(0);

  const [archiveInitialEra, setArchiveInitialEra] = useState<"all" | MapEraId>("all");
  const [archiveInitialCollection, setArchiveInitialCollection] = useState<"all" | MapCollectionSource>("all");
  const [archiveInitialFavsOnly, setArchiveInitialFavsOnly] = useState(false);
  const [archiveKey, setArchiveKey] = useState(0);

  const [compareLeftId, setCompareLeftId] = useState("ptolemy-150");
  const [compareRightId, setCompareRightId] = useState("pef-composite-1880");

  const [inspectedMapId, setInspectedMapId] = useState<string | null>(null);
  const [inspectorList, setInspectorList] = useState<HistoricalMapEntry[]>(HISTORICAL_MAPS);

  const mapsById = useMemo(() => new Map(HISTORICAL_MAPS.map((m) => [m.id, m])), []);

  useEffect(() => {
    writeSuiteTheme(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    writeSuiteLang(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVS_KEY, JSON.stringify(Array.from(favorites)));
    } catch {
      // ignore
    }
  }, [favorites]);

  // Sync ?view= query parameter (static-export safe)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (activeView === "home") params.delete("view");
    else params.set("view", activeView);
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  }, [activeView]);

  // Global Ctrl/Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "k" || e.code === "KeyK")) {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleNavigate = useCallback((v: AtlasView) => {
    setInspectedMapId(null);
    if (v === "archive") {
      setArchiveInitialEra("all");
      setArchiveInitialCollection("all");
      setArchiveInitialFavsOnly(false);
      setArchiveKey((k) => k + 1);
    }
    setActiveView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleInspectMap = useCallback(
    (map: HistoricalMapEntry, contextList?: HistoricalMapEntry[]) => {
      setInspectorList(contextList && contextList.length > 0 ? contextList : HISTORICAL_MAPS);
      setInspectedMapId(map.id);
    },
    [],
  );

  const handleCompareMap = useCallback(
    (map: HistoricalMapEntry) => {
      setCompareLeftId(map.id);
      if (map.id === compareRightId) {
        setCompareRightId(
          map.id === "pef-composite-1880" ? "sop-100k-jerusalem" : "pef-composite-1880",
        );
      }
      setInspectedMapId(null);
      setActiveView("compare");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [compareRightId],
  );

  const handleFlyToExplorer = useCallback((target: ExplorerTarget) => {
    setExplorerTarget(target);
    setExplorerKey((k) => k + 1);
    setInspectedMapId(null);
    setActiveView("explorer");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenEra = useCallback((era: MapEraId) => {
    setArchiveInitialEra(era);
    setArchiveInitialCollection("all");
    setArchiveInitialFavsOnly(false);
    setArchiveKey((k) => k + 1);
    setActiveView("archive");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenFavorites = useCallback(() => {
    setArchiveInitialEra("all");
    setArchiveInitialCollection("all");
    setArchiveInitialFavsOnly(true);
    setArchiveKey((k) => k + 1);
    setActiveView("archive");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleFlyToDistrict = useCallback(
    (districtId: string) => {
      const district = SUB_DISTRICTS_1945.find((d) => d.id === districtId);
      handleFlyToExplorer({
        lat: district?.lat ?? 31.85,
        lon: district?.lon ?? 35.1,
        zoom: 10.2,
        districtId,
        localityId: null,
      });
    },
    [handleFlyToExplorer],
  );

  const handleFlyToLocality = useCallback(
    (loc: PalestineLocality) => {
      handleFlyToExplorer({
        lat: loc.lat,
        lon: loc.lon,
        zoom: 11.4,
        districtId: loc.subDistrictId,
        localityId: loc.id,
      });
    },
    [handleFlyToExplorer],
  );

  const inspectedIndex = inspectedMapId
    ? inspectorList.findIndex((m) => m.id === inspectedMapId)
    : -1;
  const inspectedMap =
    inspectedMapId !== null
      ? inspectorList[inspectedIndex] ?? mapsById.get(inspectedMapId) ?? null
      : null;

  const isAr = lang === "ar";

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      lang={lang}
      data-theme={theme}
      className={`kharita-app-root flex min-h-dvh flex-col antialiased ${
        activeView !== "explorer"
          ? "pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0"
          : "pb-[calc(58px+env(safe-area-inset-bottom))] md:pb-0"
      }`}
    >
      <AtlasNavbar
        activeView={activeView}
        onNavigate={handleNavigate}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === "en" ? "ar" : "en"))}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        favoritesCount={favorites.size}
        onOpenFavorites={handleOpenFavorites}
        onOpenSearch={() => setCommandOpen(true)}
      />

      <main className="flex-1">
        {activeView === "home" && (
          <AtlasHomeView
            lang={lang}
            onNavigate={handleNavigate}
            onInspectMap={(m) => handleInspectMap(m)}
            onCompareMap={handleCompareMap}
            onOpenEra={handleOpenEra}
          />
        )}

        {activeView === "explorer" && (
          <OpenMapsExplorerView
            key={`explorer-${explorerKey}`}
            maps={HISTORICAL_MAPS}
            lang={lang}
            initialTarget={explorerTarget}
            onConsumeTarget={() => setExplorerTarget(null)}
            onInspectMap={(m) => handleInspectMap(m)}
            onCompareMap={handleCompareMap}
          />
        )}

        {activeView === "sheets" && (
          <SurveyExplorerView
            maps={HISTORICAL_MAPS}
            lang={lang}
            onInspectMap={(m) => handleInspectMap(m)}
            onCompareMap={handleCompareMap}
            onFlyToExplorer={handleFlyToExplorer}
          />
        )}

        {activeView === "archive" && (
          <ArchiveLibraryView
            key={`archive-${archiveKey}`}
            lang={lang}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onInspectMap={handleInspectMap}
            onCompareMap={handleCompareMap}
            initialEra={archiveInitialEra}
            initialCollection={archiveInitialCollection}
            initialFavsOnly={archiveInitialFavsOnly}
          />
        )}

        {activeView === "compare" && (
          <div className="kharita-fade-up mx-auto max-w-[1440px] px-3.5 py-7 sm:px-6 sm:py-10 lg:px-8 pb-12">
            <MapCompareStudio
              maps={HISTORICAL_MAPS}
              initialLeftId={compareLeftId}
              initialRightId={compareRightId}
              onChangeLeft={setCompareLeftId}
              onChangeRight={setCompareRightId}
              lang={lang}
              onInspect={(m) => handleInspectMap(m)}
            />
          </div>
        )}

        {activeView === "sources" && <SourcesView lang={lang} />}
      </main>

      {activeView !== "explorer" && (
        <div className="mx-auto w-full max-w-[1440px] px-3.5 pb-6 sm:px-6 lg:px-8">
          <PalestineSuiteBar current="historical-maps" lang={lang} theme={theme} />
        </div>
      )}

      {activeView !== "explorer" && (
        <footer
          className="border-t px-4 py-6 text-center text-xs"
          style={{
            borderColor: "var(--kh-border)",
            background: "var(--kh-surface)",
            color: "var(--kh-muted)",
          }}
        >
          <p className="font-serif text-base font-bold" style={{ color: "var(--kh-ink)" }}>
            Al-Kharita · <span style={{ color: "var(--kh-crimson)" }}>الخريطة</span>
          </p>
          <p className="mt-1">
            {isAr
              ? `${HISTORICAL_MAPS.length} خريطة أرشيفية موثقة (١٥٠ م – ١٩٥٠ م) · ٩٤ مدينة وقرية تاريخية · إحصاءات ١٩٤٥ الرسمية`
              : `${HISTORICAL_MAPS.length} Verified Archival Plates (150 CE – 1950) · 94 Historic Localities · Official April 1945 Village Statistics`}
          </p>
        </footer>
      )}

      {inspectedMap && (
        <MapInspectorModal
          map={inspectedMap}
          lang={lang}
          currentIndex={inspectedIndex >= 0 ? inspectedIndex : 0}
          totalCount={inspectorList.length}
          isFavorite={favorites.has(inspectedMap.id)}
          onToggleFavorite={toggleFavorite}
          onClose={() => setInspectedMapId(null)}
          onPrev={() => {
            const idx = inspectedIndex >= 0 ? inspectedIndex : 0;
            setInspectedMapId(
              inspectorList[(idx - 1 + inspectorList.length) % inspectorList.length].id,
            );
          }}
          onNext={() => {
            const idx = inspectedIndex >= 0 ? inspectedIndex : 0;
            setInspectedMapId(inspectorList[(idx + 1) % inspectorList.length].id);
          }}
          onCompareWith={handleCompareMap}
          commandPaletteOpen={commandOpen}
        />
      )}

      <AtlasCommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        lang={lang}
        onNavigate={handleNavigate}
        onInspectMap={(m) => handleInspectMap(m)}
        onFlyToDistrict={handleFlyToDistrict}
        onFlyToLocality={handleFlyToLocality}
      />
    </div>
  );
}
