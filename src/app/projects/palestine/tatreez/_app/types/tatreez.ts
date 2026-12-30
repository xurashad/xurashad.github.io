export type Lang = 'en' | 'ar';

export type TatreezTheme = 'dark' | 'light';

export type ActiveView = 'home' | 'archive' | 'studio' | 'map' | 'thobe' | 'heritage';

export type RenderStyle = 'cross' | 'block' | 'symbol' | 'bw' | 'original';

export type MatrixRenderStyle = Exclude<RenderStyle, 'original'>;

export interface PaletteEntry {
  index: number;
  hex: string;
  dmc: string;
  dmcName: string;
  count: number;
}

export interface MotifMeta {
  id: string;
  index: number;
  slug: string;
  titleEn: string;
  titleAr: string;
  origins: string[];
  originText: string;
  themes: string[];
  colorCount: number;
  reportedColors: number;
  durationCategory: 'quick' | 'medium' | 'long' | string;
  garmentPlacement: string;
  rows: number;
  cols: number;
  stitchCount: number;
  reportedMachineStitches?: number | null;
  extractionMethod: string;
  palette: PaletteEntry[];
  previewPath: string;
  sourceUrl: string;
  driveUrl: string;
  attributionNote: string;
  sourceCollection?: 'tirazain' | 'heritage-books';
  sourceCitation?: string;
  culturalNoteEn?: string;
  culturalNoteAr?: string;
  collectionTags?: string[];
}

export interface CompactMatrix {
  r: number;
  c: number;
  p: string[];
  d: string;
}

export interface DecodedMatrix {
  rows: number;
  cols: number;
  palette: string[];
  cells: Uint8Array; // length = rows * cols, values: 0 = empty, 1..K = palette[val-1]
}

export interface ArchiveTaxonomy {
  totalMotifs: number;
  totalStitches: number;
  themes: Record<string, number>;
  origins: Record<string, number>;
  colorCounts: Record<string, number>;
  durations: Record<string, number>;
  featuredIds: string[];
  methodCounts: Record<string, number>;
}

export interface DmcColor {
  code: string;
  name: string;
  hex: string;
  group?: string;
}

export interface ClothPreset {
  id: string;
  nameEn: string;
  nameAr: string;
  shortEn: string;
  shortAr: string;
  bg: string;
  weave: string;
  hole: string;
  grid: string;
  majorGrid: string;
  isDark: boolean;
}

export interface RegionalPalette {
  id: string;
  nameEn: string;
  nameAr: string;
  shortEn: string;
  shortAr: string;
  descEn: string;
  descAr: string;
  colors: string[]; // ordered thread hexes mapped to indices 1..K
}

export type MotifForm = 'all' | 'medallion' | 'panel' | 'border';

export type StudioTool =
  | 'pencil'
  | 'eraser'
  | 'fill'
  | 'line'
  | 'diamond'
  | 'rect'
  | 'replace'
  | 'eyedropper'
  | 'select'
  | 'stamp'
  | 'pan';

export type SymmetryMode = 'none' | 'h' | 'v' | 'quad' | 'oct';

export interface SavedDesign {
  id: string;
  titleEn: string;
  titleAr: string;
  updatedAt: number;
  rows: number;
  cols: number;
  palette: string[];
  rle: string;
  stitchCount: number;
}

export interface ThobeZoneConfig {
  motifId: string | null;
  customDesignId?: string | null;
  scale: number; // 0.5..2.0
  repeatX: number;
  repeatY: number;
}

export type ThobeZoneKey = 'qobba' | 'banayiq' | 'kom' | 'dail' | 'shinyar';

export type CulturalZoneId =
  | 'all'
  | 'galilee'
  | 'coastal'
  | 'highlands'
  | 'hebron'
  | 'gaza'
  | 'negev';

export interface CulturalZoneInfo {
  id: Exclude<CulturalZoneId, 'all'>;
  nameEn: string;
  nameAr: string;
  color: string;
  tint: string;
  focus: { cx: number; cy: number; zoom: number };
  summaryEn: string;
  summaryAr: string;
}

export interface CulturalLink {
  from: string;
  to: string;
  labelEn: string;
  labelAr: string;
}

export interface RegionInfo {
  slug: string;
  nameEn: string;
  nameAr: string;
  zone: Exclude<CulturalZoneId, 'all'>;
  x: number; // coordinates on Web Mercator historic Palestine SVG viewBox (0 0 520 840)
  y: number;
  lat?: number; // WGS84 latitude
  lon?: number; // WGS84 longitude
  elevationM?: number; // SRTM elevation in meters
  paletteId: string;
  descEn: string;
  descAr: string;
  signatureEn: string;
  signatureAr: string;
  fabricEn: string;
  fabricAr: string;
  techniqueEn: string;
  techniqueAr: string;
  defaultClothId: string;
  thobePresetId: 'ramallah' | 'hebron' | 'bethlehem' | 'gaza' | 'beersheba';
}

export type HeritageSectionId =
  | 'timeline'
  | 'christmas'
  | 'women-dress'
  | 'symbolism'
  | 'craft'
  | 'bibliography';

export interface HeritageArticleSection {
  id: string;
  eyebrowEn: string;
  eyebrowAr: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string[];
  bodyAr: string[];
  highlights?: Array<{ labelEn: string; labelAr: string; textEn: string; textAr: string }>;
  sourceRef?: string;
  relatedOrigins?: string[];
  relatedThemes?: string[];
}

export interface TimelineEra {
  id: string;
  periodEn: string;
  periodAr: string;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  detailEn: string;
  detailAr: string;
  keyMotifs: string[];
  motifIds?: string[];
  accentColor: string;
  sourceRef: string;
}

export interface MotifLoreEntry {
  id: string;
  nameEn: string;
  nameAr: string;
  category: 'nature' | 'celestial' | 'protective' | 'architecture' | 'birds' | 'heritage' | 'christmas';
  meaningEn: string;
  meaningAr: string;
  regions: string[];
  keywords: string[];
  featuredMotifId?: string;
  citation: string;
}

export interface ScholarlySource {
  id: string;
  author: string;
  year: string;
  titleEn: string;
  titleAr: string;
  publisher: string;
  isbn?: string;
  type: 'book' | 'museum' | 'archive' | 'unesco';
  descEn: string;
  descAr: string;
  url?: string;
}

export type DressLifeStage = 'maiden' | 'bride' | 'married' | 'widow' | 'remarrying';

export interface DressCodeScenario {
  regionSlug: string;
  stage: DressLifeStage;
  paletteId: string;
  clothId: string;
  motifId?: string;
  titleEn: string;
  titleAr: string;
  headdressEn: string;
  headdressAr: string;
  colorsNoteEn: string;
  colorsNoteAr: string;
  meaningEn: string;
  meaningAr: string;
  motifsEn: string;
  motifsAr: string;
  sourceRef: string;
}

export interface HeritageQuizQuestion {
  id: string;
  questionEn: string;
  questionAr: string;
  options: Array<{ en: string; ar: string }>;
  correctIndex: number;
  explanationEn: string;
  explanationAr: string;
  sourceRef: string;
}
