import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Grid,
  Heart,
  MapPin,
  Play,
  Printer,
  RefreshCw,
  RotateCcw,
  Ruler,
  Scissors,
  ScrollText,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { DecodedMatrix, HeritageSectionId, Lang, MotifMeta, RenderStyle } from '../types/tatreez';
import { CLOTH_PRESETS, getPaletteById, REGIONAL_PALETTES, resolvePaletteOverride } from '../data/palettes';
import { findMotifLore } from '../data/motifLore';
import {
  computePhysicalCm,
  CURATED_TATREEZ_DMC,
  estimateHours,
  estimateSkeinMeters,
  findClosestDmc,
} from '../data/dmcColors';
import { getRegionLabel, THEME_LABELS } from '../data/regions';
import { cellsTo2DArray, countPerColor, countStitches, tileMatrix } from '../utils/rle';
import { renderMotifToCanvas } from '../utils/stitchRenderer';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import {
  exportCanvasPNG,
  exportMatrixCSV,
  exportMatrixJSON,
  exportPatternOXS,
  exportPatternSVG,
  openPrintableChart,
} from '../utils/exporters';
import { MotifCanvas } from './MotifCanvas';

type ModalViewMode = RenderStyle | 'compare';

const ROW_STORAGE_KEY = 'tiraz_stitch_row_v1';

