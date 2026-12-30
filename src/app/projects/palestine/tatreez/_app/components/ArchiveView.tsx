import React, { useCallback, useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  Eye,
  Filter,
  Heart,
  Layers,
  LayoutGrid,
  MapPin,
  Palette,
  Scissors,
  Search,
  ShoppingBag,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ArchiveTaxonomy,
  DecodedMatrix,
  Lang,
  MotifForm,
  MotifMeta,
  RenderStyle,
  TatreezTheme,
} from '../types/tatreez';
import { CLOTH_PRESETS, REGIONAL_PALETTES, resolvePaletteOverride } from '../data/palettes';
import { DURATION_LABELS, getRegionLabel, THEME_LABELS } from '../data/regions';
import { cellsTo2DArray, countPerColor, tileMatrix } from '../utils/rle';
import { estimateHours, findClosestDmc } from '../data/dmcColors';
import { matchesAllTokens, normalizeSearchText, tokenizeSearchQuery } from '../utils/search';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { MotifCanvas } from './MotifCanvas';
import { FlossShoppingDrawer } from './FlossShoppingDrawer';
import { MotifCompareModal } from './MotifCompareModal';

interface ArchiveViewProps {
  lang: Lang;
  theme?: TatreezTheme;
  catalog: MotifMeta[];
  taxonomy: ArchiveTaxonomy | null;
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
  onOpenMotif: (
    motif: MotifMeta,
    globalPaletteId?: string,
    globalClothId?: string,
    listContext?: MotifMeta[],
  ) => void;
  onRemixInStudio: (motif: MotifMeta, paletteOverride?: string[]) => void;
  initialOrigin?: string | null;
  initialTheme?: string | null;
  initialCollection?: string | null;
  initialFavoritesOnly?: boolean;
  onClearInitialFilters?: () => void;
  onOpenOriginOnMap?: (originSlug: string) => void;
}

type SourceFilter = 'all' | 'tirazain' | 'heritage-books';

const COLLECTION_OPTIONS: Array<{
  id: string;
  en: string;
  ar: string;
  keywords?: string[];
  accent?: string;
}> = [
  { id: 'all', en: 'All Motifs', ar: 'الكل' },
  { id: 'heritage-books', en: 'Heritage Books', ar: 'من الكتب الموثقة', accent: 'gold' },
  {
    id: 'christmas-bethlehem',
    en: 'Christmas & Bethlehem',
    ar: 'الميلاد وبيت لحم',
    accent: 'burgundy',
    keywords: [
      'christmas',
      'nativity',
      'star of bethlehem',
      'nijmat beit lahem',
      'qamar beit lahem',
      'beit lahem',
      'bayt lahm',
      'bethlehem',
      'malak',
      'mahd',
      'milad',
      'shatweh',
      'peace dove',
      'عيد الميلاد',
      'ميلاد',
      'بيت لحم',
      'المهد',
      'ثوب الملك',
      'شطوة',
    ],
  },
  {
    id: 'bridal-royal',
    en: 'Bridal & Royal',
    ar: 'الأعراس والملكي',
    keywords: [
      'bridal',
      'bride',
      'wedding',
      'arus',
      'malak',
      'royal',
      'queen',
      'pasha',
      'crown',
      'عروس',
      'زفاف',
      'عرس',
      'ملك',
      'تاج',
      'باشا',
    ],
  },
  {
    id: 'protective-amulets',
    en: 'Amulets',
    ar: 'التمائم',
    keywords: [
      'amulet',
      'hijab',
      'hijabat',
      'talisman',
      'fish eye',
      'samaka',
      'hasa',
      'evil eye',
      'حجاب',
      'تميمة',
      'تمائم',
      'عيون السمكة',
      'حصى',
    ],
  },
  {
    id: 'nature-sumud',
    en: 'Nature & Sumud',
    ar: 'الطبيعة والصمود',
    keywords: [
      'olive',
      'zaytoun',
      'cypress',
      'sarwa',
      'orange',
      'burtuqal',
      'pomegranate',
      'rumman',
      'fig',
      'teen',
      'wheat',
      'qamh',
      'palm',
      'nakhl',
      'sumud',
      'زيتون',
      'سرو',
      'برتقال',
      'رمان',
      'تين',
      'قمح',
      'نخل',
      'صمود',
    ],
  },
  {
    id: 'post-1948-heritage',
    en: 'Post-1948',
    ar: 'ما بعد ١٩٤٨',
    keywords: [
      'key of return',
      'miftah',
      'key',
      'return',
      'intifada',
      'freedom',
      'dome of the rock',
      'sakhra',
      'aqsa',
      'tariq al quds',
      'sit fur',
      'six branch',
      'مفتاح',
      'عودة',
      'انتفاضة',
      'قبة الصخرة',
      'الأقصى',
      'حرية',
    ],
  },
];

function getMotifSource(m: MotifMeta): 'tirazain' | 'heritage-books' {
  return m.sourceCollection === 'heritage-books' ? 'heritage-books' : 'tirazain';
}

function matchesKeywordWord(text: string, kw: string): boolean {
  if (/^[a-z0-9 ]+$/.test(kw)) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escaped}(?:s|es)?(?:$|\\s)`).test(text);
  }
  return text.includes(kw);
}

function matchesCollection(m: MotifMeta, collectionId: string): boolean {
  if (collectionId === 'all') return true;
  if (collectionId === 'heritage-books') return getMotifSource(m) === 'heritage-books';
  if (m.collectionTags?.includes(collectionId)) return true;

  const opt = COLLECTION_OPTIONS.find((c) => c.id === collectionId);
  if (!opt?.keywords?.length) return false;
  const hay = `${m.titleEn} ${m.titleAr} ${m.slug} ${m.culturalNoteEn ?? ''} ${m.culturalNoteAr ?? ''}`
    .toLowerCase()
    .replace(/['’`\-_]/g, ' ')
    .replace(/\s+/g, ' ');
  return opt.keywords.some((kw) => matchesKeywordWord(hay, kw));
}

const PLACEMENT_OPTIONS = [
  { key: 'Qobba', en: 'Qobba', ar: 'القبة' },
  { key: 'Banayiq', en: 'Banayiq', ar: 'البنائق' },
  { key: 'Radfa', en: 'Radfa', ar: 'الردفة' },
  { key: 'Kom', en: 'Kom', ar: 'الأكمام' },
  { key: 'Dail', en: 'Dail', ar: 'الذيل' },
  { key: 'Mkhada', en: 'Mkhada', ar: 'الوسادة' },
  { key: 'Sharashef', en: 'Sharashef', ar: 'الشراشف' },
  { key: 'Handbag', en: 'Handbag', ar: 'الحقيبة' },
];

const FORM_OPTIONS: Array<{ id: MotifForm; en: string; ar: string }> = [
  { id: 'medallion', en: 'Medallion', ar: 'ميدالية' },
  { id: 'panel', en: 'Tall Panel', ar: 'لوحة طولية' },
  { id: 'border', en: 'Border', ar: 'حاشية أفقية' },
];

