import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Crop,
  Crosshair,
  Diamond,
  Download,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  FolderOpen,
  Grid,
  Hand,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Minus,
  PaintBucket,
  Palette,
  Pencil,
  Pipette,
  Plus,
  Printer,
  Redo2,
  Replace,
  RotateCw,
  Save,
  Scissors,
  Search,
  Shirt,
  Sparkles,
  Square,
  SquareDashedMousePointer,
  Stamp,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DecodedMatrix,
  Lang,
  MatrixRenderStyle,
  MotifMeta,
  SavedDesign,
  StudioTool,
  SymmetryMode,
  TatreezTheme,
} from '../types/tatreez';
import { CLOTH_PRESETS, REGIONAL_PALETTES } from '../data/palettes';
import { computePhysicalCm, CURATED_TATREEZ_DMC, estimateHours, findClosestDmc } from '../data/dmcColors';
import {
  centerMatrixContent,
  countPerColor,
  countStitches,
  decodeRleMatrix,
  encodeRleMatrix,
  flipHorizontal,
  flipVertical,
  resizeMatrix,
  rotate90CW,
  shiftMatrix,
  tileMatrix,
  trimMatrix,
} from '../utils/rle';
import { renderMotifToCanvas } from '../utils/stitchRenderer';
import { convertImageFileToMatrix } from '../utils/imageToMatrix';
import { matchesAllTokens, normalizeSearchText, tokenizeSearchQuery } from '../utils/search';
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

interface StudioViewProps {
  lang: Lang;
  theme?: TatreezTheme;
  catalog: MotifMeta[];
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  savedDesigns: SavedDesign[];
  onSaveDesign: (design: SavedDesign) => void;
  onDeleteDesign: (id: string) => void;
  incomingMatrix?: { titleEn: string; titleAr: string; matrix: DecodedMatrix } | null;
  onConsumeIncoming?: () => void;
  onSendDesignToThobe?: (design: SavedDesign) => void;
}

interface HistorySnapshot {
  cells: Uint8Array;
  rows: number;
  cols: number;
  palette: string[];
}

