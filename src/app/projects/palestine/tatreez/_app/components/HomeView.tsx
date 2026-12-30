import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid,
  History,
  MapPin,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import type { ActiveView, ArchiveTaxonomy, DecodedMatrix, HeritageSectionId, Lang, MotifMeta, TatreezTheme } from '../types/tatreez';
import { CLOTH_PRESETS, REGIONAL_PALETTES, resolvePaletteOverride } from '../data/palettes';
import { REGIONS, THEME_LABELS } from '../data/regions';
import { MotifCanvas } from './MotifCanvas';

interface HomeViewProps {
  lang: Lang;
  theme?: TatreezTheme;
  catalog: MotifMeta[];
  taxonomy: ArchiveTaxonomy | null;
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  onNavigate: (view: ActiveView) => void;
  onFilterByOrigin: (originSlug: string) => void;
  onFilterByTheme: (themeSlug: string) => void;
  onOpenMotif: (motif: MotifMeta, paletteId?: string, clothId?: string) => void;
  onOpenHeritageSection?: (section: HeritageSectionId) => void;
  onOpenCollection?: (collectionId: string) => void;
  onOpenOriginOnMap?: (originSlug: string) => void;
}

const SPOTLIGHT_REGIONS = ['ramallah', 'hebron', 'bethlehem', 'gaza', 'beersheba', 'galilee'];

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  theme = 'dark',
  catalog,
  taxonomy,
  getDecodedMatrix,
  onNavigate,
  onFilterByOrigin,
  onFilterByTheme,
  onOpenMotif,
  onOpenHeritageSection,
  onOpenCollection,
  onOpenOriginOnMap,
}) => {
  const isAr = lang === 'ar';
  const isDark = theme === 'dark';
  const totalMotifsCount = taxonomy?.totalMotifs ?? (catalog.length || 1080);
  const cardCloth = isDark ? CLOTH_PRESETS[2] : CLOTH_PRESETS[0];

  // Pick curated iconic motifs for the living hero loom
  const heroMotifs = useMemo(() => {
    if (!catalog.length) return [];
    const byId = new Map(catalog.map((m) => [m.id, m]));
    const picked = (taxonomy?.featuredIds ?? [])
      .map((id) => byId.get(id))
      .filter((m): m is MotifMeta => Boolean(m));
    if (picked.length >= 4) return picked.slice(0, 8);
    return catalog
      .filter((m) => m.extractionMethod === 'grid_lines' && m.stitchCount >= 120 && m.stitchCount <= 2200)
      .slice(0, 8);
  }, [catalog, taxonomy]);

  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaletteId, setHeroPaletteId] = useState('ramallah');
  const [heroClothOverride, setHeroClothOverride] = useState<string | null>(null);
  const heroClothId = heroClothOverride ?? (theme === 'dark' ? 'black' : 'linen');
  const [isPlaying, setIsPlaying] = useState(true);
  const [animKey, setAnimKey] = useState(0);

  const handleStepHero = (delta: number) => {
    if (heroMotifs.length <= 1) return;
    setHeroIdx((i) => (i + delta + heroMotifs.length) % heroMotifs.length);
    setAnimKey((k) => k + 1);
  };

  const activeMotif = heroMotifs[heroIdx % Math.max(1, heroMotifs.length)] ?? null;
  const activeMatrix = activeMotif ? getDecodedMatrix(activeMotif.id) : null;
  const activeCloth = CLOTH_PRESETS.find((c) => c.id === heroClothId) ?? CLOTH_PRESETS[0];
  const activePalette = useMemo(() => {
    if (!activeMatrix) return [];
    return resolvePaletteOverride(activeMatrix.palette, heroPaletteId);
  }, [activeMatrix, heroPaletteId]);

  useEffect(() => {
    if (!isPlaying || heroMotifs.length <= 1) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setHeroIdx((i) => (i + 1) % heroMotifs.length);
      setAnimKey((k) => k + 1);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [isPlaying, heroMotifs.length, animKey, heroIdx]);

  const themeSamples = useMemo(() => {
    const out: Record<string, MotifMeta | undefined> = {};
    const isBalanced = (m: MotifMeta) => {
      const ratio = m.cols / Math.max(1, m.rows);
      return m.cols <= 60 && m.rows <= 60 && ratio >= 0.65 && ratio <= 1.6;
    };
    for (const slug of Object.keys(taxonomy?.themes ?? {})) {
      out[slug] =
        catalog.find(
          (m) => m.themes.includes(slug) && m.sourceCollection === 'heritage-books' && isBalanced(m),
        ) ??
        catalog.find(
          (m) => m.themes.includes(slug) && isBalanced(m) && m.stitchCount >= 80 && m.stitchCount <= 900,
        ) ??
        catalog.find((m) => m.themes.includes(slug));
    }
    return out;
  }, [catalog, taxonomy]);

  const regionSamples = useMemo(() => {
    const out: Record<string, MotifMeta | undefined> = {};
    const isBalanced = (m: MotifMeta) => {
      const ratio = m.cols / Math.max(1, m.rows);
      return m.cols <= 60 && m.rows <= 60 && ratio >= 0.65 && ratio <= 1.6;
    };
    for (const slug of SPOTLIGHT_REGIONS) {
      out[slug] =
        catalog.find(
          (m) => m.origins.includes(slug) && m.sourceCollection === 'heritage-books' && isBalanced(m),
        ) ??
        catalog.find(
          (m) => m.origins.includes(slug) && isBalanced(m) && m.stitchCount >= 120 && m.stitchCount <= 2000,
        ) ??
        catalog.find((m) => m.origins.includes(slug));
    }
    return out;
  }, [catalog]);

  const totalStitchesFormatted = taxonomy
    ? taxonomy.totalStitches >= 1_000_000
      ? `${(taxonomy.totalStitches / 1_000_000).toFixed(2)}M+`
      : `${Math.round(taxonomy.totalStitches / 1_000).toLocaleString()}K+`
    : '—';
  const totalOrigins = taxonomy
    ? Object.keys(taxonomy.origins).filter((slug) => slug !== 'all-areas').length
    : REGIONS.length;
  const totalThemes = taxonomy ? Object.keys(taxonomy.themes).length : 8;

  return (
    <div className="animate-fade-up">
      {/* HERO: Living Tatreez Loom */}
      <section className="relative overflow-hidden border-b border-[#E6DDD0] bg-gradient-to-b from-[#FFFDF9] via-[#F7F3EC] to-[#EFE8DC]/70">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-7 px-3.5 py-7 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          {/* Editorial copy */}
          <div className="space-y-5 sm:space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#A8202A]/25 bg-[#F5E5E6]/70 px-3.5 py-1 text-xs font-semibold text-[#85161F]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#A8202A]" />
              <span>
                {isAr
                  ? 'التراث الثقافي غير المادي — اليونسكو'
                  : 'UNESCO Intangible Cultural Heritage'}
              </span>
            </div>

            <div className="space-y-2.5 sm:space-y-3">
              <h1 className="font-serif text-[2.25rem] font-bold leading-[1.08] tracking-tight text-[#1B1815] sm:text-6xl sm:leading-[1.03] lg:text-7xl">
                {isAr ? (
                  <span className="font-arabic block leading-[1.2]">
                    خيوطٌ من ذاكرة، <span className="text-[#A8202A]">تُعاد حياكتها رقمياً</span>
                  </span>
                ) : (
                  <>
                    Threads of memory,{' '}
                    <span className="italic text-[#A8202A]">woven into living matrices.</span>
                  </>
                )}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#5C5349] sm:text-lg">
                {isAr
                  ? `استكشف ${totalMotifsCount.toLocaleString()} وحدة تطريز فلسطينية موثّقة من أرشيف طرازين والمراجع التراثية، مُحوّلة إلى مصفوفات دقيقة قابلة لتغيير الألوان فوراً، مع استوديو تفاعلي لبناء زخارفك الخاصة ومصمم ثوب رقمي.`
                  : `Explore ${totalMotifsCount.toLocaleString()} documented Palestinian tatreez motifs from the Tirazain archive and scholarly heritage books — extracted into crisp, recolorable stitch matrices ready to remix, animate, design from scratch, and drape onto a digital Thobe.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:gap-3">
              <button
                onClick={() => onNavigate('archive')}
                className="group inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#A8202A] px-5 py-2.5 text-sm font-semibold text-[#FFFDF9] shadow-md shadow-[#A8202A]/20 transition hover:bg-[#85161F] sm:flex-none sm:px-6 sm:py-3"
              >
                <BookOpen className="h-4 w-4" />
                <span>{isAr ? 'تصفّح الأرشيف' : 'Explore Archive'}</span>
                <ArrowRight className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5`} />
              </button>

              <button
                onClick={() => onNavigate('studio')}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[#1B1815]/20 bg-[#FFFDF9] px-5 py-2.5 text-sm font-semibold text-[#1B1815] transition hover:border-[#A8202A] hover:text-[#A8202A] sm:flex-none sm:px-6 sm:py-3"
              >
                <Scissors className="h-4 w-4" />
                <span>{isAr ? 'استوديو الغرز' : 'Motif Studio'}</span>
              </button>
            </div>

            {/* Subtle capability row */}
            <div className="grid grid-cols-1 gap-3 border-t border-[#E6DDD0] pt-5 sm:grid-cols-3 sm:gap-4 sm:pt-6">
              <div>
                <div className="flex items-center gap-1.5 text-[#A8202A]">
                  <Grid className="h-3.5 w-3.5" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    {isAr ? 'مصفوفات دقيقة' : 'Exact Matrices'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6C6257]">
                  {isAr ? 'تصدير JSON و CSV و OXS و SVG' : 'Export JSON, CSV, SVG & .OXS'}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[#4A5D3F]">
                  <Palette className="h-3.5 w-3.5" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    {isAr ? 'تلوين فوري' : 'Live Recolor'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6C6257]">
                  {isAr ? 'لوحات ألوان المناطق وخيوط DMC' : 'Regional palettes & DMC floss'}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[#C49238]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    {isAr ? 'بناء بالتناظر' : 'Symmetry Loom'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6C6257]">
                  {isAr ? 'مرآة ٤ و ٨ اتجاهات مع ختم الأرشيف' : '4-way & 8-way mirror studio'}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Living Stitch Loom */}
          <div className="relative lg:col-span-6">
            {isDark && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-3xl opacity-80 blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle at 30% 25%, rgba(168,32,42,0.22), transparent 58%), radial-gradient(circle at 75% 80%, rgba(196,146,56,0.16), transparent 55%)',
                }}
              />
            )}
            <div className={`atelier-card relative overflow-hidden rounded-2xl p-3 sm:p-4 ${isDark ? 'border-[#E8BE68]/25' : ''}`}>
              {/* Top strip inside loom */}
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#A8202A]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#A8202A]">
                      #{activeMotif?.index ?? '—'}
                    </span>
                    <span className="truncate font-serif text-lg font-bold text-[#1B1815]">
                      {activeMotif ? (isAr ? activeMotif.titleAr || activeMotif.titleEn : activeMotif.titleEn) : 'Loading loom...'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#6C6257]">
                    {activeMotif?.titleAr && !isAr && (
                      <span className="font-arabic text-sm text-[#85161F]">{activeMotif.titleAr}</span>
                    )}
                    {activeMotif && (
                      <span className="font-mono text-[11px]">
                        {activeMotif.cols}×{activeMotif.rows} • {activeMotif.stitchCount.toLocaleString()}{' '}
                        {isAr ? 'غرزة' : 'stitches'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                  {heroMotifs.length > 1 && (
                    <div className="hidden items-center gap-0.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] p-0.5 sm:flex">
                      <button
                        type="button"
                        onClick={() => handleStepHero(-1)}
                        title={isAr ? 'الزخرفة السابقة' : 'Previous motif'}
                        aria-label={isAr ? 'الزخرفة السابقة' : 'Previous motif'}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[#4A423A] transition hover:bg-[#EFE8DC] hover:text-[#A8202A]"
                      >
                        <ChevronLeft className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
                      </button>
                      <span className="px-1 font-mono text-[10px] font-semibold text-[#6C6257]">
                        {(heroIdx % heroMotifs.length) + 1}/{heroMotifs.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepHero(1)}
                        title={isAr ? 'الزخرفة التالية' : 'Next motif'}
                        aria-label={isAr ? 'الزخرفة التالية' : 'Next motif'}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[#4A423A] transition hover:bg-[#EFE8DC] hover:text-[#A8202A]"
                      >
                        <ChevronRight className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setAnimKey((k) => k + 1)}
                    title={isAr ? 'إعادة تشغيل الغرز' : 'Replay stitch animation'}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A] hover:text-[#A8202A]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    title={isPlaying ? 'Pause cycling' : 'Auto cycle motifs'}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] hover:border-[#A8202A] hover:text-[#A8202A]"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  {activeMotif && (
                    <button
                      type="button"
                      onClick={() => onOpenMotif(activeMotif, heroPaletteId, heroClothId)}
                      className="rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3 py-1 text-xs font-semibold text-[#1B1815] hover:border-[#A8202A] hover:text-[#A8202A]"
                    >
                      {isAr ? 'معاينة' : 'Inspect'}
                    </button>
                  )}
                </div>
              </div>

              {/* Animated stitch canvas */}
              <div
                onClick={() => activeMotif && onOpenMotif(activeMotif, heroPaletteId, heroClothId)}
                className="relative h-[268px] cursor-pointer overflow-hidden rounded-xl border border-[#E6DDD0] sm:h-[380px] lg:h-[400px]"
              >
                <MotifCanvas
                  matrix={activeMatrix}
                  palette={activePalette}
                  cloth={activeCloth}
                  style="cross"
                  padding={16}
                  animateStitches
                  animationKey={`${activeMotif?.id}-${animKey}`}
                  animationDurationMs={2400}
                />
              </div>

              {/* Interactive live controls right under the loom */}
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                {/* Palette switcher */}
                <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                  <span className="me-0.5 shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                    {isAr ? 'الألوان:' : 'Thread:'}
                  </span>
                  {REGIONAL_PALETTES.slice(0, 6).map((rp) => {
                    const active = heroPaletteId === rp.id;
                    return (
                      <button
                        key={rp.id}
                        onClick={() => setHeroPaletteId(rp.id)}
                        title={isAr ? rp.nameAr : rp.nameEn}
                        className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'border-[#A8202A] bg-[#F5E5E6] text-[#85161F]'
                            : 'border-[#E6DDD0] bg-[#FFFDF9] text-[#5C5349] hover:border-[#CFC2B0]'
                        }`}
                      >
                        {rp.colors.length > 0 ? (
                          <span className="flex -space-x-1">
                            {rp.colors.slice(0, 3).map((hex, i) => (
                              <span
                                key={i}
                                className="h-2.5 w-2.5 rounded-full border border-white"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        ) : (
                          <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-[#A8202A] via-[#C49238] to-[#213354]" />
                        )}
                        <span className="sm:hidden xl:inline">{isAr ? rp.shortAr : rp.shortEn}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Fabric switcher */}
                <div className="flex shrink-0 items-center gap-2 sm:gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                    {isAr ? 'القماش:' : 'Cloth:'}
                  </span>
                  {CLOTH_PRESETS.slice(0, 4).map((cl) => (
                    <button
                      key={cl.id}
                      onClick={() => setHeroClothOverride(cl.id)}
                      title={isAr ? cl.nameAr : cl.nameEn}
                      className={`h-6 w-6 rounded-full border-2 transition sm:h-5 sm:w-5 ${
                        heroClothId === cl.id
                          ? 'scale-110 border-[#A8202A] ring-2 ring-[#A8202A]/25'
                          : 'border-[#CFC2B0]'
                      }`}
                      style={{ backgroundColor: cl.bg }}
                    />
                  ))}
                </div>
              </div>

              {/* Motif selector dots + touch-friendly mobile stepper */}
              {heroMotifs.length > 1 && (
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepHero(-1)}
                    aria-label={isAr ? 'الزخرفة السابقة' : 'Previous motif'}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] sm:hidden"
                  >
                    <ChevronLeft className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                  <div className="flex items-center gap-1.5">
                    {heroMotifs.map((m, i) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setHeroIdx(i);
                          setAnimKey((k) => k + 1);
                        }}
                        title={m.titleEn}
                        className={`h-2 rounded-full transition-all ${
                          i === heroIdx % heroMotifs.length
                            ? 'w-7 bg-[#A8202A]'
                            : 'w-2 bg-[#CFC2B0] hover:bg-[#A8202A]/50'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStepHero(1)}
                    aria-label={isAr ? 'الزخرفة التالية' : 'Next motif'}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9] text-[#4A423A] sm:hidden"
                  >
                    <ChevronRight className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Telemetry strip — clean gap-px grid avoids mobile 2x2 border artifact */}
      <section className="border-b border-[#E6DDD0] bg-[#E6DDD0]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-px sm:grid-cols-4">
          {[
            { labelEn: 'Documented Motifs', labelAr: 'وحدة تطريز موثّقة', value: totalMotifsCount.toLocaleString("en-US") },
            { labelEn: 'Historic Origins', labelAr: 'مدينة وقرية تاريخية', value: `${totalOrigins}+` },
            { labelEn: 'Cultural Themes', labelAr: 'تصنيف تراثي', value: String(totalThemes) },
            { labelEn: 'Extracted Cross-Stitches', labelAr: 'غرزة مستخرجة رقمياً', value: totalStitchesFormatted },
          ].map((stat, idx) => (
            <div key={idx} className="bg-[#FFFDF9] px-3.5 py-5 text-center sm:px-6 sm:py-7">
              <div className="font-serif text-3xl font-bold text-[#A8202A] sm:text-5xl">{stat.value}</div>
              <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6C6257] sm:text-xs sm:tracking-[0.14em]">
                {isAr ? stat.labelAr : stat.labelEn}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Explore by Cultural Theme strip */}
      <section className="mx-auto max-w-[1440px] px-3.5 pt-10 sm:px-6 sm:pt-14 lg:px-8">
        <div className="mb-5 flex flex-col justify-between gap-2 sm:mb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#4A5D3F]">
              {isAr ? 'موضوعات التطريز' : 'Curated Themes'}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-[#1B1815] sm:text-4xl">
              {isAr ? 'استكشف حسب الموضوع التراثي' : 'Browse by Cultural Theme'}
            </h2>
          </div>
          <button
            onClick={() => onNavigate('archive')}
            className="text-sm font-semibold text-[#A8202A] hover:underline"
          >
            {isAr
              ? `عرض جميع التصاميم (${totalMotifsCount.toLocaleString()}) ←`
              : `View all ${totalMotifsCount.toLocaleString()} →`}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3.5 lg:grid-cols-8">
          {Object.entries(taxonomy?.themes ?? {}).map(([slug, count]) => {
            const lbl = THEME_LABELS[slug] ?? { en: slug, ar: slug };
            const sample = themeSamples[slug];
            const mat = sample ? getDecodedMatrix(sample.id) : null;
            return (
              <button
                key={slug}
                onClick={() => onFilterByTheme(slug)}
                className="atelier-card atelier-card-hover group flex flex-col overflow-hidden rounded-2xl text-center"
              >
                <div className="h-24 w-full border-b border-[#EFE8DC]">
                  <MotifCanvas matrix={mat} cloth={cardCloth} style="cross" padding={8} />
                </div>
                <div className="p-2.5">
                  <div className="truncate font-serif text-sm font-bold text-[#1B1815] group-hover:text-[#A8202A]">
                    {isAr ? lbl.ar : lbl.en}
                  </div>
                  <div className="font-mono text-[10px] text-[#6C6257]">{count}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Regional Heritage Spotlights */}
      <section className="mx-auto max-w-[1440px] px-3.5 py-11 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:mb-8 sm:flex-row sm:items-end sm:gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A8202A]">
              {isAr ? 'المدارس الجغرافية للتطريز' : 'Regional Embroidery Traditions'}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-[#1B1815] sm:text-4xl">
              {isAr ? 'لكل مدينةٍ حكايةٌ ولون' : 'Every village carries its own thread.'}
            </h2>
          </div>
          <button
            onClick={() => onNavigate('map')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#A8202A] hover:underline"
          >
            <Compass className="h-4 w-4" />
            <span>{isAr ? 'استكشف الخريطة التفاعلية' : 'Open Interactive Heritage Map'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SPOTLIGHT_REGIONS.map((slug) => {
            const region = REGIONS.find((r) => r.slug === slug);
            if (!region) return null;
            const pal = REGIONAL_PALETTES.find((p) => p.id === region.paletteId) ?? REGIONAL_PALETTES[1];
            const count = taxonomy?.origins[slug] ?? 0;
            const sample = regionSamples[slug];
            const sampleMat = sample ? getDecodedMatrix(sample.id) : null;
            const samplePal = sampleMat ? resolvePaletteOverride(sampleMat.palette, region.paletteId) : [];

            return (
              <article
                key={slug}
                className="atelier-card atelier-card-hover group relative flex overflow-hidden rounded-2xl text-start"
              >
                <button
                  type="button"
                  onClick={() => onFilterByOrigin(slug)}
                  aria-label={isAr ? `تصفّح نقوش ${region.nameAr}` : `Browse ${region.nameEn} motifs`}
                  className="absolute inset-0 z-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A8202A]"
                />
                <div className="pointer-events-none relative z-10 h-34 w-28 shrink-0 border-e border-[#E6DDD0] sm:h-40 sm:w-36">
                  {sampleMat ? (
                    <MotifCanvas
                      matrix={sampleMat}
                      palette={samplePal}
                      cloth={cardCloth}
                      style="cross"
                      padding={10}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-[#EFE8DC] text-xs text-[#6C6257]">
                      {region.nameEn}
                    </div>
                  )}
                </div>
                <div className="pointer-events-none relative z-10 flex flex-1 flex-col justify-between p-3 sm:p-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-xl font-bold text-[#1B1815] group-hover:text-[#A8202A] sm:text-2xl">
                        {isAr ? region.nameAr : region.nameEn}
                      </h3>
                      <span className="font-mono text-xs font-semibold text-[#6C6257]">{count}</span>
                    </div>
                    <p className="font-arabic text-sm font-medium text-[#A8202A]">
                      {isAr ? region.nameEn : region.nameAr}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#5C5349]">
                      {isAr ? region.descAr : region.descEn}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex -space-x-1">
                      {pal.colors.slice(0, 5).map((hex, i) => (
                        <span
                          key={i}
                          className="h-3.5 w-3.5 rounded-full border border-[#FFFDF9]"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      {onOpenOriginOnMap && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenOriginOnMap(slug);
                          }}
                          title={
                            isAr
                              ? `عرض ${region.nameAr} على الأطلس الطبوغرافي`
                              : `View ${region.nameEn} on the Topographic Atlas`
                          }
                          className="pointer-events-auto relative z-20 inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-2 py-0.5 text-[10px] font-semibold text-[#4A423A] transition hover:border-[#A8202A]/60 hover:bg-[#F5E5E6] hover:text-[#A8202A]"
                        >
                          <MapPin className="h-3 w-3 text-[#A8202A]" />
                          <span>{isAr ? 'الأطلس' : 'Atlas'}</span>
                        </button>
                      )}
                      <span className="text-[11px] font-semibold text-[#A8202A] opacity-80 transition group-hover:opacity-100">
                        {isAr ? 'استعراض ←' : 'Browse →'}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Tatreez Heritage & Stories editorial showcase */}
      <section className="mx-auto max-w-[1440px] px-4 pb-12 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#C49238]">
              <ScrollText className="h-3.5 w-3.5" />
              {isAr ? 'الذاكرة والحكايات' : 'Heritage Journal & Stories'}
            </p>
            <h2 className="mt-1 font-serif text-4xl font-bold text-[#1B1815]">
              {isAr ? 'تراث التطريز وحكاياته' : 'Tatreez Heritage & Stories'}
            </h2>
          </div>
          <button
            onClick={() => (onOpenHeritageSection ? onOpenHeritageSection('timeline') : onNavigate('heritage'))}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A8202A] hover:underline"
          >
            <span>{isAr ? 'افتح دليل التراث الكامل' : 'Explore the full Heritage Guide'}</span>
            <ArrowRight className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1: Christmas & Bethlehem Tatreez */}
          <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#C49238]/40 bg-gradient-to-br from-[#5B111A] via-[#7A1822] to-[#3B0C13] p-6 text-[#FFFDF9] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="relative z-10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C574]/40 bg-[#C49238]/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F4D993]">
                  <Sparkles className="h-3 w-3" />
                  {isAr ? 'بيت لحم والميلاد' : 'Bethlehem Edition'}
                </span>
              </div>
              <h3 className="font-serif text-2xl font-bold leading-snug">
                {isAr ? 'عيد الميلاد وتطريز بيت لحم' : 'Christmas & Bethlehem Tatreez'}
              </h3>
              <p className="text-xs leading-relaxed text-[#F5E6D3]/90">
                {isAr
                  ? 'نجمة بيت لحم الثمانية، ثوب الملك المطرّز بالقصب الذهبي، الشطوة، وحكايات تعاونيات بيت لحم وبيت جالا وبيت ساحور.'
                  : 'The eight-pointed Star of Bethlehem, gold-couched Thob al-Malak, coin-crowned Shatweh, and artisan Christmas ornaments from Bethlehem, Beit Jala & Beit Sahour.'}
              </p>
            </div>
            <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2">
              <button
                onClick={() => (onOpenHeritageSection ? onOpenHeritageSection('christmas') : onNavigate('heritage'))}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E8C574] px-4 py-2 text-xs font-bold text-[#3B0C13] transition hover:bg-[#F5DCA0]"
              >
                <span>{isAr ? 'اقرأ القصة' : 'Read Story'}</span>
                <ArrowRight className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
              </button>
              {onOpenCollection && (
                <button
                  onClick={() => onOpenCollection('christmas-bethlehem')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#FFFDF9]/30 bg-white/10 px-3 py-2 text-xs font-semibold text-[#FFFDF9] transition hover:bg-white/20"
                >
                  <span>{isAr ? 'عرض الوحدات' : 'View Motifs'}</span>
                </button>
              )}
            </div>
            <div className="pointer-events-none absolute -bottom-10 -end-10 h-40 w-40 rotate-45 border-[14px] border-[#E8C574]/15" />
          </div>

          {/* Card 2: Living History Timeline */}
          <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#4A5D3F]/30 bg-gradient-to-br from-[#2B3725] via-[#3A4A32] to-[#1D231A] p-6 text-[#F7F3EC] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="relative z-10 space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9D6BE]/30 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#DCE6D3]">
                <History className="h-3 w-3" />
                {isAr ? '٦ حقب تاريخية' : '6 Historical Eras'}
              </span>
              <h3 className="font-serif text-2xl font-bold leading-snug">
                {isAr ? 'تاريخ التطريز عبر العصور' : 'Living History: Canaanite Roots to UNESCO 2021'}
              </h3>
              <p className="text-xs leading-relaxed text-[#DEE4D8]/90">
                {isAr
                  ? 'رحلة عبر آلاف السنين من الجذور الكنعانية والعصر العثماني إلى نكبة ١٩٤٨، وأثواب الانتفاضة الأولى، وإدراج اليونسكو عام ٢٠٢١.'
                  : 'Trace Tatreez from Canaanite geometry and the 1850–1948 village golden age through 1948 camp preservation, Intifada dresses, and the 2021 UNESCO inscription.'}
              </p>
            </div>
            <div className="relative z-10 mt-6 flex items-center gap-2">
              <button
                onClick={() => (onOpenHeritageSection ? onOpenHeritageSection('timeline') : onNavigate('heritage'))}
                className="tz-preserve-light inline-flex items-center gap-1.5 rounded-full bg-[#F7F3EC] px-4 py-2 text-xs font-bold text-[#1D231A] transition hover:bg-white"
              >
                <span>{isAr ? 'تصفّح الخط الزمني' : 'Open Timeline'}</span>
                <ArrowRight className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div className="pointer-events-none absolute -bottom-10 -end-10 h-40 w-40 rounded-full border-[16px] border-[#C9D6BE]/10" />
          </div>

          {/* Card 3: Women's Dress Hidden Language */}
          <div
            className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              isDark
                ? 'border-[#E04550]/35 bg-gradient-to-br from-[#241516] via-[#2D171B] to-[#3C161F] text-[#F5EFE6]'
                : 'border-[#A8202A]/25 bg-gradient-to-br from-[#FFFDF9] via-[#F7EFE8] to-[#F3E2E3] text-[#1B1815]'
            }`}
          >
            <div className="relative z-10 space-y-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  isDark
                    ? 'border-[#E8BE68]/40 bg-[#E8BE68]/15 text-[#F2CC78]'
                    : 'border-[#A8202A]/25 bg-[#A8202A]/10 text-[#85161F]'
                }`}
              >
                <BookOpen className="h-3 w-3" />
                {isAr ? 'شفرات الثوب' : 'Interactive Decoder'}
              </span>
              <h3 className={`font-serif text-2xl font-bold leading-snug ${isDark ? 'text-[#F5EFE6]' : 'text-[#1B1815]'}`}>
                {isAr ? 'ما يرويه الثوب الفلسطيني' : "The Hidden Language of Women's Clothes"}
              </h3>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-[#E3D5C8]/90' : 'text-[#5C5349]'}`}>
                {isAr
                  ? 'كيف عبّر لون القماش وزخارف القبة والذيل عن القرية، والزواج، والحداد، والمهر؟ جرّب أداة فكّ شيفرة الثوب حسب المنطقة والمرحلة العمرية.'
                  : 'Discover how indigo, crimson, coin headdresses, and chest panels spoke a woman’s village, marital status, mourning, and protection — with an interactive decoder.'}
              </p>
            </div>
            <div className="relative z-10 mt-6 flex items-center gap-2">
              <button
                onClick={() => (onOpenHeritageSection ? onOpenHeritageSection('women-dress') : onNavigate('heritage'))}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#A8202A] px-4 py-2 text-xs font-bold text-[#FFFDF9] transition hover:bg-[#85161F]"
              >
                <span>{isAr ? 'فكّ شيفرة الثوب' : 'Decode a Thobe'}</span>
                <ArrowRight className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div className={`pointer-events-none absolute -bottom-10 -end-10 h-36 w-36 rotate-45 border-[12px] ${isDark ? 'border-[#E8BE68]/15' : 'border-[#A8202A]/10'}`} />
          </div>
        </div>
      </section>

      {/* Studio & Thobe showcase cards */}
      <section className="mx-auto max-w-[1440px] px-3.5 pb-6 sm:px-6 sm:pb-8 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
          <div
            className={`relative overflow-hidden rounded-2xl border p-5 text-[#F7F3EC] sm:p-8 ${
              isDark
                ? 'border-[#E8BE68]/30 bg-gradient-to-br from-[#1B1412] via-[#15100F] to-[#241913]'
                : 'border-[#1B1815]/10 bg-[#1B1815]'
            }`}
          >
            <div className="relative z-10 max-w-md space-y-3.5 sm:space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C49238]/20 px-3 py-1 text-xs font-semibold text-[#E8C574]">
                <Scissors className="h-3.5 w-3.5" />
                {isAr ? 'استوديو بناء الغرز' : 'Motif Builder Atelier'}
              </span>
              <h3 className="font-serif text-2xl font-bold leading-tight sm:text-4xl">
                {isAr ? 'ارسم زخرفتك الخاصة بتناظر هندسي حي' : 'Compose new motifs with live symmetry.'}
              </h3>
              <p className="text-sm leading-relaxed text-[#D8CFC2]">
                {isAr
                  ? 'لوحة رسم كاملة بمرايا ٤ و ٨ اتجاهات، استيراد أي صورة وتحويلها لمصفوفة غرز، وختم أي زخرفة من الأرشيف مباشرة فوق تصميمك مع تصدير JSON و OXS و SVG.'
                  : `Paint cross-stitches with 4-way and 8-way mirrors, convert any uploaded image into a stitch matrix, stamp motifs straight from the ${totalMotifsCount.toLocaleString()}-piece archive, and export printable charts or machine-ready files.`}
              </p>
              <button
                onClick={() => onNavigate('studio')}
                className="inline-flex items-center gap-2 rounded-full bg-[#C49238] px-5 py-2.5 text-sm font-semibold text-[#1B1815] transition hover:bg-[#D8A84C]"
              >
                <span>{isAr ? 'افتح الاستوديو' : 'Launch Motif Studio'}</span>
                <ArrowRight className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div className="pointer-events-none absolute -bottom-10 -end-10 h-56 w-56 rotate-45 border-[18px] border-[#A8202A]/25" />
            <div className="pointer-events-none absolute -bottom-4 -end-4 h-36 w-36 rotate-45 border-[10px] border-[#C49238]/20" />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#A8202A]/20 bg-[#A8202A] p-5 text-[#FFFDF9] sm:p-8">
            <div className="relative z-10 max-w-md space-y-3.5 sm:space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#FFFDF9]">
                <Sparkles className="h-3.5 w-3.5" />
                {isAr ? 'مصمم الثوب الفلسطيني' : 'Thobe Visualizer'}
              </span>
              <h3 className="font-serif text-2xl font-bold leading-tight sm:text-4xl">
                {isAr ? 'جرّب الزخارف على القبة والأكمام والبنائق' : 'Drape archive motifs onto a Thobe.'}
              </h3>
              <p className="text-sm leading-relaxed text-[#F7E6E7]">
                {isAr
                  ? 'اختر أي وحدة من الأرشيف أو من تصاميمك الشخصية وضعها على القبة، البنائق الجانبية، الأكمام، أو الذيل بألوان متناغمة وحمّل صورة عملك.'
                  : 'Assign any archive motif or custom creation to the chest panel (Qobba), side panels (Banayiq), sleeves (Kom), and hem (Dail) with unified regional palettes and PNG export.'}
              </p>
              <button
                onClick={() => onNavigate('thobe')}
                className="tz-preserve-light tz-preserve-light-crimson inline-flex items-center gap-2 rounded-full bg-[#FFFDF9] px-5 py-2.5 text-sm font-semibold text-[#85161F] transition hover:bg-[#F7F3EC]"
              >
                <span>{isAr ? 'صمّم ثوبك الآن' : 'Design a Thobe'}</span>
                <ArrowRight className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div className="pointer-events-none absolute -bottom-12 -end-8 h-60 w-60 rounded-full border-[24px] border-white/10" />
          </div>
        </div>
      </section>
    </div>
  );
};
