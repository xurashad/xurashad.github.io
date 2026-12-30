"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Box,
  Compass,
  Layers,
  MapPin,
  Maximize2,
  Minus,
  Mouse,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  DEAD_SEA_PATHS,
  JORDAN_RIVER_PATHS,
  MAP_BOUNDS,
  MAP_H,
  MAP_W,
  PALESTINE_LAND_PATHS,
  SEA_OF_GALILEE_PATHS,
} from "../../tatreez/_app/data/palestineGeo";
import {
  SUB_DISTRICTS_1945,
  type HistoricalMapEntry,
  type MapLang,
} from "../_data/historicalMapsData";
import {
  PALESTINE_LOCALITIES,
  SUB_DISTRICT_LAND_1945,
  SURVEY_SHEET_INDEX,
  type PalestineLocality,
} from "../_data/palestineGazetteerData";

export interface ExplorerTarget {
  lat: number;
  lon: number;
  zoom: number;
  districtId?: string;
  localityId?: string | null;
  sheetGrid?: "off" | "100k" | "250k";
}

interface OpenMapsExplorerViewProps {
  maps: HistoricalMapEntry[];
  lang: MapLang;
  initialTarget?: ExplorerTarget | null;
  onConsumeTarget?: () => void;
  onInspectMap: (map: HistoricalMapEntry) => void;
  onCompareMap: (map: HistoricalMapEntry) => void;
}

type BaseLayerId =
  | "esri-sat"
  | "esri-relief"
  | "osm"
  | "carto-voyager"
  | "carto-dark"
  | "local-parchment";

type OverlayLayerId =
  | "none"
  | "pom-1940s"
  | "local-parchment"
  | "local-relief"
  | "local-night"
  | "osm";

type CompareMode = "swipe" | "opacity" | "spyglass";
type SheetGridMode = "off" | "100k" | "250k";

const MIN_ZOOM = 6.8;
const MAX_ZOOM = 13.5;
const DEFAULT_CENTER = { lat: 31.95, lon: 35.08 };
const DEFAULT_ZOOM = 7.75;
const SPYGLASS_RADIUS = 112;

const PRIMARY_SUBDISTRICT_IDS = new Set([
  "safad",
  "haifa",
  "nablus",
  "jaffa",
  "jerusalem",
  "gaza",
  "hebron",
  "beersheba",
]);

const QUICK_FLY = [
  { id: "all", labelEn: "Full Palestine", labelAr: "فلسطين كاملة", lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon, zoom: DEFAULT_ZOOM, districtId: null },
  { id: "jerusalem", labelEn: "Jerusalem", labelAr: "القدس", lat: 31.778, lon: 35.235, zoom: 11.2, districtId: "jerusalem" },
  { id: "gaza", labelEn: "Gaza", labelAr: "غزة", lat: 31.501, lon: 34.467, zoom: 11.2, districtId: "gaza" },
  { id: "jaffa", labelEn: "Jaffa", labelAr: "يافا", lat: 32.052, lon: 34.752, zoom: 11.2, districtId: "jaffa" },
  { id: "haifa", labelEn: "Haifa", labelAr: "حيفا", lat: 32.794, lon: 34.99, zoom: 11.2, districtId: "haifa" },
  { id: "acre", labelEn: "Acre", labelAr: "عكا", lat: 32.928, lon: 35.082, zoom: 11.2, districtId: "acre" },
  { id: "nablus", labelEn: "Nablus", labelAr: "نابلس", lat: 32.221, lon: 35.254, zoom: 11.2, districtId: "nablus" },
  { id: "hebron", labelEn: "Hebron", labelAr: "الخليل", lat: 31.533, lon: 35.095, zoom: 11.2, districtId: "hebron" },
  { id: "safad", labelEn: "Safad", labelAr: "صفد", lat: 32.965, lon: 35.498, zoom: 11.2, districtId: "safad" },
  { id: "beersheba", labelEn: "Beersheba", labelAr: "بئر السبع", lat: 31.253, lon: 34.791, zoom: 10.6, districtId: "beersheba" },
];

const BASE_LAYERS: Array<{ id: BaseLayerId; en: string; ar: string; swatch: string }> = [
  { id: "esri-sat", en: "Satellite", ar: "أقمار صناعية", swatch: "#264653" },
  { id: "esri-relief", en: "Relief", ar: "تضاريس", swatch: "#6b8058" },
  { id: "osm", en: "OSM Modern", ar: "خريطة حديثة", swatch: "#94b49f" },
  { id: "carto-voyager", en: "Atlas Light", ar: "أطلس فاتح", swatch: "#efe5d5" },
  { id: "carto-dark", en: "Atlas Dark", ar: "أطلس داكن", swatch: "#1f242d" },
  { id: "local-parchment", en: "Parchment", ar: "رق تاريخي", swatch: "#c8a96e" },
];