interface SelectionBox {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

const DEFAULT_PALETTE = ['#A81D24', '#1C1917', '#C98A2C', '#2D4C3E', '#6B1D2F', '#3D5A80'];

function bresenhamLine(r0: number, c0: number, r1: number, c1: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const dr = Math.abs(r1 - r0);
  const dc = Math.abs(c1 - c0);
  const sr = r0 < r1 ? 1 : -1;
  const sc = c0 < c1 ? 1 : -1;
  let err = dc - dr;
  let r = r0;
  let c = c0;
  while (true) {
    pts.push([r, c]);
    if (r === r1 && c === c1) break;
    const e2 = 2 * err;
    if (e2 > -dr) {
      err -= dr;
      c += sc;
    }
    if (e2 < dc) {
      err += dc;
      r += sr;
    }
  }
  return pts;
}

function getSymmetryPoints(
  r: number,
  c: number,
  rows: number,
  cols: number,
  sym: SymmetryMode,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [[r, c]];
  const mr = rows - 1 - r;
  const mc = cols - 1 - c;
  if (sym === 'h' || sym === 'quad' || sym === 'oct') pts.push([r, mc]);
  if (sym === 'v' || sym === 'quad' || sym === 'oct') pts.push([mr, c]);
  if (sym === 'quad' || sym === 'oct') pts.push([mr, mc]);
  if (sym === 'oct' && rows === cols) {
    const base = [...pts];
    for (const [pr, pc] of base) pts.push([pc, pr]);
  }
  const seen = new Set<string>();
  const out: Array<[number, number]> = [];
  for (const [pr, pc] of pts) {
    if (pr < 0 || pr >= rows || pc < 0 || pc >= cols) continue;
    const key = `${pr},${pc}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push([pr, pc]);
    }
  }
  return out;
}

function makeStarterStar(): HistorySnapshot {
  const size = 29;
  const cells = new Uint8Array(size * size);
  const mid = 14;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const dr = Math.abs(r - mid);
      const dc = Math.abs(c - mid);
      const man = dr + dc;
      if (man === 11 || man === 10) cells[r * size + c] = 1;
      else if (man === 7 && (dr === 0 || dc === 0 || dr === dc)) cells[r * size + c] = 3;
      else if (man === 6) cells[r * size + c] = 2;
      else if (man === 3 || man === 2) cells[r * size + c] = 1;
      else if (man <= 1) cells[r * size + c] = 3;
      else if (dr === 11 && dc === 11) cells[r * size + c] = 4;
      else if ((dr === 9 && dc === 9) || (dr === 8 && dc === 10) || (dr === 10 && dc === 8)) cells[r * size + c] = 4;
    }
  }
  return { cells, rows: size, cols: size, palette: [...DEFAULT_PALETTE] };
}

function makeRamallahBorder(): HistorySnapshot {
  const rows = 19;
  const cols = 49;
  const cells = new Uint8Array(rows * cols);
  for (let c = 0; c < cols; c++) {
    cells[0 * cols + c] = 2;
    cells[18 * cols + c] = 2;
    if (c % 2 === 0) {
      cells[2 * cols + c] = 1;
      cells[16 * cols + c] = 1;
    }
  }
  for (let center = 6; center < cols; center += 12) {
    for (let dr = -5; dr <= 5; dr++) {
      for (let dc = -5; dc <= 5; dc++) {
        const man = Math.abs(dr) + Math.abs(dc);
        const r = 9 + dr;
        const c = center + dc;
        if (c < 0 || c >= cols) continue;
        if (man === 5 || man === 4) cells[r * cols + c] = 1;
        else if (man === 2) cells[r * cols + c] = 3;
        else if (man === 0) cells[r * cols + c] = 4;
      }
    }
  }
  return { cells, rows, cols, palette: ['#A81D24', '#1C1917', '#C98A2C', '#2D4C3E', '#6B1D2F', '#3D5A80'] };
}

function makeQamarTemplate(): HistorySnapshot {
  const size = 35;
  const cells = new Uint8Array(size * size);
  const mid = 17;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const dr = Math.abs(r - mid);
      const dc = Math.abs(c - mid);
      const mx = Math.max(dr, dc);
      const man = dr + dc;
      if (mx === 15 && man <= 24) cells[r * size + c] = 2;
      else if (man === 14 || man === 13) cells[r * size + c] = 1;
      else if (mx === 9 && dr !== 0 && dc !== 0) cells[r * size + c] = 3;
      else if (man === 7) cells[r * size + c] = 1;
      else if (mx <= 3 && man <= 4) cells[r * size + c] = man <= 1 ? 3 : 5;
      else if ((dr === 14 && dc === 14) || (dr === 13 && dc === 13)) cells[r * size + c] = 4;
    }
  }
  return { cells, rows: size, cols: size, palette: ['#8E1C28', '#213354', '#B5892E', '#2D5944', '#5E2352', '#D4682A'] };
}

function normalizeBox(b: SelectionBox): SelectionBox {
  return {
    r0: Math.min(b.r0, b.r1),
    c0: Math.min(b.c0, b.c1),
    r1: Math.max(b.r0, b.r1),
    c1: Math.max(b.c0, b.c1),
  };
}

export const StudioView: React.FC<StudioViewProps> = ({
  lang,
  theme = 'dark',
  catalog,
  getDecodedMatrix,
  savedDesigns,
  onSaveDesign,
  onDeleteDesign,
  incomingMatrix,
  onConsumeIncoming,
  onSendDesignToThobe,
}) => {
  const isAr = lang === 'ar';

  const starter = useMemo(() => makeStarterStar(), []);
  const [designId, setDesignId] = useState<string>(() => `custom-${Date.now()}`);
  const [titleEn, setTitleEn] = useState('Star of Palestine Study');
  const [titleAr, setTitleAr] = useState('نجمة فلسطين');
  const [rows, setRows] = useState(starter.rows);
  const [cols, setCols] = useState(starter.cols);
  const [cells, setCells] = useState<Uint8Array>(starter.cells);
  const [palette, setPalette] = useState<string[]>(starter.palette);
  const [activeColorIdx, setActiveColorIdx] = useState(1);

  const [tool, setTool] = useState<StudioTool>('pencil');
  const [symmetry, setSymmetry] = useState<SymmetryMode>('quad');
  const [style, setStyle] = useState<MatrixRenderStyle>('cross');
  const [clothOverride, setClothOverride] = useState<string | null>(null);
  const clothId = clothOverride ?? (theme === 'dark' ? 'black' : 'linen');
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [progressMode, setProgressMode] = useState(false);
  const [completedMask, setCompletedMask] = useState<Uint8Array>(() => new Uint8Array(starter.rows * starter.cols));
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [aidaCount, setAidaCount] = useState(14);
  const [minimapTile, setMinimapTile] = useState<'1x1' | '3x1' | '3x3'>('1x1');
  const [selection, setSelection] = useState<SelectionBox | null>(null);
  const [spacePanning, setSpacePanning] = useState(false);

  const [history, setHistory] = useState<HistorySnapshot[]>([starter]);
  const [histIdx, setHistIdx] = useState(0);

  const [rightTab, setRightTab] = useState<'colors' | 'stamp'>('colors');
  const [mobileDockOpen, setMobileDockOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [stampQuery, setStampQuery] = useState('');
  const [stampMatrix, setStampMatrix] = useState<{ title: string; mat: DecodedMatrix } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [activeRegionPaletteId, setActiveRegionPaletteId] = useState<string | null>(null);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importWidth, setImportWidth] = useState(40);
  const [importColors, setImportColors] = useState(4);
  const [importThresh, setImportThresh] = useState(235);
  const [importBusy, setImportBusy] = useState(false);
  const [sizeDialogOpen, setSizeDialogOpen] = useState(false);
  const [pendingRows, setPendingRows] = useState(starter.rows);
  const [pendingCols, setPendingCols] = useState(starter.cols);
  const [toast, setToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cellsRef = useRef<Uint8Array>(starter.cells);
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);
  const isDrawingRef = useRef(false);
  const strokeStartRef = useRef<[number, number] | null>(null);
  const lastPaintedCellRef = useRef<[number, number] | null>(null);
  const strokeBaseCellsRef = useRef<Uint8Array | null>(null);
  const panStartRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);
  const drawButtonRef = useRef(0);
  const gridGeomRef = useRef({ ox: 0, oy: 0, cellSize: 16 });

  useEffect(() => {
    cellsRef.current = cells;
  }, [cells]);

  useBodyScrollLock(sizeDialogOpen || importOpen || savedDrawerOpen || mobileDockOpen);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const pushHistory = useCallback(
    (nextCells: Uint8Array, nextRows: number, nextCols: number, nextPalette: string[]) => {
      const snap: HistorySnapshot = {
        cells: new Uint8Array(nextCells),
        rows: nextRows,
        cols: nextCols,
        palette: [...nextPalette],
      };
      const sliced = history.slice(0, histIdx + 1);
      const updated = [...sliced, snap].slice(-50);
      setHistory(updated);
      setHistIdx(updated.length - 1);
    },
    [history, histIdx],
  );

  const loadSnapshot = useCallback((snap: HistorySnapshot, en: string, ar: string, sym: SymmetryMode = 'none') => {
    setDesignId(`tpl-${Date.now()}`);
    setTitleEn(en);
    setTitleAr(ar);
    setRows(snap.rows);
    setCols(snap.cols);
    setCells(new Uint8Array(snap.cells));
    setPalette([...snap.palette]);
    setCompletedMask(new Uint8Array(snap.rows * snap.cols));
    setSelection(null);
    setSymmetry(sym);
    setPan({ x: 0, y: 0 });
    setZoom(1);
    setHistory([{ cells: new Uint8Array(snap.cells), rows: snap.rows, cols: snap.cols, palette: [...snap.palette] }]);
    setHistIdx(0);
  }, []);

  useEffect(() => {
    if (!incomingMatrix) return;
    const { titleEn: tEn, titleAr: tAr, matrix } = incomingMatrix;
    const pad = 4;
    const nr = Math.min(160, Math.max(24, matrix.rows + pad * 2));
    const nc = Math.min(160, Math.max(24, matrix.cols + pad * 2));
    const resized = resizeMatrix(matrix.cells, matrix.rows, matrix.cols, nr, nc, true);
    loadSnapshot(
      { cells: resized, rows: nr, cols: nc, palette: matrix.palette.length ? matrix.palette : DEFAULT_PALETTE },
      `${tEn} (Remix)`,
      tAr,
      'none',
    );
    showToast(isAr ? 'تم تحميل الزخرفة في الاستوديو' : `Loaded "${tEn}" into Studio`);
    onConsumeIncoming?.();
  }, [incomingMatrix, isAr, loadSnapshot, onConsumeIncoming, showToast]);

  const undo = useCallback(() => {
    if (histIdx <= 0) return;
    const target = history[histIdx - 1];
    setHistIdx(histIdx - 1);
    setRows(target.rows);
    setCols(target.cols);
    setCells(new Uint8Array(target.cells));
    setPalette([...target.palette]);
    setCompletedMask((prev) =>
      prev.length === target.rows * target.cols ? prev : new Uint8Array(target.rows * target.cols),
    );
    setSelection(null);
  }, [histIdx, history]);

  const redo = useCallback(() => {
    if (histIdx >= history.length - 1) return;
    const target = history[histIdx + 1];
    setHistIdx(histIdx + 1);
    setRows(target.rows);
    setCols(target.cols);
    setCells(new Uint8Array(target.cells));
    setPalette([...target.palette]);
    setCompletedMask((prev) =>
      prev.length === target.rows * target.cols ? prev : new Uint8Array(target.rows * target.cols),
    );
    setSelection(null);
  }, [histIdx, history]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Escape') {
        setSelection(null);
        setShortcutsOpen(false);
        setTemplatesOpen(false);
        setExportOpen(false);
        setSizeDialogOpen(false);
        setImportOpen(false);
        setSavedDrawerOpen(false);
        setMobileDockOpen(false);
        return;
      }
      if (sizeDialogOpen || importOpen || savedDrawerOpen) return;
      if (e.code === 'Space') {
        if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) return;
        e.preventDefault();
        setSpacePanning(true);
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
        e.preventDefault();
        redo();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'KeyB') setTool('pencil');
        else if (e.code === 'KeyE') setTool('eraser');
        else if (e.code === 'KeyG') setTool('fill');
        else if (e.code === 'KeyL') setTool('line');
        else if (e.code === 'KeyD') setTool('diamond');
        else if (e.code === 'KeyR') setTool('rect');
        else if (e.code === 'KeyV') setTool('select');
        else if (e.code === 'KeyI') setTool('eyedropper');
        else if (e.code === 'KeyC') setTool('replace');
        else if (e.key === '[' || e.key === '-') {
          e.preventDefault();
          setZoom((z) => Math.max(0.4, Number((z - 0.2).toFixed(2))));
        } else if (e.key === ']' || e.key === '+' || e.key === '=') {
          e.preventDefault();
          setZoom((z) => Math.min(3.5, Number((z + 0.2).toFixed(2))));
        } else if (e.key === '0') {
          setZoom(1);
          setPan({ x: 0, y: 0 });
        } else if (e.key === '?') {
          setTemplatesOpen(false);
          setExportOpen(false);
          setShortcutsOpen((o) => !o);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePanning(false);
    };
    const onBlur = () => {
      setSpacePanning(false);
      panStartRef.current = null;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [undo, redo, sizeDialogOpen, importOpen, savedDrawerOpen]);

  const activeCloth = CLOTH_PRESETS.find((c) => c.id === clothId) ?? CLOTH_PRESETS[0];
  const stitchCount = useMemo(() => countStitches(cells), [cells]);
  const colorCounts = useMemo(() => countPerColor(cells, palette.length), [cells, palette.length]);
  const phys = computePhysicalCm(cols, rows, aidaCount);
  const hours = estimateHours(stitchCount);

  const currentMatrix: DecodedMatrix = useMemo(
    () => ({ rows, cols, palette, cells }),
    [rows, cols, palette, cells],
  );

  const minimapMatrix = useMemo(() => {
    if (minimapTile === '3x1') return tileMatrix(currentMatrix, 3, 1, 1, 0);
    if (minimapTile === '3x3') return tileMatrix(currentMatrix, 3, 3, 1, 1);
    return currentMatrix;
  }, [currentMatrix, minimapTile]);

  const stampMatches = useMemo(() => {
    const tokens = tokenizeSearchQuery(stampQuery);
    return catalog
      .filter((m) => {
        if (tokens.length === 0) return true;
        return matchesAllTokens(
          normalizeSearchText(`${m.index} ${m.titleEn} ${m.titleAr} ${m.origins.join(' ')}`),
          tokens,
        );
      })
      .slice(0, 60);
  }, [catalog, stampQuery]);

  // Native non-passive wheel zoom on Studio canvas
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      setZoom((z) => Math.max(0.4, Math.min(3.5, Number((z + delta).toFixed(2)))));
    };
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, []);

  // Canvas render loop with stitch rulers (every 5 / 10) + selection marquee
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let lastW = 0;
    let lastH = 0;

    const draw = () => {
      const width = Math.max(100, container.clientWidth);
      const height = Math.max(100, container.clientHeight);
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

      if (theme === 'dark') {
        const deskGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.45,
          40,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.72,
        );
        deskGrad.addColorStop(0, '#1B1411');
        deskGrad.addColorStop(1, '#0D0A09');
        ctx.fillStyle = deskGrad;
      } else {
        ctx.fillStyle = '#EAE2D5';
      }
      ctx.fillRect(0, 0, width, height);

      const rulerPad = showGrid ? 22 : 0;
      const baseCell = Math.min(
        (width - 48 - rulerPad) / Math.max(1, cols),
        (height - 48 - rulerPad) / Math.max(1, rows),
      );
      const cellSize = Math.max(4, Math.min(44, baseCell * zoom));
      const gridW = cols * cellSize;
      const gridH = rows * cellSize;
      const ox = (width - gridW + rulerPad) * 0.5 + pan.x;
      const oy = (height - gridH + rulerPad) * 0.5 + pan.y;

      gridGeomRef.current = { ox, oy, cellSize };

      ctx.fillStyle = theme === 'dark' ? 'rgba(0,0,0,0.55)' : 'rgba(27,24,21,0.14)';
      ctx.fillRect(ox + 4, oy + 6, gridW, gridH);

      renderMotifToCanvas(ctx, {
        cells,
        rows,
        cols,
        palette,
        cloth: activeCloth,
        style,
        cellSize,
        offsetX: ox,
        offsetY: oy,
        showGrid,
        showMajorGrid: showGrid,
        completedMask: progressMode ? completedMask : null,
      });

      ctx.strokeStyle = activeCloth.isDark ? 'rgba(247,243,236,0.45)' : 'rgba(27,24,21,0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox, oy, gridW, gridH);

      // Stitch rulers every 5 or 10 stitches
      if (showGrid && cellSize >= 5.5) {
        const step = cellSize >= 12 ? 5 : 10;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillStyle = theme === 'dark' ? '#BCA996' : '#6C6257';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        for (let c = 0; c < cols; c++) {
          const n = c + 1;
          if (n === 1 || n % step === 0 || n === cols) {
            ctx.fillText(String(n), ox + c * cellSize + cellSize * 0.5, oy - 5);
          }
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let r = 0; r < rows; r++) {
          const n = r + 1;
          if (n === 1 || n % step === 0 || n === rows) {
            ctx.fillText(String(n), ox - 6, oy + r * cellSize + cellSize * 0.5);
          }
        }
      }

      // Symmetry axes
      if (showAxes && symmetry !== 'none') {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(168, 32, 42, 0.55)';
        ctx.lineWidth = 1.4;
        if (symmetry === 'h' || symmetry === 'quad' || symmetry === 'oct') {
          const cx = ox + gridW * 0.5;
          ctx.beginPath();
          ctx.moveTo(cx, oy);
          ctx.lineTo(cx, oy + gridH);
          ctx.stroke();
        }
        if (symmetry === 'v' || symmetry === 'quad' || symmetry === 'oct') {
          const cy = oy + gridH * 0.5;
          ctx.beginPath();
          ctx.moveTo(ox, cy);
          ctx.lineTo(ox + gridW, cy);
          ctx.stroke();
        }
        if (symmetry === 'oct' && rows === cols) {
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + gridW, oy + gridH);
          ctx.moveTo(ox + gridW, oy);
          ctx.lineTo(ox, oy + gridH);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Box Selection marquee
      if (selection) {
        const nb = normalizeBox(selection);
        const sx = ox + nb.c0 * cellSize;
        const sy = oy + nb.r0 * cellSize;
        const sw = (nb.c1 - nb.c0 + 1) * cellSize;
        const sh = (nb.r1 - nb.r0 + 1) * cellSize;
        ctx.save();
        ctx.fillStyle = 'rgba(168, 32, 42, 0.08)';
        ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeStyle = '#A8202A';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(sx, sy, sw, sh);
        ctx.restore();
      }

      // Hover preview
      if (hoverCell && tool !== 'pan' && !spacePanning && tool !== 'select') {
        const [hr, hc] = hoverCell;
        if (tool === 'stamp' && stampMatrix) {
          const sm = stampMatrix.mat;
          const sr0 = hr - Math.floor(sm.rows / 2);
          const sc0 = hc - Math.floor(sm.cols / 2);
          ctx.save();
          ctx.globalAlpha = 0.55;
          for (let r = 0; r < sm.rows; r++) {
            for (let c = 0; c < sm.cols; c++) {
              const v = sm.cells[r * sm.cols + c];
              if (v === 0) continue;
              const tr = sr0 + r;
              const tc = sc0 + c;
              if (tr < 0 || tr >= rows || tc < 0 || tc >= cols) continue;
              ctx.fillStyle = sm.palette[v - 1] ?? palette[0];
              ctx.fillRect(ox + tc * cellSize, oy + tr * cellSize, cellSize, cellSize);
            }
          }
          ctx.restore();
        } else {
          const pts = progressMode
            ? [[hr, hc] as [number, number]]
            : getSymmetryPoints(hr, hc, rows, cols, symmetry);
          ctx.strokeStyle =
            tool === 'eraser'
              ? activeCloth.isDark
                ? '#F5EFE6'
                : '#1B1815'
              : palette[activeColorIdx - 1] ?? '#A8202A';
          ctx.lineWidth = 2;
          for (const [pr, pc] of pts) {
            ctx.strokeRect(ox + pc * cellSize + 1, oy + pr * cellSize + 1, cellSize - 2, cellSize - 2);
          }
        }
      }

      ctx.restore();
    };

    draw();
    const obs = new ResizeObserver(() => {
      if (container.clientWidth === lastW && container.clientHeight === lastH) return;
      draw();
    });
    obs.observe(container);
    return () => obs.disconnect();
  }, [cells, rows, cols, palette, activeCloth, style, showGrid, showAxes, symmetry, zoom, pan, hoverCell, tool, stampMatrix, activeColorIdx, progressMode, completedMask, selection, spacePanning, theme]);

  const pointerToCell = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const { ox, oy, cellSize } = gridGeomRef.current;
    const c = Math.floor((x - ox) / cellSize);
    const r = Math.floor((y - oy) / cellSize);
    if (r < 0 || r >= rows || c < 0 || c >= cols) return null;
    return [r, c];
  };

  const floodFill = (base: Uint8Array, startR: number, startC: number, newVal: number): Uint8Array => {
    const target = base[startR * cols + startC];
    if (target === newVal) return base;
    const out = new Uint8Array(base);
    const stack: Array<[number, number]> = [[startR, startC]];
    while (stack.length) {
      const [r, c] = stack.pop()!;
      const idx = r * cols + c;
      if (out[idx] !== target) continue;
      out[idx] = newVal;
      if (r > 0) stack.push([r - 1, c]);
      if (r < rows - 1) stack.push([r + 1, c]);
      if (c > 0) stack.push([r, c - 1]);
      if (c < cols - 1) stack.push([r, c + 1]);
    }
    return out;
  };

  const applyStamp = (base: Uint8Array, hr: number, hc: number): { nextCells: Uint8Array; nextPalette: string[] } => {
    if (!stampMatrix) return { nextCells: base, nextPalette: palette };
    const sm = stampMatrix.mat;
    const nextPalette = [...palette];
    const colorMap = new Map<number, number>();
    sm.palette.forEach((hex, idx) => {
      const existing = nextPalette.findIndex((p) => p.toUpperCase() === hex.toUpperCase());
      if (existing >= 0) colorMap.set(idx + 1, existing + 1);
      else if (nextPalette.length < 12) {
        nextPalette.push(hex);
        colorMap.set(idx + 1, nextPalette.length);
      } else colorMap.set(idx + 1, 1);
    });
    const out = new Uint8Array(base);
    const sr0 = hr - Math.floor(sm.rows / 2);
    const sc0 = hc - Math.floor(sm.cols / 2);
    for (let r = 0; r < sm.rows; r++) {
      for (let c = 0; c < sm.cols; c++) {
        const v = sm.cells[r * sm.cols + c];
        if (v === 0) continue;
        const tr = sr0 + r;
        const tc = sc0 + c;
        if (tr < 0 || tr >= rows || tc < 0 || tc >= cols) continue;
        out[tr * cols + tc] = colorMap.get(v) ?? 1;
      }
    }
    return { nextCells: out, nextPalette };
  };

  // Selection manipulation helpers
  const mutateSelection = (action: 'clear' | 'fliph' | 'flipv' | 'rot90' | 'copy_stamp' | 'move', dr = 0, dc = 0) => {
    if (!selection) return;
    const nb = normalizeBox(selection);
    const bh = nb.r1 - nb.r0 + 1;
    const bw = nb.c1 - nb.c0 + 1;

    if (action === 'copy_stamp') {
      const sub = new Uint8Array(bh * bw);
      for (let r = 0; r < bh; r++) {
        for (let c = 0; c < bw; c++) sub[r * bw + c] = cells[(nb.r0 + r) * cols + (nb.c0 + c)];
      }
      setStampMatrix({ title: 'Selection', mat: trimMatrix({ rows: bh, cols: bw, palette: [...palette], cells: sub }) });
      setTool('stamp');
      setRightTab('stamp');
      setSelection(null);
      showToast(isAr ? 'تم نسخ التحديد إلى الختم' : 'Copied selection to Stamp tool!');
      return;
    }

    const next = new Uint8Array(cells);
    if (action === 'clear') {
      for (let r = nb.r0; r <= nb.r1; r++) {
        for (let c = nb.c0; c <= nb.c1; c++) next[r * cols + c] = 0;
      }
    } else if (action === 'fliph') {
      for (let r = 0; r < bh; r++) {
        for (let c = 0; c < bw; c++) {
          next[(nb.r0 + r) * cols + (nb.c0 + bw - 1 - c)] = cells[(nb.r0 + r) * cols + (nb.c0 + c)];
        }
      }
    } else if (action === 'flipv') {
      for (let r = 0; r < bh; r++) {
        for (let c = 0; c < bw; c++) {
          next[(nb.r0 + bh - 1 - r) * cols + (nb.c0 + c)] = cells[(nb.r0 + r) * cols + (nb.c0 + c)];
        }
      }
    } else if (action === 'rot90') {
      const sub = new Uint8Array(bh * bw);
      for (let r = 0; r < bh; r++) {
        for (let c = 0; c < bw; c++) {
          sub[r * bw + c] = cells[(nb.r0 + r) * cols + (nb.c0 + c)];
          next[(nb.r0 + r) * cols + (nb.c0 + c)] = 0;
        }
      }
      const rot = rotate90CW({ rows: bh, cols: bw, palette: [...palette], cells: sub });
      const centerR = Math.floor((nb.r0 + nb.r1) / 2);
      const centerC = Math.floor((nb.c0 + nb.c1) / 2);
      const nr0 = Math.max(0, Math.min(rows - rot.rows, centerR - Math.floor(rot.rows / 2)));
      const nc0 = Math.max(0, Math.min(cols - rot.cols, centerC - Math.floor(rot.cols / 2)));
      for (let r = 0; r < rot.rows; r++) {
        for (let c = 0; c < rot.cols; c++) {
          if (nr0 + r < rows && nc0 + c < cols) {
            next[(nr0 + r) * cols + (nc0 + c)] = rot.cells[r * rot.cols + c];
          }
        }
      }
      setSelection({
        r0: nr0,
        c0: nc0,
        r1: Math.min(rows - 1, nr0 + rot.rows - 1),
        c1: Math.min(cols - 1, nc0 + rot.cols - 1),
      });
    } else if (action === 'move') {
      const nr0 = nb.r0 + dr;
      const nc0 = nb.c0 + dc;
      if (nr0 < 0 || nr0 + bh > rows || nc0 < 0 || nc0 + bw > cols) return;
      for (let r = nb.r0; r <= nb.r1; r++) {
        for (let c = nb.c0; c <= nb.c1; c++) next[r * cols + c] = 0;
      }
      for (let r = 0; r < bh; r++) {
        for (let c = 0; c < bw; c++) {
          next[(nr0 + r) * cols + (nc0 + c)] = cells[(nb.r0 + r) * cols + (nb.c0 + c)];
        }
      }
      setSelection({ r0: nr0, c0: nc0, r1: nr0 + bh - 1, c1: nc0 + bw - 1 });
    }
    setCells(next);
    pushHistory(next, rows, cols, palette);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawButtonRef.current = e.button;

    if (tool === 'pan' || spacePanning || e.button === 1) {
      panStartRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
      return;
    }

    const cell = pointerToCell(e);
    if (!cell) return;
    const [r, c] = cell;

    if (tool === 'select') {
      isDrawingRef.current = true;
      setSelection({ r0: r, c0: c, r1: r, c1: c });
      return;
    }

    if (progressMode) {
      isDrawingRef.current = true;
      const idx = r * cols + c;
      if (cells[idx] > 0) {
        const nextVal = completedMask[idx] === 1 ? 0 : 1;
        setCompletedMask((prev) => {
          const next = new Uint8Array(prev);
          next[idx] = nextVal;
          return next;
        });
      }
      return;
    }

    const erase = e.button === 2 || tool === 'eraser';
    const paintVal = erase ? 0 : activeColorIdx;

    if (tool === 'eyedropper') {
      const v = cells[r * cols + c];
      if (v > 0) {
        setActiveColorIdx(v);
        setTool('pencil');
        showToast(isAr ? `تم اختيار اللون ${v}` : `Picked thread #${v}`);
      }
      return;
    }

