"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Compass, ExternalLink, Info, Sparkles } from "lucide-react";
import {
  ARCHIVAL_REPOSITORIES,
  type ArchivalRepository,
  type MapLang,
} from "../_data/historicalMapsData";

interface SourcesViewProps {
  lang: MapLang;
}

const REPO_GROUPS: Array<{
  id: ArchivalRepository["category"];
  en: string;
  ar: string;
}> = [
  { id: "interactive", en: "Interactive Mapping & GIS Platforms", ar: "منصات الخرائط التفاعلية ونظم المعلومات" },
  { id: "palestinian-archive", en: "Palestinian Historical & Village Archives", ar: "الأرشيفات الفلسطينية وذاكرة القرى" },
  { id: "world-library", en: "World Libraries & Primary Collections", ar: "المكتبات العالمية والمجموعات الأصلية" },
];

export const SourcesView: React.FC<SourcesViewProps> = ({ lang }) => {
  const isAr = lang === "ar";

  return (
    <div className="kharita-fade-up mx-auto max-w-[1440px] px-3.5 py-7 sm:px-6 sm:py-10 lg:px-8 space-y-10 pb-12">
      <div>
        <p className="text-xs font-mono uppercase tracking-[0.2em]" style={{ color: "var(--kh-olive)" }}>
          {isAr ? "المصادر والمنهجية" : "Global Directory & Methodology"}
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold mt-1" style={{ color: "var(--kh-ink)" }}>
          {isAr ? "١٨ أرشيفاً ومكتبة عالمية لخرائط فلسطين" : "18 Primary Archives & Research Notes"}
        </h1>
      </div>

      {/* Scholarly Orientation & Data Provenance Notes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="kharita-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider" style={{ color: "var(--kh-gold)" }}>
            <Compass size={14} />
            <span>{isAr ? "اتجاه الخرائط التاريخية" : "Reading Historic Map Orientations"}</span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--kh-ink-secondary)" }}>
            {isAr
              ? "قبل القرن الثامن عشر لم تكن كل الخرائط تتجه شمالاً. الخرائط العربية الكلاسيكية (الإصطخري وابن حوقل والإدريسي) تتجه جنوباً للأعلى، بينما تتجه خرائط مأدبا وبرايدنباخ وميركاتور وأدريخم شرقاً للأعلى. يمكنك تدوير أي لوحة للشمال بضغطة واحدة داخل العارض أو المقارنة."
              : "Before the 18th century, maps rarely placed North at the top. Classical Arabic geographies (al-Istakhri, Ibn Hawqal, al-Idrisi) are South-up, while Madaba, Breydenbach, Mercator, and van Adrichem are East-up. Use the one-click Rotate to North-Up button in the Deep-Zoom Inspector or Compare Studio."}
          </p>
        </div>

        <div className="kharita-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider" style={{ color: "var(--kh-crimson)" }}>
            <Info size={14} />
            <span>{isAr ? "مصدر إحصاءات عام ١٩٤٥" : "1945 Village Statistics Provenance"}</span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--kh-ink-secondary)" }}>
            {isAr
              ? "تستند الأرقام الديموغرافية ومساحات الدونم في هذا التطبيق إلى إحصاءات القرى الرسمية الصادرة عن دائرة الإحصاء في حكومة فلسطين في أبريل ١٩٤٥ (إجمالي ١٬٧٦٤٬٥٢٠ نسمة: ١٬٢١٠٬٩٢٠ عرب و٥٥٣٬٦٠٠ يهود عبر ١٦ قضاءً)."
              : "Population and land-share statistics in this app derive from the official April 1945 Village Statistics compiled by the Government of Palestine Department of Statistics (1,764,520 total: 1,210,920 Arab · 553,600 Jewish across all 16 sub-districts)."}
          </p>
        </div>
      </div>

      {/* Categorized 18 Repositories */}
      <div className="space-y-8">
        {REPO_GROUPS.map((grp) => {
          const items = ARCHIVAL_REPOSITORIES.filter((r) => r.category === grp.id);
          return (
            <section key={grp.id} className="space-y-3">
              <h2
                className="font-serif text-2xl font-bold border-b pb-2"
                style={{ color: "var(--kh-crimson)", borderColor: "var(--kh-border)" }}
              >
                {isAr ? grp.ar : grp.en}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {items.map((repo) => (
                  <a
                    key={repo.id}
                    href={repo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="kharita-card kharita-card-hover rounded-2xl p-4 flex flex-col gap-2 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                        style={{
                          background: "var(--kh-gold-soft)",
                          borderColor: "rgba(224,180,90,0.35)",
                          color: "var(--kh-gold)",
                        }}
                      >
                        {repo.badge}
                      </span>
                      <ExternalLink
                        size={13}
                        className="opacity-65 group-hover:opacity-100 transition"
                        style={{ color: "var(--kh-crimson)" }}
                      />
                    </div>
                    <h3 className="font-serif text-lg font-bold leading-snug" style={{ color: "var(--kh-ink)" }}>
                      {isAr ? repo.nameAr : repo.nameEn}
                    </h3>
                    <p className="text-xs leading-relaxed flex-1" style={{ color: "var(--kh-muted)" }}>
                      {isAr ? repo.roleAr : repo.roleEn}
                    </p>
                  </a>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Connected Heritage CTAs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="kharita-card rounded-3xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-widest flex items-center gap-1.5" style={{ color: "var(--kh-gold)" }}>
              <Sparkles size={12} /> {isAr ? "استكشاف متصل" : "Companion Heritage App"}
            </div>
            <h3 className="font-serif text-2xl font-bold" style={{ color: "var(--kh-ink)" }}>
              {isAr ? "أتيليه طراز للتطريز الفلسطيني" : "Tiraz · Tatreez Embroidery Atelier"}
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--kh-muted)" }}>
              {isAr
                ? "اربط كل مدينة وقرية على الخريطة بغرزها وألوانها وأثوابها التراثية داخل تطبيق طراز."
                : "Connect every historic region on the map with its 1,080 documented embroidery motifs and regional palettes."}
            </p>
          </div>
          <Link
            href="/projects/palestine/tatreez?view=map"
            className="kharita-cta-primary self-start inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-full text-xs sm:text-sm font-semibold"
          >
            <span>{isAr ? "افتح خريطة التطريز" : "Launch Tiraz Atelier"}</span>
            <ArrowRight size={14} className={isAr ? "rotate-180" : ""} />
          </Link>
        </div>

        <div className="kharita-card rounded-3xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-widest flex items-center gap-1.5" style={{ color: "var(--kh-olive)" }}>
              <Sparkles size={12} /> {isAr ? "الأدب والتاريخ" : "Companion Literary Archive"}
            </div>
            <h3 className="font-serif text-2xl font-bold" style={{ color: "var(--kh-ink)" }}>
              {isAr ? "الديوان · فلسطين في الأدب" : "Al-Diwan · Palestine in Literature"}
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--kh-muted)" }}>
              {isAr
                ? "اقرأ كتاب المقدسي «أحسن التقاسيم» (985 م) كاملاً بصيغة PDF، وتصفح 23 نصاً قديماً وتاريخ تسمية فلسطين."
                : "Read al-Muqaddasi's 985 CE Ahsan al-Taqasim PDF, 23 ancient scrolls (1177 BCE–1604 CE), and Darwish, Kanafani & Alareer."}
            </p>
          </div>
          <Link
            href="/projects/palestine/literature"
            className="self-start inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-full border text-xs sm:text-sm font-semibold transition-colors hover:border-[#E8BE68]"
            style={{
              background: "var(--kh-surface-elevated)",
              borderColor: "var(--kh-border-strong)",
              color: "var(--kh-ink)",
            }}
          >
            <span>{isAr ? "افتح تطبيق الديوان" : "Launch Al-Diwan App"}</span>
            <ArrowRight size={14} className={isAr ? "rotate-180" : ""} />
          </Link>
        </div>
      </div>
    </div>
  );
};
