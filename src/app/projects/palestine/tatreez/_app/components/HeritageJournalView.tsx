import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  Feather,
  Globe,
  Grid,
  History,
  Info,
  Landmark,
  Layers,
  Library,
  Palette,
  RotateCcw,
  ScrollText,
  Search,
  Shirt,
  Sparkles,
  Star,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ActiveView,
  DecodedMatrix,
  DressCodeScenario,
  DressLifeStage,
  HeritageArticleSection,
  HeritageSectionId,
  Lang,
  MatrixRenderStyle,
  MotifLoreEntry,
  MotifMeta,
  ScholarlySource,
  TatreezTheme,
} from '../types/tatreez';
import {
  CHRISTMAS_TATREEZ_SECTIONS,
  CRAFT_TECHNIQUES,
  DRESS_CODE_SCENARIOS,
  HERITAGE_QUIZ,
  HISTORY_SECTIONS,
  NATURAL_DYES,
  SCHOLARLY_SOURCES,
  TATREEZ_GLOSSARY,
  THOBE_ANATOMY_ZONES,
  TIMELINE_ERAS,
  TRADITIONAL_FABRICS,
  WOMEN_DRESS_SECTIONS,
  type CraftTechniqueEntry,
  type GlossaryCategory,
  type ThobeAnatomyZone,
} from '../data/heritageArticles';
import { MOTIF_LORE_ENTRIES } from '../data/motifLore';
import { getClothById, getPaletteById, resolvePaletteOverride } from '../data/palettes';
import { getRegionLabel, THEME_LABELS } from '../data/regions';
import { matchesAllTokens, normalizeSearchText, tokenizeSearchQuery } from '../utils/search';
import { MotifCanvas } from './MotifCanvas';
import { StitchStudioLab } from './StitchStudioLab';

interface HeritageJournalViewProps {
  lang: Lang;
  theme?: TatreezTheme;
  catalog: MotifMeta[];
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  initialSection?: HeritageSectionId | null;
  initialLoreQuery?: string | null;
  onConsumeInitialSection?: () => void;
  onOpenMotif: (
    motif: MotifMeta,
    paletteId?: string,
    clothId?: string,
    listContext?: MotifMeta[],
  ) => void;
  onFilterByOrigin: (originSlug: string) => void;
  onFilterByTheme: (themeSlug: string) => void;
  onNavigate: (view: ActiveView) => void;
}

const SECTION_TABS: Array<{
  id: HeritageSectionId;
  en: string;
  ar: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'timeline', en: 'History & Timeline', ar: 'التاريخ والخط الزمني', icon: History },
  { id: 'christmas', en: 'Christmas & Bethlehem', ar: 'الميلاد وبيت لحم', icon: Star },
  { id: 'women-dress', en: "Women's Dress Codes", ar: 'رموز أثواب النساء', icon: Shirt },
  { id: 'symbolism', en: 'Motif Symbolism', ar: 'موسوعة الرموز', icon: Sparkles },
  { id: 'craft', en: 'Craft, Dyes & Quiz', ar: 'الحرفة والأصباغ والاختبار', icon: Palette },
  { id: 'bibliography', en: 'Books & Sources', ar: 'المصادر والمراجع', icon: Library },
];

const CHRISTMAS_KEYWORDS = [
  'christmas',
  'bethlehem',
  'beit lahem',
  'malak',
  'nativity',
  'mahd',
  'salam',
  'peace dove',
  'shatweh',
  'ميلاد',
  'بيت لحم',
  'المهد',
  'شطوة',
  'ثوب الملك',
  'حمامة السلام',
];

const DRESS_REGIONS = ['beersheba', 'ramallah', 'bethlehem', 'hebron', 'gaza'] as const;

const LIFE_STAGES: Array<{ id: DressLifeStage; en: string; ar: string }> = [
  { id: 'maiden', en: 'Maiden', ar: 'عازبة' },
  { id: 'bride', en: 'Bride', ar: 'عروس' },
  { id: 'married', en: 'Married', ar: 'متزوجة' },
  { id: 'widow', en: 'Widow', ar: 'أرملة' },
  { id: 'remarrying', en: 'Remarrying', ar: 'زواج ثانٍ' },
];

const LORE_CATEGORIES: Array<{
  id: 'all' | MotifLoreEntry['category'];
  en: string;
  ar: string;
  tone: string;
}> = [
  { id: 'all', en: 'All Symbols', ar: 'كل الرموز', tone: 'bg-[#F0EAE0] text-[#4A423A]' },
  { id: 'nature', en: 'Nature', ar: 'طبيعة', tone: 'bg-[#E9EEE6] text-[#3B5232]' },
  { id: 'celestial', en: 'Celestial', ar: 'سماوية', tone: 'bg-[#E4E9F2] text-[#223656]' },
  { id: 'protective', en: 'Protective', ar: 'حافظة', tone: 'bg-[#F5E5E6] text-[#8E1C28]' },
  { id: 'architecture', en: 'Architecture', ar: 'عمارة', tone: 'bg-[#F2E6D8] text-[#7A4B24]' },
  { id: 'birds', en: 'Birds', ar: 'طيور', tone: 'bg-[#EFE3EC] text-[#6B2654]' },
  { id: 'heritage', en: 'Heritage', ar: 'تراث', tone: 'bg-[#EAE4DB] text-[#4A4035]' },
  { id: 'christmas', en: 'Christmas', ar: 'الميلاد', tone: 'bg-[#F8F0DF] text-[#8A611B]' },
];

const SOURCE_TYPES: Array<{
  id: 'all' | ScholarlySource['type'];
  en: string;
  ar: string;
}> = [
  { id: 'all', en: 'All Sources', ar: 'كل المصادر' },
  { id: 'book', en: 'Books', ar: 'كتب ومراجع' },
  { id: 'museum', en: 'Museums', ar: 'متاحف' },
  { id: 'archive', en: 'Archives & Co-ops', ar: 'أرشيفات وتعاونيات' },
  { id: 'unesco', en: 'UNESCO', ar: 'اليونسكو' },
];

const GLOSSARY_CATEGORIES: Array<{
  id: 'all' | GlossaryCategory;
  en: string;
  ar: string;
  tone: string;
}> = [
  { id: 'all', en: 'All Terms', ar: 'كل المصطلحات', tone: 'bg-[#F0EAE0] text-[#4A423A] border-[#D8CBB8]' },
  { id: 'garment', en: 'Garment', ar: 'أجزاء الثوب', tone: 'bg-[#F5E5E6] text-[#8E1C28] border-[#E6C6C9]' },
  { id: 'technique', en: 'Technique', ar: 'تقنيات', tone: 'bg-[#E4E9F2] text-[#223656] border-[#C9D3E3]' },
  { id: 'motif', en: 'Motif', ar: 'نقوش ورموز', tone: 'bg-[#E9EEE6] text-[#3B5232] border-[#CAD7C4]' },
  { id: 'fabric', en: 'Fabric & Thread', ar: 'أقمشة وخيوط', tone: 'bg-[#F8F0DF] text-[#8A611B] border-[#E3CFA4]' },
  { id: 'heritage', en: 'Heritage', ar: 'تراث وقيم', tone: 'bg-[#EFE3EC] text-[#6B2654] border-[#DEC6D8]' },
];

function getGlossaryCategoryMeta(category: GlossaryCategory, isAr: boolean) {
  const found = GLOSSARY_CATEGORIES.find((c) => c.id === category);
  return {
    label: found ? (isAr ? found.ar : found.en) : category,
    tone: found?.tone ?? 'bg-[#F0EAE0] text-[#4A423A] border-[#D8CBB8]',
  };
}

const ANATOMY_FALLBACK_KEYWORDS: Record<ThobeAnatomyZone['id'], string[]> = {
  qobba: ['qobba', 'chest', 'rosette', 'medallion', 'star', 'صدر', 'قبة'],
  banayiq: ['banayiq', 'side', 'cypress', 'sarwa', 'palm', 'column', 'سرو', 'نخلة'],
  shinyar: ['shinyar', 'panel', 'back', 'orchard', 'tent', 'unity', 'لوحة', 'خيمة'],
  kom: ['kom', 'sleeve', 'border', 'zigzag', 'road', 'branch', 'كم', 'حافة', 'طريق'],
  dail: ['dail', 'hem', 'eyes', 'fish', 'majdalawi', 'border', 'ذيل', 'عيون', 'سمكة'],
  shatweh: ['shatweh', 'headdress', 'coin', 'star', 'moon', 'qamar', 'شطوة', 'قمر', 'نجمة'],
};