function readSavedStitchRow(motifId: string): number {
  try {
    const raw = window.localStorage.getItem(ROW_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Record<string, number>;
    const val = parsed[motifId];
    return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

function writeSavedStitchRow(motifId: string, row: number): void {
  try {
    const raw = window.localStorage.getItem(ROW_STORAGE_KEY);
    const parsed: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    parsed[motifId] = Math.max(0, Math.floor(row));
    window.localStorage.setItem(ROW_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
}

interface MotifDetailModalProps {
  motif: MotifMeta | null;
  matrix: DecodedMatrix | null;
  lang: Lang;
  initialPaletteId?: string;
  initialClothId?: string;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onPrevMotif?: () => void;
  onNextMotif?: () => void;
  listPosition?: string | null;
  onRemixInStudio: (motif: MotifMeta, palette: string[]) => void;
  onPlaceOnThobe: (motif: MotifMeta) => void;
  onOpenHeritageSection?: (section: HeritageSectionId) => void;
  catalog?: MotifMeta[];
  getDecodedMatrix?: (id: string) => DecodedMatrix | null;
  onSelectRelatedMotif?: (motif: MotifMeta) => void;
  onOpenOriginOnMap?: (originSlug: string) => void;
}

export const MotifDetailModal: React.FC<MotifDetailModalProps> = (props) => {
  if (!props.motif || !props.matrix) return null;
  return (
    <MotifDetailModalInner
      key={props.motif.id}
      {...props}
      motif={props.motif}
      matrix={props.matrix}
    />
  );
};

const MotifDetailModalInner: React.FC<
  Omit<MotifDetailModalProps, 'motif' | 'matrix'> & {
    motif: MotifMeta;
    matrix: DecodedMatrix;
  }
> = ({
  motif,
  matrix,
  lang,
  initialPaletteId = 'original',
  initialClothId = 'linen',
  isFavorite,
  onToggleFavorite,
  onClose,
  onPrevMotif,
  onNextMotif,
  listPosition,
  onRemixInStudio,
  onPlaceOnThobe,
  onOpenHeritageSection,
  catalog,
  getDecodedMatrix,
  onSelectRelatedMotif,
  onOpenOriginOnMap,
}) => {
  const isAr = lang === 'ar';
  const [style, setStyle] = useState<ModalViewMode>('cross');
  const [clothId, setClothId] = useState(initialClothId);
  const [paletteId, setPaletteId] = useState(initialPaletteId);
  const [customColors, setCustomColors] = useState<Record<number, string>>({});
  const [colorShift, setColorShift] = useState(0);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [isolatedColorIdx, setIsolatedColorIdx] = useState<number | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [showHoop, setShowHoop] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [rowOverrides, setRowOverrides] = useState<Record<string, number>>({});
  const [tileMode, setTileMode] = useState<'1x1' | '3x1' | '1x3' | '3x3'>('1x1');
  const [aidaCount, setAidaCount] = useState(14);
  const [animating, setAnimating] = useState(false);
  const [animOrder, setAnimOrder] = useState<'color' | 'row'>('color');
  const [animKey, setAnimKey] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [exportOpen, setExportOpen] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [printBlocked, setPrintBlocked] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const zoomCanvasRef = useRef<HTMLCanvasElement>(null);
  const panDragRef = useRef<{ mx: number; my: number; px: number; py: number; moved: boolean } | null>(null);
  const layoutRef = useRef<{ ox: number; oy: number; cellSize: number; rows: number; cols: number } | null>(null);

  const resetTransientControls = useCallback(() => {
    setCustomColors({});
    setColorShift(0);
    setEditingSlot(null);
    setIsolatedColorIdx(null);
    setTileMode('1x1');
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    setAnimating(false);
    setExportOpen(false);
    setPrintBlocked(false);
  }, []);

  const handleNavigatePrev = useMemo(
    () =>
      onPrevMotif
        ? () => {
            resetTransientControls();
            onPrevMotif();
          }
        : undefined,
    [onPrevMotif, resetTransientControls],
  );

  const handleNavigateNext = useMemo(
    () =>
      onNextMotif
        ? () => {
            resetTransientControls();
            onNextMotif();
          }
        : undefined,
    [onNextMotif, resetTransientControls],
  );

  const handleSelectRelated = onSelectRelatedMotif
    ? (rel: MotifMeta) => {
        resetTransientControls();
        onSelectRelatedMotif(rel);
      }
    : undefined;

  const activeCloth = CLOTH_PRESETS.find((c) => c.id === clothId) ?? CLOTH_PRESETS[0];

  const activePalette = useMemo(() => {
    const base = resolvePaletteOverride(matrix.palette, paletteId, customColors);
    if (base.length <= 1 || colorShift === 0) return base;
    const sh = ((colorShift % base.length) + base.length) % base.length;
    return base.map((_, i) => base[(i + sh) % base.length]);
  }, [matrix, paletteId, customColors, colorShift]);

  const displayedMatrix = useMemo(() => {
    if (tileMode === '3x1') return tileMatrix(matrix, 3, 1, 2, 0);
    if (tileMode === '1x3') return tileMatrix(matrix, 1, 3, 0, 2);
    if (tileMode === '3x3') return tileMatrix(matrix, 3, 3, 2, 2);
    return matrix;
  }, [matrix, tileMode]);

  const savedRowForMotif = rowOverrides[motif.id] ?? readSavedStitchRow(motif.id);
  const effectiveRow = Math.min(Math.max(0, savedRowForMotif), Math.max(0, displayedMatrix.rows - 1));

  const setTrackedRow = (nextRow: number) => {
    const clamped = Math.min(Math.max(0, nextRow), Math.max(0, displayedMatrix.rows - 1));
    setRowOverrides((prev) => ({ ...prev, [motif.id]: clamped }));
    // Persist modulo base motif rows so tiling never corrupts saved progress
    writeSavedStitchRow(motif.id, matrix.rows > 0 ? clamped % matrix.rows : 0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        if (isAr) {
          if (handleNavigateNext) handleNavigateNext();
        } else if (handleNavigatePrev) {
          handleNavigatePrev();
        }
      } else if (e.key === 'ArrowRight') {
        if (isAr) {
          if (handleNavigatePrev) handleNavigatePrev();
        } else if (handleNavigateNext) {
          handleNavigateNext();
        }
      } else if (showGuide && style !== 'original' && style !== 'compare') {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          const clamped = Math.max(0, effectiveRow - 1);
          setRowOverrides((prev) => ({ ...prev, [motif.id]: clamped }));
          writeSavedStitchRow(motif.id, matrix.rows > 0 ? clamped % matrix.rows : 0);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          const clamped = Math.min(Math.max(0, displayedMatrix.rows - 1), effectiveRow + 1);
          setRowOverrides((prev) => ({ ...prev, [motif.id]: clamped }));
          writeSavedStitchRow(motif.id, matrix.rows > 0 ? clamped % matrix.rows : 0);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    onClose,
    handleNavigatePrev,
    handleNavigateNext,
    showGuide,
    displayedMatrix.rows,
    matrix.rows,
    motif.id,
    effectiveRow,
    style,
    isAr,
  ]);

  const colorCounts = useMemo(() => {
    if (!matrix) return [];
    return countPerColor(matrix.cells, activePalette.length);
  }, [matrix, activePalette.length]);

  const relatedMotifs = useMemo(() => {
    if (!motif || !catalog || catalog.length <= 1) return [];
    const curOrigins = new Set(motif.origins);
    const curThemes = new Set(motif.themes);
    const curTags = new Set(motif.collectionTags ?? []);
    const curLogStitches = Math.log10(Math.max(10, motif.stitchCount));

    const scored: Array<{ item: MotifMeta; score: number }> = [];
    for (const cand of catalog) {
      if (cand.id === motif.id) continue;
      let score = 0;

      for (const o of cand.origins) {
        if (curOrigins.has(o)) {
          score += o === 'all-areas' ? 0.5 : 5;
        }
      }
      for (const t of cand.themes) {
        if (curThemes.has(t)) score += 3;
      }
      if (cand.collectionTags && curTags.size > 0) {
        for (const tag of cand.collectionTags) {
          if (curTags.has(tag)) score += 4;
        }
      }
      const candLogStitches = Math.log10(Math.max(10, cand.stitchCount));
      const stitchDiff = Math.abs(curLogStitches - candLogStitches);
      score += Math.max(0, 3 - stitchDiff * 3);

      if (score > 0.25) {
        scored.push({ item: cand, score });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.item.index - b.item.index);
    return scored.slice(0, 4).map((s) => s.item);
  }, [motif, catalog]);

  // Lock background page scroll while modal is open
  useBodyScrollLock(true);

  const motifId = motif.id;

  // Native non-passive wheel zoom on canvas stage
  useEffect(() => {
    if (style === 'original' || style === 'compare') return;
    const stage = stageRef.current;
    if (!stage) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      setZoomScale((z) => Math.max(0.6, Math.min(4.0, Number((z + delta).toFixed(2)))));
    };
    stage.addEventListener('wheel', handleWheel, { passive: false });
    return () => stage.removeEventListener('wheel', handleWheel);
  }, [motifId, style]);

  // True high-DPI interactive canvas zoom & pan (clientWidth/clientHeight avoids ResizeObserver feedback loops)
  useEffect(() => {
    if (!displayedMatrix || style === 'original' || style === 'compare') return;
    const stage = stageRef.current;
    const canvas = zoomCanvasRef.current;
    if (!stage || !canvas) return;

    let rafId = 0;
    let lastW = 0;
    let lastH = 0;
    const totalSt = animating
      ? Array.from(displayedMatrix.cells).reduce((acc, v) => acc + (v > 0 ? 1 : 0), 0)
      : 0;
    const startTs = performance.now();

    const draw = (visibleLimit?: number) => {
      const width = Math.max(100, stage.clientWidth);
      const height = Math.max(100, stage.clientHeight);
      lastW = width;
      lastH = height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(targetW / width, targetH / height);
      ctx.fillStyle = style === 'bw' ? '#FFFFFF' : activeCloth.bg;
      ctx.fillRect(0, 0, width, height);

      const padStart = showGuide ? 38 : 20;
      const padEnd = showGuide ? 22 : 20;
      const padTop = showGuide ? 30 : 20;
      const padBottom = showGuide ? 58 : 20;
      const availW = Math.max(40, width - padStart - padEnd);
      const availH = Math.max(40, height - padTop - padBottom);

      let fitCell = Math.min(
        availW / Math.max(1, displayedMatrix.cols),
        availH / Math.max(1, displayedMatrix.rows),
      );
      if (showHoop) {
        const hoopOuter = Math.min(width * 0.84, height * 0.8, 420);
        const hoopInner = hoopOuter * 0.85;
        const diagUnits = Math.hypot(displayedMatrix.cols, displayedMatrix.rows);
        const hoopFit = (hoopInner * (showGuide ? 0.8 : 0.9)) / Math.max(1, diagUnits);
        fitCell = Math.min(fitCell, hoopFit);
      }

      const cellSize = Math.max(1.5, fitCell * zoomScale);
      const gridW = displayedMatrix.cols * cellSize;
      const gridH = displayedMatrix.rows * cellSize;
      const ox = showHoop
        ? (width - gridW) * 0.5 + (showGuide ? 8 : 0) + pan.x
        : padStart + (availW - gridW) * 0.5 + pan.x;
      const oy = showHoop
        ? (height - gridH) * 0.5 + 10 + pan.y
        : padTop + (availH - gridH) * 0.5 + pan.y;

      layoutRef.current = {
        ox,
        oy,
        cellSize,
        rows: displayedMatrix.rows,
        cols: displayedMatrix.cols,
      };

      renderMotifToCanvas(ctx, {
        cells: displayedMatrix.cells,
        rows: displayedMatrix.rows,
        cols: displayedMatrix.cols,
        palette: activePalette,
        cloth: activeCloth,
        style,
        cellSize,
        offsetX: ox,
        offsetY: oy,
        showGrid: showGrid || style === 'symbol' || style === 'bw',
        showMajorGrid: showGrid || style === 'symbol' || style === 'bw',
        showRulers: showGuide,
        isolateColorIndex: isolatedColorIdx,
        highlightRow: showGuide ? effectiveRow : null,
        animationOrder: animOrder,
        maxVisibleStitches: visibleLimit,
      });
      ctx.restore();
    };

    if (animating && totalSt > 0) {
      const tick = (now: number) => {
        const p = Math.min(1, (now - startTs) / 2400);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        draw(Math.max(1, Math.round(totalSt * eased)));
        if (p < 1) rafId = requestAnimationFrame(tick);
        else setAnimating(false);
      };
      rafId = requestAnimationFrame(tick);
    } else {
      draw();
    }

    const obs = new ResizeObserver(() => {
      if (stage.clientWidth === lastW && stage.clientHeight === lastH) return;
      if (!animating) draw();
    });
    obs.observe(stage);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      obs.disconnect();
    };
  }, [
    displayedMatrix,
    activePalette,
    activeCloth,
    style,
    showGrid,
    showHoop,
    showGuide,
    effectiveRow,
    isolatedColorIdx,
    zoomScale,
    pan,
    animating,
    animKey,
    animOrder,
  ]);

  if (!motif || !matrix || !displayedMatrix) return null;

  const phys = computePhysicalCm(matrix.cols, matrix.rows, aidaCount);
  const hours = estimateHours(motif.stitchCount);
  const isHeritageBook = motif.sourceCollection === 'heritage-books';
  const lore = findMotifLore(motif);
  const culturalText = isAr
    ? motif.culturalNoteAr || lore?.meaningAr || motif.culturalNoteEn || lore?.meaningEn || ''
    : motif.culturalNoteEn || lore?.meaningEn || motif.culturalNoteAr || lore?.meaningAr || '';
  const provenanceCitation = motif.sourceCitation || motif.attributionNote || lore?.citation || '';
  const isChristmasMotif =
    Boolean(motif.collectionTags?.includes('christmas-bethlehem')) ||
    lore?.category === 'christmas' ||
    /christmas|nativity|beit lahem|bethlehem|malak|mahd|milad|shatweh|عيد الميلاد|بيت لحم|المهد|ثوب الملك/i.test(
      `${motif.titleEn} ${motif.titleAr} ${motif.slug}`,
    );
  const targetHeritageSection: HeritageSectionId = isChristmasMotif ? 'christmas' : 'symbolism';

  const handleCopyJson = async () => {
    const displayedCounts = countPerColor(displayedMatrix.cells, activePalette.length);
    const displayedTotal = countStitches(displayedMatrix.cells);
    const payload = {
      titleEn: motif.titleEn,
      titleAr: motif.titleAr,
      rows: displayedMatrix.rows,
      cols: displayedMatrix.cols,
      stitchCount: displayedTotal,
      palette: activePalette.map((hex, i) => {
        const dmc = findClosestDmc(hex);
        return { index: i + 1, hex, dmc: dmc.code, dmcName: dmc.name, count: displayedCounts[i] ?? 0 };
      }),
      grid: cellsTo2DArray(displayedMatrix.cells, displayedMatrix.rows, displayedMatrix.cols),
      sourceUrl: motif.sourceUrl,
      attribution: isHeritageBook
        ? provenanceCitation
        : 'Illustration from Tirazain (www.tirazain.com)',
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-[#1B1815]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? motif.titleAr || motif.titleEn : motif.titleEn}
      onClick={onClose}
    >
      {/* Floating Prev/Next archive glide arrows */}
      {handleNavigatePrev && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleNavigatePrev();
          }}
          title={isAr ? 'الوحدة السابقة' : 'Previous Motif (←)'}
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-[#1B1815]/75 text-white shadow-lg backdrop-blur-xs transition hover:bg-[#A8202A] xl:me-3 xl:flex"
        >
          <ChevronLeft className={`h-5 w-5 ${isAr ? 'rotate-180' : ''}`} />
        </button>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in relative flex h-[92dvh] max-h-[92dvh] w-full max-w-[1280px] flex-col overflow-hidden rounded-t-3xl rounded-b-none border border-[#E6DDD0] bg-[#FFFDF9] shadow-2xl sm:rounded-3xl lg:h-[min(90dvh,840px)] lg:max-h-[90dvh] lg:flex-row"
      >
        <button
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="absolute end-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9]/95 text-[#1B1815] shadow-sm transition hover:border-[#A8202A] hover:text-[#A8202A] sm:end-4 sm:top-4"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Scroll wrapper: scrolls whole sheet on mobile/tablet, splits into independent panes on lg+ */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:flex-row lg:overflow-hidden">
          {/* Left: Interactive Canvas Stage */}
          <div className="flex w-full min-w-0 shrink-0 flex-col border-b border-[#E6DDD0] bg-[#F7F3EC] lg:h-full lg:min-h-0 lg:flex-1 lg:border-b-0 lg:border-e">
          {/* Toolbar */}
          <div className="no-scrollbar flex flex-nowrap items-center justify-between gap-2 overflow-x-auto border-b border-[#E6DDD0] bg-[#FFFDF9]/85 px-3 py-2 pe-14 sm:flex-wrap sm:overflow-visible sm:px-4 sm:py-2.5 lg:pe-4">
            <div className="inline-flex shrink-0 flex-nowrap rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5 text-[11px] font-semibold sm:flex-wrap">
              {(
                [
                  { id: 'cross', label: isAr ? 'غرز ×' : 'Cross ×' },
                  { id: 'block', label: isAr ? 'مربعات' : 'Blocks' },
                  { id: 'symbol', label: isAr ? 'رموز' : 'Symbols' },
                  { id: 'bw', label: 'B&W' },
                  { id: 'compare', label: isAr ? 'مقارنة' : 'Compare', icon: Columns2 },
                  { id: 'original', label: isAr ? 'الأصلية' : 'Photo' },
                ] as Array<{ id: ModalViewMode; label: string; icon?: React.ComponentType<{ className?: string }> }>
              ).map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    onClick={() => setStyle(s.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                      style === s.id
                        ? 'bg-[#A8202A] text-white'
                        : 'text-[#5C5349] hover:text-[#1B1815]'
                    }`}
                  >
                    {Icon && <Icon className="h-3 w-3" />}
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="hidden items-center rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5 font-mono text-[11px] sm:inline-flex">
                {(['1x1', '3x1', '1x3', '3x3'] as const).map((tm) => (
                  <button
                    key={tm}
                    onClick={() => {
                      setTileMode(tm);
                      setPan({ x: 0, y: 0 });
                    }}
                    className={`rounded-full px-2 py-0.5 transition ${
                      tileMode === tm ? 'bg-[#1B1815] text-white' : 'text-[#5C5349]'
                    }`}
                  >
                    {tm}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setShowGrid((g) => !g)}
                title={isAr ? 'إظهار شبكة الغرز' : 'Toggle Stitch Grid'}
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                  showGrid
                    ? 'border-[#A8202A] bg-[#F5E5E6] text-[#A8202A]'
                    : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349]'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (style === 'original' || style === 'compare') {
                    setStyle('cross');
                    setShowHoop(true);
                  } else {
                    setShowHoop((h) => !h);
                  }
                }}
                title={isAr ? 'معاينة داخل طارة التطريز الخشبية' : 'Preview in Wooden Embroidery Hoop'}
                className={`inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition ${
                  showHoop
                    ? 'border-[#A8202A] bg-[#F5E5E6] text-[#A8202A]'
                    : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349] hover:border-[#C49238]'
                }`}
              >
                <Circle className="h-3 w-3" />
                <span>{isAr ? 'طارة' : 'Hoop'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (style === 'original' || style === 'compare') {
                    setStyle('cross');
                    setShowGuide(true);
                  } else {
                    setShowGuide((g) => !g);
                  }
                }}
                title={isAr ? 'دليل تتبّع الصفوف والمساطر' : 'Stitch-Along Row Tracker & Rulers'}
                className={`inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition ${
                  showGuide
                    ? 'border-[#C49238] bg-[#FBF3E0] text-[#7A5714]'
                    : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349] hover:border-[#C49238]'
                }`}
              >
                <Ruler className="h-3 w-3" />
                <span>{isAr ? 'دليل' : 'Guide'}</span>
              </button>

              <button
                onClick={() => setAnimOrder((o) => (o === 'color' ? 'row' : 'color'))}
                title={isAr ? 'تبديل ترتيب التطريز: باللون / بالصف' : 'Toggle stitch playback order: By Color vs Row-by-Row'}
                className="hidden h-7 items-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2 text-[10px] font-semibold text-[#5C5349] hover:border-[#A8202A] sm:inline-flex"
              >
                {animOrder === 'color' ? (isAr ? 'باللون' : 'By Color') : (isAr ? 'بالصف' : 'By Row')}
              </button>

              <button
                onClick={() => {
                  if (style === 'original' || style === 'compare') setStyle('cross');
                  setAnimating(true);
                  setAnimKey((k) => k + 1);
                }}
                title="Watch It Stitch"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 text-[11px] font-semibold text-[#A8202A] hover:border-[#A8202A] hover:bg-[#F5E5E6]"
              >
                <Play className="h-3 w-3 fill-current" />
                <span className="hidden sm:inline">{isAr ? 'تشغيل' : 'Stitch'}</span>
              </button>

              <div className="flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-1.5 py-0.5">
                <button onClick={() => setZoomScale((z) => Math.max(0.6, Number((z - 0.3).toFixed(1))))}>
                  <ZoomOut className="h-3.5 w-3.5 text-[#5C5349]" />
                </button>
                <span className="w-9 text-center font-mono text-[10px] font-semibold text-[#1B1815]">
                  {Math.round(zoomScale * 100)}%
                </span>
                <button onClick={() => setZoomScale((z) => Math.min(4.0, Number((z + 0.3).toFixed(1))))}>
                  <ZoomIn className="h-3.5 w-3.5 text-[#5C5349]" />
                </button>
                {(zoomScale !== 1 || pan.x !== 0 || pan.y !== 0) && (
                  <button
                    onClick={() => {
                      setZoomScale(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="ms-0.5 text-[10px] font-bold text-[#A8202A]"
                  >
                    {isAr ? 'ملاءمة' : 'Fit'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Canvas viewport */}
          <div className="relative flex h-[260px] min-h-0 min-w-0 shrink-0 items-center justify-center overflow-hidden p-3 sm:h-[380px] sm:p-4 lg:h-auto lg:flex-1">
            {style === 'compare' ? (
              <div className="grid h-full w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E6DDD0]">
                  <div className="border-b border-[#E6DDD0] bg-[#FFFDF9] px-3 py-1.5 text-[11px] font-bold text-[#A8202A]">
                    {isAr ? 'المصفوفة الحية القابلة للتلوين' : 'Live Recolorable Matrix'}
                  </div>
                  <div className="min-h-0 min-w-0 flex-1">
                    <MotifCanvas
                      matrix={displayedMatrix}
                      palette={activePalette}
                      cloth={activeCloth}
                      style="cross"
                      showGrid={showGrid}
                      showMajorGrid={showGrid}
                      padding={14}
                    />
                  </div>
                </div>
                <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E6DDD0]">
                  <div className="border-b border-[#E6DDD0] bg-[#FFFDF9] px-3 py-1.5 text-[11px] font-bold text-[#5C5349]">
                    {isHeritageBook
                      ? isAr
                        ? 'المخطط المرجعي الموثّق'
                        : 'Scholarly Reference Chart'
                      : isAr
                        ? 'صورة الأرشيف الأصلية (طرازين)'
                        : 'Original Tirazain Archive'}
                  </div>
                  <div className="tz-archival-mat flex min-h-0 min-w-0 flex-1 items-center justify-center bg-[#FAF6F0] p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={motif.previewPath}
                      alt={motif.titleEn}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </div>
              </div>
            ) : style === 'original' && motif.previewPath ? (
              <div className="tz-archival-mat flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-[#E6DDD0] bg-[#FAF6F0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={motif.previewPath}
                  alt={motif.titleEn}
                  className="max-h-full max-w-full object-contain p-4"
                />
              </div>
            ) : (
              <div
                ref={stageRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  panDragRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y, moved: false };
                }}
                onPointerMove={(e) => {
                  if (!panDragRef.current) return;
                  const dx = e.clientX - panDragRef.current.mx;
                  const dy = e.clientY - panDragRef.current.my;
                  if (Math.hypot(dx, dy) > 4) panDragRef.current.moved = true;
                  const stageEl = stageRef.current;
                  const maxPanX = stageEl ? stageEl.clientWidth * 0.75 * Math.max(1, zoomScale) : 600;
                  const maxPanY = stageEl ? stageEl.clientHeight * 0.75 * Math.max(1, zoomScale) : 600;
                  setPan({
                    x: Math.max(-maxPanX, Math.min(maxPanX, panDragRef.current.px + dx)),
                    y: Math.max(-maxPanY, Math.min(maxPanY, panDragRef.current.py + dy)),
                  });
                }}
                onPointerUp={(e) => {
                  const drag = panDragRef.current;
                  panDragRef.current = null;
                  if (drag && !drag.moved && showGuide && layoutRef.current && stageRef.current) {
                    const rect = stageRef.current.getBoundingClientRect();
                    const y = e.clientY - rect.top;
                    const { oy, cellSize, rows } = layoutRef.current;
                    const clickedRow = Math.floor((y - oy) / cellSize);
                    if (clickedRow >= 0 && clickedRow < rows) {
                      setTrackedRow(clickedRow);
                    }
                  }
                }}
                className="relative h-full w-full cursor-grab overflow-hidden rounded-2xl border border-[#E6DDD0] shadow-inner active:cursor-grabbing"
              >
                <canvas ref={zoomCanvasRef} className="absolute inset-0 block h-full w-full touch-none" />

                {/* Realistic circular beechwood embroidery hoop overlay */}
                {showHoop && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden pt-5"
                  >
                    <div
                      className="relative aspect-square h-[80%] max-h-[420px] max-w-[84%] rounded-full"
                      style={{
                        boxShadow: '0 0 0 9999px rgba(32, 24, 18, 0.56)',
                      }}
                    >
                      {/* Top brass tension screw, clamp lugs & wing nut */}
                      <svg
                        viewBox="0 0 120 44"
                        className="absolute inset-x-0 -top-7 mx-auto h-10 w-28 drop-shadow-md"
                      >
                        <defs>
                          <linearGradient id="tirazBrassShaft" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#6B4A14" />
                            <stop offset="28%" stopColor="#F3DA97" />
                            <stop offset="55%" stopColor="#C49238" />
                            <stop offset="82%" stopColor="#EBD083" />
                            <stop offset="100%" stopColor="#5A3D10" />
                          </linearGradient>
                          <linearGradient id="tirazBrassKnob" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#F5E0A3" />
                            <stop offset="48%" stopColor="#C49238" />
                            <stop offset="100%" stopColor="#6A4812" />
                          </linearGradient>
                          <linearGradient id="tirazLugWood" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#8E5B2E" />
                            <stop offset="45%" stopColor="#D6A870" />
                            <stop offset="100%" stopColor="#7C4D24" />
                          </linearGradient>
                        </defs>
                        {/* Threaded horizontal brass rod */}
                        <rect x="22" y="16" width="76" height="6" rx="2" fill="url(#tirazBrassShaft)" stroke="#5A3D10" strokeWidth="0.6" />
                        <g stroke="#5A3D10" strokeOpacity="0.45" strokeWidth="0.8">
                          <line x1="30" y1="16" x2="30" y2="22" />
                          <line x1="34" y1="16" x2="34" y2="22" />
                          <line x1="38" y1="16" x2="38" y2="22" />
                          <line x1="82" y1="16" x2="82" y2="22" />
                          <line x1="86" y1="16" x2="86" y2="22" />
                          <line x1="90" y1="16" x2="90" y2="22" />
                        </g>
                        {/* Beechwood split-ring clamp lugs */}
                        <rect x="44" y="9" width="12" height="27" rx="3" fill="url(#tirazLugWood)" stroke="#623C1B" strokeWidth="0.9" />
                        <rect x="64" y="9" width="12" height="27" rx="3" fill="url(#tirazLugWood)" stroke="#623C1B" strokeWidth="0.9" />
                        {/* Inner gap shadow between lugs */}
                        <rect x="56" y="12" width="8" height="22" fill="#2A1B10" fillOpacity="0.65" />
                        {/* Center brass bracket / bolt */}
                        <rect x="56" y="16" width="8" height="6" fill="url(#tirazBrassShaft)" />
                        {/* Left brass hex nut */}
                        <rect x="20" y="12" width="8" height="14" rx="1.5" fill="url(#tirazBrassKnob)" stroke="#5A3D10" strokeWidth="0.7" />
                        {/* Right turned brass thumb screw */}
                        <rect x="92" y="11" width="11" height="16" rx="2.5" fill="url(#tirazBrassKnob)" stroke="#5A3D10" strokeWidth="0.7" />
                        <line x1="95.5" y1="12" x2="95.5" y2="26" stroke="#5A3D10" strokeOpacity="0.4" strokeWidth="0.8" />
                        <line x1="99" y1="12" x2="99" y2="26" stroke="#FFF4D2" strokeOpacity="0.45" strokeWidth="0.8" />
                      </svg>

                      {/* Outer beechwood hoop ring */}
                      <div
                        className="absolute inset-0 rounded-full"
                        style={{
                          padding: '15px',
                          background:
                            'conic-gradient(from 25deg, #B9844E, #E3BC88, #9C6635, #DAB07A, #8C592B, #E6C392, #A8713E, #B9844E)',
                          boxShadow:
                            '0 18px 36px rgba(18, 12, 8, 0.55), inset 0 2px 3px rgba(255, 240, 210, 0.55), inset 0 -3px 6px rgba(72, 42, 16, 0.65)',
                        }}
                      >
                        {/* Subtle SVG wood-grain concentric lines */}
                        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full opacity-25">
                          <circle cx="100" cy="100" r="97" fill="none" stroke="#5B3618" strokeWidth="0.7" strokeDasharray="18 9 32 7" />
                          <circle cx="100" cy="100" r="94" fill="none" stroke="#FFF1D6" strokeWidth="0.5" strokeDasharray="24 14 10 8" />
                          <circle cx="100" cy="100" r="91" fill="none" stroke="#4D2C12" strokeWidth="0.8" strokeDasharray="14 11 28 6" />
                        </svg>

                        {/* Inner beechwood retaining ring + shadow cast onto cloth */}
                        <div
                          className="relative h-full w-full rounded-full"
                          style={{
                            padding: '7px',
                            background:
                              'conic-gradient(from 190deg, #8A572A, #CFA16A, #7B4C23, #D8AE78, #8A572A)',
                            boxShadow:
                              'inset 0 2px 4px rgba(52, 30, 12, 0.72), 0 0 0 1px rgba(68, 40, 15, 0.65)',
                          }}
                        >
                          {/* Cloth opening with cast inner depth shadow */}
                          <div
                            className="h-full w-full rounded-full"
                            style={{
                              boxShadow:
                                'inset 0 10px 24px rgba(27, 20, 14, 0.36), inset 0 0 18px rgba(27, 20, 14, 0.16), inset 0 0 0 1.5px rgba(82, 48, 20, 0.55)',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Single-color isolation indicator pill */}
                {isolatedColorIdx !== null && activePalette[isolatedColorIdx - 1] && (() => {
                  const isoHex = activePalette[isolatedColorIdx - 1];
                  const isoDmc = findClosestDmc(isoHex);
                  return (
                    <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-3">
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onPointerUp={(e) => e.stopPropagation()}
                        onClick={() => setIsolatedColorIdx(null)}
                        className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#A8202A]/45 bg-[#FFFDF9]/95 px-3 py-1 text-[11px] font-bold text-[#1B1815] shadow-lg backdrop-blur-xs transition hover:bg-[#F5E5E6]"
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-black/20"
                          style={{ backgroundColor: isoHex }}
                        />
                        <span>
                          {isAr
                            ? `عزل DMC ${isoDmc.code} · إلغاء`
                            : `Isolating DMC ${isoDmc.code} · Clear`}
                        </span>
                        <X className="h-3 w-3 text-[#A8202A]" />
                      </button>
                    </div>
                  );
                })()}

                {/* Persistent stitch-along row tracker pill bar */}
                {showGuide && (() => {
                  const totalRows = displayedMatrix.rows;
                  const rowNum = effectiveRow + 1;
                  const pct = Math.round((rowNum / Math.max(1, totalRows)) * 100);
                  return (
                    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        onPointerUp={(e) => e.stopPropagation()}
                        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#C49238]/60 bg-[#FFFDF9]/95 px-2 py-1 text-[11px] shadow-lg backdrop-blur-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setTrackedRow(effectiveRow - 1)}
                          disabled={effectiveRow <= 0}
                          title={isAr ? 'الصف السابق (↑)' : 'Previous Row (↑)'}
                          className="inline-flex h-6 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-2 font-semibold text-[#1B1815] transition hover:border-[#C49238] hover:bg-[#FBF3E0] disabled:opacity-35"
                        >
                          <ChevronUp className="h-3 w-3" />
                          <span className="hidden sm:inline">{isAr ? 'السابق' : 'Prev Row'}</span>
                        </button>

                        <div className="flex min-w-[116px] flex-col items-center px-1.5">
                          <span className="font-mono text-[10.5px] font-bold text-[#1B1815]">
                            {isAr
                              ? `صف ${rowNum} / ${totalRows} (${pct}%)`
                              : `Row ${rowNum} / ${totalRows} (${pct}%)`}
                          </span>
                          <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                            <div
                              className="h-full rounded-full bg-[#C49238] transition-all duration-150"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setTrackedRow(effectiveRow + 1)}
                          disabled={effectiveRow >= totalRows - 1}
                          title={isAr ? 'الصف التالي (↓)' : 'Next Row (↓)'}
                          className="inline-flex h-6 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-2 font-semibold text-[#1B1815] transition hover:border-[#C49238] hover:bg-[#FBF3E0] disabled:opacity-35"
                        >
                          <span className="hidden sm:inline">{isAr ? 'التالي' : 'Next Row'}</span>
                          <ChevronDown className="h-3 w-3" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setTrackedRow(0)}
                          disabled={effectiveRow === 0}
                          title={isAr ? 'إعادة للصف الأول' : 'Reset to Row 1'}
                          className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10.5px] font-semibold text-[#7A5714] transition hover:bg-[#FBF3E0] disabled:opacity-35"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span className="hidden sm:inline">{isAr ? 'إعادة' : 'Reset'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Bottom cloth bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DDD0] bg-[#FFFDF9]/85 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'القماش:' : 'Fabric:'}
              </span>
              {CLOTH_PRESETS.map((cl) => (
                <button
                  key={cl.id}
                  onClick={() => setClothId(cl.id)}
                  title={isAr ? cl.nameAr : cl.nameEn}
                  className={`h-5 w-5 rounded-full border-2 transition ${
                    clothId === cl.id ? 'scale-110 border-[#A8202A]' : 'border-[#CFC2B0]'
                  }`}
                  style={{ backgroundColor: cl.bg }}
                />
              ))}
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px] text-[#6C6257]">
              {listPosition && <span className="font-semibold text-[#A8202A]">{listPosition}</span>}
              <span>
                {displayedMatrix.cols} × {displayedMatrix.rows} matrix • {motif.extractionMethod}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Metadata, Thread Color Editor & Exports */}
        <div className="flex w-full shrink-0 flex-col p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 lg:h-full lg:min-h-0 lg:w-[410px] lg:overflow-y-auto lg:overscroll-contain lg:pb-6">
          <div className="pe-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#A8202A]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#A8202A]">
                #{motif.index}
              </span>
              <span className="rounded-full bg-[#EFE8DC] px-2.5 py-0.5 text-[11px] font-medium text-[#5C5349]">
                {motif.garmentPlacement}
              </span>
              {(onPrevMotif || onNextMotif) && (
                <div className="ms-auto flex items-center gap-1.5 xl:hidden">
                  <button
                    onClick={handleNavigatePrev}
                    disabled={!onPrevMotif}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6DDD0] disabled:opacity-35"
                  >
                    <ChevronLeft className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    onClick={handleNavigateNext}
                    disabled={!onNextMotif}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6DDD0] disabled:opacity-35"
                  >
                    <ChevronRight className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}
            </div>
            <h2 className="mt-2 font-serif text-2xl font-bold leading-tight text-[#1B1815] sm:text-3xl">
              {motif.titleEn}
            </h2>
            {motif.titleAr && (
              <p className="mt-0.5 font-arabic text-2xl font-bold text-[#A8202A]">{motif.titleAr}</p>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {motif.origins.map((slug) => {
              const lbl = getRegionLabel(slug);
              const labelText = isAr && lbl.ar ? lbl.ar : lbl.en;
              if (onOpenOriginOnMap && slug !== 'all-areas') {
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => onOpenOriginOnMap(slug)}
                    title={
                      isAr
                        ? `عرض ${labelText} على أطلس التراث`
                        : `Open ${labelText} on Heritage Atlas`
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[#A8202A]/30 bg-[#F5E5E6]/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#85161F] transition hover:border-[#A8202A] hover:bg-[#A8202A] hover:text-white"
                  >
                    <MapPin className="h-2.5 w-2.5 shrink-0" />
                    <span>{labelText}</span>
                  </button>
                );
              }
              return (
                <span
                  key={slug}
                  className="rounded-full border border-[#A8202A]/25 bg-[#F5E5E6]/60 px-2.5 py-0.5 text-[11px] font-semibold text-[#85161F]"
                >
                  {labelText}
                </span>
              );
            })}
            {motif.themes.map((slug) => (
              <span
                key={slug}
                className="rounded-full border border-[#4A5D3F]/25 bg-[#E9EEE6] px-2.5 py-0.5 text-[11px] font-medium text-[#2F3D27]"
              >
                {isAr ? THEME_LABELS[slug]?.ar ?? slug : THEME_LABELS[slug]?.en ?? slug}
              </span>
            ))}
          </div>

          {/* Specs grid */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-[#E6DDD0] bg-[#F7F3EC] p-3 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'أبعاد الغرز' : 'Grid Size'}
              </span>
              <div className="font-mono text-sm font-bold text-[#1B1815]">
                {matrix.cols} × {matrix.rows}
              </div>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'مجموع الغرز' : 'Cross-Stitches'}
              </span>
              <div className="font-mono text-sm font-bold text-[#1B1815]">
                {motif.stitchCount.toLocaleString()}
              </div>
            </div>
            <div>
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'القياس على قماش' : 'Size on'}
                <select
                  value={aidaCount}
                  onChange={(e) => setAidaCount(Number(e.target.value))}
                  className="rounded border border-[#CFC2B0] bg-white px-1 py-0 text-[10px] font-bold text-[#1B1815]"
                >
                  {[11, 14, 16, 18, 28].map((ct) => (
                    <option key={ct} value={ct}>{ct}ct</option>
                  ))}
                </select>
              </span>
              <div className="font-mono text-xs font-semibold text-[#1B1815]">
                {phys.wCm}×{phys.hCm} cm ({phys.wIn}×{phys.hIn}&Prime;)
              </div>
            </div>
            <div>
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                <Clock className="h-3 w-3" />
                {isAr ? 'الوقت المقدر' : 'Est. Time'}
              </span>
              <div className="font-mono text-xs font-semibold text-[#1B1815]">
                ~{hours} {isAr ? 'ساعة' : 'hrs'}
              </div>
            </div>
          </div>

          {/* Cultural Meaning & Provenance */}
          <div
            className={`mt-4 space-y-2.5 rounded-2xl border p-3.5 ${
              isHeritageBook
                ? 'border-[#C49238]/45 bg-[#FBF6EA]'
                : 'border-[#E6DDD0] bg-[#FAF6F0]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1B1815]">
                <ScrollText className="h-3.5 w-3.5 text-[#A8202A]" />
                {isAr ? 'الدلالة الثقافية والمصدر' : 'Cultural Meaning & Provenance'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isHeritageBook
                    ? 'border border-[#C49238]/45 bg-[#F5E7C4] text-[#7A5714]'
                    : 'border border-[#A8202A]/25 bg-[#F5E5E6] text-[#85161F]'
                }`}
              >
                <BookOpen className="h-2.5 w-2.5" />
                {isHeritageBook
                  ? isAr ? 'مخطط مرجعي موثق' : 'Scholarly Book Chart'
                  : isAr ? 'أرشيف طرازين' : 'Tirazain Archive'}
              </span>
            </div>

            {culturalText ? (
              <p className="text-xs leading-relaxed text-[#4A423A]">{culturalText}</p>
            ) : (
              <p className="text-xs leading-relaxed text-[#6C6257]">
                {isAr
                  ? 'وحدة تطريز فلسطينية موثّقة ضمن الأرشيف الرقمي. استكشف رمزيتها التاريخية في دليل التراث.'
                  : 'Documented Palestinian Tatreez motif in the digital archive. Explore related regional traditions and symbolism in the Heritage Guide.'}
              </p>
            )}

            {provenanceCitation && (
              <p className="border-t border-[#E6DDD0]/80 pt-2 text-[11px] leading-snug text-[#6C6257]">
                <span className="font-semibold text-[#1B1815]">
                  {isAr ? 'التوثيق:' : 'Citation:'}
                </span>{' '}
                {provenanceCitation}
              </p>
            )}

            {onOpenHeritageSection && (
              <button
                onClick={() => onOpenHeritageSection(targetHeritageSection)}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A8202A] transition hover:underline"
              >
                <span>
                  {isAr
                    ? 'اقرأ القصة الكاملة في دليل التراث'
                    : 'Read full story in Heritage Guide'}
                </span>
                <ArrowRight className={`h-3 w-3 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          {/* Regional Colorways */}
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1B1815]">
                {isAr ? 'لوحات ألوان المناطق' : 'Regional Colorways'}
              </h3>
              <div className="flex items-center gap-2.5">
                {activePalette.length > 1 && (
                  <button
                    onClick={() => setColorShift((s) => s + 1)}
                    title="Cycle thread slots"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4A5D3F] hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {isAr ? 'تبديل' : 'Cycle'}
                  </button>
                )}
                {(paletteId !== 'original' || Object.keys(customColors).length > 0 || colorShift !== 0) && (
                  <button
                    onClick={() => {
                      setPaletteId('original');
                      setCustomColors({});
                      setColorShift(0);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A8202A] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {isAr ? 'الأصلية' : 'Reset'}
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {!REGIONAL_PALETTES.some((rp) => rp.id === paletteId) && (() => {
                const activeStagePal = getPaletteById(paletteId);
                if (!activeStagePal) return null;
                return (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#A8202A] bg-[#A8202A] px-2.5 py-1 text-[11px] font-medium text-white">
                    {isAr ? activeStagePal.shortAr : activeStagePal.shortEn}
                  </span>
                );
              })()}
              {REGIONAL_PALETTES.map((rp) => (
                <button
                  key={rp.id}
                  onClick={() => {
                    setPaletteId(rp.id);
                    setCustomColors({});
                    setColorShift(0);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    paletteId === rp.id
                      ? 'border-[#A8202A] bg-[#A8202A] text-white'
                      : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#CFC2B0]'
                  }`}
                >
                  {isAr ? rp.shortAr : rp.shortEn}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Thread Palette Editor */}
          <div className="mt-5 flex-1">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#1B1815]">
              {isAr ? 'ألوان الخيوط (اضغط للتغيير)' : 'Thread Palette (Click to Recolor)'}
            </h3>
            <div className="space-y-2">
              {activePalette.map((hex, i) => {
                const cnt = colorCounts[i] ?? 0;
                const dmc = findClosestDmc(hex);
                const pct = motif.stitchCount > 0 ? Math.round((cnt / motif.stitchCount) * 100) : 0;
                const meters = estimateSkeinMeters(cnt, aidaCount);
                const open = editingSlot === i;
                const isIsolated = isolatedColorIdx === i + 1;

                return (
                  <div
                    key={i}
                    className={`rounded-xl border p-2 transition ${
                      isIsolated
                        ? 'border-[#A8202A] bg-[#F5E5E6]/40 shadow-xs'
                        : 'border-[#E6DDD0] bg-[#FFFDF9]'
                    }`}
                  >
                    <div className="flex w-full items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingSlot(open ? null : i)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-start"
                      >
                        <span
                          className="h-8 w-8 shrink-0 rounded-lg border border-black/15 shadow-xs"
                          style={{ backgroundColor: hex }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold text-[#1B1815]">
                              DMC {dmc.code} · {dmc.name}
                            </span>
                            <span className="font-mono text-[10px] text-[#6C6257]">{pct}%</span>
                          </div>
                          <div className="flex items-center justify-between font-mono text-[10px] text-[#6C6257]">
                            <span>{hex}</span>
                            <span>
                              {cnt.toLocaleString()} st · {meters}m
                            </span>
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (style === 'original' || style === 'compare') setStyle('cross');
                          setIsolatedColorIdx(isIsolated ? null : i + 1);
                        }}
                        aria-label={
                          isIsolated
                            ? isAr
                              ? 'إظهار جميع الألوان'
                              : 'Show all thread colors'
                            : isAr
                              ? `عزل لون خيط DMC ${dmc.code}`
                              : `Isolate DMC ${dmc.code} stitches`
                        }
                        title={
                          isIsolated
                            ? isAr
                              ? 'إلغاء العزل'
                              : 'Clear isolation'
                            : isAr
                              ? 'عزل هذا الخيط على اللوحة'
                              : 'Isolate this thread color'
                        }
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                          isIsolated
                            ? 'border-[#A8202A] bg-[#A8202A] text-white shadow-xs'
                            : 'border-[#E6DDD0] bg-[#F7F3EC] text-[#6C6257] hover:border-[#A8202A] hover:text-[#A8202A]'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {open && (
                      <div className="mt-2.5 border-t border-[#EFE8DC] pt-2.5">
                        <div className="mb-2 flex items-center gap-2">
                          <input
                            type="color"
                            value={hex}
                            onChange={(e) => {
                              const len = activePalette.length;
                              const origIdx = (((i + colorShift) % len) + len) % len;
                              setCustomColors((prev) => ({
                                ...prev,
                                [origIdx]: e.target.value.toUpperCase(),
                              }));
                            }}
                            className="h-8 w-10 cursor-pointer rounded border border-[#CFC2B0] bg-white p-0.5"
                          />
                          <span className="text-[11px] font-medium text-[#5C5349]">
                            {isAr ? 'اختر أي لون أو خيط DMC:' : 'Custom color or authentic DMC:'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {CURATED_TATREEZ_DMC.map((c) => (
                            <button
                              key={c.code}
                              title={`DMC ${c.code} ${c.name}`}
                              onClick={() => {
                                const len = activePalette.length;
                                const origIdx = (((i + colorShift) % len) + len) % len;
                                setCustomColors((prev) => ({ ...prev, [origIdx]: c.hex }));
                              }}
                              className="h-5 w-5 rounded border border-black/15 transition hover:scale-125"
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="mt-5 space-y-2 border-t border-[#E6DDD0] pt-4">
            <div className="flex gap-2">
              <button
                onClick={() => onRemixInStudio(motif, activePalette)}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#A8202A] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#85161F]"
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>{isAr ? 'عدّل في الاستوديو' : 'Edit in Studio'}</span>
              </button>
              <button
                onClick={() => onPlaceOnThobe(motif)}
                className="flex items-center justify-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3.5 py-2.5 text-xs font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:text-[#A8202A]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isAr ? 'على الثوب' : 'Thobe'}</span>
              </button>
              <button
                onClick={() => onToggleFavorite(motif.id)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A] hover:text-[#A8202A]"
              >
                <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#A8202A] text-[#A8202A]' : ''}`} />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleCopyJson}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#1B1815]/20 bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:text-[#A8202A]"
              >
                {copiedJson ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedJson ? (isAr ? 'تم النسخ!' : 'Copied JSON!') : (isAr ? 'نسخ JSON' : 'Copy 2D JSON')}</span>
              </button>
              <button
                onClick={() => setExportOpen((o) => !o)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#1B1815]/20 bg-[#F7F3EC] px-3 py-2 text-xs font-semibold text-[#1B1815] transition hover:bg-[#EFE8DC]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{isAr ? 'تصدير الملفات' : 'Export Files'}</span>
              </button>
            </div>

            {exportOpen && (
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-2 text-xs font-medium shadow-md">
                <button
                  onClick={() => exportMatrixJSON(motif.titleEn, motif.titleAr, displayedMatrix, activePalette, motif)}
                  className="rounded-lg bg-[#F7F3EC] px-3 py-2 text-start hover:bg-[#F5E5E6] hover:text-[#85161F]"
                >
                  JSON 2D Matrix
                </button>
                <button
                  onClick={() => exportMatrixCSV(motif.titleEn, displayedMatrix)}
                  className="rounded-lg bg-[#F7F3EC] px-3 py-2 text-start hover:bg-[#F5E5E6] hover:text-[#85161F]"
                >
                  CSV Matrix
                </button>
                <button
                  onClick={() => exportCanvasPNG(motif.titleEn, displayedMatrix, activePalette, activeCloth, style === 'original' || style === 'compare' ? 'cross' : style, false)}
                  className="rounded-lg bg-[#F7F3EC] px-3 py-2 text-start hover:bg-[#F5E5E6] hover:text-[#85161F]"
                >
                  PNG (Cloth)
                </button>
                <button
                  onClick={() => exportCanvasPNG(motif.titleEn, displayedMatrix, activePalette, activeCloth, style === 'original' || style === 'compare' ? 'cross' : style, true)}
                  className="rounded-lg bg-[#F7F3EC] px-3 py-2 text-start hover:bg-[#F5E5E6] hover:text-[#85161F]"
                >
                  PNG (Transparent)
                </button>
                <button
                  onClick={() => exportPatternSVG(motif.titleEn, displayedMatrix, activePalette, activeCloth, style === 'original' || style === 'compare' ? 'cross' : style, motif)}
                  className="rounded-lg bg-[#F7F3EC] px-3 py-2 text-start hover:bg-[#F5E5E6] hover:text-[#85161F]"
                >
                  SVG Vector
                </button>
                <button
                  onClick={() => exportPatternOXS(motif.titleEn, displayedMatrix, activePalette, motif)}
                  className="rounded-lg bg-[#F7F3EC] px-3 py-2 text-start hover:bg-[#F5E5E6] hover:text-[#85161F]"
                >
                  .OXS Chart XML
                </button>
                <button
                  onClick={() => {
                    const ok = openPrintableChart(motif.titleEn, motif.titleAr, displayedMatrix, activePalette, aidaCount, motif);
                    setPrintBlocked(!ok);
                  }}
                  className="col-span-2 flex items-center justify-center gap-1.5 rounded-lg bg-[#1B1815] px-3 py-2 text-white hover:bg-[#A8202A]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{isAr ? 'طباعة باترون مع جدول DMC' : 'Print Chart with DMC Thread Key'}</span>
                </button>
                {printBlocked && (
                  <p className="col-span-2 rounded-lg border border-[#A8202A]/25 bg-[#F5E5E6] px-2.5 py-1.5 text-[11px] text-[#85161F]">
                    {isAr
                      ? 'تم حظر نافذة الطباعة المنبثقة. يرجى السماح بالنوافذ المنبثقة للموقع.'
                      : 'Print popup blocked. Please allow popups for this site.'}
                  </p>
                )}
              </div>
            )}

            <div className="rounded-xl bg-[#EFE8DC]/70 p-3 text-[11px] leading-relaxed text-[#5C5349]">
              {isHeritageBook ? (
                <>
                  <p className="font-semibold text-[#7A5714]">
                    {isAr
                      ? 'مخطط مستند إلى المراجع التراثية | Scholarly Heritage Chart'
                      : 'Scholarly Heritage Chart | مخطط موثّق من المراجع'}
                  </p>
                  {(motif.sourceCitation || motif.attributionNote) && (
                    <p className="mt-0.5">{motif.sourceCitation || motif.attributionNote}</p>
                  )}
                  {motif.sourceUrl && (
                    <div className="mt-1.5 flex flex-wrap gap-3">
                      <a
                        href={motif.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#A8202A] hover:underline"
                      >
                        {isAr ? 'المرجع المعتمد' : 'Authoritative Source'} <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="font-semibold text-[#1B1815]">
                    Illustration from Tirazain | صورة من طرازين
                  </p>
                  {motif.attributionNote && <p className="mt-0.5">{motif.attributionNote}</p>}
                  <div className="mt-1.5 flex flex-wrap gap-3">
                    <a
                      href={motif.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#A8202A] hover:underline"
                    >
                      {isAr ? 'الصفحة الأصلية' : 'Original Page'} <ExternalLink className="h-3 w-3" />
                    </a>
                    {motif.driveUrl && (
                      <a
                        href={motif.driveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#4A5D3F] hover:underline"
                      >
                        {isAr ? 'الملفات الرسمية (PDF/DST/PES)' : 'Official Files (PDF/DST/PES)'} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </>
              )}
            </div>

            {relatedMotifs.length > 0 && (
              <div className="mt-4 border-t border-[#E6DDD0] pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1B1815]">
                    {isAr ? 'وحدات تراثية مشابهة' : 'Related Heritage Motifs'}
                  </h3>
                  <span className="font-mono text-[10px] text-[#6C6257]">
                    {relatedMotifs.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {relatedMotifs.map((rel) => {
                    const relMat = getDecodedMatrix ? getDecodedMatrix(rel.id) : null;
                    const relPal = relMat
                      ? resolvePaletteOverride(relMat.palette, paletteId)
                      : rel.palette.map((p) => p.hex);
                    const relOrigin = rel.origins[0] ? getRegionLabel(rel.origins[0]) : null;
                    const interactive = Boolean(onSelectRelatedMotif);
                    const cardInner = (
                      <>
                        <div
                          className={`relative h-20 w-full overflow-hidden border-b border-[#E6DDD0] ${relMat ? '' : 'tz-archival-mat'}`}
                          style={{ backgroundColor: relMat ? activeCloth.bg : '#FAF6F0' }}
                        >
                          {relMat ? (
                            <MotifCanvas
                              matrix={relMat}
                              palette={relPal}
                              cloth={activeCloth}
                              style="cross"
                              padding={6}
                            />
                          ) : rel.previewPath ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={rel.previewPath}
                              alt={rel.titleEn}
                              loading="lazy"
                              className="h-full w-full object-contain p-1.5"
                            />
                          ) : null}
                          <span className="absolute start-1.5 top-1.5 rounded bg-[#FFFDF9]/90 px-1 py-0.5 font-mono text-[9px] font-bold text-[#1B1815] shadow-xs">
                            #{rel.index}
                          </span>
                        </div>
                        <div className="min-w-0 p-2 text-start">
                          <div className="truncate font-serif text-xs font-bold leading-tight text-[#1B1815] group-hover:text-[#A8202A]">
                            {isAr ? rel.titleAr || rel.titleEn : rel.titleEn}
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] text-[#6C6257]">
                            <span className="truncate">
                              {relOrigin
                                ? isAr && relOrigin.ar
                                  ? relOrigin.ar
                                  : relOrigin.en
                                : ''}
                            </span>
                            <span className="shrink-0 font-mono text-[9px]">
                              {rel.cols}×{rel.rows}
                            </span>
                          </div>
                        </div>
                      </>
                    );

                    return interactive ? (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => handleSelectRelated?.(rel)}
                        className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] text-start transition hover:border-[#A8202A] hover:shadow-sm"
                      >
                        {cardInner}
                      </button>
                    ) : (
                      <div
                        key={rel.id}
                        className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#FFFDF9]"
                      >
                        {cardInner}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
        </div>
      </div>

      {handleNavigateNext && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleNavigateNext();
          }}
          title={isAr ? 'الوحدة التالية' : 'Next Motif (→)'}
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-[#1B1815]/75 text-white shadow-lg backdrop-blur-xs transition hover:bg-[#A8202A] xl:ms-3 xl:flex"
        >
          <ChevronRight className={`h-5 w-5 ${isAr ? 'rotate-180' : ''}`} />
        </button>
      )}
    </div>
  );
};
