import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  Copy,
  Download,
  Printer,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { DecodedMatrix, DmcColor, Lang, MotifMeta } from '../types/tatreez';
import {
  estimateHours,
  estimateSkeinMeters,
  estimateSkeins,
  findClosestDmc,
  workingMetersPerSkein,
} from '../data/dmcColors';
import { REGIONAL_PALETTES, resolvePaletteOverride } from '../data/palettes';
import { countPerColor } from '../utils/rle';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';

export interface FlossShoppingDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  favoritedMotifs: MotifMeta[];
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  globalPaletteId: string;
}

const AIDA_COUNTS = [11, 14, 16, 18, 28] as const;
type AidaCount = (typeof AIDA_COUNTS)[number];
const FLOSS_CHECKED_KEY = 'tiraz-floss-checked-v1';

interface AggregatedFlossRow {
  dmc: DmcColor;
  stitches: number;
  meters: number;
  skeins: number;
  motifCount: number;
  motifIndices: number[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getMotifAttribution(m: MotifMeta): string {
  if (m.sourceCollection === 'heritage-books') {
    return m.sourceCitation || m.attributionNote || 'Scholarly Heritage Chart';
  }
  return m.attributionNote || 'Illustration from Tirazain (www.tirazain.com)';
}

export const FlossShoppingDrawer: React.FC<FlossShoppingDrawerProps> = ({
  open,
  onClose,
  lang,
  favoritedMotifs,
  getDecodedMatrix,
  globalPaletteId,
}) => {
  const isAr = lang === 'ar';
  const [aidaCount, setAidaCount] = useState<AidaCount>(14);
  const [strands, setStrands] = useState<2 | 3>(2);
  const [copied, setCopied] = useState(false);
  const [printBlocked, setPrintBlocked] = useState(false);
  const [checkedCodes, setCheckedCodes] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = window.localStorage.getItem(FLOSS_CHECKED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((v): v is string => typeof v === 'string'));
        }
      }
    } catch {
      // ignore storage errors
    }
    return new Set();
  });

  const activePalette = useMemo(
    () => REGIONAL_PALETTES.find((p) => p.id === globalPaletteId) ?? REGIONAL_PALETTES[0],
    [globalPaletteId],
  );

  const perSkeinMeters = workingMetersPerSkein(strands);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const { rows, totalStitches, totalMeters, totalSkeins, totalHours, tirazainCount, heritageCount } =
    useMemo(() => {
      const grouped = new Map<
        string,
        { dmc: DmcColor; stitches: number; motifSet: Set<number> }
      >();
      let tStitches = 0;
      let tTirazain = 0;
      let tHeritage = 0;

      for (const motif of favoritedMotifs) {
        if (motif.sourceCollection === 'heritage-books') tHeritage += 1;
        else tTirazain += 1;

        const mat = getDecodedMatrix(motif.id);
        const origHexes = mat ? mat.palette : motif.palette.map((p) => p.hex);
        const resolvedHexes = resolvePaletteOverride(origHexes, globalPaletteId);
        const counts = mat ? countPerColor(mat.cells, resolvedHexes.length) : [];

        for (let i = 0; i < resolvedHexes.length; i++) {
          const hex = resolvedHexes[i];
          const stitchCount = mat ? (counts[i] ?? 0) : (motif.palette[i]?.count ?? 0);
          if (stitchCount <= 0) continue;

          const dmc = findClosestDmc(hex);
          const existing = grouped.get(dmc.code);
          if (existing) {
            existing.stitches += stitchCount;
            existing.motifSet.add(motif.index);
          } else {
            grouped.set(dmc.code, {
              dmc,
              stitches: stitchCount,
              motifSet: new Set([motif.index]),
            });
          }
          tStitches += stitchCount;
        }
      }

      const aggregated: AggregatedFlossRow[] = Array.from(grouped.values())
        .map((entry) => {
          const meters = estimateSkeinMeters(entry.stitches, aidaCount);
          const skeins = estimateSkeins(entry.stitches, aidaCount, strands);
          const motifIndices = Array.from(entry.motifSet).sort((a, b) => a - b);
          return {
            dmc: entry.dmc,
            stitches: entry.stitches,
            meters,
            skeins,
            motifCount: motifIndices.length,
            motifIndices,
          };
        })
        .sort((a, b) => b.stitches - a.stitches || a.dmc.code.localeCompare(b.dmc.code));

      const tMeters = Number(
        aggregated.reduce((sum, r) => sum + r.meters, 0).toFixed(2),
      );
      const tSkeins = aggregated.reduce((sum, r) => sum + r.skeins, 0);

      return {
        rows: aggregated,
        totalStitches: tStitches,
        totalMeters: tMeters,
        totalSkeins: tSkeins,
        totalHours: tStitches > 0 ? estimateHours(tStitches) : 0,
        tirazainCount: tTirazain,
        heritageCount: tHeritage,
      };
    }, [favoritedMotifs, getDecodedMatrix, globalPaletteId, aidaCount, strands]);

  if (!open) return null;

  const toggleCheck = (code: string) => {
    setCheckedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      try {
        window.localStorage.setItem(FLOSS_CHECKED_KEY, JSON.stringify([...next]));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleExportCsv = () => {
    const csvEsc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const header = ['Checked', 'DMC Code', 'Thread Name', 'Hex', 'Stitches', 'Working Meters', 'Skeins (8m 6-strand)', 'Motif Count'];
    const body = rows.map((r) => [
      checkedCodes.has(r.dmc.code) ? 'Yes' : 'No',
      r.dmc.code,
      r.dmc.name,
      r.dmc.hex,
      r.stitches,
      r.meters.toFixed(2),
      r.skeins,
      r.motifCount,
    ]);
    const csv = `\uFEFF${[header, ...body].map((line) => line.map(csvEsc).join(',')).join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tatreez-dmc-floss-${aidaCount}ct-${strands}str.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const buildPlainTextChecklist = (): string => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const lines: string[] = [];

    if (isAr) {
      lines.push('طراز | قائمة تسوّق خيوط التطريز (DMC)');
      lines.push(`التاريخ: ${dateStr}`);
      lines.push(`القماش: إيتامين ${aidaCount === 28 ? '28ct (على خيطين)' : `${aidaCount}ct`} · ${strands} فتل | اللوحة اللونية: ${activePalette.nameAr}`);
      lines.push(
        `المجموع: ${favoritedMotifs.length} وحدات · ${rows.length} لون DMC · ${totalStitches.toLocaleString()} غرزة · ${totalMeters.toFixed(2)} م خيط عمل · ${totalSkeins} شلّة (٨ م / ٦ فتل ≈ ${perSkeinMeters} م عمل) · ~${totalHours} ساعة`,
      );
      lines.push('');
      lines.push('الخيوط المطلوبة:');
      for (const r of rows) {
        const mark = checkedCodes.has(r.dmc.code) ? '[x]' : '[ ]';
        lines.push(
          `${mark} DMC ${r.dmc.code} (${r.dmc.name}) — ${r.skeins} شلّة (٨ م) · ${r.meters.toFixed(2)} م · ${r.stitches.toLocaleString()} غرزة · ${r.motifCount} وحدات`,
        );
      }
      lines.push('');
      lines.push('الوحدات المضمّنة والمصادر:');
      for (const m of favoritedMotifs) {
        lines.push(`- #${m.index} ${m.titleAr || m.titleEn} (${m.titleEn}) — ${getMotifAttribution(m)}`);
      }
      lines.push('');
      lines.push(`ملاحظة: الكميات تقديرية لغرزة الإكس بـ${strands} فتل (شلّة DMC القياسية = 8 أمتار × 6 فتل ≈ ${perSkeinMeters} م خيط عمل).`);
      lines.push('المصادر والتوثيق: Tirazain (www.tirazain.com) والكتب التراثية الفلسطينية الموثّقة.');
    } else {
      lines.push('Tiraz | DMC Thread Shopping List');
      lines.push(`Date: ${dateStr}`);
      lines.push(`Fabric: ${aidaCount === 28 ? '28ct evenweave (over 2)' : `${aidaCount}ct Aida`} · ${strands} strands | Palette: ${activePalette.nameEn}`);
      lines.push(
        `Totals: ${favoritedMotifs.length} motifs · ${rows.length} DMC colors · ${totalStitches.toLocaleString()} stitches · ${totalMeters.toFixed(2)} m working · ${totalSkeins} skeins (8m / 6-str ≈ ${perSkeinMeters} m working) · ~${totalHours} hrs`,
      );
      lines.push('');
      lines.push('Thread Checklist:');
      for (const r of rows) {
        const mark = checkedCodes.has(r.dmc.code) ? '[x]' : '[ ]';
        lines.push(
          `${mark} DMC ${r.dmc.code} — ${r.dmc.name} | ${r.skeins} skein${r.skeins === 1 ? '' : 's'} (8m) | ${r.meters.toFixed(2)} m | ${r.stitches.toLocaleString()} sts | ${r.motifCount} motif${r.motifCount === 1 ? '' : 's'}`,
        );
      }
      lines.push('');
      lines.push('Included Motifs & Attribution:');
      for (const m of favoritedMotifs) {
        lines.push(`- #${m.index} ${m.titleEn}${m.titleAr ? ` (${m.titleAr})` : ''} — ${getMotifAttribution(m)}`);
      }
      lines.push('');
      lines.push(`Note: Estimates assume ${strands}-strand full cross-stitch on standard 8m 6-strand DMC skeins (${perSkeinMeters} m working thread per skein).`);
      lines.push('Sources & Attribution: Tirazain (www.tirazain.com) & documented Palestinian heritage books.');
    }

    return lines.join('\n');
  };

  const handleCopy = async () => {
    const text = buildPlainTextChecklist();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // ignore
      }
      ta.remove();
    }
  };

  const handlePrint = () => {
    setPrintBlocked(false);
    const win = window.open('', '_blank', 'width=840,height=920');
    if (!win) {
      setPrintBlocked(true);
      return;
    }

    const dir = isAr ? 'rtl' : 'ltr';
    const dateStr = new Date().toISOString().slice(0, 10);
    const rowsHtml = rows
      .map((r) => {
        const isChecked = checkedCodes.has(r.dmc.code);
        return `
          <tr>
            <td style="text-align:center;font-size:15px;">${isChecked ? '&#9745;' : '&#9744;'}</td>
            <td>
              <span class="swatch" style="background:${escapeHtml(r.dmc.hex)};"></span>
              <strong>DMC ${escapeHtml(r.dmc.code)}</strong>
            </td>
            <td>${escapeHtml(r.dmc.name)}</td>
            <td class="num">${r.stitches.toLocaleString()}</td>
            <td class="num">${r.meters.toFixed(2)} m</td>
            <td class="num"><strong>${r.skeins}</strong></td>
            <td class="num">${r.motifCount}</td>
          </tr>
        `;
      })
      .join('');

    const motifsHtml = favoritedMotifs
      .map((m) => {
        const title = isAr
          ? `${escapeHtml(m.titleAr || m.titleEn)} <span class="muted">(${escapeHtml(m.titleEn)})</span>`
          : `${escapeHtml(m.titleEn)}${m.titleAr ? ` <span class="muted">(${escapeHtml(m.titleAr)})</span>` : ''}`;
        return `<li><strong>#${m.index}</strong> ${title} &mdash; <span class="muted">${escapeHtml(getMotifAttribution(m))}</span></li>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="${isAr ? 'ar' : 'en'}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(isAr ? 'طراز — قائمة تسوّق خيوط التطريز' : 'Tiraz — DMC Thread Shopping List')}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: Georgia, "Times New Roman", "Segoe UI", Tahoma, sans-serif;
      color: #1B1815;
      background: #fff;
      margin: 28px;
      line-height: 1.5;
    }
    .header {
      border-bottom: 2px solid #A8202A;
      padding-bottom: 14px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
    }
    .eyebrow {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #A8202A;
      font-weight: 700;
      margin: 0 0 4px 0;
    }
    h1 { margin: 0; font-size: 26px; }
    .meta { font-size: 12px; color: #5C5349; }
    .stats {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 18px;
    }
    .stat {
      border: 1px solid #E6DDD0;
      background: #FAF6F0;
      border-radius: 10px;
      padding: 10px 12px;
    }
    .stat-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #6C6257; }
    .stat-val { font-size: 18px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12.5px; }
    th, td { border-bottom: 1px solid #E6DDD0; padding: 8px 6px; text-align: start; }
    th {
      background: #F7F3EC;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #5C5349;
      border-top: 1px solid #E6DDD0;
    }
    .num { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; text-align: end; }
    .swatch {
      display: inline-block;
      width: 12px;
      height: 12px;
      border-radius: 3px;
      border: 1px solid rgba(27,24,21,0.22);
      vertical-align: middle;
      margin-inline-end: 6px;
    }
    h2 { font-size: 14px; margin: 16px 0 8px; color: #1B1815; }
    ul { margin: 0; padding-inline-start: 18px; font-size: 11.5px; }
    li { margin-bottom: 4px; }
    .muted { color: #6C6257; }
    .footer {
      margin-top: 22px;
      padding-top: 12px;
      border-top: 1px solid #E6DDD0;
      font-size: 11px;
      color: #6C6257;
    }
    .print-bar { margin-bottom: 16px; }
    .print-btn {
      background: #A8202A;
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 8px 18px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      body { margin: 12mm; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">${escapeHtml(isAr ? 'طباعة القائمة' : 'Print Checklist')}</button>
  </div>
  <div class="header">
    <div>
      <p class="eyebrow">${escapeHtml(isAr ? 'طراز | قائمة تسوّق الخيوط' : 'Tiraz | طراز · Floss Planner')}</p>
      <h1>${escapeHtml(isAr ? 'قائمة خيوط DMC المطلوبة' : 'DMC Thread Shopping List')}</h1>
    </div>
    <div class="meta">
      <div>${escapeHtml(dateStr)}</div>
      <div>${escapeHtml(isAr ? `قماش إيتامين ${aidaCount === 28 ? '28ct (على خيطين)' : `${aidaCount}ct`} · ${strands} فتل` : `${aidaCount === 28 ? '28ct over 2' : `${aidaCount}ct Aida`} · ${strands} strands`)} &middot; ${escapeHtml(isAr ? activePalette.nameAr : activePalette.nameEn)}</div>
    </div>
  </div>
  <div class="stats">
    <div class="stat">
      <div class="stat-label">${escapeHtml(isAr ? 'إجمالي الغرز' : 'Total Stitches')}</div>
      <div class="stat-val">${totalStitches.toLocaleString()}</div>
    </div>
    <div class="stat">
      <div class="stat-label">${escapeHtml(isAr ? 'إجمالي الأمتار' : 'Total Meters')}</div>
      <div class="stat-val">${totalMeters.toFixed(1)} m</div>
    </div>
    <div class="stat">
      <div class="stat-label">${escapeHtml(isAr ? 'شلل DMC (٨م)' : '8m DMC Skeins')}</div>
      <div class="stat-val">${totalSkeins}</div>
    </div>
    <div class="stat">
      <div class="stat-label">${escapeHtml(isAr ? 'الوقت التقديري' : 'Est. Hours')}</div>
      <div class="stat-val">~${totalHours}h</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:36px;"></th>
        <th>${escapeHtml(isAr ? 'رمز DMC' : 'DMC Code')}</th>
        <th>${escapeHtml(isAr ? 'اسم اللون' : 'Thread Name')}</th>
        <th class="num">${escapeHtml(isAr ? 'الغرز' : 'Stitches')}</th>
        <th class="num">${escapeHtml(isAr ? 'الأمتار' : 'Meters')}</th>
        <th class="num">${escapeHtml(isAr ? 'شلل (٨م)' : 'Skeins (8m)')}</th>
        <th class="num">${escapeHtml(isAr ? 'الوحدات' : 'Motifs')}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <h2>${escapeHtml(isAr ? `الوحدات المضمّنة والمصادر (${favoritedMotifs.length})` : `Included Motifs & Attribution (${favoritedMotifs.length})`)}</h2>
  <ul>${motifsHtml}</ul>
  <div class="footer">
    ${escapeHtml(
      isAr
        ? `تقدير الاستهلاك مبني على غرزة الإكس بـ${strands} فتل وشلل DMC القياسية (8 أمتار × 6 فتل ≈ ${perSkeinMeters} م خيط عمل). تعود حقوق الرسوم الأصلية إلى Tirazain (www.tirazain.com) والكتب التراثية الفلسطينية المذكورة أعلاه.`
        : `Thread estimates assume ${strands}-strand full cross-stitch using standard 8m 6-strand DMC skeins (${perSkeinMeters} m working thread per skein). Original motif attributions belong to Tirazain (www.tirazain.com) and the documented Palestinian heritage books listed above.`,
    )}
  </div>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'قائمة تسوّق الخيوط' : 'Thread Shopping List'}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#1B1815]/45 backdrop-blur-[2px] transition-opacity"
      />

      {/* Slide-over panel anchored to logical end */}
      <aside className="fixed inset-y-0 end-0 z-10 flex h-dvh max-h-dvh w-full max-w-lg flex-col border-s border-[#E6DDD0] bg-[#FAF6F0] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E6DDD0] bg-[#FFFDF9] px-5 py-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#A8202A]">
              <ShoppingBag className="h-3.5 w-3.5" />
              {isAr ? 'مخطط الخيوط والمفضلة' : 'Favorites Floss Planner'}
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-bold text-[#1B1815]">
              {isAr ? 'قائمة الخيوط (DMC)' : 'Thread Shopping List'}
            </h2>
            <p className="mt-0.5 text-xs text-[#6C6257]">
              {isAr
                ? `تجميع ${favoritedMotifs.length} وحدات مفضّلة بلوحة: ${activePalette.nameAr}`
                : `Aggregated from ${favoritedMotifs.length} favorited motif${favoritedMotifs.length === 1 ? '' : 's'} · ${activePalette.nameEn}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#F7F3EC] text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Fabric Count & KPI Summary */}
        <div className="space-y-3 border-b border-[#E6DDD0] bg-[#FFFDF9]/75 px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6C6257]">
              {isAr ? 'كثافة القماش:' : 'Fabric Count:'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5">
                {AIDA_COUNTS.map((ct) => {
                  const active = aidaCount === ct;
                  return (
                    <button
                      key={ct}
                      type="button"
                      onClick={() => setAidaCount(ct)}
                      title={ct === 28 ? '28ct evenweave stitched over 2 (= 14ct)' : `${ct}ct Aida`}
                      className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold transition ${
                        active
                          ? 'bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                          : 'text-[#5C5349] hover:text-[#1B1815]'
                      }`}
                    >
                      {ct === 28 ? '28/2' : `${ct}ct`}
                    </button>
                  );
                })}
              </div>
              <div className="inline-flex rounded-full border border-[#E6DDD0] bg-[#F7F3EC] p-0.5">
                {([2, 3] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStrands(st)}
                    className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold transition ${
                      strands === st
                        ? 'bg-[#1B1815] text-[#FFFDF9] shadow-xs'
                        : 'text-[#5C5349] hover:text-[#1B1815]'
                    }`}
                  >
                    {st} {isAr ? 'فتل' : 'str'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'الغرز' : 'Stitches'}
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#1B1815]">
                {totalStitches.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'الأمتار' : 'Meters'}
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#1B1815]">
                {totalMeters.toFixed(1)}m
              </div>
            </div>
            <div className="rounded-xl border border-[#C49238]/40 bg-[#FBF6EA] px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A5714]">
                {isAr ? 'شلل (٨م)' : '8m Skeins'}
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#7A5714]">
                {totalSkeins}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'الوقت' : 'Est. Hours'}
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#1B1815]">
                ~{totalHours}h
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6C6257]">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F3EC] px-2 py-0.5 font-medium">
              <Sparkles className="h-3 w-3 text-[#A8202A]" />
              {rows.length} {isAr ? 'درجات DMC فريدة' : 'unique DMC codes'}
            </span>
            {tirazainCount > 0 && (
              <span className="rounded-full bg-[#F5E5E6] px-2 py-0.5 font-medium text-[#85161F]">
                Tirazain: {tirazainCount}
              </span>
            )}
            {heritageCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF6EA] px-2 py-0.5 font-medium text-[#7A5714]">
                <BookMarked className="h-3 w-3" />
                {isAr ? 'كتب تراثية' : 'Heritage Books'}: {heritageCount}
              </span>
            )}
          </div>
        </div>

        {/* Scrollable DMC List */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {rows.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#CFC2B0] bg-[#FFFDF9] px-6 py-12 text-center">
              <ShoppingBag className="h-8 w-8 text-[#B5A99A]" />
              <p className="mt-3 font-serif text-lg font-bold text-[#1B1815]">
                {isAr ? 'لا توجد خيوط لحسابها بعد' : 'No threads to aggregate yet'}
              </p>
              <p className="mt-1 text-xs text-[#6C6257]">
                {isAr
                  ? 'أضف وحدات من الأرشيف إلى المفضلة لبناء قائمة الشراء تلقائياً.'
                  : 'Favorite motifs in the Archive to automatically build your DMC skein list.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {rows.map((r) => {
                const isChecked = checkedCodes.has(r.dmc.code);
                return (
                  <button
                    key={r.dmc.code}
                    type="button"
                    onClick={() => toggleCheck(r.dmc.code)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-start transition ${
                      isChecked
                        ? 'border-[#E6DDD0] bg-[#F2ECE3] opacity-65'
                        : 'border-[#E6DDD0] bg-[#FFFDF9] hover:border-[#C49238]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        isChecked
                          ? 'border-[#4A5D3F] bg-[#4A5D3F] text-white'
                          : 'border-[#CFC2B0] bg-white'
                      }`}
                    >
                      {isChecked && <Check className="h-3.5 w-3.5" />}
                    </span>

                    <span
                      className="h-8 w-8 shrink-0 rounded-lg border border-[#1B1815]/15 shadow-inner"
                      style={{ backgroundColor: r.dmc.hex }}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span
                          className={`font-mono text-xs font-bold text-[#1B1815] ${
                            isChecked ? 'line-through' : ''
                          }`}
                        >
                          DMC {r.dmc.code}
                        </span>
                        <span
                          className={`truncate text-xs font-medium text-[#5C5349] ${
                            isChecked ? 'line-through' : ''
                          }`}
                        >
                          {r.dmc.name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#6C6257]">
                        <span className="font-mono">{r.stitches.toLocaleString()} {isAr ? 'غرزة' : 'sts'}</span>
                        <span>&middot;</span>
                        <span className="font-mono">{r.meters.toFixed(2)} m</span>
                        <span>&middot;</span>
                        <span>
                          {r.motifCount}{' '}
                          {isAr
                            ? r.motifCount === 1
                              ? 'وحدة'
                              : 'وحدات'
                            : r.motifCount === 1
                              ? 'motif'
                              : 'motifs'}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 rounded-lg border border-[#C49238]/35 bg-[#FBF6EA] px-2.5 py-1 text-center">
                      <div className="font-mono text-sm font-bold leading-none text-[#7A5714]">
                        {r.skeins}
                      </div>
                      <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#7A5714]/85">
                        {isAr ? 'شلّة' : r.skeins === 1 ? 'skein' : 'skeins'}
                      </div>
                    </div>
                  </button>
                );
              })}

              <div className="mt-4 rounded-xl border border-[#E6DDD0] bg-[#FFFDF9]/80 p-3 text-[11px] leading-relaxed text-[#6C6257]">
                <p className="font-semibold text-[#4A423A]">
                  {isAr ? 'ملاحظة القياس والمصادر' : 'Estimation & Attribution'}
                </p>
                <p className="mt-0.5">
                  {isAr
                    ? `تقدير الاستهلاك مبني على غرزة الإكس بـ${strands} فتل (شلّة DMC القياسية 8م × 6 فتل تعطي نحو ${perSkeinMeters} م خيط عمل). يشمل التصدير والطباعة التوثيق الكامل لكل وحدة من أرشيف Tirazain (www.tirazain.com) والكتب التراثية الفلسطينية.`
                    : `Estimates assume ${strands}-strand full cross-stitch on standard 8m 6-strand DMC skeins (${perSkeinMeters} m working thread per skein). Copied and printed checklists include full per-motif attribution for Tirazain (www.tirazain.com) and documented heritage books.`}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-[#E6DDD0] bg-[#FFFDF9] px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          {printBlocked && (
            <p className="mb-2 rounded-lg border border-[#A8202A]/25 bg-[#F5E5E6] px-3 py-1.5 text-xs text-[#85161F]">
              {isAr
                ? 'تم حظر النافذة المنبثقة للطباعة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع.'
                : 'Popup window was blocked. Please allow popups for this site to print the checklist.'}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handleCopy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[#1B1815] bg-[#1B1815] px-4 py-2.5 text-xs font-semibold text-[#FFFDF9] transition hover:bg-[#A8202A] hover:border-[#A8202A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              <span>
                {copied
                  ? isAr
                    ? 'تم نسخ قائمة الخيوط!'
                    : 'Copied Checklist!'
                  : isAr
                    ? 'نسخ قائمة التسوّق'
                    : 'Copy Shopping List'}
              </span>
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handleExportCsv}
              title={isAr ? 'تصدير CSV' : 'Export CSV'}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-3.5 py-2.5 text-xs font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handlePrint}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[#C49238] bg-[#FBF6EA] px-4 py-2.5 text-xs font-semibold text-[#7A5714] transition hover:bg-[#C49238] hover:text-[#1B1815] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Printer className="h-4 w-4" />
              <span>{isAr ? 'طباعة القائمة' : 'Print Shopping List'}</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