function classifyForm(cols: number, rows: number): Exclude<MotifForm, 'all'> {
  const ratio = cols / Math.max(1, rows);
  if (ratio > 1.55) return 'border';
  if (ratio < 0.65) return 'panel';
  return 'medallion';
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  lang,
  theme = 'dark',
  catalog,
  taxonomy,
  getDecodedMatrix,
  favorites,
  onToggleFavorite,
  onOpenMotif,
  onRemixInStudio,
  initialOrigin = null,
  initialTheme = null,
  initialCollection = null,
  initialFavoritesOnly = false,
  onClearInitialFilters,
  onOpenOriginOnMap,
}) => {
  const isAr = lang === 'ar';

  const [query, setQuery] = useState('');
  const [selectedThemes, setSelectedThemes] = useState<string[]>(() =>
    initialTheme ? [initialTheme] : [],
  );
  const [selectedOrigin, setSelectedOrigin] = useState<string | null>(initialOrigin);
  const [selectedPlacement, setSelectedPlacement] = useState<string | null>(null);
  const [selectedForm, setSelectedForm] = useState<MotifForm>('all');
  const [selectedColorCount, setSelectedColorCount] = useState<number | null>(null); // 8 means 8+
  const [selectedDuration, setSelectedDuration] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [selectedCollection, setSelectedCollection] = useState<string>(initialCollection || 'all');
  const [favoritesOnly, setFavoritesOnly] = useState(initialFavoritesOnly);
  const [sortBy, setSortBy] = useState<'index' | 'stitches_asc' | 'stitches_desc' | 'title'>('index');
  const [originSearch, setOriginSearch] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useBodyScrollLock(sidebarOpen);

  // Live gallery styling controls
  const [globalPaletteId, setGlobalPaletteId] = useState('original');
  const [globalClothOverride, setGlobalClothOverride] = useState<string | null>(null);
  const globalClothId = globalClothOverride ?? (theme === 'dark' ? 'black' : 'linen');
  const [renderStyle, setRenderStyle] = useState<RenderStyle>('cross');
  const [tileBorders, setTileBorders] = useState(true);
  const [density, setDensity] = useState<'gallery' | 'compact'>('gallery');
  const [pageSize, setPageSize] = useState<number>(36);
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportedFavs, setExportedFavs] = useState(false);
  const [peekOriginalIds, setPeekOriginalIds] = useState<Set<string>>(() => new Set());
  const [flossDrawerOpen, setFlossDrawerOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const favoritedMotifs = useMemo(
    () => catalog.filter((m) => favorites.has(m.id)).sort((a, b) => a.index - b.index),
    [catalog, favorites],
  );

  const compareMotifA = useMemo(
    () => (compareIds[0] ? catalog.find((m) => m.id === compareIds[0]) ?? null : null),
    [compareIds, catalog],
  );

  const compareMotifB = useMemo(
    () => (compareIds[1] ? catalog.find((m) => m.id === compareIds[1]) ?? null : null),
    [compareIds, catalog],
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((x) => x !== id);
        if (next.length < 2) setCompareModalOpen(false);
        return next;
      }
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  React.useEffect(() => {
    if (initialOrigin || initialTheme || initialFavoritesOnly || initialCollection) {
      onClearInitialFilters?.();
    }
  }, [initialOrigin, initialTheme, initialFavoritesOnly, initialCollection, onClearInitialFilters]);

  const activeCloth = CLOTH_PRESETS.find((c) => c.id === globalClothId) ?? CLOTH_PRESETS[0];

  // Precompute collection membership once per catalog load (avoids regex thrashing per keystroke)
  const collectionMembership = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const col of COLLECTION_OPTIONS) {
      const set = new Set<string>();
      for (const m of catalog) {
        if (matchesCollection(m, col.id)) set.add(m.id);
      }
      map.set(col.id, set);
    }
    return map;
  }, [catalog]);

  // Precompute normalized bilingual search haystack once per catalog load
  const searchIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of catalog) {
      const originLabels = m.origins
        .map((s) => {
          const l = getRegionLabel(s);
          return `${s} ${l.en} ${l.ar}`;
        })
        .join(' ');
      const themeLabels = m.themes
        .map((s) => {
          const l = THEME_LABELS[s];
          return l ? `${s} ${l.en} ${l.ar}` : s;
        })
        .join(' ');
      const form = classifyForm(m.cols, m.rows);
      map.set(
        m.id,
        normalizeSearchText(
          `${m.index} #${m.index} ${m.titleEn} ${m.titleAr} ${originLabels} ${themeLabels} ${m.garmentPlacement} ${form} ${m.sourceCitation ?? ''} ${m.culturalNoteEn ?? ''} ${m.culturalNoteAr ?? ''} ${m.collectionTags?.join(' ') ?? ''} ${getMotifSource(m)}`,
        ),
      );
    }
    return map;
  }, [catalog]);

  const queryTokens = useMemo(() => tokenizeSearchQuery(query), [query]);

  const matchesFilters = useCallback(
    (
      m: MotifMeta,
      opts?: {
        skipTheme?: boolean;
        skipOrigin?: boolean;
        skipDur?: boolean;
        skipCol?: boolean;
        skipPlace?: boolean;
        skipForm?: boolean;
        skipSource?: boolean;
        skipCollection?: boolean;
      },
    ) => {
      if (favoritesOnly && !favorites.has(m.id)) return false;
      if (!opts?.skipSource && sourceFilter !== 'all' && getMotifSource(m) !== sourceFilter) return false;
      if (!opts?.skipCollection && selectedCollection !== 'all') {
        const set = collectionMembership.get(selectedCollection);
        if (!set?.has(m.id)) return false;
      }
      if (!opts?.skipTheme && selectedThemes.length > 0 && !selectedThemes.some((t) => m.themes.includes(t))) {
        return false;
      }
      if (!opts?.skipOrigin && selectedOrigin && !m.origins.includes(selectedOrigin)) return false;
      if (!opts?.skipCol && selectedColorCount !== null) {
        if (selectedColorCount === 8) {
          if (m.colorCount < 8) return false;
        } else if (m.colorCount !== selectedColorCount) {
          return false;
        }
      }
      if (!opts?.skipDur && selectedDuration && m.durationCategory !== selectedDuration) return false;
      if (!opts?.skipPlace && selectedPlacement && !m.garmentPlacement.includes(selectedPlacement)) return false;
      if (!opts?.skipForm && selectedForm !== 'all' && classifyForm(m.cols, m.rows) !== selectedForm) return false;
      if (queryTokens.length > 0 && !matchesAllTokens(searchIndex.get(m.id) ?? '', queryTokens)) return false;
      return true;
    },
    [
      favoritesOnly,
      favorites,
      sourceFilter,
      selectedCollection,
      collectionMembership,
      selectedThemes,
      selectedOrigin,
      selectedColorCount,
      selectedDuration,
      selectedPlacement,
      selectedForm,
      queryTokens,
      searchIndex,
    ],
  );

  const filtered = useMemo(() => {
    const list = catalog.filter((m) => matchesFilters(m));
    list.sort((a, b) => {
      if (sortBy === 'stitches_asc') return a.stitchCount - b.stitchCount;
      if (sortBy === 'stitches_desc') return b.stitchCount - a.stitchCount;
      if (sortBy === 'title') {
        if (isAr) {
          return (a.titleAr || a.titleEn).localeCompare(b.titleAr || b.titleEn, 'ar');
        }
        return a.titleEn.localeCompare(b.titleEn);
      }
      return a.index - b.index;
    });
    return list;
  }, [catalog, matchesFilters, sortBy, isAr]);

  // Live faceted counts (ignoring each facet's own active selection)
  const facetCounts = useMemo(() => {
    const themes: Record<string, number> = {};
    const durations: Record<string, number> = {};
    const placements: Record<string, number> = {};
    const forms: Record<string, number> = { medallion: 0, panel: 0, border: 0 };
    const origins: Record<string, number> = {};
    const colors: Record<number, number> = {};
    const sources: Record<SourceFilter, number> = { all: 0, tirazain: 0, 'heritage-books': 0 };
    const collections: Record<string, number> = {};

    for (const m of catalog) {
      if (matchesFilters(m, { skipSource: true })) {
        sources.all += 1;
        sources[getMotifSource(m)] += 1;
      }
      if (matchesFilters(m, { skipCollection: true })) {
        for (const col of COLLECTION_OPTIONS) {
          if (collectionMembership.get(col.id)?.has(m.id)) {
            collections[col.id] = (collections[col.id] ?? 0) + 1;
          }
        }
      }
      if (matchesFilters(m, { skipTheme: true })) {
        for (const t of m.themes) themes[t] = (themes[t] ?? 0) + 1;
      }
      if (matchesFilters(m, { skipDur: true })) {
        durations[m.durationCategory] = (durations[m.durationCategory] ?? 0) + 1;
      }
      if (matchesFilters(m, { skipPlace: true })) {
        for (const p of PLACEMENT_OPTIONS) {
          if (m.garmentPlacement.includes(p.key)) placements[p.key] = (placements[p.key] ?? 0) + 1;
        }
      }
      if (matchesFilters(m, { skipForm: true })) {
        const fm = classifyForm(m.cols, m.rows);
        forms[fm] = (forms[fm] ?? 0) + 1;
      }
      if (matchesFilters(m, { skipOrigin: true })) {
        for (const o of m.origins) origins[o] = (origins[o] ?? 0) + 1;
      }
      if (matchesFilters(m, { skipCol: true })) {
        const bucket = m.colorCount >= 8 ? 8 : m.colorCount;
        colors[bucket] = (colors[bucket] ?? 0) + 1;
      }
    }
    return { themes, durations, placements, forms, origins, colors, sources, collections };
  }, [catalog, matchesFilters, collectionMembership]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const tiledDisplayMatrices = useMemo(() => {
    const map = new Map<string, DecodedMatrix>();
    if (!tileBorders || renderStyle === 'original') return map;
    for (const motif of pageItems) {
      const isBorder = motif.cols / Math.max(1, motif.rows) >= 3.2;
      if (!isBorder) continue;
      const rawMat = getDecodedMatrix(motif.id);
      if (rawMat) {
        map.set(motif.id, tileMatrix(rawMat, 1, 2, 0, 3));
      }
    }
    return map;
  }, [pageItems, tileBorders, renderStyle, getDecodedMatrix]);

  const pageNumbers = useMemo(() => {
    const nums: Array<number | 'ellipsis'> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) nums.push(i);
    } else {
      nums.push(1);
      if (safePage > 3) nums.push('ellipsis');
      for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i++) {
        nums.push(i);
      }
      if (safePage < totalPages - 2) nums.push('ellipsis');
      nums.push(totalPages);
    }
    return nums;
  }, [safePage, totalPages]);

  const originList = useMemo(() => {
    const allKeys = Object.keys(taxonomy?.origins ?? {});
    const tokens = tokenizeSearchQuery(originSearch);
    return allKeys
      .map((slug) => [slug, facetCounts.origins[slug] ?? 0] as [string, number])
      .filter(([slug]) => {
        if (tokens.length === 0) return true;
        const lbl = getRegionLabel(slug);
        return matchesAllTokens(normalizeSearchText(`${slug} ${lbl.en} ${lbl.ar}`), tokens);
      })
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [taxonomy, facetCounts.origins, originSearch]);

  const activeFilterCount =
    selectedThemes.length +
    (selectedOrigin ? 1 : 0) +
    (selectedPlacement ? 1 : 0) +
    (selectedForm !== 'all' ? 1 : 0) +
    (selectedColorCount !== null ? 1 : 0) +
    (selectedDuration ? 1 : 0) +
    (sourceFilter !== 'all' ? 1 : 0) +
    (selectedCollection !== 'all' ? 1 : 0) +
    (favoritesOnly ? 1 : 0) +
    (query.trim() ? 1 : 0);

  const clearAll = () => {
    setQuery('');
    setSelectedThemes([]);
    setSelectedOrigin(null);
    setSelectedPlacement(null);
    setSelectedForm('all');
    setSelectedColorCount(null);
    setSelectedDuration(null);
    setSourceFilter('all');
    setSelectedCollection('all');
    setFavoritesOnly(false);
    setPage(1);
  };

  const toggleTheme = (slug: string) => {
    setSelectedThemes((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug],
    );
    setPage(1);
  };

  const togglePeek = (id: string) => {
    setPeekOriginalIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const surpriseMe = () => {
    const pool = filtered.length > 0 ? filtered : catalog;
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onOpenMotif(pick, globalPaletteId, globalClothId, filtered);
  };

  const handleQuickCopyJson = async (motif: MotifMeta, pal: string[]) => {
    const mat = getDecodedMatrix(motif.id);
    if (!mat) return;
    const payload = {
      id: motif.id,
      index: motif.index,
      titleEn: motif.titleEn,
      titleAr: motif.titleAr,
      rows: mat.rows,
      cols: mat.cols,
      palette: pal.map((hex, i) => ({ index: i + 1, hex, dmc: findClosestDmc(hex).code })),
      grid: cellsTo2DArray(mat.cells, mat.rows, mat.cols),
      attribution:
        motif.sourceCollection === 'heritage-books'
          ? motif.sourceCitation || motif.attributionNote || 'Scholarly Heritage Chart'
          : 'Illustration from Tirazain (www.tirazain.com)',
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload));
      setCopiedId(motif.id);
      setTimeout(() => setCopiedId((prev) => (prev === motif.id ? null : prev)), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportFavoritesJson = () => {
    const favMotifs = catalog
      .filter((m) => favorites.has(m.id))
      .sort((a, b) => a.index - b.index);
    if (favMotifs.length === 0) return;

    const bundle = {
      app: 'Tiraz | طراز',
      exportedAt: new Date().toISOString(),
      paletteId: globalPaletteId,
      count: favMotifs.length,
      motifs: favMotifs.map((m) => {
        const src = getMotifSource(m);
        const mat = getDecodedMatrix(m.id);
        const palHexes = mat
          ? resolvePaletteOverride(mat.palette, globalPaletteId)
          : m.palette.map((p) => p.hex);
        const counts = mat ? countPerColor(mat.cells, palHexes.length) : [];
        const dmcPalette = palHexes.map((hex, i) => {
          const dmc = findClosestDmc(hex);
          const count = mat ? (counts[i] ?? 0) : (m.palette[i]?.count ?? 0);
          return {
            index: i + 1,
            hex,
            dmc: dmc.code,
            dmcName: dmc.name,
            count,
          };
        });
        const attribution =
          src === 'heritage-books'
            ? m.sourceCitation || m.attributionNote || 'Scholarly Heritage Chart'
            : m.attributionNote || 'Illustration from Tirazain (www.tirazain.com)';

        return {
          id: m.id,
          index: m.index,
          slug: m.slug,
          titleEn: m.titleEn,
          titleAr: m.titleAr,
          origins: m.origins.map((slug) => {
            const lbl = getRegionLabel(slug);
            return { slug, en: lbl.en, ar: lbl.ar };
          }),
          themes: m.themes,
          garmentPlacement: m.garmentPlacement,
          rows: m.rows,
          cols: m.cols,
          stitchCount: m.stitchCount,
          estimatedHours: estimateHours(m.stitchCount),
          sourceCollection: src,
          attribution,
          sourceCitation: m.sourceCitation || undefined,
          sourceUrl: m.sourceUrl,
          driveUrl: src === 'tirazain' ? m.driveUrl || undefined : undefined,
          culturalNoteEn: m.culturalNoteEn || undefined,
          culturalNoteAr: m.culturalNoteAr || undefined,
          palette: dmcPalette,
        };
      }),
    };

    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tiraz-favorites-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setExportedFavs(true);
    setTimeout(() => setExportedFavs(false), 1800);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-8 lg:px-8 animate-fade-up">
      {/* Header & Search */}
      <div className="mb-5 flex flex-col gap-3.5 sm:mb-6 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A8202A]">
            {isAr ? 'الأرشيف الرقمي التفاعلي' : 'Interactive Matrix Archive'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#1B1815] sm:text-5xl">
            {isAr ? 'مكتبة طرازين للغرز' : 'The Tatreez Archive'}
            <span className="ms-2 inline-block font-mono text-sm font-medium text-[#6C6257] sm:ms-3 sm:text-lg">
              ({filtered.length.toLocaleString()} / {catalog.length.toLocaleString()})
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C6257]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={isAr ? 'ابحث باسم أو مدينة أو موضوع...' : 'Search motif, town, theme, #id...'}
              className="w-full rounded-full border border-[#E6DDD0] bg-[#FFFDF9] py-2.5 ps-10 pe-8 text-base text-[#1B1815] placeholder-[#8E8376] focus:border-[#A8202A] focus:outline-none focus:ring-2 focus:ring-[#A8202A]/15 sm:py-2 sm:text-sm"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery('');
                  setPage(1);
                }}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-[#8E8376] hover:text-[#1B1815]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as typeof sortBy);
              setPage(1);
            }}
            className="min-h-[40px] flex-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#4A423A] focus:border-[#A8202A] focus:outline-none sm:flex-none sm:px-3.5"
          >
            <option value="index">{isAr ? 'ترتيب الأرشيف' : 'Archive Order'}</option>
            <option value="stitches_asc">{isAr ? 'الأبسط أولاً' : 'Quickest First'}</option>
            <option value="stitches_desc">{isAr ? 'الأكثر تفصيلاً' : 'Most Detailed'}</option>
            <option value="title">{isAr ? 'أبجدياً' : 'Alphabetical'}</option>
          </select>

          <button
            onClick={surpriseMe}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3.5 py-2 text-xs font-semibold text-[#1B1815] transition hover:border-[#C49238] hover:bg-[#F8F0DF]"
          >
            <Shuffle className="h-3.5 w-3.5 text-[#C49238]" />
            <span>{isAr ? 'مفاجأة' : 'Surprise Me'}</span>
          </button>

          <button
            onClick={() => setSidebarOpen((s) => !s)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3.5 py-2 text-xs font-semibold text-[#1B1815] lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{isAr ? 'تصفية' : 'Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[#A8202A] px-1.5 text-[10px] text-white">{activeFilterCount}</span>
            )}
          </button>
        </div>
      </div>

      {/* Live Global Gallery Recolor & Style Ribbon */}
      <div className="atelier-card mb-5 flex flex-col gap-3 rounded-2xl p-3 sm:mb-6 sm:p-3.5 xl:flex-row xl:items-center xl:justify-between">
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 xl:flex-wrap xl:overflow-visible xl:pb-0">
          <span className="me-1 inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#A8202A]">
            <Palette className="h-3.5 w-3.5" />
            {isAr ? 'تلوين الأرشيف:' : 'Recolor All:'}
          </span>
          {REGIONAL_PALETTES.map((rp) => {
            const active = globalPaletteId === rp.id;
            return (
              <button
                key={rp.id}
                onClick={() => setGlobalPaletteId(rp.id)}
                title={isAr ? rp.nameAr : rp.nameEn}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-[#A8202A] bg-[#A8202A] text-[#FFFDF9]'
                    : 'border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A] hover:border-[#CFC2B0]'
                }`}
              >
                {rp.colors.length > 0 && (
                  <span className="flex -space-x-1">
                    {rp.colors.slice(0, 3).map((hex, i) => (
                      <span
                        key={i}
                        className="h-2.5 w-2.5 rounded-full border border-white/80"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                )}
                <span>{isAr ? rp.shortAr : rp.shortEn}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Cloth dots */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'القماش:' : 'Cloth:'}
            </span>
            {CLOTH_PRESETS.slice(0, 5).map((cl) => (
              <button
                key={cl.id}
                onClick={() => setGlobalClothOverride(cl.id)}
                title={isAr ? cl.nameAr : cl.nameEn}
                className={`h-6 w-6 rounded-full border-2 transition sm:h-5 sm:w-5 ${
                  globalClothId === cl.id
                    ? 'scale-110 border-[#A8202A] ring-2 ring-[#A8202A]/25'
                    : 'border-[#CFC2B0]'
                }`}
                style={{ backgroundColor: cl.bg }}
              />
            ))}
          </div>

          {/* Style segmented toggle */}
          <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5 text-xs font-semibold">
            {(
              [
                { id: 'cross', label: isAr ? 'غرز ×' : 'Stitch ×' },
                { id: 'block', label: isAr ? 'مصفوفة' : 'Matrix' },
                { id: 'original', label: isAr ? 'الأصلية' : 'Original' },
              ] as Array<{ id: RenderStyle; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setRenderStyle(opt.id)}
                className={`rounded-full px-2.5 py-1 transition ${
                  renderStyle === opt.id
                    ? 'bg-[#FFFDF9] text-[#A8202A] shadow-xs'
                    : 'text-[#6C6257] hover:text-[#1B1815]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Tile Borders toggle */}
          <button
            onClick={() => setTileBorders((t) => !t)}
            title={isAr ? 'تكرار الحواشي الأفقية لسهولة المعاينة' : 'Repeat thin horizontal borders vertically for easier viewing'}
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition ${
              tileBorders
                ? 'border-[#C49238] bg-[#F8F0DF] text-[#7A5714]'
                : 'border-[#E6DDD0] bg-[#F7F3EC] text-[#5C5349]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isAr ? 'تكرار الحواشي' : 'Tile Borders'}</span>
          </button>

          {/* Density toggle */}
          <button
            onClick={() => setDensity((d) => (d === 'gallery' ? 'compact' : 'gallery'))}
            title={density === 'gallery' ? 'Switch to Compact Grid' : 'Switch to Gallery Grid'}
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition ${
              density === 'compact'
                ? 'border-[#1B1815] bg-[#1B1815] text-white'
                : 'border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A] hover:border-[#CFC2B0]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{density === 'compact' ? (isAr ? 'مكثّف' : 'Compact') : (isAr ? 'معرض' : 'Gallery')}</span>
          </button>
        </div>
      </div>

      {/* Curated Heritage Collections Quick-Bar */}
      <div className="no-scrollbar mb-5 flex items-center gap-2 overflow-x-auto pb-1 sm:mb-6">
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
          <Sparkles className="h-3.5 w-3.5 text-[#C49238]" />
          {isAr ? 'مجموعات مختارة:' : 'Collections:'}
        </span>
        {COLLECTION_OPTIONS.map((col) => {
          const active = selectedCollection === col.id;
          const cnt = facetCounts.collections[col.id] ?? 0;
          const isBurgundy = col.accent === 'burgundy';
          const isGold = col.accent === 'gold';
          return (
            <button
              key={col.id}
              onClick={() => {
                setSelectedCollection(active && col.id !== 'all' ? 'all' : col.id);
                setPage(1);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? isGold
                    ? 'border-[#C49238] bg-[#C49238] text-[#1B1815] shadow-xs'
                    : isBurgundy
                      ? 'border-[#7A1822] bg-[#7A1822] text-[#FFFDF9] shadow-xs'
                      : 'border-[#1B1815] bg-[#1B1815] text-[#FFFDF9] shadow-xs'
                  : isGold
                    ? 'border-[#C49238]/45 bg-[#FBF6EA] text-[#7A5714] hover:border-[#C49238]'
                    : isBurgundy
                      ? 'border-[#A8202A]/30 bg-[#F8ECED] text-[#7A1822] hover:border-[#7A1822]'
                      : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#CFC2B0]'
              }`}
            >
              {isGold && <BookMarked className="h-3 w-3" />}
              <span>{isAr ? col.ar : col.en}</span>
              <span className={`font-mono text-[10px] ${active ? 'opacity-85' : 'opacity-65'}`}>
                {cnt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main layout: Sidebar + Grid */}
      <div className="flex gap-6">
        <aside
          className={`${
            sidebarOpen ? 'fixed inset-y-0 start-0 z-50 w-[min(86vw,320px)] overflow-y-auto bg-[#F7F3EC] p-4 pb-24 shadow-2xl' : 'hidden'
          } lg:static lg:block lg:w-64 lg:shrink-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          <div className="atelier-card space-y-5 rounded-2xl p-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1B1815]">
                <Filter className="h-3.5 w-3.5 text-[#A8202A]" />
                {isAr ? 'تصفية الأرشيف' : 'Refine Archive'}
              </span>
              <div className="flex items-center gap-2">
                {activeFilterCount > 0 && (
                  <button onClick={clearAll} className="text-[11px] font-semibold text-[#A8202A] hover:underline">
                    {isAr ? 'مسح الكل' : 'Clear'}
                  </button>
                )}
                <button onClick={() => setSidebarOpen(false)} className="text-[#6C6257] lg:hidden">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => {
                  setFavoritesOnly((f) => !f);
                  setPage(1);
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  favoritesOnly
                    ? 'border-[#A8202A] bg-[#F5E5E6] text-[#85161F]'
                    : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#CFC2B0]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Heart className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-[#A8202A] text-[#A8202A]' : ''}`} />
                  {isAr ? 'المفضلة فقط' : 'Favorites Only'}
                </span>
                <span className="font-mono">{favorites.size}</span>
              </button>
              {favorites.size > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleExportFavoritesJson}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#1B1815]/15 bg-[#F7F3EC] px-3 py-1.5 text-[11px] font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:bg-[#F5E5E6] hover:text-[#85161F]"
                  >
                    {exportedFavs ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {exportedFavs
                        ? isAr
                          ? 'تم تنزيل المفضلة!'
                          : 'Exported JSON!'
                        : isAr
                          ? 'تصدير المفضلة (JSON)'
                          : 'Export Favorites (JSON)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlossDrawerOpen(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#C49238]/55 bg-[#FBF6EA] px-3 py-1.5 text-[11px] font-semibold text-[#7A5714] transition hover:border-[#C49238] hover:bg-[#C49238] hover:text-[#1B1815]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>{isAr ? 'قائمة الخيوط' : 'Thread Shopping List'}</span>
                  </button>
                </>
              )}
            </div>

            {/* Source Collection Filter */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'مصدر الوحدة' : 'Source Collection'}
              </h3>
              <div className="space-y-1.5">
                {(
                  [
                    { id: 'all', en: 'All Sources', ar: 'جميع المصادر' },
                    { id: 'tirazain', en: 'Tirazain Archive', ar: 'أرشيف طرازين' },
                    { id: 'heritage-books', en: 'Heritage Books', ar: 'الكتب التراثية الموثقة' },
                  ] as Array<{ id: SourceFilter; en: string; ar: string }>
                ).map((src) => {
                  const cnt = facetCounts.sources[src.id] ?? 0;
                  const active = sourceFilter === src.id;
                  return (
                    <button
                      key={src.id}
                      disabled={src.id !== 'all' && cnt === 0 && !active}
                      onClick={() => {
                        setSourceFilter(src.id);
                        setPage(1);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? src.id === 'heritage-books'
                            ? 'border-[#C49238] bg-[#FBF6EA] text-[#7A5714]'
                            : 'border-[#A8202A] bg-[#F5E5E6] text-[#85161F]'
                          : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#CFC2B0]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {src.id === 'heritage-books' && <BookMarked className="h-3 w-3 text-[#C49238]" />}
                        {isAr ? src.ar : src.en}
                      </span>
                      <span className="font-mono text-[11px] opacity-75">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Motif Shape / Form Filter */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'شكل الوحدة' : 'Motif Shape'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {FORM_OPTIONS.map((fm) => {
                  const cnt = facetCounts.forms[fm.id] ?? 0;
                  const active = selectedForm === fm.id;
                  return (
                    <button
                      key={fm.id}
                      disabled={cnt === 0 && !active}
                      onClick={() => {
                        setSelectedForm(active ? 'all' : fm.id);
                        setPage(1);
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-[#1B1815] bg-[#1B1815] text-white'
                          : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#1B1815]/50'
                      }`}
                    >
                      {isAr ? fm.ar : fm.en} <span className="opacity-70">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Themes */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'الموضوع' : 'Theme'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(taxonomy?.themes ?? {}).map((slug) => {
                  const lbl = THEME_LABELS[slug] ?? { en: slug, ar: slug };
                  const count = facetCounts.themes[slug] ?? 0;
                  const active = selectedThemes.includes(slug);
                  return (
                    <button
                      key={slug}
                      disabled={count === 0 && !active}
                      onClick={() => toggleTheme(slug)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-[#A8202A] bg-[#A8202A] text-white'
                          : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/40'
                      }`}
                    >
                      {isAr ? lbl.ar : lbl.en} <span className="opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Garment Placement */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'موضع التطريز' : 'Garment Placement'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {PLACEMENT_OPTIONS.map((p) => {
                  const cnt = facetCounts.placements[p.key] ?? 0;
                  const active = selectedPlacement === p.key;
                  return (
                    <button
                      key={p.key}
                      disabled={cnt === 0 && !active}
                      onClick={() => {
                        setSelectedPlacement(active ? null : p.key);
                        setPage(1);
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-[#C49238] bg-[#F8F0DF] text-[#7A5714]'
                          : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#C49238]/60'
                      }`}
                    >
                      {isAr ? p.ar : p.en} <span className="opacity-65">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'مدة التطريز اليدوي' : 'Est. Stitching Time'}
              </h3>
              <div className="space-y-1.5">
                {(['quick', 'medium', 'long'] as const).map((dur) => {
                  const lbl = DURATION_LABELS[dur];
                  const count = facetCounts.durations[dur] ?? 0;
                  const active = selectedDuration === dur;
                  return (
                    <button
                      key={dur}
                      disabled={count === 0 && !active}
                      onClick={() => {
                        setSelectedDuration(active ? null : dur);
                        setPage(1);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-[#4A5D3F] bg-[#E9EEE6] text-[#2F3D27]'
                          : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#CFC2B0]'
                      }`}
                    >
                      <span>{isAr ? lbl.ar : lbl.en}</span>
                      <span className="font-mono text-[11px] opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Count (1..7, 8+) */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'عدد الألوان' : 'Thread Colors'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                  const active = selectedColorCount === n;
                  const cnt = facetCounts.colors[n] ?? 0;
                  return (
                    <button
                      key={n}
                      disabled={cnt === 0 && !active}
                      onClick={() => {
                        setSelectedColorCount(active ? null : n);
                        setPage(1);
                      }}
                      title={`${cnt} motifs`}
                      className={`h-7 min-w-8 rounded-lg border px-1.5 font-mono text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-[#A8202A] bg-[#A8202A] text-white'
                          : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/40'
                      }`}
                    >
                      {n === 8 ? '8+' : n}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Documented Origin */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'المنطقة الموثّقة' : 'Documented Origin'}
              </h3>
              <input
                type="text"
                value={originSearch}
                onChange={(e) => setOriginSearch(e.target.value)}
                placeholder={isAr ? 'ابحث عن مدينة...' : 'Filter towns...'}
                className="w-full rounded-lg border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 py-1.5 text-xs focus:border-[#A8202A] focus:outline-none"
              />
              <div className="max-h-52 space-y-1 overflow-y-auto pe-1">
                {originList.map(([slug, count]) => {
                  const lbl = getRegionLabel(slug);
                  const active = selectedOrigin === slug;
                  return (
                    <button
                      key={slug}
                      disabled={count === 0 && !active}
                      onClick={() => {
                        setSelectedOrigin(active ? null : slug);
                        setPage(1);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-start text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active ? 'bg-[#A8202A] font-semibold text-white' : 'text-[#4A423A] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      <span className="truncate">{isAr && lbl.ar ? lbl.ar : lbl.en}</span>
                      <span className="font-mono text-[10px] opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile sticky apply button */}
            <div className="sticky bottom-0 -mx-4 -mb-4 border-t border-[#E6DDD0] bg-[#FFFDF9]/95 p-3 backdrop-blur-md lg:hidden">
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="w-full rounded-full bg-[#A8202A] py-2.5 text-xs font-bold text-[#FFFDF9] shadow-sm"
              >
                {isAr
                  ? `عرض ${filtered.length.toLocaleString()} وحدة`
                  : `Show ${filtered.length.toLocaleString()} Motifs`}
              </button>
            </div>
          </div>
        </aside>

        {sidebarOpen && (
          <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-[45] bg-black/35 lg:hidden" />
        )}

        {/* Results Grid */}
        <div className="min-w-0 flex-1">
          {activeFilterCount > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-1.5">
              {sourceFilter !== 'all' && (
                <button
                  onClick={() => {
                    setSourceFilter('all');
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#C49238]/20 px-2.5 py-1 text-xs font-semibold text-[#7A5714]"
                >
                  {sourceFilter === 'heritage-books'
                    ? isAr ? 'الكتب التراثية' : 'Heritage Books'
                    : isAr ? 'أرشيف طرازين' : 'Tirazain Archive'}{' '}
                  <X className="h-3 w-3" />
                </button>
              )}
              {selectedCollection !== 'all' && (
                <button
                  onClick={() => {
                    setSelectedCollection('all');
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#7A1822]/12 px-2.5 py-1 text-xs font-semibold text-[#7A1822]"
                >
                  {isAr
                    ? COLLECTION_OPTIONS.find((c) => c.id === selectedCollection)?.ar ?? selectedCollection
                    : COLLECTION_OPTIONS.find((c) => c.id === selectedCollection)?.en ?? selectedCollection}{' '}
                  <X className="h-3 w-3" />
                </button>
              )}
              {selectedForm !== 'all' && (
                <button
                  onClick={() => {
                    setSelectedForm('all');
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#1B1815]/12 px-2.5 py-1 text-xs font-semibold text-[#1B1815]"
                >
                  {isAr
                    ? FORM_OPTIONS.find((f) => f.id === selectedForm)?.ar
                    : FORM_OPTIONS.find((f) => f.id === selectedForm)?.en}{' '}
                  <X className="h-3 w-3" />
                </button>
              )}
              {selectedOrigin && (
                <>
                  <button
                    onClick={() => {
                      setSelectedOrigin(null);
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#A8202A]/12 px-2.5 py-1 text-xs font-semibold text-[#85161F]"
                  >
                    {isAr ? getRegionLabel(selectedOrigin).ar || getRegionLabel(selectedOrigin).en : getRegionLabel(selectedOrigin).en}{' '}
                    <X className="h-3 w-3" />
                  </button>
                  {onOpenOriginOnMap && selectedOrigin !== 'all-areas' && (
                    <button
                      type="button"
                      onClick={() => onOpenOriginOnMap(selectedOrigin)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#4A5D3F]/35 bg-[#E9EEE6] px-2.5 py-1 text-xs font-semibold text-[#2F3D27] transition hover:border-[#4A5D3F] hover:bg-[#4A5D3F] hover:text-white"
                    >
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{isAr ? 'عرض على أطلس التراث' : 'View on Heritage Atlas'}</span>
                    </button>
                  )}
                </>
              )}
              {selectedPlacement && (
                <button
                  onClick={() => {
                    setSelectedPlacement(null);
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#C49238]/20 px-2.5 py-1 text-xs font-semibold text-[#7A5714]"
                >
                  {isAr
                    ? PLACEMENT_OPTIONS.find((p) => p.key === selectedPlacement)?.ar ?? selectedPlacement
                    : selectedPlacement}{' '}
                  <X className="h-3 w-3" />
                </button>
              )}
              {selectedThemes.map((t) => (
                <button
                  key={t}
                  onClick={() => toggleTheme(t)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#4A5D3F]/12 px-2.5 py-1 text-xs font-semibold text-[#2F3D27]"
                >
                  {isAr ? THEME_LABELS[t]?.ar ?? t : THEME_LABELS[t]?.en ?? t} <X className="h-3 w-3" />
                </button>
              ))}
              {selectedColorCount !== null && (
                <button
                  onClick={() => {
                    setSelectedColorCount(null);
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#C49238]/20 px-2.5 py-1 text-xs font-semibold text-[#7A5714]"
                >
                  {selectedColorCount === 8 ? '8+' : selectedColorCount} {isAr ? 'ألوان' : 'colors'} <X className="h-3 w-3" />
                </button>
              )}
              {selectedDuration && (
                <button
                  onClick={() => {
                    setSelectedDuration(null);
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#EFE8DC] px-2.5 py-1 text-xs font-semibold text-[#4A423A]"
                >
                  {isAr ? DURATION_LABELS[selectedDuration]?.ar : DURATION_LABELS[selectedDuration]?.badge}{' '}
                  <X className="h-3 w-3" />
                </button>
              )}
              {favoritesOnly && (
                <>
                  <button
                    onClick={() => {
                      setFavoritesOnly(false);
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F5E5E6] px-2.5 py-1 text-xs font-semibold text-[#85161F]"
                  >
                    {isAr ? 'المفضلة' : 'Favorites'} <X className="h-3 w-3" />
                  </button>
                  {favorites.size > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportFavoritesJson}
                        className="inline-flex items-center gap-1 rounded-full border border-[#1B1815]/15 bg-[#F7F3EC] px-2.5 py-1 text-xs font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:bg-[#F5E5E6] hover:text-[#85161F]"
                      >
                        {exportedFavs ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        <span>
                          {exportedFavs
                            ? isAr
                              ? 'تم التصدير!'
                              : 'Exported!'
                            : isAr
                              ? 'تصدير المفضلة (JSON)'
                              : 'Export Favorites (JSON)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlossDrawerOpen(true)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#C49238]/55 bg-[#FBF6EA] px-2.5 py-1 text-xs font-semibold text-[#7A5714] transition hover:border-[#C49238] hover:bg-[#C49238] hover:text-[#1B1815]"
                      >
                        <ShoppingBag className="h-3 w-3" />
                        <span>{isAr ? 'قائمة الخيوط' : 'Thread Shopping List'}</span>
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {pageItems.length === 0 ? (
            <div className="atelier-card flex flex-col items-center justify-center rounded-2xl px-6 py-20 text-center">
              <p className="font-serif text-2xl font-bold text-[#1B1815]">
                {isAr ? 'لا توجد وحدات مطابقة' : 'No matching motifs found'}
              </p>
              <p className="mt-1 text-sm text-[#6C6257]">
                {isAr ? 'جرّب تخفيف الفلاتر أو مسح البحث.' : 'Try relaxing your filters or clearing your search.'}
              </p>
              <button onClick={clearAll} className="mt-4 rounded-full bg-[#A8202A] px-5 py-2 text-xs font-semibold text-white">
                {isAr ? 'مسح جميع الفلاتر' : 'Reset Filters'}
              </button>
            </div>
          ) : (
            <div
              className={
                density === 'compact'
                  ? 'grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6'
                  : 'grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4'
              }
            >
              {pageItems.map((motif) => {
                const rawMat = getDecodedMatrix(motif.id);
                const isBorder = motif.cols / Math.max(1, motif.rows) >= 3.2;
                const displayMat = tiledDisplayMatrices.get(motif.id) ?? rawMat;
                const pal = rawMat
                  ? resolvePaletteOverride(rawMat.palette, globalPaletteId)
                  : motif.palette.map((p) => p.hex);
                const isFav = favorites.has(motif.id);
                const isCompared = compareIds.includes(motif.id);
                const isCopied = copiedId === motif.id;
                const showingOriginal = renderStyle === 'original' || peekOriginalIds.has(motif.id);
                const primaryOrigin = motif.origins[0] ? getRegionLabel(motif.origins[0]) : null;
                const hrs = estimateHours(motif.stitchCount);

                return (
                  <article
                    key={motif.id}
                    className={`atelier-card atelier-card-hover group flex flex-col overflow-hidden rounded-2xl transition ${
                      isCompared
                        ? 'border-[#C49238] ring-2 ring-[#C49238] ring-offset-2 ring-offset-[#F7F3EC]'
                        : ''
                    }`}
                  >
                    <div
                      onClick={() => onOpenMotif(motif, globalPaletteId, globalClothId, filtered)}
                      className={`relative cursor-pointer overflow-hidden border-b border-[#E6DDD0] ${
                        density === 'compact' ? 'h-28 sm:h-40' : 'h-36 sm:h-56'
                      }`}
                    >
                      {showingOriginal && motif.previewPath ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={motif.previewPath}
                          alt={motif.titleEn}
                          loading="lazy"
                          className="tz-archival-mat h-full w-full bg-[#FAF6F0] object-contain p-3"
                        />
                      ) : (
                        <MotifCanvas
                          matrix={displayMat}
                          palette={pal}
                          cloth={activeCloth}
                          style={renderStyle === 'original' ? 'cross' : renderStyle}
                          padding={isBorder ? 8 : density === 'compact' ? 8 : 12}
                        />
                      )}

                      <div className="absolute start-2 top-2 flex flex-wrap items-center gap-1 pe-[4.5rem]">
                        <span className="rounded-md bg-[#FFFDF9]/92 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1B1815] shadow-xs backdrop-blur-xs">
                          #{motif.index}
                        </span>
                        {motif.sourceCollection === 'heritage-books' && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-[#C49238]/55 bg-[#FBF6EA]/95 px-2 py-0.5 text-[9px] font-bold text-[#7A5714] shadow-xs backdrop-blur-xs">
                            <BookMarked className="h-2.5 w-2.5" />
                            <span>{isAr ? 'مراجع' : 'Heritage Books'}</span>
                          </span>
                        )}
                      </div>

                      <div className="absolute end-2 top-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCompare(motif.id);
                          }}
                          title={
                            isCompared
                              ? isAr
                                ? 'إزالة من المقارنة'
                                : 'Remove from Compare'
                              : isAr
                                ? 'مقارنة مع وحدة أخرى'
                                : 'Compare Motif'
                          }
                          aria-label={isAr ? 'تبديل المقارنة' : 'Toggle compare'}
                          aria-pressed={isCompared}
                          className={`flex h-7 w-7 items-center justify-center rounded-full shadow-xs backdrop-blur-xs transition hover:scale-110 ${
                            isCompared
                              ? 'bg-[#C49238] text-[#1B1815]'
                              : 'bg-[#FFFDF9]/92 text-[#6C6257] hover:text-[#7A5714]'
                          }`}
                        >
                          <Columns2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(motif.id);
                          }}
                          aria-label="Toggle favorite"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFFDF9]/92 text-[#6C6257] shadow-xs backdrop-blur-xs transition hover:scale-110 hover:text-[#A8202A]"
                        >
                          <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-[#A8202A] text-[#A8202A]' : ''}`} />
                        </button>
                      </div>

                      {/* Actions — always visible as compact pills on touch/mobile, hover reveal on desktop */}
                      <div className="absolute inset-x-1.5 bottom-1.5 flex translate-y-0 items-center justify-end gap-1 opacity-100 transition-all duration-200 sm:inset-x-2 sm:bottom-2 md:translate-y-2 md:justify-between md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenMotif(motif, globalPaletteId, globalClothId, filtered);
                          }}
                          className="hidden flex-1 truncate rounded-full bg-[#1B1815]/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#FFFDF9] backdrop-blur-xs hover:bg-[#A8202A] md:block"
                        >
                          {isAr ? 'معاينة' : density === 'compact' ? 'Open' : 'Inspect & Recolor'}
                        </button>
                        {renderStyle !== 'original' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePeek(motif.id);
                            }}
                            title={isAr ? 'مقارنة بالصورة الأصلية' : 'Peek Original Photo'}
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-sm ${
                              peekOriginalIds.has(motif.id)
                                ? 'bg-[#A8202A] text-white'
                                : 'bg-[#FFFDF9]/95 text-[#1B1815] hover:bg-[#1B1815] hover:text-white'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleQuickCopyJson(motif, pal);
                          }}
                          title={isAr ? 'نسخ المصفوفة JSON' : 'Copy Matrix JSON'}
                          className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFFDF9]/95 text-[#1B1815] shadow-sm hover:bg-[#1B1815] hover:text-white sm:flex"
                        >
                          {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemixInStudio(motif, pal);
                          }}
                          title={isAr ? 'افتح في الاستوديو' : 'Remix in Studio'}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFFDF9]/95 text-[#A8202A] shadow-sm hover:bg-[#A8202A] hover:text-white"
                        >
                          <Scissors className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div
                      onClick={() => onOpenMotif(motif, globalPaletteId, globalClothId, filtered)}
                      className={`flex flex-1 cursor-pointer flex-col justify-between ${
                        density === 'compact' ? 'p-2 sm:p-2.5' : 'p-2.5 sm:p-3.5'
                      }`}
                    >
                      <div>
                        <h3
                          className={`line-clamp-1 font-serif font-bold leading-snug text-[#1B1815] group-hover:text-[#A8202A] ${
                            density === 'compact' ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
                          }`}
                        >
                          {isAr ? motif.titleAr || motif.titleEn : motif.titleEn}
                        </h3>
                        {density !== 'compact' && (
                          <p className="line-clamp-1 font-arabic text-xs text-[#85161F] sm:text-sm">
                            {isAr ? motif.titleEn : motif.titleAr || '\u00A0'}
                          </p>
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-[#EFE8DC] pt-1.5 sm:mt-2.5 sm:gap-2 sm:pt-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <div className="flex -space-x-1">
                            {pal.slice(0, density === 'compact' ? 3 : 5).map((hex, i) => (
                              <span
                                key={i}
                                className="h-2.5 w-2.5 rounded-full border border-[#FFFDF9]"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          {primaryOrigin && density !== 'compact' && (
                            <span className="truncate text-[11px] font-medium text-[#5C5349]">
                              {isAr && primaryOrigin.ar ? primaryOrigin.ar : primaryOrigin.en}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[10px] font-medium text-[#6C6257]">
                          {density === 'compact' ? `${motif.cols}×${motif.rows}` : `${motif.cols}×${motif.rows} · ~${hrs}h`}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Numbered Pagination */}
          {totalPages > 1 && (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              <button
                disabled={safePage <= 1}
                onClick={() => {
                  setPage(Math.max(1, safePage - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3 text-xs font-semibold text-[#1B1815] disabled:opacity-40 hover:border-[#A8202A]"
              >
                <ChevronLeft className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
                <span className="hidden sm:inline">{isAr ? 'السابق' : 'Prev'}</span>
              </button>

              {pageNumbers.map((pn, i) =>
                pn === 'ellipsis' ? (
                  <span key={`e-${i}`} className="px-1 text-xs text-[#8E8376]">
                    …
                  </span>
                ) : (
                  <button
                    key={pn}
                    onClick={() => {
                      setPage(pn);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`h-9 min-w-9 rounded-full border px-2.5 font-mono text-xs font-semibold transition ${
                      pn === safePage
                        ? 'border-[#A8202A] bg-[#A8202A] text-white'
                        : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]'
                    }`}
                  >
                    {pn}
                  </button>
                ),
              )}

              <button
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage(Math.min(totalPages, safePage + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3 text-xs font-semibold text-[#1B1815] disabled:opacity-40 hover:border-[#A8202A]"
              >
                <span className="hidden sm:inline">{isAr ? 'التالي' : 'Next'}</span>
                <ChevronRight className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
              </button>

              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="ms-2 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#4A423A]"
              >
                <option value={24}>24 / {isAr ? 'صفحة' : 'page'}</option>
                <option value={36}>36 / {isAr ? 'صفحة' : 'page'}</option>
                <option value={72}>72 / {isAr ? 'صفحة' : 'page'}</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Floating bottom compare pill bar — elevated above mobile bottom tab bar */}
      {compareIds.length > 0 && (
        <div className="pointer-events-none fixed inset-x-3 bottom-[calc(70px+env(safe-area-inset-bottom))] z-40 flex justify-center sm:inset-x-4 md:bottom-5">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2.5 rounded-full border border-[#C49238]/60 bg-[#1B1815]/95 px-4 py-2 text-[#FFFDF9] shadow-2xl backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Columns2 className="h-4 w-4 text-[#C49238]" />
              {compareIds.length === 1 ? (
                <span>
                  {isAr
                    ? `تم اختيار ١ (#${compareMotifA?.index ?? ''}) — اختر وحدة أخرى`
                    : `1 selected (#${compareMotifA?.index ?? ''}) — pick 1 more`}
                </span>
              ) : (
                <span>
                  {isAr
                    ? `#${compareMotifA?.index ?? ''} مقابل #${compareMotifB?.index ?? ''}`
                    : `#${compareMotifA?.index ?? ''} vs #${compareMotifB?.index ?? ''}`}
                </span>
              )}
            </span>

            {compareIds.length === 2 && (
              <button
                type="button"
                onClick={() => setCompareModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C49238] px-3.5 py-1 text-xs font-bold text-[#1B1815] transition hover:bg-[#D9A74B]"
              >
                <span>{isAr ? 'مقارنة الوحدتين' : 'Compare 2 Motifs'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setCompareIds([]);
                setCompareModalOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white/85 transition hover:border-white/50 hover:text-white"
            >
              <X className="h-3 w-3" />
              <span>{isAr ? 'مسح' : 'Clear'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Thread Shopping List Slide-Over Drawer */}
      <FlossShoppingDrawer
        open={flossDrawerOpen}
        onClose={() => setFlossDrawerOpen(false)}
        lang={lang}
        favoritedMotifs={favoritedMotifs}
        getDecodedMatrix={getDecodedMatrix}
        globalPaletteId={globalPaletteId}
      />

      {/* Side-by-Side Motif Compare Modal */}
      <MotifCompareModal
        motifA={compareModalOpen ? compareMotifA : null}
        motifB={compareModalOpen ? compareMotifB : null}
        lang={lang}
        getDecodedMatrix={getDecodedMatrix}
        initialPaletteId={globalPaletteId}
        initialClothId={globalClothId}
        onClose={() => setCompareModalOpen(false)}
        onOpenMotif={(motif, palId, cid) => {
          setCompareModalOpen(false);
          onOpenMotif(motif, palId ?? globalPaletteId, cid ?? globalClothId, filtered);
        }}
      />
    </div>
  );
};
