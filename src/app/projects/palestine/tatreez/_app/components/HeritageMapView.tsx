import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Grid2x2,
  Layers,
  MapPin,
  Minus,
  Moon,
  Mountain,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Route,
  ScrollText,
  Search,
  Shirt,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  ArchiveTaxonomy,
  CulturalZoneId,
  DecodedMatrix,
  Lang,
  MotifMeta,
  RegionInfo,
  TatreezTheme,
} from '../types/tatreez';
import {
  CULTURAL_LINKS,
  CULTURAL_ZONES,
  getCulturalZoneInfo,
  HERITAGE_TOUR_STOPS,
  PAN_PALESTINIAN_REGION,
  REGIONS,
  THEME_LABELS,
} from '../data/regions';
import {
  DEAD_SEA_PATHS,
  GRATICULE_LATS,
  GRATICULE_LONS,
  JORDAN_RIVER_PATHS,
  kmPerSvgUnit,
  MAP_H,
  MAP_W,
  projectLatLon,
  SEA_OF_GALILEE_PATHS,
  unprojectXY,
} from '../data/palestineGeo';
import { CLOTH_PRESETS, REGIONAL_PALETTES, resolvePaletteOverride } from '../data/palettes';
import { matchesAllTokens, normalizeSearchText, tokenizeSearchQuery } from '../utils/search';
import { MotifCanvas } from './MotifCanvas';

interface HeritageMapViewProps {
  lang: Lang;
  theme?: TatreezTheme;
  catalog: MotifMeta[];
  taxonomy: ArchiveTaxonomy | null;
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  onOpenMotif: (
    motif: MotifMeta,
    paletteId?: string,
    clothId?: string,
    listContext?: MotifMeta[],
  ) => void;
  onFilterByOrigin: (originSlug: string) => void;
  onRemixInStudio?: (motif: MotifMeta, paletteOverride?: string[]) => void;
  onOpenRegionThobe?: (regionSlug: string) => void;
  initialOrigin?: string | null;
  onConsumeInitialOrigin?: () => void;
}

type MapLens = 'palette' | 'density' | 'complexity' | 'theme';
type MapStyle = 'relief' | 'parchment' | 'night';
type PanelMode = 'dossier' | 'compare';

interface RegionStats {
  motifs: MotifMeta[];
  count: number;
  avgStitches: number;
  totalStitches: number;
  durationCounts: { quick: number; medium: number; long: number };
  themeCounts: Record<string, number>;
  topThemes: Array<{ slug: string; count: number; pct: number }>;
  archiveTopColors: Array<{ hex: string; pct: number; dmc: string; dmcName: string }>;
  signatureMotif: MotifMeta | null;
}

const EMPTY_STATS: RegionStats = {
  motifs: [],
  count: 0,
  avgStitches: 0,
  totalStitches: 0,
  durationCounts: { quick: 0, medium: 0, long: 0 },
  themeCounts: {},
  topThemes: [],
  archiveTopColors: [],
  signatureMotif: null,
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 5.5;
const MINIMAP_W = 84;
const MINIMAP_H = Math.round((MINIMAP_W * MAP_H) / MAP_W);

const LANDMARK_SLUGS = new Set([
  'ramallah',
  'hebron',
  'bethlehem',
  'jerusalem',
  'gaza',
  'beersheba',
  'galilee',
  'jaffa',
  'majdal',
  'nablus',
  'acre',
  'safed',
  'sinai',
  'negev',
]);

const DENSE_CLUSTER_SLUGS = new Set([
  'jaffa',
  'yazoor',
  'bayt-dajan',
  'al-sarafand',
  'al-ramla',
  'al-naani',
  'aqir',
  'yibna',
  'ramallah',
  'nilin',
  'lifta',
  'jerusalem',
  'bethlehem',
  'hebron',
  'bani-naim',
  'gaza',
  'beit-lahia',
  'khan-yunis',
  'rafah',
  'majdal',
  'ashkelon',
  'hiribya',
  'al-sawafir',
]);

interface MapStylePalette {
  frameBg: string;
  frameBorder: string;
  svgBg: string;
  outerFrame: string;
  landStroke: string;
  landStrokeOpacity: number;
  borderStroke: string;
  waterStroke: string;
  riverStroke: string;
  graticuleStroke: string;
  graticuleOpacity: number;
  graticuleText: string;
  graticuleHalo: string;
  geoText: string;
  geoHalo: string;
  routeBase: string;
  routeActive: string;
  routeGlow: boolean;
  pinStroke: string;
  pinHalo: string;
  labelFill: string;
  labelSelected: string;
  labelCompare: string;
  labelHalo: string;
  ringStroke: string;
  compassBg: string;
  compassStroke: string;
  compassN: string;
  scaleBg: string;
  scaleText: string;
  scaleBarA: string;
  scaleBarB: string;
  minimapBg: string;
  minimapLand: string;
  minimapStroke: string;
}

const MAP_STYLE_THEMES: Record<MapStyle, MapStylePalette> = {
  relief: {
    frameBg: '#C8D8E0',
    frameBorder: '#A99C87',
    svgBg: '#BDDAE6',
    outerFrame: '#6C5D4A',
    landStroke: '#FFFDF5',
    landStrokeOpacity: 0.72,
    borderStroke: '#5B3A29',
    waterStroke: '#2E627C',
    riverStroke: '#4D86A3',
    graticuleStroke: '#263945',
    graticuleOpacity: 0.22,
    graticuleText: '#1F303A',
    graticuleHalo: '#E9EEF0',
    geoText: '#223642',
    geoHalo: '#EDF2F3',
    routeBase: '#6E3D24',
    routeActive: '#A8202A',
    routeGlow: false,
    pinStroke: '#FFFDF9',
    pinHalo: '#A8202A',
    labelFill: '#1B1815',
    labelSelected: '#7E131D',
    labelCompare: '#7B540E',
    labelHalo: '#FAF6EE',
    ringStroke: '#3D2F24',
    compassBg: '#FFFDF9',
    compassStroke: '#8F7A5E',
    compassN: '#7E131D',
    scaleBg: 'rgba(255, 253, 249, 0.88)',
    scaleText: '#2A221A',
    scaleBarA: '#2A221A',
    scaleBarB: '#FFFDF9',
    minimapBg: 'rgba(255, 253, 249, 0.92)',
    minimapLand: '#D9CBB5',
    minimapStroke: '#6C5D4A',
  },
  parchment: {
    frameBg: '#DDD0BA',
    frameBorder: '#B19B79',
    svgBg: '#D8CCB6',
    outerFrame: '#7B6241',
    landStroke: '#7A5432',
    landStrokeOpacity: 0.65,
    borderStroke: '#7E2E26',
    waterStroke: '#4F6E79',
    riverStroke: '#62838E',
    graticuleStroke: '#6E5333',
    graticuleOpacity: 0.26,
    graticuleText: '#4A3722',
    graticuleHalo: '#EFE4CE',
    geoText: '#4A3926',
    geoHalo: '#F1E7D2',
    routeBase: '#78502C',
    routeActive: '#8E1B24',
    routeGlow: false,
    pinStroke: '#FFF8EC',
    pinHalo: '#A8202A',
    labelFill: '#2A1F15',
    labelSelected: '#7E131D',
    labelCompare: '#7A5210',
    labelHalo: '#F6ECD8',
    ringStroke: '#4A3623',
    compassBg: '#F9F0DE',
    compassStroke: '#8E724D',
    compassN: '#7E131D',
    scaleBg: 'rgba(249, 240, 222, 0.9)',
    scaleText: '#3A2B1C',
    scaleBarA: '#3A2B1C',
    scaleBarB: '#F9F0DE',
    minimapBg: 'rgba(249, 240, 222, 0.92)',
    minimapLand: '#CDB894',
    minimapStroke: '#7B6241',
  },
  night: {
    frameBg: '#0B131E',
    frameBorder: '#2C3D52',
    svgBg: '#09111B',
    outerFrame: '#C4A258',
    landStroke: '#E8C675',
    landStrokeOpacity: 0.58,
    borderStroke: '#F0CF7A',
    waterStroke: '#5FA7D1',
    riverStroke: '#6BB8E4',
    graticuleStroke: '#9CC0DC',
    graticuleOpacity: 0.16,
    graticuleText: '#A8C4DC',
    graticuleHalo: '#09111B',
    geoText: '#9AB8D2',
    geoHalo: '#09111B',
    routeBase: '#D9B25F',
    routeActive: '#FFD56E',
    routeGlow: true,
    pinStroke: '#FFFFFF',
    pinHalo: '#FFD166',
    labelFill: '#F4EFE4',
    labelSelected: '#FFE18D',
    labelCompare: '#FFD166',
    labelHalo: '#08101A',
    ringStroke: '#E8D8B2',
    compassBg: '#0E1928',
    compassStroke: '#C8A458',
    compassN: '#FFD56E',
    scaleBg: 'rgba(11, 19, 30, 0.86)',
    scaleText: '#F0E6CF',
    scaleBarA: '#E8C675',
    scaleBarB: '#152234',
    minimapBg: 'rgba(11, 19, 30, 0.9)',
    minimapLand: '#25364A',
    minimapStroke: '#9BB0C4',
  },
};

const GEO_MICRO_LABELS: Array<{
  id: string;
  en: string;
  ar: string;
  lat: number;
  lon: number;
  rotate?: number;
  isWater?: boolean;
  size?: number;
}> = [
  { id: 'med', en: 'MEDITERRANEAN SEA', ar: 'البحر المتوسط', lat: 32.12, lon: 33.92, rotate: -64, isWater: true, size: 12 },
  { id: 'galilee-sea', en: 'Sea of Galilee', ar: 'بحيرة طبريا', lat: 32.83, lon: 35.86, isWater: true, size: 8.5 },
  { id: 'jordan', en: 'Jordan River', ar: 'نهر الأردن', lat: 32.28, lon: 35.63, rotate: -84, isWater: true, size: 8.5 },
  { id: 'dead-sea', en: 'DEAD SEA', ar: 'البحر الميت', lat: 31.49, lon: 35.48, rotate: -84, isWater: true, size: 9 },
  { id: 'aqaba', en: 'Gulf of Aqaba', ar: 'خليج العقبة', lat: 29.47, lon: 34.96, isWater: true, size: 7.5 },
  { id: 'sinai', en: 'SINAI', ar: 'سيناء', lat: 30.38, lon: 33.86, size: 11.5 },
  { id: 'galilee-hills', en: 'Galilee Hills', ar: 'جبال الجليل', lat: 33.09, lon: 35.24, size: 9.2 },
  { id: 'negev-desert', en: 'Negev Desert', ar: 'صحراء النقب', lat: 30.42, lon: 34.78, size: 10 },
];

function getComplexityColor(avg: number): string {
  if (avg >= 1100) return '#6B1325';
  if (avg >= 800) return '#A8202A';
  if (avg >= 550) return '#C47228';
  return '#4A6E4A';
}

function getComplexityLabel(avg: number, isAr: boolean): string {
  if (avg >= 1100) return isAr ? 'فاخر (+1100)' : 'Heirloom (1100+)';
  if (avg >= 800) return isAr ? 'مفصّل (800–1099)' : 'Intricate (800–1099)';
  if (avg >= 550) return isAr ? 'متوسط (550–799)' : 'Balanced (550–799)';
  return isAr ? 'رقيق (<550)' : 'Delicate (<550)';
}

function isNearWhite(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return r > 240 && g > 240 && b > 240;
}

function computeRegionStats(motifs: MotifMeta[]): RegionStats {
  const count = motifs.length;
  if (count === 0) return EMPTY_STATS;

  let totalStitches = 0;
  const durationCounts = { quick: 0, medium: 0, long: 0 };
  const themeCounts: Record<string, number> = {};
  const colorTotals = new Map<string, { weight: number; dmc: string; dmcName: string }>();

  let signatureMotif: MotifMeta | null = null;
  let bestScore = -1;

  for (const m of motifs) {
    totalStitches += m.stitchCount;
    if (m.durationCategory === 'quick') durationCounts.quick++;
    else if (m.durationCategory === 'medium') durationCounts.medium++;
    else if (m.durationCategory === 'long') durationCounts.long++;

    for (const th of m.themes) {
      themeCounts[th] = (themeCounts[th] ?? 0) + 1;
    }

    for (const entry of m.palette) {
      const hex = entry.hex.toUpperCase();
      if (isNearWhite(hex)) continue;
      const existing = colorTotals.get(hex);
      if (existing) {
        existing.weight += entry.count;
      } else {
        colorTotals.set(hex, {
          weight: entry.count,
          dmc: entry.dmc,
          dmcName: entry.dmcName,
        });
      }
    }

    // Prefer clean grid_lines motifs of ideal preview scale for signature display
    let score = 0;
    if (m.extractionMethod === 'grid_lines') score += 100;
    if (m.stitchCount >= 180 && m.stitchCount <= 1800) score += 60;
    else if (m.stitchCount >= 100 && m.stitchCount <= 2600) score += 30;
    if (m.colorCount >= 2 && m.colorCount <= 6) score += 20;
    if (score > bestScore) {
      bestScore = score;
      signatureMotif = m;
    }
  }

  const totalColorWeight = Array.from(colorTotals.values()).reduce((sum, v) => sum + v.weight, 0);
  const archiveTopColors = Array.from(colorTotals.entries())
    .sort((a, b) => b[1].weight - a[1].weight)
    .slice(0, 6)
    .map(([hex, meta]) => ({
      hex,
      pct: totalColorWeight > 0 ? Math.round((meta.weight / totalColorWeight) * 100) : 0,
      dmc: meta.dmc,
      dmcName: meta.dmcName,
    }));

  const topThemes = Object.entries(themeCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([slug, cnt]) => ({
      slug,
      count: cnt,
      pct: Math.round((cnt / count) * 100),
    }));

  return {
    motifs,
    count,
    avgStitches: Math.round(totalStitches / count),
    totalStitches,
    durationCounts,
    themeCounts,
    topThemes,
    archiveTopColors,
    signatureMotif: signatureMotif ?? motifs[0],
  };
}

function clampView(zoom: number, panX: number, panY: number) {
  const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
  const maxPanX = (MAP_W * (z - 1)) / 2 + (z > 1 ? 36 : 0);
  const maxPanY = (MAP_H * (z - 1)) / 2 + (z > 1 ? 48 : 0);
  return {
    zoom: z,
    panX: Math.max(-maxPanX, Math.min(maxPanX, panX)),
    panY: Math.max(-maxPanY, Math.min(maxPanY, panY)),
  };
}

function focusOnCoords(cx: number, cy: number, targetZoom: number) {
  const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
  const px = (MAP_W / 2 - cx) * z;
  const py = (MAP_H / 2 - cy) * z;
  return clampView(z, px, py);
}

function clientToSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } {
  const ctm = svg.getScreenCTM();
  if (ctm) {
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());
    return { x: svgPt.x, y: svgPt.y };
  }
  const rect = svg.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / Math.max(1, rect.width)) * MAP_W,
    y: ((clientY - rect.top) / Math.max(1, rect.height)) * MAP_H,
  };
}

