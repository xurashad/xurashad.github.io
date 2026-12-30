"use client";

import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type {
  ActiveView,
  DecodedMatrix,
  HeritageSectionId,
  Lang,
  MotifMeta,
  SavedDesign,
  TatreezTheme,
} from "./_app/types/tatreez";
import { useArchiveData } from "./_app/hooks/useArchiveData";
import { Navbar } from "./_app/components/Navbar";
import { Footer } from "./_app/components/Footer";
import { HomeView } from "./_app/components/HomeView";
import { MotifDetailModal } from "./_app/components/MotifDetailModal";
import { CommandPalette } from "./_app/components/CommandPalette";
import "./tatreez.css";

const ArchiveView = lazy(() =>
  import("./_app/components/ArchiveView").then((m) => ({ default: m.ArchiveView })),
);
const StudioView = lazy(() =>
  import("./_app/components/StudioView").then((m) => ({ default: m.StudioView })),
);
const HeritageMapView = lazy(() =>
  import("./_app/components/HeritageMapView").then((m) => ({ default: m.HeritageMapView })),
);
const ThobeVisualizerView = lazy(() =>
  import("./_app/components/ThobeVisualizerView").then((m) => ({ default: m.ThobeVisualizerView })),
);
const HeritageJournalView = lazy(() =>
  import("./_app/components/HeritageJournalView").then((m) => ({ default: m.HeritageJournalView })),
);

const VALID_VIEWS = new Set<ActiveView>([
  "home",
  "archive",
  "studio",
  "map",
  "thobe",
  "heritage",
]);

const THEME_STORAGE_KEY = "tiraz-atelier-theme-v1";
const LANG_STORAGE_KEY = "tiraz-atelier-lang-v1";

import {
  readSuiteLang,
  readSuiteTheme,
  writeSuiteLang,
  writeSuiteTheme,
} from "../_shared/palestinePrefs";

function getInitialTheme(): TatreezTheme {
  return readSuiteTheme(THEME_STORAGE_KEY, "dark");
}

function getInitialLang(): Lang {
  return readSuiteLang(LANG_STORAGE_KEY, "en");
}

function getInitialViewFromLocation(): ActiveView {
  if (typeof window === "undefined") return "home";
  const view = new URLSearchParams(window.location.search).get("view") as ActiveView | null;
  if (view && VALID_VIEWS.has(view)) return view;
  return "home";
}

