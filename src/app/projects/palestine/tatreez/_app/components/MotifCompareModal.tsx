import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookMarked,
  Columns2,
  Palette,
  Sparkles,
  X,
} from 'lucide-react';
import type { DecodedMatrix, DmcColor, Lang, MatrixRenderStyle, MotifMeta } from '../types/tatreez';
import {
  CLOTH_PRESETS,
  REGIONAL_PALETTES,
  resolvePaletteOverride,
} from '../data/palettes';
import { estimateHours, findClosestDmc } from '../data/dmcColors';
import { getRegionLabel, THEME_LABELS } from '../data/regions';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { MotifCanvas } from './MotifCanvas';

export interface MotifCompareModalProps {
  motifA: MotifMeta | null;
  motifB: MotifMeta | null;
  lang: Lang;
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  initialPaletteId?: string;
  initialClothId?: string;
  onClose: () => void;
  onOpenMotif?: (motif: MotifMeta, paletteId?: string, clothId?: string) => void;
}

function getDmcList(hexes: string[]): DmcColor[] {
  const map = new Map<string, DmcColor>();
  for (const hex of hexes) {
    const dmc = findClosestDmc(hex);
    if (!map.has(dmc.code)) {
      map.set(dmc.code, dmc);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
}

function ProvenanceBadge({ motif, isAr }: { motif: MotifMeta; isAr: boolean }) {
  const isHeritage = motif.sourceCollection === 'heritage-books';
  if (isHeritage) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#C49238]/55 bg-[#FBF6EA] px-2 py-0.5 text-[10px] font-bold text-[#7A5714]">
        <BookMarked className="h-3 w-3" />
        <span>{isAr ? 'الكتب التراثية' : 'Heritage Books'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#A8202A]/25 bg-[#F5E5E6] px-2 py-0.5 text-[10px] font-bold text-[#85161F]">
      <span>{isAr ? 'أرشيف طرازين' : 'Tirazain'}</span>
    </span>
  );
}

function DmcChip({ dmc, variant }: { dmc: DmcColor; variant: 'shared' | 'onlyA' | 'onlyB' }) {
  const cls =
    variant === 'shared'
      ? 'border-[#4A5D3F]/35 bg-[#E9EEE6] text-[#2F3D27]'
      : variant === 'onlyA'
        ? 'border-[#A8202A]/30 bg-[#F8ECED] text-[#7A1822]'
        : 'border-[#2D4769]/30 bg-[#EAF0F7] text-[#1F3654]';
  return (
    <span
      title={`DMC ${dmc.code} — ${dmc.name}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${cls}`}
    >
      <span
        className="h-3 w-3 shrink-0 rounded-full border border-black/15"
        style={{ backgroundColor: dmc.hex }}
      />
      <span className="font-mono font-bold">{dmc.code}</span>
      <span className="hidden truncate sm:inline max-w-[120px] opacity-85">{dmc.name}</span>
    </span>
  );
}

export const MotifCompareModal: React.FC<MotifCompareModalProps> = ({
  motifA,
  motifB,
  lang,
  getDecodedMatrix,
  initialPaletteId = 'original',
  initialClothId = 'linen',
  onClose,
  onOpenMotif,
}) => {
  if (!motifA || !motifB) return null;
  return (
    <MotifCompareModalInner
      key={`${motifA.id}:${motifB.id}:${initialPaletteId}:${initialClothId}`}
      motifA={motifA}
      motifB={motifB}
      lang={lang}
      getDecodedMatrix={getDecodedMatrix}
      initialPaletteId={initialPaletteId}
      initialClothId={initialClothId}
      onClose={onClose}
      onOpenMotif={onOpenMotif}
    />
  );
};

const MotifCompareModalInner: React.FC<
  Omit<MotifCompareModalProps, 'motifA' | 'motifB'> & { motifA: MotifMeta; motifB: MotifMeta }
> = ({
  motifA,
  motifB,
  lang,
  getDecodedMatrix,
  initialPaletteId = 'original',
  initialClothId = 'linen',
  onClose,
  onOpenMotif,
}) => {
  const isAr = lang === 'ar';

  const [paletteId, setPaletteId] = useState(initialPaletteId);
  const [clothId, setClothId] = useState(() =>
    CLOTH_PRESETS.some((c) => c.id === initialClothId) ? initialClothId : 'linen',
  );
  const [style, setStyle] = useState<MatrixRenderStyle>('cross');

  useBodyScrollLock(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeCloth = useMemo(
    () => CLOTH_PRESETS.find((c) => c.id === clothId) ?? CLOTH_PRESETS[0],
    [clothId],
  );

  const data = useMemo(() => {
    if (!motifA || !motifB) return null;
    const matA = getDecodedMatrix(motifA.id);
    const matB = getDecodedMatrix(motifB.id);
    const palA = resolvePaletteOverride(
      matA ? matA.palette : motifA.palette.map((p) => p.hex),
      paletteId,
    );
    const palB = resolvePaletteOverride(
      matB ? matB.palette : motifB.palette.map((p) => p.hex),
      paletteId,
    );

    const dmcListA = getDmcList(palA);
    const dmcListB = getDmcList(palB);
    const codesA = new Set(dmcListA.map((d) => d.code));
    const codesB = new Set(dmcListB.map((d) => d.code));

    const shared = dmcListA.filter((d) => codesB.has(d.code));
    const onlyA = dmcListA.filter((d) => !codesB.has(d.code));
    const onlyB = dmcListB.filter((d) => !codesA.has(d.code));
    const unionCount = shared.length + onlyA.length + onlyB.length;
    const overlapPct = unionCount > 0 ? Math.round((shared.length / unionCount) * 100) : 0;

    return {
      matA,
      matB,
      palA,
      palB,
      shared,
      onlyA,
      onlyB,
      overlapPct,
    };
  }, [motifA, motifB, getDecodedMatrix, paletteId]);

  if (!motifA || !motifB || !data) return null;

  const formatOrigins = (m: MotifMeta) => {
    if (!m.origins.length) return isAr ? 'غير محدد' : 'Unspecified';
    return m.origins
      .map((slug) => {
        const lbl = getRegionLabel(slug);
        return isAr && lbl.ar ? lbl.ar : lbl.en;
      })
      .join(isAr ? '، ' : ', ');
  };

  const formatThemes = (m: MotifMeta) => {
    if (!m.themes.length) return isAr ? 'غير محدد' : 'Unspecified';
    return m.themes
      .map((slug) => {
        const lbl = THEME_LABELS[slug];
        return lbl ? (isAr ? lbl.ar : lbl.en) : slug;
      })
      .join(isAr ? '، ' : ', ');
  };

  const labelA = isAr ? motifA.titleAr || motifA.titleEn : motifA.titleEn;
  const labelB = isAr ? motifB.titleAr || motifB.titleEn : motifB.titleEn;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'مقارنة الوحدات' : 'Compare Motifs'}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#1B1815]/55 backdrop-blur-[2px]"
      />

      {/* Modal card */}
      <div className="relative z-10 flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl rounded-b-none border border-[#E6DDD0] bg-[#FAF6F0] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[92vh] sm:rounded-3xl sm:pb-0">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E6DDD0] bg-[#FFFDF9] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#A8202A]">
              <Columns2 className="h-3.5 w-3.5" />
              {isAr ? 'مقارنة بصرية وتقنية' : 'Side-by-Side Comparison'}
            </p>
            <h2 className="mt-0.5 truncate font-serif text-xl font-bold text-[#1B1815] sm:text-2xl">
              {labelA}{' '}
              <span className="mx-1 font-sans text-sm font-semibold text-[#C49238]">
                {isAr ? 'مقابل' : 'vs.'}
              </span>{' '}
              {labelB}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Synchronized Styling Controls */}
        <div className="flex flex-col gap-3 border-b border-[#E6DDD0] bg-[#FFFDF9]/80 px-5 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
              <Palette className="h-3.5 w-3.5 text-[#A8202A]" />
              {isAr ? 'اللوحة:' : 'Palette:'}
            </span>
            <select
              value={paletteId}
              onChange={(e) => setPaletteId(e.target.value)}
              className="rounded-full border border-[#E6DDD0] bg-[#F7F3EC] px-3 py-1 text-xs font-semibold text-[#1B1815] focus:border-[#A8202A] focus:outline-none"
            >
              {REGIONAL_PALETTES.map((rp) => (
                <option key={rp.id} value={rp.id}>
                  {isAr ? rp.nameAr : rp.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Synchronized Cloth (Linen / Black / Indigo) */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'القماش:' : 'Cloth:'}
              </span>
              <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5">
                {CLOTH_PRESETS.map((cl) => {
                  const active = clothId === cl.id;
                  return (
                    <button
                      key={cl.id}
                      type="button"
                      onClick={() => setClothId(cl.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                        active
                          ? 'bg-[#FFFDF9] text-[#A8202A] shadow-xs'
                          : 'text-[#5C5349] hover:text-[#1B1815]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/20"
                        style={{ backgroundColor: cl.bg }}
                      />
                      <span className="hidden sm:inline">{isAr ? cl.shortAr : cl.shortEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Synchronized Style (Stitch × / Matrix) */}
            <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'cross', label: isAr ? 'غرز ×' : 'Stitch ×' },
                  { id: 'block', label: isAr ? 'مصفوفة' : 'Matrix' },
                ] as Array<{ id: MatrixRenderStyle; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStyle(opt.id)}
                  className={`rounded-full px-2.5 py-1 transition ${
                    style === opt.id
                      ? 'bg-[#FFFDF9] text-[#A8202A] shadow-xs'
                      : 'text-[#5C5349] hover:text-[#1B1815]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {/* Side-by-side Live MotifCanvas Previews */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(
              [
                { motif: motifA, mat: data.matA, pal: data.palA, tag: isAr ? 'أ' : 'A', accent: 'border-[#A8202A]/35' },
                { motif: motifB, mat: data.matB, pal: data.palB, tag: isAr ? 'ب' : 'B', accent: 'border-[#2D4769]/35' },
              ] as const
            ).map(({ motif, mat, pal, tag, accent }) => (
              <div
                key={motif.id}
                className={`min-w-0 overflow-hidden rounded-2xl border bg-[#FFFDF9] shadow-xs ${accent}`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#EFE8DC] px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                        tag === (isAr ? 'أ' : 'A') ? 'bg-[#A8202A]' : 'bg-[#2D4769]'
                      }`}
                    >
                      {tag}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#6C6257]">
                      #{motif.index}
                    </span>
                    <h3 className="truncate font-serif text-sm font-bold text-[#1B1815]">
                      {isAr ? motif.titleAr || motif.titleEn : motif.titleEn}
                    </h3>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <ProvenanceBadge motif={motif} isAr={isAr} />
                    {onOpenMotif && (
                      <button
                        type="button"
                        onClick={() => onOpenMotif(motif, paletteId, clothId)}
                        title={isAr ? 'فتح تفاصيل الوحدة' : 'Open motif details'}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Explicit height + min-w-0 container to avoid ResizeObserver loops */}
                <div className="relative h-44 w-full min-w-0 sm:h-60">
                  <MotifCanvas
                    matrix={mat}
                    palette={pal}
                    cloth={activeCloth}
                    style={style}
                    padding={14}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Side-by-side Metrics Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E6DDD0] bg-[#F7F3EC] text-[#5C5349]">
                    <th className="w-36 px-4 py-2.5 text-start text-[10px] font-bold uppercase tracking-wider">
                      {isAr ? 'المعيار' : 'Metric'}
                    </th>
                    <th className="px-4 py-2.5 text-start font-serif text-sm font-bold text-[#7A1822]">
                      #{motifA.index} {labelA}
                    </th>
                    <th className="px-4 py-2.5 text-start font-serif text-sm font-bold text-[#1F3654]">
                      #{motifB.index} {labelB}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DC]">
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#6C6257]">
                      {isAr ? 'الأبعاد (عمود×صف)' : 'Dimensions'}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      {motifA.cols}×{motifA.rows}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      {motifB.cols}×{motifB.rows}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#6C6257]">
                      {isAr ? 'عدد الغرز' : 'Stitch Count'}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      {motifA.stitchCount.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      {motifB.stitchCount.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#6C6257]">
                      {isAr ? 'الوقت التقديري' : 'Est. Hours'}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      ~{estimateHours(motifA.stitchCount)}h
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      ~{estimateHours(motifB.stitchCount)}h
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#6C6257]">
                      {isAr ? 'عدد الألوان' : 'Color Count'}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      {data.palA.length}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#1B1815]">
                      {data.palB.length}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#6C6257]">
                      {isAr ? 'الأصل الجغرافي' : 'Origin(s)'}
                    </td>
                    <td className="px-4 py-2.5 text-[#1B1815]">{formatOrigins(motifA)}</td>
                    <td className="px-4 py-2.5 text-[#1B1815]">{formatOrigins(motifB)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#6C6257]">
                      {isAr ? 'الموضوع' : 'Theme(s)'}
                    </td>
                    <td className="px-4 py-2.5 text-[#1B1815]">{formatThemes(motifA)}</td>
                    <td className="px-4 py-2.5 text-[#1B1815]">{formatThemes(motifB)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#6C6257]">
                      {isAr ? 'المصدر والتوثيق' : 'Provenance'}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col items-start gap-1">
                        <ProvenanceBadge motif={motifA} isAr={isAr} />
                        {motifA.sourceCitation && (
                          <span className="text-[10px] text-[#6C6257]">
                            {motifA.sourceCitation}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col items-start gap-1">
                        <ProvenanceBadge motif={motifB} isAr={isAr} />
                        {motifB.sourceCitation && (
                          <span className="text-[10px] text-[#6C6257]">
                            {motifB.sourceCitation}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Shared vs Unique DMC Floss Codes */}
          <div className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1B1815]">
                <Sparkles className="h-3.5 w-3.5 text-[#C49238]" />
                {isAr ? 'مقارنة رموز خيوط DMC' : 'Shared vs. Unique DMC Floss Codes'}
              </div>
              <span className="rounded-full bg-[#E9EEE6] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#2F3D27]">
                {data.overlapPct}% {isAr ? 'تطابق لوني' : 'palette overlap'}
              </span>
            </div>

            <div className="space-y-4">
              {/* Shared */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-[#2F3D27]">
                  {isAr
                    ? `ألوان مشتركة بين الوحدتين (${data.shared.length})`
                    : `Shared Threads (${data.shared.length})`}
                </p>
                {data.shared.length === 0 ? (
                  <p className="text-xs italic text-[#8E8376]">
                    {isAr ? 'لا توجد رموز DMC مشتركة في اللوحة الحالية.' : 'No shared DMC codes in the active palette.'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {data.shared.map((d) => (
                      <DmcChip key={d.code} dmc={d} variant="shared" />
                    ))}
                  </div>
                )}
              </div>

              {/* Unique A & B */}
              <div className="grid grid-cols-1 gap-4 border-t border-[#EFE8DC] pt-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[#7A1822]">
                    {isAr
                      ? `فقط في #${motifA.index} (${data.onlyA.length})`
                      : `Only in #${motifA.index} (${data.onlyA.length})`}
                  </p>
                  {data.onlyA.length === 0 ? (
                    <p className="text-xs italic text-[#8E8376]">
                      {isAr ? 'لا توجد ألوان منفردة.' : 'None — all colors are shared.'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {data.onlyA.map((d) => (
                        <DmcChip key={d.code} dmc={d} variant="onlyA" />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[#1F3654]">
                    {isAr
                      ? `فقط في #${motifB.index} (${data.onlyB.length})`
                      : `Only in #${motifB.index} (${data.onlyB.length})`}
                  </p>
                  {data.onlyB.length === 0 ? (
                    <p className="text-xs italic text-[#8E8376]">
                      {isAr ? 'لا توجد ألوان منفردة.' : 'None — all colors are shared.'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {data.onlyB.map((d) => (
                        <DmcChip key={d.code} dmc={d} variant="onlyB" />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
