"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Compass,
  Layers,
  MapPin,
  Maximize2,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import {
  getCommonsImageUrl,
  HISTORICAL_MAPS,
  MAP_ERAS,
  type HistoricalMapEntry,
  type MapEraId,
  type MapLang,
} from "../_data/historicalMapsData";
import {
  PALESTINE_LOCALITIES,
  SURVEY_SHEET_INDEX,
} from "../_data/palestineGazetteerData";
import type { AtlasView } from "./AtlasNavbar";

interface AtlasHomeViewProps {
  lang: MapLang;
  onNavigate: (view: AtlasView) => void;
  onInspectMap: (map: HistoricalMapEntry) => void;
  onCompareMap: (map: HistoricalMapEntry) => void;
  onOpenEra: (era: MapEraId) => void;
}

const SHOWCASE_IDS = [
  "ptolemy-150",
  "madaba-560",
  "idrisi-1154",
  "vesconte-sanudo-1321",
  "breydenbach-1486",
  "piri-reis-1521",
  "mercator-1537",
  "adrichem-1590",
  "aldrich-symonds-1841",
  "admiralty-2634-1864",
  "pef-composite-1880",
  "sop-index-villages-1945",
  "un-population-1946",
];

const ShowcasePlateImage: React.FC<{ map: HistoricalMapEntry; lang: MapLang }> = ({ map, lang }) => {
  const [srcIdx, setSrcIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const candidates = [map.commonsFile, map.fallbackCommonsFile].filter(Boolean) as string[];
  const activeFile = candidates[Math.min(srcIdx, candidates.length - 1)];

  if (failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-[#D7CAB9]">
        <Compass size={28} className="text-[#E8BE68]" />
        <p className="text-xs font-mono text-[#F2CC78]">
          {lang === "ar" ? map.yearDisplayAr : map.yearDisplay}
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setFailed(false);
            setSrcIdx(0);
            setAttempt((a) => a + 1);
          }}
          className="rounded-full bg-[#E8BE68] px-3 py-1 text-[11px] font-semibold text-[#16110F] cursor-pointer"
        >
          {lang === "ar" ? "إعادة المحاولة" : "Retry"}
        </button>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${getCommonsImageUrl(activeFile, 900)}${attempt > 0 ? `&r=${attempt}` : ""}`}
      alt={lang === "ar" ? map.titleAr : map.titleEn}
      referrerPolicy="no-referrer"
      onError={() => {
        if (srcIdx + 1 < candidates.length) {
          setSrcIdx((i) => i + 1);
        } else {
          setFailed(true);
        }
      }}
      className="h-full w-full object-contain p-2 transition-transform duration-700"
    />
  );
};

export const AtlasHomeView: React.FC<AtlasHomeViewProps> = ({
  lang,
  onNavigate,
  onInspectMap,
  onCompareMap,
  onOpenEra,
}) => {
  const isAr = lang === "ar";
  const mapsById = useMemo(() => new Map(HISTORICAL_MAPS.map((m) => [m.id, m])), []);
  const showcaseMaps = useMemo(
    () =>
      SHOWCASE_IDS.map((id) => mapsById.get(id)).filter(
        (m): m is HistoricalMapEntry => Boolean(m),
      ),
    [mapsById],
  );

  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const activeMap = showcaseMaps[idx % Math.max(1, showcaseMaps.length)];

  useEffect(() => {
    if (!playing || showcaseMaps.length <= 1) return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      setIdx((i) => (i + 1) % showcaseMaps.length);
    }, 5200);
    return () => window.clearInterval(t);
  }, [playing, showcaseMaps.length]);

  const moduleCards: Array<{
    view: AtlasView;
    en: string;
    ar: string;
    descEn: string;
    descAr: string;
    badgeEn: string;
    badgeAr: string;
    icon: React.ComponentType<{ size?: number }>;
    accent: string;
  }> = [
    {
      view: "explorer",
      en: "Open Maps Workbench",
      ar: "الخريطة التفاعلية الحيّة",
      descEn: `Interactive Palestine Open Maps built right here: 1940s overlays, Curtain/Opacity/Spyglass, Measure tool, 3D Tilt, and ${PALESTINE_LOCALITIES.length} village & city pins.`,
      descAr: `منصة فلسطين أوبن مابس مباشرة داخل الموقع: طبقات الأربعينيات، الستارة والشفافية والعدسة، أداة القياس، العرض ثلاثي الأبعاد، و${PALESTINE_LOCALITIES.length} مدينة وقرية.`,
      badgeEn: "Live GIS App",
      badgeAr: "تطبيق حيّ",
      icon: Compass,
      accent: "#A8202A",
    },
    {
      view: "sheets",
      en: "Survey Sheet & 1945 Explorer",
      ar: "مستكشف لوحات المسح وإحصاءات ١٩٤٥",
      descEn: "Interactive SVG sheet key-map covering 1:100k, 1:250k, PEF 1880, and town plans alongside sortable April 1945 Village Statistics.",
      descAr: "خريطة مفاتيح تفاعلية للوحات ١:١٠٠٬٠٠٠ و١:٢٥٠٬٠٠٠ ومسح ١٨٨٠ ومخططات المدن مع جدول إحصاءات القرى لعام ١٩٤٥.",
      badgeEn: `${SURVEY_SHEET_INDEX.length} Survey Plates`,
      badgeAr: `${SURVEY_SHEET_INDEX.length} لوحة مسح`,
      icon: Layers,
      accent: "#4A5D3F",
    },
    {
      view: "archive",
      en: `${HISTORICAL_MAPS.length} Original Archival Plates`,
      ar: `الأرشيف الكامل (${HISTORICAL_MAPS.length} خريطة)`,
      descEn: "Browse uncropped primary scans from c. 150 CE Ptolemy to 1950 in Gallery or Timeline view with bookmarks and deep-zoom inspection.",
      descAr: "استعرض مسوحات أصلية كاملة من بطليموس (١٥٠ م) حتى ١٩٥٠ في عرض المعرض أو الخط الزمني مع المفضلة والتكبير الفائق.",
      badgeEn: "1,800+ Years",
      badgeAr: "١٨٠٠+ عام",
      icon: BookOpen,
      accent: "#C49238",
    },
    {
      view: "compare",
      en: "Side-by-Side Compare Studio",
      ar: "استوديو المقارنة المزدوج",
      descEn: "Place any two historical plates side-by-side with independent zoom, pan, rotation to North-up, ink enhancement, and metadata table.",
      descAr: "قارن أي لوحتين تاريخيتين جنباً إلى جنب مع تكبير وتحريك وتدوير مستقل وتعزيز الحبر وجدول مقارنة.",
      badgeEn: "Dual Viewport",
      badgeAr: "مقارنة مزدوجة",
      icon: Columns2,
      accent: "#5371A3",
    },
  ];

  return (
    <div className="kharita-fade-up mx-auto max-w-[1440px] px-3.5 py-7 sm:px-6 sm:py-11 lg:px-8 space-y-12">
      {/* Split Hero: Editorial + Rotating Archival Plate Showcase */}
      <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-5 lg:col-span-6">
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold"
            style={{
              background: "var(--kh-crimson-soft)",
              borderColor: "rgba(224,69,80,0.35)",
              color: "var(--kh-crimson)",
            }}
          >
            <Sparkles size={13} />
            <span>
              {isAr
                ? "تطبيق مستقل · أرشيف وخرائط تفاعلية مباشرة"
                : "Standalone Interactive Atlas · Zero External Redirects"}
            </span>
          </div>

          <div className="space-y-2.5">
            <p
              lang="ar"
              className="font-arabic text-2xl sm:text-3xl font-bold"
              style={{ color: "var(--kh-gold)" }}
            >
              الخريطة · أطلس فلسطين التاريخي
            </p>
            <h1
              className="font-serif text-[2.45rem] sm:text-6xl lg:text-7xl font-bold leading-[1.04] tracking-tight"
              style={{ color: "var(--kh-ink)" }}
            >
              {isAr ? (
                "فلسطين عبر ثمانية عشر قرناً من الخرائط"
              ) : (
                <>
                  Historic Palestine,{" "}
                  <span className="italic" style={{ color: "var(--kh-crimson)" }}>
                    mapped as a living atlas.
                  </span>
                </>
              )}
            </h1>
            <p className="max-w-xl text-sm sm:text-base leading-relaxed" style={{ color: "var(--kh-ink-secondary)" }}>
              {isAr
                ? `استكشف فلسطين أوبن مابس ولوحات المسح والإحصاءات الرسمية لعام ١٩٤٥ مباشرةً داخل هذا التطبيق التفاعلي، إلى جانب ${HISTORICAL_MAPS.length} خريطة أصلية من ١٥٠ م حتى ١٩٥٠.`
                : `Explore Palestine Open Maps layers, interactive survey sheets, 1945 Village Statistics, and ${PALESTINE_LOCALITIES.length} historic cities and villages directly inside this workspace — alongside ${HISTORICAL_MAPS.length} verified archival plates from c. 150 CE to 1950.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate("explorer")}
              className="kharita-cta-primary inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Compass size={16} />
              <span>{isAr ? "افتح الخريطة الحيّة" : "Launch Open Maps Workbench"}</span>
              <ArrowRight size={15} className={isAr ? "rotate-180" : ""} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("sheets")}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition hover:border-[#E8BE68] cursor-pointer"
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border-strong)",
                color: "var(--kh-ink)",
              }}
            >
              <Layers size={15} style={{ color: "var(--kh-olive)" }} />
              <span>{isAr ? "مستكشف لوحات المسح" : "Survey Sheet Explorer"}</span>
            </button>
          </div>

          {/* 3-Column Capability Strip */}
          <div
            className="grid grid-cols-1 gap-3 border-t pt-5 sm:grid-cols-3"
            style={{ borderColor: "var(--kh-border)" }}
          >
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--kh-crimson)" }}>
                <Compass size={13} />
                <span>{isAr ? "مقارنة ذكية" : "3 Blend Modes"}</span>
              </div>
              <p className="mt-1 text-xs" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "ستارة، شفافية، وعدسة مكبّرة" : "Curtain, Opacity & Spyglass loupe"}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--kh-olive)" }}>
                <MapPin size={13} />
                <span>{isAr ? "٩٤ مدينة وقرية" : "94 Mapped Places"}</span>
              </div>
              <p className="mt-1 text-xs" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "١٦ قضاءً وإحصاءات ١٩٤٥" : "All 16 sub-districts & 1945 stats"}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--kh-gold)" }}>
                <BookOpen size={13} />
                <span>{isAr ? "مسوحات أصلية" : `${HISTORICAL_MAPS.length} Original Plates`}</span>
              </div>
              <p className="mt-1 text-xs" style={{ color: "var(--kh-muted)" }}>
                {isAr ? "تكبير فائق مع بدائل موثوقة" : "Deep zoom, rotation & fallbacks"}
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Rotating Archival Plate Frame */}
        <div className="lg:col-span-6">
          {activeMap && (
            <div className="kharita-card rounded-3xl p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FFFDF9]"
                      style={{ backgroundColor: "#A8202A" }}
                    >
                      {isAr ? activeMap.yearDisplayAr : activeMap.yearDisplay}
                    </span>
                    <span className="truncate font-serif text-lg font-bold" style={{ color: "var(--kh-ink)" }}>
                      {isAr ? activeMap.titleAr : activeMap.titleEn}
                    </span>
                  </div>
                  <p className="truncate text-[11px] mt-0.5" style={{ color: "var(--kh-muted)" }}>
                    {isAr ? activeMap.cartographerAr : activeMap.cartographerEn}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIdx((i) => (i - 1 + showcaseMaps.length) % showcaseMaps.length)}
                    aria-label={isAr ? "السابقة" : "Previous plate"}
                    className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer transition hover:border-[#E8BE68]"
                    style={{ borderColor: "var(--kh-border)", color: "var(--kh-ink-secondary)" }}
                  >
                    <ChevronLeft size={14} className={isAr ? "rotate-180" : ""} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={playing ? (isAr ? "إيقاف" : "Pause showcase") : (isAr ? "تشغيل" : "Play showcase")}
                    className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer transition hover:border-[#E8BE68]"
                    style={{ borderColor: "var(--kh-border)", color: "var(--kh-gold)" }}
                  >
                    {playing ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIdx((i) => (i + 1) % showcaseMaps.length)}
                    aria-label={isAr ? "التالية" : "Next plate"}
                    className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer transition hover:border-[#E8BE68]"
                    style={{ borderColor: "var(--kh-border)", color: "var(--kh-ink-secondary)" }}
                  >
                    <ChevronRight size={14} className={isAr ? "rotate-180" : ""} />
                  </button>
                </div>
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => onInspectMap(activeMap)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onInspectMap(activeMap);
                  }
                }}
                className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#110D0C] border cursor-pointer"
                style={{ borderColor: "var(--kh-border-strong)" }}
              >
                <ShowcasePlateImage key={activeMap.id} map={activeMap} lang={lang} />
                <div className="kharita-hud-glass absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#F2CC78]">
                  <Maximize2 size={12} />
                  <span>{isAr ? "فحص وتكبير" : "Deep Zoom"}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1">
                  {showcaseMaps.map((m, i) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setIdx(i)}
                      aria-label={m.yearDisplay}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        i === idx % showcaseMaps.length
                          ? "w-6 bg-[#A8202A]"
                          : "w-1.5 bg-[#C49238]/35 hover:bg-[#C49238]/70"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onCompareMap(activeMap)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold hover:underline cursor-pointer"
                  style={{ color: "var(--kh-olive)" }}
                >
                  <Columns2 size={12} />
                  <span>{isAr ? "قارن هذه اللوحة" : "Compare This Plate"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Woven Stats Bar — clean gap-px grid works flawlessly at 2x2 and 4x1 */}
      <section
        className="kharita-card grid grid-cols-2 lg:grid-cols-4 gap-px rounded-3xl overflow-hidden"
        style={{ background: "var(--kh-border)" }}
      >
        {[
          { value: String(HISTORICAL_MAPS.length), labelEn: "Verified Original Plates", labelAr: "لوحة أرشيفية موثقة", subEn: "Uncropped archival scans", subAr: "مسوحات كاملة بدون قص" },
          { value: "1,800+", labelEn: "Years of Cartography", labelAr: "عاماً من علم الخرائط", subEn: "c. 150 CE – 1950 CE", subAr: "١٥٠ م حتى ١٩٥٠ م" },
          { value: String(PALESTINE_LOCALITIES.length), labelEn: "Cities & Villages", labelAr: "مدينة وقرية موثقة", subEn: "Across all 16 sub-districts", subAr: "عبر الأقضية الستة عشر" },
          { value: "18", labelEn: "Global Archives", labelAr: "مكتبة وأرشيف عالمي", subEn: "PLS · LOC · BnF · PEF · UN", subAr: "مصادر أصلية مرجعية" },
        ].map((s) => (
          <div
            key={s.labelEn}
            className="kharita-weave-strip px-5 py-5 text-center sm:text-start"
            style={{ background: "var(--kh-surface)" }}
          >
            <div className="font-serif text-3xl font-bold" style={{ color: "var(--kh-crimson)" }}>
              {s.value}
            </div>
            <div className="text-xs font-semibold mt-0.5" style={{ color: "var(--kh-ink)" }}>
              {isAr ? s.labelAr : s.labelEn}
            </div>
            <div className="text-[11px] font-mono mt-0.5" style={{ color: "var(--kh-muted)" }}>
              {isAr ? s.subAr : s.subEn}
            </div>
          </div>
        ))}
      </section>

      <div className="kharita-divider" aria-hidden="true" />

      {/* 4 App Modules Grid */}
      <section className="space-y-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em]" style={{ color: "var(--kh-gold)" }}>
            {isAr ? "أدوات التطبيق المتكاملة" : "Inside Al-Kharita Atelier"}
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold mt-1" style={{ color: "var(--kh-ink)" }}>
            {isAr ? "استكشف جميع وحدات الأطلس التفاعلي" : "Four Integrated Cartographic Workspaces"}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {moduleCards.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.view}
                type="button"
                onClick={() => onNavigate(mod.view)}
                className="kharita-card kharita-card-hover group rounded-3xl p-6 text-start flex flex-col gap-3 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-2xl text-[#FFFDF9] shadow-md"
                    style={{ backgroundColor: mod.accent }}
                  >
                    <Icon size={20} />
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold"
                    style={{
                      background: "var(--kh-gold-soft)",
                      borderColor: "rgba(224,180,90,0.35)",
                      color: "var(--kh-gold)",
                    }}
                  >
                    {isAr ? mod.badgeAr : mod.badgeEn}
                  </span>
                </div>
                <h3 className="font-serif text-2xl font-bold" style={{ color: "var(--kh-ink)" }}>
                  {isAr ? mod.ar : mod.en}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed flex-1" style={{ color: "var(--kh-ink-secondary)" }}>
                  {isAr ? mod.descAr : mod.descEn}
                </p>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold pt-1" style={{ color: "var(--kh-crimson)" }}>
                  <span>{isAr ? "افتح القسم" : "Open Workspace"}</span>
                  <ArrowRight
                    size={13}
                    className={`transition-transform ${
                      isAr ? "rotate-180 group-hover:-translate-x-1" : "group-hover:translate-x-1"
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5 Historical Eras Quick-Launch Strip */}
      <section className="space-y-4 pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em]" style={{ color: "var(--kh-olive)" }}>
            {isAr ? "الرحلة عبر العصور" : "Browse by Historical Era"}
          </p>
          <h2 className="font-serif text-3xl font-bold mt-1" style={{ color: "var(--kh-ink)" }}>
            {isAr ? "خمس حقب من تاريخ رسم خرائط فلسطين" : "Five Eras of Palestinian Cartography"}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {MAP_ERAS.map((era) => (
            <button
              key={era.id}
              type="button"
              onClick={() => onOpenEra(era.id)}
              className="kharita-card kharita-card-hover rounded-2xl p-4 text-start flex flex-col gap-2 cursor-pointer"
              style={{ borderTopWidth: "3px", borderTopColor: era.accentColor }}
            >
              <span className="font-mono text-[10px] font-bold" style={{ color: "var(--kh-gold)" }}>
                {isAr ? era.spanAr : era.spanEn}
              </span>
              <h3 className="font-serif text-lg font-bold leading-snug" style={{ color: "var(--kh-ink)" }}>
                {isAr ? era.labelAr : era.labelEn}
              </h3>
              <p className="text-[11px] leading-relaxed flex-1" style={{ color: "var(--kh-muted)" }}>
                {isAr ? era.summaryAr : era.summaryEn}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
