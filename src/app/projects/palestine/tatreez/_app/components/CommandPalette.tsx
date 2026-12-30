import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  CornerDownLeft,
  History,
  Library,
  MapPin,
  Moon,
  Mountain,
  Palette,
  Scissors,
  ScrollText,
  Search,
  Shirt,
  Sparkles,
  Star,
  Sun,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  ArchiveTaxonomy,
  HeritageSectionId,
  Lang,
  MotifMeta,
  TatreezTheme,
} from '../types/tatreez';
import { MOTIF_LORE_ENTRIES } from '../data/motifLore';
import { PAN_PALESTINIAN_REGION, REGIONS, THEME_LABELS } from '../data/regions';
import { matchesAllTokens, normalizeSearchText, tokenizeSearchQuery } from '../utils/search';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Lang;
  theme?: TatreezTheme;
  onToggleTheme?: () => void;
  catalog: MotifMeta[];
  taxonomy: ArchiveTaxonomy | null;
  onOpenMotif: (motif: MotifMeta) => void;
  onOpenOriginOnMap: (originSlug: string) => void;
  onOpenHeritageSection: (section: HeritageSectionId, loreQuery?: string) => void;
  onOpenCollection: (collectionId: string) => void;
  onNavigate: (view: ActiveView) => void;
}

type ResultGroupKey = 'shortcuts' | 'chapters' | 'origins' | 'lore' | 'motifs';

interface PaletteItem {
  id: string;
  group: ResultGroupKey;
  titleEn: string;
  titleAr: string;
  subtitleEn?: string;
  subtitleAr?: string;
  badge?: string;
  elevationM?: number;
  swatches?: string[];
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  action: () => void;
}

const CHAPTER_ENTRIES: Array<{
  id: HeritageSectionId;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'timeline',
    titleEn: 'History & Timeline',
    titleAr: 'التاريخ والخط الزمني',
    descEn: 'Canaanite roots to 1948, Intifada dresses & UNESCO 2021',
    descAr: 'من الجذور الكنعانية والنكبة إلى الانتفاضة واليونسكو ٢٠٢١',
    keywords: 'history timeline era canaanite ottoman nakba 1948 intifada unesco 2021 heritage تاريخ خط زمني حقبة كنعاني نكبة انتفاضة يونسكو',
    icon: History,
  },
  {
    id: 'christmas',
    titleEn: 'Christmas & Bethlehem',
    titleAr: 'الميلاد وبيت لحم',
    descEn: 'Star of Bethlehem, Thob al-Malak couching & Nativity craft',
    descAr: 'نجمة بيت لحم، ثوب الملك، التحرير الذهبي وحرف الميلاد',
    keywords: 'christmas bethlehem nativity star malak shatweh couching tahriri gold ميلاد بيت لحم نجمة شطوة ملك قصب تحرير المهد',
    icon: Star,
  },
  {
    id: 'women-dress',
    titleEn: "Women's Dress Codes",
    titleAr: 'رموز أثواب النساء',
    descEn: 'Interactive decoder for marital status, village & colors',
    descAr: 'فكّ شيفرة الثوب حسب القرية والحالة الاجتماعية والألوان',
    keywords: 'women dress thobe decoder maiden bride married widow indigo crimson ثوب نساء عروس متزوجة أرملة نيلي قرمزي شيفرة',
    icon: Shirt,
  },
  {
    id: 'symbolism',
    titleEn: 'Motif Symbolism',
    titleAr: 'موسوعة الرموز',
    descEn: '18 core symbols: cypress, moon, olive, key & amulets',
    descAr: '١٨ رمزاً أساسياً: السرو والقمر والزيتون والمفتاح والتمائم',
    keywords: 'symbolism lore meaning motif cypress moon key amulet olive peacock رمز رموز دلالة معنى سرو قمر مفتاح تميمة زيتون طاووس',
    icon: Sparkles,
  },
  {
    id: 'craft',
    titleEn: 'Craft, Dyes & Quiz',
    titleAr: 'الحرفة والأصباغ والاختبار',
    descEn: 'Stitch techniques, natural dyes, fabrics & heritage quiz',
    descAr: 'تقنيات الغرز، الأصباغ الطبيعية، الأقمشة واختبار التراث',
    keywords: 'craft stitch technique natural dye fabric majdalawi linen silk quiz حرفة غرزة أصباغ طبيعية قماش مجدلاوي كتان حرير اختبار',
    icon: Palette,
  },
  {
    id: 'bibliography',
    titleEn: 'Books & Sources',
    titleAr: 'المصادر والمراجع',
    descEn: 'Scholarly books, museums, archives & UNESCO dossier',
    descAr: 'الكتب الأكاديمية، المتاحف، الأرشيفات وملف اليونسكو',
    keywords: 'books sources bibliography scholarly museum archive unesco kawar weir skinner munayyer كتب مراجع مصادر متاحف أرشيف',
    icon: Library,
  },
];