    if (tool === 'replace') {
      const target = cells[r * cols + c];
      if (target === 0 || target === paintVal) return;
      const next = new Uint8Array(cells);
      for (let i = 0; i < next.length; i++) if (next[i] === target) next[i] = paintVal;
      setCells(next);
      pushHistory(next, rows, cols, palette);
      return;
    }

    if (tool === 'fill') {
      const next = floodFill(cells, r, c, paintVal);
      setCells(next);
      pushHistory(next, rows, cols, palette);
      return;
    }

    if (tool === 'stamp' && stampMatrix) {
      const { nextCells, nextPalette } = applyStamp(cells, r, c);
      setCells(nextCells);
      setPalette(nextPalette);
      pushHistory(nextCells, rows, cols, nextPalette);
      showToast(isAr ? 'تم ختم الزخرفة' : `Stamped ${stampMatrix.title}`);
      return;
    }

    isDrawingRef.current = true;
    strokeStartRef.current = [r, c];
    lastPaintedCellRef.current = [r, c];
    strokeBaseCellsRef.current = new Uint8Array(cellsRef.current);

    if (tool === 'pencil' || erase) {
      const next = new Uint8Array(cellsRef.current);
      for (const [pr, pc] of getSymmetryPoints(r, c, rows, cols, symmetry)) {
        next[pr * cols + pc] = paintVal;
      }
      cellsRef.current = next;
      setCells(next);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panStartRef.current) {
      setPan({
        x: panStartRef.current.px + (e.clientX - panStartRef.current.mx),
        y: panStartRef.current.py + (e.clientY - panStartRef.current.my),
      });
      return;
    }

