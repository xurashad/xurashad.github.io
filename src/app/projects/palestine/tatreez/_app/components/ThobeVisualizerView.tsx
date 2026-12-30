import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Grid3X3,
  Layers,
  Ruler,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ClothPreset,
  DecodedMatrix,
  Lang,
  MotifMeta,
  SavedDesign,
  TatreezTheme,
  ThobeZoneKey,
} from '../types/tatreez';
import { CLOTH_PRESETS, REGIONAL_PALETTES, resolvePaletteOverride } from '../data/palettes';
import { estimateHours, estimateSkeinMeters } from '../data/dmcColors';
import { getRegionInfo } from '../data/regions';
import { decodeRleMatrix } from '../utils/rle';
import { matchesAllTokens, normalizeSearchText, tokenizeSearchQuery } from '../utils/search';
import { renderMotifToCanvas } from '../utils/stitchRenderer';
import { MotifCanvas } from './MotifCanvas';

type ThobeView = 'front' | 'back';
type PickerOriginFilter =
  | 'all'
  | 'ramallah'
  | 'hebron'
  | 'bethlehem'
  | 'gaza'
  | 'beersheba'
  | 'heritage-books';

interface ThobeVisualizerViewProps {
  lang: Lang;
  theme?: TatreezTheme;
  catalog: MotifMeta[];
  savedDesigns: SavedDesign[];
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  initialQobbaMotifId?: string | null;
  initialRegionSlug?: string | null;
  onConsumeInitial?: () => void;
}

const MAX_VISIBLE_CARDS = 30;
const CANVAS_W = 720;
const CANVAS_H = 860;

// Garment zone bounds shared between rendering and hit-testing (kept inside skirt silhouette)
const FRONT_QOBBA = { x: 292, y: 128, w: 136, h: 174 };
const BACK_SHINYAR = { x: 256, y: 404, w: 208, h: 288 };
const FRONT_BANAYIQ_L = { x: 234, y: 326, w: 50, h: 396 };
const FRONT_BANAYIQ_R = { x: 436, y: 326, w: 50, h: 396 };
const BACK_BANAYIQ_L = { x: 214, y: 326, w: 34, h: 396 };
const BACK_BANAYIQ_R = { x: 472, y: 326, w: 34, h: 396 };
const DAIL_RECT = { x: 168, y: 728, w: 384, h: 58 };
const KOM_L = { cx: 182, cy: 232, angle: 0.76, hw: 44, hh: 56 };
const KOM_R = { cx: 538, cy: 232, angle: -0.76, hw: 44, hh: 56 };

const ZONES: Array<{
  id: ThobeZoneKey;
  en: string;
  ar: string;
  shortEn: string;
  shortAr: string;
  viewHint: 'front' | 'back' | 'both';
}> = [
  { id: 'qobba', en: 'Qobba (Chest)', ar: 'القبة (الصدر)', shortEn: 'Qobba', shortAr: 'القبة', viewHint: 'front' },
  { id: 'shinyar', en: 'Shinyar (Back)', ar: 'الشنيار (الظهر)', shortEn: 'Shinyar', shortAr: 'الشنيار', viewHint: 'back' },
  { id: 'banayiq', en: 'Banayiq (Sides)', ar: 'البنائق (الجوانب)', shortEn: 'Banayiq', shortAr: 'البنائق', viewHint: 'both' },
  { id: 'kom', en: 'Kom (Sleeves)', ar: 'الأكمام', shortEn: 'Kom', shortAr: 'الأكمام', viewHint: 'both' },
  { id: 'dail', en: 'Dail (Hem)', ar: 'الذيل (الحاشية)', shortEn: 'Dail', shortAr: 'الذيل', viewHint: 'both' },
];

const PICKER_ORIGINS: Array<{ id: PickerOriginFilter; en: string; ar: string }> = [
  { id: 'all', en: 'All', ar: 'الكل' },
  { id: 'ramallah', en: 'Ramallah', ar: 'رام الله' },
  { id: 'hebron', en: 'Hebron', ar: 'الخليل' },
  { id: 'bethlehem', en: 'Bethlehem', ar: 'بيت لحم' },
  { id: 'gaza', en: 'Gaza', ar: 'غزة' },
  { id: 'beersheba', en: 'Beersheba', ar: 'بئر السبع' },
  { id: 'heritage-books', en: 'Heritage Books', ar: 'كتب التراث' },
];

const REGIONAL_PRESETS = [
  {
    id: 'ramallah',
    en: 'Ramallah Heritage',
    ar: 'ثوب رام الله',
    clothId: 'linen',
    paletteId: 'ramallah',
    majdalawi: false,
    tahriri: true,
    kw: { qobba: 'qowara', banayiq: 'sarwa', kom: 'nujoom', dail: 'nafnoof', shinyar: 'sarwa' },
    motifIds: {
      qobba: 'heritage-murt-al-khabbaz-classic',
      banayiq: 'heritage-al-nakhl-al-ali-ramallah',
      kom: 'heritage-al-qamar-al-gharib-ramallah',
      dail: 'heritage-sinan-al-shaykh-border',
      shinyar: 'heritage-siniyyet-al-ajaneb-foreigners-floor',
    },
  },
  {
    id: 'hebron',
    en: 'Hebron Highland',
    ar: 'ثوب الخليل',
    clothId: 'black',
    paletteId: 'hebron',
    majdalawi: true,
    tahriri: false,
    kw: { qobba: 'khadr', banayiq: 'sarwa', kom: 'qamar', dail: 'nafnoof', shinyar: 'nakhl' },
    motifIds: {
      qobba: 'heritage-khiyam-al-basha-grand',
      banayiq: 'heritage-qitaf-al-inab-hebron',
      kom: 'heritage-mirayat-al-arus-hebron',
      dail: 'heritage-sabel-al-qamh-wheat-border',
      shinyar: 'heritage-khiyam-al-basha-octagon',
    },
  },
  {
    id: 'bethlehem',
    en: 'Bethlehem Bridal',
    ar: 'ثوب بيت لحم',
    clothId: 'indigo',
    paletteId: 'bethlehem',
    majdalawi: false,
    tahriri: true,
    kw: { qobba: 'qamar', banayiq: 'nakhl', kom: 'najma', dail: 'sinsal', shinyar: 'qamar' },
    motifIds: {
      qobba: 'heritage-thob-al-malak-rosette',
      banayiq: 'heritage-qubbat-al-mahd-nativity-arch',
      kom: 'heritage-najmat-al-malak-couching',
      dail: 'heritage-al-shatweh-coin-border',
      shinyar: 'heritage-star-of-bethlehem-8pt',
    },
  },
  {
    id: 'gaza',
    en: 'Gaza Coastal',
    ar: 'ثوب غزة',
    clothId: 'black',
    paletteId: 'gaza',
    majdalawi: true,
    tahriri: false,
    kw: { qobba: 'tawoos', banayiq: 'sarwa', kom: 'hamama', dail: 'halazon', shinyar: 'tawoos' },
    motifIds: {
      qobba: 'heritage-maqass-wa-wurud-gaza',
      banayiq: 'heritage-al-burtuqal-wa-al-ward-orchard',
      kom: 'heritage-nakhl-ghazza-oasis',
      dail: 'heritage-majdalawi-diamond-border',
      shinyar: 'heritage-oyun-al-samaka-fish-eyes',
    },
  },
  {
    id: 'beersheba',
    en: 'Beersheba Bedouin',
    ar: 'ثوب بئر السبع',
    clothId: 'black',
    paletteId: 'beersheba',
    majdalawi: true,
    tahriri: false,
    kw: { qobba: 'qrs', banayiq: 'khiyam', kom: 'nujoom', dail: 'sinsal', shinyar: 'nujoom' },
    motifIds: {
      qobba: 'heritage-al-hasa-bedouin-eye-amulet',
      banayiq: 'heritage-uwaynat-al-sus-chicks-eye',
      kom: 'heritage-rijl-al-hamama-pigeon-foot',
      dail: 'heritage-qafilat-al-naqab-caravan',
      shinyar: 'heritage-najmat-ishtar-canaanite-star',
    },
  },
];

// Full garment surface multipliers for realistic hand-stitch telemetry
const ZONE_SURFACE_MULTIPLIER: Record<ThobeZoneKey, number> = {
  qobba: 1,
  banayiq: 2, // Left + Right side panels
  kom: 2, // Left + Right sleeves
  dail: 2, // Front + Back hem border
  shinyar: 1, // Lower back panel
};

function pointInRotatedRect(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angle: number,
  hw: number,
  hh: number,
): boolean {
  const dx = px - cx;
  const dy = py - cy;
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return lx >= -hw && lx <= hw && ly >= -hh && ly <= hh;
}