const ERA_SEARCH_KEYWORDS: Record<string, string[]> = {
  'canaanite-roots': ['canaanite', 'ishtar', 'eight-pointed', 'cypress', 'zigzag', 'diamond', 'star'],
  'ottoman-golden-age': ['orange blossom', 'qamar', 'moon', 'pasha', 'malak', 'cypress', 'peacock'],
  'nakba-preservation': ['sit fur', 'six-branch', 'key', 'miftah', 'cypress', 'medallion', 'return'],
  'womens-cooperatives': ['bethlehem', 'olive', 'jaffa', 'rosette', 'border', 'wheat'],
  'first-intifada': ['intifada', 'dome of the rock', 'sakhra', 'peace dove', 'dove', 'freedom', 'olive'],
  'unesco-inscription': ['star of bethlehem', 'olive', 'cypress', 'key', 'pomegranate', 'malak'],
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesKeyword(haystack: string, rawKw: string): boolean {
  const kw = normalizeText(rawKw);
  if (!kw) return false;
  if (/^[a-z0-9 ]+$/.test(kw)) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escaped}(?:s|es)?(?:$|\\s)`).test(haystack);
  }
  return haystack.includes(kw);
}

function motifHaystack(motif: MotifMeta): string {
  return normalizeText(
    [
      motif.titleEn,
      motif.titleAr,
      motif.slug,
      motif.garmentPlacement,
      motif.collectionTags?.join(' ') ?? '',
      motif.culturalNoteEn ?? '',
      motif.culturalNoteAr ?? '',
    ].join(' '),
  );
}

function findBestMotifByKeywords(
  catalog: MotifMeta[],
  keywords: string[],
  options?: { preferredOrigins?: string[]; excludeIds?: Set<string> },
): MotifMeta | null {
  const exclude = options?.excludeIds;
  const preferred = options?.preferredOrigins ?? [];
  let best: MotifMeta | null = null;
  let bestScore = 0;

  for (const motif of catalog) {
    if (exclude?.has(motif.id)) continue;
    const titleText = normalizeText(`${motif.titleEn} ${motif.titleAr} ${motif.slug}`);
    const fullText = motifHaystack(motif);
    let score = 0;

    for (const kw of keywords) {
      if (matchesKeyword(fullText, kw)) {
        const titleHit = matchesKeyword(titleText, kw);
        score += kw.length + (titleHit ? 22 : 6);
      }
    }

    if (score > 0) {
      if (preferred.length > 0 && motif.origins.some((o) => preferred.includes(o))) {
        score += 10;
      }
      if (motif.sourceCollection === 'heritage-books') {
        score += 5;
      }
      if (score > bestScore) {
        bestScore = score;
        best = motif;
      }
    }
  }

  return best;
}

function isDirectChristmasMotif(motif: MotifMeta): boolean {
  if (motif.collectionTags?.includes('christmas-bethlehem')) return true;
  const titleText = normalizeText(`${motif.titleEn} ${motif.titleAr} ${motif.slug}`);
  return CHRISTMAS_KEYWORDS.some((kw) => matchesKeyword(titleText, kw));
}

function getCategoryStyle(category: MotifLoreEntry['category']): string {
  return LORE_CATEGORIES.find((c) => c.id === category)?.tone ?? 'bg-[#F0EAE0] text-[#4A423A]';
}

function getCategoryLabel(category: MotifLoreEntry['category'], isAr: boolean): string {
  const item = LORE_CATEGORIES.find((c) => c.id === category);
  return item ? (isAr ? item.ar : item.en) : category;
}

function getSourceTypeMeta(type: ScholarlySource['type'], isAr: boolean) {
  switch (type) {
    case 'book':
      return {
        label: isAr ? 'كتاب مرجعي' : 'Book',
        cls: 'bg-[#F5E5E6] text-[#8E1C28] border-[#E6C6C9]',
        Icon: BookOpen,
      };
    case 'museum':
      return {
        label: isAr ? 'متحف' : 'Museum',
        cls: 'bg-[#E4E9F2] text-[#223656] border-[#C9D3E3]',
        Icon: Landmark,
      };
    case 'archive':
      return {
        label: isAr ? 'أرشيف وتعاونية' : 'Archive & Co-op',
        cls: 'bg-[#E9EEE6] text-[#3B5232] border-[#CAD7C4]',
        Icon: Building2,
      };
    case 'unesco':
      return {
        label: isAr ? 'اليونسكو' : 'UNESCO',
        cls: 'bg-[#F8F0DF] text-[#8A611B] border-[#E3CFA4]',
        Icon: Globe,
      };
  }
}

const EmptyMotifFrame: React.FC<{ isDark?: boolean }> = ({ isDark = false }) => (
  <div
    className={`flex h-full w-full items-center justify-center ${
      isDark ? 'bg-[#1B273A]' : 'bg-[#F2EAE0]'
    }`}
  >
    <svg viewBox="0 0 64 64" className="h-12 w-12 opacity-30">
      <path
        d="M32 8 L56 32 L32 56 L8 32 Z"
        fill="none"
        stroke={isDark ? '#E6D5B8' : '#A8202A'}
        strokeWidth="2"
      />
      <path
        d="M32 18 L46 32 L32 46 L18 32 Z"
        fill="none"
        stroke={isDark ? '#C49238' : '#85161F'}
        strokeWidth="1.5"
      />
      <circle cx="32" cy="32" r="3" fill={isDark ? '#E6D5B8' : '#C49238'} />
    </svg>
  </div>
);

const EditorialArticleCard: React.FC<{
  section: HeritageArticleSection;
  index: number;
  isAr: boolean;
  accent?: 'crimson' | 'gold' | 'olive';
  onFilterByOrigin: (originSlug: string) => void;
  onFilterByTheme: (themeSlug: string) => void;
}> = ({ section, index, isAr, accent = 'crimson', onFilterByOrigin, onFilterByTheme }) => {
  const accentClasses =
    accent === 'gold'
      ? {
          eyebrow: 'text-[#8A611B] bg-[#F8F0DF] border-[#E3CFA4]',
          num: 'text-[#C49238]/65',
          bar: 'bg-[#C49238]',
          highlight: 'border-[#E6D6B3] bg-[#FCF8EE]',
        }
      : accent === 'olive'
        ? {
            eyebrow: 'text-[#3B5232] bg-[#E9EEE6] border-[#CAD7C4]',
            num: 'text-[#4A5D3F]/60',
            bar: 'bg-[#4A5D3F]',
            highlight: 'border-[#D3DFCD] bg-[#F4F7F2]',
          }
        : {
            eyebrow: 'text-[#8E1C28] bg-[#F5E5E6] border-[#E8C9CC]',
            num: 'text-[#A8202A]/55',
            bar: 'bg-[#A8202A]',
            highlight: 'border-[#E8D5C9] bg-[#FCF6F2]',
          };

  const body = isAr ? section.bodyAr : section.bodyEn;

  return (
    <article className="atelier-card relative overflow-hidden rounded-2xl p-6 sm:p-8">
      <div className={`absolute start-0 top-0 h-full w-1 ${accentClasses.bar}`} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${accentClasses.eyebrow}`}
        >
          <ScrollText className="h-3 w-3" />
          <span>{isAr ? section.eyebrowAr : section.eyebrowEn}</span>
        </span>
        <span className={`font-serif text-2xl font-bold leading-none ${accentClasses.num}`}>
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      <h3
        className={`mb-4 text-2xl font-bold leading-snug text-[#1B1815] sm:text-[1.7rem] ${
          isAr ? 'font-arabic' : 'font-serif'
        }`}
      >
        {isAr ? section.titleAr : section.titleEn}
      </h3>

      <div className="space-y-3.5 text-[15px] leading-relaxed text-[#433B33]">
        {body.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>

      {section.highlights && section.highlights.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {section.highlights.map((h, i) => (
            <div key={i} className={`rounded-xl border p-4 ${accentClasses.highlight}`}>
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#1B1815]">
                {isAr ? h.labelAr : h.labelEn}
              </p>
              <p className="text-sm leading-relaxed text-[#524940]">{isAr ? h.textAr : h.textEn}</p>
            </div>
          ))}
        </div>
      )}

      {(section.sourceRef || section.relatedOrigins?.length || section.relatedThemes?.length) && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DDD0] pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {section.relatedOrigins?.map((slug) => {
              const label = getRegionLabel(slug);
              return (
                <button
                  key={slug}
                  onClick={() => onFilterByOrigin(slug)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-2.5 py-1 text-xs font-medium text-[#4A423A] transition hover:border-[#A8202A]/50 hover:bg-[#F5E5E6] hover:text-[#8E1C28]"
                >
                  <Compass className="h-3 w-3 text-[#A8202A]" />
                  <span>{isAr ? label.ar || label.en : label.en}</span>
                </button>
              );
            })}
            {section.relatedThemes?.map((slug) => {
              const t = THEME_LABELS[slug];
              return (
                <button
                  key={slug}
                  onClick={() => onFilterByTheme(slug)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-2.5 py-1 text-xs font-medium text-[#4A423A] transition hover:border-[#4A5D3F]/60 hover:bg-[#E9EEE6] hover:text-[#3B5232]"
                >
                  <Sparkles className="h-3 w-3 text-[#4A5D3F]" />
                  <span>{t ? (isAr ? t.ar : t.en) : slug}</span>
                </button>
              );
            })}
          </div>
          {section.sourceRef && (
            <p className="inline-flex items-center gap-1.5 text-xs italic text-[#6C6257]">
              <BookMarked className="h-3.5 w-3.5 shrink-0 text-[#C49238]" />
              <span>{section.sourceRef}</span>
            </p>
          )}
        </div>
      )}
    </article>
  );
};

const ThobeAnatomySvg: React.FC<{
  activeZone: ThobeAnatomyZone['id'];
  onSelect: (zone: ThobeAnatomyZone['id']) => void;
  isAr: boolean;
  isDark?: boolean;
}> = ({ activeZone, onSelect, isAr, isDark = false }) => {
  const fillFor = (id: ThobeAnatomyZone['id'], base: string) =>
    activeZone === id ? '#A8202A' : base;
  const strokeFor = (id: ThobeAnatomyZone['id']) =>
    activeZone === id ? '#E8BE68' : isDark ? '#9E8D78' : '#7A6C5C';
  const strokeWidthFor = (id: ThobeAnatomyZone['id']) => (activeZone === id ? 2.4 : 1.15);
  const zoneKeyDown = (id: ThobeAnatomyZone['id']) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(id);
    }
  };

  return (
    <svg
      viewBox="0 0 320 390"
      className="mx-auto h-auto w-full max-w-[300px] select-none"
      role="img"
      aria-label={isAr ? 'تشريح الثوب الفلسطيني التفاعلي' : 'Interactive Palestinian thobe anatomy diagram'}
    >
      {/* Subtle aura */}
      <circle cx="160" cy="200" r="142" fill={isDark ? '#2B211C' : '#EFE8DC'} opacity={isDark ? 0.72 : 0.55} />

      {/* Shatweh / Headwear */}
      <g
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'الشطوة' : 'Shatweh headdress'}
        className="cursor-pointer transition-opacity hover:opacity-95 focus:outline-none"
        onClick={() => onSelect('shatweh')}
        onKeyDown={zoneKeyDown('shatweh')}
      >
        <path
          d="M132 58 Q160 12 188 58 L194 74 Q160 66 126 74 Z"
          fill={fillFor('shatweh', '#D9A738')}
          fillOpacity={activeZone === 'shatweh' ? 0.92 : 0.55}
          stroke={strokeFor('shatweh')}
          strokeWidth={strokeWidthFor('shatweh')}
        />
        <rect
          x="130"
          y="46"
          width="60"
          height="14"
          rx="4"
          fill={fillFor('shatweh', '#C49238')}
          fillOpacity={activeZone === 'shatweh' ? 0.95 : 0.75}
          stroke={strokeFor('shatweh')}
          strokeWidth={strokeWidthFor('shatweh')}
        />
        {/* Coin dots */}
        {[138, 147, 156, 165, 174, 182].map((cx) => (
          <circle key={cx} cx={cx} cy="53" r="2.5" fill="#FFFDF9" opacity="0.92" />
        ))}
        <text
          x="160"
          y="22"
          textAnchor="middle"
          fill={isDark ? '#F5EFE6' : '#4A423A'}
          className="text-[10px] font-bold"
        >
          {isAr ? 'الشطوة' : 'Shatweh'}
        </text>
      </g>

      {/* Base Dress Silhouette */}
      <path
        d="M126 88 L88 102 L26 178 L46 218 L94 166 L94 212 L74 352 L246 352 L226 212 L226 166 L274 218 L294 178 L232 102 L194 88 Q160 104 126 88 Z"
        fill={isDark ? '#14100E' : '#23201E'}
        stroke={isDark ? '#7E6A58' : '#4A423A'}
        strokeWidth="1.6"
      />

      {/* Kom (Sleeves) */}
      <g
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'الأكمام' : 'Kom sleeves'}
        className="cursor-pointer focus:outline-none"
        onClick={() => onSelect('kom')}
        onKeyDown={zoneKeyDown('kom')}
      >
        <path
          d="M90 104 L30 178 L48 214 L92 162 L90 132 Z"
          fill={fillFor('kom', '#3B4635')}
          fillOpacity={activeZone === 'kom' ? 0.92 : 0.78}
          stroke={strokeFor('kom')}
          strokeWidth={strokeWidthFor('kom')}
        />
        <path
          d="M230 104 L290 178 L272 214 L228 162 L230 132 Z"
          fill={fillFor('kom', '#3B4635')}
          fillOpacity={activeZone === 'kom' ? 0.92 : 0.78}
          stroke={strokeFor('kom')}
          strokeWidth={strokeWidthFor('kom')}
        />
        {/* Sleeve embroidery bars */}
        <path d="M40 174 L54 198" stroke="#E6D5B8" strokeWidth="2" strokeDasharray="3 3" />
        <path d="M280 174 L266 198" stroke="#E6D5B8" strokeWidth="2" strokeDasharray="3 3" />
      </g>

      {/* Qobba (Chest Panel) */}
      <g
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'القبة (الصدر)' : 'Qobba chest panel'}
        className="cursor-pointer focus:outline-none"
        onClick={() => onSelect('qobba')}
        onKeyDown={zoneKeyDown('qobba')}
      >
        <rect
          x="132"
          y="102"
          width="56"
          height="78"
          rx="3"
          fill={fillFor('qobba', '#8E1C28')}
          fillOpacity={activeZone === 'qobba' ? 0.98 : 0.88}
          stroke={strokeFor('qobba')}
          strokeWidth={strokeWidthFor('qobba')}
        />
        {/* Geometric diamond inside qobba */}
        <path
          d="M160 112 L176 141 L160 170 L144 141 Z"
          fill="none"
          stroke="#F8F0DF"
          strokeWidth="1.6"
        />
        <path
          d="M160 124 L170 141 L160 158 L150 141 Z"
          fill="#C49238"
          opacity="0.88"
        />
      </g>

      {/* Banayiq (Side Panels) */}
      <g
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'البنائق (الجوانب)' : 'Banayiq side panels'}
        className="cursor-pointer focus:outline-none"
        onClick={() => onSelect('banayiq')}
        onKeyDown={zoneKeyDown('banayiq')}
      >
        <path
          d="M98 188 L122 188 L112 326 L80 326 Z"
          fill={fillFor('banayiq', '#6B2632')}
          fillOpacity={activeZone === 'banayiq' ? 0.95 : 0.82}
          stroke={strokeFor('banayiq')}
          strokeWidth={strokeWidthFor('banayiq')}
        />
        <path
          d="M198 188 L222 188 L240 326 L208 326 Z"
          fill={fillFor('banayiq', '#6B2632')}
          fillOpacity={activeZone === 'banayiq' ? 0.95 : 0.82}
          stroke={strokeFor('banayiq')}
          strokeWidth={strokeWidthFor('banayiq')}
        />
        <line x1="104" y1="202" x2="96" y2="314" stroke="#E6D5B8" strokeWidth="1.5" strokeDasharray="4 4" />
        <line x1="216" y1="202" x2="224" y2="314" stroke="#E6D5B8" strokeWidth="1.5" strokeDasharray="4 4" />
      </g>

      {/* Shinyar (Lower Back / Skirt Center Panel) */}
      <g
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'الشنيار (الظهر)' : 'Shinyar back panel'}
        className="cursor-pointer focus:outline-none"
        onClick={() => onSelect('shinyar')}
        onKeyDown={zoneKeyDown('shinyar')}
      >
        <rect
          x="128"
          y="246"
          width="64"
          height="74"
          rx="2"
          fill={fillFor('shinyar', '#223656')}
          fillOpacity={activeZone === 'shinyar' ? 0.95 : 0.84}
          stroke={strokeFor('shinyar')}
          strokeWidth={strokeWidthFor('shinyar')}
        />
        <path
          d="M138 264 L182 264 M138 283 L182 283 M138 302 L182 302"
          stroke="#E6D5B8"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <text
          x="160"
          y="236"
          textAnchor="middle"
          fill="#E6D5B8"
          className="text-[9px] font-semibold"
        >
          {isAr ? 'الشنيار (الظهر)' : 'Shinyar (Back)'}
        </text>
      </g>

      {/* Dail (Hem Border) */}
      <g
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'الذيل (الحاشية)' : 'Dail hem border'}
        className="cursor-pointer focus:outline-none"
        onClick={() => onSelect('dail')}
        onKeyDown={zoneKeyDown('dail')}
      >
        <rect
          x="74"
          y="328"
          width="172"
          height="24"
          rx="2"
          fill={fillFor('dail', '#B5892E')}
          fillOpacity={activeZone === 'dail' ? 0.96 : 0.85}
          stroke={strokeFor('dail')}
          strokeWidth={strokeWidthFor('dail')}
        />
        {[88, 108, 128, 148, 168, 188, 208, 228].map((x) => (
          <path
            key={x}
            d={`M${x} 333 L${x + 6} 340 L${x} 347 L${x - 6} 340 Z`}
            fill="none"
            stroke="#FFFDF9"
            strokeWidth="1.2"
          />
        ))}
      </g>

      {/* Hotspot markers */}
      {[
        { id: 'shatweh' as const, cx: 194, cy: 52 },
        { id: 'qobba' as const, cx: 160, cy: 141 },
        { id: 'kom' as const, cx: 48, cy: 184 },
        { id: 'banayiq' as const, cx: 103, cy: 256 },
        { id: 'shinyar' as const, cx: 160, cy: 283 },
        { id: 'dail' as const, cx: 234, cy: 340 },
      ].map((dot) => {
        const active = activeZone === dot.id;
        return (
          <g
            key={dot.id}
            role="button"
            tabIndex={0}
            aria-label={dot.id}
            className="cursor-pointer focus:outline-none"
            onClick={() => onSelect(dot.id)}
            onKeyDown={zoneKeyDown(dot.id)}
          >
            {active && (
              <circle
                cx={dot.cx}
                cy={dot.cy}
                r="10"
                fill="#C49238"
                opacity="0.35"
                className="animate-pin-pulse"
              />
            )}
            <circle
              cx={dot.cx}
              cy={dot.cy}
              r={active ? 6 : 4.5}
              fill={active ? '#C49238' : '#FFFDF9'}
              stroke="#A8202A"
              strokeWidth="2"
            />
          </g>
        );
      })}
    </svg>
  );
};