    const cell = pointerToCell(e);
    setHoverCell(cell);
    if (!isDrawingRef.current || !cell) return;
    const [r, c] = cell;

    if (tool === 'select') {
      setSelection((prev) => (prev ? { ...prev, r1: r, c1: c } : null));
      return;
    }

    if (progressMode) {
      const idx = r * cols + c;
      if (cellsRef.current[idx] > 0 && completedMask[idx] === 0) {
        setCompletedMask((prev) => {
          const next = new Uint8Array(prev);
          next[idx] = 1;
          return next;
        });
      }
      return;
    }

    const erase = drawButtonRef.current === 2 || tool === 'eraser';
    const paintVal = erase ? 0 : activeColorIdx;

    if (tool === 'pencil' || erase) {
      const prevCell = lastPaintedCellRef.current ?? [r, c];
      const linePts = bresenhamLine(prevCell[0], prevCell[1], r, c);
      lastPaintedCellRef.current = [r, c];
      const next = new Uint8Array(cellsRef.current);
      for (const [lr, lc] of linePts) {
        for (const [pr, pc] of getSymmetryPoints(lr, lc, rows, cols, symmetry)) {
          next[pr * cols + pc] = paintVal;
        }
      }
      cellsRef.current = next;
      setCells(next);
    } else if ((tool === 'line' || tool === 'rect' || tool === 'diamond') && strokeStartRef.current && strokeBaseCellsRef.current) {
      const [sr, sc] = strokeStartRef.current;
      const next = new Uint8Array(strokeBaseCellsRef.current);
      const rawPts: Array<[number, number]> = [];
      if (tool === 'line') rawPts.push(...bresenhamLine(sr, sc, r, c));
      else if (tool === 'rect') {
        const r0 = Math.min(sr, r), r1 = Math.max(sr, r);
        const c0 = Math.min(sc, c), c1 = Math.max(sc, c);
        for (let cc = c0; cc <= c1; cc++) rawPts.push([r0, cc], [r1, cc]);
        for (let rr = r0; rr <= r1; rr++) rawPts.push([rr, c0], [rr, c1]);
      } else if (tool === 'diamond') {
        const rad = Math.max(Math.abs(r - sr), Math.abs(c - sc));
        for (let i = 0; i <= rad; i++) {
          rawPts.push(
            [sr - rad + i, sc + i],
            [sr + i, sc + rad - i],
            [sr + rad - i, sc - i],
            [sr - i, sc - rad + i],
          );
        }
      }
      for (const [pr0, pc0] of rawPts) {
        if (pr0 < 0 || pr0 >= rows || pc0 < 0 || pc0 >= cols) continue;
        for (const [pr, pc] of getSymmetryPoints(pr0, pc0, rows, cols, symmetry)) {
          next[pr * cols + pc] = paintVal;
        }
      }
      cellsRef.current = next;
      setCells(next);
    }
  };

  const handlePointerUp = () => {
    panStartRef.current = null;
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      strokeStartRef.current = null;
      lastPaintedCellRef.current = null;
      strokeBaseCellsRef.current = null;
      if (!progressMode && tool !== 'select') {
        pushHistory(cellsRef.current, rows, cols, palette);
      }
    }
  };

  const hasAnyStitch = (arr: Uint8Array): boolean => {
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] > 0) return true;
    }
    return false;
  };

  const getContentBounds = (arr: Uint8Array, rCount: number, cCount: number) => {
    let minR = rCount;
    let maxR = -1;
    let minC = cCount;
    let maxC = -1;
    for (let r = 0; r < rCount; r++) {
      for (let c = 0; c < cCount; c++) {
        if (arr[r * cCount + c] > 0) {
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
        }
      }
    }
    return maxR < 0 ? null : { minR, maxR, minC, maxC };
  };

  const handleNudge = (dr: number, dc: number) => {
    if (!hasAnyStitch(cells)) {
      showToast(isAr ? 'اللوحة فارغة' : 'Canvas is empty');
      return;
    }
    const next = shiftMatrix(cells, rows, cols, dr, dc, true);
    setCells(next);
    setCompletedMask((prev) => shiftMatrix(prev, rows, cols, dr, dc, true));
    setSelection(null);
    pushHistory(next, rows, cols, palette);
  };

  const handleAutoCenter = () => {
    const bounds = getContentBounds(cells, rows, cols);
    if (!bounds) {
      showToast(isAr ? 'اللوحة فارغة' : 'Canvas is empty');
      return;
    }
    const bh = bounds.maxR - bounds.minR + 1;
    const bw = bounds.maxC - bounds.minC + 1;
    const dr = Math.floor((rows - bh) / 2) - bounds.minR;
    const dc = Math.floor((cols - bw) / 2) - bounds.minC;
    if (dr === 0 && dc === 0) {
      showToast(isAr ? 'الزخرفة في المنتصف بالفعل' : 'Motif is already centered');
      return;
    }
    const next = centerMatrixContent(cells, rows, cols);
    setCells(next);
    setCompletedMask((prev) => shiftMatrix(prev, rows, cols, dr, dc, false));
    setSelection(null);
    pushHistory(next, rows, cols, palette);
    showToast(isAr ? 'تم توسيط الزخرفة' : 'Centered motif on canvas');
  };

  const handleFlipH = () => {
    const next = flipHorizontal({ rows, cols, palette, cells });
    setCells(next.cells);
    setCompletedMask((prev) => flipHorizontal({ rows, cols, palette, cells: prev }).cells);
    setSelection(null);
    pushHistory(next.cells, rows, cols, palette);
  };

  const handleFlipV = () => {
    const next = flipVertical({ rows, cols, palette, cells });
    setCells(next.cells);
    setCompletedMask((prev) => flipVertical({ rows, cols, palette, cells: prev }).cells);
    setSelection(null);
    pushHistory(next.cells, rows, cols, palette);
  };

  const handleRotate90 = () => {
    const next = rotate90CW({ rows, cols, palette, cells });
    const nextMask = rotate90CW({ rows, cols, palette, cells: completedMask }).cells;
    setRows(next.rows);
    setCols(next.cols);
    setCells(next.cells);
    setCompletedMask(nextMask);
    setSelection(null);
    pushHistory(next.cells, next.rows, next.cols, palette);
  };

  const handleAutoTrim = () => {
    const bounds = getContentBounds(cells, rows, cols);
    if (!bounds) {
      showToast(isAr ? 'اللوحة فارغة — لا يوجد ما يُقصّ' : 'Canvas is empty — nothing to trim');
      return;
    }
    const out = trimMatrix({ rows, cols, palette, cells });
    if (out.rows === rows && out.cols === cols) {
      showToast(isAr ? 'الحواف مشذّبة بالفعل' : 'Borders are already trimmed');
      return;
    }
    const nextMask = new Uint8Array(out.rows * out.cols);
    for (let r = 0; r < out.rows; r++) {
      const srcBase = (r + bounds.minR) * cols + bounds.minC;
      nextMask.set(completedMask.subarray(srcBase, srcBase + out.cols), r * out.cols);
    }
    setRows(out.rows);
    setCols(out.cols);
    setCells(out.cells);
    setCompletedMask(nextMask);
    setSelection(null);
    pushHistory(out.cells, out.rows, out.cols, palette);
    showToast(isAr ? `تم القصّ إلى ${out.cols}×${out.rows}` : `Trimmed canvas to ${out.cols}×${out.rows}`);
  };

  const applyRegionalPalette = (paletteId: string) => {
    const rp = REGIONAL_PALETTES.find((p) => p.id === paletteId && p.id !== 'original');
    if (!rp || rp.colors.length === 0) return;
    const np = palette.map((_, idx) => rp.colors[idx % rp.colors.length]);
    setPalette(np);
    setActiveRegionPaletteId(rp.id);
    pushHistory(cells, rows, cols, np);
    showToast(isAr ? `تم تطبيق لوحة ${rp.shortAr}` : `Harmonized with ${rp.shortEn} palette`);
  };

  const buildCurrentDesign = useCallback((): SavedDesign => {
    const compact = encodeRleMatrix(cells, rows, cols, palette);
    return {
      id: designId,
      titleEn: titleEn.trim() || 'Untitled Motif',
      titleAr: titleAr.trim(),
      updatedAt: Date.now(),
      rows,
      cols,
      palette: [...palette],
      rle: compact.d,
      stitchCount,
    };
  }, [cells, rows, cols, palette, designId, titleEn, titleAr, stitchCount]);

  const handleSaveCurrent = () => {
    onSaveDesign(buildCurrentDesign());
    showToast(isAr ? 'تم حفظ التصميم محلياً' : 'Saved to My Designs');
  };

  const handleDrapeOnThobe = () => {
    const design = buildCurrentDesign();
    onSaveDesign(design);
    if (onSendDesignToThobe) {
      onSendDesignToThobe(design);
    }
    showToast(isAr ? 'تم حفظ التصميم وإرساله إلى القبة في الثوب' : 'Saved & sent to Thobe Qobba!');
  };

  const handleLoadSaved = (d: SavedDesign) => {
    const dec = decodeRleMatrix({ r: d.rows, c: d.cols, p: d.palette, d: d.rle });
    loadSnapshot({ cells: dec.cells, rows: dec.rows, cols: dec.cols, palette: dec.palette }, d.titleEn, d.titleAr, 'none');
    setDesignId(d.id);
    setSavedDrawerOpen(false);
    showToast(isAr ? 'تم فتح التصميم' : `Loaded "${d.titleEn}"`);
  };

  const handleImportImage = async (file: File) => {
    try {
      setImportBusy(true);
      const dec = await convertImageFileToMatrix(file, importWidth, importColors, importThresh);
      loadSnapshot(
        { cells: dec.cells, rows: dec.rows, cols: dec.cols, palette: dec.palette.length ? dec.palette : DEFAULT_PALETTE },
        file.name.replace(/\.[^.]+$/, ''),
        '',
        'none',
      );
      setImportOpen(false);
      showToast(isAr ? 'تم تحويل الصورة إلى مصفوفة' : `Converted image to ${dec.cols}×${dec.rows} matrix!`);
    } catch {
      showToast('Failed to convert image');
    } finally {
      setImportBusy(false);
    }
  };

  const TOOLS: Array<{ id: StudioTool; label: string; icon: React.ComponentType<{ className?: string }>; key?: string }> = [
    { id: 'pencil', label: isAr ? 'قلم' : 'Stitch', icon: Pencil, key: 'B' },
    { id: 'eraser', label: isAr ? 'ممحاة' : 'Erase', icon: Eraser, key: 'E' },
    { id: 'fill', label: isAr ? 'تعبئة' : 'Fill', icon: PaintBucket, key: 'G' },
    { id: 'line', label: isAr ? 'خط' : 'Line', icon: Minus, key: 'L' },
    { id: 'diamond', label: isAr ? 'معين' : 'Diamond', icon: Diamond, key: 'D' },
    { id: 'rect', label: isAr ? 'إطار' : 'Box', icon: Square, key: 'R' },
    { id: 'select', label: isAr ? 'تحديد' : 'Select', icon: SquareDashedMousePointer, key: 'V' },
    { id: 'replace', label: isAr ? 'استبدال' : 'Swap', icon: Replace, key: 'C' },
    { id: 'eyedropper', label: isAr ? 'قطارة' : 'Pick', icon: Pipette, key: 'I' },
    { id: 'stamp', label: isAr ? 'ختم' : 'Stamp', icon: Stamp },
    { id: 'pan', label: isAr ? 'تحريك' : 'Pan', icon: Hand },
  ];

  const renderRightDockContent = () => (
    <>
      <div className="grid grid-cols-2 border-b border-[#E6DDD0] text-xs font-bold">
        <button
          onClick={() => setRightTab('colors')}
          className={`py-2.5 transition ${
            rightTab === 'colors'
              ? 'border-b-2 border-[#A8202A] text-[#A8202A]'
              : 'text-[#6C6257] hover:text-[#1B1815]'
          }`}
        >
          {isAr ? 'الخيوط والألوان' : 'Threads & Colors'}
        </button>
        <button
          onClick={() => setRightTab('stamp')}
          className={`py-2.5 transition ${
            rightTab === 'stamp'
              ? 'border-b-2 border-[#A8202A] text-[#A8202A]'
              : 'text-[#6C6257] hover:text-[#1B1815]'
          }`}
        >
          {isAr ? 'ختم من الأرشيف' : `Stamp (${catalog.length})`}
        </button>
      </div>

      {rightTab === 'colors' ? (
        <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
          {/* Minimap Preview with Repeat Tiling */}
          <div className="overflow-hidden rounded-xl border border-[#E6DDD0]">
            <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-[#F7F3EC] px-2.5 py-1 text-[10px] font-bold text-[#5C5349]">
              <span className="inline-flex items-center gap-1"><Layers className="h-3 w-3 text-[#A8202A]" /> Repeat Preview</span>
              <div className="inline-flex gap-0.5 rounded bg-white p-0.5 font-mono">
                {(['1x1', '3x1', '3x3'] as const).map((tm) => (
                  <button
                    key={tm}
                    onClick={() => setMinimapTile(tm)}
                    className={`rounded px-1.5 py-0.5 ${minimapTile === tm ? 'bg-[#A8202A] text-white' : 'text-[#6C6257]'}`}
                  >
                    {tm}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-32 w-full">
              <MotifCanvas matrix={minimapMatrix} palette={palette} cloth={activeCloth} style="cross" padding={8} />
            </div>
            <div className="flex items-center justify-between border-t border-[#E6DDD0] bg-[#F7F3EC] px-2.5 py-1.5 font-mono text-[10px] text-[#5C5349]">
              <span>{phys.wCm}×{phys.hCm} cm ({aidaCount}ct)</span>
              <span>~{hours}h</span>
              <select
                value={aidaCount}
                onChange={(e) => setAidaCount(Number(e.target.value))}
                className="rounded border border-[#CFC2B0] bg-white px-1 text-[10px]"
              >
                {[11, 14, 16, 18, 28].map((ct) => (
                  <option key={ct} value={ct}>{ct}ct</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'لون القماش' : 'Cloth Fabric'}
            </span>
            <div className="mt-1.5 flex items-center gap-1.5">
              {CLOTH_PRESETS.map((cl) => (
                <button
                  key={cl.id}
                  onClick={() => setClothOverride(cl.id)}
                  title={cl.nameEn}
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    clothId === cl.id ? 'scale-110 border-[#A8202A]' : 'border-[#CFC2B0]'
                  }`}
                  style={{ backgroundColor: cl.bg }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'منسّق ألوان المناطق' : 'Regional Palette Harmonizer'}
              </span>
              {activeRegionPaletteId && (
                <button
                  onClick={() => setActiveRegionPaletteId(null)}
                  className="text-[10px] font-semibold text-[#6C6257] hover:text-[#A8202A]"
                >
                  {isAr ? 'مسح' : 'Clear'}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REGIONAL_PALETTES.filter((rp) => rp.id !== 'original').map((rp) => {
                const isActive = activeRegionPaletteId === rp.id;
                return (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => applyRegionalPalette(rp.id)}
                    title={isAr ? rp.descAr : rp.descEn}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                      isActive
                        ? 'border-[#A8202A] bg-[#F5E5E6] text-[#85161F] shadow-xs'
                        : 'border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A] hover:border-[#A8202A]/60 hover:bg-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-0.5">
                      {rp.colors.slice(0, 4).map((hex, i) => (
                        <span
                          key={i}
                          className="h-2 w-2 rounded-full border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    <span>{isAr ? rp.shortAr : rp.shortEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'ألوان التصميم' : 'Palette Slots'}
              </span>
              {palette.length < 12 && (
                <button
                  onClick={() => {
                    const extra = CURATED_TATREEZ_DMC[palette.length % CURATED_TATREEZ_DMC.length]?.hex ?? '#A8202A';
                    const np = [...palette, extra];
                    setPalette(np);
                    setActiveColorIdx(np.length);
                    setActiveRegionPaletteId(null);
                    pushHistory(cells, rows, cols, np);
                  }}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#A8202A] hover:underline"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {palette.map((hex, i) => {
                const active = activeColorIdx === i + 1;
                const dmc = findClosestDmc(hex);
                return (
                  <div
                    key={i}
                    onClick={() => {
                      setActiveColorIdx(i + 1);
                      if (tool === 'eraser') setTool('pencil');
                    }}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border p-1.5 transition ${
                      active
                        ? 'border-[#A8202A] bg-[#F5E5E6]/60'
                        : 'border-[#E6DDD0] bg-[#FFFDF9] hover:border-[#CFC2B0]'
                    }`}
                  >
                    <input
                      type="color"
                      value={hex}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const np = [...palette];
                        np[i] = e.target.value.toUpperCase();
                        setPalette(np);
                        setActiveRegionPaletteId(null);
                      }}
                      onBlur={() => {
                        pushHistory(cells, rows, cols, palette);
                      }}
                      className="h-7 w-7 shrink-0 cursor-pointer rounded border border-black/15 bg-white p-0"
                    />
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="truncate text-[11px] font-bold text-[#1B1815]">
                        DMC {dmc.code} · {dmc.name}
                      </div>
                      <div className="font-mono text-[10px] text-[#6C6257]">
                        {hex} · {(colorCounts[i] ?? 0).toLocaleString()} {isAr ? 'غرزة' : 'st'}
                      </div>
                    </div>
                    {palette.length > 1 && (
                      <button
                        type="button"
                        title={isAr ? 'حذف اللون' : 'Remove color slot'}
                        aria-label={isAr ? 'حذف اللون' : 'Remove color slot'}
                        onClick={(e) => {
                          e.stopPropagation();
                          const removeIdx = i + 1;
                          const nextPalette = palette.filter((_, pi) => pi !== i);
                          const nextCells = new Uint8Array(cellsRef.current.length);
                          for (let k = 0; k < cellsRef.current.length; k++) {
                            const v = cellsRef.current[k];
                            if (v === removeIdx) nextCells[k] = 0;
                            else if (v > removeIdx) nextCells[k] = v - 1;
                            else nextCells[k] = v;
                          }
                          cellsRef.current = nextCells;
                          setPalette(nextPalette);
                          setCells(nextCells);
                          setActiveColorIdx((cur) => Math.max(1, Math.min(nextPalette.length, cur > removeIdx ? cur - 1 : cur)));
                          setActiveRegionPaletteId(null);
                          pushHistory(nextCells, rows, cols, nextPalette);
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#6C6257] transition hover:bg-red-50 hover:text-red-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'خيوط DMC تقليدية' : 'Quick DMC Floss'}
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {CURATED_TATREEZ_DMC.map((c) => (
                <button
                  key={c.code}
                  title={`DMC ${c.code} ${c.name}`}
                  onClick={() => {
                    const np = [...palette];
                    np[activeColorIdx - 1] = c.hex;
                    setPalette(np);
                    setActiveRegionPaletteId(null);
                    pushHistory(cells, rows, cols, np);
                  }}
                  className="h-5 w-5 rounded border border-black/15 transition hover:scale-125"
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden p-3">
          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C6257]" />
            <input
              value={stampQuery}
              onChange={(e) => setStampQuery(e.target.value)}
              placeholder={isAr ? 'ابحث لختم زخرفة...' : 'Search motif to stamp...'}
              className="w-full rounded-full border border-[#E6DDD0] bg-[#F7F3EC] py-1.5 ps-8 pe-3 text-xs focus:border-[#A8202A] focus:outline-none"
            />
          </div>

          {stampMatrix && (
            <div className="mb-2.5 flex items-center justify-between rounded-xl border border-[#A8202A]/40 bg-[#F5E5E6]/60 px-2.5 py-1.5 text-[11px]">
              <span className="truncate font-semibold text-[#85161F]">
                Active: {stampMatrix.title}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setStampMatrix((s) => (s ? { ...s, mat: rotate90CW(s.mat) } : null))}
                  className="rounded bg-white p-1 text-[#A8202A]"
                  title="Rotate Stamp"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
                <button
                  onClick={() => setStampMatrix((s) => (s ? { ...s, mat: flipHorizontal(s.mat) } : null))}
                  className="rounded bg-white p-1 text-[#A8202A]"
                  title="Flip Stamp"
                >
                  <FlipHorizontal className="h-3 w-3" />
                </button>
                <button onClick={() => setStampMatrix(null)} className="text-[#85161F]">
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          <div className="grid flex-1 grid-cols-2 gap-2 overflow-y-auto pe-1">
            {stampMatches.map((m) => {
              const mat = getDecodedMatrix(m.id);
              const isSelected = stampMatrix?.title === m.titleEn;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    if (!mat) return;
                    setStampMatrix({ title: m.titleEn, mat });
                    setTool('stamp');
                    setProgressMode(false);
                    setMobileDockOpen(false);
                    showToast(isAr ? 'اضغط على اللوحة لختم الزخرفة' : 'Click canvas to stamp!');
                  }}
                  className={`overflow-hidden rounded-xl border text-start transition ${
                    isSelected
                      ? 'border-[#A8202A] ring-2 ring-[#A8202A]/20'
                      : 'border-[#E6DDD0] bg-[#FFFDF9] hover:border-[#A8202A]'
                  }`}
                >
                  <div className="h-20 w-full border-b border-[#EFE8DC]">
                    <MotifCanvas
                      matrix={mat}
                      cloth={theme === 'dark' ? CLOTH_PRESETS[2] : CLOTH_PRESETS[0]}
                      style="cross"
                      padding={6}
                    />
                  </div>
                  <div className="p-1.5">
                    <div className="truncate text-[10px] font-bold text-[#1B1815]">{m.titleEn}</div>
                    <div className="font-mono text-[9px] text-[#6C6257]">{m.cols}×{m.rows}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="flex h-[calc(100dvh-56px-60px-env(safe-area-inset-bottom))] min-h-[440px] flex-col overflow-hidden bg-[#F7F3EC] md:h-[calc(100dvh-64px)] md:min-h-[640px]">
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#E6DDD0] bg-[#FFFDF9] px-2.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:flex-none sm:gap-2">
          <Scissors className="h-4 w-4 shrink-0 text-[#A8202A]" />
          <input
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            className="w-28 min-w-0 flex-1 rounded-lg border border-transparent bg-[#F7F3EC] px-2 py-1 font-serif text-base font-bold text-[#1B1815] focus:border-[#A8202A] focus:bg-white focus:outline-none sm:w-48 sm:flex-none sm:px-2.5"
          />
          <button
            onClick={() => {
              setPendingRows(rows);
              setPendingCols(cols);
              setSizeDialogOpen(true);
            }}
            className="rounded-lg border border-[#E6DDD0] bg-[#F7F3EC] px-2 py-1 font-mono text-xs font-semibold text-[#4A423A] hover:border-[#A8202A]"
          >
            {cols}×{rows}
          </button>

          {/* Starter Templates Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setExportOpen(false);
                setShortcutsOpen(false);
                setTemplatesOpen((o) => !o);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 text-xs font-semibold text-[#4A423A] hover:border-[#A8202A]"
            >
              <LayoutTemplate className="h-3.5 w-3.5 text-[#C49238]" />
              <span className="hidden lg:inline">{isAr ? 'قوالب' : 'Templates'}</span>
            </button>
            {templatesOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setTemplatesOpen(false)} />
                <div className="absolute start-0 top-10 z-30 w-52 space-y-1 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-2 text-xs font-medium shadow-xl">
                <button
                  onClick={() => {
                    loadSnapshot({ cells: new Uint8Array(33 * 33), rows: 33, cols: 33, palette: [...DEFAULT_PALETTE] }, 'Blank Motif', 'زخرفة جديدة', 'quad');
                    setTemplatesOpen(false);
                  }}
                  className="block w-full rounded-lg px-3 py-1.5 text-start hover:bg-[#F5E5E6]"
                >
                  Blank Canvas (33×33)
                </button>
                <button
                  onClick={() => {
                    loadSnapshot(makeStarterStar(), 'Star of Palestine', 'نجمة فلسطين', 'quad');
                    setTemplatesOpen(false);
                  }}
                  className="block w-full rounded-lg px-3 py-1.5 text-start hover:bg-[#F5E5E6]"
                >
                  Star of Palestine (29×29)
                </button>
                <button
                  onClick={() => {
                    loadSnapshot(makeRamallahBorder(), 'Ramallah Border', 'حاشية رام الله', 'h');
                    setTemplatesOpen(false);
                  }}
                  className="block w-full rounded-lg px-3 py-1.5 text-start hover:bg-[#F5E5E6]"
                >
                  Ramallah Border (49×19)
                </button>
                <button
                  onClick={() => {
                    loadSnapshot(makeQamarTemplate(), 'Qamar Medallion', 'ميدالية القمر', 'oct');
                    setTemplatesOpen(false);
                  }}
                  className="block w-full rounded-lg px-3 py-1.5 text-start hover:bg-[#F5E5E6]"
                >
                  8-Point Qamar (35×35)
                </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={undo} disabled={histIdx <= 0} title="Undo (Ctrl+Z)" className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] disabled:opacity-35 hover:border-[#A8202A]">
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={redo} disabled={histIdx >= history.length - 1} title="Redo (Ctrl+Y)" className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] disabled:opacity-35 hover:border-[#A8202A]">
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          {/* Keyboard Shortcuts Cheat-Sheet Popover (desktop only) */}
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => {
                setTemplatesOpen(false);
                setExportOpen(false);
                setShortcutsOpen((o) => !o);
              }}
              aria-label={isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
              title={isAr ? 'اختصارات لوحة المفاتيح (?)' : 'Keyboard shortcuts (?)'}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                shortcutsOpen
                  ? 'border-[#A8202A] bg-[#F5E5E6] text-[#A8202A]'
                  : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A] hover:text-[#A8202A]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            {shortcutsOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setShortcutsOpen(false)} />
                <div className="absolute end-0 top-10 z-30 w-72 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-3.5 text-xs shadow-xl">
                  <div className="mb-2.5 flex items-center justify-between border-b border-[#EFE8DC] pb-2">
                    <span className="font-serif text-sm font-bold text-[#1B1815]">
                      {isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard Shortcuts'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShortcutsOpen(false)}
                      className="rounded p-0.5 text-[#6C6257] hover:bg-[#EFE8DC]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-3 text-[11px]">
                    <div>
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                        {isAr ? 'الأدوات' : 'Drawing Tools'}
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                        {[
                          { k: 'B', label: isAr ? 'قلم الغرزة' : 'Pencil' },
                          { k: 'E', label: isAr ? 'ممحاة' : 'Eraser' },
                          { k: 'G', label: isAr ? 'تعبئة' : 'Flood Fill' },
                          { k: 'I', label: isAr ? 'قطارة' : 'Eyedropper' },
                          { k: 'V', label: isAr ? 'تحديد مربع' : 'Box Select' },
                          { k: 'L', label: isAr ? 'خط' : 'Line' },
                          { k: 'D', label: isAr ? 'معيّن' : 'Diamond' },
                          { k: 'R', label: isAr ? 'إطار' : 'Rectangle' },
                          { k: 'C', label: isAr ? 'استبدال لون' : 'Swap Color' },
                        ].map((item) => (
                          <div key={item.k} className="flex items-center justify-between gap-1 text-[#4A423A]">
                            <span>{item.label}</span>
                            <kbd className="rounded border border-[#D8CCB9] bg-[#F7F3EC] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1B1815]">
                              {item.k}
                            </kbd>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="border-t border-[#EFE8DC] pt-2">
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                        {isAr ? 'التنقّل والتراجع' : 'Navigation & History'}
                      </div>
                      <div className="space-y-1 text-[#4A423A]">
                        {[
                          { k: 'Space', label: isAr ? 'تحريك اللوحة (ضغط مستمر)' : 'Pan Canvas (hold)' },
                          { k: '[ / ] or - / +', label: isAr ? 'تصغير / تكبير' : 'Zoom Out / In' },
                          { k: '0', label: isAr ? 'ملاءمة الشاشة' : 'Fit & Reset View' },
                          { k: 'Ctrl+Z', label: isAr ? 'تراجع' : 'Undo' },
                          { k: 'Ctrl+Y', label: isAr ? 'إعادة (أو Ctrl+Shift+Z)' : 'Redo (or Ctrl+Shift+Z)' },
                          { k: 'Esc', label: isAr ? 'إلغاء التحديد / إغلاق' : 'Deselect / Close' },
                          { k: '?', label: isAr ? 'هذه القائمة' : 'Toggle this guide' },
                        ].map((item) => (
                          <div key={item.k} className="flex items-center justify-between gap-2">
                            <span>{item.label}</span>
                            <kbd className="shrink-0 rounded border border-[#D8CCB9] bg-[#F7F3EC] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1B1815]">
                              {item.k}
                            </kbd>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <button onClick={() => setImportOpen(true)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 text-xs font-semibold text-[#1B1815] hover:border-[#A8202A] hover:text-[#A8202A]">
            <ImageIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isAr ? 'صورة←مصفوفة' : 'Image→Grid'}</span>
          </button>

          <button onClick={() => setSavedDrawerOpen(true)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 text-xs font-semibold text-[#1B1815] hover:border-[#A8202A]">
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="font-mono text-[10px] text-[#A8202A]">{savedDesigns.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileDockOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#A8202A]/45 bg-[#F5E5E6] px-2.5 text-xs font-semibold text-[#85161F] md:hidden"
          >
            <span
              className="h-3 w-3 shrink-0 rounded-full border border-black/20"
              style={{ backgroundColor: palette[activeColorIdx - 1] ?? '#A8202A' }}
            />
            <Palette className="h-3.5 w-3.5 text-[#A8202A]" />
            <span>{isAr ? 'الألوان' : 'Colors'}</span>
          </button>

          {onSendDesignToThobe && (
            <button
              type="button"
              onClick={handleDrapeOnThobe}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#C49238]/60 bg-[#1F3654] px-2.5 text-xs font-semibold text-[#FFFDF9] shadow-xs transition hover:bg-[#17283F] sm:px-3"
              title={isAr ? 'يحفظ التصميم ويعرضه مباشرة على قبة الثوب' : 'Save design & drape directly onto the Thobe Qobba'}
            >
              <Shirt className="h-3.5 w-3.5 text-[#E8C87A]" />
              <span className="hidden lg:inline">{isAr ? 'اعرض على الثوب' : 'Drape on Thobe'}</span>
            </button>
          )}

          <button onClick={handleSaveCurrent} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#4A5D3F] px-3 text-xs font-semibold text-white hover:bg-[#3A4A31]">
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isAr ? 'حفظ' : 'Save'}</span>
          </button>

          <div className="relative">
            <button
              onClick={() => {
                setTemplatesOpen(false);
                setShortcutsOpen(false);
                setExportOpen((o) => !o);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#A8202A] px-3 text-xs font-semibold text-white hover:bg-[#85161F]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isAr ? 'تصدير' : 'Export'}</span>
            </button>
            {exportOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setExportOpen(false)} />
                <div className="absolute end-0 top-10 z-30 w-48 space-y-1 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-2 text-xs font-medium shadow-xl">
                {[
                  { label: 'JSON 2D Matrix', fn: () => exportMatrixJSON(titleEn, titleAr, currentMatrix, palette) },
                  { label: 'CSV Matrix', fn: () => exportMatrixCSV(titleEn, currentMatrix) },
                  { label: 'PNG (High-Res)', fn: () => exportCanvasPNG(titleEn, currentMatrix, palette, activeCloth, style, false) },
                  { label: 'PNG (Transparent)', fn: () => exportCanvasPNG(titleEn, currentMatrix, palette, activeCloth, style, true) },
                  { label: 'SVG Vector', fn: () => exportPatternSVG(titleEn, currentMatrix, palette, activeCloth, style) },
                  { label: '.OXS Chart XML', fn: () => exportPatternOXS(titleEn, currentMatrix, palette) },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => {
                      opt.fn();
                      setExportOpen(false);
                    }}
                    className="block w-full rounded-lg px-3 py-1.5 text-start hover:bg-[#F5E5E6] hover:text-[#85161F]"
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  onClick={() => {
                    openPrintableChart(titleEn, titleAr, currentMatrix, palette, aidaCount);
                    setExportOpen(false);
                  }}
                  className="flex w-full items-center gap-1.5 rounded-lg bg-[#1B1815] px-3 py-1.5 text-white hover:bg-[#A8202A]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print DMC Chart
                </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Toolbelt */}
        <aside className="no-scrollbar flex w-[52px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-e border-[#E6DDD0] bg-[#FFFDF9] py-2 sm:w-[74px] sm:py-2.5">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = tool === t.id && !progressMode;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTool(t.id);
                  setProgressMode(false);
                  if (t.id === 'stamp') {
                    setRightTab('stamp');
                    if (window.innerWidth < 768) setMobileDockOpen(true);
                  }
                }}
                title={`${t.label}${t.key ? ` (${t.key})` : ''}`}
                className={`flex w-10 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[8.5px] font-semibold transition sm:w-14 sm:text-[9px] ${
                  active ? 'bg-[#A8202A] text-white shadow-xs' : 'text-[#5C5349] hover:bg-[#EFE8DC] hover:text-[#1B1815]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-full truncate px-0.5">{t.label}</span>
              </button>
            );
          })}

          <div className="my-1.5 h-px w-7 bg-[#E6DDD0] sm:w-8" />

          <button
            onClick={() => setProgressMode((p) => !p)}
            title="Check off completed stitches as you embroider"
            className={`flex w-10 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[8.5px] font-semibold transition sm:w-14 sm:text-[9px] ${
              progressMode ? 'bg-[#4A5D3F] text-white' : 'text-[#4A5D3F] hover:bg-[#E9EEE6]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{isAr ? 'تتبّع' : 'Track'}</span>
          </button>

          <button
            onClick={() => {
              const cleared = new Uint8Array(rows * cols);
              setCells(cleared);
              setCompletedMask(new Uint8Array(rows * cols));
              setSelection(null);
              pushHistory(cleared, rows, cols, palette);
            }}
            title="Clear Canvas"
            className="mt-auto flex h-8 w-8 items-center justify-center rounded-lg text-[#9E2A2B] hover:bg-[#F5E5E6]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </aside>

        {/* Center Canvas Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="no-scrollbar flex flex-nowrap items-center justify-between gap-2 overflow-x-auto border-b border-[#E6DDD0] bg-[#F7F3EC] px-2.5 py-1.5 text-xs sm:flex-wrap sm:overflow-visible sm:px-3">
            <div className="flex shrink-0 items-center gap-1">
              <span className="me-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'التناظر:' : 'Mirror:'}
              </span>
              {(
                [
                  { id: 'none', label: '1×' },
                  { id: 'h', label: '↔ H' },
                  { id: 'v', label: '↕ V' },
                  { id: 'quad', label: '✛ 4-Way' },
                  { id: 'oct', label: '✳ 8-Way' },
                ] as Array<{ id: SymmetryMode; label: string }>
              ).map((m) => {
                const disabledOct = m.id === 'oct' && rows !== cols;
                return (
                  <button
                    key={m.id}
                    disabled={disabledOct}
                    title={
                      disabledOct
                        ? isAr
                          ? 'يتطلب لوحة مربعة (صفوف = أعمدة)'
                          : 'Requires a square canvas (rows = cols)'
                        : undefined
                    }
                    onClick={() => setSymmetry(m.id)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      disabledOct
                        ? 'cursor-not-allowed border border-[#E6DDD0] bg-[#EFE8DC]/50 text-[#8A7E70] opacity-45'
                        : symmetry === m.id
                          ? 'bg-[#A8202A] text-white'
                          : 'border border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349] hover:border-[#A8202A]/50'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
              {symmetry !== 'none' && (
                <button
                  onClick={() => setShowAxes((a) => !a)}
                  className={`ms-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    showAxes ? 'bg-[#F5E5E6] text-[#A8202A]' : 'text-[#6C6257]'
                  }`}
                >
                  {isAr ? 'المحاور' : 'Axes'}
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#FFFDF9] p-0.5 text-[10px] font-semibold">
                {(['cross', 'block', 'symbol', 'bw'] as MatrixRenderStyle[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStyle(s)}
                    className={`rounded-full px-2 py-0.5 capitalize ${
                      style === s ? 'bg-[#1B1815] text-white' : 'text-[#5C5349]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setShowGrid((g) => !g)}
                title="Toggle Grid & Rulers"
                className={`flex h-6 w-6 items-center justify-center rounded border ${
                  showGrid ? 'border-[#A8202A] bg-[#F5E5E6] text-[#A8202A]' : 'border-[#E6DDD0] bg-white text-[#6C6257]'
                }`}
              >
                <Grid className="h-3 w-3" />
              </button>

              <div className="flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-1.5 py-0.5">
                <button onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.2).toFixed(1))))}><ZoomOut className="h-3 w-3" /></button>
                <span className="w-9 text-center font-mono text-[10px] font-semibold">{Math.round(zoom * 100)}%</span>
                <button onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.2).toFixed(1))))}><ZoomIn className="h-3 w-3" /></button>
                <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="ms-0.5 text-[10px] font-semibold text-[#A8202A]">Fit</button>
              </div>
            </div>
          </div>

          {/* Whole-Canvas Transform Quick Bar */}
          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-[#E6DDD0] bg-[#FFFDF9]/90 px-2.5 py-1.5 text-[11px] sm:flex-wrap sm:overflow-visible sm:px-3">
            <span className="me-0.5 shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'تحويل:' : 'Transform:'}
            </span>

            <div dir="ltr" className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5">
              <button
                type="button"
                onClick={() => handleNudge(-1, 0)}
                title={isAr ? 'إزاحة للأعلى' : 'Nudge Up'}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#4A423A] transition hover:bg-white hover:text-[#A8202A]"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleNudge(1, 0)}
                title={isAr ? 'إزاحة للأسفل' : 'Nudge Down'}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#4A423A] transition hover:bg-white hover:text-[#A8202A]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleNudge(0, -1)}
                title={isAr ? 'إزاحة لليسار' : 'Nudge Left'}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#4A423A] transition hover:bg-white hover:text-[#A8202A]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleNudge(0, 1)}
                title={isAr ? 'إزاحة لليمين' : 'Nudge Right'}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#4A423A] transition hover:bg-white hover:text-[#A8202A]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAutoCenter}
              title={isAr ? 'توسيط الزخرفة في اللوحة' : 'Auto-Center motif on canvas'}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
            >
              <Crosshair className="h-3 w-3" />
              <span>{isAr ? 'توسيط' : 'Center'}</span>
            </button>

            <div className="mx-0.5 h-4 w-px shrink-0 bg-[#E6DDD0]" />

            <button
              type="button"
              onClick={handleFlipH}
              title={isAr ? 'قلب أفقي' : 'Flip Horizontal'}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
            >
              <FlipHorizontal className="h-3 w-3" />
              <span className="hidden sm:inline">{isAr ? 'أفقي' : 'Flip H'}</span>
            </button>

            <button
              type="button"
              onClick={handleFlipV}
              title={isAr ? 'قلب عمودي' : 'Flip Vertical'}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
            >
              <FlipVertical className="h-3 w-3" />
              <span className="hidden sm:inline">{isAr ? 'عمودي' : 'Flip V'}</span>
            </button>

            <button
              type="button"
              onClick={handleRotate90}
              title={isAr ? 'تدوير 90° مع عقارب الساعة' : 'Rotate 90° Clockwise'}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
            >
              <RotateCw className="h-3 w-3" />
              <span className="hidden sm:inline">{isAr ? 'تدوير 90°' : 'Rotate 90°'}</span>
            </button>

            <button
              type="button"
              onClick={handleAutoTrim}
              title={isAr ? 'قصّ الحواف الفارغة تلقائياً' : 'Auto-Trim empty margins around motif'}
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 font-semibold transition ${
                stitchCount === 0
                  ? 'border-[#E6DDD0] bg-[#F7F3EC] text-[#9C9184]'
                  : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A] hover:text-[#A8202A]'
              }`}
            >
              <Crop className="h-3 w-3" />
              <span>{isAr ? 'قصّ الحواف' : 'Auto-Trim'}</span>
            </button>
          </div>

          <div
            ref={containerRef}
            className="relative flex-1 overflow-hidden"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={(e) => {
                setHoverCell(null);
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
                  handlePointerUp();
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              className={`absolute inset-0 block h-full w-full touch-none ${
                tool === 'pan' || spacePanning ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
              }`}
            />

            {/* Floating Selection Action Bar */}
            {selection && (
              <div className="absolute left-1/2 top-3 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-2xl border border-[#A8202A]/30 bg-[#FFFDF9]/95 px-2.5 py-1.5 text-[11px] font-semibold shadow-lg backdrop-blur-xs sm:rounded-full">
                <span className="me-1 font-mono text-[10px] text-[#A8202A]">
                  {Math.abs(selection.c1 - selection.c0) + 1}×{Math.abs(selection.r1 - selection.r0) + 1}
                </span>
                <button onClick={() => mutateSelection('move', -1, 0)} className="rounded p-1 hover:bg-[#EFE8DC]" title="Move Up"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button onClick={() => mutateSelection('move', 1, 0)} className="rounded p-1 hover:bg-[#EFE8DC]" title="Move Down"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button onClick={() => mutateSelection('move', 0, -1)} className="rounded p-1 hover:bg-[#EFE8DC]" title="Move Left"><ArrowLeft className="h-3.5 w-3.5" /></button>
                <button onClick={() => mutateSelection('move', 0, 1)} className="rounded p-1 hover:bg-[#EFE8DC]" title="Move Right"><ArrowRight className="h-3.5 w-3.5" /></button>
                <div className="mx-1 h-4 w-px bg-[#E6DDD0]" />
                <button onClick={() => mutateSelection('fliph')} className="rounded p-1 hover:bg-[#EFE8DC]" title="Flip H"><FlipHorizontal className="h-3.5 w-3.5" /></button>
                <button onClick={() => mutateSelection('flipv')} className="rounded p-1 hover:bg-[#EFE8DC]" title="Flip V"><FlipVertical className="h-3.5 w-3.5" /></button>
                <button onClick={() => mutateSelection('rot90')} className="rounded p-1 hover:bg-[#EFE8DC]" title="Rotate 90°"><RotateCw className="h-3.5 w-3.5" /></button>
                <button onClick={() => mutateSelection('copy_stamp')} className="inline-flex items-center gap-1 rounded-full bg-[#A8202A] px-2.5 py-0.5 text-white hover:bg-[#85161F]">
                  <Stamp className="h-3 w-3" /> Stamp
                </button>
                <button onClick={() => mutateSelection('clear')} className="rounded p-1 text-red-700 hover:bg-red-50" title="Clear Area"><Trash2 className="h-3.5 w-3.5" /></button>
                <button onClick={() => setSelection(null)} className="rounded p-1 text-[#6C6257] hover:bg-[#EFE8DC]" title="Deselect"><X className="h-3.5 w-3.5" /></button>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 start-3 flex items-center gap-2 rounded-full border border-[#E6DDD0] bg-[#FFFDF9]/92 px-3 py-1 font-mono text-[11px] font-semibold text-[#1B1815] shadow-sm backdrop-blur-xs">
              <span>{hoverCell ? `R${hoverCell[0] + 1}, C${hoverCell[1] + 1}` : `${cols}×${rows}`}</span>
              <span className="text-[#CFC2B0]">|</span>
              <span>{stitchCount.toLocaleString()} st</span>
              <span className="hidden text-[#CFC2B0] sm:inline">|</span>
              <span className="hidden text-[10px] font-normal text-[#6C6257] sm:inline">Scroll zoom • Space pan</span>
            </div>

            {toast && (
              <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-[#1B1815] px-4 py-1.5 text-xs font-semibold text-[#FFFDF9] shadow-lg">
                {toast}
              </div>
            )}

            {progressMode && (
              <div className="absolute end-3 top-3 rounded-xl border border-[#4A5D3F]/30 bg-[#E9EEE6]/95 px-3 py-1.5 text-[11px] font-semibold text-[#2F3D27] shadow-xs">
                {isAr ? 'وضع التتبع: اضغط على الغرز المكتملة' : 'Tracker Mode: Click/drag completed stitches'}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Right Dock */}
        <aside className="hidden w-72 shrink-0 flex-col border-s border-[#E6DDD0] bg-[#FFFDF9] md:flex lg:w-80">
          {renderRightDockContent()}
        </aside>
      </div>

      {/* Mobile Right Dock Drawer */}
      {mobileDockOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px] md:hidden" onClick={() => setMobileDockOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex h-full w-[min(92vw,340px)] flex-col bg-[#FFFDF9] pb-[env(safe-area-inset-bottom)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DDD0] px-4 py-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1B1815]">
                {isAr ? 'الألوان والأختام' : 'Colors & Stamps'}
              </span>
              <button
                type="button"
                onClick={() => setMobileDockOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderRightDockContent()}
          </div>
        </div>
      )}

      {/* Grid Size Dialog */}
      {sizeDialogOpen && (
        <div role="dialog" aria-modal="true" aria-label={isAr ? 'تغيير حجم الشبكة' : 'Resize Canvas Grid'} className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setSizeDialogOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5 shadow-2xl">
            <h3 className="font-serif text-2xl font-bold text-[#1B1815]">
              {isAr ? 'تغيير حجم الشبكة' : 'Resize Canvas Grid'}
            </h3>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {[21, 29, 39, 51, 65, 81].map((sz) => (
                <button key={sz} onClick={() => { setPendingCols(sz); setPendingRows(sz); }} className="rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-3 py-1 font-mono text-xs hover:border-[#A8202A]">
                  {sz}×{sz}
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-[#5C5349]">
                Columns (Width)
                <input type="number" min={8} max={160} value={pendingCols} onChange={(e) => setPendingCols(Math.max(8, Math.min(160, Number(e.target.value))))} className="mt-1 w-full rounded-lg border border-[#CFC2B0] px-2.5 py-1.5 font-mono text-sm" />
              </label>
              <label className="text-xs font-semibold text-[#5C5349]">
                Rows (Height)
                <input type="number" min={8} max={160} value={pendingRows} onChange={(e) => setPendingRows(Math.max(8, Math.min(160, Number(e.target.value))))} className="mt-1 w-full rounded-lg border border-[#CFC2B0] px-2.5 py-1.5 font-mono text-sm" />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setSizeDialogOpen(false)} className="rounded-full px-4 py-1.5 text-xs font-semibold text-[#6C6257]">Cancel</button>
              <button
                onClick={() => {
                  const next = resizeMatrix(cells, rows, cols, pendingRows, pendingCols, true);
                  setRows(pendingRows);
                  setCols(pendingCols);
                  setCells(next);
                  setCompletedMask(new Uint8Array(pendingRows * pendingCols));
                  setSelection(null);
                  pushHistory(next, pendingRows, pendingCols, palette);
                  setSizeDialogOpen(false);
                }}
                className="rounded-full bg-[#A8202A] px-5 py-1.5 text-xs font-semibold text-white"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image to Matrix Modal */}
      {importOpen && (
        <div role="dialog" aria-modal="true" aria-label={isAr ? 'تحويل صورة إلى مصفوفة تطريز' : 'Image to Tatreez Matrix'} className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setImportOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-serif text-2xl font-bold text-[#1B1815]">
                <Sparkles className="h-5 w-5 text-[#A8202A]" />
                {isAr ? 'تحويل صورة إلى مصفوفة تطريز' : 'Image → Tatreez Matrix'}
              </h3>
              <button onClick={() => setImportOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-1 text-xs text-[#6C6257]">
              Upload any icon, logo, sketch, or embroidery photo and convert it into a clean, quantized, recolorable cross-stitch matrix.
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <label className="block font-semibold text-[#4A423A]">
                Target Width: <span className="font-mono text-[#A8202A]">{importWidth} stitches</span>
                <input type="range" min={16} max={96} value={importWidth} onChange={(e) => setImportWidth(Number(e.target.value))} className="mt-1 w-full accent-[#A8202A]" />
              </label>
              <label className="block font-semibold text-[#4A423A]">
                Max Thread Colors: <span className="font-mono text-[#A8202A]">{importColors}</span>
                <input type="range" min={1} max={8} value={importColors} onChange={(e) => setImportColors(Number(e.target.value))} className="mt-1 w-full accent-[#A8202A]" />
              </label>
              <label className="block font-semibold text-[#4A423A]">
                White Background Cutoff: <span className="font-mono text-[#A8202A]">{importThresh}</span>
                <input type="range" min={180} max={252} value={importThresh} onChange={(e) => setImportThresh(Number(e.target.value))} className="mt-1 w-full accent-[#A8202A]" />
              </label>
              <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CFC2B0] bg-[#F7F3EC] px-6 py-8 text-center transition hover:border-[#A8202A]">
                <ImageIcon className="h-8 w-8 text-[#A8202A]" />
                <span className="mt-2 font-semibold text-[#1B1815]">
                  {importBusy ? 'Converting...' : 'Choose PNG, JPG, or WebP'}
                </span>
                <input type="file" accept="image/*" className="hidden" disabled={importBusy} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImportImage(f); e.target.value = ''; }} />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Saved Designs Drawer */}
      {savedDrawerOpen && (
        <div role="dialog" aria-modal="true" aria-label={isAr ? 'تصاميمي المحفوظة' : 'My Saved Motifs'} className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setSavedDrawerOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-sm flex-col bg-[#FFFDF9] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-3">
              <h3 className="font-serif text-2xl font-bold text-[#1B1815]">
                {isAr ? 'تصاميمي المحفوظة' : 'My Saved Motifs'}
              </h3>
              <button onClick={() => setSavedDrawerOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {savedDesigns.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#6C6257]">
                  No saved designs yet. Create something beautiful and click Save!
                </p>
              ) : (
                savedDesigns.map((d) => {
                  const mat = decodeRleMatrix({ r: d.rows, c: d.cols, p: d.palette, d: d.rle });
                  return (
                    <div key={d.id} className="flex items-center gap-3 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC] p-2.5">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E6DDD0]">
                        <MotifCanvas
                          matrix={mat}
                          cloth={theme === 'dark' ? CLOTH_PRESETS[2] : CLOTH_PRESETS[0]}
                          style="cross"
                          padding={4}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-serif text-base font-bold text-[#1B1815]">{d.titleEn}</div>
                        <div className="font-mono text-[10px] text-[#6C6257]">
                          {d.cols}×{d.rows} • {d.stitchCount} st
                        </div>
                        <div className="mt-1.5 flex gap-2">
                          <button onClick={() => handleLoadSaved(d)} className="text-[11px] font-semibold text-[#A8202A] hover:underline">Open</button>
                          <button onClick={() => onDeleteDesign(d.id)} className="text-[11px] font-semibold text-[#6C6257] hover:text-red-700">Delete</button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