function pointInRect(
  px: number,
  py: number,
  r: { x: number; y: number; w: number; h: number },
): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

interface MiniMotifCardProps {
  label: string;
  sublabel: string;
  dims: string;
  matrix: DecodedMatrix | null;
  cloth: ClothPreset;
  paletteId: string;
  selected: boolean;
  accent?: 'crimson' | 'olive' | 'gold';
  onSelect: () => void;
}

const MiniMotifCard: React.FC<MiniMotifCardProps> = React.memo(
  ({ label, sublabel, dims, matrix, cloth, paletteId, selected, accent = 'crimson', onSelect }) => {
    const resolvedPalette = useMemo(
      () => (matrix ? resolvePaletteOverride(matrix.palette, paletteId) : undefined),
      [matrix, paletteId],
    );

    const selectedCls =
      accent === 'olive'
        ? 'border-[#4A5D3F] bg-[#E9EEE6] ring-1 ring-[#4A5D3F]/30'
        : accent === 'gold'
          ? 'border-[#C49238] bg-[#FBF4E4] ring-1 ring-[#C49238]/30'
          : 'border-[#A8202A] bg-[#F5E5E6] ring-1 ring-[#A8202A]/25';

    const titleCls =
      accent === 'olive'
        ? 'text-[#2F3D27]'
        : accent === 'gold'
          ? 'text-[#735215]'
          : 'text-[#85161F]';

    return (
      <button
        type="button"
        onClick={onSelect}
        className={`group flex min-w-0 flex-col overflow-hidden rounded-xl border text-start transition ${
          selected
            ? selectedCls
            : 'border-[#E6DDD0] bg-[#FFFDF9] hover:border-[#A8202A]/45 hover:shadow-xs'
        }`}
      >
        <div
          className="relative h-16 w-full shrink-0 overflow-hidden border-b border-[#E6DDD0]/70"
          style={{ backgroundColor: cloth.bg }}
        >
          {matrix ? (
            <MotifCanvas
              matrix={matrix}
              palette={resolvedPalette}
              cloth={cloth}
              style="cross"
              padding={5}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] text-[#9A8E80]">
              —
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-0.5 px-2 py-1.5">
          <span
            className={`truncate text-[11px] leading-tight font-semibold ${
              selected ? titleCls : 'text-[#2B2621]'
            }`}
          >
            {label}
          </span>
          <div className="flex items-center justify-between gap-1 text-[10px] text-[#6C6257]">
            <span className="truncate font-mono">{sublabel}</span>
            <span className="shrink-0 font-mono">{dims}</span>
          </div>
        </div>
      </button>
    );
  },
);
MiniMotifCard.displayName = 'MiniMotifCard';

function drawGoldDiamondRosette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#C99838';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.72, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F6DC93';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, r * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMajdalawiStripeBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number,
  isDark: boolean,
  yStart = 86,
  bandHeight = 730,
) {
  // Authentic Al-Majdal vertical warp stripe pattern: indigo, magenta, emerald, gold pinstripes
  const stripes: Array<[number, number, string]> = [
    [0.0, 0.16, '#1D335B'],
    [0.16, 0.04, '#D9A732'],
    [0.2, 0.24, '#B51F5D'],
    [0.44, 0.04, '#F0DEC0'],
    [0.48, 0.2, '#1B6B4A'],
    [0.68, 0.04, '#D9A732'],
    [0.72, 0.14, '#A81D24'],
    [0.86, 0.14, '#1D335B'],
  ];

  ctx.save();
  ctx.globalAlpha = isDark ? 0.62 : 0.44;
  for (const [startFrac, wFrac, hex] of stripes) {
    ctx.fillStyle = hex;
    ctx.fillRect(x + startFrac * width, yStart, wFrac * width, bandHeight);
  }
  // Subtle weft cross-grain so stripes feel handloomed into the cloth
  ctx.globalAlpha = isDark ? 0.16 : 0.12;
  ctx.fillStyle = isDark ? '#F5EAD5' : '#2C251F';
  for (let y = yStart + 4; y < yStart + bandHeight - 4; y += 5) {
    ctx.fillRect(x, y, width, 1);
  }
  ctx.restore();
}

function drawCouchedFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accentColor = '#8E1C28',
) {
  ctx.save();
  // Soft shadow halo under gold cord
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 6;
  ctx.strokeRect(x, y, w, h);

  // Outer gold qasab cord
  ctx.strokeStyle = '#C99838';
  ctx.lineWidth = 2.8;
  ctx.strokeRect(x, y, w, h);

  // Fine crimson/silk inner braid
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

  // Inner luminous gold filament
  ctx.strokeStyle = '#ECD082';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
  ctx.setLineDash([]);

  // Corner rosettes
  drawGoldDiamondRosette(ctx, x, y, 6);
  drawGoldDiamondRosette(ctx, x + w, y, 6);
  drawGoldDiamondRosette(ctx, x, y + h, 6);
  drawGoldDiamondRosette(ctx, x + w, y + h, 6);
  // Midpoint side medallions
  drawGoldDiamondRosette(ctx, x, y + h / 2, 4);
  drawGoldDiamondRosette(ctx, x + w, y + h / 2, 4);
  drawGoldDiamondRosette(ctx, x + w / 2, y + h, 4.5);
  ctx.restore();
}