export function TatreezApp() {
  const {
    catalog,
    taxonomy,
    loading,
    error,
    retry,
    favorites,
    savedDesigns,
    getDecodedMatrix,
    toggleFavorite,
    saveDesign,
    deleteSavedDesign,
  } = useArchiveData();

  const [activeView, setActiveView] = useState<ActiveView>(getInitialViewFromLocation);
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [theme, setTheme] = useState<TatreezTheme>(getInitialTheme);

  const [archiveInitialOrigin, setArchiveInitialOrigin] = useState<string | null>(null);
  const [archiveInitialTheme, setArchiveInitialTheme] = useState<string | null>(null);
  const [archiveInitialCollection, setArchiveInitialCollection] = useState<string | null>(null);
  const [archiveInitialFavs, setArchiveInitialFavs] = useState(false);
  const [archiveIntentKey, setArchiveIntentKey] = useState(0);
  const [heritageInitialSection, setHeritageInitialSection] = useState<HeritageSectionId | null>(null);
  const [heritageInitialLoreQuery, setHeritageInitialLoreQuery] = useState<string | null>(null);
  const [heritageIntentKey, setHeritageIntentKey] = useState(0);

  const [modalMotif, setModalMotif] = useState<MotifMeta | null>(null);
  const [modalPaletteId, setModalPaletteId] = useState("original");
  const [modalClothId, setModalClothId] = useState<string>(() =>
    getInitialTheme() === "dark" ? "black" : "linen",
  );
  const [modalList, setModalList] = useState<MotifMeta[]>([]);

  const [incomingStudio, setIncomingStudio] = useState<{
    titleEn: string;
    titleAr: string;
    matrix: DecodedMatrix;
  } | null>(null);

  const [thobeMotifId, setThobeMotifId] = useState<string | null>(null);
  const [thobeRegionSlug, setThobeRegionSlug] = useState<string | null>(null);
  const [thobeHandoffKey, setThobeHandoffKey] = useState(0);
  const [mapInitialOrigin, setMapInitialOrigin] = useState<string | null>(null);
  const [mapHandoffKey, setMapHandoffKey] = useState(0);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useEffect(() => {
    writeSuiteTheme(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    writeSuiteLang(LANG_STORAGE_KEY, lang);
  }, [lang]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  // Keep URL query param synced without bare useSearchParams (static-export safe)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (activeView === "home") {
      params.delete("view");
    } else {
      params.set("view", activeView);
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  }, [activeView]);

  // Listen to browser Back/Forward
  useEffect(() => {
    const onPop = () => {
      const view = new URLSearchParams(window.location.search).get("view") as ActiveView | null;
      setActiveView(view && VALID_VIEWS.has(view) ? view : "home");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "k" || e.code === "KeyK")) {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleOpenMotif = useCallback(
    (motif: MotifMeta, palId = "original", clothId?: string, listContext?: MotifMeta[]) => {
      const resolvedCloth = clothId ?? (theme === "dark" ? "black" : "linen");
      setModalMotif(motif);
      setModalPaletteId(palId);
      setModalClothId(resolvedCloth);
      setModalList(listContext && listContext.length > 0 ? listContext : catalog);
    },
    [catalog, theme],
  );

  const modalIdx = modalMotif ? modalList.findIndex((m) => m.id === modalMotif.id) : -1;
  const handlePrevMotif = useCallback(() => {
    if (modalIdx <= 0 || modalList.length === 0) return;
    setModalMotif(modalList[modalIdx - 1]);
  }, [modalIdx, modalList]);

  const handleNextMotif = useCallback(() => {
    if (modalIdx < 0 || modalIdx >= modalList.length - 1) return;
    setModalMotif(modalList[modalIdx + 1]);
  }, [modalIdx, modalList]);

  const handleFilterByOrigin = useCallback((slug: string) => {
    setModalMotif(null);
    setArchiveInitialOrigin(slug);
    setArchiveInitialTheme(null);
    setArchiveInitialCollection(null);
    setArchiveInitialFavs(false);
    setArchiveIntentKey((k) => k + 1);
    setActiveView("archive");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleFilterByTheme = useCallback((slug: string) => {
    setModalMotif(null);
    setArchiveInitialOrigin(null);
    setArchiveInitialTheme(slug);
    setArchiveInitialCollection(null);
    setArchiveInitialFavs(false);
    setArchiveIntentKey((k) => k + 1);
    setActiveView("archive");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenFavorites = useCallback(() => {
    setModalMotif(null);
    setArchiveInitialOrigin(null);
    setArchiveInitialTheme(null);
    setArchiveInitialCollection(null);
    setArchiveInitialFavs(true);
    setArchiveIntentKey((k) => k + 1);
    setActiveView("archive");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenCollection = useCallback((collectionId: string) => {
    setModalMotif(null);
    setArchiveInitialOrigin(null);
    setArchiveInitialTheme(null);
    setArchiveInitialCollection(collectionId);
    setArchiveInitialFavs(false);
    setArchiveIntentKey((k) => k + 1);
    setActiveView("archive");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenHeritage = useCallback((section?: HeritageSectionId, loreQuery?: string) => {
    setHeritageInitialSection(section ?? null);
    setHeritageInitialLoreQuery(loreQuery ?? null);
    setHeritageIntentKey((k) => k + 1);
    setModalMotif(null);
    setActiveView("heritage");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleRemixInStudio = useCallback(
    (motif: MotifMeta, paletteOverride?: string[]) => {
      const dec = getDecodedMatrix(motif.id);
      if (!dec) return;
      setIncomingStudio({
        titleEn: motif.titleEn,
        titleAr: motif.titleAr,
        matrix: {
          rows: dec.rows,
          cols: dec.cols,
          cells: new Uint8Array(dec.cells),
          palette: paletteOverride ? [...paletteOverride] : [...dec.palette],
        },
      });
      setModalMotif(null);
      setActiveView("studio");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [getDecodedMatrix],
  );

  const handlePlaceOnThobe = useCallback((motif: MotifMeta) => {
    setThobeMotifId(motif.id);
    setThobeRegionSlug(null);
    setThobeHandoffKey((k) => k + 1);
    setModalMotif(null);
    setActiveView("thobe");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenRegionThobe = useCallback((slug: string) => {
    setModalMotif(null);
    setThobeRegionSlug(slug);
    setThobeMotifId(null);
    setThobeHandoffKey((k) => k + 1);
    setActiveView("thobe");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenOriginOnMap = useCallback((slug: string) => {
    setModalMotif(null);
    setMapInitialOrigin(slug);
    setMapHandoffKey((k) => k + 1);
    setActiveView("map");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleSendDesignToThobe = useCallback(
    (design: SavedDesign) => {
      saveDesign(design);
      setModalMotif(null);
      setThobeMotifId(`saved:${design.id}`);
      setThobeRegionSlug(null);
      setThobeHandoffKey((k) => k + 1);
      setActiveView("thobe");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [saveDesign],
  );

  const handleNavigate = useCallback((v: ActiveView) => {
    setModalMotif(null);
    if (v === "archive") {
      setArchiveInitialOrigin(null);
      setArchiveInitialTheme(null);
      setArchiveInitialCollection(null);
      setArchiveInitialFavs(false);
      setArchiveIntentKey((k) => k + 1);
    }
    setActiveView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleClearArchiveInitialFilters = useCallback(() => {
    setArchiveInitialOrigin(null);
    setArchiveInitialTheme(null);
    setArchiveInitialCollection(null);
    setArchiveInitialFavs(false);
  }, []);

  const handleConsumeHeritageInitial = useCallback(() => {
    setHeritageInitialSection(null);
    setHeritageInitialLoreQuery(null);
  }, []);

  const handleConsumeMapInitial = useCallback(() => {
    setMapInitialOrigin(null);
  }, []);

  const handleConsumeThobeInitial = useCallback(() => {
    setThobeMotifId(null);
    setThobeRegionSlug(null);
  }, []);

  const modalMatrix = modalMotif ? getDecodedMatrix(modalMotif.id) : null;

  const isDark = theme === "dark";

  const viewFallback = (
    <div className="flex min-h-[55dvh] flex-col items-center justify-center gap-3 px-4 text-center">
      <Loader2
        className={`h-8 w-8 animate-spin ${isDark ? "text-[#F05662]" : "text-[#A8202A]"}`}
      />
      <p
        className={`font-serif text-xl font-bold ${isDark ? "text-[#F5EFE6]" : "text-[#1B1815]"}`}
      >
        {lang === "ar" ? "جاري فتح القسم..." : "Loading Atelier View..."}
      </p>
    </div>
  );

  return (
    <div
      dir={lang === "ar" ? "rtl" : "ltr"}
      lang={lang}
      data-theme={theme}
      className={`tatreez-atelier-root flex min-h-dvh flex-col antialiased ${
        activeView !== "studio"
          ? "pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-0"
          : "pb-[calc(62px+env(safe-area-inset-bottom))] md:pb-0"
      } ${
        isDark
          ? "bg-[#0F0B0A] text-[#F5EFE6] selection:bg-[#E85460]/30 selection:text-[#FFFDF9]"
          : "bg-[#F7F3EC] text-[#1B1815] selection:bg-[#A8202A]/20 selection:text-[#85161F]"
      }`}
    >
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === "en" ? "ar" : "en"))}
        theme={theme}
        onToggleTheme={toggleTheme}
        favoritesCount={favorites.size}
        savedCount={savedDesigns.length}
        onOpenFavorites={handleOpenFavorites}
        onOpenSearch={() => setCommandPaletteOpen(true)}
      />

      <div className="flex-1">
        {loading ? (
          <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
            <Loader2
              className={`h-9 w-9 animate-spin ${isDark ? "text-[#F05662]" : "text-[#A8202A]"}`}
            />
            <div>
              <p
                className={`font-serif text-2xl font-bold ${
                  isDark ? "text-[#F5EFE6]" : "text-[#1B1815]"
                }`}
              >
                {lang === "ar" ? "جاري تحميل أرشيف طراز..." : "Unfolding the Tatreez Archive..."}
              </p>
              <p className={`mt-1 text-sm ${isDark ? "text-[#AA9A88]" : "text-[#6C6257]"}`}>
                {lang === "ar"
                  ? "تحميل مصفوفات الغرز والتصاميم التراثية"
                  : "Loading recolorable stitch matrices & regional palettes"}
              </p>
            </div>
          </div>
        ) : error ? (
          <div
            className={`mx-auto my-20 max-w-lg rounded-3xl border p-8 text-center shadow-sm ${
              isDark
                ? "border-[#E85460]/35 bg-[#1A1412]"
                : "border-[#A8202A]/30 bg-[#FFFDF9]"
            }`}
          >
            <h2
              className={`font-serif text-2xl font-bold ${
                isDark ? "text-[#F05662]" : "text-[#A8202A]"
              }`}
            >
              {lang === "ar" ? "تعذّر تحميل بيانات الأرشيف" : "Archive Data Unavailable"}
            </h2>
            <p className={`mt-2 text-sm ${isDark ? "text-[#D6C9B8]" : "text-[#5C5349]"}`}>
              {error}
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-5 inline-flex items-center justify-center rounded-full bg-[#A8202A] px-5 py-2.5 text-sm font-semibold text-[#FFFDF9] transition hover:bg-[#85161F]"
            >
              {lang === "ar" ? "إعادة المحاولة" : "Retry Loading"}
            </button>
          </div>
        ) : activeView === "home" ? (
          <HomeView
            lang={lang}
            theme={theme}
            catalog={catalog}
            taxonomy={taxonomy}
            getDecodedMatrix={getDecodedMatrix}
            onNavigate={handleNavigate}
            onFilterByOrigin={handleFilterByOrigin}
            onFilterByTheme={handleFilterByTheme}
            onOpenMotif={handleOpenMotif}
            onOpenHeritageSection={handleOpenHeritage}
            onOpenCollection={handleOpenCollection}
            onOpenOriginOnMap={handleOpenOriginOnMap}
          />
        ) : (
          <Suspense fallback={viewFallback}>
            {activeView === "archive" ? (
              <ArchiveView
                key={`archive-${archiveIntentKey}`}
                lang={lang}
                theme={theme}
                catalog={catalog}
                taxonomy={taxonomy}
                getDecodedMatrix={getDecodedMatrix}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onOpenMotif={handleOpenMotif}
                onRemixInStudio={handleRemixInStudio}
                initialOrigin={archiveInitialOrigin}
                initialTheme={archiveInitialTheme}
                initialCollection={archiveInitialCollection}
                initialFavoritesOnly={archiveInitialFavs}
                onClearInitialFilters={handleClearArchiveInitialFilters}
                onOpenOriginOnMap={handleOpenOriginOnMap}
              />
            ) : activeView === "studio" ? (
              <StudioView
                lang={lang}
                theme={theme}
                catalog={catalog}
                getDecodedMatrix={getDecodedMatrix}
                savedDesigns={savedDesigns}
                onSaveDesign={saveDesign}
                onDeleteDesign={deleteSavedDesign}
                incomingMatrix={incomingStudio}
                onConsumeIncoming={() => setIncomingStudio(null)}
                onSendDesignToThobe={handleSendDesignToThobe}
              />
            ) : activeView === "map" ? (
              <HeritageMapView
                key={`map-${mapHandoffKey}`}
                lang={lang}
                theme={theme}
                catalog={catalog}
                taxonomy={taxonomy}
                getDecodedMatrix={getDecodedMatrix}
                onOpenMotif={handleOpenMotif}
                onFilterByOrigin={handleFilterByOrigin}
                onRemixInStudio={handleRemixInStudio}
                onOpenRegionThobe={handleOpenRegionThobe}
                initialOrigin={mapInitialOrigin}
                onConsumeInitialOrigin={handleConsumeMapInitial}
              />
            ) : activeView === "heritage" ? (
              <HeritageJournalView
                key={`heritage-${heritageIntentKey}`}
                lang={lang}
                theme={theme}
                catalog={catalog}
                getDecodedMatrix={getDecodedMatrix}
                initialSection={heritageInitialSection}
                initialLoreQuery={heritageInitialLoreQuery}
                onConsumeInitialSection={handleConsumeHeritageInitial}
                onOpenMotif={handleOpenMotif}
                onFilterByOrigin={handleFilterByOrigin}
                onFilterByTheme={handleFilterByTheme}
                onNavigate={handleNavigate}
              />
            ) : (
              <ThobeVisualizerView
                key={`thobe-${thobeHandoffKey}`}
                lang={lang}
                theme={theme}
                catalog={catalog}
                savedDesigns={savedDesigns}
                getDecodedMatrix={getDecodedMatrix}
                initialQobbaMotifId={thobeMotifId}
                initialRegionSlug={thobeRegionSlug}
                onConsumeInitial={handleConsumeThobeInitial}
              />
            )}
          </Suspense>
        )}
      </div>

      {activeView !== "studio" && <Footer lang={lang} totalMotifs={catalog.length} theme={theme} />}

      <MotifDetailModal
        motif={modalMotif}
        matrix={modalMatrix}
        lang={lang}
        initialPaletteId={modalPaletteId}
        initialClothId={modalClothId}
        isFavorite={modalMotif ? favorites.has(modalMotif.id) : false}
        onToggleFavorite={toggleFavorite}
        onClose={() => setModalMotif(null)}
        onPrevMotif={modalIdx > 0 ? handlePrevMotif : undefined}
        onNextMotif={modalIdx >= 0 && modalIdx < modalList.length - 1 ? handleNextMotif : undefined}
        listPosition={modalIdx >= 0 ? `${modalIdx + 1} / ${modalList.length}` : null}
        onRemixInStudio={handleRemixInStudio}
        onPlaceOnThobe={handlePlaceOnThobe}
        onOpenHeritageSection={handleOpenHeritage}
        catalog={catalog}
        getDecodedMatrix={getDecodedMatrix}
        onSelectRelatedMotif={(m) => {
          const inList = modalList.some((item) => item.id === m.id);
          handleOpenMotif(m, modalPaletteId, modalClothId, inList ? modalList : catalog);
        }}
        onOpenOriginOnMap={handleOpenOriginOnMap}
      />

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        lang={lang}
        theme={theme}
        onToggleTheme={toggleTheme}
        catalog={catalog}
        taxonomy={taxonomy}
        onOpenMotif={(m) =>
          handleOpenMotif(m, "original", theme === "dark" ? "black" : "linen", catalog)
        }
        onOpenOriginOnMap={handleOpenOriginOnMap}
        onOpenHeritageSection={handleOpenHeritage}
        onOpenCollection={handleOpenCollection}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