const OVERLAY_LAYERS: Array<{ id: OverlayLayerId; en: string; ar: string; badge?: string }> = [
  { id: "local-parchment", en: "Historic Parchment", ar: "الرق التاريخي" },
  { id: "pom-1940s", en: "1940s 1:20k Survey", ar: "مسح ١٩٤٠ (١:٢٠٬٠٠٠)", badge: "POM Live" },
  { id: "local-relief", en: "Topographic Relief", ar: "التضاريس البارزة" },
  { id: "local-night", en: "Night Atlas", ar: "الأطلس الليلي" },
  { id: "osm", en: "Modern Roads", ar: "الطرق الحديثة" },
  { id: "none", en: "None", ar: "بدون طبقة" },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function latLonToWorldPx(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * scale;
  const sinLat = Math.sin((clamp(lat, -85, 85) * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLon(wx: number, wy: number, zoom: number): { lat: number; lon: number } {
  const scale = 256 * Math.pow(2, zoom);
  const lon = (wx / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * wy) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h = s1 * s1 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.asin(Math.sqrt(clamp(h, 0, 1)));
}

function getTileUrl(layer: BaseLayerId | OverlayLayerId, z: number, x: number, y: number): string | null {
  switch (layer) {
    case "esri-sat":
      return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
    case "esri-relief":
      return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/${z}/${y}/${x}`;
    case "osm":
      return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
    case "carto-voyager":
      return `https://a.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png`;
    case "carto-dark":
      return `https://a.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}.png`;
    case "pom-1940s":
      return `https://palopenmaps.org/tiles/pal20k-1940s/${z}/${x}/${y}.jpg`;
    default:
      return null;
  }
}

function getLocalOverlayImage(layer: BaseLayerId | OverlayLayerId): string | null {
  if (layer === "local-parchment") return "/tatreez/maps/palestine-parchment.png";
  if (layer === "local-relief") return "/tatreez/maps/palestine-relief.png";
  if (layer === "local-night") return "/tatreez/maps/palestine-night.png";
  return null;
}

export const OpenMapsExplorerView: React.FC<OpenMapsExplorerViewProps> = ({
  maps,
  lang,
  initialTarget,
  onConsumeTarget,
  onInspectMap,
  onCompareMap,
}) => {
  const isAr = lang === "ar";
  const viewportRef = useRef<HTMLDivElement>(null);
  const coordTextRef = useRef<HTMLSpanElement>(null);
  const spyglassOverlayRef = useRef<HTMLDivElement>(null);
  const spyglassRingRef = useRef<HTMLDivElement>(null);
  const hintTimerRef = useRef<number | null>(null);

  const [size, setSize] = useState({ w: 820, h: 620 });
  const [center, setCenter] = useState(() =>
    initialTarget ? { lat: initialTarget.lat, lon: initialTarget.lon } : DEFAULT_CENTER,
  );
  const [zoom, setZoom] = useState(() => (initialTarget ? initialTarget.zoom : DEFAULT_ZOOM));

  const [baseLayer, setBaseLayer] = useState<BaseLayerId>("esri-sat");
  const [overlayLayer, setOverlayLayer] = useState<OverlayLayerId>("local-parchment");
  const [compareMode, setCompareMode] = useState<CompareMode>("swipe");
  const [swipePct, setSwipePct] = useState(50);
  const [overlayOpacity, setOverlayOpacity] = useState(84);

  const [showHistoricBorders, setShowHistoricBorders] = useState(true);
  const [showSubDistricts, setShowSubDistricts] = useState(true);
  const [showLocalities, setShowLocalities] = useState(true);
  const [sheetGridMode, setSheetGridMode] = useState<SheetGridMode>(
    () => initialTarget?.sheetGrid ?? "off",
  );

  const [wheelZoomLocked, setWheelZoomLocked] = useState(true);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePts, setMeasurePts] = useState<Array<{ lat: number; lon: number }>>([]);
  const [tilt3D, setTilt3D] = useState(false);
  const [showScrollHint, setShowScrollHint] = useState(false);

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "layers" | "dossier">("none");

  const [placeQuery, setPlaceQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "depopulated-1948" | "historic-living">("all");
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(
    () => initialTarget?.districtId ?? "jerusalem",
  );
  const [selectedLocalityId, setSelectedLocalityId] = useState<string | null>(
    () => initialTarget?.localityId ?? null,
  );
  const [pomErrors, setPomErrors] = useState(0);

  // Consume initialTarget handoff safely without calling setState synchronously
  useEffect(() => {
    if (!initialTarget || !onConsumeTarget) return;
    onConsumeTarget();
  }, [initialTarget, onConsumeTarget]);

  const centerRef = useRef(center);
  const zoomRef = useRef(zoom);
  const sizeRef = useRef(size);
  const wheelZoomLockedRef = useRef(wheelZoomLocked);
  const spyPosRef = useRef({ x: 320, y: 260 });

  useEffect(() => {
    centerRef.current = center;
  }, [center]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);
  useEffect(() => {
    wheelZoomLockedRef.current = wheelZoomLocked;
  }, [wheelZoomLocked]);

  const panDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    centerWx: number;
    centerWy: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, centerWx: 0, centerWy: 0 });
  const swipeDragRef = useRef(false);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ active: boolean; dist: number }>({ active: false, dist: 0 });

  const mapsById = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]);
  const landByDistrict = useMemo(
    () => new Map(SUB_DISTRICT_LAND_1945.map((l) => [l.subDistrictId, l])),
    [],
  );

  // Measure viewport via ResizeObserver
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, Math.round(entry.contentRect.width));
      const h = Math.max(320, Math.round(entry.contentRect.height));
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      if (spyPosRef.current.x === 320 && spyPosRef.current.y === 260) {
        spyPosRef.current = { x: Math.round(w / 2), y: Math.round(h / 2) };
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const zoomAtClientPoint = useCallback((clientX: number, clientY: number, deltaZoom: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const curZoom = zoomRef.current;
    const nextZoom = clamp(Number((curZoom + deltaZoom).toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    if (nextZoom === curZoom) return;

    const curCenter = centerRef.current;
    const curSize = sizeRef.current;
    const offsetX = clientX - rect.left - curSize.w / 2;
    const offsetY = clientY - rect.top - curSize.h / 2;

    const curCenterWorld = latLonToWorldPx(curCenter.lat, curCenter.lon, curZoom);
    const anchorLL = worldPxToLatLon(curCenterWorld.x + offsetX, curCenterWorld.y + offsetY, curZoom);
    const anchorNextW = latLonToWorldPx(anchorLL.lat, anchorLL.lon, nextZoom);
    const nextCenterLL = worldPxToLatLon(anchorNextW.x - offsetX, anchorNextW.y - offsetY, nextZoom);

    const clamped = {
      lat: clamp(nextCenterLL.lat, 29.2, 33.7),
      lon: clamp(nextCenterLL.lon, 33.1, 36.5),
    };
    zoomRef.current = nextZoom;
    centerRef.current = clamped;
    setZoom(nextZoom);
    setCenter(clamped);
  }, []);

  const triggerScrollHint = useCallback(() => {
    setShowScrollHint(true);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setShowScrollHint(false), 1800);
  }, []);

  // Native non-passive wheel listener for smooth cursor-centered zoom
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (wheelZoomLockedRef.current || e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoomAtClientPoint(e.clientX, e.clientY, e.deltaY < 0 ? 0.38 : -0.38);
      } else {
        triggerScrollHint();
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [triggerScrollHint, zoomAtClientPoint]);

  const centerWorld = useMemo(
    () => latLonToWorldPx(center.lat, center.lon, zoom),
    [center.lat, center.lon, zoom],
  );

  const projectToScreen = useCallback(
    (lat: number, lon: number) => {
      const wp = latLonToWorldPx(lat, lon, zoom);
      return {
        x: Math.round(size.w / 2 + (wp.x - centerWorld.x)),
        y: Math.round(size.h / 2 + (wp.y - centerWorld.y)),
      };
    },
    [centerWorld.x, centerWorld.y, size.h, size.w, zoom],
  );

  const localBox = useMemo(() => {
    const nw = projectToScreen(MAP_BOUNDS.latMax, MAP_BOUNDS.lonMin);
    const se = projectToScreen(MAP_BOUNDS.latMin, MAP_BOUNDS.lonMax);
    return {
      left: nw.x,
      top: nw.y,
      width: Math.max(1, se.x - nw.x),
      height: Math.max(1, se.y - nw.y),
    };
  }, [projectToScreen]);

  const tileGrid = useMemo(() => {
    const tileZ = clamp(Math.round(zoom), 7, 13);
    const scaleRatio = Math.pow(2, zoom - tileZ);
    const displayTileSize = 256 * scaleRatio;
    const cAtTileZ = latLonToWorldPx(center.lat, center.lon, tileZ);
    const maxTileIdx = Math.pow(2, tileZ) - 1;

    const halfWInTileZ = size.w / 2 / scaleRatio;
    const halfHInTileZ = size.h / 2 / scaleRatio;

    const minX = Math.max(0, Math.floor((cAtTileZ.x - halfWInTileZ) / 256));
    const maxX = Math.min(maxTileIdx, Math.floor((cAtTileZ.x + halfWInTileZ) / 256));
    const minY = Math.max(0, Math.floor((cAtTileZ.y - halfHInTileZ) / 256));
    const maxY = Math.min(maxTileIdx, Math.floor((cAtTileZ.y + halfHInTileZ) / 256));

    const tiles: Array<{ key: string; x: number; y: number; left: number; top: number }> = [];
    for (let tx = minX; tx <= maxX; tx++) {
      for (let ty = minY; ty <= maxY; ty++) {
        tiles.push({
          key: `${tileZ}-${tx}-${ty}`,
          x: tx,
          y: ty,
          left: Math.round(size.w / 2 + (tx * 256 - cAtTileZ.x) * scaleRatio),
          top: Math.round(size.h / 2 + (ty * 256 - cAtTileZ.y) * scaleRatio),
        });
      }
    }
    return { tileZ, tileDisplayPx: Math.ceil(displayTileSize) + 1, tiles };
  }, [center.lat, center.lon, size.h, size.w, zoom]);

  const scaleBar = useMemo(() => {
    const metersPerPx =
      (156543.03392 * Math.cos((center.lat * Math.PI) / 180)) / Math.pow(2, zoom);
    const candidates = [1, 2, 5, 10, 20, 50, 100];
    let bestKm = 20;
    let bestPx = 80;
    for (const km of candidates) {
      const px = (km * 1000) / metersPerPx;
      if (px >= 46 && px <= 135) {
        bestKm = km;
        bestPx = px;
        break;
      }
    }
    return { km: bestKm, px: Math.round(bestPx) };
  }, [center.lat, zoom]);

  const totalMeasureKm = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < measurePts.length; i++) {
      sum += haversineKm(measurePts[i - 1], measurePts[i]);
    }
    return sum;
  }, [measurePts]);

  const activeSheets = useMemo(() => {
    if (sheetGridMode === "off") return [];
    const targetSeries = sheetGridMode === "100k" ? "sop-100k" : "sop-250k";
    return SURVEY_SHEET_INDEX.filter(
      (s) =>
        s.seriesId === targetSeries &&
        s.code !== "250K-IDX" &&
        s.code !== "VS-1945" &&
        s.code !== "UN-93b",
    );
  }, [sheetGridMode]);

  const filteredLocalities = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    return PALESTINE_LOCALITIES.filter((loc) => {
      if (statusFilter !== "all" && loc.status !== statusFilter) return false;
      if (!q) return true;
      return (
        loc.nameEn.toLowerCase().includes(q) ||
        loc.nameAr.toLowerCase().includes(q) ||
        loc.subDistrictId.includes(q)
      );
    });
  }, [placeQuery, statusFilter]);

  const selectedDistrict =
    SUB_DISTRICTS_1945.find((d) => d.id === selectedDistrictId) ?? SUB_DISTRICTS_1945[12];
  const selectedLocality: PalestineLocality | null = selectedLocalityId
    ? PALESTINE_LOCALITIES.find((l) => l.id === selectedLocalityId) ?? null
    : null;
  const districtLocalities = useMemo(
    () => PALESTINE_LOCALITIES.filter((l) => l.subDistrictId === selectedDistrict.id),
    [selectedDistrict.id],
  );
  const districtLand = landByDistrict.get(selectedDistrict.id);

  const arabPct =
    selectedDistrict.totalPop > 0
      ? Math.round((selectedDistrict.arabPop / selectedDistrict.totalPop) * 100)
      : 100;
  const jewishPct = 100 - arabPct;

  const surveyMap = mapsById.get(
    selectedLocality?.survey100kMapId ?? selectedDistrict.survey100kMapId,
  );
  const pefMap = (selectedLocality?.pefMapId ?? selectedDistrict.pefMapId)
    ? mapsById.get(selectedLocality?.pefMapId ?? selectedDistrict.pefMapId ?? "")
    : undefined;

  const handleZoomStep = (delta: number) => {
    setZoom((z) => clamp(Number((z + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM));
  };

  const flyToLocality = (loc: PalestineLocality) => {
    setSelectedLocalityId(loc.id);
    setSelectedDistrictId(loc.subDistrictId);
    setCenter({ lat: loc.lat, lon: loc.lon });
    setZoom((z) => Math.max(z, 11.4));
    setMobileDrawer("dossier");
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-map-control='true']")) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      panDragRef.current.active = false;
      const pts = Array.from(pointersRef.current.values());
      pinchRef.current = { active: true, dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) };
      return;
    }

    panDragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      centerWx: centerWorld.x,
      centerWy: centerWorld.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (rect) {
      const localX = Math.round(e.clientX - rect.left);
      const localY = Math.round(e.clientY - rect.top);
      spyPosRef.current = { x: localX, y: localY };
      if (compareMode === "spyglass" && spyglassOverlayRef.current) {
        spyglassOverlayRef.current.style.clipPath = `circle(${SPYGLASS_RADIUS}px at ${localX}px ${localY}px)`;
      }
      if (compareMode === "spyglass" && spyglassRingRef.current) {
        spyglassRingRef.current.style.left = `${localX - SPYGLASS_RADIUS}px`;
        spyglassRingRef.current.style.top = `${localY - SPYGLASS_RADIUS}px`;
      }
      if (coordTextRef.current) {
        const ll = worldPxToLatLon(
          centerWorld.x + (localX - size.w / 2),
          centerWorld.y + (localY - size.h / 2),
          zoom,
        );
        coordTextRef.current.textContent = `${ll.lat.toFixed(3)}°N, ${ll.lon.toFixed(3)}°E`;
      }
    }

    if (swipeDragRef.current && rect) {
      const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      setSwipePct(Math.round(clamp(pct, 2, 98)));
      return;
    }

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pinchRef.current.active && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchRef.current.dist > 10 && dist > 10) {
        const deltaZ = Math.log2(dist / pinchRef.current.dist);
        if (Math.abs(deltaZ) > 0.015) {
          zoomAtClientPoint((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2, deltaZ);
          pinchRef.current.dist = dist;
        }
      }
      return;
    }

    if (!panDragRef.current.active) return;
    const dx = e.clientX - panDragRef.current.startX;
    const dy = e.clientY - panDragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) panDragRef.current.moved = true;

    const next = worldPxToLatLon(
      panDragRef.current.centerWx - dx,
      panDragRef.current.centerWy - dy,
      zoom,
    );
    setCenter({
      lat: clamp(next.lat, 29.2, 33.7),
      lon: clamp(next.lon, 33.1, 36.5),
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const wasCleanClick = panDragRef.current.active && !panDragRef.current.moved;
    if (measureMode && wasCleanClick && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const ll = worldPxToLatLon(
        centerWorld.x + (e.clientX - rect.left - size.w / 2),
        centerWorld.y + (e.clientY - rect.top - size.h / 2),
        zoom,
      );
      setMeasurePts((pts) => [...pts, { lat: ll.lat, lon: ll.lon }]);
    }

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current.active = false;
    panDragRef.current.active = false;
    swipeDragRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const renderTileSet = (layer: BaseLayerId | OverlayLayerId, isOverlay: boolean, muted?: boolean) => (
    <>
      {tileGrid.tiles.map((t) => {
        if (isOverlay && layer === "pom-1940s") {
          const nw = worldPxToLatLon(t.x * 256, t.y * 256, tileGrid.tileZ);
          const se = worldPxToLatLon((t.x + 1) * 256, (t.y + 1) * 256, tileGrid.tileZ);
          const overlapsPalestine =
            nw.lat >= 29.35 && se.lat <= 33.42 && se.lon >= 34.05 && nw.lon <= 35.95;
          if (!overlapsPalestine) return null;
        }
        const url = getTileUrl(layer, tileGrid.tileZ, t.x, t.y);
        if (!url) return null;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${layer}-${t.key}`}
            src={url}
            alt=""
            aria-hidden="true"
            draggable={false}
            onError={(e) => {
              e.currentTarget.style.display = "none";
              if (isOverlay && layer === "pom-1940s") {
                setPomErrors((c) => c + 1);
              }
            }}
            className="absolute max-w-none pointer-events-none select-none"
            style={{
              left: t.left,
              top: t.top,
              width: tileGrid.tileDisplayPx,
              height: tileGrid.tileDisplayPx,
              ...(muted ? { opacity: 0.48, filter: "sepia(0.32) saturate(0.75)" } : {}),
            }}
          />
        );
      })}
    </>
  );

  const renderLayerContent = (layer: BaseLayerId | OverlayLayerId, isOverlay: boolean) => {
    if (layer === "none") return null;
    const localSrc = getLocalOverlayImage(layer);
    if (localSrc) {
      return (
        <>
          {!isOverlay && layer === "local-parchment" && renderTileSet("carto-voyager", false, true)}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={localSrc}
            alt="Georeferenced historical map of Palestine"
            draggable={false}
            className={`absolute max-w-none pointer-events-none select-none ${
              isOverlay ? "ring-1 ring-[#F2CC78]/55 shadow-2xl" : ""
            }`}
            style={{
              left: localBox.left,
              top: localBox.top,
              width: localBox.width,
              height: localBox.height,
            }}
          />
        </>
      );
    }
    return renderTileSet(layer, isOverlay);
  };

  const activeBaseObj = BASE_LAYERS.find((b) => b.id === baseLayer) ?? BASE_LAYERS[0];
  const activeOverlayObj = OVERLAY_LAYERS.find((o) => o.id === overlayLayer) ?? OVERLAY_LAYERS[0];
  const isAtFullOverview = !selectedLocalityId && Math.abs(zoom - DEFAULT_ZOOM) < 0.35;

  const viewportBg =
    baseLayer === "local-parchment"
      ? "#E5DAC4"
      : baseLayer === "carto-voyager"
        ? "#EDE5D8"
        : "#12161D";

  // Left Control & Search Rail Content (shared between desktop rail and mobile drawer)
  const renderLeftControls = () => (
    <div className="kharita-thin-scroll flex h-full flex-col overflow-y-auto p-3.5 space-y-4">
      {/* Search Localities */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: "var(--kh-gold)" }}>
            {isAr ? "البحث في فلسطين (٩٤ موقعاً)" : "Gazetteer Search (94 Places)"}
          </span>
          <button
            type="button"
            onClick={() => {
              setLeftOpen(false);
              setMobileDrawer("none");
            }}
            aria-label={isAr ? "إغلاق القائمة" : "Collapse left panel"}
            className="rounded-lg p-1 transition hover:bg-[#A8202A]/15 cursor-pointer"
            style={{ color: "var(--kh-muted)" }}
          >
            <PanelLeftClose size={14} className={isAr ? "rotate-180" : ""} />
          </button>
        </div>

        <div className="relative">
          <Search
            size={13}
            className={`absolute top-1/2 -translate-y-1/2 ${isAr ? "right-2.5" : "left-2.5"}`}
            style={{ color: "var(--kh-muted)" }}
          />
          <input
            type="search"
            value={placeQuery}
            onChange={(e) => setPlaceQuery(e.target.value)}
            placeholder={isAr ? "لفتا، يافا، المجدل، البروة..." : "Lifta, Jaffa, al-Majdal, al-Birwa..."}
            className={`w-full rounded-xl border py-1.5 text-xs outline-none focus:border-[#E8BE68] ${
              isAr ? "pr-8 pl-7" : "pl-8 pr-7"
            }`}
            style={{
              background: "var(--kh-surface-elevated)",
              borderColor: "var(--kh-border)",
              color: "var(--kh-ink)",
            }}
          />
          {placeQuery && (
            <button
              type="button"
              onClick={() => setPlaceQuery("")}
              className={`absolute top-1/2 -translate-y-1/2 ${isAr ? "left-2" : "right-2"} cursor-pointer`}
              style={{ color: "var(--kh-muted)" }}
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="flex gap-1">
          {(
            [
              { id: "all", en: "All", ar: "الكل" },
              { id: "depopulated-1948", en: "1948 Villages", ar: "قرى ١٩٤٨" },
              { id: "historic-living", en: "Cities", ar: "مدن وبلدات" },
            ] as const
          ).map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className="flex-1 rounded-full border px-2 py-1 text-[10px] font-semibold transition cursor-pointer"
                style={{
                  background: active ? "var(--kh-crimson-solid)" : "var(--kh-surface-elevated)",
                  borderColor: active ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                  color: active ? "#FFFDF9" : "var(--kh-muted)",
                }}
              >
                {isAr ? f.ar : f.en}
              </button>
            );
          })}
        </div>

        {(placeQuery || statusFilter !== "all") && (
          <div
            className="kharita-thin-scroll max-h-40 overflow-y-auto rounded-xl border divide-y"
            style={{
              background: "var(--kh-surface-elevated)",
              borderColor: "var(--kh-border)",
            }}
          >
            {filteredLocalities.length === 0 ? (
              <p className="px-3 py-2 text-[11px]" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "لا توجد نتائج مطابقة" : "No matching localities"}
              </p>
            ) : (
              filteredLocalities.slice(0, 18).map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => flyToLocality(loc)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-start text-[11px] hover:bg-[#A8202A]/12 cursor-pointer"
                  style={{ borderColor: "var(--kh-border)", color: "var(--kh-ink)" }}
                >
                  <span className="truncate font-medium">
                    {isAr ? `${loc.nameAr} · ${loc.nameEn}` : `${loc.nameEn}`}
                  </span>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: loc.status === "depopulated-1948" ? "#E04550" : "#E8BE68",
                    }}
                  />
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Base Map Selector */}
      <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--kh-border)" }}>
        <div className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: "var(--kh-muted)" }}>
          {isAr ? "خريطة الأساس" : "Base Map"}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {BASE_LAYERS.map((l) => {
            const active = baseLayer === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setBaseLayer(l.id)}
                className="flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                style={{
                  background: active ? "var(--kh-gold)" : "var(--kh-surface-elevated)",
                  borderColor: active ? "var(--kh-gold)" : "var(--kh-border)",
                  color: active ? "#16110F" : "var(--kh-ink-secondary)",
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/25 shrink-0"
                  style={{ backgroundColor: l.swatch }}
                />
                <span className="truncate">{isAr ? l.ar : l.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Historical Overlay Selector */}
      <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--kh-border)" }}>
        <div className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: "var(--kh-muted)" }}>
          {isAr ? "الطبقة التاريخية" : "Historical Overlay"}
        </div>
        <div className="space-y-1">
          {OVERLAY_LAYERS.map((l) => {
            const active = overlayLayer === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setOverlayLayer(l.id);
                  setPomErrors(0);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                style={{
                  background: active ? "var(--kh-crimson-solid)" : "var(--kh-surface-elevated)",
                  borderColor: active ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                  color: active ? "#FFFDF9" : "var(--kh-ink-secondary)",
                }}
              >
                <span className="truncate">{isAr ? l.ar : l.en}</span>
                {l.badge && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-1.5 py-px font-mono text-[9px] text-[#F2CC78]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F2CC78] animate-pulse" />
                    {l.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Comparison Mode (Curtain / Opacity / Spyglass) */}
      {overlayLayer !== "none" && (
        <div className="space-y-2.5 border-t pt-3" style={{ borderColor: "var(--kh-border)" }}>
          <div className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: "var(--kh-muted)" }}>
            {isAr ? "وضع المقارنة" : "Blend / Compare Mode"}
          </div>
          <div
            className="grid grid-cols-3 rounded-xl border p-0.5 gap-0.5"
            style={{ background: "var(--kh-surface-elevated)", borderColor: "var(--kh-border)" }}
          >
            {(
              [
                { id: "swipe", en: "Curtain", ar: "ستارة", icon: SlidersHorizontal },
                { id: "opacity", en: "Opacity", ar: "شفافية", icon: Layers },
                { id: "spyglass", en: "Loupe", ar: "عدسة", icon: Search },
              ] as const
            ).map(({ id, en, ar, icon: Icon }) => {
              const active = compareMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCompareMode(id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition cursor-pointer ${
                    active ? "bg-[#C49238] text-[#16110F]" : ""
                  }`}
                  style={active ? undefined : { color: "var(--kh-muted)" }}
                >
                  <Icon size={11} />
                  <span>{isAr ? ar : en}</span>
                </button>
              );
            })}
          </div>

          {compareMode === "swipe" && (
            <label className="flex items-center gap-2 text-[10px] font-mono tabular-nums" style={{ color: "var(--kh-ink-secondary)" }}>
              <input
                type="range"
                dir="ltr"
                min={2}
                max={98}
                value={swipePct}
                onChange={(e) => setSwipePct(Number(e.target.value))}
                className="kharita-range flex-1"
              />
              <span className="w-8 text-end" style={{ color: "var(--kh-gold)" }}>{swipePct}%</span>
            </label>
          )}
          {compareMode === "opacity" && (
            <label className="flex items-center gap-2 text-[10px] font-mono tabular-nums" style={{ color: "var(--kh-ink-secondary)" }}>
              <input
                type="range"
                dir="ltr"
                min={10}
                max={100}
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                className="kharita-range flex-1"
              />
              <span className="w-8 text-end">{overlayOpacity}%</span>
            </label>
          )}
          {compareMode === "spyglass" && (
            <p className="text-[10.5px] leading-relaxed" style={{ color: "var(--kh-gold)" }}>
              {isAr
                ? "حرّك المؤشر أو إصبعك فوق الخريطة لكشف الطبقة التاريخية داخل العدسة."
                : "Move cursor or touch across the map to inspect the historical layer through the brass loupe."}
            </p>
          )}
        </div>
      )}

      {/* Vector Layers & Survey Grid */}
      <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--kh-border)" }}>
        <div className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: "var(--kh-muted)" }}>
          {isAr ? "الطبقات والعناصر" : "Vector Layers"}
        </div>

        {[
          { active: showHistoricBorders, toggle: () => setShowHistoricBorders((v) => !v), en: "Historic Borders & Waters", ar: "الحدود والأنهار التاريخية", dot: "#E0B45A" },
          { active: showSubDistricts, toggle: () => setShowSubDistricts((v) => !v), en: "16 Sub-Districts (1945)", ar: "١٦ قضاءً (١٩٤٥)", dot: "#1B1815" },
          { active: showLocalities, toggle: () => setShowLocalities((v) => !v), en: "94 Cities & Villages", ar: "٩٤ مدينة وقرية", dot: "#E04550" },
        ].map((item) => (
          <button
            key={item.en}
            type="button"
            onClick={item.toggle}
            className="flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer"
            style={{
              background: item.active ? "var(--kh-olive-soft)" : "transparent",
              borderColor: item.active ? "var(--kh-olive)" : "var(--kh-border)",
              color: item.active ? "var(--kh-olive)" : "var(--kh-muted)",
            }}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/60"
                style={{ backgroundColor: item.dot }}
              />
              {isAr ? item.ar : item.en}
            </span>
            <span className="font-mono text-[9.5px]">{item.active ? "ON" : "OFF"}</span>
          </button>
        ))}

        <div className="pt-1 space-y-1">
          <div className="text-[10px] font-mono" style={{ color: "var(--kh-muted)" }}>
            {isAr ? "شبكة لوحات المسح:" : "Survey Sheet Grid:"}
          </div>
          <div
            className="grid grid-cols-3 rounded-xl border p-0.5 gap-0.5"
            style={{ background: "var(--kh-surface-elevated)", borderColor: "var(--kh-border)" }}
          >
            {(
              [
                { id: "off", en: "Off", ar: "إيقاف" },
                { id: "100k", en: "1:100k", ar: "١:١٠٠k" },
                { id: "250k", en: "1:250k", ar: "١:٢٥٠k" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSheetGridMode(opt.id)}
                className={`rounded-lg py-1 font-mono text-[10px] font-bold transition cursor-pointer ${
                  sheetGridMode === opt.id ? "bg-[#C49238] text-[#16110F]" : ""
                }`}
                style={sheetGridMode === opt.id ? undefined : { color: "var(--kh-muted)" }}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  // Right Dossier Content (shared between desktop panel and mobile drawer)
  const renderRightDossier = () => (
    <div className="kharita-thin-scroll flex h-full flex-col overflow-y-auto">
      <div
        className="kharita-weave-strip border-b px-4 py-4 space-y-1.5"
        style={{
          backgroundColor: "var(--kh-surface-elevated)",
          borderColor: "var(--kh-border)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: "var(--kh-olive)" }}>
            <MapPin size={11} />
            {isAr ? "ملف قضاء ١٩٤٥" : "1945 Dossier"}
          </span>
          <button
            type="button"
            onClick={() => {
              setRightOpen(false);
              setMobileDrawer("none");
            }}
            aria-label={isAr ? "إغلاق الملف" : "Collapse dossier panel"}
            className="rounded-lg p-1 transition hover:bg-[#A8202A]/15 cursor-pointer"
            style={{ color: "var(--kh-muted)" }}
          >
            <PanelRightClose size={14} className={isAr ? "rotate-180" : ""} />
          </button>
        </div>

        <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight" style={{ color: "var(--kh-ink)" }}>
          {isAr ? `قضاء ${selectedDistrict.nameAr}` : `${selectedDistrict.nameEn} Sub-District`}
        </h2>
        <p className="text-[11px] font-mono tabular-nums" style={{ color: "var(--kh-gold)" }}>
          {selectedDistrict.lat.toFixed(2)}°N, {selectedDistrict.lon.toFixed(2)}°E ·{" "}
          {isAr ? selectedDistrict.villagesCountNoteAr : selectedDistrict.villagesCountNoteEn}
        </p>
      </div>

      <div className="p-4 space-y-4 flex-1">
        {/* Selected Locality Spotlight */}
        {selectedLocality && (
          <div
            className="rounded-2xl border p-3.5 space-y-2"
            style={{
              background: "var(--kh-crimson-soft)",
              borderColor: "rgba(224,69,80,0.35)",
              borderInlineStartWidth: "4px",
              borderInlineStartColor: "var(--kh-crimson-solid)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#A8202A] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#FFFDF9]">
                {selectedLocality.status === "depopulated-1948"
                  ? isAr
                    ? "قرية مهجّرة ١٩٤٨"
                    : "Depopulated 1948"
                  : isAr
                    ? "مدينة / بلدة تاريخية"
                    : `Historic ${selectedLocality.type}`}
              </span>
              <button
                type="button"
                onClick={() => setSelectedLocalityId(null)}
                className="text-[10px] font-mono underline cursor-pointer"
                style={{ color: "var(--kh-muted)" }}
              >
                {isAr ? "عودة للقضاء" : "District"}
              </button>
            </div>
            <h3 className="font-serif text-xl font-bold leading-snug" style={{ color: "var(--kh-ink)" }}>
              {isAr
                ? `${selectedLocality.nameAr} · ${selectedLocality.nameEn}`
                : `${selectedLocality.nameEn} · ${selectedLocality.nameAr}`}
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--kh-ink-secondary)" }}>
              {isAr ? selectedLocality.noteAr : selectedLocality.noteEn}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] tabular-nums" style={{ color: "var(--kh-muted)" }}>
              <span>{selectedLocality.lat.toFixed(3)}°N, {selectedLocality.lon.toFixed(3)}°E</span>
              <span>{selectedLocality.elevationM} m</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMeasureMode(true);
                setMeasurePts([{ lat: selectedLocality.lat, lon: selectedLocality.lon }]);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition hover:border-[#E8BE68] cursor-pointer"
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border-strong)",
                color: "var(--kh-gold)",
              }}
            >
              <Ruler size={12} />
              <span>{isAr ? "قس المسافة من هنا" : "Measure Distance From Here"}</span>
            </button>
          </div>
        )}

        <p className="text-xs leading-relaxed" style={{ color: "var(--kh-ink-secondary)" }}>
          {isAr ? selectedDistrict.summaryAr : selectedDistrict.summaryEn}
        </p>

        {/* Official 1945 Population Card */}
        <div
          className="rounded-2xl border p-3.5 space-y-2.5"
          style={{ background: "var(--kh-surface-elevated)", borderColor: "var(--kh-border)" }}
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: "var(--kh-ink)" }}>
              <Users size={12} style={{ color: "var(--kh-crimson)" }} />
              {isAr ? "السكان (أبريل ١٩٤٥)" : "1945 Population"}
            </span>
            <span className="font-bold tabular-nums" style={{ color: "var(--kh-crimson)" }}>
              {selectedDistrict.totalPop.toLocaleString("en-US")}
            </span>
          </div>
          <div className="kharita-demo-bar">
            <div className="bg-[#4A5D3F] h-full" style={{ width: `${arabPct}%` }} />
            <div className="bg-[#C49238] h-full" style={{ width: `${jewishPct}%` }} />
          </div>
          <div className="flex justify-between text-[10.5px] tabular-nums">
            <span style={{ color: "var(--kh-olive)" }}>
              <strong>{isAr ? "عرب" : "Arab"}:</strong> {selectedDistrict.arabPop.toLocaleString("en-US")} ({arabPct}%)
            </span>
            <span style={{ color: "var(--kh-gold)" }}>
              <strong>{isAr ? "يهود" : "Jewish"}:</strong> {selectedDistrict.jewishPop.toLocaleString("en-US")} ({jewishPct}%)
            </span>
          </div>
        </div>

        {/* Official 1945 Land Ownership Share */}
        {districtLand && (
          <div
            className="rounded-2xl border p-3.5 space-y-2.5"
            style={{ background: "var(--kh-surface-elevated)", borderColor: "var(--kh-border)" }}
          >
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-semibold" style={{ color: "var(--kh-ink)" }}>
                {isAr ? "الأرض (دونم، ١٩٤٥)" : "Land Area (Dunums)"}
              </span>
              <span className="font-bold tabular-nums" style={{ color: "var(--kh-gold)" }}>
                {districtLand.totalDunums.toLocaleString("en-US")}
              </span>
            </div>
            <div className="kharita-demo-bar">
              <div className="bg-[#4A5D3F] h-full" style={{ width: `${districtLand.arabPct}%` }} />
              <div className="bg-[#C49238] h-full" style={{ width: `${districtLand.jewishPct}%` }} />
              <div className="bg-[#5371A3] h-full" style={{ width: `${districtLand.publicPct}%` }} />
            </div>
            <div className="flex flex-wrap justify-between gap-1 text-[10px] font-mono tabular-nums">
              <span style={{ color: "var(--kh-olive)" }}>
                {isAr ? "عربي" : "Arab"} {districtLand.arabPct}%
              </span>
              <span style={{ color: "var(--kh-gold)" }}>
                {isAr ? "يهودي" : "Jewish"} {districtLand.jewishPct}%
              </span>
              <span style={{ color: "var(--kh-indigo)" }}>
                {isAr ? "عام" : "Public"} {districtLand.publicPct}%
              </span>
            </div>
          </div>
        )}

        {/* In-App Survey Sheet Actions */}
        <div className="space-y-2">
          {surveyMap && (
            <button
              type="button"
              onClick={() => onInspectMap(surveyMap)}
              className="kharita-cta-primary w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Maximize2 size={13} />
              <span>{isAr ? "افتح لوحة المسح ١٩٤٢ (١:١٠٠k)" : "Inspect 1942 Survey Sheet (1:100k)"}</span>
            </button>
          )}
          {pefMap && (
            <button
              type="button"
              onClick={() => onInspectMap(pefMap)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition hover:border-[#E8BE68] cursor-pointer"
              style={{
                background: "var(--kh-surface-elevated)",
                borderColor: "var(--kh-border-strong)",
                color: "var(--kh-ink)",
              }}
            >
              <Maximize2 size={12} style={{ color: "var(--kh-gold)" }} />
              <span>{isAr ? "افتح لوحة ١٨٨٠ (PEF)" : "Inspect 1880 PEF Sheet"}</span>
            </button>
          )}
          {surveyMap && (
            <button
              type="button"
              onClick={() => onCompareMap(surveyMap)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition hover:border-[#8AB070] cursor-pointer"
              style={{
                background: "transparent",
                borderColor: "var(--kh-border)",
                color: "var(--kh-olive)",
              }}
            >
              <Layers size={12} />
              <span>{isAr ? "قارن اللوحة تاريخياً" : "Compare This Sheet Side-by-Side"}</span>
            </button>
          )}
        </div>

        {/* Localities inside Sub-District */}
        <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--kh-border)" }}>
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: "var(--kh-muted)" }}>
            <span>{isAr ? `مواقع قضاء ${selectedDistrict.nameAr}` : `${selectedDistrict.nameEn} Localities`}</span>
            <span className="font-bold tabular-nums" style={{ color: "var(--kh-crimson)" }}>
              {districtLocalities.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {districtLocalities.map((loc) => {
              const active = selectedLocalityId === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => flyToLocality(loc)}
                  className="rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition hover:border-[#E8BE68] cursor-pointer"
                  style={{
                    background: active ? "var(--kh-crimson-solid)" : "var(--kh-surface-elevated)",
                    borderColor: active ? "var(--kh-crimson-solid)" : "var(--kh-border)",
                    color: active ? "#FFFDF9" : "var(--kh-ink-secondary)",
                  }}
                >
                  {isAr ? loc.nameAr : loc.nameEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex flex-col lg:flex-row min-h-[calc(100dvh-114px)] md:min-h-[calc(100dvh-64px)] lg:h-[calc(100dvh-64px)] lg:overflow-hidden">
      {/* DESKTOP LEFT CONTROL RAIL */}
      {leftOpen && (
        <aside
          className="hidden lg:flex w-[300px] xl:w-[320px] shrink-0 flex-col border-e"
          style={{ background: "var(--kh-surface)", borderColor: "var(--kh-border)" }}
        >
          {renderLeftControls()}
        </aside>
      )}

      {/* CENTER MAP STAGE */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        {/* Mobile Action Strip */}
        <div
          className="flex lg:hidden items-center justify-between gap-2 border-b px-3 py-2"
          style={{ background: "var(--kh-surface)", borderColor: "var(--kh-border)" }}
        >
          <button
            type="button"
            onClick={() => setMobileDrawer(mobileDrawer === "layers" ? "none" : "layers")}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer"
            style={{
              background: mobileDrawer === "layers" ? "var(--kh-crimson-solid)" : "var(--kh-surface-elevated)",
              borderColor: mobileDrawer === "layers" ? "var(--kh-crimson-solid)" : "var(--kh-border)",
              color: mobileDrawer === "layers" ? "#FFFDF9" : "var(--kh-ink)",
            }}
          >
            <Layers size={13} />
            <span>{isAr ? "الطبقات والبحث" : "Layers & Search"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileDrawer(mobileDrawer === "dossier" ? "none" : "dossier")}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer"
            style={{
              background: mobileDrawer === "dossier" ? "var(--kh-gold)" : "var(--kh-surface-elevated)",
              borderColor: mobileDrawer === "dossier" ? "var(--kh-gold)" : "var(--kh-border)",
              color: mobileDrawer === "dossier" ? "#16110F" : "var(--kh-ink)",
            }}
          >
            <MapPin size={13} />
            <span>{isAr ? selectedDistrict.nameAr : selectedDistrict.nameEn}</span>
          </button>
        </div>

        {/* Live Web Mercator Canvas */}
        <div
          ref={viewportRef}
          dir="ltr"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest("[data-map-control='true']") || measureMode) return;
            zoomAtClientPoint(e.clientX, e.clientY, 0.9);
          }}
          className={`relative flex-1 min-h-[470px] lg:min-h-0 w-full overflow-hidden select-none touch-none ${
            measureMode ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"
          }`}
          style={{ backgroundColor: viewportBg }}
        >
          {/* 3D Terrain Tilt Wrapper (flattened during swipe/spyglass so loupe & curtain stay locked to pointer) */}
          <div
            className="absolute inset-0 transition-transform duration-500 ease-out origin-center"
            style={
              tilt3D && (overlayLayer === "none" || compareMode === "opacity")
                ? { transform: "perspective(1100px) rotateX(28deg) scale(1.14) translateY(-4%)" }
                : undefined
            }
          >
            {/* Base Layer */}
            {renderLayerContent(baseLayer, false)}

            {/* Overlay Layer (Curtain / Opacity / Spyglass) */}
            {overlayLayer !== "none" && overlayLayer !== baseLayer && (
              <div
                ref={compareMode === "spyglass" ? spyglassOverlayRef : undefined}
                className="absolute inset-0 pointer-events-none"
                style={
                  compareMode === "swipe"
                    ? { clipPath: `inset(0 ${100 - swipePct}% 0 0)` }
                    : compareMode === "opacity"
                      ? { opacity: overlayOpacity / 100 }
                      : {
                          clipPath: `circle(${SPYGLASS_RADIUS}px at ${Math.round(size.w / 2)}px ${Math.round(size.h / 2)}px)`,
                        }
                }
              >
                {renderLayerContent(overlayLayer, true)}
              </div>
            )}

            {/* Historic Borders & Waters SVG */}
            {showHistoricBorders && (
              <svg
                viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                preserveAspectRatio="none"
                className="absolute pointer-events-none"
                style={{
                  left: localBox.left,
                  top: localBox.top,
                  width: localBox.width,
                  height: localBox.height,
                }}
              >
                {PALESTINE_LAND_PATHS.map((d, i) => (
                  <path
                    key={`land-${i}`}
                    d={d}
                    fill="rgba(168, 32, 42, 0.045)"
                    stroke="#E0B45A"
                    strokeWidth={zoom > 9.5 ? 1.5 : 2.1}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                {SEA_OF_GALILEE_PATHS.map((d, i) => (
                  <path key={`gal-${i}`} d={d} fill="rgba(56, 128, 178, 0.45)" stroke="#7BB8E2" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                ))}
                {DEAD_SEA_PATHS.map((d, i) => (
                  <path key={`ds-${i}`} d={d} fill="rgba(56, 128, 178, 0.42)" stroke="#7BB8E2" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                ))}
                {JORDAN_RIVER_PATHS.map((d, i) => (
                  <path key={`jr-${i}`} d={d} fill="none" stroke="#80BEE8" strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
            )}

            {/* Survey Sheet Grid (non-blocking outline + compact clickable corner badge) */}
            {activeSheets.map((sh) => {
              const nw = projectToScreen(sh.latMax, sh.lonMin);
              const se = projectToScreen(sh.latMin, sh.lonMax);
              const w = se.x - nw.x;
              const h = se.y - nw.y;
              if (w < 26 || h < 26) return null;
              const mapRef = mapsById.get(sh.mapId);
              return (
                <div
                  key={sh.id}
                  className="absolute pointer-events-none border border-dashed border-[#F2CC78]/70 bg-[#F2CC78]/[0.05] z-[5]"
                  style={{ left: nw.x, top: nw.y, width: w, height: h }}
                >
                  <button
                    type="button"
                    data-map-control="true"
                    onClick={() => {
                      if (mapRef) onInspectMap(mapRef);
                    }}
                    className="pointer-events-auto absolute top-1 left-1 inline-flex items-center gap-1 rounded-md border border-[#F2CC78]/65 bg-[#16110F]/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#F2CC78] hover:bg-[#E8BE68] hover:text-[#16110F] transition shadow cursor-pointer"
                  >
                    <span>{sh.code}</span>
                    <span aria-hidden="true">↗</span>
                  </button>
                </div>
              );
            })}

            {/* Measure Distance Polyline & Pins */}
            {measurePts.length > 0 && (
              <svg className="absolute inset-0 h-full w-full pointer-events-none z-25">
                {measurePts.length >= 2 && (
                  <polyline
                    fill="none"
                    stroke="#F2CC78"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                    points={measurePts
                      .map((p) => {
                        const s = projectToScreen(p.lat, p.lon);
                        return `${s.x},${s.y}`;
                      })
                      .join(" ")}
                  />
                )}
                {measurePts.map((p, i) => {
                  const s = projectToScreen(p.lat, p.lon);
                  return (
                    <circle
                      key={`m-${i}`}
                      cx={s.x}
                      cy={s.y}
                      r={5}
                      fill="#A8202A"
                      stroke="#F2CC78"
                      strokeWidth={2}
                    />
                  );
                })}
              </svg>
            )}

            {/* Historic Localities (respecting statusFilter + search query!) */}
            {showLocalities &&
              filteredLocalities.map((loc) => {
                const pt = projectToScreen(loc.lat, loc.lon);
                if (pt.x < -30 || pt.x > size.w + 30 || pt.y < -30 || pt.y > size.h + 30) return null;
                // Avoid cluttering capital pins at low zoom unless user explicitly filters to living places
                if (zoom < 9.2 && loc.type === "city" && statusFilter !== "historic-living") return null;
                const active = selectedLocalityId === loc.id;
                const showPersistentLabel = zoom >= 10.4 || active;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    data-map-control="true"
                    onClick={() => flyToLocality(loc)}
                    title={`${loc.nameEn} · ${loc.nameAr}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer ${
                      active ? "z-30" : "z-10 hover:z-30"
                    }`}
                    style={{ left: pt.x, top: pt.y }}
                  >
                    <span
                      className={`block rounded-full border border-[#FFFDF9] shadow-sm transition-transform group-hover:scale-125 ${
                        active
                          ? "h-3.5 w-3.5 bg-[#E8BE68] ring-4 ring-[#E8BE68]/40"
                          : loc.status === "depopulated-1948"
                            ? "h-2.5 w-2.5 bg-[#C02935]"
                            : "h-2.5 w-2.5 bg-[#4A5D3F]"
                      }`}
                    />
                    <span
                      dir={isAr ? "rtl" : "ltr"}
                      className={`absolute left-1/2 -translate-x-1/2 top-full mt-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold text-[#FFFDF9] bg-[#16110F]/90 border border-white/15 shadow-lg transition-opacity duration-150 ${
                        showPersistentLabel ? "opacity-100" : "opacity-0 pointer-events-none group-hover:opacity-100"
                      }`}
                    >
                      {isAr ? loc.nameAr : loc.nameEn}
                    </span>
                  </button>
                );
              })}

            {/* 16 Sub-District Markers */}
            {showSubDistricts &&
              SUB_DISTRICTS_1945.map((d) => {
                const pt = projectToScreen(d.lat, d.lon);
                if (pt.x < -40 || pt.x > size.w + 40 || pt.y < -40 || pt.y > size.h + 40) return null;
                const active = selectedDistrictId === d.id && !selectedLocalityId;
                const isPrimary = PRIMARY_SUBDISTRICT_IDS.has(d.id);
                const showPersistentLabel = active || isPrimary || zoom >= 9.2;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-map-control="true"
                    onClick={() => {
                      setSelectedDistrictId(d.id);
                      setSelectedLocalityId(null);
                      setMobileDrawer("dossier");
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer ${
                      active ? "z-30" : isPrimary ? "z-20 hover:z-30" : "z-[18] hover:z-30"
                    }`}
                    style={{ left: pt.x, top: pt.y }}
                  >
                    <span className="relative flex items-center justify-center">
                      {active && <span className="kharita-pin-pulse" aria-hidden="true" />}
                      <span
                        className={`relative flex items-center justify-center rounded-full border-2 border-[#FFFDF9] shadow-md transition-transform group-hover:scale-115 ${
                          active
                            ? "h-5 w-5 bg-[#A8202A] ring-2 ring-[#F2CC78]/85"
                            : isPrimary
                              ? "h-3.5 w-3.5 bg-[#1B1815]"
                              : "h-3 w-3 bg-[#2B221E]"
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F2CC78]" />
                      </span>
                    </span>
                    <span
                      dir={isAr ? "rtl" : "ltr"}
                      className={`mt-0.5 whitespace-nowrap rounded-full px-2 py-px text-[10px] font-bold shadow-md transition-opacity duration-150 ${
                        active
                          ? "bg-[#A8202A] text-[#FFFDF9] border border-[#F2CC78]/70"
                          : "bg-[#16110F]/88 text-[#F5EFE6] border border-white/15"
                      } ${
                        showPersistentLabel ? "opacity-100" : "opacity-0 pointer-events-none group-hover:opacity-100"
                      }`}
                    >
                      {isAr ? d.nameAr : d.nameEn}
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Brass Spyglass Ring */}
          {overlayLayer !== "none" && overlayLayer !== baseLayer && compareMode === "spyglass" && (
            <div
              ref={spyglassRingRef}
              className="kharita-spyglass-ring"
              style={{
                left: Math.round(size.w / 2) - SPYGLASS_RADIUS,
                top: Math.round(size.h / 2) - SPYGLASS_RADIUS,
                width: SPYGLASS_RADIUS * 2,
                height: SPYGLASS_RADIUS * 2,
              }}
            />
          )}

          {/* Curtain Wipe Handle */}
          {overlayLayer !== "none" && overlayLayer !== baseLayer && compareMode === "swipe" && (
            <div
              data-map-control="true"
              role="slider"
              tabIndex={0}
              aria-valuemin={2}
              aria-valuemax={98}
              aria-valuenow={swipePct}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  setSwipePct((p) => Math.max(2, p - 4));
                } else if (e.key === "ArrowRight") {
                  e.preventDefault();
                  setSwipePct((p) => Math.min(98, p + 4));
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                swipeDragRef.current = true;
                viewportRef.current?.setPointerCapture(e.pointerId);
              }}
              aria-label={isAr ? "مقبض ستارة المقارنة" : "Curtain divider"}
              className="kharita-curtain-handle"
              style={{ left: `${swipePct}%` }}
            >
              <div className="kharita-curtain-knob">
                <ArrowLeftRight size={16} />
              </div>
            </div>
          )}

          {/* Left vs Right Layer Badges in Curtain Mode */}
          {overlayLayer !== "none" && compareMode === "swipe" && (
            <>
              <div
                dir={isAr ? "rtl" : "ltr"}
                className="kharita-hud-glass hidden sm:flex absolute top-12 left-3 z-20 pointer-events-none items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-mono"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E04550]" />
                <span className="text-[#C8B9A6]">{isAr ? "يسار:" : "Left:"}</span>
                <span className="font-semibold text-[#FFFDF9]">
                  {isAr ? activeOverlayObj.ar : activeOverlayObj.en}
                </span>
              </div>
              <div
                dir={isAr ? "rtl" : "ltr"}
                className="kharita-hud-glass hidden sm:flex absolute top-3 right-14 z-20 pointer-events-none items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-mono"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full border border-white/30"
                  style={{ backgroundColor: activeBaseObj.swatch }}
                />
                <span className="text-[#C8B9A6]">{isAr ? "يمين:" : "Right:"}</span>
                <span className="font-semibold text-[#FFFDF9]">
                  {isAr ? activeBaseObj.ar : activeBaseObj.en}
                </span>
              </div>
            </>
          )}

          {/* Active Distance Measure Pill */}
          {measureMode && (
            <div
              data-map-control="true"
              dir={isAr ? "rtl" : "ltr"}
              className="kharita-hud-glass absolute bottom-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 rounded-full px-4 py-1.5 text-xs"
            >
              <Ruler size={13} className="text-[#F2CC78]" />
              <span className="font-mono font-bold tabular-nums text-[#F2CC78]">
                {measurePts.length < 2
                  ? isAr
                    ? "انقر على نقطتين على الخريطة للقياس"
                    : "Click 2+ points on the map"
                  : `${totalMeasureKm.toFixed(2)} km · ${(totalMeasureKm * 0.621371).toFixed(2)} mi`}
              </span>
              {measurePts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMeasurePts([])}
                  aria-label="Clear measurement"
                  className="rounded-full p-1 hover:bg-white/15 cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMeasureMode(false);
                  setMeasurePts([]);
                }}
                aria-label="Exit measure mode"
                className="rounded-full p-1 hover:bg-white/15 cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          )}

          {/* Non-blocking POM Fallback Banner */}
          {overlayLayer === "pom-1940s" && pomErrors >= 6 && (
            <div
              data-map-control="true"
              dir={isAr ? "rtl" : "ltr"}
              className="kharita-hud-glass absolute top-3 left-1/2 -translate-x-1/2 z-40 max-w-[92%] flex flex-wrap items-center gap-2 rounded-xl px-3.5 py-2 text-[11px]"
            >
              <AlertTriangle size={14} className="text-[#F2CC78] shrink-0" />
              <span>
                {isAr
                  ? "بلاطات المسح الحي ١:٢٠٬٠٠٠ محجوبة في هذه الشبكة مؤقتاً."
                  : "Live 1:20k remote tiles couldn’t load on this network right now."}
              </span>
              <button
                type="button"
                onClick={() => {
                  setOverlayLayer("local-parchment");
                  setPomErrors(0);
                }}
                className="rounded-lg bg-[#E8BE68] px-2.5 py-0.5 font-semibold text-[#16110F] cursor-pointer"
              >
                {isAr ? "التبديل إلى الرق المحلي" : "Switch to Local Parchment"}
              </button>
            </div>
          )}

          {/* Scroll Hint */}
          {showScrollHint && !wheelZoomLocked && (
            <div
              dir={isAr ? "rtl" : "ltr"}
              className="kharita-hud-glass absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none rounded-full px-4 py-2 text-xs font-semibold text-[#F2CC78]"
            >
              {isAr ? "اضغط Ctrl مع التمرير للتكبير" : "Hold Ctrl + scroll or toggle Scroll Zoom"}
            </div>
          )}

          {/* Top-Left Panel Open + Compass */}
          <div data-map-control="true" className="absolute top-3 left-3 z-30 flex items-center gap-1.5">
            {!leftOpen && (
              <button
                type="button"
                onClick={() => setLeftOpen(true)}
                title={isAr ? "إظهار قائمة الطبقات" : "Open layers rail"}
                className="kharita-hud-btn hidden lg:inline-flex"
              >
                <PanelLeftOpen size={15} />
              </button>
            )}
            <div className="kharita-hud-glass pointer-events-none rounded-full px-2.5 py-1 flex items-center gap-1.5 text-[10px] font-mono text-[#F2CC78]">
              <Compass size={13} />
              <span className="tabular-nums">N · z{zoom.toFixed(1)}{tilt3D ? " · 3D" : ""}</span>
            </div>
          </div>

          {/* Top-Right HUD Controls */}
          <div data-map-control="true" className="absolute top-3 right-3 z-30 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => handleZoomStep(0.7)}
              aria-label="Zoom in"
              title={isAr ? "تكبير" : "Zoom in"}
              className="kharita-hud-btn"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(-0.7)}
              aria-label="Zoom out"
              title={isAr ? "تصغير" : "Zoom out"}
              className="kharita-hud-btn"
            >
              <Minus size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setCenter(DEFAULT_CENTER);
                setZoom(DEFAULT_ZOOM);
                setTilt3D(false);
              }}
              aria-label="Reset view"
              title={isAr ? "إعادة الضبط" : "Reset full Palestine"}
              className="kharita-hud-btn text-[#F2CC78]"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              onClick={() => setWheelZoomLocked((v) => !v)}
              aria-pressed={wheelZoomLocked}
              title={isAr ? "تكبير بعجلة الفأرة" : "Toggle scroll-wheel zoom"}
              className={`kharita-hud-btn ${wheelZoomLocked ? "kharita-hud-btn-active" : ""}`}
            >
              <Mouse size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setMeasureMode((v) => !v);
                if (measureMode) setMeasurePts([]);
              }}
              aria-pressed={measureMode}
              title={isAr ? "أداة قياس المسافة" : "Measure geodesic distance"}
              className={`kharita-hud-btn ${measureMode ? "kharita-hud-btn-active" : ""}`}
            >
              <Ruler size={14} />
            </button>
            <button
              type="button"
              onClick={() => setTilt3D((v) => !v)}
              aria-pressed={tilt3D}
              title={isAr ? "وضع الإمالة ثلاثية الأبعاد" : "Toggle 3D terrain tilt"}
              className={`kharita-hud-btn ${tilt3D ? "kharita-hud-btn-active" : ""}`}
            >
              <Box size={14} />
            </button>
            {!rightOpen && (
              <button
                type="button"
                onClick={() => setRightOpen(true)}
                title={isAr ? "إظهار ملف القضاء" : "Open 1945 dossier"}
                className="kharita-hud-btn hidden lg:inline-flex"
              >
                <PanelRightOpen size={15} />
              </button>
            )}
          </div>

          {/* Bottom-Left Scale Bar + Zero-Rerender Live Coords */}
          <div className="kharita-hud-glass absolute bottom-3 left-3 z-20 pointer-events-none flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-[10px] font-mono text-[#E5DACB]">
            <div className="flex flex-col items-center">
              <span className="tabular-nums">{scaleBar.km} km</span>
              <span className="h-1.5 border-x border-b border-[#F2CC78]" style={{ width: scaleBar.px }} />
            </div>
            <span
              ref={coordTextRef}
              className="border-l border-white/20 pl-2.5 text-[#D7CAB9] tabular-nums"
            >
              {center.lat.toFixed(3)}°N, {center.lon.toFixed(3)}°E
            </span>
          </div>

          {/* Attribution */}
          <div className="hidden sm:block absolute bottom-3 right-3 z-20 pointer-events-none rounded-lg bg-[#16110F]/76 px-2.5 py-1 text-[9.5px] font-mono text-[#C8B9A6] backdrop-blur-sm">
            Esri · OSM · PalOpenMaps · Natural Earth
          </div>
        </div>

        {/* Bottom Quick-Fly Ribbon */}
        <div
          className="kharita-no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t px-3 py-2"
          style={{ background: "var(--kh-surface)", borderColor: "var(--kh-border)" }}
        >
          <span className="shrink-0 text-[10px] font-mono uppercase tracking-[0.14em] me-1 hidden sm:inline" style={{ color: "var(--kh-muted)" }}>
            {isAr ? "انتقال:" : "Fly:"}
          </span>
          {QUICK_FLY.map((qf) => {
            const active =
              qf.districtId === null
                ? isAtFullOverview
                : !selectedLocalityId && selectedDistrictId === qf.districtId;
            return (
              <button
                key={qf.id}
                type="button"
                onClick={() => {
                  setCenter({ lat: qf.lat, lon: qf.lon });
                  setZoom(qf.zoom);
                  setSelectedLocalityId(null);
                  if (qf.districtId) setSelectedDistrictId(qf.districtId);
                }}
                className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer"
                style={{
                  background: active ? "var(--kh-gold)" : "var(--kh-surface-elevated)",
                  borderColor: active ? "var(--kh-gold)" : "var(--kh-border)",
                  color: active ? "#16110F" : "var(--kh-ink-secondary)",
                }}
              >
                {isAr ? qf.labelAr : qf.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* DESKTOP RIGHT DOSSIER PANEL */}
      {rightOpen && (
        <aside
          className="hidden lg:flex w-[320px] xl:w-[348px] shrink-0 flex-col border-s"
          style={{ background: "var(--kh-surface)", borderColor: "var(--kh-border)" }}
        >
          {renderRightDossier()}
        </aside>
      )}

      {/* MOBILE DRAWER OVERLAY */}
      {mobileDrawer !== "none" && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileDrawer("none")}
        >
          <div
            className="kharita-card max-h-[76dvh] w-full overflow-hidden rounded-t-3xl flex flex-col"
            style={{ borderColor: "var(--kh-border-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            {mobileDrawer === "layers" ? renderLeftControls() : renderRightDossier()}
          </div>
        </div>
      )}
    </div>
  );
};