export const ThobeVisualizerView: React.FC<ThobeVisualizerViewProps> = ({
  lang,
  theme = 'dark',
  catalog,
  savedDesigns,
  getDecodedMatrix,
  initialQobbaMotifId,
  initialRegionSlug,
  onConsumeInitial,
}) => {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [pinnedRegionSlug] = useState(initialRegionSlug);
  const initialRegionInfo = pinnedRegionSlug ? getRegionInfo(pinnedRegionSlug) : undefined;
  const initialPreset =
    REGIONAL_PRESETS.find((p) => p.id === (initialRegionInfo?.thobePresetId ?? 'ramallah')) ??
    REGIONAL_PRESETS[0];

  const [view, setView] = useState<ThobeView>('front');
  const [clothId, setClothId] = useState(() =>
    initialRegionInfo?.defaultClothId ?? (pinnedRegionSlug ? initialPreset.clothId : 'black'),
  );
  const [paletteId, setPaletteId] = useState(() =>
    initialRegionInfo?.paletteId ?? (pinnedRegionSlug ? initialPreset.paletteId : 'ramallah'),
  );
  const [activeZone, setActiveZone] = useState<ThobeZoneKey>('qobba');
  const [hoveredZone, setHoveredZone] = useState<ThobeZoneKey | null>(null);

  // Authentic weaving & trim toggles
  const [showMajdalawi, setShowMajdalawi] = useState(() =>
    pinnedRegionSlug ? initialPreset.majdalawi : false,
  );
  const [showTahriri, setShowTahriri] = useState(() =>
    pinnedRegionSlug ? initialPreset.tahriri : true,
  );

  // Picker filters
  const [search, setSearch] = useState('');
  const [originFilter, setOriginFilter] = useState<PickerOriginFilter>('all');

  // Per-zone repeat & scale
  const [zoneRepeats, setZoneRepeats] = useState<Record<ThobeZoneKey, number>>({
    qobba: 1,
    banayiq: 3,
    kom: 2,
    dail: 4,
    shinyar: 2,
  });
  const [zoneScales, setZoneScales] = useState<Record<ThobeZoneKey, number>>({
    qobba: 1,
    banayiq: 1,
    kom: 1,
    dail: 1,
    shinyar: 1,
  });

  const [userZoneMotifs, setUserZoneMotifs] = useState<Partial<Record<ThobeZoneKey, string | null>>>(
    () => (initialQobbaMotifId ? { qobba: initialQobbaMotifId } : {}),
  );

  const pickByKeyword = useCallback(
    (kw: string, originSlug?: string, fallbackIdx = 0) =>
      catalog.find(
        (m) =>
          m.titleEn.toLowerCase().includes(kw) &&
          (!originSlug || m.origins.includes(originSlug)),
      )?.id ??
      catalog.find((m) => m.titleEn.toLowerCase().includes(kw))?.id ??
      catalog[fallbackIdx]?.id ??
      null,
    [catalog],
  );

  // Derived default zone motifs merged cleanly with user overrides (zero setState-in-effect)
  const zoneMotifs = useMemo<Record<ThobeZoneKey, string | null>>(() => {
    const defaults: Record<ThobeZoneKey, string | null> = {
      qobba: null,
      banayiq: null,
      kom: null,
      dail: null,
      shinyar: null,
    };
    if (catalog.length > 0) {
      if (pinnedRegionSlug) {
        const originMatches = catalog.filter((m) => m.origins.includes(pinnedRegionSlug));
        if (originMatches.length >= 4) {
          defaults.qobba = originMatches[0].id;
          defaults.banayiq = originMatches[1].id;
          defaults.kom = originMatches[2].id;
          defaults.dail = originMatches[3].id;
          defaults.shinyar = originMatches[4]?.id ?? originMatches[0].id;
        } else {
          defaults.qobba =
            originMatches[0]?.id ?? pickByKeyword(initialPreset.kw.qobba, initialPreset.id, 10);
          defaults.banayiq =
            originMatches[1]?.id ?? pickByKeyword(initialPreset.kw.banayiq, initialPreset.id, 0);
          defaults.kom =
            originMatches[2]?.id ?? pickByKeyword(initialPreset.kw.kom, initialPreset.id, 5);
          defaults.dail =
            originMatches[3]?.id ?? pickByKeyword(initialPreset.kw.dail, undefined, 20);
          defaults.shinyar =
            originMatches[4]?.id ?? pickByKeyword(initialPreset.kw.shinyar, initialPreset.id, 12);
        }
      } else {
        defaults.qobba = pickByKeyword('qowara', 'ramallah', 10);
        defaults.banayiq = pickByKeyword('sarwa', 'ramallah', 0);
        defaults.kom = pickByKeyword('nujoom', undefined, 5);
        defaults.dail = pickByKeyword('halazon', undefined, 15);
        defaults.shinyar = pickByKeyword('sarwa', 'ramallah', 12);
      }
    }
    return {
      qobba: 'qobba' in userZoneMotifs ? (userZoneMotifs.qobba ?? null) : defaults.qobba,
      banayiq: 'banayiq' in userZoneMotifs ? (userZoneMotifs.banayiq ?? null) : defaults.banayiq,
      kom: 'kom' in userZoneMotifs ? (userZoneMotifs.kom ?? null) : defaults.kom,
      dail: 'dail' in userZoneMotifs ? (userZoneMotifs.dail ?? null) : defaults.dail,
      shinyar: 'shinyar' in userZoneMotifs ? (userZoneMotifs.shinyar ?? null) : defaults.shinyar,
    };
  }, [catalog, pinnedRegionSlug, initialPreset, pickByKeyword, userZoneMotifs]);

  const setZoneMotifs = useCallback(
    (
      updater:
        | Record<ThobeZoneKey, string | null>
        | ((prev: Record<ThobeZoneKey, string | null>) => Record<ThobeZoneKey, string | null>),
    ) => {
      if (typeof updater === 'function') {
        setUserZoneMotifs((prev) => {
          const merged = {
            qobba: 'qobba' in prev ? (prev.qobba ?? null) : zoneMotifs.qobba,
            banayiq: 'banayiq' in prev ? (prev.banayiq ?? null) : zoneMotifs.banayiq,
            kom: 'kom' in prev ? (prev.kom ?? null) : zoneMotifs.kom,
            dail: 'dail' in prev ? (prev.dail ?? null) : zoneMotifs.dail,
            shinyar: 'shinyar' in prev ? (prev.shinyar ?? null) : zoneMotifs.shinyar,
          };
          return updater(merged);
        });
      } else {
        setUserZoneMotifs(updater);
      }
    },
    [zoneMotifs],
  );

  // Consume initial handoff props safely without calling setState
  useEffect(() => {
    if (initialQobbaMotifId || initialRegionSlug) {
      onConsumeInitial?.();
    }
  }, [initialQobbaMotifId, initialRegionSlug, onConsumeInitial]);

  const applyPreset = (preset: (typeof REGIONAL_PRESETS)[number]) => {
    setClothId(preset.clothId);
    setPaletteId(preset.paletteId);
    setShowMajdalawi(preset.majdalawi);
    setShowTahriri(preset.tahriri);
    setZoneRepeats({ qobba: 1, banayiq: 3, kom: 2, dail: 4, shinyar: 2 });
    setZoneScales({ qobba: 1, banayiq: 1, kom: 1, dail: 1, shinyar: 1 });
    const hasId = (id: string) => catalog.some((m) => m.id === id);
    setZoneMotifs({
      qobba: hasId(preset.motifIds.qobba)
        ? preset.motifIds.qobba
        : pickByKeyword(preset.kw.qobba, preset.id, 10),
      banayiq: hasId(preset.motifIds.banayiq)
        ? preset.motifIds.banayiq
        : pickByKeyword(preset.kw.banayiq, preset.id, 0),
      kom: hasId(preset.motifIds.kom)
        ? preset.motifIds.kom
        : pickByKeyword(preset.kw.kom, preset.id, 5),
      dail: hasId(preset.motifIds.dail)
        ? preset.motifIds.dail
        : pickByKeyword(preset.kw.dail, undefined, 20),
      shinyar: hasId(preset.motifIds.shinyar)
        ? preset.motifIds.shinyar
        : pickByKeyword(preset.kw.shinyar, preset.id, 12),
    });
  };

  const randomizeHeritageThobe = () => {
    if (!catalog.length) return;
    const preset = REGIONAL_PRESETS[Math.floor(Math.random() * REGIONAL_PRESETS.length)];
    const candidateCloths = ['black', 'indigo', 'linen', 'sand', 'olive'];
    const nextCloth =
      Math.random() < 0.65
        ? preset.clothId
        : candidateCloths[Math.floor(Math.random() * candidateCloths.length)];

    const pool = catalog.filter((m) => m.origins.includes(preset.id));
    const source = pool.length >= 6 ? pool : catalog;
    const pickRandom = (arr: MotifMeta[]) =>
      arr[Math.floor(Math.random() * arr.length)]?.id ?? null;

    const borderPool = catalog.filter(
      (m) =>
        m.garmentPlacement.toLowerCase().includes('hem') ||
        m.garmentPlacement.toLowerCase().includes('border') ||
        m.cols > m.rows * 1.15,
    );
    const panelPool = source.filter(
      (m) =>
        m.garmentPlacement.toLowerCase().includes('side') ||
        m.garmentPlacement.toLowerCase().includes('panel') ||
        m.rows >= m.cols,
    );

    setClothId(nextCloth);
    setPaletteId(preset.paletteId);
    setShowMajdalawi(preset.majdalawi || Math.random() < 0.35);
    setShowTahriri(preset.tahriri || Math.random() < 0.45);

    setZoneMotifs({
      qobba: pickRandom(source),
      banayiq: pickRandom(panelPool.length ? panelPool : source),
      kom: pickRandom(source),
      dail: pickRandom(borderPool.length ? borderPool : source),
      shinyar: pickRandom(panelPool.length ? panelPool : source),
    });
    setZoneRepeats({
      qobba: 1,
      banayiq: 2 + Math.floor(Math.random() * 2), // 2-3
      kom: 1 + Math.floor(Math.random() * 2), // 1-2
      dail: 3 + Math.floor(Math.random() * 2), // 3-4
      shinyar: 1 + Math.floor(Math.random() * 2), // 1-2
    });
    setZoneScales({
      qobba: 1,
      banayiq: 1,
      kom: 1,
      dail: 1,
      shinyar: 1,
    });
  };

  const selectZone = (zoneId: ThobeZoneKey) => {
    setActiveZone(zoneId);
    if (zoneId === 'shinyar') {
      setView('back');
    } else if (zoneId === 'qobba') {
      setView('front');
    }
  };

  const resolveZoneMatrix = useCallback(
    (id: string | null): DecodedMatrix | null => {
      if (!id) return null;
      if (id.startsWith('saved:')) {
        const sd = savedDesigns.find((s) => s.id === id.slice(6));
        return sd ? decodeRleMatrix({ r: sd.rows, c: sd.cols, p: sd.palette, d: sd.rle }) : null;
      }
      return getDecodedMatrix(id);
    },
    [savedDesigns, getDecodedMatrix],
  );

  const activeCloth = useMemo(
    () => CLOTH_PRESETS.find((c) => c.id === clothId) ?? CLOTH_PRESETS[2],
    [clothId],
  );

  const activePalette = useMemo(
    () => REGIONAL_PALETTES.find((p) => p.id === paletteId) ?? REGIONAL_PALETTES[0],
    [paletteId],
  );

  const hitTestZone = useCallback(
    (clientX: number, clientY: number): ThobeZoneKey | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * CANVAS_W;
      const y = ((clientY - rect.top) / rect.height) * CANVAS_H;

      if (view === 'front') {
        if (pointInRect(x, y, FRONT_QOBBA)) return 'qobba';
        if (pointInRect(x, y, DAIL_RECT)) return 'dail';
        if (pointInRect(x, y, FRONT_BANAYIQ_L) || pointInRect(x, y, FRONT_BANAYIQ_R)) {
          return 'banayiq';
        }
        if (
          pointInRotatedRect(x, y, KOM_L.cx, KOM_L.cy, KOM_L.angle, KOM_L.hw + 8, KOM_L.hh + 8) ||
          pointInRotatedRect(x, y, KOM_R.cx, KOM_R.cy, KOM_R.angle, KOM_R.hw + 8, KOM_R.hh + 8)
        ) {
          return 'kom';
        }
      } else {
        if (pointInRect(x, y, BACK_SHINYAR)) return 'shinyar';
        if (pointInRect(x, y, DAIL_RECT)) return 'dail';
        if (pointInRect(x, y, BACK_BANAYIQ_L) || pointInRect(x, y, BACK_BANAYIQ_R)) {
          return 'banayiq';
        }
        if (
          pointInRotatedRect(x, y, KOM_L.cx, KOM_L.cy, KOM_L.angle, KOM_L.hw + 8, KOM_L.hh + 8) ||
          pointInRotatedRect(x, y, KOM_R.cx, KOM_R.cy, KOM_R.angle, KOM_R.hw + 8, KOM_R.hh + 8)
        ) {
          return 'kom';
        }
      }
      return null;
    },
    [view],
  );

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = hitTestZone(e.clientX, e.clientY);
    if (hit) setActiveZone(hit);
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = hitTestZone(e.clientX, e.clientY);
    setHoveredZone((prev) => (prev === hit ? prev : hit));
  };

  // Garment telemetry: total cross-stitches across all assigned zones + hours + floss meters
  const telemetry = useMemo(() => {
    let totalStitches = 0;
    let assignedCount = 0;
    const zoneBreakdown: Record<ThobeZoneKey, number> = {
      qobba: 0,
      banayiq: 0,
      kom: 0,
      dail: 0,
      shinyar: 0,
    };

    const getMotifStitchCount = (id: string | null): number => {
      if (!id) return 0;
      if (id.startsWith('saved:')) {
        const sd = savedDesigns.find((s) => s.id === id.slice(6));
        return sd?.stitchCount ?? 0;
      }
      const meta = catalog.find((m) => m.id === id);
      return meta?.stitchCount ?? 0;
    };

    for (const z of ZONES) {
      const id = zoneMotifs[z.id];
      if (!id) continue;
      if (id.startsWith('saved:') && !savedDesigns.some((s) => s.id === id.slice(6))) continue;
      if (!id.startsWith('saved:') && !catalog.some((m) => m.id === id)) continue;
      assignedCount++;
      const base = getMotifStitchCount(id);
      const rep = zoneRepeats[z.id];
      const tilesPerSurface = z.id === 'qobba' ? rep * rep : rep;
      const zoneTotal = base * tilesPerSurface * ZONE_SURFACE_MULTIPLIER[z.id];
      zoneBreakdown[z.id] = zoneTotal;
      totalStitches += zoneTotal;
    }

    return {
      totalStitches,
      assignedCount,
      hours: totalStitches > 0 ? estimateHours(totalStitches) : 0,
      meters: totalStitches > 0 ? estimateSkeinMeters(totalStitches, 14) : 0,
      zoneBreakdown,
    };
  }, [zoneMotifs, zoneRepeats, catalog, savedDesigns]);

  const activeMotifLabel = useMemo(() => {
    const id = zoneMotifs[activeZone];
    if (!id) return isAr ? 'فارغ (غير محدد)' : 'Empty (no motif)';
    if (id.startsWith('saved:')) {
      const sd = savedDesigns.find((s) => s.id === id.slice(6));
      return sd ? (isAr ? sd.titleAr || sd.titleEn : sd.titleEn) : id;
    }
    const meta = catalog.find((m) => m.id === id);
    return meta ? `#${meta.index} ${isAr ? meta.titleAr || meta.titleEn : meta.titleEn}` : id;
  }, [zoneMotifs, activeZone, savedDesigns, catalog, isAr]);

  // Shared HiDPI garment renderer (supports clean export without selection chrome)
  const renderThobeCanvas = useCallback(
    (canvas: HTMLCanvasElement, includeSelectionOverlays: boolean) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
        canvas.width = CANVAS_W * dpr;
        canvas.height = CANVAS_H * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Museum gallery spotlight (dark) vs studio parchment backdrop (light)
      const isDarkTheme = theme === 'dark';
      const bgGrad = ctx.createRadialGradient(CANVAS_W / 2, 340, 80, CANVAS_W / 2, 430, 560);
      if (isDarkTheme) {
        bgGrad.addColorStop(0, '#261D19');
        bgGrad.addColorStop(0.65, '#16110F');
        bgGrad.addColorStop(1, '#0C0908');
      } else {
        bgGrad.addColorStop(0, '#FDFBF6');
        bgGrad.addColorStop(0.7, '#F2EBDD');
        bgGrad.addColorStop(1, '#E5DAC6');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Delicate museum corner registration brackets
      ctx.strokeStyle = isDarkTheme ? 'rgba(228, 184, 94, 0.34)' : 'rgba(138, 120, 96, 0.25)';
      ctx.lineWidth = 1.2;
      const cm = 22;
      const cl = 18;
      const corners: Array<[number, number, number, number]> = [
        [cm, cm, 1, 1],
        [CANVAS_W - cm, cm, -1, 1],
        [cm, CANVAS_H - cm - 26, 1, -1],
        [CANVAS_W - cm, CANVAS_H - cm - 26, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * cl, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * cl);
        ctx.stroke();
      }

      // Soft atelier drop shadow beneath hem
      ctx.fillStyle = isDarkTheme ? 'rgba(0, 0, 0, 0.55)' : 'rgba(27,24,21,0.12)';
      ctx.beginPath();
      ctx.ellipse(CANVAS_W / 2, CANVAS_H - 54, 218, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawThobePath = () => {
        ctx.beginPath();
        ctx.moveTo(318, 86);
        if (view === 'front') {
          ctx.quadraticCurveTo(360, 128, 402, 86);
        } else {
          ctx.quadraticCurveTo(360, 102, 402, 86);
        }
        ctx.lineTo(492, 108);
        ctx.lineTo(666, 288);
        ctx.lineTo(596, 380);
        ctx.lineTo(476, 252);
        ctx.quadraticCurveTo(494, 470, 562, 790);
        ctx.quadraticCurveTo(360, 816, 158, 790);
        ctx.quadraticCurveTo(226, 470, 244, 252);
        ctx.lineTo(124, 380);
        ctx.lineTo(54, 288);
        ctx.lineTo(228, 108);
        ctx.closePath();
      };

      ctx.save();
      ctx.shadowColor = 'rgba(27, 22, 16, 0.22)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      drawThobePath();
      ctx.fillStyle = activeCloth.bg;
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawThobePath();
      ctx.clip();

      const shade = ctx.createLinearGradient(158, 0, 562, 0);
      shade.addColorStop(0, 'rgba(0,0,0,0.28)');
      shade.addColorStop(0.18, 'rgba(255,255,255,0.04)');
      shade.addColorStop(0.36, 'rgba(0,0,0,0.05)');
      shade.addColorStop(0.5, 'rgba(255,255,255,0.09)');
      shade.addColorStop(0.64, 'rgba(0,0,0,0.05)');
      shade.addColorStop(0.82, 'rgba(255,255,255,0.04)');
      shade.addColorStop(1, 'rgba(0,0,0,0.29)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.fillStyle = activeCloth.weave;
      ctx.globalAlpha = 0.22;
      for (let y = 76; y < 822; y += 6) ctx.fillRect(46, y, 630, 1);
      ctx.globalAlpha = 0.1;
      for (let x = 52; x < 672; x += 9) ctx.fillRect(x, 76, 1, 746);
      ctx.globalAlpha = 1;

      const drawSleeveCrease = (x1: number, y1: number, x2: number, y2: number, dx: number) => {
        const sg = ctx.createLinearGradient(x1, y1, x1 + dx, y1 + 14);
        sg.addColorStop(0, 'rgba(0,0,0,0.26)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };
      drawSleeveCrease(244, 252, 224, 114, -18);
      drawSleeveCrease(476, 252, 496, 114, 18);

      if (showMajdalawi) {
        drawMajdalawiStripeBand(ctx, 182, 34, activeCloth.isDark);
        drawMajdalawiStripeBand(ctx, 504, 34, activeCloth.isDark);
        drawMajdalawiStripeBand(ctx, 162, 12, activeCloth.isDark);
        drawMajdalawiStripeBand(ctx, 546, 12, activeCloth.isDark);
        // Rotated sleeve local space uses yStart=-68, bandHeight=136
        ctx.save();
        ctx.translate(KOM_L.cx, KOM_L.cy);
        ctx.rotate(KOM_L.angle);
        drawMajdalawiStripeBand(ctx, -64, 14, activeCloth.isDark, -68, 136);
        drawMajdalawiStripeBand(ctx, 50, 14, activeCloth.isDark, -68, 136);
        ctx.restore();
        ctx.save();
        ctx.translate(KOM_R.cx, KOM_R.cy);
        ctx.rotate(KOM_R.angle);
        drawMajdalawiStripeBand(ctx, -64, 14, activeCloth.isDark, -68, 136);
        drawMajdalawiStripeBand(ctx, 50, 14, activeCloth.isDark, -68, 136);
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = activeCloth.isDark ? 'rgba(255,248,232,0.14)' : 'rgba(27,24,21,0.14)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(276, 300);
      ctx.lineTo(256, 792);
      ctx.moveTo(444, 300);
      ctx.lineTo(464, 792);
      ctx.stroke();
      ctx.restore();

      const drawStitchedTile = (
        mat: DecodedMatrix | null,
        x: number,
        y: number,
        w: number,
        h: number,
        repX = 1,
        repY = 1,
        scale = 1,
      ) => {
        if (!mat) return;
        const pal = resolvePaletteOverride(mat.palette, paletteId);
        const baseCell = Math.min(w / (mat.cols * repX), h / (mat.rows * repY));
        const cell = Math.max(1.25, baseCell * scale);
        const tw = mat.cols * cell;
        const th = mat.rows * cell;
        const startX = x + (w - tw * repX) * 0.5;
        const startY = y + (h - th * repY) * 0.5;

        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 2, y - 2, w + 4, h + 4);
        ctx.clip();
        for (let ry = 0; ry < repY; ry++) {
          for (let rx = 0; rx < repX; rx++) {
            renderMotifToCanvas(ctx, {
              cells: mat.cells,
              rows: mat.rows,
              cols: mat.cols,
              palette: pal,
              cloth: activeCloth,
              style: 'cross',
              cellSize: cell,
              offsetX: startX + rx * tw,
              offsetY: startY + ry * th,
              transparentBg: true,
            });
          }
        }
        ctx.restore();
      };

      const drawZoneFrame = (
        x: number,
        y: number,
        w: number,
        h: number,
        key: ThobeZoneKey,
        badgeLabel?: string,
        isLocalSleeve = false,
      ) => {
        if (!includeSelectionOverlays) return;
        const isSelected = activeZone === key;
        const isHovered = hoveredZone === key && !isSelected;
        if (!isSelected && !isHovered) return;

        ctx.save();
        if (isHovered) {
          ctx.fillStyle = 'rgba(196, 146, 56, 0.10)';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = 'rgba(196, 146, 56, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(x, y, w, h);
        } else {
          ctx.strokeStyle = '#C49238';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([7, 4]);
          ctx.strokeRect(x, y, w, h);
          ctx.setLineDash([]);
          const t = 8;
          ctx.strokeStyle = '#F3D27D';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x, y + t); ctx.lineTo(x, y); ctx.lineTo(x + t, y);
          ctx.moveTo(x + w - t, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + t);
          ctx.moveTo(x, y + h - t); ctx.lineTo(x, y + h); ctx.lineTo(x + t, y + h);
          ctx.moveTo(x + w - t, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - t);
          ctx.stroke();

          if (badgeLabel) {
            ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
            const tw = ctx.measureText(badgeLabel).width;
            const bx = x + (w - tw) / 2 - 7;
            const by = isLocalSleeve ? y + 6 : Math.max(96, y - 20);
            ctx.fillStyle = '#1B1815';
            ctx.beginPath();
            ctx.roundRect(bx, by, tw + 14, 16, 8);
            ctx.fill();
            ctx.fillStyle = '#F6DC93';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeLabel, x + w / 2, by + 8.5);
          }
        }
        ctx.restore();
      };

      const drawEmptyZoneHint = (x: number, y: number, w: number, h: number) => {
        if (!includeSelectionOverlays) return;
        ctx.save();
        ctx.strokeStyle = activeCloth.isDark ? 'rgba(255,248,232,0.22)' : 'rgba(27,24,21,0.22)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 4]);
        ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
        ctx.restore();
      };

      const banMat = resolveZoneMatrix(zoneMotifs.banayiq);
      const komMat = resolveZoneMatrix(zoneMotifs.kom);
      const dailMat = resolveZoneMatrix(zoneMotifs.dail);

      if (view === 'front') {
        const qobbaMat = resolveZoneMatrix(zoneMotifs.qobba);
        ctx.fillStyle = activeCloth.isDark ? 'rgba(0,0,0,0.34)' : 'rgba(27,22,16,0.08)';
        ctx.fillRect(FRONT_QOBBA.x, FRONT_QOBBA.y, FRONT_QOBBA.w, FRONT_QOBBA.h);

        if (qobbaMat) {
          drawStitchedTile(
            qobbaMat,
            FRONT_QOBBA.x + 6,
            FRONT_QOBBA.y + 6,
            FRONT_QOBBA.w - 12,
            FRONT_QOBBA.h - 12,
            zoneRepeats.qobba,
            zoneRepeats.qobba,
            zoneScales.qobba,
          );
        } else {
          drawEmptyZoneHint(FRONT_QOBBA.x, FRONT_QOBBA.y, FRONT_QOBBA.w, FRONT_QOBBA.h);
        }

        if (showTahriri) {
          drawCouchedFrame(ctx, FRONT_QOBBA.x + 1, FRONT_QOBBA.y + 1, FRONT_QOBBA.w - 2, FRONT_QOBBA.h - 2, '#8E1C28');
          ctx.save();
          ctx.strokeStyle = '#C99838';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(318, 86);
          ctx.quadraticCurveTo(360, 128, 402, 86);
          ctx.stroke();
          ctx.fillStyle = activeCloth.isDark ? '#0B0A09' : '#2C241E';
          ctx.fillRect(357, 108, 6, 36);
          ctx.strokeStyle = '#ECD082';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(355, 108, 10, 38);
          drawGoldDiamondRosette(ctx, 360, 152, 5.5);
          ctx.strokeStyle = 'rgba(201, 152, 56, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(316, 88);
          ctx.lineTo(292, 129);
          ctx.moveTo(404, 88);
          ctx.lineTo(428, 129);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.strokeStyle = 'rgba(196, 146, 56, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(FRONT_QOBBA.x + 2, FRONT_QOBBA.y + 2, FRONT_QOBBA.w - 4, FRONT_QOBBA.h - 4);
        }

        if (banMat) {
          drawStitchedTile(banMat, FRONT_BANAYIQ_L.x + 2, FRONT_BANAYIQ_L.y + 4, FRONT_BANAYIQ_L.w - 4, FRONT_BANAYIQ_L.h - 8, 1, zoneRepeats.banayiq, zoneScales.banayiq);
          drawStitchedTile(banMat, FRONT_BANAYIQ_R.x + 2, FRONT_BANAYIQ_R.y + 4, FRONT_BANAYIQ_R.w - 4, FRONT_BANAYIQ_R.h - 8, 1, zoneRepeats.banayiq, zoneScales.banayiq);
        } else {
          drawEmptyZoneHint(FRONT_BANAYIQ_L.x, FRONT_BANAYIQ_L.y, FRONT_BANAYIQ_L.w, FRONT_BANAYIQ_L.h);
          drawEmptyZoneHint(FRONT_BANAYIQ_R.x, FRONT_BANAYIQ_R.y, FRONT_BANAYIQ_R.w, FRONT_BANAYIQ_R.h);
        }

        drawZoneFrame(FRONT_QOBBA.x, FRONT_QOBBA.y, FRONT_QOBBA.w, FRONT_QOBBA.h, 'qobba', 'QOBBA');
        drawZoneFrame(FRONT_BANAYIQ_L.x, FRONT_BANAYIQ_L.y, FRONT_BANAYIQ_L.w, FRONT_BANAYIQ_L.h, 'banayiq', 'BANAYIQ');
        drawZoneFrame(FRONT_BANAYIQ_R.x, FRONT_BANAYIQ_R.y, FRONT_BANAYIQ_R.w, FRONT_BANAYIQ_R.h, 'banayiq');
      } else {
        const shinyarMat = resolveZoneMatrix(zoneMotifs.shinyar);
        ctx.save();
        ctx.fillStyle = activeCloth.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(27,22,16,0.06)';
        ctx.beginPath();
        ctx.moveTo(276, 102);
        ctx.lineTo(444, 102);
        ctx.quadraticCurveTo(426, 174, 360, 186);
        ctx.quadraticCurveTo(294, 174, 276, 102);
        ctx.closePath();
        ctx.fill();

        if (showTahriri) {
          ctx.strokeStyle = '#C99838';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(318, 86);
          ctx.quadraticCurveTo(360, 104, 402, 86);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(274, 104);
          ctx.quadraticCurveTo(294, 174, 360, 186);
          ctx.quadraticCurveTo(426, 174, 446, 104);
          ctx.stroke();

          ctx.strokeStyle = '#ECD082';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(280, 106);
          ctx.quadraticCurveTo(298, 168, 360, 180);
          ctx.quadraticCurveTo(422, 168, 440, 106);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = 'rgba(201, 152, 56, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(360, 186);
          ctx.lineTo(360, BACK_SHINYAR.y);
          ctx.stroke();
          drawGoldDiamondRosette(ctx, 360, 186, 6);
          drawGoldDiamondRosette(ctx, 360, 292, 4.5);
        } else {
          ctx.strokeStyle = 'rgba(196, 146, 56, 0.4)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(278, 106);
          ctx.quadraticCurveTo(296, 168, 360, 180);
          ctx.quadraticCurveTo(424, 168, 442, 106);
          ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = activeCloth.isDark ? 'rgba(0,0,0,0.34)' : 'rgba(27,22,16,0.08)';
        ctx.fillRect(BACK_SHINYAR.x, BACK_SHINYAR.y, BACK_SHINYAR.w, BACK_SHINYAR.h);

        if (shinyarMat) {
          drawStitchedTile(
            shinyarMat,
            BACK_SHINYAR.x + 8,
            BACK_SHINYAR.y + 8,
            BACK_SHINYAR.w - 16,
            BACK_SHINYAR.h - 16,
            1,
            zoneRepeats.shinyar,
            zoneScales.shinyar,
          );
        } else {
          drawEmptyZoneHint(BACK_SHINYAR.x, BACK_SHINYAR.y, BACK_SHINYAR.w, BACK_SHINYAR.h);
        }

        if (showTahriri) {
          drawCouchedFrame(ctx, BACK_SHINYAR.x + 1, BACK_SHINYAR.y + 1, BACK_SHINYAR.w - 2, BACK_SHINYAR.h - 2, '#8E1C28');
        } else {
          ctx.strokeStyle = 'rgba(196, 146, 56, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(BACK_SHINYAR.x + 2, BACK_SHINYAR.y + 2, BACK_SHINYAR.w - 4, BACK_SHINYAR.h - 4);
        }

        if (banMat) {
          drawStitchedTile(banMat, BACK_BANAYIQ_L.x + 2, BACK_BANAYIQ_L.y + 4, BACK_BANAYIQ_L.w - 4, BACK_BANAYIQ_L.h - 8, 1, zoneRepeats.banayiq, zoneScales.banayiq);
          drawStitchedTile(banMat, BACK_BANAYIQ_R.x + 2, BACK_BANAYIQ_R.y + 4, BACK_BANAYIQ_R.w - 4, BACK_BANAYIQ_R.h - 8, 1, zoneRepeats.banayiq, zoneScales.banayiq);
        } else {
          drawEmptyZoneHint(BACK_BANAYIQ_L.x, BACK_BANAYIQ_L.y, BACK_BANAYIQ_L.w, BACK_BANAYIQ_L.h);
          drawEmptyZoneHint(BACK_BANAYIQ_R.x, BACK_BANAYIQ_R.y, BACK_BANAYIQ_R.w, BACK_BANAYIQ_R.h);
        }

        drawZoneFrame(BACK_SHINYAR.x, BACK_SHINYAR.y, BACK_SHINYAR.w, BACK_SHINYAR.h, 'shinyar', 'SHINYAR');
        drawZoneFrame(BACK_BANAYIQ_L.x, BACK_BANAYIQ_L.y, BACK_BANAYIQ_L.w, BACK_BANAYIQ_L.h, 'banayiq', 'BANAYIQ');
        drawZoneFrame(BACK_BANAYIQ_R.x, BACK_BANAYIQ_R.y, BACK_BANAYIQ_R.w, BACK_BANAYIQ_R.h, 'banayiq');
      }

      const drawKomSleeve = (k: typeof KOM_L, showBadge: boolean) => {
        ctx.save();
        ctx.translate(k.cx, k.cy);
        ctx.rotate(k.angle);
        if (komMat) {
          drawStitchedTile(komMat, -k.hw + 2, -k.hh + 2, k.hw * 2 - 4, k.hh * 2 - 4, 1, zoneRepeats.kom, zoneScales.kom);
        } else {
          drawEmptyZoneHint(-k.hw, -k.hh, k.hw * 2, k.hh * 2);
        }
        drawZoneFrame(-k.hw - 2, -k.hh - 2, k.hw * 2 + 4, k.hh * 2 + 4, 'kom', showBadge ? 'KOM' : undefined, true);
        ctx.restore();
      };
      drawKomSleeve(KOM_L, true);
      drawKomSleeve(KOM_R, false);

      if (dailMat) {
        drawStitchedTile(dailMat, DAIL_RECT.x, DAIL_RECT.y, DAIL_RECT.w, DAIL_RECT.h, zoneRepeats.dail, 1, zoneScales.dail);
      } else {
        drawEmptyZoneHint(DAIL_RECT.x, DAIL_RECT.y, DAIL_RECT.w, DAIL_RECT.h);
      }
      if (showTahriri) {
        ctx.save();
        ctx.strokeStyle = 'rgba(201, 152, 56, 0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(156, DAIL_RECT.y - 3);
        ctx.lineTo(564, DAIL_RECT.y - 3);
        ctx.stroke();
        ctx.restore();
      }
      drawZoneFrame(DAIL_RECT.x, DAIL_RECT.y - 2, DAIL_RECT.w, DAIL_RECT.h + 4, 'dail', 'DAIL');

      ctx.restore();

      ctx.save();
      drawThobePath();
      ctx.strokeStyle = activeCloth.isDark ? 'rgba(255,253,249,0.28)' : 'rgba(27,24,21,0.32)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = isDarkTheme ? '#D7C8B5' : '#5C5349';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const viewLabel = isAr
        ? view === 'front'
          ? 'الواجهة الأمامية (القبة)'
          : 'الواجهة الخلفية (الشنيار)'
        : view === 'front'
          ? 'FRONT VIEW (QOBBA)'
          : 'BACK VIEW (SHINYAR)';
      const trimTags = [
        showMajdalawi ? (isAr ? 'مجدلاوي' : 'Majdalawi') : null,
        showTahriri ? (isAr ? 'تحرير ذهبي' : 'Tahriri Gold') : null,
      ]
        .filter(Boolean)
        .join(' • ');
      const subCaption = [
        viewLabel,
        isAr ? activePalette.shortAr : activePalette.shortEn,
        isAr ? activeCloth.shortAr : activeCloth.shortEn,
        trimTags || null,
        telemetry.totalStitches > 0
          ? isAr
            ? `${telemetry.totalStitches.toLocaleString()} غرزة`
            : `${telemetry.totalStitches.toLocaleString()} sts`
          : null,
      ]
        .filter(Boolean)
        .join('  •  ');
      ctx.fillText(subCaption, CANVAS_W / 2, CANVAS_H - 36);

      ctx.fillStyle = isDarkTheme ? '#A69582' : '#7A6F63';
      ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        'Tiraz | طراز  •  Tirazain (www.tirazain.com) & Scholarly Heritage Archive',
        CANVAS_W / 2,
        CANVAS_H - 18,
      );

      ctx.restore();
    },
    [
      view,
      theme,
      isAr,
      activeCloth,
      activePalette,
      paletteId,
      zoneMotifs,
      zoneRepeats,
      zoneScales,
      activeZone,
      hoveredZone,
      showMajdalawi,
      showTahriri,
      resolveZoneMatrix,
      telemetry.totalStitches,
    ],
  );

  // Main HiDPI garment canvas render effect
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderThobeCanvas(canvas, true);
  }, [renderThobeCanvas]);

  // Filtered visual motif picker results
  const { visibleMotifs, totalMatches } = useMemo(() => {
    const tokens = tokenizeSearchQuery(search);
    const filtered = catalog.filter((m) => {
      if (originFilter === 'heritage-books') {
        if (m.sourceCollection !== 'heritage-books') return false;
      } else if (originFilter !== 'all') {
        if (!m.origins.includes(originFilter)) return false;
      }
      if (tokens.length === 0) return true;
      return matchesAllTokens(
        normalizeSearchText(`${m.index} ${m.titleEn} ${m.titleAr} ${m.origins.join(' ')}`),
        tokens,
      );
    });
    return {
      visibleMotifs: filtered.slice(0, MAX_VISIBLE_CARDS),
      totalMatches: filtered.length,
    };
  }, [catalog, search, originFilter]);

  const savedCards = useMemo(() => {
    if (originFilter !== 'all') return [];
    const tokens = tokenizeSearchQuery(search);
    return savedDesigns
      .filter((sd) => {
        if (tokens.length === 0) return true;
        return matchesAllTokens(normalizeSearchText(`${sd.titleEn} ${sd.titleAr}`), tokens);
      })
      .map((sd) => ({
        sd,
        key: `saved:${sd.id}`,
        matrix: decodeRleMatrix({ r: sd.rows, c: sd.cols, p: sd.palette, d: sd.rle }),
      }));
  }, [savedDesigns, originFilter, search]);

  const downloadPng = () => {
    const offscreen = document.createElement('canvas');
    renderThobeCanvas(offscreen, false);
    offscreen.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tiraz-thobe-${view}-${paletteId}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-8 lg:px-8 animate-fade-up">
      {/* Header Row */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-5 sm:gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A8202A]">
            {isAr ? 'مُصمّم الثوب التفاعلي' : 'Interactive Garment Atelier'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#1B1815] sm:text-5xl">
            {isAr ? 'مصمم الثوب الفلسطيني' : 'Palestinian Thobe Designer'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={randomizeHeritageThobe}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#C49238]/60 bg-[#FBF4E4] px-3.5 py-2 text-xs font-semibold text-[#6F4F14] shadow-xs transition hover:border-[#A8202A] hover:bg-[#F5E5E6] hover:text-[#85161F] sm:px-4 sm:py-2.5 sm:text-sm"
          >
            <Shuffle className="h-4 w-4" />
            <span>{isAr ? 'ثوب تراثي عشوائي' : 'Randomize Heritage Thobe'}</span>
          </button>
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#A8202A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#85161F] sm:px-5 sm:py-2.5 sm:text-sm"
          >
            <Download className="h-4 w-4" />
            <span>
              {isAr
                ? view === 'front'
                  ? 'تحميل الواجهة الأمامية'
                  : 'تحميل الواجهة الخلفية'
                : `Export ${view === 'front' ? 'Front' : 'Back'} PNG`}
            </span>
          </button>
        </div>
      </div>

      {/* Curated Regional Presets */}
      <div className="no-scrollbar mb-4 flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
          {isAr ? 'إطلالات تراثية جاهزة:' : 'Regional Presets:'}
        </span>
        {REGIONAL_PRESETS.map((pr) => (
          <button
            key={pr.id}
            type="button"
            onClick={() => applyPreset(pr)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3 py-1 text-xs font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
          >
            <Sparkles className="h-3 w-3 text-[#C49238]" />
            <span>{isAr ? pr.ar : pr.en}</span>
          </button>
        ))}
      </div>

      {/* Live Garment Telemetry Bar */}
      <div className="atelier-card mb-5 flex flex-col gap-3 rounded-2xl px-4 py-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5E5E6] text-[#A8202A]">
              <Grid3X3 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'إجمالي الغرز' : 'Total Cross-Stitches'}
              </p>
              <p className="font-mono text-sm font-bold text-[#1B1815]">
                {telemetry.totalStitches.toLocaleString()}{' '}
                <span className="text-[11px] font-normal text-[#6C6257]">
                  {isAr ? 'غرزة' : 'stitches'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FBF4E4] text-[#9A6B1C]">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'ساعات التطريز اليدوي' : 'Est. Hand-Stitching'}
              </p>
              <p className="font-mono text-sm font-bold text-[#1B1815]">
                ~{telemetry.hours.toLocaleString()}{' '}
                <span className="text-[11px] font-normal text-[#6C6257]">
                  {isAr ? 'ساعة' : 'hrs'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E9EEE6] text-[#3F5A34]">
              <Ruler className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'كمية الخيوط التقديرية' : 'Est. Floss Needed'}
              </p>
              <p className="font-mono text-sm font-bold text-[#1B1815]">
                ~{telemetry.meters.toFixed(1)}{' '}
                <span className="text-[11px] font-normal text-[#6C6257]">
                  {isAr ? 'متر (١٤ عُقدة)' : 'm (14ct Aida)'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFE9DF] text-[#5C5349]">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'المناطق المطرّزة' : 'Assigned Zones'}
              </p>
              <p className="font-mono text-sm font-bold text-[#1B1815]">
                {telemetry.assignedCount} / {ZONES.length}
              </p>
            </div>
          </div>
        </div>

        <span className="text-[11px] font-medium text-[#6C6257]">
          {isAr
            ? 'الحساب يشمل القبة والبنائق (×٢) والأكمام (×٢) والذيل (×٢) والشنيار'
            : 'Full garment estimate: Qobba, Banayiq ×2, Kom ×2, Dail ×2 & Shinyar'}
        </span>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive Garment Canvas */}
        <div className="atelier-card relative flex flex-col items-center justify-center overflow-hidden rounded-3xl p-2.5 sm:p-4 lg:col-span-7">
          {/* Front / Back View Switcher */}
          <div className="static mb-2 z-10 inline-flex items-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9]/95 p-1 shadow-xs backdrop-blur-xs sm:absolute sm:start-5 sm:top-5 sm:mb-0">
            <button
              type="button"
              onClick={() => {
                setView('front');
                if (activeZone === 'shinyar') setActiveZone('qobba');
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                view === 'front'
                  ? 'bg-[#A8202A] text-white shadow-xs'
                  : 'text-[#4A423A] hover:text-[#A8202A]'
              }`}
            >
              {isAr ? 'الأمام (القبة)' : 'Front View'}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('back');
                if (activeZone === 'qobba') setActiveZone('shinyar');
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                view === 'back'
                  ? 'bg-[#A8202A] text-white shadow-xs'
                  : 'text-[#4A423A] hover:text-[#A8202A]'
              }`}
            >
              {isAr ? 'الخلف (الشنيار)' : 'Back View'}
            </button>
          </div>

          <span className="pointer-events-none absolute end-5 top-6 z-10 hidden rounded-full bg-[#FFFDF9]/90 px-3 py-1 text-[11px] font-semibold text-[#5C5349] shadow-xs backdrop-blur-xs sm:inline-flex">
            {isAr ? 'اضغط مباشرة على أي جزء من الثوب' : 'Click any zone on the thobe'}
          </span>

          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            onMouseMove={handleCanvasMove}
            onMouseLeave={() => setHoveredZone(null)}
            className={`h-auto max-h-[54dvh] w-full rounded-2xl object-contain sm:max-h-[760px] ${
              hoveredZone ? 'cursor-pointer' : 'cursor-default'
            }`}
          />
        </div>

        {/* Right: Atelier Controls & Live Visual Motif Picker */}
        <div className="atelier-card flex min-w-0 flex-col gap-4 rounded-3xl p-5 lg:col-span-5">
          {/* Fabric */}
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'قماش الثوب' : 'Thobe Fabric'}
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CLOTH_PRESETS.map((cl) => (
                <button
                  key={cl.id}
                  type="button"
                  onClick={() => setClothId(cl.id)}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    clothId === cl.id
                      ? 'border-[#A8202A] bg-[#F5E5E6] text-[#85161F]'
                      : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/40'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/20"
                    style={{ backgroundColor: cl.bg }}
                  />
                  <span>{isAr ? cl.shortAr : cl.shortEn}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Traditional Weaving & Trim Toggles */}
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'النسيج والزخرفة التقليدية' : 'Traditional Weaving & Trim'}
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowMajdalawi((v) => !v)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start text-xs font-semibold transition ${
                  showMajdalawi
                    ? 'border-[#1D6B4A] bg-[#E8F3EE] text-[#144B34]'
                    : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#1D6B4A]/45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                    style={{
                      background:
                        'linear-gradient(90deg, #1D335B 0% 33%, #B51F5D 33% 66%, #1B6B4A 66% 100%)',
                    }}
                  />
                  <span className="truncate">
                    {isAr ? 'شرائط المجدلاوي' : 'Majdalawi Stripes'}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                    showMajdalawi ? 'bg-[#1D6B4A] text-white' : 'bg-[#EFE8DC] text-[#6C6257]'
                  }`}
                >
                  {showMajdalawi ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'إيقاف' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowTahriri((v) => !v)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start text-xs font-semibold transition ${
                  showTahriri
                    ? 'border-[#C49238] bg-[#FBF4E4] text-[#6F4F14]'
                    : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#C49238]/55'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                    style={{
                      background: 'linear-gradient(135deg, #F6DC93 0%, #C49238 60%, #8B6318 100%)',
                    }}
                  />
                  <span className="truncate">
                    {isAr ? 'تحرير القصب الذهبي' : 'Gold Tahriri Trim'}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                    showTahriri ? 'bg-[#C49238] text-[#1B1815] tz-preserve-dark-ink' : 'bg-[#EFE8DC] text-[#6C6257]'
                  }`}
                >
                  {showTahriri ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'إيقاف' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* Unified Regional Thread Palette */}
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'توحيد ألوان الخيوط' : 'Unified Regional Thread Palette'}
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {REGIONAL_PALETTES.map((rp) => (
                <button
                  key={rp.id}
                  type="button"
                  onClick={() => setPaletteId(rp.id)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    paletteId === rp.id
                      ? 'border-[#A8202A] bg-[#A8202A] text-white'
                      : 'border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A] hover:border-[#A8202A]/40'
                  }`}
                >
                  {isAr ? rp.shortAr : rp.shortEn}
                </button>
              ))}
            </div>
          </div>

          {/* Zone Selector + Per-Zone Controls */}
          <div className="rounded-2xl border border-[#E6DDD0] bg-[#FAF6EE] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? '1. اختر جزءاً من الثوب' : '1. Select Garment Zone'}
              </span>
              <button
                type="button"
                disabled={!zoneMotifs[activeZone]}
                onClick={() => setZoneMotifs((prev) => ({ ...prev, [activeZone]: null }))}
                className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 py-0.5 text-[10px] font-bold text-[#85161F] transition hover:border-[#A8202A] hover:bg-[#F5E5E6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-3 w-3" />
                <span>{isAr ? 'مسح الجزء' : 'Clear Zone'}</span>
              </button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ZONES.map((z) => {
                const active = activeZone === z.id;
                const assigned = Boolean(zoneMotifs[z.id]);
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => selectZone(z.id)}
                    className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-1.5 text-start text-[11px] font-bold transition ${
                      active
                        ? 'border-[#A8202A] bg-[#A8202A] text-white shadow-xs'
                        : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/50'
                    }`}
                  >
                    <span className="truncate">{isAr ? z.shortAr : z.shortEn}</span>
                    <span
                      className={`shrink-0 rounded px-1 py-px text-[8px] font-bold uppercase ${
                        active
                          ? 'bg-white/20 text-white'
                          : z.viewHint === 'back'
                            ? 'bg-[#FBF4E4] text-[#8E6216]'
                            : z.viewHint === 'front'
                              ? 'bg-[#F5E5E6] text-[#85161F]'
                              : assigned
                                ? 'bg-[#E9EEE6] text-[#3F5A34]'
                                : 'bg-[#EFE8DC] text-[#7A6F63]'
                      }`}
                    >
                      {z.viewHint === 'back'
                        ? isAr
                          ? 'خلف'
                          : 'Back'
                        : z.viewHint === 'front'
                          ? isAr
                            ? 'أمام'
                            : 'Front'
                          : assigned
                            ? '●'
                            : '○'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Zone Repeat & Scale */}
            <div className="mt-3 flex flex-col gap-2 border-t border-[#E6DDD0] pt-2.5">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate font-semibold text-[#4A423A]">{activeMotifLabel}</span>
                <span className="shrink-0 font-mono font-bold text-[#6C6257]">
                  {telemetry.zoneBreakdown[activeZone].toLocaleString()} {isAr ? 'غرزة' : 'sts'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 text-[10px] font-bold text-[#5C5349]">
                  <span>{isAr ? 'التكرار:' : 'Repeat:'}</span>
                  {[1, 2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setZoneRepeats((prev) => ({ ...prev, [activeZone]: n }))}
                      className={`h-5 w-6 rounded font-mono transition ${
                        zoneRepeats[activeZone] === n
                          ? 'bg-[#1B1815] text-white'
                          : 'bg-[#FFFDF9] text-[#4A423A] border border-[#E6DDD0] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {n}×
                    </button>
                  ))}
                </div>

                <label className="flex min-w-[140px] flex-1 items-center gap-2 text-[10px] font-bold text-[#5C5349]">
                  <span className="shrink-0">{isAr ? 'المقياس:' : 'Scale:'}</span>
                  <input
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    value={zoneScales[activeZone]}
                    onChange={(e) =>
                      setZoneScales((prev) => ({
                        ...prev,
                        [activeZone]: parseFloat(e.target.value),
                      }))
                    }
                    className="h-1.5 flex-1 cursor-pointer accent-[#A8202A]"
                  />
                  <span className="w-8 shrink-0 text-end font-mono text-[#1B1815]">
                    {zoneScales[activeZone].toFixed(2).replace(/\.?0+$/, '')}×
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Live Visual Motif Picker */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? '2. اختر زخرفة (معاينة حيّة)' : '2. Pick Motif (Live Preview)'}
              </span>
              <span className="font-mono text-[10px] text-[#6C6257]">
                {visibleMotifs.length}/{totalMatches}
              </span>
            </div>

            {/* Search */}
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C6257]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'ابحث في الأرشيف...' : `Search ${catalog.length} motifs...`}
                className="w-full rounded-full border border-[#E6DDD0] bg-[#F7F3EC] py-2 ps-9 pe-3 text-base focus:border-[#A8202A] focus:outline-none sm:py-1.5 sm:text-xs"
              />
            </div>

            {/* Origin Filter Chips */}
            <div className="mt-2 flex flex-wrap gap-1">
              {PICKER_ORIGINS.map((op) => {
                const active = originFilter === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setOriginFilter(op.id)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                      active
                        ? op.id === 'heritage-books'
                          ? 'border-[#C49238] bg-[#C49238] text-[#1B1815] tz-preserve-dark-ink'
                          : 'border-[#1B1815] bg-[#1B1815] text-white'
                        : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349] hover:border-[#A8202A]/45'
                    }`}
                  >
                    {isAr ? op.ar : op.en}
                  </button>
                );
              })}
            </div>

            {/* Compact Live Stitched Card Grid */}
            <div className="mt-2.5 max-h-[340px] overflow-y-auto pe-1">
              {savedCards.length > 0 && (
                <div className="mb-3">
                  <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#4A5D3F]">
                    <Sparkles className="h-3 w-3" />{' '}
                    {isAr ? 'تصاميمي من الاستوديو' : 'My Studio Designs'}
                  </div>
                  <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
                    {savedCards.map(({ sd, key, matrix }) => (
                      <MiniMotifCard
                        key={key}
                        label={isAr ? sd.titleAr || sd.titleEn : sd.titleEn}
                        sublabel={isAr ? 'استوديو' : 'Studio'}
                        dims={`${sd.cols}×${sd.rows}`}
                        matrix={matrix}
                        cloth={activeCloth}
                        paletteId={paletteId}
                        selected={zoneMotifs[activeZone] === key}
                        accent="olive"
                        onSelect={() => setZoneMotifs((prev) => ({ ...prev, [activeZone]: key }))}
                      />
                    ))}
                  </div>
                </div>
              )}

              {visibleMotifs.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
                  {visibleMotifs.map((m) => (
                    <MiniMotifCard
                      key={m.id}
                      label={isAr ? m.titleAr || m.titleEn : m.titleEn}
                      sublabel={`#${m.index}`}
                      dims={`${m.cols}×${m.rows}`}
                      matrix={getDecodedMatrix(m.id)}
                      cloth={activeCloth}
                      paletteId={paletteId}
                      selected={zoneMotifs[activeZone] === m.id}
                      accent={m.sourceCollection === 'heritage-books' ? 'gold' : 'crimson'}
                      onSelect={() => setZoneMotifs((prev) => ({ ...prev, [activeZone]: m.id }))}
                    />
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-xs text-[#6C6257]">
                  {isAr ? 'لا توجد زخارف مطابقة للبحث.' : 'No motifs match your filter.'}
                </p>
              )}

              {totalMatches > MAX_VISIBLE_CARDS && (
                <p className="mt-2.5 text-center text-[10px] text-[#6C6257]">
                  {isAr
                    ? `عرض أول ${MAX_VISIBLE_CARDS} من ${totalMatches} زخرفة — ضيّق البحث أو اختر منطقة`
                    : `Showing top ${MAX_VISIBLE_CARDS} of ${totalMatches} motifs — refine search or origin`}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