function computeNiceScaleBar(zoom: number): { km: number; svgWidth: number } {
  const kmPerUnit = kmPerSvgUnit(31.7) / Math.max(1, zoom);
  const candidates = [100, 50, 25, 10, 5, 2, 1];
  const minW = 54;
  const maxW = 132;
  for (const km of candidates) {
    const w = km / kmPerUnit;
    if (w >= minW && w <= maxW) {
      return { km, svgWidth: w };
    }
  }
  let bestKm = 50;
  let bestDiff = Infinity;
  for (const km of candidates) {
    const w = km / kmPerUnit;
    const diff = Math.abs(w - 90);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestKm = km;
    }
  }
  return { km: bestKm, svgWidth: Math.min(148, Math.max(42, bestKm / kmPerUnit)) };
}

function getLabelAnchor(r: RegionInfo): { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' } {
  // Offsets tuned for 520×840 Web Mercator atlas so dense clusters stay legible
  switch (r.slug) {
    case 'jaffa':
      return { dx: -10.5, dy: 1.5, anchor: 'end' };
    case 'yazoor':
      return { dx: -10, dy: 10.5, anchor: 'end' };
    case 'bayt-dajan':
      return { dx: 9.5, dy: -4, anchor: 'start' };
    case 'al-sarafand':
      return { dx: -9.5, dy: 5.5, anchor: 'end' };
    case 'al-ramla':
      return { dx: 10, dy: 2.5, anchor: 'start' };
    case 'al-naani':
      return { dx: 9.5, dy: 8.5, anchor: 'start' };
    case 'aqir':
      return { dx: -9.5, dy: 9.5, anchor: 'end' };
    case 'yibna':
      return { dx: -10.5, dy: 2.2, anchor: 'end' };
    case 'lifta':
      return { dx: -10, dy: -3, anchor: 'end' };
    case 'jerusalem':
      return { dx: 11, dy: 1, anchor: 'start' };
    case 'bethlehem':
      return { dx: 10.5, dy: 6.5, anchor: 'start' };
    case 'ramallah':
      return { dx: 11.5, dy: -2.5, anchor: 'start' };
    case 'nilin':
      return { dx: -10, dy: -2.5, anchor: 'end' };
    case 'majdal':
      return { dx: 10, dy: 2.5, anchor: 'start' };
    case 'ashkelon':
      return { dx: -10, dy: -3.5, anchor: 'end' };
    case 'al-sawafir':
      return { dx: 8.5, dy: -2.5, anchor: 'start' };
    case 'beit-lahia':
      return { dx: -9, dy: -5, anchor: 'end' };
    case 'hiribya':
      return { dx: 9.5, dy: 6.5, anchor: 'start' };
    case 'deir-al-balah-beersheba':
      return { dx: 10, dy: 4.5, anchor: 'start' };
    case 'gaza':
      return { dx: -10.5, dy: -2.5, anchor: 'end' };
    case 'khan-yunis':
      return { dx: -10, dy: 2.5, anchor: 'end' };
    case 'rafah':
      return { dx: -9.5, dy: 8, anchor: 'end' };
    case 'sinai':
      return { dx: 0, dy: -13, anchor: 'middle' };
    case 'bani-naim':
      return { dx: 10, dy: 4.5, anchor: 'start' };
    case 'hebron':
      return { dx: -11, dy: 2, anchor: 'end' };
    case 'acre':
      return { dx: -10, dy: -2.5, anchor: 'end' };
    case 'safed':
      return { dx: 9.5, dy: -2.5, anchor: 'start' };
    case 'tiberias':
      return { dx: 10, dy: 3, anchor: 'start' };
    default:
      return r.x > 295
        ? { dx: 10, dy: 2.5, anchor: 'start' }
        : { dx: -10, dy: 2.5, anchor: 'end' };
  }
}