const GROUP_LABELS: Record<ResultGroupKey, { en: string; ar: string }> = {
  shortcuts: { en: 'Quick Actions', ar: 'إجراءات سريعة' },
  chapters: { en: 'Heritage Guide Chapters', ar: 'فصول دليل التراث' },
  origins: { en: 'Historic Towns & Origins', ar: 'المدن والقرى التاريخية' },
  lore: { en: 'Motif Symbolism Lore', ar: 'رموز ودلالات التطريز' },
  motifs: { en: 'Archive Motifs', ar: 'وحدات الأرشيف' },
};

const ALL_PLOT_ORIGINS = [...REGIONS, PAN_PALESTINIAN_REGION];

const THEME_KEYWORDS = [
  'dark',
  'light',
  'theme',
  'mode',
  'appearance',
  'night',
  'day',
  'ليلي',
  'نهاري',
  'داكن',
  'فاتح',
  'مظهر',
];

export const CommandPalette: React.FC<CommandPaletteProps> = (props) => {
  if (!props.isOpen) return null;
  return <CommandPaletteInner {...props} />;
};

const CommandPaletteInner: React.FC<CommandPaletteProps> = ({
  onClose,
  lang,
  theme = 'dark',
  onToggleTheme,
  catalog,
  taxonomy,
  onOpenMotif,
  onOpenOriginOnMap,
  onOpenHeritageSection,
  onOpenCollection,
  onNavigate,
}) => {
  const isAr = lang === 'ar';
  const isDark = theme === 'dark';
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  useBodyScrollLock(true);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, []);

  const starOfBethlehemMotif = useMemo(() => {
    return (
      catalog.find((m) => /star of bethlehem|nijmat beit lahem|نجمة بيت لحم/i.test(`${m.titleEn} ${m.titleAr}`)) ??
      catalog.find((m) => /bethlehem.*star|star.*bethlehem/i.test(`${m.titleEn} ${m.titleAr}`)) ??
      catalog.find((m) => m.origins.includes('bethlehem') && /star|نجمة/i.test(`${m.titleEn} ${m.titleAr}`)) ??
      null
    );
  }, [catalog]);

  const groupedResults = useMemo(() => {
    const q = normalizeSearchText(query);
    const tokens = tokenizeSearchQuery(query);
    const rawTrimmed = query.trim();
    const cleanNum = rawTrimmed.startsWith('#') ? rawTrimmed.slice(1) : rawTrimmed;
    const isNumericQuery = /^\d+$/.test(cleanNum);

    if (!q) {
      const shortcuts: PaletteItem[] = [
        {
          id: 'shortcut-christmas-col',
          group: 'shortcuts',
          titleEn: 'Christmas & Bethlehem Collection',
          titleAr: 'مجموعة عيد الميلاد وبيت لحم',
          subtitleEn: 'Browse curated Bethlehem & Nativity motifs in the Archive',
          subtitleAr: 'استعراض زخارف بيت لحم والميلاد المختارة في الأرشيف',
          icon: Star,
          accentClass: 'bg-[#F8F0DF] text-[#9B6E1C]',
          action: () => {
            onOpenCollection('christmas-bethlehem');
            onClose();
          },
        },
        {
          id: 'shortcut-star-bethlehem',
          group: 'shortcuts',
          titleEn: 'Star of Bethlehem',
          titleAr: 'نجمة بيت لحم',
          subtitleEn: starOfBethlehemMotif
            ? `Open motif #${starOfBethlehemMotif.index} • ${starOfBethlehemMotif.cols}×${starOfBethlehemMotif.rows}`
            : 'Read the Star of Bethlehem heritage story',
          subtitleAr: starOfBethlehemMotif
            ? `افتح الوحدة #${starOfBethlehemMotif.index} • ${starOfBethlehemMotif.cols}×${starOfBethlehemMotif.rows}`
            : 'اقرأ حكاية نجمة بيت لحم التراثية',
          badge: starOfBethlehemMotif ? `#${starOfBethlehemMotif.index}` : undefined,
          swatches: starOfBethlehemMotif?.palette.slice(0, 4).map((p) => p.hex),
          icon: Sparkles,
          accentClass: 'bg-[#F5E5E6] text-[#A8202A]',
          action: () => {
            if (starOfBethlehemMotif) {
              onOpenMotif(starOfBethlehemMotif);
            } else {
              onOpenHeritageSection('christmas');
            }
            onClose();
          },
        },
        {
          id: 'shortcut-ramallah-map',
          group: 'shortcuts',
          titleEn: 'Ramallah on Atlas',
          titleAr: 'رام الله على أطلس التراث',
          subtitleEn: 'Zoom the topographic Heritage Map to Ramallah (869 m)',
          subtitleAr: 'انتقل إلى رام الله على الخريطة الطبوغرافية (٨٦٩ م)',
          icon: MapPin,
          accentClass: 'bg-[#E9EEE6] text-[#3B5232]',
          action: () => {
            onOpenOriginOnMap('ramallah');
            onClose();
          },
        },
        {
          id: 'shortcut-studio',
          group: 'shortcuts',
          titleEn: 'Open Motif Studio',
          titleAr: 'افتح استوديو الغرز',
          subtitleEn: 'Paint cross-stitches with 4-way & 8-way live symmetry',
          subtitleAr: 'ارسم وحدات التطريز بتناظر ٤ و ٨ اتجاهات حي',
          icon: Scissors,
          accentClass: 'bg-[#F0EAE0] text-[#4A423A]',
          action: () => {
            onNavigate('studio');
            onClose();
          },
        },
        {
          id: 'shortcut-thobe',
          group: 'shortcuts',
          titleEn: 'Open Thobe Designer',
          titleAr: 'افتح مصمم الثوب',
          subtitleEn: 'Drape archive or studio motifs onto a digital Thobe',
          subtitleAr: 'جرّب زخارف الأرشيف أو تصاميمك على الثوب الرقمي',
          icon: Shirt,
          accentClass: 'bg-[#EFE3EC] text-[#7D2156]',
          action: () => {
            onNavigate('thobe');
            onClose();
          },
        },
        {
          id: 'shortcut-decoder',
          group: 'shortcuts',
          titleEn: "Decode a Woman's Thobe",
          titleAr: 'فكّ شيفرة الثوب الفلسطيني',
          subtitleEn: 'Explore regional dress codes, colors & life stages',
          subtitleAr: 'استكشف رموز الأثواب الإقليمية والألوان ومراحل العمر',
          icon: BookOpen,
          accentClass: 'bg-[#E4E9F2] text-[#223656]',
          action: () => {
            onOpenHeritageSection('women-dress');
            onClose();
          },
        },
        ...(onToggleTheme
          ? [
              {
                id: 'shortcut-toggle-theme',
                group: 'shortcuts' as ResultGroupKey,
                titleEn: isDark
                  ? 'Switch to Light Linen Mode'
                  : 'Switch to Obsidian Dark Mode',
                titleAr: isDark
                  ? 'التبديل إلى الوضع النهاري الكتاني'
                  : 'التبديل إلى الوضع الليلي الفحمي',
                subtitleEn: isDark
                  ? 'Warm unbleached linen & parchment atelier'
                  : 'Deep embroidered obsidian thobe & antique gold atelier',
                subtitleAr: isDark
                  ? 'مظهر الكتان الطبيعي والرق الدافئ'
                  : 'مظهر الثوب الفحمي والذهب العتيق',
                icon: isDark ? Sun : Moon,
                accentClass: isDark
                  ? 'bg-[#F8F0DF] text-[#9B6E1C]'
                  : 'bg-[#E4E9F2] text-[#223656]',
                action: () => {
                  onToggleTheme();
                  onClose();
                },
              },
            ]
          : []),
      ];
      return [{ key: 'shortcuts' as ResultGroupKey, items: shortcuts }];
    }

    const groups: Array<{ key: ResultGroupKey; items: PaletteItem[] }> = [];

    if (
      onToggleTheme &&
      q.length >= 2 &&
      tokens.length > 0 &&
      tokens.every((tok) => THEME_KEYWORDS.some((kw) => kw.startsWith(tok)))
    ) {
      groups.push({
        key: 'shortcuts',
        items: [
          {
            id: 'query-toggle-theme',
            group: 'shortcuts',
            titleEn: isDark
              ? 'Switch to Light Linen Mode'
              : 'Switch to Obsidian Dark Mode',
            titleAr: isDark
              ? 'التبديل إلى الوضع النهاري الكتاني'
              : 'التبديل إلى الوضع الليلي الفحمي',
            subtitleEn: isDark
              ? 'Warm unbleached linen & parchment atelier'
              : 'Deep embroidered obsidian thobe & antique gold atelier',
            subtitleAr: isDark
              ? 'مظهر الكتان الطبيعي والرق الدافئ'
              : 'مظهر الثوب الفحمي والذهب العتيق',
            icon: isDark ? Sun : Moon,
            accentClass: isDark
              ? 'bg-[#F8F0DF] text-[#9B6E1C]'
              : 'bg-[#E4E9F2] text-[#223656]',
            action: () => {
              onToggleTheme();
              onClose();
            },
          },
        ],
      });
    }

    // 1. Heritage Guide Chapters
    const chapterMatches = CHAPTER_ENTRIES.filter((ch) => {
      const hay = normalizeSearchText(`${ch.titleEn} ${ch.titleAr} ${ch.descEn} ${ch.descAr} ${ch.keywords}`);
      return matchesAllTokens(hay, tokens);
    }).map<PaletteItem>((ch) => ({
      id: `chapter-${ch.id}`,
      group: 'chapters',
      titleEn: ch.titleEn,
      titleAr: ch.titleAr,
      subtitleEn: ch.descEn,
      subtitleAr: ch.descAr,
      icon: ch.icon,
      accentClass: 'bg-[#F8F0DF] text-[#9B6E1C]',
      action: () => {
        onOpenHeritageSection(ch.id);
        onClose();
      },
    }));
    if (chapterMatches.length > 0) {
      groups.push({ key: 'chapters', items: chapterMatches });
    }

    // 2. Historic Palestinian Towns & Origins
    const originMatches = ALL_PLOT_ORIGINS.filter((region) => {
      const hay = normalizeSearchText(`${region.nameEn} ${region.nameAr} ${region.slug} ${region.signatureEn} ${region.signatureAr}`);
      return matchesAllTokens(hay, tokens);
    })
      .map((region) => ({
        region,
        count: taxonomy?.origins[region.slug] ?? 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map<PaletteItem>(({ region, count }) => ({
        id: `origin-${region.slug}`,
        group: 'origins',
        titleEn: region.nameEn,
        titleAr: region.nameAr,
        subtitleEn: region.signatureEn,
        subtitleAr: region.signatureAr,
        badge: `${count}`,
        elevationM: region.elevationM,
        icon: region.slug === 'all-areas' ? Compass : MapPin,
        accentClass: 'bg-[#E9EEE6] text-[#3B5232]',
        action: () => {
          onOpenOriginOnMap(region.slug);
          onClose();
        },
      }));
    if (originMatches.length > 0) {
      groups.push({ key: 'origins', items: originMatches });
    }

    // 3. Motif Symbolism Lore
    const loreMatches = MOTIF_LORE_ENTRIES.filter((entry) => {
      const hay = normalizeSearchText(`${entry.nameEn} ${entry.nameAr} ${entry.category} ${entry.meaningEn} ${entry.meaningAr} ${entry.keywords.join(' ')}`);
      return matchesAllTokens(hay, tokens);
    })
      .slice(0, 6)
      .map<PaletteItem>((entry) => ({
        id: `lore-${entry.id}`,
        group: 'lore',
        titleEn: entry.nameEn,
        titleAr: entry.nameAr,
        subtitleEn: entry.meaningEn,
        subtitleAr: entry.meaningAr,
        badge: entry.category,
        icon: ScrollText,
        accentClass: 'bg-[#EFE3EC] text-[#7D2156]',
        action: () => {
          onOpenHeritageSection('symbolism', isAr ? entry.nameAr : entry.nameEn);
          onClose();
        },
      }));
    if (loreMatches.length > 0) {
      groups.push({ key: 'lore', items: loreMatches });
    }

    // 4. Archive Motifs (top 10)
    const motifScored: Array<{ motif: MotifMeta; score: number }> = [];
    for (let i = 0; i < catalog.length; i += 1) {
      const m = catalog[i];
      const idxStr = String(m.index);
      const titleEnN = normalizeSearchText(m.titleEn);
      const titleArN = normalizeSearchText(m.titleAr ?? '');
      const originN = normalizeSearchText(m.originText ?? '');
      const originsJoined = normalizeSearchText(m.origins.join(' '));
      const themesJoined = normalizeSearchText(
        m.themes.map((t) => `${t} ${THEME_LABELS[t]?.en ?? ''} ${THEME_LABELS[t]?.ar ?? ''}`).join(' '),
      );
      const collectionsJoined = normalizeSearchText((m.collectionTags ?? []).join(' '));
      const fullHay = `${idxStr} ${titleEnN} ${titleArN} ${originsJoined} ${originN} ${themesJoined} ${collectionsJoined}`;

      let score = 0;
      if (isNumericQuery && idxStr === cleanNum) score = 100;
      else if (isNumericQuery && idxStr.startsWith(cleanNum)) score = 70;
      else if (titleEnN === q || titleArN === q) score = 95;
      else if (titleEnN.startsWith(q) || titleArN.startsWith(q)) score = 80;
      else if (titleEnN.includes(q) || titleArN.includes(q)) score = 60;
      else if (collectionsJoined.includes(q)) score = 45;
      else if (originsJoined.includes(q) || originN.includes(q)) score = 35;
      else if (themesJoined.includes(q)) score = 25;
      else if (tokens.length > 1 && matchesAllTokens(fullHay, tokens)) score = 40;

      if (score > 0) {
        motifScored.push({ motif: m, score });
      }
    }

    motifScored.sort((a, b) => b.score - a.score || a.motif.index - b.motif.index);
    const motifMatches = motifScored.slice(0, 10).map<PaletteItem>(({ motif }) => {
      const themeLabel = motif.themes[0] ? THEME_LABELS[motif.themes[0]] : undefined;
      return {
        id: `motif-${motif.id}`,
        group: 'motifs',
        titleEn: motif.titleEn,
        titleAr: motif.titleAr || motif.titleEn,
        subtitleEn: `${motif.originText || 'Palestine'}${themeLabel ? ` • ${themeLabel.en}` : ''} • ${motif.cols}×${motif.rows} • ${motif.stitchCount.toLocaleString()} stitches`,
        subtitleAr: `${motif.originText || 'فلسطين'}${themeLabel ? ` • ${themeLabel.ar}` : ''} • ${motif.cols}×${motif.rows} • ${motif.stitchCount.toLocaleString()} غرزة`,
        badge: `#${motif.index}`,
        swatches: motif.palette.slice(0, 4).map((p) => p.hex),
        icon: Sparkles,
        accentClass: 'bg-[#F5E5E6] text-[#A8202A]',
        action: () => {
          onOpenMotif(motif);
          onClose();
        },
      };
    });
    if (motifMatches.length > 0) {
      groups.push({ key: 'motifs', items: motifMatches });
    }

    return groups;
  }, [
    query,
    isAr,
    isDark,
    onToggleTheme,
    catalog,
    taxonomy,
    starOfBethlehemMotif,
    onClose,
    onNavigate,
    onOpenCollection,
    onOpenHeritageSection,
    onOpenMotif,
    onOpenOriginOnMap,
  ]);

  const flatItems = useMemo(
    () => groupedResults.flatMap((g) => g.items),
    [groupedResults],
  );

  const safeActiveIndex = Math.min(activeIndex, Math.max(0, flatItems.length - 1));

  useEffect(() => {
    const el = itemRefs.current.get(safeActiveIndex);
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [safeActiveIndex, flatItems.length]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (flatItems.length > 0) {
          setActiveIndex((idx) => (Math.min(idx, flatItems.length - 1) + 1) % flatItems.length);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (flatItems.length > 0) {
          setActiveIndex(
            (idx) => (Math.min(idx, flatItems.length - 1) - 1 + flatItems.length) % flatItems.length,
          );
        }
      } else if (e.key === 'Enter') {
        const target = flatItems[safeActiveIndex];
        if (target) {
          e.preventDefault();
          target.action();
        }
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [flatItems, safeActiveIndex, onClose]);

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#1B1815]/55 px-2.5 pt-[5vh] pb-4 backdrop-blur-xs sm:px-4 sm:pt-[10vh] sm:pb-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'البحث السريع في طراز' : 'Quick Search Command Palette'}
    >
      <div
        className="animate-fade-up flex max-h-[84dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#CFC2B0] bg-[#FFFDF9] shadow-2xl shadow-[#1B1815]/25 sm:max-h-[78vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-[#E6DDD0] bg-[#F7F3EC]/85 px-3.5 py-3 sm:gap-3 sm:px-4 sm:py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[#A8202A]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={
              isAr
                ? 'ابحث عن زخرفة، رقم #، مدينة، رمز، أو فصل تراثي...'
                : 'Search motifs, #index, towns, symbolism, or heritage chapters...'
            }
            className="w-full bg-transparent text-base text-[#1B1815] placeholder-[#7B7064] focus:outline-none"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label={isAr ? 'مسح البحث' : 'Clear search'}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6C6257] transition hover:bg-[#E6DDD0] hover:text-[#1B1815]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق البحث' : 'Close search'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#CFC2B0] bg-[#FFFDF9] text-[#4A423A] sm:hidden"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="hidden shrink-0 rounded-md border border-[#CFC2B0] bg-[#FFFDF9] px-2 py-0.5 font-mono text-[11px] font-medium text-[#6C6257] transition hover:border-[#A8202A] hover:text-[#A8202A] sm:inline-flex"
          >
            Esc
          </button>
        </div>

        {/* Results body */}
        <div className="flex-1 overflow-y-auto px-2 py-2">
          {flatItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F7F3EC] text-[#9B8D7E]">
                <Search className="h-5 w-5" />
              </div>
              <p className="font-serif text-lg font-bold text-[#1B1815]">
                {isAr ? 'لا توجد نتائج مطابقة' : 'No matching entries found'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#6C6257]">
                {isAr
                  ? 'جرّب البحث بكلمة مثل: بيت لحم، رام الله، سرو، قمر، نجمة، أو رقم وحدة مثل #12.'
                  : 'Try searching for "Bethlehem", "Ramallah", "cypress", "star", "Christmas", or a motif number like "#12".'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 py-1">
              {groupedResults.map((group) => {
                const heading = GROUP_LABELS[group.key];
                return (
                  <div key={group.key}>
                    <div className="flex items-center justify-between px-3 pb-1.5 pt-1">
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7B7064]">
                        {isAr ? heading.ar : heading.en}
                      </span>
                      <span className="font-mono text-[10px] text-[#9B8D7E]">
                        {group.items.length}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        runningIndex += 1;
                        const idx = runningIndex;
                        const active = idx === safeActiveIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            ref={(el) => {
                              if (el) itemRefs.current.set(idx, el);
                              else itemRefs.current.delete(idx);
                            }}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.action}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition ${
                              active
                                ? 'bg-[#F5E5E6]/80 text-[#1B1815] ring-1 ring-[#A8202A]/25'
                                : 'text-[#1B1815] hover:bg-[#F7F3EC]'
                            }`}
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.accentClass}`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`truncate font-semibold ${
                                    isAr ? 'font-arabic text-sm' : 'text-sm'
                                  } ${active ? 'text-[#85161F]' : 'text-[#1B1815]'}`}
                                >
                                  {isAr ? item.titleAr : item.titleEn}
                                </span>
                                {item.badge && (
                                  <span className="shrink-0 rounded-md bg-[#EFE8DC] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5C5349]">
                                    {item.badge}
                                  </span>
                                )}
                                {typeof item.elevationM === 'number' && (
                                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#E9EEE6] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#3B5232]">
                                    <Mountain className="h-2.5 w-2.5" />
                                    {item.elevationM}m
                                  </span>
                                )}
                                {!isAr && item.titleAr && item.titleAr !== item.titleEn && (
                                  <span className="hidden truncate font-arabic text-xs text-[#85161F]/80 sm:inline">
                                    {item.titleAr}
                                  </span>
                                )}
                              </div>
                              {(isAr ? item.subtitleAr : item.subtitleEn) && (
                                <p className="mt-0.5 truncate text-xs text-[#6C6257]">
                                  {isAr ? item.subtitleAr : item.subtitleEn}
                                </p>
                              )}
                            </div>

                            {item.swatches && item.swatches.length > 0 && (
                              <div className="hidden shrink-0 items-center -space-x-1 sm:flex">
                                {item.swatches.map((hex, si) => (
                                  <span
                                    key={si}
                                    className="h-3.5 w-3.5 rounded-full border border-[#FFFDF9] shadow-xs"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            )}

                            <ArrowRight
                              className={`h-4 w-4 shrink-0 transition ${
                                isAr ? 'rotate-180' : ''
                              } ${active ? 'text-[#A8202A] opacity-100' : 'text-[#9B8D7E] opacity-0'}`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Hint Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DDD0] bg-[#F7F3EC]/85 px-4 py-2 text-[11px] text-[#6C6257]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#CFC2B0] bg-[#FFFDF9] px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                ↑↓
              </kbd>
              {isAr ? 'تنقّل' : 'Navigate'}
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex items-center rounded border border-[#CFC2B0] bg-[#FFFDF9] px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                <CornerDownLeft className="h-2.5 w-2.5" />
              </kbd>
              {isAr ? 'فتح' : 'Select'}
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#CFC2B0] bg-[#FFFDF9] px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                Esc
              </kbd>
              {isAr ? 'إغلاق' : 'Close'}
            </span>
          </div>
          <span className="font-mono text-[10px] text-[#7B7064]">
            {isAr
              ? `${catalog.length.toLocaleString()} وحدة • ${ALL_PLOT_ORIGINS.length} موقع • ${MOTIF_LORE_ENTRIES.length} رمز`
              : `${catalog.length.toLocaleString()} motifs • ${ALL_PLOT_ORIGINS.length} origins • ${MOTIF_LORE_ENTRIES.length} symbols`}
          </span>
        </div>
      </div>
    </div>
  );
};
