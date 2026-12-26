"use client";

import { useState, useCallback, useRef, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  X,
  Maximize,
  Minimize,
  Sun,
  Moon,
  Cloud,
  Navigation,
  Compass,
  Layers,
  RotateCw,
  Plus,
  Minus,
  Mountain,
  Search as SearchIcon,
  MapPin,
  Copy,
  Check,
  Globe2,
  Ruler,
  Undo2,
  Trash2,
  Camera,
  Share2,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import SearchPanel from "./SearchPanel";
import ControlPanel, { BOOKMARKS, MAP_STYLES_INFO } from "./ControlPanel";
import type {
  CameraInfo,
  MapStyle,
  CesiumGlobeHandle,
  RulerState,
} from "./CesiumGlobe";
import "./earth-explorer.css";

const CesiumGlobe = dynamic(() => import("./CesiumGlobe"), { ssr: false });

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
}

interface WebkitFullscreenElement extends HTMLDivElement {
  webkitFullscreenElement?: Element | null;
  webkitRequestFullscreen?: () => void;
}

const mobileSubscribe = (cb: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(max-width: 768px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

function useIsMobile() {
  return useSyncExternalStore(
    mobileSubscribe,
    () => window.matchMedia("(max-width: 768px)").matches,
    () => false
  );
}

const tabletSubscribe = (cb: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(min-width: 769px) and (max-width: 1024px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

function useIsTablet() {
  return useSyncExternalStore(
    tabletSubscribe,
    () => window.matchMedia("(min-width: 769px) and (max-width: 1024px)").matches,
    () => false
  );
}

function parseInitialHash(): { lat: number; lon: number; alt: number } | undefined {
  if (typeof window === "undefined") return undefined;
  const raw = window.location.hash.replace(/^#/, "").trim();
  if (!raw) return undefined;
  const parts = raw.split(",");
  if (parts.length < 2) return undefined;
  const lat = parseFloat(parts[0]);
  const lon = parseFloat(parts[1]);
  const alt = parts[2] ? parseFloat(parts[2]) : 1500000;
  if (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Number.isFinite(alt) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    alt >= 100
  ) {
    return { lat, lon, alt };
  }
  return undefined;
}

function formatUtcLabel(offsetHours: number): string {
  const d = new Date(Date.now() + offsetHours * 3600_000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const sign = offsetHours > 0 ? "+" : "";
  return `${hh}:${mm} UTC (${sign}${offsetHours.toFixed(1)}h)`;
}

/* Reusable Mobile Sheet with Swipe-Down Dismiss on Handle */
function MobileSheet({
  className = "",
  onClose,
  children,
}: {
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current == null) return;
    const dy = e.touches[0].clientY - startYRef.current;
    if (dy > 0) setDragY(dy);
  };
  const onTouchEnd = () => {
    if (dragY > 65) {
      onClose();
    }
    setDragY(0);
    startYRef.current = null;
  };

  return (
    <motion.div
      className={`ee-mob-sheet ${className}`}
      initial={{ y: "100%" }}
      animate={{ y: dragY }}
      exit={{ y: "100%" }}
      transition={
        dragY > 0
          ? { duration: 0 }
          : { type: "spring", damping: 26, stiffness: 280 }
      }
    >
      <div
        className="ee-mob-sheet-grab"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <div className="ee-mob-sheet-handle" style={{ marginBottom: 0 }} />
      </div>
      {children}
    </motion.div>
  );
}

export default function EarthExplorer() {
  const [initialView] = useState<{ lat: number; lon: number; alt: number } | undefined>(
    () => parseInitialHash()
  );

  const [ready, setReady] = useState(false);
  const [camera, setCamera] = useState<CameraInfo>(() => ({
    lat: initialView?.lat ?? 31.9,
    lon: initialView?.lon ?? 35.2,
    alt: initialView?.alt ?? 15000000,
    heading: 0,
    pitch: -90,
  }));
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lon: number;
    alt?: number;
    name?: string;
  } | null>(null);

  /* Visual toggles */
  const [enableLighting, setEnableLighting] = useState(false);
  const [solarTimeOffsetHours, setSolarTimeOffsetHours] = useState(0);
  const [enableAtmosphere, setEnableAtmosphere] = useState(true);
  const [enableAutoRotate, setEnableAutoRotate] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [mapStyle, setMapStyle] = useState<MapStyle>("satellite");

  /* Geodesic ruler state */
  const [rulerActive, setRulerActive] = useState(false);
  const [rulerState, setRulerState] = useState<RulerState>({ points: [], totalKm: 0 });

  /* Tapped coordinates card (explicit Copy button, no clipboard spam) */
  const [tappedCoord, setTappedCoord] = useState<{ lat: number; lon: number } | null>(
    null
  );

  /* UI feedback & drawer states */
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  /* Tablet drawers (collapsed by default on 769-1024px) */
  const [tabletSearchOpen, setTabletSearchOpen] = useState(false);
  const [tabletControlOpen, setTabletControlOpen] = useState(false);

  /* Mobile drawers */
  const [activeMobileDrawer, setActiveMobileDrawer] = useState<
    "search" | "bookmarks" | "layers" | "telemetry" | null
  >(null);
  const [activeBookmarkCategory, setActiveBookmarkCategory] = useState<string>("Palestine");

  const rootRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<CesiumGlobeHandle>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const handleCameraChange = useCallback((info: CameraInfo) => {
    setCamera(info);
  }, []);

  const handleReady = useCallback(() => {
    setReady(true);
  }, []);

  const handleFlyTo = useCallback(
    (lat: number, lon: number, alt?: number, name?: string) => {
      setFlyTarget({ lat, lon, alt: alt ?? 120000, name });
      setActiveMobileDrawer(null);
      setTabletSearchOpen(false);
    },
    []
  );

  const handleSearchSelect = useCallback(
    (lat: number, lon: number, name: string) => {
      handleFlyTo(lat, lon, 100000, name);
      setActiveMobileDrawer(null);
      setTabletSearchOpen(false);
    },
    [handleFlyTo]
  );

  // Surface tap opens explicit toast card instead of overwriting clipboard
  const handleSurfaceTap = useCallback((lat: number, lon: number) => {
    setTappedCoord({ lat, lon });
    setCopiedCoords(false);
  }, []);

  const handleCopyExplicitCoords = useCallback(
    (lat: number, lon: number) => {
      const text = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
      navigator.clipboard?.writeText(text).catch(() => {});
      setCopiedCoords(true);
      showToast(`Copied: ${text}`);
      setTimeout(() => setCopiedCoords(false), 1800);
    },
    [showToast]
  );

  const handleSnapshot = useCallback(async () => {
    const ok = await globeRef.current?.captureSnapshot();
    showToast(ok ? "Saved PNG snapshot" : "Snapshot unavailable");
  }, [showToast]);

  const handleShareLink = useCallback(() => {
    const hash = `#${camera.lat.toFixed(4)},${camera.lon.toFixed(4)},${Math.round(camera.alt)}`;
    try {
      window.history.replaceState(null, "", hash);
    } catch {
      // ignore
    }
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    showToast("Share link copied to clipboard");
  }, [camera, showToast]);

  const handleToggleRuler = useCallback(() => {
    setRulerActive((prev) => {
      const next = !prev;
      if (next) {
        setTappedCoord(null);
        showToast("Ruler mode: tap globe points to measure");
      }
      return next;
    });
  }, [showToast]);

  const handleResetView = useCallback(() => {
    setFlyTarget({ lat: 31.9, lon: 35.2, alt: 15000000, name: "Palestine" });
    setActiveMobileDrawer(null);
  }, []);

  const handleResetNorth = useCallback(() => {
    globeRef.current?.resetNorth();
    showToast("Heading reset to True North");
  }, [showToast]);

  const handleToggleTilt = useCallback(() => {
    globeRef.current?.toggleTilt();
  }, []);

  const handleZoomIn = useCallback(() => {
    globeRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    globeRef.current?.zoomOut();
  }, []);

  const handleToggleLighting = useCallback(() => {
    setEnableLighting((v) => !v);
  }, []);
  const handleToggleAtmosphere = useCallback(() => {
    setEnableAtmosphere((v) => !v);
  }, []);
  const handleToggleAutoRotate = useCallback(() => {
    setEnableAutoRotate((v) => !v);
  }, []);
  const handleToggleLabels = useCallback(() => {
    setShowLabels((v) => !v);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const rootEl = rootRef.current as WebkitFullscreenElement | null;
    if (!rootEl) return;
    const doc = document as WebkitFullscreenDocument;

    if (!document.fullscreenElement && !rootEl.webkitFullscreenElement) {
      if (rootEl.requestFullscreen) {
        rootEl.requestFullscreen().catch(() => setIsFullscreen(true));
        setIsFullscreen(true);
      } else if (rootEl.webkitRequestFullscreen) {
        rootEl.webkitRequestFullscreen();
        setIsFullscreen(true);
      } else {
        setIsFullscreen(true);
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      }
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.add("focus-viewport-lock");
    return () => {
      document.documentElement.classList.remove("focus-viewport-lock");
    };
  }, []);

  useEffect(() => {
    const doc = document as WebkitFullscreenDocument;
    const onFsChange = () => {
      const isFs = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(isFs);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  const currentStyleMeta =
    MAP_STYLES_INFO.find((s) => s.id === mapStyle) || MAP_STYLES_INFO[0];

  const categories = ["Palestine", "Holy Sites", "Capitals", "Wonders"];
  const filteredBookmarks = BOOKMARKS.filter(
    (b) => b.category === activeBookmarkCategory
  );

  const totalKm = rulerState.totalKm;
  const totalMi = totalKm * 0.621371;
  const totalNm = totalKm * 0.539957;

  return (
    <div
      ref={rootRef}
      className={`earth-explorer-root ${isFullscreen ? "ee-fullscreen-active" : ""}`}
    >
      {/* Loading Screen */}
      <AnimatePresence>
        {!ready && (
          <motion.div
            className="ee-loading"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="ee-loading-globe" />
            <div className="ee-loading-text">Initializing Earth Explorer</div>
            <div className="ee-loading-bar">
              <div className="ee-loading-bar-fill" />
            </div>
            <div
              style={{
                marginTop: 12,
                fontSize: "0.65rem",
                fontFamily: '"JetBrains Mono", monospace',
                color: "rgba(248,249,250,0.4)",
                textAlign: "center",
                padding: "0 20px",
              }}
            >
              Loading High-Res Open Source Satellite &amp; Vector Map Tiles...
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3D Globe */}
      <CesiumGlobe
        ref={globeRef}
        onCameraChange={handleCameraChange}
        onReady={handleReady}
        onSurfaceTap={handleSurfaceTap}
        onRulerChange={setRulerState}
        rulerActive={rulerActive}
        initialView={initialView}
        flyToTarget={flyTarget}
        enableLighting={enableLighting}
        solarTimeOffsetHours={solarTimeOffsetHours}
        enableAtmosphere={enableAtmosphere}
        enableAutoRotate={enableAutoRotate}
        showLabels={showLabels}
        mapStyle={mapStyle}
      />

      {/* Geodesic Distance Ruler HUD (visible on all screens when active or has points) */}
      <AnimatePresence>
        {ready && (rulerActive || rulerState.points.length > 0) && (
          <motion.div
            className="ee-ruler-hud"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
          >
            <Ruler size={14} className="text-amber-300 shrink-0" />
            <span className="font-semibold">
              {rulerState.points.length < 2
                ? rulerState.points.length === 0
                  ? "Tap 2+ points on globe"
                  : "Tap next point..."
                : `${totalKm >= 10 ? totalKm.toFixed(1) : totalKm.toFixed(2)} km • ${
                    totalMi >= 10 ? totalMi.toFixed(1) : totalMi.toFixed(2)
                  } mi • ${totalNm >= 10 ? totalNm.toFixed(1) : totalNm.toFixed(2)} nm`}
            </span>
            <span className="text-amber-200/60">({rulerState.points.length} pts)</span>
            <button
              type="button"
              onClick={() => globeRef.current?.undoRulerPoint()}
              disabled={rulerState.points.length === 0}
              className="ee-ruler-btn"
              title="Undo last point"
            >
              <Undo2 size={12} />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() => globeRef.current?.clearRuler()}
              disabled={rulerState.points.length === 0}
              className="ee-ruler-btn"
              title="Clear path"
            >
              <Trash2 size={12} />
              <span>Clear</span>
            </button>
            <button
              type="button"
              onClick={() => setRulerActive(false)}
              className="ee-ruler-btn"
              title="Exit ruler mode"
              aria-label="Close ruler mode"
            >
              <X size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop & Tablet Overlay Panels */}
      {ready && !isMobile && (
        <>
          {/* Top Left: Search (always open on desktop, drawer toggle on tablet) */}
          <div className="ee-search-wrapper">
            <Link
              href="/apps"
              title="Back to Apps"
              aria-label="Back to Apps"
              className="ee-panel flex items-center justify-center w-10 h-10 shrink-0 text-white/80 hover:text-[#00c3f5] transition-colors"
            >
              <ArrowLeft size={16} />
            </Link>

            {isTablet ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTabletSearchOpen((v) => !v);
                    setTabletControlOpen(false);
                  }}
                  className={`ee-tablet-toggle ${tabletSearchOpen ? "active" : ""}`}
                >
                  <SearchIcon size={14} />
                  <span>Search</span>
                </button>
                {tabletSearchOpen && <SearchPanel onSelect={handleSearchSelect} />}
              </div>
            ) : (
              <SearchPanel onSelect={handleSearchSelect} />
            )}
          </div>

          {/* Top Right: Control Panel (always open on desktop, drawer toggle on tablet) */}
          <div className="ee-control-wrapper">
            {isTablet ? (
              <div className="flex flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTabletControlOpen((v) => !v);
                    setTabletSearchOpen(false);
                  }}
                  className={`ee-tablet-toggle ${tabletControlOpen ? "active" : ""}`}
                >
                  <SlidersHorizontal size={14} />
                  <span>Controls</span>
                </button>
                {tabletControlOpen && (
                  <ControlPanel
                    camera={camera}
                    mapStyle={mapStyle}
                    onMapStyleChange={setMapStyle}
                    enableLighting={enableLighting}
                    onToggleLighting={handleToggleLighting}
                    solarTimeOffsetHours={solarTimeOffsetHours}
                    onSolarTimeOffsetChange={setSolarTimeOffsetHours}
                    enableAtmosphere={enableAtmosphere}
                    onToggleAtmosphere={handleToggleAtmosphere}
                    enableAutoRotate={enableAutoRotate}
                    onToggleAutoRotate={handleToggleAutoRotate}
                    showLabels={showLabels}
                    onToggleLabels={handleToggleLabels}
                    rulerActive={rulerActive}
                    onToggleRuler={handleToggleRuler}
                    onSnapshot={handleSnapshot}
                    onShareLink={handleShareLink}
                    onFlyTo={handleFlyTo}
                    onResetView={handleResetView}
                    onResetNorth={handleResetNorth}
                    onToggleTilt={handleToggleTilt}
                    onZoomIn={handleZoomIn}
                    onZoomOut={handleZoomOut}
                    isFullscreen={isFullscreen}
                    onToggleFullscreen={handleToggleFullscreen}
                  />
                )}
              </div>
            ) : (
              <ControlPanel
                camera={camera}
                mapStyle={mapStyle}
                onMapStyleChange={setMapStyle}
                enableLighting={enableLighting}
                onToggleLighting={handleToggleLighting}
                solarTimeOffsetHours={solarTimeOffsetHours}
                onSolarTimeOffsetChange={setSolarTimeOffsetHours}
                enableAtmosphere={enableAtmosphere}
                onToggleAtmosphere={handleToggleAtmosphere}
                enableAutoRotate={enableAutoRotate}
                onToggleAutoRotate={handleToggleAutoRotate}
                showLabels={showLabels}
                onToggleLabels={handleToggleLabels}
                rulerActive={rulerActive}
                onToggleRuler={handleToggleRuler}
                onSnapshot={handleSnapshot}
                onShareLink={handleShareLink}
                onFlyTo={handleFlyTo}
                onResetView={handleResetView}
                onResetNorth={handleResetNorth}
                onToggleTilt={handleToggleTilt}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
              />
            )}
          </div>

          {/* Bottom branding (Desktop/Tablet) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="ee-branding"
          >
            <Globe2 size={13} style={{ color: "#00c3f5" }} />
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: 600,
                letterSpacing: "0.05em",
                fontFamily: '"JetBrains Mono", monospace',
                color: "rgba(248,249,250,0.75)",
              }}
            >
              Earth Explorer
            </span>
            <span style={{ fontSize: "0.6rem", color: "rgba(248,249,250,0.2)" }}>|</span>
            <span
              style={{
                fontSize: "0.6rem",
                fontFamily: '"JetBrains Mono", monospace',
                color: "rgba(0,195,245,0.8)",
              }}
            >
              {currentStyleMeta.label}
            </span>
            <span style={{ fontSize: "0.6rem", color: "rgba(248,249,250,0.2)" }}>|</span>
            <span
              style={{
                fontSize: "0.55rem",
                fontFamily: '"JetBrains Mono", monospace',
                color: "rgba(248,249,250,0.45)",
              }}
            >
              {rulerActive ? "Ruler active" : "Tap globe to inspect coords"}
            </span>
          </motion.div>
        </>
      )}

      {/* ================================================================ */}
      {/* MOBILE INTERFACE                                                 */}
      {/* ================================================================ */}
      {ready && isMobile && (
        <>
          {/* 1. Mobile Top Floating Bar */}
          <div className="ee-mob-top-bar">
            <Link
              href="/apps"
              className="ee-mob-icon-btn"
              title="Back to Apps"
              aria-label="Back to Apps"
            >
              <ArrowLeft size={16} />
            </Link>

            <button
              className="ee-mob-search-pill"
              onClick={() => setActiveMobileDrawer("search")}
              aria-label="Search places or coordinates"
            >
              <SearchIcon size={15} style={{ color: "#00c3f5", flexShrink: 0 }} />
              <span className="ee-mob-search-text">Search place or coords...</span>
            </button>

            <button
              className="ee-mob-layer-pill"
              onClick={() => setActiveMobileDrawer("layers")}
              aria-label="Change map layer"
            >
              <span>{currentStyleMeta.icon}</span>
              <span className="ee-mob-layer-name">{currentStyleMeta.label}</span>
            </button>

            <button
              className="ee-mob-icon-btn"
              onClick={handleToggleFullscreen}
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
            </button>
          </div>

          {/* 2. Mobile Ergonomic Right Floating Stack */}
          <div className="ee-mob-right-stack">
            <button
              className="ee-mob-action-btn"
              onClick={handleZoomIn}
              aria-label="Zoom In"
            >
              <Plus size={18} />
            </button>

            <button
              className="ee-mob-action-btn"
              onClick={handleZoomOut}
              aria-label="Zoom Out"
            >
              <Minus size={18} />
            </button>

            <button
              className="ee-mob-action-btn"
              onClick={handleResetNorth}
              aria-label="Reset to North"
            >
              <Compass
                size={18}
                style={{
                  color: "#00c3f5",
                  transform: `rotate(${-camera.heading}deg)`,
                  transition: "transform 0.2s ease",
                }}
              />
            </button>

            <button
              className={`ee-mob-action-btn ${camera.pitch > -80 ? "active" : ""}`}
              onClick={handleToggleTilt}
              aria-label="Toggle 3D Tilt"
            >
              <Mountain size={17} />
            </button>

            <button
              className={`ee-mob-action-btn ${rulerActive ? "active" : ""}`}
              onClick={handleToggleRuler}
              aria-label="Geodesic Distance Ruler"
            >
              <Ruler size={17} />
            </button>

            <button
              className={`ee-mob-action-btn ${enableAutoRotate ? "active" : ""}`}
              onClick={handleToggleAutoRotate}
              aria-label="Auto Rotate Globe"
            >
              <RotateCw size={16} />
            </button>
          </div>

          {/* 3. Mobile Bottom Dock */}
          <div className="ee-mob-bottom-dock">
            <button
              className="ee-mob-dock-btn"
              onClick={handleResetView}
              aria-label="Reset to Home"
            >
              <span className="ee-mob-dock-icon">🇵🇸</span>
              <span className="ee-mob-dock-label">Home</span>
            </button>

            <button
              className={`ee-mob-dock-btn ${activeMobileDrawer === "bookmarks" ? "active" : ""}`}
              onClick={() =>
                setActiveMobileDrawer((curr) =>
                  curr === "bookmarks" ? null : "bookmarks"
                )
              }
              aria-label="Open Bookmarks"
            >
              <Navigation size={18} className="ee-mob-dock-icon" />
              <span className="ee-mob-dock-label">Bookmarks</span>
            </button>

            <button
              className={`ee-mob-dock-btn ${activeMobileDrawer === "layers" ? "active" : ""}`}
              onClick={() =>
                setActiveMobileDrawer((curr) => (curr === "layers" ? null : "layers"))
              }
              aria-label="Open Layers"
            >
              <Layers size={18} className="ee-mob-dock-icon" />
              <span className="ee-mob-dock-label">Layers</span>
            </button>

            <button
              className={`ee-mob-dock-btn ${activeMobileDrawer === "telemetry" ? "active" : ""}`}
              onClick={() =>
                setActiveMobileDrawer((curr) =>
                  curr === "telemetry" ? null : "telemetry"
                )
              }
              aria-label="Open HUD Info"
            >
              <MapPin size={18} className="ee-mob-dock-icon" />
              <span className="ee-mob-dock-label">Coords</span>
            </button>
          </div>

          {/* 4. Backdrop Overlay */}
          <AnimatePresence>
            {activeMobileDrawer && (
              <motion.div
                className="ee-mob-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setActiveMobileDrawer(null)}
              />
            )}
          </AnimatePresence>

          {/* 5. Mobile Slide-Up Sheets with Swipe-Down Dismiss */}
          <AnimatePresence>
            {activeMobileDrawer === "search" && (
              <MobileSheet
                className="ee-mob-sheet-search"
                onClose={() => setActiveMobileDrawer(null)}
              >
                <div className="ee-mob-sheet-header">
                  <div className="ee-mob-sheet-title">
                    <SearchIcon size={16} style={{ color: "#00c3f5" }} />
                    <span>Search Global Locations</span>
                  </div>
                  <button
                    className="ee-mob-sheet-close"
                    onClick={() => setActiveMobileDrawer(null)}
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="ee-mob-sheet-content">
                  <SearchPanel
                    onSelect={handleSearchSelect}
                    isMobileModal={true}
                    onCloseMobile={() => setActiveMobileDrawer(null)}
                  />
                </div>
              </MobileSheet>
            )}

            {activeMobileDrawer === "bookmarks" && (
              <MobileSheet onClose={() => setActiveMobileDrawer(null)}>
                <div className="ee-mob-sheet-header">
                  <div className="ee-mob-sheet-title">
                    <Navigation size={16} style={{ color: "#9333ea" }} />
                    <span>World Landmarks &amp; Places</span>
                  </div>
                  <button
                    className="ee-mob-sheet-close"
                    onClick={() => setActiveMobileDrawer(null)}
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="ee-mob-category-tabs">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      className={`ee-mob-tab-btn ${activeBookmarkCategory === cat ? "active" : ""}`}
                      onClick={() => setActiveBookmarkCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="ee-mob-bookmark-grid">
                  {filteredBookmarks.map((b) => (
                    <button
                      key={b.name}
                      className="ee-mob-bookmark-card"
                      onClick={() => handleFlyTo(b.lat, b.lon, b.alt, b.name)}
                    >
                      <span className="ee-mob-bm-emoji">{b.emoji}</span>
                      <div className="ee-mob-bm-info">
                        <span className="ee-mob-bm-name">{b.name}</span>
                        <span className="ee-mob-bm-coords">
                          {b.lat.toFixed(2)}°, {b.lon.toFixed(2)}°
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </MobileSheet>
            )}

            {activeMobileDrawer === "layers" && (
              <MobileSheet onClose={() => setActiveMobileDrawer(null)}>
                <div className="ee-mob-sheet-header">
                  <div className="ee-mob-sheet-title">
                    <Layers size={16} style={{ color: "#00c3f5" }} />
                    <span>Imagery Layers &amp; Atmosphere</span>
                  </div>
                  <button
                    className="ee-mob-sheet-close"
                    onClick={() => setActiveMobileDrawer(null)}
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="ee-mob-layers-grid">
                  {MAP_STYLES_INFO.map((style) => {
                    const isSelected = mapStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        className={`ee-mob-layer-card ${isSelected ? "active" : ""}`}
                        onClick={() => {
                          setMapStyle(style.id);
                          showToast(`Layer: ${style.label}`);
                        }}
                      >
                        <div className="ee-mob-layer-header">
                          <span style={{ fontSize: "1.2rem" }}>{style.icon}</span>
                          {isSelected && (
                            <span className="ee-mob-check-badge">
                              <Check size={12} />
                            </span>
                          )}
                        </div>
                        <div className="ee-mob-layer-title">{style.label}</div>
                        <div className="ee-mob-layer-source">{style.tag}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="ee-divider" style={{ margin: "14px 0 10px" }} />
                <div className="ee-mob-switches-row">
                  <button
                    className={`ee-mob-switch-btn ${showLabels ? "active" : ""}`}
                    onClick={() => {
                      handleToggleLabels();
                      showToast(showLabels ? "Labels hidden" : "Labels overlay active");
                    }}
                  >
                    <MapPin size={15} />
                    <span>Borders</span>
                  </button>

                  <button
                    className={`ee-mob-switch-btn ${enableAtmosphere ? "active" : ""}`}
                    onClick={handleToggleAtmosphere}
                  >
                    <Cloud size={15} />
                    <span>Glow</span>
                  </button>

                  <button
                    className={`ee-mob-switch-btn ${enableLighting ? "active" : ""}`}
                    onClick={handleToggleLighting}
                  >
                    {enableLighting ? <Moon size={15} /> : <Sun size={15} />}
                    <span>Sun</span>
                  </button>
                </div>

                {enableLighting && (
                  <div className="mt-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-amber-300">
                      <span>Solar Terminator</span>
                      <button
                        type="button"
                        onClick={() => setSolarTimeOffsetHours(0)}
                        className="flex items-center gap-1 text-white/70"
                      >
                        <RotateCcw size={11} />
                        <span>Live</span>
                      </button>
                    </div>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={solarTimeOffsetHours}
                      onChange={(e) =>
                        setSolarTimeOffsetHours(parseFloat(e.target.value))
                      }
                      className="w-full accent-amber-400"
                    />
                    <div className="text-center text-[10px] font-mono text-amber-200/90">
                      {formatUtcLabel(solarTimeOffsetHours)}
                    </div>
                  </div>
                )}
              </MobileSheet>
            )}

            {activeMobileDrawer === "telemetry" && (
              <MobileSheet onClose={() => setActiveMobileDrawer(null)}>
                <div className="ee-mob-sheet-header">
                  <div className="ee-mob-sheet-title">
                    <MapPin size={16} style={{ color: "#00c3f5" }} />
                    <span>Orbital Telemetry &amp; Export</span>
                  </div>
                  <button
                    className="ee-mob-sheet-close"
                    onClick={() => setActiveMobileDrawer(null)}
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="ee-info-grid" style={{ gap: "8px", marginBottom: "12px" }}>
                  <div className="ee-info-item">
                    <span className="ee-info-label">Latitude</span>
                    <span className="ee-info-value">
                      {Math.abs(camera.lat).toFixed(4)}°{camera.lat >= 0 ? "N" : "S"}
                    </span>
                  </div>
                  <div className="ee-info-item">
                    <span className="ee-info-label">Longitude</span>
                    <span className="ee-info-value">
                      {Math.abs(camera.lon).toFixed(4)}°{camera.lon >= 0 ? "E" : "W"}
                    </span>
                  </div>
                  <div className="ee-info-item">
                    <span className="ee-info-label">Altitude</span>
                    <span className="ee-info-value">
                      {camera.alt > 1e6
                        ? `${(camera.alt / 1e6).toFixed(2)}M m`
                        : camera.alt > 1000
                        ? `${(camera.alt / 1000).toFixed(1)} km`
                        : `${camera.alt.toFixed(0)} m`}
                    </span>
                  </div>
                  <div className="ee-info-item">
                    <span className="ee-info-label">Heading / Tilt</span>
                    <span className="ee-info-value">
                      {camera.heading.toFixed(0)}° / {Math.round(camera.pitch)}°
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    className="ee-mob-copy-btn"
                    onClick={() => handleCopyExplicitCoords(camera.lat, camera.lon)}
                  >
                    {copiedCoords ? <Check size={16} /> : <Copy size={16} />}
                    <span>
                      {copiedCoords
                        ? "Coordinates Copied!"
                        : `Copy: ${camera.lat.toFixed(5)}, ${camera.lon.toFixed(5)}`}
                    </span>
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="ee-mob-switch-btn"
                      onClick={handleSnapshot}
                    >
                      <Camera size={15} />
                      <span>Save PNG</span>
                    </button>
                    <button
                      type="button"
                      className="ee-mob-switch-btn"
                      onClick={handleShareLink}
                    >
                      <Share2 size={15} />
                      <span>Share Link</span>
                    </button>
                  </div>
                </div>
              </MobileSheet>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Explicit Tapped Coordinate Toast Card (never spams clipboard!) */}
      <AnimatePresence>
        {ready && tappedCoord && !rulerActive && (
          <motion.div
            className="ee-coord-card"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
          >
            <MapPin size={14} className="text-[#00c3f5] shrink-0" />
            <span>
              {tappedCoord.lat.toFixed(5)}°, {tappedCoord.lon.toFixed(5)}°
            </span>
            <button
              type="button"
              className="ee-coord-copy-btn"
              onClick={() =>
                handleCopyExplicitCoords(tappedCoord.lat, tappedCoord.lon)
              }
            >
              {copiedCoords ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedCoords ? "Copied" : "Copy coords"}</span>
            </button>
            <button
              type="button"
              onClick={() => setTappedCoord(null)}
              className="text-white/50 hover:text-white p-1"
              aria-label="Dismiss coordinate card"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Compact Attribution Pill (Desktop & Mobile) */}
      {ready && (
        <div className="ee-attribution-pill" title={`Imagery: ${currentStyleMeta.credit}`}>
          Imagery: {currentStyleMeta.credit}
        </div>
      )}

      {/* Non-blocking Action Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="ee-toast"
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