export const HeritageMapView: React.FC<HeritageMapViewProps> = ({
  lang,
  theme = 'dark',
  catalog,
  taxonomy,
  getDecodedMatrix,
  onOpenMotif,
  onFilterByOrigin,
  onRemixInStudio,
  onOpenRegionThobe,
  initialOrigin,
  onConsumeInitialOrigin,
}) => {
  const isAr = lang === 'ar';

  const initialKnownTown = initialOrigin
    ? REGIONS.find((r) => r.slug === initialOrigin)
    : undefined;
  const initialSlugResolved =
    initialOrigin === 'all-areas' || initialKnownTown ? (initialOrigin as string) : 'ramallah';

  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlugResolved);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [activeZone, setActiveZone] = useState<CulturalZoneId>('all');
  const [townSearch, setTownSearch] = useState('');
  const [showAllTowns, setShowAllTowns] = useState(false);

  const [mapStyleOverride, setMapStyleOverride] = useState<{
    theme: TatreezTheme;
    style: MapStyle;
  } | null>(null);
  const mapStyle: MapStyle =
    mapStyleOverride?.theme === theme
      ? mapStyleOverride.style
      : theme === 'dark'
        ? 'night'
        : 'relief';
  const [mapLens, setMapLens] = useState<MapLens>('palette');
  const [spotlightTheme, setSpotlightTheme] = useState<string>('nature');
  const [showRoutes, setShowRoutes] = useState(true);
  const [showAllLabels, setShowAllLabels] = useState(false);

  const [panelMode, setPanelMode] = useState<PanelMode>('dossier');
  const [compareSlugRaw, setCompareSlug] = useState<string>('gaza');

  // Gallery state
  const [useRegionalColors, setUseRegionalColors] = useState(true);
  const [galleryClothId, setGalleryClothId] = useState<string>(() => {
    const r = REGIONS.find((item) => item.slug === initialSlugResolved);
    return r?.defaultClothId || (theme === 'dark' ? 'black' : 'linen');
  });
  const [galleryStyle, setGalleryStyle] = useState<'cross' | 'block'>('cross');
  const [regionThemeFilter, setRegionThemeFilter] = useState<string>('all');
  const [regionMotifQuery, setRegionMotifQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(12);

  // Tour state
  const [tourActive, setTourActive] = useState(false);
  const [tourPaused, setTourPaused] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  // Interactive SVG zoom & pan state
  const [camera, setCamera] = useState(() => {
    if (initialKnownTown) {
      const z = DENSE_CLUSTER_SLUGS.has(initialKnownTown.slug) ? 3.0 : 2.2;
      return focusOnCoords(initialKnownTown.x, initialKnownTown.y, z);
    }
    return { zoom: 1, panX: 0, panY: 0 };
  });
  const [isDragging, setIsDragging] = useState(false);
  const [cursorGeo, setCursorGeo] = useState<{ lat: number; lon: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const wasDraggedRef = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);

  const styleTheme = MAP_STYLE_THEMES[mapStyle];

  // Single-pass archive analytics for every origin
  const regionStatsMap = useMemo(() => {
    const grouped = new Map<string, MotifMeta[]>();
    for (const m of catalog) {
      for (const origin of m.origins) {
        let bucket = grouped.get(origin);
        if (!bucket) {
          bucket = [];
          grouped.set(origin, bucket);
        }
        bucket.push(m);
      }
    }
    const result = new Map<string, RegionStats>();
    for (const [slug, list] of grouped.entries()) {
      result.set(slug, computeRegionStats(list));
    }
    return result;
  }, [catalog]);

  const allRegionEntries = useMemo(() => {
    return REGIONS.map((r) => {
      const stats = regionStatsMap.get(r.slug) ?? EMPTY_STATS;
      const count = taxonomy?.origins[r.slug] ?? stats.count;
      return { region: r, stats, count };
    });
  }, [regionStatsMap, taxonomy]);

  // All plotted towns with motifs (count > 0)
  const plottedRegions = useMemo(
    () => allRegionEntries.filter((item) => item.count > 0),
    [allRegionEntries],
  );

  const maxTownCount = useMemo(
    () => Math.max(1, ...plottedRegions.map((p) => p.count)),
    [plottedRegions],
  );

  const maxSpotlightCount = useMemo(
    () =>
      Math.max(
        1,
        ...plottedRegions.map((p) => p.stats.themeCounts[spotlightTheme] ?? 0),
      ),
    [plottedRegions, spotlightTheme],
  );

  const allAreasStats = regionStatsMap.get('all-areas') ?? EMPTY_STATS;
  const allAreasCount = taxonomy?.origins['all-areas'] ?? allAreasStats.count;

  const totalOriginsCount = useMemo(
    () => plottedRegions.length + (allAreasCount > 0 ? 1 : 0),
    [plottedRegions.length, allAreasCount],
  );

  const resolveRegionMeta = useCallback((slug: string) => {
    if (slug === 'all-areas') return PAN_PALESTINIAN_REGION;
    return REGIONS.find((r) => r.slug === slug) ?? REGIONS[0];
  }, []);

  const activeRegion = resolveRegionMeta(selectedSlug);
  const activeStats = regionStatsMap.get(selectedSlug) ?? EMPTY_STATS;
  const activePalette =
    REGIONAL_PALETTES.find((p) => p.id === activeRegion.paletteId) ?? REGIONAL_PALETTES[1];
  const activeZoneMeta =
    selectedSlug !== 'all-areas' && 'zone' in activeRegion
      ? getCulturalZoneInfo(activeRegion.zone)
      : undefined;

  // Derived compareSlug guarantees it is always distinct from selectedSlug (zero setState-in-effect)
  const compareSlug =
    compareSlugRaw === selectedSlug
      ? selectedSlug === 'gaza'
        ? 'ramallah'
        : 'gaza'
      : compareSlugRaw;

  const compareRegion = resolveRegionMeta(compareSlug);
  const compareStats = regionStatsMap.get(compareSlug) ?? EMPTY_STATS;
  const compareZoneMeta =
    compareSlug !== 'all-areas' && 'zone' in compareRegion
      ? getCulturalZoneInfo(compareRegion.zone)
      : undefined;

  // Focus camera helper
  const focusOnSlug = useCallback((slug: string, zoomLevel = 2.2) => {
    if (slug === 'all-areas') {
      setCamera({ zoom: 1, panX: 0, panY: 0 });
      return;
    }
    const r = REGIONS.find((item) => item.slug === slug);
    if (!r) return;
    setCamera(focusOnCoords(r.x, r.y, zoomLevel));
  }, []);

  // Consume deep-link initialOrigin safely after mount
  useEffect(() => {
    if (!initialOrigin) return;
    onConsumeInitialOrigin?.();
  }, [initialOrigin, onConsumeInitialOrigin]);

  // Native non-passive Ctrl+Wheel / Meta+Wheel zoom (never traps normal page scroll!)
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const svg = svgRef.current;
      if (!svg) return;
      const svgPt = clientToSvgPoint(svg, e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setCamera((prev) => {
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev.zoom * factor));
        if (nextZoom <= 1.02) return { zoom: 1, panX: 0, panY: 0 };
        const worldX = (svgPt.x - MAP_W / 2 - prev.panX) / prev.zoom + MAP_W / 2;
        const worldY = (svgPt.y - MAP_H / 2 - prev.panY) / prev.zoom + MAP_H / 2;
        const nextPanX = svgPt.x - MAP_W / 2 - (worldX - MAP_W / 2) * nextZoom;
        const nextPanY = svgPt.y - MAP_H / 2 - (worldY - MAP_H / 2) * nextZoom;
        return clampView(nextZoom, nextPanX, nextPanY);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Zone click handler
  const handleSelectZone = (zoneId: CulturalZoneId) => {
    setActiveZone(zoneId);
    setTourActive(false);
    if (zoneId === 'all') {
      setCamera({ zoom: 1, panX: 0, panY: 0 });
    } else {
      const z = getCulturalZoneInfo(zoneId);
      if (z) {
        setCamera(focusOnCoords(z.focus.cx, z.focus.cy, z.focus.zoom));
      }
    }
  };

  // Manual pin/pill selection
  const handleSelectRegion = useCallback(
    (slug: string, shouldZoom = false, targetSlot: 'a' | 'b' = 'a') => {
      if (targetSlot === 'b') {
        if (slug !== selectedSlug) setCompareSlug(slug);
        setTourActive(false);
        return;
      }
      setSelectedSlug(slug);
      setVisibleCount(12);
      setRegionThemeFilter('all');
      setRegionMotifQuery('');
      const meta = resolveRegionMeta(slug);
      setGalleryClothId(meta.defaultClothId || (theme === 'dark' ? 'black' : 'linen'));
      setTourActive(false);
      if (shouldZoom) {
        if (slug === 'all-areas') {
          setCamera({ zoom: 1, panX: 0, panY: 0 });
        } else {
          focusOnSlug(slug, DENSE_CLUSTER_SLUGS.has(slug) ? 2.9 : 2.2);
        }
      }
    },
    [focusOnSlug, resolveRegionMeta, selectedSlug, theme],
  );

  // Tour logic
  const jumpToTourStop = useCallback(
    (idx: number) => {
      const safeIdx = ((idx % HERITAGE_TOUR_STOPS.length) + HERITAGE_TOUR_STOPS.length) % HERITAGE_TOUR_STOPS.length;
      const slug = HERITAGE_TOUR_STOPS[safeIdx];
      setTourIndex(safeIdx);
      setSelectedSlug(slug);
      setVisibleCount(12);
      setRegionThemeFilter('all');
      setRegionMotifQuery('');
      setGalleryClothId(resolveRegionMeta(slug).defaultClothId || (theme === 'dark' ? 'black' : 'linen'));
      setPanelMode('dossier');
      setActiveZone('all');
      focusOnSlug(slug, DENSE_CLUSTER_SLUGS.has(slug) ? 2.85 : 2.25);
    },
    [focusOnSlug, resolveRegionMeta, theme],
  );

  const handleToggleTour = () => {
    if (!tourActive) {
      setTourActive(true);
      setTourPaused(false);
      jumpToTourStop(0);
    } else {
      setTourActive(false);
      setTourPaused(false);
      setCamera({ zoom: 1, panX: 0, panY: 0 });
    }
  };

  useEffect(() => {
    if (!tourActive || tourPaused) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      jumpToTourStop(tourIndex + 1);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [tourActive, tourPaused, tourIndex, jumpToTourStop]);

  // Drag-to-pan + live cursor lat/lon handlers
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    wasDraggedRef.current = false;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: camera.panX,
      panY: camera.panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;

    // Update live WGS84 cursor readout
    const svgPt = clientToSvgPoint(svg, e.clientX, e.clientY);
    const worldX = (svgPt.x - MAP_W / 2 - camera.panX) / camera.zoom + MAP_W / 2;
    const worldY = (svgPt.y - MAP_H / 2 - camera.panY) / camera.zoom + MAP_H / 2;
    if (worldX >= 0 && worldX <= MAP_W && worldY >= 0 && worldY <= MAP_H) {
      setCursorGeo(unprojectXY(worldX, worldY));
    } else {
      setCursorGeo(null);
    }

    const start = dragStartRef.current;
    if (!start) return;
    const dxPx = e.clientX - start.x;
    const dyPx = e.clientY - start.y;
    if (!wasDraggedRef.current && Math.hypot(dxPx, dyPx) >= 4) {
      wasDraggedRef.current = true;
      setIsDragging(true);
      setTourActive(false);
      svg.setPointerCapture?.(e.pointerId);
    }
    if (wasDraggedRef.current && camera.zoom > 1) {
      const pStart = clientToSvgPoint(svg, start.x, start.y);
      setCamera(
        clampView(
          camera.zoom,
          start.panX + (svgPt.x - pStart.x),
          start.panY + (svgPt.y - pStart.y),
        ),
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (isDragging) {
      svg?.releasePointerCapture?.(e.pointerId);
      setIsDragging(false);
    }
    dragStartRef.current = null;
  };

  const handleDoubleClickMap = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const svgPt = clientToSvgPoint(svg, e.clientX, e.clientY);
    const worldX = (svgPt.x - MAP_W / 2 - camera.panX) / camera.zoom + MAP_W / 2;
    const worldY = (svgPt.y - MAP_H / 2 - camera.panY) / camera.zoom + MAP_H / 2;
    const nextZoom = camera.zoom >= 3.8 ? 1 : Math.min(MAX_ZOOM, camera.zoom * 1.65);
    if (nextZoom <= 1.02) {
      setCamera({ zoom: 1, panX: 0, panY: 0 });
    } else {
      setCamera(focusOnCoords(worldX, worldY, nextZoom));
    }
  };

  const handleSetZoom = (targetZoom: number) => {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    if (nextZoom <= 1.02) {
      setCamera({ zoom: 1, panX: 0, panY: 0 });
    } else {
      setCamera((prev) => {
        const ratio = nextZoom / prev.zoom;
        return clampView(nextZoom, prev.panX * ratio, prev.panY * ratio);
      });
    }
  };

  const handleZoomStep = (delta: number) => handleSetZoom(camera.zoom + delta);

  // Minimap click pans main map smoothly to clicked coordinate
  const handleMinimapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * MAP_W;
    const wy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * MAP_H;
    setCamera(focusOnCoords(wx, wy, camera.zoom));
  };

  // Filtered town list for selector pills
  const filteredTowns = useMemo(() => {
    const tokens = tokenizeSearchQuery(townSearch);
    return [...plottedRegions]
      .filter(({ region }) => {
        if (activeZone !== 'all' && region.zone !== activeZone) return false;
        if (tokens.length === 0) return true;
        return matchesAllTokens(
          normalizeSearchText(`${region.nameEn} ${region.nameAr} ${region.slug} ${region.signatureEn}`),
          tokens,
        );
      })
      .sort((a, b) => b.count - a.count);
  }, [plottedRegions, activeZone, townSearch]);

  const displayedTownPills = useMemo(() => {
    if (showAllTowns || townSearch.trim() || activeZone !== 'all') return filteredTowns;
    return filteredTowns.slice(0, 12);
  }, [filteredTowns, showAllTowns, townSearch, activeZone]);

  // All options for Compare Region B dropdown (35 towns + all-areas)
  const compareOptions = useMemo(() => {
    const sorted = [...plottedRegions].sort((a, b) => b.count - a.count);
    const list = sorted.map((p) => ({
      slug: p.region.slug,
      nameEn: p.region.nameEn,
      nameAr: p.region.nameAr,
      count: p.count,
    }));
    if (allAreasCount > 0) {
      list.splice(2, 0, {
        slug: 'all-areas',
        nameEn: PAN_PALESTINIAN_REGION.nameEn,
        nameAr: PAN_PALESTINIAN_REGION.nameAr,
        count: allAreasCount,
      });
    }
    return list;
  }, [plottedRegions, allAreasCount]);

  // Gallery motifs filtered by theme + search
  const filteredRegionMotifs = useMemo(() => {
    const tokens = tokenizeSearchQuery(regionMotifQuery);
    return activeStats.motifs.filter((m) => {
      if (regionThemeFilter !== 'all' && !m.themes.includes(regionThemeFilter)) return false;
      if (tokens.length > 0) {
        const hay = normalizeSearchText(`${m.index} ${m.titleEn} ${m.titleAr} ${m.themes.join(' ')}`);
        if (!matchesAllTokens(hay, tokens)) return false;
      }
      return true;
    });
  }, [activeStats.motifs, regionThemeFilter, regionMotifQuery]);

  const activeGalleryCloth =
    CLOTH_PRESETS.find((c) => c.id === galleryClothId) ?? CLOTH_PRESETS[0];

  const hoveredItem = hoveredSlug
    ? allRegionEntries.find((p) => p.region.slug === hoveredSlug) ?? null
    : null;
  const hoveredMatrix = hoveredItem?.stats.signatureMotif
    ? getDecodedMatrix(hoveredItem.stats.signatureMotif.id)
    : null;
  const hoveredPaletteId = hoveredItem?.region.paletteId ?? 'ramallah';
  const hoveredPaletteColors = hoveredMatrix
    ? resolvePaletteOverride(hoveredMatrix.palette, hoveredPaletteId)
    : [];

  // Map adaptive scaling factor tuned for 520×840 viewBox
  const invScale = 1 / Math.pow(camera.zoom, 0.62);

  // SVG group transform around map center
  const mapTransform = `translate(${MAP_W / 2 + camera.panX} ${MAP_H / 2 + camera.panY}) scale(${camera.zoom}) translate(${-MAP_W / 2} ${-MAP_H / 2})`;

  const regionLookup = useMemo(() => new Map(REGIONS.map((r) => [r.slug, r])), []);

  // Compare connector path
  const compareArc = useMemo(() => {
    if (panelMode !== 'compare') return null;
    if (selectedSlug === 'all-areas' || compareSlug === 'all-areas') return null;
    const a = regionLookup.get(selectedSlug);
    const b = regionLookup.get(compareSlug);
    if (!a || !b) return null;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / Math.max(1, dist);
    const ny = (b.x - a.x) / Math.max(1, dist);
    const curve = Math.min(62, Math.max(22, dist * 0.24));
    const cx = mx + nx * curve;
    const cy = my + ny * curve;
    return { a, b, d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}` };
  }, [panelMode, selectedSlug, compareSlug, regionLookup]);

  const activeThemeLabel = THEME_LABELS[spotlightTheme] ?? { en: spotlightTheme, ar: spotlightTheme };

  // Dynamic real-world scale bar
  const scaleBar = useMemo(() => computeNiceScaleBar(camera.zoom), [camera.zoom]);

  // Minimap live visible viewport rectangle in world coordinates
  const minimapRect = useMemo(() => {
    const worldW = MAP_W / camera.zoom;
    const worldH = MAP_H / camera.zoom;
    const worldX = (0 - MAP_W / 2 - camera.panX) / camera.zoom + MAP_W / 2;
    const worldY = (0 - MAP_H / 2 - camera.panY) / camera.zoom + MAP_H / 2;
    const x = Math.max(0, worldX);
    const y = Math.max(0, worldY);
    const w = Math.min(MAP_W - x, worldW - (x - worldX));
    const h = Math.min(MAP_H - y, worldH - (y - worldY));
    return { x, y, width: Math.max(6, w), height: Math.max(6, h) };
  }, [camera]);

  // Pre-projected micro-labels
  const projectedGeoLabels = useMemo(
    () =>
      GEO_MICRO_LABELS.map((item) => ({
        ...item,
        ...projectLatLon(item.lat, item.lon),
      })),
    [],
  );

  // Selected region coordinates & elevation
  const activeRegionLat = 'lat' in activeRegion ? activeRegion.lat : undefined;
  const activeRegionLon = 'lon' in activeRegion ? activeRegion.lon : undefined;
  const activeRegionElev = 'elevationM' in activeRegion ? activeRegion.elevationM : undefined;

  // Footer coordinate readout (live cursor or selected town fallback)
  const readoutCoords =
    cursorGeo ??
    (activeRegionLat !== undefined && activeRegionLon !== undefined
      ? { lat: activeRegionLat, lon: activeRegionLon }
      : null);

  // Signature motif helper for compare mode
  const renderCompareMotifCard = (
    regionMeta: Omit<RegionInfo, 'x' | 'y' | 'zone'> | RegionInfo,
    stats: RegionStats,
    palId: string,
    badge: 'A' | 'B',
  ) => {
    const sig = stats.signatureMotif;
    const mat = sig ? getDecodedMatrix(sig.id) : null;
    const pal = mat ? resolvePaletteOverride(mat.palette, palId) : [];
    const cloth =
      CLOTH_PRESETS.find((c) => c.id === regionMeta.defaultClothId) ?? CLOTH_PRESETS[0];
    const totalDur = Math.max(
      1,
      stats.durationCounts.quick + stats.durationCounts.medium + stats.durationCounts.long,
    );
    const qPct = Math.round((stats.durationCounts.quick / totalDur) * 100);
    const mPct = Math.round((stats.durationCounts.medium / totalDur) * 100);
    const lPct = Math.max(0, 100 - qPct - mPct);
    const regPal = REGIONAL_PALETTES.find((p) => p.id === palId) ?? REGIONAL_PALETTES[1];

    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DDD0] bg-[#FAF6EE] p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white ${
                badge === 'A' ? 'bg-[#A8202A]' : 'bg-[#C49238]'
              }`}
            >
              {badge === 'A' ? (isAr ? 'أ' : 'A') : isAr ? 'ب' : 'B'}
            </span>
            <h3 className="mt-1 truncate font-serif text-2xl font-bold text-[#1B1815]">
              {isAr ? regionMeta.nameAr : regionMeta.nameEn}
            </h3>
            <p className="truncate font-arabic text-sm text-[#A8202A]">
              {isAr ? regionMeta.nameEn : regionMeta.nameAr}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#EFE8DC] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1B1815]">
            {stats.count} {isAr ? 'وحدة' : 'motifs'}
          </span>
        </div>

        {/* Signature motif */}
        {sig && mat && (
          <button
            onClick={() => onOpenMotif(sig, palId, cloth.id, stats.motifs)}
            className="group relative h-32 w-full overflow-hidden rounded-xl border border-[#E6DDD0] text-start"
          >
            <MotifCanvas matrix={mat} palette={pal} cloth={cloth} style="cross" padding={10} />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/65 via-black/30 to-transparent px-2.5 pb-1.5 pt-5 text-[11px] text-white">
              <span className="truncate font-semibold">
                {isAr ? sig.titleAr || sig.titleEn : sig.titleEn}
              </span>
              <span className="shrink-0 font-mono text-[10px] opacity-85">
                {sig.stitchCount.toLocaleString()} st
              </span>
            </div>
          </button>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl border border-[#EFE8DC] bg-[#FFFDF9] p-2">
            <div className="font-mono text-base font-bold text-[#1B1815]">
              {stats.avgStitches.toLocaleString()}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'متوسط الغرز' : 'Avg Stitches'}
            </div>
          </div>
          <div className="rounded-xl border border-[#EFE8DC] bg-[#FFFDF9] p-2">
            <div className="font-mono text-base font-bold text-[#1B1815]">
              {(stats.totalStitches / 1000).toFixed(1)}k
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'إجمالي الغرز' : 'Total Stitches'}
            </div>
          </div>
        </div>

        {/* Duration split bar */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
            <span>{isAr ? 'توزيع وقت التطريز' : 'Stitch Duration Split'}</span>
            <span className="font-mono">{qPct}% / {mPct}% / {lPct}%</span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#E6DDD0]">
            <div className="bg-[#4A6E4A]" style={{ width: `${qPct}%` }} title={`Quick: ${stats.durationCounts.quick}`} />
            <div className="bg-[#C49238]" style={{ width: `${mPct}%` }} title={`Medium: ${stats.durationCounts.medium}`} />
            <div className="bg-[#A8202A]" style={{ width: `${lPct}%` }} title={`Long: ${stats.durationCounts.long}`} />
          </div>
          <div className="mt-1 flex justify-between text-[9px] font-semibold text-[#6C6257]">
            <span>{isAr ? 'سريع' : 'Quick'}</span>
            <span>{isAr ? 'متوسط' : 'Medium'}</span>
            <span>{isAr ? 'طويل' : 'Long'}</span>
          </div>
        </div>

        {/* Palette */}
        <div>
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
            {isAr ? 'الألوان التقليدية' : 'Signature Threads'}
          </div>
          <div className="flex gap-1">
            {regPal.colors.slice(0, 6).map((hex, i) => (
              <span
                key={i}
                title={hex}
                className="h-5 w-5 rounded-full border border-black/15"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* Top themes */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
            {isAr ? 'أبرز المواضيع' : 'Top Themes'}
          </div>
          {stats.topThemes.slice(0, 3).map((th) => {
            const lbl = THEME_LABELS[th.slug] ?? { en: th.slug, ar: th.slug };
            return (
              <div key={th.slug} className="space-y-0.5">
                <div className="flex justify-between text-[11px] font-medium text-[#4A423A]">
                  <span>{isAr ? lbl.ar : lbl.en}</span>
                  <span className="font-mono text-[10px] text-[#6C6257]">{th.pct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6DDD0]">
                  <div
                    className={`h-full rounded-full ${badge === 'A' ? 'bg-[#A8202A]' : 'bg-[#C49238]'}`}
                    style={{ width: `${Math.max(4, th.pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Fabric & Technique */}
        <div className="space-y-1.5 border-t border-[#E6DDD0] pt-2.5 text-[11px] leading-snug text-[#4A423A]">
          <div>
            <span className="font-bold text-[#1B1815]">{isAr ? 'القماش: ' : 'Fabric: '}</span>
            {isAr ? regionMeta.fabricAr : regionMeta.fabricEn}
          </div>
          <div>
            <span className="font-bold text-[#1B1815]">{isAr ? 'الأسلوب: ' : 'Technique: '}</span>
            {isAr ? regionMeta.techniqueAr : regionMeta.techniqueEn}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-8 lg:px-8 animate-fade-up">
      {/* Header + Atlas KPIs + Quick Actions */}
      <div className="mb-5 flex flex-col gap-3.5 sm:mb-6 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#A8202A]">
            <Compass className="h-3.5 w-3.5" />
            <span>{isAr ? 'أطلس طبوغرافي حقيقي • SRTM & Natural Earth' : 'SRTM 3D Relief & Natural Earth 1:10m'}</span>
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#1B1815] sm:text-5xl">
            {isAr ? 'أطلس التطريز الفلسطيني التفاعلي' : 'The Tatreez Heritage Atlas'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5C5349]">
            {isAr
              ? 'استكشف تاريخ الألوان والغرز عبر تضاريس فلسطين الحقيقية: بدّل بين التضاريس ثلاثية الأبعاد والرق التاريخي والوضع الليلي، قرّب حتى 5.5×، وقارن بين البلدات.'
              : 'Journey across historic Palestine on real SRTM 3D topographic relief. Switch between relief, museum parchment, and night illumination, zoom up to 5.5× into village clusters, and explore live stitch analytics.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-4 py-2 text-xs shadow-2xs">
            <span>
              <strong className="font-mono text-[#1B1815]">{totalOriginsCount}</strong>{' '}
              <span className="text-[#6C6257]">{isAr ? 'منطقة' : 'origins'}</span>
            </span>
            <span className="h-3 w-px bg-[#E6DDD0]" />
            <span>
              <strong className="font-mono text-[#1B1815]">{catalog.length}</strong>{' '}
              <span className="text-[#6C6257]">{isAr ? 'وحدة' : 'motifs'}</span>
            </span>
            <span className="h-3 w-px bg-[#E6DDD0]" />
            <span>
              <strong className="font-mono text-[#1B1815]">6</strong>{' '}
              <span className="text-[#6C6257]">{isAr ? 'أقاليم' : 'zones'}</span>
            </span>
          </div>

          <button
            onClick={handleToggleTour}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-xs transition ${
              tourActive
                ? 'border-[#A8202A] bg-[#A8202A] text-white'
                : 'border-[#A8202A]/40 bg-[#FFFDF9] text-[#A8202A] hover:bg-[#F5E5E6]'
            }`}
          >
            {tourActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>
              {tourActive
                ? isAr
                  ? 'إنهاء الجولة'
                  : 'End Tour'
                : isAr
                  ? 'جولة تراثية من الشمال للجنوب'
                  : 'North→South Tour'}
            </span>
          </button>

          <button
            onClick={() => {
              setTourActive(false);
              setPanelMode((m) => (m === 'compare' ? 'dossier' : 'compare'));
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-xs transition ${
              panelMode === 'compare'
                ? 'border-[#C49238] bg-[#C49238] text-[#1B1815] tz-preserve-dark-ink'
                : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#C49238] hover:text-[#1B1815]'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{isAr ? 'مقارنة منطقتين' : 'Compare Regions'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* START: Interactive Topographic Atlas */}
        <div className="flex flex-col gap-3 lg:col-span-5 lg:sticky lg:top-20 lg:self-start">
          {/* Map Style + Data Lens Switchers */}
          <div className="atelier-card flex flex-col gap-2 rounded-2xl p-2.5">
            {/* 3 Realistic Map Style Tabs */}
            <div className="flex items-center gap-1 rounded-xl bg-[#F3ECE0] p-1">
              {(
                [
                  { id: 'relief', en: '3D Relief', ar: 'تضاريس ٣D', icon: Mountain },
                  { id: 'parchment', en: 'Parchment', ar: 'رق تاريخي', icon: ScrollText },
                  { id: 'night', en: 'Night Atlas', ar: 'أطلس ليلي', icon: Moon },
                ] as const
              ).map((st) => {
                const Icon = st.icon;
                const active = mapStyle === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => setMapStyleOverride({ theme, style: st.id })}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
                      active
                        ? st.id === 'night'
                          ? 'bg-[#0F1B2B] text-[#FFE18D] shadow-xs'
                          : st.id === 'parchment'
                            ? 'bg-[#7A5432] text-[#FFF8EC] shadow-xs'
                            : 'bg-[#FFFDF9] text-[#1B1815] shadow-xs'
                        : 'text-[#5C5349] hover:text-[#1B1815]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{isAr ? st.ar : st.en}</span>
                  </button>
                );
              })}
            </div>

            {/* 4 Data Lenses */}
            <div className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap sm:items-center">
              {(
                [
                  { id: 'palette', en: 'Palette', ar: 'الألوان', icon: Palette },
                  { id: 'density', en: 'Density', ar: 'الكثافة', icon: Flame },
                  { id: 'complexity', en: 'Complexity', ar: 'التعقيد', icon: Layers },
                  { id: 'theme', en: 'Themes', ar: 'المواضيع', icon: Sparkles },
                ] as const
              ).map((lens) => {
                const Icon = lens.icon;
                const active = mapLens === lens.id;
                return (
                  <button
                    key={lens.id}
                    onClick={() => setMapLens(lens.id)}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                      active
                        ? 'bg-[#1B1815] text-white shadow-2xs'
                        : 'text-[#5C5349] hover:bg-[#F3ECE0] hover:text-[#1B1815]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{isAr ? lens.ar : lens.en}</span>
                  </button>
                );
              })}
            </div>

            {mapLens === 'theme' && (
              <div className="flex flex-wrap gap-1 border-t border-[#EFE8DC] pt-2">
                {Object.entries(THEME_LABELS).map(([slug, lbl]) => {
                  const active = spotlightTheme === slug;
                  return (
                    <button
                      key={slug}
                      onClick={() => setSpotlightTheme(slug)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
                        active
                          ? 'bg-[#A8202A] text-white'
                          : 'bg-[#F7F3EC] text-[#5C5349] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {isAr ? lbl.ar : lbl.en}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Map Frame */}
          <div
            className="atelier-card relative overflow-hidden rounded-3xl p-2 transition-colors duration-300"
            style={{ backgroundColor: styleTheme.frameBg }}
          >
            <div
              ref={mapContainerRef}
              className="relative overflow-hidden rounded-2xl border transition-colors duration-300"
              style={{
                borderColor: styleTheme.frameBorder,
                backgroundColor: styleTheme.svgBg,
              }}
            >
              {/* Top-left Cartographic Title ("Palestine") + Zoom Hint */}
              <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex flex-col items-start gap-1.5 sm:left-3.5 sm:top-3.5">
                <div
                  className={`rounded-2xl border px-2.5 py-1.5 shadow-sm backdrop-blur-sm sm:px-3.5 sm:py-2 ${
                    mapStyle === 'night'
                      ? 'border-[#E8C675]/35 bg-[#0B131E]/75 text-[#FFFDF5]'
                      : mapStyle === 'parchment'
                        ? 'tz-preserve-dark-ink border-[#8E724D]/40 bg-[#F9F0DE]/92 text-[#2A1F15]'
                        : 'border-white/55 bg-[#FFFDF9]/90 text-[#1B1815]'
                  }`}
                >
                  <div className="font-serif text-base font-bold leading-none tracking-wide sm:text-2xl">
                    Palestine
                  </div>
                  <div
                    className={`mt-0.5 font-arabic text-xs leading-none sm:mt-1 sm:text-sm ${
                      mapStyle === 'night' ? 'text-[#FFE18D]' : 'text-[#A8202A]'
                    }`}
                  >
                    فلسطين
                  </div>
                </div>

                {camera.zoom > 1.05 && (
                  <div className="rounded-full bg-[#1B1815]/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-xs">
                    {camera.zoom.toFixed(1)}× · {isAr ? 'اسحب للتحريك' : 'Drag to pan'}
                  </div>
                )}
              </div>

              {/* Floating Controls at Top-Right (clear of top-left "Palestine" title in both LTR & RTL) */}
              <div className="absolute right-2.5 top-2.5 z-20 flex flex-col gap-1.5 sm:right-3 sm:top-3">
                <button
                  onClick={() => handleZoomStep(0.65)}
                  title={isAr ? 'تكبير (أو Ctrl+عجلة الفأرة)' : 'Zoom in (or Ctrl+Scroll)'}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8CCB9] bg-[#FFFDF9]/92 text-[#1B1815] shadow-sm backdrop-blur-xs transition hover:border-[#A8202A] hover:text-[#A8202A] sm:h-8 sm:w-8"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleZoomStep(-0.65)}
                  title={isAr ? 'تصغير' : 'Zoom out'}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8CCB9] bg-[#FFFDF9]/92 text-[#1B1815] shadow-sm backdrop-blur-xs transition hover:border-[#A8202A] hover:text-[#A8202A] sm:h-8 sm:w-8"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setCamera({ zoom: 1, panX: 0, panY: 0 })}
                  title={isAr ? 'إعادة ضبط العرض' : 'Reset map view'}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8CCB9] bg-[#FFFDF9]/92 text-[#1B1815] shadow-sm backdrop-blur-xs transition hover:border-[#A8202A] hover:text-[#A8202A] sm:h-8 sm:w-8"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setShowRoutes((v) => !v)}
                  title={isAr ? 'إظهار/إخفاء مسارات التطريز والنسيج' : 'Toggle craft & trade routes'}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur-xs transition sm:h-8 sm:w-8 ${
                    showRoutes
                      ? mapStyle === 'night'
                        ? 'border-[#FFD56E] bg-[#C49238] text-[#09111B]'
                        : 'border-[#A8202A] bg-[#A8202A] text-white'
                      : 'border-[#D8CCB9] bg-[#FFFDF9]/92 text-[#5C5349] hover:text-[#1B1815]'
                  }`}
                >
                  <Route className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Guided Tour Floating Bar (bottom-anchored so it never overlaps title or zoom controls) */}
              {tourActive && (
                <div className="absolute inset-x-3 bottom-3 z-30 rounded-2xl border border-[#A8202A]/25 bg-[#FFFDF9]/95 p-2.5 shadow-lg backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[9px] font-bold uppercase tracking-widest text-[#A8202A]">
                        {isAr ? 'جولة التراث' : 'Heritage Tour'} · {tourIndex + 1} / {HERITAGE_TOUR_STOPS.length}
                      </div>
                      <div className="truncate font-serif text-base font-bold text-[#1B1815]">
                        {isAr ? activeRegion.nameAr : activeRegion.nameEn}{' '}
                        <span className="font-arabic text-sm font-normal text-[#A8202A]">
                          {isAr ? activeRegion.nameEn : activeRegion.nameAr}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => jumpToTourStop(tourIndex - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E6DDD0] bg-white text-[#1B1815] hover:border-[#A8202A]"
                        title={isAr ? 'السابق' : 'Previous stop'}
                      >
                        <ChevronLeft className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
                      </button>
                      <button
                        onClick={() => setTourPaused((p) => !p)}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[#A8202A] text-white hover:bg-[#85161F]"
                        title={tourPaused ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}
                      >
                        {tourPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={() => jumpToTourStop(tourIndex + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E6DDD0] bg-white text-[#1B1815] hover:border-[#A8202A]"
                        title={isAr ? 'التالي' : 'Next stop'}
                      >
                        <ChevronRight className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                    <div
                      className="h-full rounded-full bg-[#A8202A] transition-all duration-500"
                      style={{
                        width: `${((tourIndex + 1) / HERITAGE_TOUR_STOPS.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Real SRTM Web Mercator SVG Atlas (520×840) */}
              <div dir="ltr" className="w-full">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                  preserveAspectRatio="xMidYMid meet"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onPointerLeave={() => {
                    setCursorGeo(null);
                    setHoveredSlug(null);
                  }}
                  onDoubleClick={handleDoubleClickMap}
                  className={`block h-[420px] w-full max-h-[62dvh] select-none sm:h-[620px] sm:max-h-[82dvh] lg:h-[680px] ${
                    camera.zoom > 1.02 ? 'touch-none' : 'touch-pan-y'
                  } ${
                    camera.zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'
                  }`}
                >
                  <defs>
                    <radialGradient id="densityHeat">
                      <stop offset="0%" stopColor={mapStyle === 'night' ? '#FF5E6C' : '#A8202A'} stopOpacity="0.68" />
                      <stop offset="48%" stopColor={mapStyle === 'night' ? '#F2A541' : '#C47228'} stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#C49238" stopOpacity="0" />
                    </radialGradient>
                    <filter id="nightGlow" x="-40%" y="-40%" width="180%" height="180%">
                      <feGaussianBlur stdDeviation="2.2" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Base background fill */}
                  <rect width={MAP_W} height={MAP_H} fill={styleTheme.svgBg} />

                  {/* Zoomable & Pannable World Group */}
                  <g
                    transform={mapTransform}
                    style={{
                      transition: isDragging
                        ? 'none'
                        : 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {/* Real SRTM 3D Topographic / Parchment / Night Relief Raster */}
                    <image
                      href={`/tatreez/maps/palestine-${mapStyle}.png`}
                      x="0"
                      y="0"
                      width={MAP_W}
                      height={MAP_H}
                      preserveAspectRatio="none"
                    />

                    {/* Projected Lat/Lon Graticule Lines (30°N–33°N, 34°E–36°E) */}
                    <g pointerEvents="none">
                      {GRATICULE_LATS.map((lat) => (
                        <g key={`lat-${lat.lat}`}>
                          <line
                            x1="0"
                            y1={lat.y}
                            x2={MAP_W}
                            y2={lat.y}
                            stroke={styleTheme.graticuleStroke}
                            strokeWidth={0.75 * Math.max(0.45, invScale)}
                            strokeDasharray="4 4"
                            opacity={styleTheme.graticuleOpacity}
                          />
                          <text
                            x={8}
                            y={lat.y - 3.5 * invScale}
                            fontSize={8.5 * Math.max(0.55, invScale)}
                            fontFamily="JetBrains Mono, monospace"
                            fontWeight="600"
                            fill={styleTheme.graticuleText}
                            stroke={styleTheme.graticuleHalo}
                            strokeWidth={2 * Math.max(0.5, invScale)}
                            paintOrder="stroke fill"
                            opacity="0.72"
                          >
                            {lat.lat}°N
                          </text>
                        </g>
                      ))}
                      {GRATICULE_LONS.map((lon) => (
                        <g key={`lon-${lon.lon}`}>
                          <line
                            x1={lon.x}
                            y1="0"
                            x2={lon.x}
                            y2={MAP_H}
                            stroke={styleTheme.graticuleStroke}
                            strokeWidth={0.75 * Math.max(0.45, invScale)}
                            strokeDasharray="4 4"
                            opacity={styleTheme.graticuleOpacity}
                          />
                          <text
                            x={lon.x + 4 * invScale}
                            y={MAP_H - 12}
                            fontSize={8.5 * Math.max(0.55, invScale)}
                            fontFamily="JetBrains Mono, monospace"
                            fontWeight="600"
                            fill={styleTheme.graticuleText}
                            stroke={styleTheme.graticuleHalo}
                            strokeWidth={2 * Math.max(0.5, invScale)}
                            paintOrder="stroke fill"
                            opacity="0.72"
                          >
                            {lon.lon}°E
                          </text>
                        </g>
                      ))}
                    </g>

                    {/* Natural Earth 1:10m Water Shorelines & Jordan River */}
                    <g pointerEvents="none" fill="none" strokeLinecap="round" strokeLinejoin="round">
                      {JORDAN_RIVER_PATHS.map((d, i) => (
                        <path
                          key={`jr-${i}`}
                          d={d}
                          stroke={styleTheme.riverStroke}
                          strokeWidth={1.35 * Math.max(0.5, invScale)}
                          opacity={mapStyle === 'night' ? 0.65 : 0.72}
                        />
                      ))}
                      {SEA_OF_GALILEE_PATHS.map((d, i) => (
                        <path
                          key={`sg-${i}`}
                          d={d}
                          stroke={styleTheme.waterStroke}
                          strokeWidth={0.95 * Math.max(0.5, invScale)}
                          opacity={0.72}
                        />
                      ))}
                      {DEAD_SEA_PATHS.map((d, i) => (
                        <path
                          key={`ds-${i}`}
                          d={d}
                          stroke={styleTheme.waterStroke}
                          strokeWidth={0.95 * Math.max(0.5, invScale)}
                          opacity={0.72}
                        />
                      ))}
                    </g>

                    {/* Delicate Projected Geographic Micro-Labels */}
                    <g pointerEvents="none">
                      {projectedGeoLabels.map((lbl) => {
                        const fSize = (lbl.size ?? 9) * Math.max(0.62, invScale);
                        return (
                          <text
                            key={lbl.id}
                            x={lbl.x}
                            y={lbl.y}
                            textAnchor="middle"
                            transform={
                              lbl.rotate
                                ? `rotate(${lbl.rotate} ${lbl.x} ${lbl.y})`
                                : undefined
                            }
                            fontSize={fSize}
                            fontWeight={lbl.isWater ? '600' : '700'}
                            fontStyle={lbl.isWater ? 'italic' : 'normal'}
                            letterSpacing={
                              isAr
                                ? undefined
                                : lbl.id === 'med' || lbl.id === 'sinai' || lbl.id === 'dead-sea'
                                  ? '1.6'
                                  : '0.5'
                            }
                            fill={styleTheme.geoText}
                            stroke={styleTheme.geoHalo}
                            strokeWidth={2.2 * Math.max(0.5, invScale)}
                            paintOrder="stroke fill"
                            opacity={mapStyle === 'night' ? 0.72 : 0.68}
                          >
                            {isAr ? lbl.ar : lbl.en}
                          </text>
                        );
                      })}
                    </g>

                    {/* Density Heatmap Blooms */}
                    {mapLens === 'density' &&
                      plottedRegions.map(({ region, count }) => {
                        const norm = Math.sqrt(count / maxTownCount);
                        const r = 18 + norm * 62;
                        return (
                          <circle
                            key={`heat-${region.slug}`}
                            cx={region.x}
                            cy={region.y}
                            r={r}
                            fill="url(#densityHeat)"
                            opacity={0.48 + norm * 0.45}
                            className="pointer-events-none"
                          />
                        );
                      })}

                    {/* Toggleable Cultural Craft & Trade Routes */}
                    {showRoutes && (
                      <g
                        fill="none"
                        filter={styleTheme.routeGlow ? 'url(#nightGlow)' : undefined}
                      >
                        {CULTURAL_LINKS.map((link) => {
                          const a = regionLookup.get(link.from);
                          const b = regionLookup.get(link.to);
                          if (!a || !b) return null;
                          const mx = (a.x + b.x) / 2;
                          const my = (a.y + b.y) / 2;
                          const dist = Math.hypot(b.x - a.x, b.y - a.y);
                          const nx = -(b.y - a.y) / Math.max(1, dist);
                          const ny = (b.x - a.x) / Math.max(1, dist);
                          const bend = Math.min(34, Math.max(10, dist * 0.2));
                          const pathD = `M ${a.x} ${a.y} Q ${mx + nx * bend} ${my + ny * bend} ${b.x} ${b.y}`;
                          const active =
                            selectedSlug === link.from ||
                            selectedSlug === link.to ||
                            hoveredSlug === link.from ||
                            hoveredSlug === link.to;
                          return (
                            <path
                              key={`${link.from}-${link.to}`}
                              d={pathD}
                              stroke={active ? styleTheme.routeActive : styleTheme.routeBase}
                              strokeWidth={(active ? 2.6 : 1.25) * Math.max(0.5, invScale)}
                              strokeDasharray={active ? '7 5' : '4 5'}
                              opacity={
                                active
                                  ? mapStyle === 'night' ? 0.96 : 0.9
                                  : mapStyle === 'night' ? 0.42 : 0.38
                              }
                              className={active ? 'animate-thread-flow' : undefined}
                            />
                          );
                        })}
                      </g>
                    )}

                    {/* Compare Mode Golden Connector Arc */}
                    {compareArc && (
                      <path
                        d={compareArc.d}
                        fill="none"
                        stroke={mapStyle === 'night' ? '#FFE18D' : '#C49238'}
                        strokeWidth={3.6 * Math.max(0.5, invScale)}
                        strokeDasharray="8 5"
                        filter={styleTheme.routeGlow ? 'url(#nightGlow)' : undefined}
                        className="animate-thread-flow pointer-events-none"
                      />
                    )}

                    {/* Plotted Town Pins (sorted so hovered/compare/selected render on top) */}
                    {[...plottedRegions]
                      .sort((a, b) => {
                        const rank = (slug: string) =>
                          slug === selectedSlug
                            ? 4
                            : panelMode === 'compare' && slug === compareSlug
                              ? 3
                              : slug === hoveredSlug
                                ? 2
                                : 1;
                        return rank(a.region.slug) - rank(b.region.slug);
                      })
                      .map(({ region, stats, count }) => {
                      const isSelected = region.slug === selectedSlug;
                      const isCompareTarget = panelMode === 'compare' && region.slug === compareSlug;
                      const isHovered = region.slug === hoveredSlug;
                      const isInZone = activeZone === 'all' || region.zone === activeZone;
                      const regPal = REGIONAL_PALETTES.find((p) => p.id === region.paletteId);
                      const themeCount = stats.themeCounts[spotlightTheme] ?? 0;

                      let fillColor = regPal?.colors[0] ?? '#A8202A';
                      let baseRadius = Math.min(13, Math.max(5.4, 4.8 + Math.sqrt(count / maxTownCount) * 8));
                      let pinOpacity = isInZone ? 1 : 0.3;

                      if (mapLens === 'density') {
                        fillColor = count >= 70 ? '#7E131D' : count >= 15 ? '#A8202A' : '#C47228';
                        if (mapStyle === 'night') {
                          fillColor = count >= 70 ? '#FF4D5A' : count >= 15 ? '#F58A29' : '#FFD166';
                        }
                        baseRadius = Math.min(14.5, Math.max(5, 4.5 + Math.sqrt(count / maxTownCount) * 9.5));
                      } else if (mapLens === 'complexity') {
                        fillColor = getComplexityColor(stats.avgStitches);
                        baseRadius = Math.min(11.8, Math.max(5.5, 5 + Math.min(1, stats.avgStitches / 1400) * 6.4));
                      } else if (mapLens === 'theme') {
                        if (themeCount === 0) {
                          fillColor = mapStyle === 'night' ? '#485A6E' : '#B8AEA0';
                          baseRadius = 4;
                          pinOpacity = isSelected || isHovered ? 0.92 : 0.3;
                        } else {
                          fillColor = mapStyle === 'night' ? '#FFD166' : '#A8202A';
                          baseRadius = Math.min(
                            14.5,
                            Math.max(5.6, 5.2 + Math.sqrt(themeCount / maxSpotlightCount) * 8.8),
                          );
                          pinOpacity = isInZone ? 1 : 0.42;
                        }
                      }

                      if (isSelected) fillColor = mapStyle === 'night' ? '#FF5E6C' : '#A8202A';
                      if (isCompareTarget) fillColor = '#D9A438';

                      const rScaled =
                        (isSelected || isCompareTarget
                          ? baseRadius + 2.2
                          : isHovered
                            ? baseRadius + 1.5
                            : baseRadius) * invScale;
                      const lbl = getLabelAnchor(region);
                      const showLabel =
                        showAllLabels ||
                        isSelected ||
                        isCompareTarget ||
                        isHovered ||
                        camera.zoom >= 1.7 ||
                        (activeZone !== 'all' && region.zone === activeZone && count >= 4) ||
                        (activeZone === 'all' && (count >= 18 || LANDMARK_SLUGS.has(region.slug)));

                      const fontSize = (isSelected || isCompareTarget ? 13 : isHovered ? 12 : 10.2) * invScale;

                      return (
                        <g
                          key={region.slug}
                          role="button"
                          tabIndex={0}
                          aria-label={
                            isAr
                              ? `${region.nameAr} (${count} وحدة)`
                              : `${region.nameEn} (${count} motifs)`
                          }
                          opacity={pinOpacity}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (wasDraggedRef.current) return;
                            const assignB = panelMode === 'compare' && (e.shiftKey || (region.slug !== selectedSlug && !isCompareTarget));
                            handleSelectRegion(region.slug, false, assignB ? 'b' : 'a');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectRegion(region.slug, false, 'a');
                            }
                          }}
                          onMouseEnter={() => setHoveredSlug(region.slug)}
                          onMouseLeave={() => setHoveredSlug(null)}
                          className="cursor-pointer transition-opacity duration-300 focus:outline-none"
                        >
                          {/* Invisible touch-friendly hit target */}
                          <circle
                            cx={region.x}
                            cy={region.y}
                            r={Math.max(rScaled, 13 * invScale)}
                            fill="transparent"
                          />
                          {(isSelected || isCompareTarget) && (
                            <circle
                              cx={region.x}
                              cy={region.y}
                              r={rScaled + 8 * invScale}
                              fill={isCompareTarget ? '#D9A438' : styleTheme.pinHalo}
                              opacity={mapStyle === 'night' ? 0.36 : 0.28}
                              className="animate-pin-pulse pointer-events-none"
                            />
                          )}
                          <circle
                            cx={region.x}
                            cy={region.y}
                            r={rScaled}
                            fill={fillColor}
                            stroke={styleTheme.pinStroke}
                            strokeWidth={(isSelected || isCompareTarget ? 2.6 : 1.7) * invScale}
                            filter={
                              mapStyle === 'night' && (isSelected || isCompareTarget || isHovered)
                                ? 'url(#nightGlow)'
                                : undefined
                            }
                          />
                          {panelMode === 'compare' && (isSelected || isCompareTarget) && (
                            <text
                              x={region.x}
                              y={region.y + 3.4 * invScale}
                              textAnchor="middle"
                              fontSize={9 * invScale}
                              fontWeight="800"
                              fill="#FFFFFF"
                              className="pointer-events-none"
                            >
                              {isSelected ? 'A' : 'B'}
                            </text>
                          )}
                          {showLabel && (
                            <text
                              x={region.x + lbl.dx * invScale}
                              y={region.y + lbl.dy * invScale}
                              textAnchor={lbl.anchor}
                              fontSize={fontSize}
                              fontWeight={isSelected || isCompareTarget ? '800' : '700'}
                              fill={
                                isSelected
                                  ? styleTheme.labelSelected
                                  : isCompareTarget
                                    ? styleTheme.labelCompare
                                    : styleTheme.labelFill
                              }
                              stroke={styleTheme.labelHalo}
                              strokeWidth={3.1 * invScale}
                              paintOrder="stroke fill"
                              className="pointer-events-none"
                            >
                              {isAr ? region.nameAr : region.nameEn}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* 8-Point Tatreez-Star Compass Rose */}
                    <g transform="translate(464 78)" className="pointer-events-none" opacity="0.88">
                      <circle r="24" fill={styleTheme.compassBg} fillOpacity="0.8" stroke={styleTheme.compassStroke} strokeWidth="1" />
                      <path d="M 0 -20 L 4.2 -4.2 L 20 0 L 4.2 4.2 L 0 20 L -4.2 4.2 L -20 0 L -4.2 -4.2 Z" fill="#A8202A" fillOpacity="0.86" />
                      <path d="M -12.5 -12.5 L 0 -3.2 L 12.5 -12.5 L 3.2 0 L 12.5 12.5 L 0 3.2 L -12.5 12.5 L -3.2 0 Z" fill="#C49238" fillOpacity="0.84" />
                      <circle r="3.4" fill={styleTheme.compassBg} stroke="#85161F" strokeWidth="0.9" />
                      <text
                        y="-28"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="800"
                        fill={styleTheme.compassN}
                        stroke={styleTheme.labelHalo}
                        strokeWidth="2.4"
                        paintOrder="stroke fill"
                      >
                        {isAr ? 'ش' : 'N'}
                      </text>
                    </g>
                  </g>

                  {/* Fixed Viewport Decorative Frame */}
                  <rect
                    x="6"
                    y="6"
                    width={MAP_W - 12}
                    height={MAP_H - 12}
                    rx="14"
                    fill="none"
                    stroke={styleTheme.outerFrame}
                    strokeWidth="1"
                    strokeDasharray="6 4"
                    opacity="0.4"
                    pointerEvents="none"
                  />

                  {/* Dynamic Real-World Scale Bar (always crisp in viewport space!) */}
                  <g
                    transform={`translate(${MAP_W - scaleBar.svgWidth - 20} ${MAP_H - 42})`}
                    pointerEvents="none"
                  >
                    <rect
                      x="-8"
                      y="-20"
                      width={scaleBar.svgWidth + 16}
                      height="32"
                      rx="6"
                      fill={styleTheme.scaleBg}
                      stroke={styleTheme.outerFrame}
                      strokeOpacity="0.35"
                      strokeWidth="0.8"
                    />
                    <text
                      x={scaleBar.svgWidth / 2}
                      y="-6"
                      textAnchor="middle"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                      fill={styleTheme.scaleText}
                    >
                      {scaleBar.km} {isAr ? 'كم' : 'km'}
                    </text>
                    <rect
                      x="0"
                      y="0"
                      width={scaleBar.svgWidth / 2}
                      height="5"
                      fill={styleTheme.scaleBarA}
                      stroke={styleTheme.scaleBarA}
                      strokeWidth="0.7"
                    />
                    <rect
                      x={scaleBar.svgWidth / 2}
                      y="0"
                      width={scaleBar.svgWidth / 2}
                      height="5"
                      fill={styleTheme.scaleBarB}
                      stroke={styleTheme.scaleBarA}
                      strokeWidth="0.7"
                    />
                  </g>
                </svg>
              </div>

              {/* Interactive Minimap Inset (auto-shown when zoom >= 1.45 & tour inactive) */}
              {camera.zoom >= 1.45 && !tourActive && (
                <div
                  className={`absolute start-3 z-20 overflow-hidden rounded-xl border p-1.5 shadow-lg backdrop-blur-md transition-all duration-200 ${
                    hoveredItem ? 'bottom-[90px]' : 'bottom-3'
                  }`}
                  style={{
                    backgroundColor: styleTheme.minimapBg,
                    borderColor: styleTheme.frameBorder,
                  }}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 px-0.5 text-[8px] font-bold uppercase tracking-wider" style={{ color: styleTheme.scaleText }}>
                    <span>{isAr ? 'الخريطة' : 'Inset'}</span>
                    <span className="font-mono">{camera.zoom.toFixed(1)}×</span>
                  </div>
                  <svg
                    width={MINIMAP_W}
                    height={MINIMAP_H}
                    viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                    onClick={handleMinimapClick}
                    className="block cursor-pointer rounded-md"
                  >
                    <title>{isAr ? 'اضغط للانتقال داخل الخريطة' : 'Click to pan map'}</title>
                    <image
                      href={`/tatreez/maps/palestine-${mapStyle}.png`}
                      x="0"
                      y="0"
                      width={MAP_W}
                      height={MAP_H}
                      preserveAspectRatio="none"
                    />
                    <rect
                      x={minimapRect.x}
                      y={minimapRect.y}
                      width={minimapRect.width}
                      height={minimapRect.height}
                      fill={mapStyle === 'night' ? 'rgba(255, 209, 102, 0.22)' : 'rgba(168, 32, 42, 0.2)'}
                      stroke={mapStyle === 'night' ? '#FFD166' : '#A8202A'}
                      strokeWidth="12"
                      rx="6"
                    />
                  </svg>
                </div>
              )}

              {/* Floating Live Hover Preview Card */}
              {hoveredItem && !tourActive && (
                <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-center gap-3 rounded-2xl border border-[#DFD4C2] bg-[#FFFDF9]/95 p-2.5 shadow-lg backdrop-blur-md">
                  <div className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-xl border border-[#E6DDD0]">
                    {hoveredMatrix ? (
                      <MotifCanvas
                        matrix={hoveredMatrix}
                        palette={hoveredPaletteColors}
                        cloth={theme === 'dark' ? CLOTH_PRESETS[2] : CLOTH_PRESETS[0]}
                        style="cross"
                        padding={5}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-[#F7F3EC] px-1 text-center text-[9px] font-semibold text-[#6C6257]">
                        {hoveredItem.count === 0
                          ? isAr ? 'قريباً' : '0 yet'
                          : hoveredItem.region.nameEn}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="truncate font-serif text-base font-bold text-[#1B1815]">
                        {hoveredItem.region.nameEn}{' '}
                        <span className="font-arabic text-sm text-[#A8202A]">
                          {hoveredItem.region.nameAr}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#EFE8DC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1B1815]">
                        {hoveredItem.count === 0
                          ? isAr ? '0 وحدات بعد' : '0 motifs yet'
                          : mapLens === 'theme'
                            ? `${hoveredItem.stats.themeCounts[spotlightTheme] ?? 0} ${isAr ? activeThemeLabel.ar : activeThemeLabel.en}`
                            : `${hoveredItem.count} ${isAr ? 'وحدة' : 'motifs'}`}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#5C5349]">
                      <span className="truncate font-semibold">
                        {isAr ? hoveredItem.region.signatureAr : hoveredItem.region.signatureEn}
                      </span>
                      {hoveredItem.region.elevationM !== undefined && (
                        <span className="shrink-0 font-mono text-[#6C6257]">
                          · {hoveredItem.region.elevationM}m
                        </span>
                      )}
                      {hoveredItem.count > 0 && (
                        <span className="shrink-0 font-mono text-[#6C6257]">
                          · Ø {hoveredItem.stats.avgStitches} st
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex gap-1">
                      {(REGIONAL_PALETTES.find((p) => p.id === hoveredItem.region.paletteId)?.colors ?? [])
                        .slice(0, 5)
                        .map((hex, i) => (
                          <span
                            key={i}
                            className="h-2.5 w-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Compact Zoom Slider + Live Coordinates + Legend Footer */}
            <div
              className="mt-2 flex flex-col gap-2 px-2 pb-1 text-[10px]"
              style={{ color: mapStyle === 'night' ? '#CBD8E4' : '#3D342C' }}
            >
              {/* Zoom Slider + Coordinates HUD */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">
                    {camera.zoom.toFixed(1)}×
                  </span>
                  <input
                    type="range"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={0.1}
                    value={camera.zoom}
                    onChange={(e) => handleSetZoom(parseFloat(e.target.value))}
                    aria-label={isAr ? 'مستوى تقريب الخريطة' : 'Map zoom level'}
                    className="h-1.5 w-24 cursor-pointer accent-[#A8202A]"
                  />
                </div>

                {readoutCoords && (
                  <div
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      mapStyle === 'night'
                        ? 'bg-white/10 text-[#FFE18D]'
                        : 'bg-[#FFFDF9]/75 text-[#3D342C]'
                    }`}
                  >
                    {readoutCoords.lat.toFixed(3)}°N, {readoutCoords.lon.toFixed(3)}°E
                    {!cursorGeo && activeRegionElev !== undefined && (
                      <span> · {activeRegionElev}m</span>
                    )}
                  </div>
                )}
              </div>

              {/* Legend + Toggles Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {mapLens === 'palette' && (
                    <span>
                      {isAr
                        ? 'الحجم = عدد الوحدات · اللون = حرير المنطقة'
                        : 'Pin size = count · Color = regional silk'}
                    </span>
                  )}
                  {mapLens === 'density' && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: mapStyle === 'night' ? '#FFD166' : '#C47228' }}
                      />{' '}
                      {isAr ? 'قليل' : 'Few'}
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: mapStyle === 'night' ? '#F58A29' : '#A8202A' }}
                      />{' '}
                      {isAr ? 'متوسط' : 'Rich'}
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: mapStyle === 'night' ? '#FF4D5A' : '#7E131D' }}
                      />{' '}
                      {isAr ? 'تركّز عالٍ' : 'Peak'}
                    </span>
                  )}
                  {mapLens === 'complexity' && (
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-0.5"><span className="h-2 w-2 rounded-full bg-[#4A6E4A]" />&lt;550</span>
                      <span className="inline-flex items-center gap-0.5"><span className="h-2 w-2 rounded-full bg-[#C47228]" />550+</span>
                      <span className="inline-flex items-center gap-0.5"><span className="h-2 w-2 rounded-full bg-[#A8202A]" />800+</span>
                      <span className="inline-flex items-center gap-0.5"><span className="h-2 w-2 rounded-full bg-[#6B1325]" />1100+</span>
                    </span>
                  )}
                  {mapLens === 'theme' && (
                    <span>
                      {isAr
                        ? `يُبرز البلدات التي تضم «${activeThemeLabel.ar}»`
                        : `Highlighting “${activeThemeLabel.en}”`}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setShowAllLabels((v) => !v)}
                    title={
                      isAr
                        ? 'إظهار أو إخفاء جميع أسماء البلدات على الخريطة'
                        : 'Show or hide all town labels on the map'
                    }
                    className={`rounded-full border px-2 py-0.5 font-semibold transition ${
                      showAllLabels
                        ? 'border-[#C49238] bg-[#C49238] text-[#1B1815]'
                        : mapStyle === 'night'
                          ? 'border-white/25 bg-white/10 text-[#E6EEF6] hover:border-[#FFD166]'
                          : 'border-[#B8AA95] bg-[#FFFDF9]/90 text-[#3D342C] hover:border-[#A8202A]'
                    }`}
                  >
                    {isAr
                      ? showAllLabels ? 'إخفاء الأسماء' : 'كل الأسماء'
                      : showAllLabels ? 'Hide Labels' : 'All Labels'}
                  </button>

                  <button
                    onClick={() => handleSelectRegion('all-areas', true)}
                    className={`rounded-full border px-2.5 py-0.5 font-semibold transition ${
                      selectedSlug === 'all-areas'
                        ? 'border-[#A8202A] bg-[#A8202A] text-white'
                        : mapStyle === 'night'
                          ? 'border-white/25 bg-white/10 text-[#E6EEF6] hover:border-[#FFD166]'
                          : 'border-[#B8AA95] bg-[#FFFDF9]/85 text-[#4A423A] hover:border-[#A8202A]'
                    }`}
                  >
                    {isAr ? `عموم فلسطين (${allAreasCount})` : `All Areas (${allAreasCount})`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* END: Zone Filter, Town Selector, Dossier/Compare, Full Gallery */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Cultural Zone Filter + All-Origin Town Search */}
          <div className="atelier-card rounded-3xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => handleSelectZone('all')}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  activeZone === 'all'
                    ? 'border-[#1B1815] bg-[#1B1815] text-white'
                    : 'border-[#E6DDD0] bg-[#FAF6EE] text-[#4A423A] hover:border-[#1B1815]'
                }`}
              >
                {isAr ? 'كل فلسطين' : 'All Palestine'}
              </button>
              {CULTURAL_ZONES.map((z) => {
                const active = activeZone === z.id;
                return (
                  <button
                    key={z.id}
                    onClick={() => handleSelectZone(z.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? 'border-transparent text-white shadow-2xs'
                        : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/50'
                    }`}
                    style={active ? { backgroundColor: z.color } : undefined}
                  >
                    {!active && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: z.color }}
                      />
                    )}
                    <span>{isAr ? z.nameAr : z.nameEn}</span>
                  </button>
                );
              })}
            </div>

            {activeZone !== 'all' && (
              <p className="mt-2.5 text-xs text-[#5C5349]">
                {isAr
                  ? getCulturalZoneInfo(activeZone)?.summaryAr
                  : getCulturalZoneInfo(activeZone)?.summaryEn}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C6257]" />
                <input
                  value={townSearch}
                  onChange={(e) => setTownSearch(e.target.value)}
                  placeholder={
                    isAr ? `ابحث في ${totalOriginsCount} بلدة ومنطقة...` : `Search all ${totalOriginsCount} historic origins...`
                  }
                  className="w-full rounded-full border border-[#E6DDD0] bg-[#F7F3EC] py-2 ps-9 pe-3 text-base focus:border-[#A8202A] focus:outline-none sm:py-1.5 sm:text-xs"
                />
              </div>

              <button
                onClick={() => handleSelectRegion('all-areas', true)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  selectedSlug === 'all-areas'
                    ? 'border-[#A8202A] bg-[#A8202A] text-white'
                    : 'border-[#C49238]/50 bg-[#F8F0DF] text-[#7A5513] hover:border-[#C49238]'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>{isAr ? 'عموم فلسطين' : 'Pan-Palestinian'}</span>
                <span className="font-mono text-[10px] opacity-80">{allAreasCount}</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {displayedTownPills.map(({ region, count }) => {
                const active = region.slug === selectedSlug;
                const isB = panelMode === 'compare' && region.slug === compareSlug;
                return (
                  <button
                    key={region.slug}
                    onClick={() => handleSelectRegion(region.slug, true)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-[#A8202A] bg-[#A8202A] text-white shadow-2xs'
                        : isB
                          ? 'border-[#C49238] bg-[#F8F0DF] font-bold text-[#7A5513]'
                          : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/50'
                    }`}
                  >
                    {isAr ? region.nameAr : region.nameEn}{' '}
                    <span className="font-mono text-[10px] opacity-75">{count}</span>
                  </button>
                );
              })}

              {!townSearch.trim() && activeZone === 'all' && filteredTowns.length > 12 && (
                <button
                  onClick={() => setShowAllTowns((v) => !v)}
                  className="rounded-full border border-dashed border-[#B8A890] px-3 py-1 text-xs font-semibold text-[#5C5349] transition hover:border-[#A8202A] hover:text-[#A8202A]"
                >
                  {showAllTowns
                    ? isAr
                      ? 'عرض أقل'
                      : 'Show Less'
                    : isAr
                      ? `عرض كل البلدات (${filteredTowns.length})`
                      : `Show All ${filteredTowns.length} Towns`}
                </button>
              )}
            </div>
          </div>

          {/* Mode Tabs: Region Dossier vs Compare Two Regions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPanelMode('dossier')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                panelMode === 'dossier'
                  ? 'bg-[#1B1815] text-white shadow-xs'
                  : 'border border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349] hover:text-[#1B1815]'
              }`}
            >
              {isAr ? 'ملف المنطقة التراثي' : 'Region Dossier'}
            </button>
            <button
              onClick={() => setPanelMode('compare')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                panelMode === 'compare'
                  ? 'bg-[#C49238] text-[#1B1815] tz-preserve-dark-ink shadow-xs'
                  : 'border border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349] hover:text-[#1B1815]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{isAr ? 'مقارنة منطقتين' : 'Compare Regions'}</span>
            </button>
          </div>

          {/* DOSSIER MODE */}
          {panelMode === 'dossier' ? (
            <div className="atelier-card rounded-3xl p-5 sm:p-6">
              {/* Hero Header with WGS84 Coordinates & SRTM Elevation */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: activeZoneMeta?.color ?? '#6C6257' }}
                    >
                      <MapPin className="h-3 w-3" />
                      <span>
                        {activeZoneMeta
                          ? isAr
                            ? activeZoneMeta.nameAr
                            : activeZoneMeta.nameEn
                          : isAr
                            ? 'عموم فلسطين'
                            : 'Pan-Palestinian'}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-[#A8202A]">
                      {isAr ? activeRegion.signatureAr : activeRegion.signatureEn}
                    </span>
                  </div>
                  <h2 className="mt-2 flex flex-wrap items-baseline gap-3 font-serif text-4xl font-bold text-[#1B1815]">
                    <span>{activeRegion.nameEn}</span>
                    <span className="font-arabic text-3xl text-[#A8202A]">
                      {activeRegion.nameAr}
                    </span>
                  </h2>
                  {(activeRegionLat !== undefined && activeRegionLon !== undefined) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6C6257]">
                      <span>
                        {activeRegionLat.toFixed(3)}°N, {activeRegionLon.toFixed(3)}°E
                      </span>
                      {activeRegionElev !== undefined && (
                        <>
                          <span className="text-[#D8CCB9]">•</span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F3ECE0] px-2 py-0.5 font-semibold text-[#4A423A]">
                            <Mountain className="h-3 w-3 text-[#7A6347]" />
                            {activeRegionElev}m {isAr ? 'فوق سطح البحر' : 'elev.'}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <span className="rounded-full bg-[#EFE8DC] px-3.5 py-1.5 font-mono text-xs font-bold text-[#1B1815]">
                  {activeStats.count} {isAr ? 'وحدة' : 'motifs'}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#5C5349]">
                {isAr ? activeRegion.descAr : activeRegion.descEn}
              </p>

              {/* Fabric & Technique Cards */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#EFE8DC] bg-[#FAF6EE] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                    {isAr ? 'القماش التقليدي' : 'Traditional Ground Fabric'}
                  </div>
                  <div className="mt-1 text-xs font-medium leading-relaxed text-[#2C251E]">
                    {isAr ? activeRegion.fabricAr : activeRegion.fabricEn}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EFE8DC] bg-[#FAF6EE] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                    {isAr ? 'أسلوب التطريز المميز' : 'Signature Stitch Technique'}
                  </div>
                  <div className="mt-1 text-xs font-medium leading-relaxed text-[#2C251E]">
                    {isAr ? activeRegion.techniqueAr : activeRegion.techniqueEn}
                  </div>
                </div>
              </div>

              {/* Live Archive Telemetry */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#EFE8DC] bg-[#FFFDF9] p-3 text-center">
                  <div className="font-mono text-xl font-bold text-[#1B1815]">
                    {activeStats.count}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
                    {isAr ? 'الوحدات الموثقة' : 'Documented'}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EFE8DC] bg-[#FFFDF9] p-3 text-center">
                  <div className="font-mono text-xl font-bold text-[#1B1815]">
                    {activeStats.avgStitches.toLocaleString()}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
                    {isAr ? 'متوسط الغرز' : 'Avg Stitches'}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EFE8DC] bg-[#FFFDF9] p-3 text-center">
                  <div className="font-mono text-xl font-bold text-[#1B1815]">
                    {activeStats.totalStitches >= 1000
                      ? `${(activeStats.totalStitches / 1000).toFixed(1)}k`
                      : activeStats.totalStitches}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
                    {isAr ? 'مجموع الغرز' : 'Total Stitches'}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EFE8DC] bg-[#FFFDF9] p-3 text-center">
                  <div className="truncate text-sm font-bold text-[#A8202A]">
                    {activeStats.topThemes[0]
                      ? isAr
                        ? THEME_LABELS[activeStats.topThemes[0].slug]?.ar ??
                          activeStats.topThemes[0].slug
                        : THEME_LABELS[activeStats.topThemes[0].slug]?.en ??
                          activeStats.topThemes[0].slug
                      : '—'}
                  </div>
                  <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
                    {activeStats.count > 0
                      ? getComplexityLabel(activeStats.avgStitches, isAr)
                      : isAr ? 'قيد التوثيق' : 'Unarchived yet'}
                  </div>
                </div>
              </div>

              {/* Clickable Top Themes Bar Chart */}
              {activeStats.topThemes.length > 0 && (
                <div className="mt-4 border-t border-[#EFE8DC] pt-4">
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-[#6C6257]">
                      {isAr
                        ? 'توزيع المواضيع (اضغط للتصفية بالأسفل)'
                        : 'Archive Themes (click to filter gallery)'}
                    </span>
                    {regionThemeFilter !== 'all' && (
                      <button
                        onClick={() => {
                          setRegionThemeFilter('all');
                          setVisibleCount(12);
                        }}
                        className="font-semibold text-[#A8202A] hover:underline"
                      >
                        {isAr ? 'إلغاء التصفية' : 'Clear filter'}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-2">
                    {activeStats.topThemes.map((th) => {
                      const lbl = THEME_LABELS[th.slug] ?? { en: th.slug, ar: th.slug };
                      const isActive = regionThemeFilter === th.slug;
                      return (
                        <button
                          key={th.slug}
                          onClick={() => {
                            setRegionThemeFilter((prev) => (prev === th.slug ? 'all' : th.slug));
                            setVisibleCount(12);
                          }}
                          className={`group rounded-xl p-1.5 text-start transition ${
                            isActive ? 'bg-[#F5E5E6]' : 'hover:bg-[#FAF6EE]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span
                              className={`font-semibold ${
                                isActive ? 'text-[#85161F]' : 'text-[#3E362E]'
                              }`}
                            >
                              {isAr ? lbl.ar : lbl.en}
                            </span>
                            <span className="font-mono text-[10px] text-[#6C6257]">
                              {th.count} ({th.pct}%)
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max(4, th.pct)}%`,
                                backgroundColor: isActive
                                  ? '#A8202A'
                                  : activeZoneMeta?.color ?? '#A8202A',
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Dual Palette Insight */}
              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#EFE8DC] pt-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                      {isAr ? 'لوحة الحرير التقليدية' : 'Regional Silk Tradition'}
                    </span>
                    <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5 text-[10px] font-semibold">
                      <button
                        onClick={() => setUseRegionalColors(true)}
                        className={`rounded-full px-2 py-0.5 transition ${
                          useRegionalColors ? 'bg-[#A8202A] text-white' : 'text-[#5C5349]'
                        }`}
                      >
                        {isAr ? 'المنطقة' : 'Regional'}
                      </button>
                      <button
                        onClick={() => setUseRegionalColors(false)}
                        className={`rounded-full px-2 py-0.5 transition ${
                          !useRegionalColors ? 'bg-[#1B1815] text-white' : 'text-[#5C5349]'
                        }`}
                      >
                        {isAr ? 'الأصلية' : 'Original'}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activePalette.colors.slice(0, 6).map((hex, i) => (
                      <div key={i} className="flex flex-col items-center gap-0.5">
                        <span
                          title={hex}
                          className="h-7 w-7 rounded-full border border-black/15 shadow-xs"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="font-mono text-[8px] text-[#6C6257]">
                          {hex.slice(1, 5)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                    {isAr
                      ? 'الألوان الفعلية الأكثر ظهوراً بالأرشيف'
                      : 'Extracted Archive Dominant Colors'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeStats.archiveTopColors.length > 0 ? (
                      activeStats.archiveTopColors.map((col, i) => (
                        <div
                          key={`${col.hex}-${i}`}
                          className="flex flex-col items-center gap-0.5"
                          title={`DMC ${col.dmc} (${col.dmcName}) — ${col.hex} (${col.pct}%)`}
                        >
                          <span
                            className="h-7 w-7 rounded-full border border-black/15 shadow-xs"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="font-mono text-[8px] text-[#6C6257]">{col.pct}%</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-xs italic text-[#8A7E70]">
                        {isAr ? 'لا توجد بيانات ألوان بعد' : 'No extracted motifs yet'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Cross-App Action Bar */}
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#EFE8DC] pt-4">
                <button
                  onClick={() => onFilterByOrigin(activeRegion.slug)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#A8202A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#85161F]"
                >
                  <span>{isAr ? 'عرض الكل في الأرشيف' : 'Explore All in Archive'}</span>
                  <ArrowRight className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
                </button>

                {onOpenRegionThobe && (
                  <button
                    onClick={() => onOpenRegionThobe(activeRegion.slug)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:text-[#A8202A]"
                  >
                    <Shirt className="h-3.5 w-3.5 text-[#A8202A]" />
                    <span>{isAr ? 'صمّم ثوب هذه المنطقة' : 'Dress Regional Thobe'}</span>
                  </button>
                )}

                {onRemixInStudio && activeStats.signatureMotif && (
                  <button
                    onClick={() => {
                      const sig = activeStats.signatureMotif;
                      if (!sig) return;
                      const mat = getDecodedMatrix(sig.id);
                      const override =
                        useRegionalColors && mat
                          ? resolvePaletteOverride(mat.palette, activeRegion.paletteId)
                          : undefined;
                      onRemixInStudio(sig, override);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1B1815] transition hover:border-[#C49238] hover:text-[#7A5513]"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[#C49238]" />
                    <span>{isAr ? 'عدّل الوحدة المميزة بالاستوديو' : 'Remix Signature Motif'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* COMPARE MODE */
            <div className="atelier-card rounded-3xl p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#1B1815]">
                    {isAr ? 'مقارنة التقاليد الإقليمية' : 'Side-by-Side Regional Comparison'}
                  </h2>
                  <p className="text-xs text-[#6C6257]">
                    {isAr
                      ? 'قارن الألوان والمواضيع وكثافة الغرز وأقمشة منطقتين فلسطينيتين.'
                      : 'Compare thread palettes, stitch intricacy, themes, fabrics, and signature motifs.'}
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-[#5C5349]">
                  <span>{isAr ? 'مقابل (ب):' : 'Compare with (B):'}</span>
                  <select
                    value={compareSlug}
                    onChange={(e) => setCompareSlug(e.target.value)}
                    className="rounded-full border border-[#C49238] bg-[#FFFDF9] px-3 py-1.5 text-xs font-bold text-[#1B1815] focus:outline-none"
                  >
                    {compareOptions
                      .filter((o) => o.slug !== selectedSlug)
                      .map((opt) => (
                        <option key={opt.slug} value={opt.slug}>
                          {isAr ? opt.nameAr : opt.nameEn} ({opt.count})
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {renderCompareMotifCard(activeRegion, activeStats, activeRegion.paletteId, 'A')}
                {renderCompareMotifCard(compareRegion, compareStats, compareRegion.paletteId, 'B')}
              </div>

              {(activeZoneMeta || compareZoneMeta) && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8DC] pt-3 text-[11px] text-[#6C6257]">
                  <span>
                    <strong className="text-[#A8202A]">A:</strong>{' '}
                    {activeZoneMeta ? (isAr ? activeZoneMeta.nameAr : activeZoneMeta.nameEn) : isAr ? 'عموم فلسطين' : 'Pan-Palestinian'}
                    {' · '}
                    <strong className="text-[#C49238]">B:</strong>{' '}
                    {compareZoneMeta ? (isAr ? compareZoneMeta.nameAr : compareZoneMeta.nameEn) : isAr ? 'عموم فلسطين' : 'Pan-Palestinian'}
                  </span>
                  <button
                    onClick={() => {
                      const prevA = selectedSlug;
                      setSelectedSlug(compareSlug);
                      setCompareSlug(prevA);
                      setRegionThemeFilter('all');
                      setRegionMotifQuery('');
                      setVisibleCount(24);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FAF6EE] px-3 py-1 text-[11px] font-semibold text-[#1B1815] hover:border-[#A8202A]"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    <span>{isAr ? 'تبديل (أ ↔ ب)' : 'Swap A ↔ B'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Full Interactive Regional Motif Gallery */}
          <div className="atelier-card rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-2xl font-bold text-[#1B1815]">
                  {isAr ? `وحدات ${activeRegion.nameAr}` : `${activeRegion.nameEn} Motif Gallery`}
                </h3>
                <p className="font-mono text-[11px] text-[#6C6257]">
                  {isAr
                    ? `عرض ${Math.min(visibleCount, filteredRegionMotifs.length)} من ${filteredRegionMotifs.length} وحدة`
                    : `Showing ${Math.min(visibleCount, filteredRegionMotifs.length)} of ${filteredRegionMotifs.length} motifs`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Cloth Selector */}
                <div className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5">
                  {(['linen', 'black', 'indigo'] as const).map((cid) => {
                    const cl = CLOTH_PRESETS.find((c) => c.id === cid);
                    if (!cl) return null;
                    const active = galleryClothId === cid;
                    return (
                      <button
                        key={cid}
                        onClick={() => setGalleryClothId(cid)}
                        title={isAr ? cl.nameAr : cl.nameEn}
                        className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                          active ? 'bg-[#FFFDF9] text-[#1B1815] shadow-2xs' : 'text-[#5C5349]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: cl.bg }}
                        />
                        <span>{isAr ? cl.shortAr : cl.shortEn}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Render Style Switcher */}
                <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5 text-[10px] font-semibold">
                  <button
                    onClick={() => setGalleryStyle('cross')}
                    className={`rounded-full px-2.5 py-0.5 transition ${
                      galleryStyle === 'cross' ? 'bg-[#A8202A] text-white' : 'text-[#5C5349]'
                    }`}
                  >
                    {isAr ? 'غرزة ×' : 'Stitch ×'}
                  </button>
                  <button
                    onClick={() => setGalleryStyle('block')}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 transition ${
                      galleryStyle === 'block' ? 'bg-[#1B1815] text-white' : 'text-[#5C5349]'
                    }`}
                  >
                    <Grid2x2 className="h-2.5 w-2.5" />
                    <span>{isAr ? 'مصفوفة' : 'Matrix'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Gallery Mini Search + Theme Pills */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[160px] flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C6257]" />
                <input
                  value={regionMotifQuery}
                  onChange={(e) => {
                    setRegionMotifQuery(e.target.value);
                    setVisibleCount(12);
                  }}
                  placeholder={isAr ? 'ابحث داخل هذه المنطقة...' : 'Search within this region...'}
                  className="w-full rounded-full border border-[#E6DDD0] bg-[#F7F3EC] py-1.5 ps-8 pe-3 text-base focus:border-[#A8202A] focus:outline-none sm:py-1 sm:text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => {
                    setRegionThemeFilter('all');
                    setVisibleCount(12);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                    regionThemeFilter === 'all'
                      ? 'bg-[#1B1815] text-white'
                      : 'bg-[#F7F3EC] text-[#5C5349] hover:bg-[#EFE8DC]'
                  }`}
                >
                  {isAr ? 'الكل' : 'All'}
                </button>
                {activeStats.topThemes.map((th) => {
                  const lbl = THEME_LABELS[th.slug] ?? { en: th.slug, ar: th.slug };
                  const active = regionThemeFilter === th.slug;
                  return (
                    <button
                      key={th.slug}
                      onClick={() => {
                        setRegionThemeFilter(th.slug);
                        setVisibleCount(12);
                      }}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                        active
                          ? 'bg-[#A8202A] text-white'
                          : 'bg-[#F7F3EC] text-[#5C5349] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {isAr ? lbl.ar : lbl.en}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Motif Grid */}
            {filteredRegionMotifs.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-[#D8CCB9] bg-[#FAF6EE] py-10 text-center text-sm text-[#6C6257]">
                {activeStats.count === 0
                  ? isAr
                    ? `لا توجد وحدات موثّقة لـ ${activeRegion.nameAr} في الأرشيف بعد.`
                    : `No archived motifs are tagged for ${activeRegion.nameEn} yet — historic town metadata is shown above.`
                  : isAr
                    ? 'لا توجد وحدات مطابقة للتصفية الحالية.'
                    : 'No motifs match your current theme or search filter.'}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {filteredRegionMotifs.slice(0, visibleCount).map((m) => {
                  const mat = getDecodedMatrix(m.id);
                  const palId = useRegionalColors ? activeRegion.paletteId : 'original';
                  const pal = mat ? resolvePaletteOverride(mat.palette, palId) : [];
                  const primaryTheme = m.themes[0] ? THEME_LABELS[m.themes[0]] : null;
                  return (
                    <button
                      key={m.id}
                      onClick={() =>
                        onOpenMotif(m, palId, galleryClothId, filteredRegionMotifs)
                      }
                      className="group overflow-hidden rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] text-start shadow-2xs transition hover:-translate-y-0.5 hover:border-[#A8202A]/45 hover:shadow-md"
                    >
                      <div className="h-32 w-full border-b border-[#EFE8DC]">
                        <MotifCanvas
                          matrix={mat}
                          palette={pal}
                          cloth={activeGalleryCloth}
                          style={galleryStyle}
                          showGrid={galleryStyle === 'block'}
                          padding={10}
                        />
                      </div>
                      <div className="p-2.5">
                        <div className="truncate font-serif text-sm font-bold text-[#1B1815] group-hover:text-[#A8202A]">
                          {isAr ? m.titleAr || m.titleEn : m.titleEn}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[10px] text-[#6C6257]">
                          <span>
                            {m.cols}×{m.rows} · {m.stitchCount.toLocaleString()} st
                          </span>
                          {primaryTheme && (
                            <span className="truncate rounded bg-[#F7F3EC] px-1.5 py-0.5 font-sans text-[9px] font-semibold text-[#5C5349]">
                              {isAr ? primaryTheme.ar : primaryTheme.en}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Pagination: Load More / Show All */}
            {visibleCount < filteredRegionMotifs.length && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => setVisibleCount((v) => v + 12)}
                  className="rounded-full bg-[#1B1815] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#3A332D]"
                >
                  {isAr
                    ? `تحميل 12 أخرى (${filteredRegionMotifs.length - visibleCount} متبقية)`
                    : `Load 12 More (${filteredRegionMotifs.length - visibleCount} remaining)`}
                </button>
                <button
                  onClick={() => setVisibleCount(filteredRegionMotifs.length)}
                  className="rounded-full border border-[#E6DDD0] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
                >
                  {isAr
                    ? `عرض الكل (${filteredRegionMotifs.length})`
                    : `Show All (${filteredRegionMotifs.length})`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
