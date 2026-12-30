"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Compass, Map, Scissors } from "lucide-react";
import type { PalestineSuiteLang, PalestineSuiteTheme } from "./palestinePrefs";

interface PalestineSuiteBarProps {
  current: "tatreez" | "historical-maps" | "literature";
  lang: PalestineSuiteLang;
  theme: PalestineSuiteTheme;
  className?: string;
}

const SUITE_APPS: Array<{
  id: "hub" | "tatreez" | "historical-maps" | "literature";
  href: string;
  labelEn: string;
  labelAr: string;
  subEn: string;
  subAr: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: "hub",
    href: "/projects/palestine",
    labelEn: "Palestine Hub",
    labelAr: "بوابة فلسطين",
    subEn: "All 3 live archives",
    subAr: "الأرشيفات الثلاثة",
    icon: Compass,
  },
  {
    id: "tatreez",
    href: "/projects/palestine/tatreez",
    labelEn: "Tiraz · Tatreez",
    labelAr: "طراز · التطريز",
    subEn: "1,080 motifs & studio",
    subAr: "1,080 نقشة واستوديو",
    icon: Scissors,
  },
  {
    id: "historical-maps",
    href: "/projects/palestine/historical-maps",
    labelEn: "Al-Kharita · Maps",
    labelAr: "الخريطة · الأطلس",
    subEn: "82 plates & 94 places",
    subAr: "82 خريطة و94 موقعاً",
    icon: Map,
  },
  {
    id: "literature",
    href: "/projects/palestine/literature",
    labelEn: "Al-Diwan · Literature",
    labelAr: "الديوان · الأدب",
    subEn: "Poetry, scrolls & PDF",
    subAr: "الشعر والمخطوطات",
    icon: BookOpen,
  },
];

export function PalestineSuiteBar({
  current,
  lang,
  theme,
  className = "",
}: PalestineSuiteBarProps) {
  const isAr = lang === "ar";
  const isLight = theme === "light";

  return (
    <section
      dir={isAr ? "rtl" : "ltr"}
      aria-label={isAr ? "تطبيقات فلسطين الشقيقة" : "Companion Palestine Heritage Apps"}
      className={`rounded-2xl border p-4 sm:p-5 ${className}`}
      style={{
        background: isLight ? "#FAF6F0" : "#161110",
        borderColor: isLight ? "rgba(143,98,20,0.25)" : "rgba(232,190,104,0.2)",
        color: isLight ? "#1B1815" : "#F5EFE6",
      }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span
          className="text-[11px] font-mono uppercase tracking-[0.18em]"
          style={{
            color: isLight ? "#8F6214" : "#E8BE68",
            letterSpacing: isAr ? 0 : undefined,
          }}
        >
          {isAr ? "منظومة التراث الفلسطيني · تطبيقات شقيقة" : "Palestine Heritage Suite · Companion Apps"}
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {SUITE_APPS.map((app) => {
          const Icon = app.icon;
          const isActive = app.id === current;
          return (
            <Link
              key={app.id}
              href={app.href}
              aria-current={isActive ? "page" : undefined}
              className="group flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all"
              style={
                isActive
                  ? {
                      background: isLight ? "rgba(168,32,42,0.1)" : "rgba(168,32,42,0.28)",
                      borderColor: isLight ? "rgba(168,32,42,0.45)" : "rgba(232,190,104,0.45)",
                      color: isLight ? "#1B1815" : "#FFFDF9",
                    }
                  : {
                      background: isLight ? "#FFFDF9" : "#1E1715",
                      borderColor: isLight ? "rgba(27,24,21,0.12)" : "rgba(232,190,104,0.14)",
                      color: isLight ? "#1B1815" : "#F5EFE6",
                    }
              }
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{
                  background: isActive
                    ? "#A8202A"
                    : isLight
                      ? "rgba(143,98,20,0.12)"
                      : "rgba(232,190,104,0.12)",
                  color: isActive ? "#FFFDF9" : isLight ? "#8F6214" : "#E8BE68",
                }}
              >
                <Icon size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-xs font-semibold truncate">
                  <span className="truncate">{isAr ? app.labelAr : app.labelEn}</span>
                  {!isActive && (
                    <ArrowUpRight
                      size={11}
                      className="shrink-0 opacity-50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  )}
                </span>
                <span
                  className="block text-[10px] truncate"
                  style={{ color: isLight ? "#6E6052" : "#B8A691" }}
                >
                  {isActive ? (isAr ? "التطبيق الحالي" : "Current app") : isAr ? app.subAr : app.subEn}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