const CraftCard: React.FC<{
  item: CraftTechniqueEntry;
  variant: 'dye' | 'fabric' | 'technique';
  isAr: boolean;
}> = ({ item, variant, isAr }) => {
  const details = isAr ? item.detailsAr : item.detailsEn;

  return (
    <div className="atelier-card atelier-card-hover flex h-full flex-col overflow-hidden rounded-2xl">
      {/* Tactile top swatch */}
      {variant === 'dye' && (
        <div
          className="relative flex h-24 items-end justify-between p-4"
          style={{
            background: `linear-gradient(135deg, ${item.hex} 0%, ${item.hex}CC 100%)`,
          }}
        >
          <div className="flex items-center gap-2">
            <span className="h-9 w-9 rounded-full border-2 border-[#FFFDF9]/80 shadow-md" style={{ backgroundColor: item.hex }} />
            <span className="rounded-full bg-[#1B1815]/35 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FFFDF9] backdrop-blur-xs">
              {item.hex}
            </span>
          </div>
          <span className="rounded-full bg-[#FFFDF9]/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FFFDF9] backdrop-blur-xs">
            {isAr ? 'صبغة طبيعية' : 'Natural Dye'}
          </span>
        </div>
      )}

      {variant === 'fabric' && (
        <div
          className="relative flex h-24 items-end justify-between overflow-hidden p-4"
          style={{
            backgroundColor: item.hex,
            backgroundImage:
              item.id === 'majdalawi'
                ? 'repeating-linear-gradient(90deg, rgba(181,31,93,0.7) 0px, rgba(181,31,93,0.7) 4px, transparent 4px, transparent 22px, rgba(29,107,74,0.7) 22px, rgba(29,107,74,0.7) 26px, transparent 26px, transparent 42px, rgba(224,180,34,0.6) 42px, rgba(224,180,34,0.6) 44px, transparent 44px, transparent 60px)'
                : item.id === 'malak-cloth'
                  ? 'repeating-linear-gradient(90deg, rgba(196,146,56,0.45) 0px, rgba(196,146,56,0.45) 3px, transparent 3px, transparent 18px)'
                  : 'repeating-linear-gradient(0deg, rgba(255,253,249,0.08) 0px, rgba(255,253,249,0.08) 1px, transparent 1px, transparent 6px), repeating-linear-gradient(90deg, rgba(27,24,21,0.08) 0px, rgba(27,24,21,0.08) 1px, transparent 1px, transparent 6px)',
          }}
        >
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-xs ${
              item.id === 'rumy-linen'
                ? 'tz-preserve-dark-ink bg-[#1B1815]/12 text-[#1B1815]'
                : 'bg-[#FFFDF9]/20 text-[#FFFDF9]'
            }`}
          >
            {isAr ? 'نسيج تقليدي' : 'Heritage Loom'}
          </span>
        </div>
      )}

      {variant === 'technique' && (
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-[#FAF6F0] px-5 py-3.5">
          <span className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#FFFDF9] shadow-xs"
              style={{ backgroundColor: item.hex }}
            >
              <Feather className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6C6257]">
              {isAr ? 'تقنية تطريز' : 'Stitch Technique'}
            </span>
          </span>
          <svg viewBox="0 0 28 28" className="h-7 w-7 opacity-75">
            <path
              d="M6 6 L22 22 M22 6 L6 22"
              stroke={item.hex}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      <div className="flex flex-1 flex-col p-5">
        <h4 className={`text-lg font-bold text-[#1B1815] ${isAr ? 'font-arabic' : 'font-serif'}`}>
          {isAr ? item.nameAr : item.nameEn}
        </h4>
        <p className="mb-2 text-xs font-medium text-[#8A611B]">
          {isAr ? item.originAr : item.originEn}
        </p>
        <p className="mb-4 text-sm leading-relaxed text-[#4A423A]">
          {isAr ? item.descAr : item.descEn}
        </p>
        <ul className="mt-auto space-y-1.5 border-t border-[#EFE8DC] pt-3">
          {details.map((line, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-[#5B5147]">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.hex }}
              />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export const HeritageJournalView: React.FC<HeritageJournalViewProps> = ({
  lang,
  theme = 'dark',
  catalog,
  getDecodedMatrix,
  initialSection,
  initialLoreQuery,
  onConsumeInitialSection,
  onOpenMotif,
  onFilterByOrigin,
  onFilterByTheme,
  onNavigate,
}) => {
  const isAr = lang === 'ar';
  const isDark = theme === 'dark';
  const defaultClothId = isDark ? 'black' : 'linen';
  const defaultCloth = getClothById(defaultClothId);

  const [activeSection, setActiveSection] = useState<HeritageSectionId>(
    initialSection ?? 'timeline',
  );
  const [activeEraId, setActiveEraId] = useState<string>(TIMELINE_ERAS[0].id);

  // Christmas section state
  const [christmasClothId, setChristmasClothId] = useState<'linen' | 'indigo' | 'black'>('indigo');
  const [christmasStyle, setChristmasStyle] = useState<MatrixRenderStyle>('cross');

  // Women's dress decoder state
  const [selectedRegion, setSelectedRegion] = useState<(typeof DRESS_REGIONS)[number]>('beersheba');
  const [selectedStage, setSelectedStage] = useState<DressLifeStage>('bride');
  const [activeAnatomyZone, setActiveAnatomyZone] = useState<ThobeAnatomyZone['id']>('qobba');

  // Symbolism encyclopedia state
  const [loreSearch, setLoreSearch] = useState(initialLoreQuery ?? '');
  const [loreCategory, setLoreCategory] = useState<'all' | MotifLoreEntry['category']>('all');

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizFinished, setQuizFinished] = useState(false);

  // Bilingual Glossary state
  const [glossarySearch, setGlossarySearch] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState<'all' | GlossaryCategory>('all');
  const [speechSupported] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  );
  const [speakingTermId, setSpeakingTermId] = useState<string | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speechTimerRef = useRef<number | null>(null);

  // Bibliography filter state
  const [sourceTypeFilter, setSourceTypeFilter] = useState<'all' | ScholarlySource['type']>('all');

  // Cache Web Speech voices & handle Chrome voiceschanged reliably
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      voicesRef.current = synth.getVoices();
    };
    loadVoices();
    synth.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', loadVoices);
      if (speechTimerRef.current !== null) {
        window.clearTimeout(speechTimerRef.current);
        speechTimerRef.current = null;
      }
      synth.cancel();
      utteranceRef.current = null;
    };
  }, []);

  // Consume initialSection/initialLoreQuery deep links cleanly (no setState-in-effect)
  useEffect(() => {
    if (initialSection || initialLoreQuery) {
      onConsumeInitialSection?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [initialSection, initialLoreQuery, onConsumeInitialSection]);

  const handleSelectSection = (id: HeritageSectionId) => {
    setActiveSection(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Safe matrix lookup helper
  const getMatrix = (motif: MotifMeta | null): DecodedMatrix | null =>
    motif ? getDecodedMatrix(motif.id) : null;

  // O(1) catalog lookup for curated motif pairings
  const catalogById = useMemo(
    () => new Map(catalog.map((m) => [m.id, m])),
    [catalog],
  );

  // Timeline active era & matched live motifs
  const activeEra = useMemo(
    () => TIMELINE_ERAS.find((e) => e.id === activeEraId) ?? TIMELINE_ERAS[0],
    [activeEraId],
  );

  const eraMotifsMap = useMemo(() => {
    const map: Record<string, MotifMeta[]> = {};
    for (const era of TIMELINE_ERAS) {
      const picked: MotifMeta[] = [];
      const used = new Set<string>();

      for (const id of era.motifIds ?? []) {
        if (picked.length >= 4) break;
        const found = catalogById.get(id);
        if (found && !used.has(found.id)) {
          picked.push(found);
          used.add(found.id);
        }
      }

      if (picked.length < 4) {
        const searchList = [...era.keyMotifs, ...(ERA_SEARCH_KEYWORDS[era.id] ?? [])];
        for (const term of searchList) {
          if (picked.length >= 4) break;
          const hit = findBestMotifByKeywords(catalog, [term], { excludeIds: used });
          if (hit) {
            picked.push(hit);
            used.add(hit.id);
          }
        }
      }

      if (picked.length < 4) {
        for (const m of catalog) {
          if (picked.length >= 4) break;
          if (!used.has(m.id)) {
            picked.push(m);
            used.add(m.id);
          }
        }
      }
      map[era.id] = picked;
    }
    return map;
  }, [catalog, catalogById]);

  // Christmas & Bethlehem live showcase motifs — cohesive heritage-books charts first,
  // followed by well-proportioned Tirazain Bethlehem medallions (skip ultra-thin strips / giant charts)
  const { christmasMotifs, directChristmasCount } = useMemo(() => {
    const direct = catalog.filter(isDirectChristmasMotif);
    const directHeritage = direct.filter((m) => m.sourceCollection === 'heritage-books');
    const directBalancedTirazain = direct.filter((m) => {
      if (m.sourceCollection === 'heritage-books') return false;
      const ratio = m.cols / Math.max(1, m.rows);
      return m.cols <= 60 && m.rows <= 60 && ratio >= 0.5 && ratio <= 2.2;
    });
    const list: MotifMeta[] = [...directHeritage, ...directBalancedTirazain];
    const usedIds = new Set(list.map((m) => m.id));

    if (list.length < 8) {
      const extras = catalog.filter(
        (m) =>
          !usedIds.has(m.id) &&
          m.cols <= 60 &&
          m.rows <= 60 &&
          (m.origins.includes('bethlehem') || m.origins.includes('jerusalem')),
      );
      for (const m of extras) {
        if (list.length >= 8) break;
        list.push(m);
        usedIds.add(m.id);
      }
    }

    return { christmasMotifs: list, directChristmasCount: direct.length };
  }, [catalog]);

  // Women's Dress Code Scenarios helper
  const availableStagesForRegion = useMemo(() => {
    const set = new Set<DressLifeStage>();
    for (const s of DRESS_CODE_SCENARIOS) {
      if (s.regionSlug === selectedRegion) set.add(s.stage);
    }
    return set;
  }, [selectedRegion]);

  // Gracefully fall back if selected stage isn't defined for the newly chosen region
  const effectiveStage: DressLifeStage = availableStagesForRegion.has(selectedStage)
    ? selectedStage
    : availableStagesForRegion.has('married')
      ? 'married'
      : Array.from(availableStagesForRegion)[0] ?? selectedStage;

  const activeScenario: DressCodeScenario | undefined = useMemo(
    () =>
      DRESS_CODE_SCENARIOS.find(
        (s) => s.regionSlug === selectedRegion && s.stage === effectiveStage,
      ) ?? DRESS_CODE_SCENARIOS.find((s) => s.regionSlug === selectedRegion),
    [selectedRegion, effectiveStage],
  );

  const scenarioMotif = useMemo(() => {
    if (!activeScenario || catalog.length === 0) return null;
    if (activeScenario.motifId) {
      const curated = catalogById.get(activeScenario.motifId);
      if (curated) return curated;
    }
    const regionMatches = catalog.filter((m) => m.origins.includes(activeScenario.regionSlug));
    if (regionMatches.length > 0) {
      const kwMatch = findBestMotifByKeywords(regionMatches, [
        activeScenario.regionSlug,
        ...activeScenario.motifsEn
          .split(/[,()]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 3),
      ]);
      return kwMatch ?? regionMatches[0];
    }
    return catalog[0];
  }, [activeScenario, catalog, catalogById]);

  const scenarioCloth = getClothById(activeScenario?.clothId ?? 'linen');
  const scenarioPaletteInfo = useMemo(
    () => (activeScenario?.paletteId ? getPaletteById(activeScenario.paletteId) : undefined),
    [activeScenario],
  );

  // Thobe anatomy examples (3 curated live motifs per zone)
  const anatomyMotifsMap = useMemo(() => {
    const map: Record<string, MotifMeta[]> = {};
    for (const zone of THOBE_ANATOMY_ZONES) {
      const picked: MotifMeta[] = [];
      const used = new Set<string>();

      for (const id of zone.motifIds) {
        if (picked.length >= 3) break;
        const found = catalogById.get(id);
        if (found && !used.has(found.id)) {
          picked.push(found);
          used.add(found.id);
        }
      }

      if (picked.length < 3) {
        const terms = [zone.searchKeyword, ...(ANATOMY_FALLBACK_KEYWORDS[zone.id] ?? [])];
        for (const m of catalog) {
          if (picked.length >= 3) break;
          if (used.has(m.id)) continue;
          const hay = motifHaystack(m);
          if (terms.some((t) => matchesKeyword(hay, t))) {
            picked.push(m);
            used.add(m.id);
          }
        }
      }

      if (picked.length < 3) {
        for (const m of catalog) {
          if (picked.length >= 3) break;
          if (!used.has(m.id)) {
            picked.push(m);
            used.add(m.id);
          }
        }
      }
      map[zone.id] = picked;
    }
    return map;
  }, [catalog, catalogById]);

  const currentAnatomyZone =
    THOBE_ANATOMY_ZONES.find((z) => z.id === activeAnatomyZone) ?? THOBE_ANATOMY_ZONES[0];

  // Motif symbolism matched motifs
  const loreMotifMap = useMemo(() => {
    const map: Record<string, MotifMeta | null> = {};
    for (const entry of MOTIF_LORE_ENTRIES) {
      const curated = entry.featuredMotifId ? catalogById.get(entry.featuredMotifId) : undefined;
      map[entry.id] =
        curated ??
        findBestMotifByKeywords(catalog, entry.keywords, {
          preferredOrigins: entry.regions,
        });
    }
    return map;
  }, [catalog, catalogById]);

  const filteredLore = useMemo(() => {
    const tokens = tokenizeSearchQuery(loreSearch);
    return MOTIF_LORE_ENTRIES.filter((entry) => {
      if (loreCategory !== 'all' && entry.category !== loreCategory) return false;
      if (tokens.length === 0) return true;
      const regionText = entry.regions
        .map((r) => {
          const l = getRegionLabel(r);
          return `${l.en} ${l.ar}`;
        })
        .join(' ');
      const hay = normalizeSearchText(
        [
          entry.nameEn,
          entry.nameAr,
          entry.meaningEn,
          entry.meaningAr,
          entry.keywords.join(' '),
          entry.citation,
          regionText,
        ].join(' '),
      );
      return matchesAllTokens(hay, tokens);
    });
  }, [loreSearch, loreCategory]);

  // Quiz computed stats
  const currentQuestion = HERITAGE_QUIZ[quizIndex];
  const selectedQuizOption = quizAnswers[quizIndex];
  const answeredCount = Object.keys(quizAnswers).length;
  const quizScore = useMemo(
    () =>
      HERITAGE_QUIZ.reduce(
        (acc, q, idx) => (quizAnswers[idx] === q.correctIndex ? acc + 1 : acc),
        0,
      ),
    [quizAnswers],
  );

  const handleSelectQuizOption = (optionIdx: number) => {
    if (quizAnswers[quizIndex] !== undefined) return;
    setQuizAnswers((prev) => ({ ...prev, [quizIndex]: optionIdx }));
  };

  const handleQuizNext = () => {
    if (quizIndex < HERITAGE_QUIZ.length - 1) {
      setQuizIndex((prev) => prev + 1);
    } else {
      setQuizFinished(true);
    }
  };

  const handleQuizReset = () => {
    setQuizAnswers({});
    setQuizIndex(0);
    setQuizFinished(false);
  };

  // Glossary filtered list & reliable Chrome speech synthesis handler
  const filteredGlossary = useMemo(() => {
    const tokens = tokenizeSearchQuery(glossarySearch);
    return TATREEZ_GLOSSARY.filter((entry) => {
      if (glossaryCategory !== 'all' && entry.category !== glossaryCategory) return false;
      if (tokens.length === 0) return true;
      const hay = normalizeSearchText(
        `${entry.termEn} ${entry.termAr} ${entry.phonetic} ${entry.meaningEn} ${entry.meaningAr} ${entry.category}`,
      );
      return matchesAllTokens(hay, tokens);
    });
  }, [glossarySearch, glossaryCategory]);

  const handlePronounceTerm = (id: string, termAr: string) => {
    if (!speechSupported || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (speakingTermId === id) {
      synth.cancel();
      utteranceRef.current = null;
      setSpeakingTermId(null);
      return;
    }
    try {
      synth.cancel();
      setSpeakingTermId(id);
      speechTimerRef.current = window.setTimeout(() => {
        speechTimerRef.current = null;
        const utterance = new SpeechSynthesisUtterance(termAr);
        utterance.lang = 'ar-SA';
        utterance.rate = 0.88;
        const voices = voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices();
        const arVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('ar-ps')) ??
          voices.find((v) => v.lang.toLowerCase().startsWith('ar-jo')) ??
          voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
        if (arVoice) utterance.voice = arVoice;
        utterance.onend = () => {
          utteranceRef.current = null;
          setSpeakingTermId((curr) => (curr === id ? null : curr));
        };
        utterance.onerror = () => {
          utteranceRef.current = null;
          setSpeakingTermId((curr) => (curr === id ? null : curr));
        };
        utteranceRef.current = utterance;
        synth.speak(utterance);
      }, 40);
    } catch {
      utteranceRef.current = null;
      setSpeakingTermId(null);
    }
  };

  // Bibliography filtered list
  const filteredSources = useMemo(
    () =>
      sourceTypeFilter === 'all'
        ? SCHOLARLY_SOURCES
        : SCHOLARLY_SOURCES.filter((s) => s.type === sourceTypeFilter),
    [sourceTypeFilter],
  );

  const arrowFlip = isAr ? 'rotate-180' : '';

  return (
    <div className="min-h-screen pb-16">
      {/* Editorial Hero Header */}
      <section className="relative overflow-hidden border-b border-[#E6DDD0] bg-[#FAF5ED]">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cpath d='M24 6 L42 24 L24 42 L6 24 Z' fill='none' stroke='%23A8202A' stroke-width='1.5'/%3E%3Cpath d='M24 14 L34 24 L24 34 L14 24 Z' fill='%23C49238'/%3E%3C/svg%3E")`,
            backgroundSize: '48px 48px',
          }}
        />
        <div className="relative mx-auto max-w-[1440px] px-3.5 py-6 sm:px-6 sm:py-12 lg:px-8">
          <div className="flex flex-col justify-between gap-5 sm:gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E3CFA4] bg-[#F8F0DF] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A611B]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{isAr ? 'دفتر التراث والموسوعة الثقافية' : 'Cultural Heritage Journal & Encyclopedia'}</span>
              </div>
              <h1
                className={`text-2xl font-bold tracking-tight text-[#1B1815] sm:text-5xl ${
                  isAr ? 'font-arabic leading-[1.2]' : 'font-serif leading-[1.08]'
                }`}
              >
                {isAr
                  ? 'حكاية الغرزة: التاريخ، الميلاد، ورموز الثوب الفلسطيني'
                  : 'Threads of Memory: History, Bethlehem & Living Symbols'}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#524940] sm:text-base">
                {isAr
                  ? 'استكشف عبر ستة فصول تفاعلية تاريخ التطريز الفلسطيني من الجذور الكنعانية حتى إدراجه في اليونسكو، وتراث أزياء الميلاد في بيت لحم، ولغة ألوان النساء، ومعاني ١٨ رمزاً موثّقاً بمراجع علمية.'
                  : 'Journey through six interactive chapters spanning Canaanite roots to UNESCO 2021 inscription, Bethlehem Christmas embroidery, hidden dress codes of Palestinian women, 18 symbolic motifs, natural dyes, and scholarly references.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handleSelectSection('christmas')}
                className="inline-flex items-center gap-2 rounded-full bg-[#6E1624] px-4 py-2.5 text-xs font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#57101C]"
              >
                <Star className="h-3.5 w-3.5 text-[#E5C169]" />
                <span>{isAr ? 'تطريز الميلاد وبيت لحم' : 'Christmas & Bethlehem'}</span>
              </button>
              <button
                onClick={() => onNavigate('archive')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CBB8] bg-[#FFFDF9] px-4 py-2.5 text-xs font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:text-[#A8202A]"
              >
                <span>{isAr ? 'تصفّح الأرشيف الكامل' : 'Explore Archive'}</span>
                <ArrowRight className={`h-3.5 w-3.5 ${arrowFlip}`} />
              </button>
            </div>
          </div>

          {/* Quick Journal Stats */}
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { value: '6', label: isAr ? 'حقب تاريخية' : 'Historical Eras', tone: 'text-[#A8202A]' },
              { value: '18', label: isAr ? 'رمزاً موثّقاً' : 'Motif Archetypes', tone: 'text-[#4A5D3F]' },
              { value: String(SCHOLARLY_SOURCES.length), label: isAr ? 'مرجعاً علمياً' : 'Scholarly Sources', tone: 'text-[#8A611B]' },
              { value: '2021', label: isAr ? 'إدراج اليونسكو' : 'UNESCO Heritage', tone: 'text-[#223656]' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-[#E6DDD0] bg-[#FFFDF9]/85 px-4 py-3 backdrop-blur-xs"
              >
                <div className={`font-serif text-2xl font-bold leading-none ${stat.tone}`}>
                  {stat.value}
                </div>
                <div className="mt-1 text-xs font-medium text-[#6C6257]">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sticky Section Navigation Pill Bar */}
      <div className="sticky top-[56px] z-30 border-b border-[#E6DDD0] bg-[#F7F3EC]/92 backdrop-blur-md sm:top-[64px]">
        <div className="mx-auto max-w-[1440px] px-3 py-2 sm:px-6 sm:py-2.5 lg:px-8">
          <div
            className="no-scrollbar flex snap-x items-center gap-1.5 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label={isAr ? 'أقسام دفتر التراث' : 'Heritage Journal sections'}
          >
            {SECTION_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              const isChristmas = tab.id === 'christmas';
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectSection(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 sm:text-[13px] ${
                    active
                      ? isChristmas
                        ? 'bg-[#6E1624] text-[#FFFDF9] shadow-sm'
                        : 'bg-[#A8202A] text-[#FFFDF9] shadow-sm'
                      : 'border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#C49238]/60 hover:bg-[#FAF4E8] hover:text-[#1B1815]'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active && isChristmas ? 'text-[#E5C169]' : active ? 'text-[#FFFDF9]' : 'text-[#A8202A]'
                    }`}
                  />
                  <span>{isAr ? tab.ar : tab.en}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1440px] px-3.5 pt-6 sm:px-6 sm:pt-10 lg:px-8">
        {/* ============================================================
            1. HISTORY & TIMELINE
        ============================================================ */}
        {activeSection === 'timeline' && (
          <div className="animate-fade-up space-y-8 sm:space-y-10">
            {/* Interactive 6-Era Chronological Timeline */}
            <section className="atelier-card overflow-hidden rounded-2xl p-4 sm:p-8">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#A8202A]">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{isAr ? 'رحلة عبر الزمن' : 'Chronological Journey'}</span>
                  </span>
                  <h2
                    className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                      isAr ? 'font-arabic' : 'font-serif'
                    }`}
                  >
                    {isAr
                      ? 'ست حقب في تاريخ التطريز الفلسطيني'
                      : 'Six Defining Eras of Palestinian Tatreez'}
                  </h2>
                </div>
                <p className="text-xs text-[#6C6257]">
                  {isAr ? 'اضغط على أي حقبة لعرض التفاصيل والزخارف الحية' : 'Select any era to read its full story & inspect live motifs'}
                </p>
              </div>

              {/* Timeline Track */}
              <div className="no-scrollbar relative mb-8 overflow-x-auto pb-2">
                <div className="relative grid min-w-[680px] grid-cols-6 gap-2 pt-3">
                  {/* Connecting line */}
                  <div className="pointer-events-none absolute start-[8%] end-[8%] top-[23px] h-[2px] bg-gradient-to-r from-[#8B5E34] via-[#A8202A] to-[#B5892E] opacity-35" />

                  {TIMELINE_ERAS.map((era, idx) => {
                    const active = era.id === activeEra.id;
                    return (
                      <button
                        key={era.id}
                        onClick={() => setActiveEraId(era.id)}
                        className={`group relative flex flex-col items-center rounded-xl px-2 py-2 text-center transition ${
                          active ? 'bg-[#FAF4E8] ring-1 ring-[#C49238]/60' : 'hover:bg-[#F7F3EC]'
                        }`}
                      >
                        <div className="relative z-10 mb-2.5 flex items-center justify-center">
                          {active && (
                            <span
                              className="absolute h-8 w-8 rounded-full opacity-25"
                              style={{ backgroundColor: era.accentColor }}
                            />
                          )}
                          <span
                            className={`relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#FFFDF9] shadow-sm transition-transform ${
                              active ? 'scale-125' : 'group-hover:scale-110'
                            }`}
                            style={{ backgroundColor: era.accentColor }}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-[#FFFDF9]" />
                          </span>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                          {isAr ? `حقبة ${idx + 1}` : `Era ${idx + 1}`}
                        </span>
                        <span
                          className={`mt-0.5 text-[11px] font-semibold leading-tight ${
                            active ? (isDark ? 'text-[#E8BE68]' : '') : 'text-[#4A423A]'
                          }`}
                          style={active && !isDark ? { color: era.accentColor } : undefined}
                        >
                          {isAr ? era.periodAr : era.periodEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Era Spotlight Card */}
              <div
                key={activeEra.id}
                className="animate-fade-up grid gap-6 rounded-2xl border border-[#E6DDD0] bg-[#FAF6F0] p-5 sm:p-7 lg:grid-cols-12"
              >
                <div className="flex min-w-0 flex-col justify-between lg:col-span-7">
                  <div>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-[#FFFDF9]"
                        style={{ backgroundColor: activeEra.accentColor }}
                      >
                        <span>{isAr ? activeEra.periodAr : activeEra.periodEn}</span>
                      </span>
                    </div>
                    <h3
                      className={`text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                        isAr ? 'font-arabic' : 'font-serif'
                      }`}
                    >
                      {isAr ? activeEra.titleAr : activeEra.titleEn}
                    </h3>
                    <p className="mt-2 text-sm font-medium text-[#6C6257]">
                      {isAr ? activeEra.summaryAr : activeEra.summaryEn}
                    </p>
                    <p className="mt-4 text-[15px] leading-relaxed text-[#3E362F]">
                      {isAr ? activeEra.detailAr : activeEra.detailEn}
                    </p>

                    {/* Key motif pills */}
                    <div className="mt-5">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6C6257]">
                        {isAr ? 'أبرز نقوش الحقبة' : 'Signature Motifs of This Era'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeEra.keyMotifs.map((km) => (
                          <span
                            key={km}
                            className="rounded-full border border-[#D8CBB8] bg-[#FFFDF9] px-3 py-1 text-xs font-semibold text-[#4A423A]"
                          >
                            {km}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <p className="mt-5 flex items-center gap-1.5 border-t border-[#E6DDD0] pt-3.5 text-xs italic text-[#6C6257]">
                    <BookMarked className="h-3.5 w-3.5 shrink-0 text-[#C49238]" />
                    <span>{activeEra.sourceRef}</span>
                  </p>
                </div>

                {/* Live Matched Motifs for Active Era */}
                <div className="min-w-0 lg:col-span-5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#6C6257]">
                      {isAr ? 'نماذج حية من الأرشيف' : 'Live Archive Examples'}
                    </span>
                    <span className="text-[11px] text-[#8A611B]">
                      {isAr ? 'اضغط للمعاينة' : 'Click to inspect'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(eraMotifsMap[activeEra.id] ?? []).map((motif) => {
                      const matrix = getMatrix(motif);
                      const eraList = eraMotifsMap[activeEra.id] ?? [];
                      return (
                        <button
                          key={motif.id}
                          onClick={() => onOpenMotif(motif, undefined, defaultClothId, eraList)}
                          className="group flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] text-start transition hover:border-[#A8202A]/60 hover:shadow-md"
                        >
                          <div className="relative h-28 w-full shrink-0 overflow-hidden border-b border-[#EFE8DC]">
                            {matrix ? (
                              <MotifCanvas
                                matrix={matrix}
                                cloth={defaultCloth}
                                style="cross"
                                padding={8}
                              />
                            ) : (
                              <EmptyMotifFrame isDark={defaultCloth.isDark} />
                            )}
                          </div>
                          <div className="p-2.5">
                            <p className="line-clamp-1 text-xs font-semibold text-[#1B1815] group-hover:text-[#A8202A]">
                              {isAr ? motif.titleAr || motif.titleEn : motif.titleEn}
                            </p>
                            <p className="mt-0.5 text-[10px] text-[#6C6257]">
                              {motif.cols}×{motif.rows} • {motif.stitchCount} {isAr ? 'غرزة' : 'sts'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <div className="tatreez-divider opacity-65" />

            {/* Narrative History Sections */}
            <section className="space-y-6">
              {HISTORY_SECTIONS.map((section, idx) => (
                <EditorialArticleCard
                  key={section.id}
                  section={section}
                  index={idx}
                  isAr={isAr}
                  accent={idx === 2 ? 'gold' : 'crimson'}
                  onFilterByOrigin={onFilterByOrigin}
                  onFilterByTheme={onFilterByTheme}
                />
              ))}
            </section>
          </div>
        )}

        {/* ============================================================
            2. CHRISTMAS & BETHLEHEM TATREEZ
        ============================================================ */}
        {activeSection === 'christmas' && (
          <div className="animate-fade-up space-y-10">
            {/* Regal Burgundy / Gold / Indigo Editorial Hero */}
            <section className="relative overflow-hidden rounded-3xl border border-[#C49238]/40 bg-gradient-to-br from-[#5B1120] via-[#3A162B] to-[#1A263C] px-6 py-10 text-[#FFFDF9] shadow-lg sm:px-10 sm:py-12">
              {/* Subtle geometric 8-pointed star overlay */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.1]"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cpath d='M32 6 L38 26 L58 32 L38 38 L32 58 L26 38 L6 32 L26 26 Z' fill='none' stroke='%23E5C169' stroke-width='1.2'/%3E%3Cpath d='M16 16 L48 48 M48 16 L16 48' stroke='%23E5C169' stroke-width='0.7'/%3E%3C/svg%3E")`,
                  backgroundSize: '64px 64px',
                }}
              />
              <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <div className="max-w-3xl">
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E5C169]/50 bg-[#E5C169]/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#F3D999]">
                    <Star className="h-3.5 w-3.5 fill-[#E5C169] text-[#E5C169]" />
                    <span>
                      {isAr
                        ? 'بيت لحم • بيت جالا • بيت ساحور'
                        : 'Bethlehem • Beit Jala • Beit Sahour'}
                    </span>
                  </div>
                  <h2
                    className={`text-3xl font-bold sm:text-5xl ${
                      isAr ? 'font-arabic leading-[1.2]' : 'font-serif leading-[1.08]'
                    }`}
                  >
                    {isAr
                      ? 'تطريز الميلاد وبيت لحم: بريق القصب الذهبي وثوب الملك'
                      : 'Christmas & Bethlehem Tatreez: Gold Couching & Royal Heritage'}
                  </h2>
                  <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#EFE6D8]/90 sm:text-base">
                    {isAr
                      ? 'في مهد الميلاد وجارتيها بيت جالا وبيت ساحور، ارتقى التطريز الفلسطيني إلى فنّ ملكيّ يُحاكي ضوء الشموع داخل كنيسة المهد؛ حيث تتلألأ نجمة بيت لحم الثمانية وأقواس التحرير بالقصب الذهبي فوق أثواب الملك وسترات التقصيرة المخملية وتاج الشطوة المرصّع بالفضة.'
                      : 'In Bethlehem, Beit Jala, and Beit Sahour, embroidery rose to regal art catching candlelight inside the Church of the Nativity—pairing the eight-pointed Star of Bethlehem, luminous gold qasab Tahriri couching, Thob al-Malak, velvet Taqsireh jackets, and coin-covered Shatweh headdresses.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => onFilterByOrigin('bethlehem')}
                    className="inline-flex items-center gap-2 rounded-full bg-[#D8AA46] px-5 py-2.5 text-xs font-bold text-[#1B1815] shadow-sm transition hover:bg-[#E7BE62]"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>{isAr ? 'استكشف بيت لحم في الأرشيف' : 'Explore Bethlehem in Archive'}</span>
                    <ArrowRight className={`h-3.5 w-3.5 ${arrowFlip}`} />
                  </button>
                  <button
                    onClick={() => onNavigate('thobe')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#FFFDF9]/35 bg-[#FFFDF9]/10 px-4 py-2.5 text-xs font-semibold text-[#FFFDF9] backdrop-blur-xs transition hover:bg-[#FFFDF9]/20"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E5C169]" />
                    <span>{isAr ? 'مصمم الثوب' : 'Open Thobe Designer'}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Live Christmas & Bethlehem Motif Showcase */}
            <section className="atelier-card overflow-hidden rounded-2xl p-6 sm:p-8">
              <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#E6DDD0] pb-5 md:flex-row md:items-center">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A611B]">
                    <Star className="h-3.5 w-3.5 fill-[#C49238] text-[#C49238]" />
                    <span>{isAr ? 'معرض النقوش الحية' : 'Live Stitched Showcase'}</span>
                  </span>
                  <h3
                    className={`mt-1 text-2xl font-bold text-[#1B1815] ${
                      isAr ? 'font-arabic' : 'font-serif'
                    }`}
                  >
                    {isAr ? 'زخارف الميلاد وبيت لحم من الأرشيف' : 'Christmas & Bethlehem Motif Collection'}
                  </h3>
                  <p className="mt-1 text-xs text-[#6C6257]">
                    {directChristmasCount > 0
                      ? isAr
                        ? `يعرض ${christmasMotifs.length} نقشاً حياً (${directChristmasCount} منها مرتبط مباشرة بتراث الميلاد وبيت لحم).`
                        : `Showing ${christmasMotifs.length} live motifs (${directChristmasCount} directly matched to Christmas & Bethlehem heritage).`
                      : isAr
                        ? `يعرض ${christmasMotifs.length} نقشاً من بيت لحم والقدس.`
                        : `Showing ${christmasMotifs.length} live motifs from Bethlehem & Jerusalem.`}
                  </p>
                </div>

                {/* Cloth & Style Switchers */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-1">
                    {(['linen', 'indigo', 'black'] as const).map((cid) => {
                      const cloth = getClothById(cid);
                      const active = christmasClothId === cid;
                      return (
                        <button
                          key={cid}
                          onClick={() => setChristmasClothId(cid)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                            active
                              ? 'bg-[#FFFDF9] text-[#1B1815] shadow-xs'
                              : 'text-[#6C6257] hover:text-[#1B1815]'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-[#1B1815]/20"
                            style={{ backgroundColor: cloth.bg }}
                          />
                          <span>{isAr ? cloth.shortAr : cloth.shortEn}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-1">
                    <button
                      onClick={() => setChristmasStyle('cross')}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        christmasStyle === 'cross'
                          ? 'bg-[#6E1624] text-[#FFFDF9] shadow-xs'
                          : 'text-[#6C6257] hover:text-[#1B1815]'
                      }`}
                    >
                      <span>{isAr ? 'غرزة ×' : 'Stitch ×'}</span>
                    </button>
                    <button
                      onClick={() => setChristmasStyle('block')}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        christmasStyle === 'block'
                          ? 'bg-[#6E1624] text-[#FFFDF9] shadow-xs'
                          : 'text-[#6C6257] hover:text-[#1B1815]'
                      }`}
                    >
                      <Grid className="h-3 w-3" />
                      <span>{isAr ? 'شبكة' : 'Matrix'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {christmasMotifs.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#6C6257]">
                  {isAr ? 'جاري تحميل نقوش بيت لحم...' : 'Loading Bethlehem motifs...'}
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {christmasMotifs.map((motif) => {
                    const matrix = getMatrix(motif);
                    const cloth = getClothById(christmasClothId);
                    const isHeritageBook = motif.sourceCollection === 'heritage-books';
                    const isDirect = isDirectChristmasMotif(motif);

                    return (
                      <button
                        key={motif.id}
                        onClick={() => onOpenMotif(motif, undefined, christmasClothId, christmasMotifs)}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] text-start transition hover:-translate-y-0.5 hover:border-[#C49238] hover:shadow-md"
                      >
                        <div className="relative h-48 w-full overflow-hidden border-b border-[#EFE8DC]">
                          {matrix ? (
                            <MotifCanvas
                              matrix={matrix}
                              cloth={cloth}
                              style={christmasStyle}
                              padding={14}
                            />
                          ) : (
                            <EmptyMotifFrame isDark={cloth.isDark} />
                          )}
                          <div className="pointer-events-none absolute start-2.5 top-2.5 flex flex-wrap gap-1">
                            {isDirect && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#6E1624]/90 px-2.5 py-0.5 text-[10px] font-semibold text-[#F3D999] backdrop-blur-xs">
                                <Star className="h-2.5 w-2.5 fill-[#E5C169] text-[#E5C169]" />
                                <span>{isAr ? 'ميلاد وبيت لحم' : 'Bethlehem'}</span>
                              </span>
                            )}
                            {isHeritageBook && (
                              <span className="rounded-full bg-[#C49238]/90 px-2 py-0.5 text-[10px] font-semibold text-[#1B1815] backdrop-blur-xs">
                                {isAr ? 'مرجع' : 'Heritage'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col p-3.5">
                          <h4 className="line-clamp-1 text-sm font-bold text-[#1B1815] group-hover:text-[#6E1624]">
                            {isAr ? motif.titleAr || motif.titleEn : motif.titleEn}
                          </h4>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#8A611B]">
                            {isAr ? motif.titleEn : motif.titleAr}
                          </p>
                          {(motif.culturalNoteEn || motif.culturalNoteAr) && (
                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#524940]">
                              {isAr ? motif.culturalNoteAr || motif.culturalNoteEn : motif.culturalNoteEn}
                            </p>
                          )}
                          <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-[#6C6257]">
                            <span className="font-mono">
                              {motif.cols}×{motif.rows} • {motif.stitchCount}
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#6E1624]">
                              <span>{isAr ? 'معاينة' : 'Inspect'}</span>
                              <ArrowRight className={`h-3 w-3 ${arrowFlip}`} />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="tatreez-divider opacity-65" />

            {/* 4 Editorial Sections on Christmas & Bethlehem */}
            <section className="space-y-6">
              {CHRISTMAS_TATREEZ_SECTIONS.map((section, idx) => (
                <EditorialArticleCard
                  key={section.id}
                  section={section}
                  index={idx}
                  isAr={isAr}
                  accent="gold"
                  onFilterByOrigin={onFilterByOrigin}
                  onFilterByTheme={onFilterByTheme}
                />
              ))}
            </section>
          </div>
        )}

        {/* ============================================================
            3. WOMEN'S CLOTHES & HIDDEN CODES
        ============================================================ */}
        {activeSection === 'women-dress' && (
          <div className="animate-fade-up space-y-10">
            {/* Interactive "Decode a Woman's Thobe" Widget */}
            <section className="atelier-card overflow-hidden rounded-2xl p-6 sm:p-8">
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#A8202A]">
                  <Shirt className="h-3.5 w-3.5" />
                  <span>{isAr ? 'أداة القراءة التفاعلية' : 'Interactive Dress Decoder'}</span>
                </span>
                <h2
                  className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                    isAr ? 'font-arabic' : 'font-serif'
                  }`}
                >
                  {isAr ? 'اقرأ أسرار ثوب المرأة الفلسطينية' : "Decode a Woman's Thobe"}
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm text-[#524940]">
                  {isAr
                    ? 'اختر المنطقة والمرحلة من حياة المرأة لترى كيف تحوّل الألوان والأقمشة وأغطية الرأس والغرز الثوب إلى سيرة ذاتية مرئية.'
                    : 'Choose a historic region and life stage to discover how thread colors, cloths, headdresses, and motifs communicated identity and life transitions.'}
                </p>
              </div>

              {/* Controls: Region + Life Stage */}
              <div className="mb-6 grid gap-4 rounded-2xl border border-[#E6DDD0] bg-[#FAF6F0] p-4 lg:grid-cols-2">
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6C6257]">
                    {isAr ? '١. اختر المنطقة' : '1. Select Region'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {DRESS_REGIONS.map((slug) => {
                      const label = getRegionLabel(slug);
                      const active = selectedRegion === slug;
                      return (
                        <button
                          key={slug}
                          onClick={() => setSelectedRegion(slug)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            active
                              ? 'bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                              : 'border border-[#D8CBB8] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/60'
                          }`}
                        >
                          {isAr ? label.ar || label.en : label.en}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6C6257]">
                    {isAr ? '٢. اختر المرحلة الاجتماعية' : '2. Select Life Stage'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {LIFE_STAGES.map((st) => {
                      const enabled = availableStagesForRegion.has(st.id);
                      const active = effectiveStage === st.id;
                      return (
                        <button
                          key={st.id}
                          disabled={!enabled}
                          onClick={() => setSelectedStage(st.id)}
                          title={
                            !enabled
                              ? isAr
                                ? 'هذا السجل غير منفصل لهذه المنطقة'
                                : 'No separate historical record for this region'
                              : undefined
                          }
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            !enabled
                              ? 'cursor-not-allowed border border-[#E6DDD0] bg-[#EFE8DC]/60 text-[#A59B8F] line-through'
                              : active
                                ? 'bg-[#1E283A] text-[#FFFDF9] shadow-xs'
                                : 'border border-[#D8CBB8] bg-[#FFFDF9] text-[#4A423A] hover:border-[#1E283A]/60'
                          }`}
                        >
                          {isAr ? st.ar : st.en}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Decoded Result Card */}
              {activeScenario && (
                <div
                  key={`${activeScenario.regionSlug}-${activeScenario.stage}`}
                  className="animate-fade-up grid gap-6 lg:grid-cols-12"
                >
                  {/* Live Regional Motif Preview + Swatches */}
                  <div className="flex flex-col gap-4 lg:col-span-5">
                    <div className="relative h-72 overflow-hidden rounded-2xl border border-[#E6DDD0] shadow-inner sm:h-80">
                      {scenarioMotif && getMatrix(scenarioMotif) ? (
                        <MotifCanvas
                          matrix={getMatrix(scenarioMotif)}
                          palette={resolvePaletteOverride(
                            getMatrix(scenarioMotif)!.palette,
                            activeScenario.paletteId,
                          )}
                          cloth={scenarioCloth}
                          style="cross"
                          padding={18}
                        />
                      ) : (
                        <EmptyMotifFrame isDark={scenarioCloth.isDark} />
                      )}
                      <div className="pointer-events-none absolute start-3 top-3 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-[#1B1815]/75 px-3 py-1 text-[11px] font-semibold text-[#FFFDF9] backdrop-blur-xs">
                          {isAr ? scenarioCloth.nameAr : scenarioCloth.nameEn}
                        </span>
                      </div>
                      {scenarioMotif && (
                        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
                          <span className="max-w-full truncate rounded-full bg-[#1B1815]/80 px-3 py-1 text-[11px] font-medium text-[#FFFDF9] shadow-sm backdrop-blur-xs">
                            {isAr
                              ? scenarioMotif.titleAr || scenarioMotif.titleEn
                              : scenarioMotif.titleEn}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Authentic Thread Palette Swatches */}
                    <div className="rounded-xl border border-[#E6DDD0] bg-[#FAF6F0] p-4">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1B1815]">
                          {isAr
                            ? scenarioPaletteInfo?.nameAr || activeScenario.paletteId
                            : scenarioPaletteInfo?.nameEn || activeScenario.paletteId}
                        </span>
                        <span className="text-[11px] text-[#6C6257]">
                          {isAr ? 'لوحة الخيوط' : 'Thread Palette'}
                        </span>
                      </div>
                      <div className="flex h-7 overflow-hidden rounded-lg border border-[#D8CBB8]">
                        {(scenarioPaletteInfo?.colors ?? []).map((hex, idx) => (
                          <div
                            key={`${hex}-${idx}`}
                            className="flex-1"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                      {scenarioMotif && (
                        <button
                          onClick={() =>
                            onOpenMotif(
                              scenarioMotif,
                              activeScenario.paletteId,
                              activeScenario.clothId,
                            )
                          }
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#A8202A] px-4 py-2 text-xs font-semibold text-[#FFFDF9] transition hover:bg-[#85161F]"
                        >
                          <span>{isAr ? 'معاينة النقش بهذا اللون والقماش' : 'Inspect Motif in This Palette & Cloth'}</span>
                          <ArrowRight className={`h-3.5 w-3.5 ${arrowFlip}`} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Cultural Meaning Dossier */}
                  <div className="flex flex-col justify-between rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-6 lg:col-span-7">
                    <div>
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#F5E5E6] px-3 py-1 text-xs font-bold text-[#8E1C28]">
                          {isAr
                            ? getRegionLabel(activeScenario.regionSlug).ar
                            : getRegionLabel(activeScenario.regionSlug).en}
                        </span>
                        <span className="rounded-full bg-[#F8F0DF] px-3 py-1 text-xs font-bold text-[#8A611B]">
                          {isAr
                            ? LIFE_STAGES.find((l) => l.id === activeScenario.stage)?.ar
                            : LIFE_STAGES.find((l) => l.id === activeScenario.stage)?.en}
                        </span>
                      </div>

                      <h3
                        className={`text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                          isAr ? 'font-arabic' : 'font-serif'
                        }`}
                      >
                        {isAr ? activeScenario.titleAr : activeScenario.titleEn}
                      </h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-[#3E362F]">
                        {isAr ? activeScenario.meaningAr : activeScenario.meaningEn}
                      </p>

                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-[#E6DDD0] bg-[#FAF6F0] p-4">
                          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#8E1C28]">
                            {isAr ? 'دلالة الألوان' : 'Color Symbolism'}
                          </p>
                          <p className="text-sm leading-relaxed text-[#4A423A]">
                            {isAr ? activeScenario.colorsNoteAr : activeScenario.colorsNoteEn}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#E6DDD0] bg-[#FAF6F0] p-4">
                          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#8A611B]">
                            {isAr ? 'غطاء الرأس' : 'Headdress & Veil'}
                          </p>
                          <p className="text-sm leading-relaxed text-[#4A423A]">
                            {isAr ? activeScenario.headdressAr : activeScenario.headdressEn}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 rounded-xl border border-[#E6DDD0] bg-[#F4F7F2] p-4">
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#3B5232]">
                          {isAr ? 'الزخارف الكلاسيكية الشائعة' : 'Signature Classic Motifs'}
                        </p>
                        <p className="text-sm leading-relaxed text-[#3E4939]">
                          {isAr ? activeScenario.motifsAr : activeScenario.motifsEn}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DDD0] pt-4">
                      <p className="inline-flex items-center gap-1.5 text-xs italic text-[#6C6257]">
                        <BookMarked className="h-3.5 w-3.5 text-[#C49238]" />
                        <span>{activeScenario.sourceRef}</span>
                      </p>
                      <button
                        onClick={() => onFilterByOrigin(activeScenario.regionSlug)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-3.5 py-1.5 text-xs font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:text-[#A8202A]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#A8202A]" />
                        <span>
                          {isAr ? 'تصفّح نقوش هذه المنطقة' : 'Browse Region Motifs'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Interactive Thobe Anatomy Explorer */}
            <section className="atelier-card overflow-hidden rounded-2xl p-6 sm:p-8">
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#4A5D3F]">
                  <Layers className="h-3.5 w-3.5" />
                  <span>{isAr ? 'معمارية الثوب' : 'Garment Architecture'}</span>
                </span>
                <h3
                  className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                    isAr ? 'font-arabic' : 'font-serif'
                  }`}
                >
                  {isAr ? 'تشريح الثوب الفلسطيني التفاعلي' : 'Interactive Thobe Anatomy Explorer'}
                </h3>
              </div>

              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="rounded-2xl border border-[#E6DDD0] bg-[#FAF6F0] p-4 lg:col-span-5">
                  <ThobeAnatomySvg
                    activeZone={activeAnatomyZone}
                    onSelect={setActiveAnatomyZone}
                    isAr={isAr}
                    isDark={isDark}
                  />
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    {THOBE_ANATOMY_ZONES.map((z) => {
                      const active = z.id === activeAnatomyZone;
                      return (
                        <button
                          key={z.id}
                          onClick={() => setActiveAnatomyZone(z.id)}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'bg-[#A8202A] text-[#FFFDF9]'
                              : 'border border-[#D8CBB8] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A]/60'
                          }`}
                        >
                          {isAr ? z.nameAr.split(' ')[0] : z.nameEn.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div
                    key={currentAnatomyZone.id}
                    className="animate-fade-up space-y-5"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F5E5E6] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#8E1C28]">
                        <Info className="h-3 w-3" />
                        <span>{isAr ? 'الجزء المختار' : 'Selected Garment Zone'}</span>
                      </span>
                      <h4
                        className={`mt-2 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                          isAr ? 'font-arabic' : 'font-serif'
                        }`}
                      >
                        {isAr ? currentAnatomyZone.nameAr : currentAnatomyZone.nameEn}
                      </h4>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#E6DDD0] bg-[#FAF6F0] p-4">
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
                          {isAr ? 'قاعدة التموضع' : 'Placement Rule'}
                        </p>
                        <p className="text-sm leading-relaxed text-[#3E362F]">
                          {isAr ? currentAnatomyZone.placementAr : currentAnatomyZone.placementEn}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E6DDD0] bg-[#FCF8EE] p-4">
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#8A611B]">
                          {isAr ? 'المعنى الثقافي' : 'Cultural Significance'}
                        </p>
                        <p className="text-sm leading-relaxed text-[#3E362F]">
                          {isAr ? currentAnatomyZone.meaningAr : currentAnatomyZone.meaningEn}
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6C6257]">
                        {isAr ? '٣ أمثلة مطرزة لهذا الموضع' : '3 Live Motif Examples for This Zone'}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {(anatomyMotifsMap[currentAnatomyZone.id] ?? []).map((motif) => {
                          const matrix = getMatrix(motif);
                          const list = anatomyMotifsMap[currentAnatomyZone.id] ?? [];
                          return (
                            <button
                              key={motif.id}
                              onClick={() => onOpenMotif(motif, undefined, defaultClothId, list)}
                              className="group flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] text-start transition hover:border-[#A8202A] hover:shadow-md"
                            >
                              <div className="h-32 w-full shrink-0 overflow-hidden border-b border-[#EFE8DC]">
                                {matrix ? (
                                  <MotifCanvas
                                    matrix={matrix}
                                    cloth={defaultCloth}
                                    style="cross"
                                    padding={10}
                                  />
                                ) : (
                                  <EmptyMotifFrame isDark={defaultCloth.isDark} />
                                )}
                              </div>
                              <div className="p-2.5">
                                <p className="line-clamp-1 text-xs font-bold text-[#1B1815] group-hover:text-[#A8202A]">
                                  {isAr ? motif.titleAr || motif.titleEn : motif.titleEn}
                                </p>
                                <p className="mt-0.5 text-[10px] text-[#6C6257]">
                                  {motif.garmentPlacement}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <div className="tatreez-divider opacity-65" />

            {/* Narrative Sections on Women's Dress */}
            <section className="space-y-6">
              {WOMEN_DRESS_SECTIONS.map((section, idx) => (
                <EditorialArticleCard
                  key={section.id}
                  section={section}
                  index={idx}
                  isAr={isAr}
                  accent={idx % 2 === 0 ? 'crimson' : 'olive'}
                  onFilterByOrigin={onFilterByOrigin}
                  onFilterByTheme={onFilterByTheme}
                />
              ))}
            </section>
          </div>
        )}

        {/* ============================================================
            4. MOTIF SYMBOLISM ENCYCLOPEDIA
        ============================================================ */}
        {activeSection === 'symbolism' && (
          <div className="animate-fade-up space-y-6">
            <section className="atelier-card rounded-2xl p-6">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#A8202A]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{isAr ? 'موسوعة ١٨ رمزاً فلسطينياً' : '18 Iconic Archetypes'}</span>
                  </span>
                  <h2
                    className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                      isAr ? 'font-arabic' : 'font-serif'
                    }`}
                  >
                    {isAr ? 'معاني الرموز والزخارف التراثية' : 'Motif Symbolism Encyclopedia'}
                  </h2>
                </div>

                {/* Search Input */}
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C6257]" />
                  <input
                    type="text"
                    value={loreSearch}
                    onChange={(e) => setLoreSearch(e.target.value)}
                    placeholder={
                      isAr ? 'ابحث باسم الرمز أو المنطقة أو المعنى...' : 'Search symbol, region, or meaning...'
                    }
                    className="w-full rounded-full border border-[#D8CBB8] bg-[#FAF6F0] py-2.5 ps-10 pe-9 text-base text-[#1B1815] placeholder:text-[#8E8275] focus:border-[#A8202A] focus:bg-[#FFFDF9] focus:outline-none sm:text-sm"
                  />
                  {loreSearch && (
                    <button
                      onClick={() => setLoreSearch('')}
                      aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                      className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#6C6257] hover:bg-[#EFE8DC] hover:text-[#1B1815]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="mt-5 flex flex-wrap gap-1.5">
                {LORE_CATEGORIES.map((cat) => {
                  const count =
                    cat.id === 'all'
                      ? MOTIF_LORE_ENTRIES.length
                      : MOTIF_LORE_ENTRIES.filter((e) => e.category === cat.id).length;
                  const active = loreCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setLoreCategory(cat.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                          : 'border border-[#E6DDD0] bg-[#FAF6F0] text-[#4A423A] hover:border-[#C49238]'
                      }`}
                    >
                      <span>{isAr ? cat.ar : cat.en}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                          active ? 'bg-[#FFFDF9]/25 text-[#FFFDF9]' : 'bg-[#EFE8DC] text-[#6C6257]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Symbolism Cards Grid */}
            {filteredLore.length === 0 ? (
              <div className="atelier-card flex flex-col items-center justify-center rounded-2xl p-12 text-center">
                <Search className="mb-3 h-8 w-8 text-[#C49238]" />
                <p className="text-base font-bold text-[#1B1815]">
                  {isAr ? 'لم يتم العثور على رموز مطابقة' : 'No matching symbols found'}
                </p>
                <p className="mt-1 text-sm text-[#6C6257]">
                  {isAr ? 'جرّب كلمة بحث مختلفة أو إعادة ضبط التصنيف.' : 'Try a different keyword or reset the category filter.'}
                </p>
                <button
                  onClick={() => {
                    setLoreSearch('');
                    setLoreCategory('all');
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#A8202A] px-4 py-2 text-xs font-semibold text-[#FFFDF9]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isAr ? 'إعادة الضبط' : 'Reset Filters'}</span>
                </button>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredLore.map((entry) => {
                  const matchedMotif = loreMotifMap[entry.id] ?? null;
                  const matrix = getMatrix(matchedMotif);
                  const isChristmasEntry = entry.category === 'christmas';
                  const previewCloth = getClothById(isChristmasEntry ? 'indigo' : defaultClothId);

                  return (
                    <article
                      key={entry.id}
                      className="atelier-card atelier-card-hover flex h-full flex-col overflow-hidden rounded-2xl"
                    >
                      <div className="relative h-44 w-full overflow-hidden border-b border-[#EFE8DC]">
                        {matrix ? (
                          <MotifCanvas
                            matrix={matrix}
                            cloth={previewCloth}
                            style="cross"
                            padding={14}
                          />
                        ) : (
                          <EmptyMotifFrame isDark={previewCloth.isDark} />
                        )}
                        <span
                          className={`absolute start-3 top-3 rounded-full border border-[#FFFDF9]/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-xs backdrop-blur-xs ${getCategoryStyle(
                            entry.category,
                          )}`}
                        >
                          {getCategoryLabel(entry.category, isAr)}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-5">
                        <h3
                          className={`text-xl font-bold text-[#1B1815] ${
                            isAr ? 'font-arabic' : 'font-serif'
                          }`}
                        >
                          {isAr ? entry.nameAr : entry.nameEn}
                        </h3>
                        <p className="mb-3 text-xs font-medium text-[#8A611B]">
                          {isAr ? entry.nameEn : entry.nameAr}
                        </p>

                        <p className="mb-4 text-sm leading-relaxed text-[#433B33]">
                          {isAr ? entry.meaningAr : entry.meaningEn}
                        </p>

                        {/* Clickable Regions */}
                        <div className="mb-4 flex flex-wrap gap-1.5">
                          {entry.regions.map((slug) => {
                            const rl = getRegionLabel(slug);
                            return (
                              <button
                                key={slug}
                                onClick={() => onFilterByOrigin(slug)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-2.5 py-0.5 text-[11px] font-medium text-[#4A423A] transition hover:border-[#A8202A]/60 hover:bg-[#F5E5E6] hover:text-[#8E1C28]"
                              >
                                <Compass className="h-2.5 w-2.5 text-[#A8202A]" />
                                <span>{isAr ? rl.ar || rl.en : rl.en}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8DC] pt-3.5">
                          <span className="max-w-[60%] truncate text-[11px] italic text-[#6C6257]" title={entry.citation}>
                            {entry.citation}
                          </span>
                          {matchedMotif && (
                            <button
                              onClick={() =>
                                onOpenMotif(
                                  matchedMotif,
                                  undefined,
                                  isChristmasEntry ? 'indigo' : defaultClothId,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#A8202A] px-3 py-1.5 text-[11px] font-semibold text-[#FFFDF9] transition hover:bg-[#85161F]"
                            >
                              <span>{isAr ? 'معاينة النقش' : 'Inspect Motif'}</span>
                              <ArrowRight className={`h-3 w-3 ${arrowFlip}`} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            5. CRAFT, DYES & QUIZ
        ============================================================ */}
        {activeSection === 'craft' && (
          <div className="animate-fade-up space-y-12">
            {/* Natural Dyes */}
            <section className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#A8202A]">
                  <Palette className="h-3.5 w-3.5" />
                  <span>{isAr ? 'خيمياء الألوان' : 'Pigments of the Land'}</span>
                </span>
                <h2
                  className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                    isAr ? 'font-arabic' : 'font-serif'
                  }`}
                >
                  {isAr ? 'الأصباغ الطبيعية التقليدية' : 'Traditional Natural Dyes'}
                </h2>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {NATURAL_DYES.map((item) => (
                  <CraftCard key={item.id} item={item} variant="dye" isAr={isAr} />
                ))}
              </div>
            </section>

            <div className="tatreez-divider opacity-65" />

            {/* Traditional Fabrics */}
            <section className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#4A5D3F]">
                  <Layers className="h-3.5 w-3.5" />
                  <span>{isAr ? 'الأنوال والأقمشة' : 'Woven Foundations'}</span>
                </span>
                <h2
                  className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                    isAr ? 'font-arabic' : 'font-serif'
                  }`}
                >
                  {isAr ? 'الأقمشة الفلسطينية التراثية' : 'Historic Looms & Fabrics'}
                </h2>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                {TRADITIONAL_FABRICS.map((item) => (
                  <CraftCard key={item.id} item={item} variant="fabric" isAr={isAr} />
                ))}
              </div>
            </section>

            <div className="tatreez-divider opacity-65" />

            {/* Stitch Techniques */}
            <section className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A611B]">
                  <Feather className="h-3.5 w-3.5" />
                  <span>{isAr ? 'مهارة الإبرة والخيط' : 'Mastery of Needle & Thread'}</span>
                </span>
                <h2
                  className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                    isAr ? 'font-arabic' : 'font-serif'
                  }`}
                >
                  {isAr ? 'تقنيات التطريز والغرز' : 'Core Stitch Techniques'}
                </h2>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {CRAFT_TECHNIQUES.map((item) => (
                  <CraftCard key={item.id} item={item} variant="technique" isAr={isAr} />
                ))}
              </div>
            </section>

            <div className="tatreez-divider opacity-65" />

            {/* Interactive Animated SVG Stitch Studio */}
            <StitchStudioLab
              lang={lang}
              theme={theme}
              catalog={catalog}
              getDecodedMatrix={getDecodedMatrix}
              onOpenMotif={onOpenMotif}
              onNavigate={onNavigate}
            />

            <div className="tatreez-divider opacity-65" />

            {/* Bilingual Tatreez Glossary & Pronunciation Guide */}
            <section className="space-y-6">
              <div className="atelier-card rounded-2xl p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A611B]">
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>
                        {isAr ? 'مسرد المصطلحات والنطق' : '14 Foundational Bilingual Terms'}
                      </span>
                    </span>
                    <h2
                      className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                        isAr ? 'font-arabic' : 'font-serif'
                      }`}
                    >
                      {isAr
                        ? 'قاموس التطريز الفلسطيني ودليل النطق'
                        : 'Bilingual Tatreez Glossary & Pronunciation Guide'}
                    </h2>
                    <p className="mt-1 text-sm text-[#524940]">
                      {isAr
                        ? 'ابحث عن المصطلحات التراثية أو صفِّها حسب الفئة واستمع لنطقها العربي.'
                        : 'Search core heritage terms, filter by category, read phonetic guides, and listen to Arabic pronunciation.'}
                    </p>
                  </div>

                  {/* Live search input */}
                  <div className="relative w-full max-w-sm">
                    <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C6257]" />
                    <input
                      type="text"
                      value={glossarySearch}
                      onChange={(e) => setGlossarySearch(e.target.value)}
                      placeholder={
                        isAr ? 'ابحث باسم المصطلح أو معناه...' : 'Search term, Arabic, or phonetic...'
                      }
                      className="w-full rounded-full border border-[#D8CBB8] bg-[#FAF6F0] py-2.5 ps-10 pe-9 text-base text-[#1B1815] placeholder:text-[#8E8275] focus:border-[#A8202A] focus:bg-[#FFFDF9] focus:outline-none sm:text-sm"
                    />
                    {glossarySearch && (
                      <button
                        onClick={() => setGlossarySearch('')}
                        aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                        className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#6C6257] hover:bg-[#EFE8DC] hover:text-[#1B1815]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Category Filter Chips */}
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {GLOSSARY_CATEGORIES.map((cat) => {
                    const count =
                      cat.id === 'all'
                        ? TATREEZ_GLOSSARY.length
                        : TATREEZ_GLOSSARY.filter((t) => t.category === cat.id).length;
                    const active = glossaryCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => setGlossaryCategory(cat.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                            : 'border border-[#E6DDD0] bg-[#FAF6F0] text-[#4A423A] hover:border-[#C49238]'
                        }`}
                      >
                        <span>{isAr ? cat.ar : cat.en}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                            active ? 'bg-[#FFFDF9]/25 text-[#FFFDF9]' : 'bg-[#EFE8DC] text-[#6C6257]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredGlossary.length === 0 ? (
                <div className="atelier-card flex flex-col items-center justify-center rounded-2xl p-10 text-center">
                  <Search className="mb-2.5 h-7 w-7 text-[#C49238]" />
                  <p className="text-sm font-bold text-[#1B1815]">
                    {isAr ? 'لم يتم العثور على مصطلحات مطابقة' : 'No matching glossary terms'}
                  </p>
                  <button
                    onClick={() => {
                      setGlossarySearch('');
                      setGlossaryCategory('all');
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#A8202A] px-4 py-1.5 text-xs font-semibold text-[#FFFDF9]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{isAr ? 'إعادة الضبط' : 'Reset'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredGlossary.map((entry) => {
                    const catMeta = getGlossaryCategoryMeta(entry.category, isAr);
                    const isSpeaking = speakingTermId === entry.id;
                    return (
                      <article
                        key={entry.id}
                        className="atelier-card atelier-card-hover flex h-full flex-col rounded-2xl p-5"
                      >
                        <div className="mb-3 flex items-start justify-between gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${catMeta.tone}`}
                          >
                            {catMeta.label}
                          </span>
                          {speechSupported && (
                            <button
                              type="button"
                              onClick={() => handlePronounceTerm(entry.id, entry.termAr)}
                              aria-label={
                                isAr ? `استمع إلى نطق ${entry.termAr}` : `Pronounce ${entry.termEn}`
                              }
                              title={isAr ? 'استمع للنطق' : 'Pronounce in Arabic'}
                              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                                isSpeaking
                                  ? 'border-[#A8202A] bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                                  : 'border-[#E6DDD0] bg-[#FAF6F0] text-[#8A611B] hover:border-[#A8202A] hover:bg-[#F5E5E6] hover:text-[#A8202A]'
                              }`}
                            >
                              <Volume2 className={`h-3.5 w-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <h3
                            className={`text-xl font-bold text-[#1B1815] ${
                              isAr ? 'font-arabic' : 'font-serif'
                            }`}
                          >
                            {isAr ? entry.termAr : entry.termEn}
                          </h3>
                          <span
                            className={`text-base font-semibold text-[#8A611B] ${
                              isAr ? 'font-serif' : 'font-arabic'
                            }`}
                          >
                            {isAr ? entry.termEn : entry.termAr}
                          </span>
                        </div>

                        <div className="mt-2">
                          <span
                            dir="ltr"
                            className="inline-flex items-center rounded-md border border-[#E6DDD0] bg-[#FAF6F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#6C6257]"
                          >
                            {entry.phonetic}
                          </span>
                        </div>

                        <p className="mt-3 text-sm leading-relaxed text-[#433B33]">
                          {isAr ? entry.meaningAr : entry.meaningEn}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="tatreez-divider opacity-65" />

            {/* Interactive 6-Question Cultural Heritage Quiz */}
            <section className="atelier-card overflow-hidden rounded-3xl border-[#C49238]/40 bg-gradient-to-br from-[#FFFDF9] to-[#FAF3E7] p-6 sm:p-10">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A611B]">
                    <Award className="h-3.5 w-3.5" />
                    <span>{isAr ? 'اختبر معرفتك' : 'Interactive Knowledge Check'}</span>
                  </span>
                  <h2
                    className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                      isAr ? 'font-arabic' : 'font-serif'
                    }`}
                  >
                    {isAr ? 'اختبار التراث الفلسطيني (٦ أسئلة)' : 'Palestinian Tatreez Heritage Quiz'}
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-[#E3CFA4] bg-[#F8F0DF] px-3.5 py-1.5 font-mono text-xs font-bold text-[#8A611B]">
                    {isAr ? `النتيجة: ${quizScore} / ${HERITAGE_QUIZ.length}` : `Score: ${quizScore} / ${HERITAGE_QUIZ.length}`}
                  </span>
                  {answeredCount > 0 && (
                    <button
                      onClick={handleQuizReset}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D8CBB8] bg-[#FFFDF9] px-3 py-1.5 text-xs font-semibold text-[#4A423A] hover:border-[#A8202A] hover:text-[#A8202A]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{isAr ? 'إعادة' : 'Reset'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mb-6 flex items-center gap-2">
                {HERITAGE_QUIZ.map((q, idx) => {
                  const ans = quizAnswers[idx];
                  const correct = ans === q.correctIndex;
                  const active = !quizFinished && idx === quizIndex;
                  return (
                    <button
                      key={q.id}
                      onClick={() => {
                        setQuizFinished(false);
                        setQuizIndex(idx);
                      }}
                      aria-label={`${isAr ? 'سؤال' : 'Question'} ${idx + 1}`}
                      className={`h-2.5 flex-1 rounded-full transition-all ${
                        ans !== undefined
                          ? correct
                            ? 'bg-[#3D5A3E]'
                            : 'bg-[#A8202A]'
                          : active
                            ? 'bg-[#C49238]'
                            : 'bg-[#E6DDD0]'
                      }`}
                    />
                  );
                })}
              </div>

              {quizFinished ? (
                <div className="animate-fade-up rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-8 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#F8F0DF] text-[#8A611B]">
                    <Award className="h-8 w-8" />
                  </div>
                  <h3
                    className={`text-3xl font-bold text-[#1B1815] ${
                      isAr ? 'font-arabic' : 'font-serif'
                    }`}
                  >
                    {isAr
                      ? `أتممت الاختبار بنتيجة ${quizScore} من ${HERITAGE_QUIZ.length}`
                      : `You Scored ${quizScore} out of ${HERITAGE_QUIZ.length}`}
                  </h3>
                  <p className="mx-auto mt-2 max-w-lg text-sm text-[#524940]">
                    {quizScore === HERITAGE_QUIZ.length
                      ? isAr
                        ? 'ممتاز! إتقان رائع لتاريخ التطريز الفلسطيني وتقاليد بيت لحم وبئر السبع.'
                        : 'Remarkable mastery of Palestinian embroidery history, Bethlehem traditions, and Bedouin dress codes!'
                      : quizScore >= 4
                        ? isAr
                          ? 'نتيجة جميلة جداً! لديك معرفة غنية بتراث التطريز ورموزه.'
                          : 'Wonderful result! You have a rich command of Tatreez heritage and symbolism.'
                        : isAr
                          ? 'بداية طيبة! تصفّح فصول الدفتر وأعد المحاولة لاكتشاف المزيد.'
                          : 'A warm beginning! Explore the journal chapters and try again to discover more stories.'}
                  </p>
                  <button
                    onClick={handleQuizReset}
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#A8202A] px-6 py-2.5 text-sm font-semibold text-[#FFFDF9] transition hover:bg-[#85161F]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{isAr ? 'حاول مرة أخرى' : 'Try Again'}</span>
                  </button>
                </div>
              ) : (
                <div
                  key={currentQuestion.id}
                  className="animate-fade-up rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-6 sm:p-8"
                >
                  <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#6C6257]">
                    {isAr
                      ? `السؤال ${quizIndex + 1} من ${HERITAGE_QUIZ.length}`
                      : `Question ${quizIndex + 1} of ${HERITAGE_QUIZ.length}`}
                  </p>
                  <h3
                    className={`mb-6 text-xl font-bold leading-snug text-[#1B1815] sm:text-2xl ${
                      isAr ? 'font-arabic' : 'font-serif'
                    }`}
                  >
                    {isAr ? currentQuestion.questionAr : currentQuestion.questionEn}
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {currentQuestion.options.map((opt, idx) => {
                      const answered = selectedQuizOption !== undefined;
                      const isChosen = selectedQuizOption === idx;
                      const isCorrect = idx === currentQuestion.correctIndex;

                      let cls =
                        'border-[#E6DDD0] bg-[#FAF6F0] text-[#1B1815] hover:border-[#C49238] hover:bg-[#FCF8EE]';
                      if (answered) {
                        if (isCorrect) {
                          cls = 'border-[#3D5A3E] bg-[#E9EEE6] text-[#243B25] ring-1 ring-[#3D5A3E]/40';
                        } else if (isChosen && !isCorrect) {
                          cls = 'border-[#A8202A] bg-[#F5E5E6] text-[#7A1B1E] ring-1 ring-[#A8202A]/35';
                        } else {
                          cls = 'border-[#EFE8DC] bg-[#F7F3EC]/60 text-[#8E8275]';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          disabled={answered}
                          onClick={() => handleSelectQuizOption(idx)}
                          className={`flex items-start gap-3 rounded-xl border p-4 text-start text-sm font-medium transition ${cls}`}
                        >
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/25 font-mono text-xs font-bold">
                            {answered && isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 text-[#3D5A3E]" />
                            ) : answered && isChosen ? (
                              <XCircle className="h-4 w-4 text-[#A8202A]" />
                            ) : (
                              String.fromCharCode(65 + idx)
                            )}
                          </span>
                          <span className="leading-relaxed">{isAr ? opt.ar : opt.en}</span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedQuizOption !== undefined && (
                    <div className="animate-fade-up mt-6 rounded-xl border border-[#E6DDD0] bg-[#FAF6F0] p-5">
                      <p
                        className={`mb-1.5 text-xs font-bold uppercase tracking-wider ${
                          selectedQuizOption === currentQuestion.correctIndex
                            ? 'text-[#3D5A3E]'
                            : 'text-[#A8202A]'
                        }`}
                      >
                        {selectedQuizOption === currentQuestion.correctIndex
                          ? isAr
                            ? 'إجابة صحيحة!'
                            : 'Correct Answer!'
                          : isAr
                            ? 'إجابة غير صحيحة — إليك المعلومة:'
                            : 'Not quite — here is the story:'}
                      </p>
                      <p className="text-sm leading-relaxed text-[#3E362F]">
                        {isAr ? currentQuestion.explanationAr : currentQuestion.explanationEn}
                      </p>
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs italic text-[#6C6257]">
                        <BookMarked className="h-3.5 w-3.5 text-[#C49238]" />
                        <span>{currentQuestion.sourceRef}</span>
                      </p>
                    </div>
                  )}

                  <div className="mt-6 flex items-center justify-between">
                    <button
                      disabled={quizIndex === 0}
                      onClick={() => setQuizIndex((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D8CBB8] bg-[#FFFDF9] px-4 py-2 text-xs font-semibold text-[#4A423A] disabled:opacity-40"
                    >
                      <ChevronLeft className={`h-3.5 w-3.5 ${arrowFlip}`} />
                      <span>{isAr ? 'السابق' : 'Previous'}</span>
                    </button>

                    <button
                      disabled={selectedQuizOption === undefined}
                      onClick={handleQuizNext}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#A8202A] px-5 py-2 text-xs font-semibold text-[#FFFDF9] transition hover:bg-[#85161F] disabled:opacity-40"
                    >
                      <span>
                        {quizIndex < HERITAGE_QUIZ.length - 1
                          ? isAr
                            ? 'السؤال التالي'
                            : 'Next Question'
                          : isAr
                            ? 'عرض النتيجة'
                            : 'See Final Score'}
                      </span>
                      <ChevronRight className={`h-3.5 w-3.5 ${arrowFlip}`} />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================
            6. TRUSTED BOOKS & SOURCES
        ============================================================ */}
        {activeSection === 'bibliography' && (
          <div className="animate-fade-up space-y-6">
            <section className="atelier-card rounded-2xl p-6">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A611B]">
                    <Library className="h-3.5 w-3.5" />
                    <span>{isAr ? 'قائمة المراجع الموثوقة' : 'Verified Bibliography'}</span>
                  </span>
                  <h2
                    className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
                      isAr ? 'font-arabic' : 'font-serif'
                    }`}
                  >
                    {isAr
                      ? 'الكتب والمتاحف والمصادر العلمية'
                      : 'Trusted Books, Museums & Archives'}
                  </h2>
                  <p className="mt-1.5 max-w-2xl text-sm text-[#524940]">
                    {isAr
                      ? 'اعتمدت كل حقبة ورمز وقراءة لونية في هذا الدفتر على مراجع موثّقة من باحثين ومتاحف دولية ومؤسسة اليونسكو.'
                      : 'Every historical timeline entry, dress code, and motif symbol in this journal draws on peer-recognized scholarship, museum collections, and UNESCO records.'}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#6C6257]">
                  {filteredSources.length} / {SCHOLARLY_SOURCES.length}{' '}
                  {isAr ? 'مصدر' : 'sources'}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {SOURCE_TYPES.map((st) => {
                  const count =
                    st.id === 'all'
                      ? SCHOLARLY_SOURCES.length
                      : SCHOLARLY_SOURCES.filter((s) => s.type === st.id).length;
                  const active = sourceTypeFilter === st.id;
                  return (
                    <button
                      key={st.id}
                      onClick={() => setSourceTypeFilter(st.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                          : 'border border-[#E6DDD0] bg-[#FAF6F0] text-[#4A423A] hover:border-[#C49238]'
                      }`}
                    >
                      <span>{isAr ? st.ar : st.en}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                          active ? 'bg-[#FFFDF9]/25 text-[#FFFDF9]' : 'bg-[#EFE8DC] text-[#6C6257]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="grid gap-5 md:grid-cols-2">
              {filteredSources.map((src) => {
                const typeMeta = getSourceTypeMeta(src.type, isAr);
                const TypeIcon = typeMeta.Icon;

                return (
                  <article
                    key={src.id}
                    className="atelier-card atelier-card-hover flex h-full flex-col rounded-2xl p-6"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${typeMeta.cls}`}
                      >
                        <TypeIcon className="h-3 w-3" />
                        <span>{typeMeta.label}</span>
                      </span>
                      <span className="rounded-full bg-[#EFE8DC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#4A423A]">
                        {isAr ? src.year.replace(/Present/g, 'حتى الآن') : src.year}
                      </span>
                    </div>

                    <h3
                      className={`text-xl font-bold leading-snug text-[#1B1815] ${
                        isAr ? 'font-arabic' : 'font-serif'
                      }`}
                    >
                      {isAr ? src.titleAr : src.titleEn}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-[#8A611B]">
                      {isAr ? src.titleEn : src.titleAr}
                    </p>

                    <p className="mt-2.5 text-sm font-semibold text-[#3E362F]">{src.author}</p>
                    <p className="text-xs text-[#6C6257]">{src.publisher}</p>

                    <p className="mt-3 text-sm leading-relaxed text-[#4A423A]">
                      {isAr ? src.descAr : src.descEn}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8DC] pt-4">
                      <div>
                        {src.isbn ? (
                          <span
                            dir="ltr"
                            className="inline-flex items-center rounded-md border border-[#E6DDD0] bg-[#FAF6F0] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#5B5147]"
                          >
                            ISBN {src.isbn}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#8E8275]">
                            {isAr ? 'مؤسسة مرجعية' : 'Institutional Record'}
                          </span>
                        )}
                      </div>

                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CBB8] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-semibold text-[#A8202A] transition hover:border-[#A8202A] hover:bg-[#F5E5E6]"
                        >
                          <span>{isAr ? 'زيارة المصدر' : 'Visit Source'}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
