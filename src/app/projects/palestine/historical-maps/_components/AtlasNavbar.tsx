"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Columns2,
  Compass,
  Globe,
  Heart,
  Home,
  Layers,
  Library,
  Map as MapIcon,
  Moon,
  Search,
  Sun,
} from "lucide-react";
import { HISTORICAL_MAPS, type MapLang } from "../_data/historicalMapsData";
import { MusicToggle } from "@/components/MusicToggle";

export type AtlasView = "home" | "explorer" | "sheets" | "archive" | "compare" | "sources";
export type AtlasTheme = "dark" | "light";

interface AtlasNavbarProps {
  activeView: AtlasView;
  onNavigate: (view: AtlasView) => void;
  lang: MapLang;
  onToggleLang: () => void;
  theme: AtlasTheme;
  onToggleTheme: () => void;
  favoritesCount: number;
  onOpenFavorites: () => void;
  onOpenSearch: () => void;
}

const TOTAL_MAPS = HISTORICAL_MAPS.length;

const NAV_ITEMS: Array<{
  id: AtlasView;
  en: string;
  shortEn: string;
  ar: string;
  shortAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", en: "Overview", shortEn: "Home", ar: "الرئيسية", shortAr: "الرئيسية", icon: Home },
  { id: "explorer", en: "Open Maps", shortEn: "Map", ar: "الخريطة الحيّة", shortAr: "الخريطة", icon: Compass },
  { id: "sheets", en: "Survey Explorer", shortEn: "Surveys", ar: "لوحات المسح", shortAr: "المسوحات", icon: Layers },
  { id: "archive", en: `${TOTAL_MAPS} Plates`, shortEn: "Plates", ar: `${TOTAL_MAPS} خريطة`, shortAr: "الأرشيف", icon: BookOpen },
  { id: "compare", en: "Compare", shortEn: "Compare", ar: "المقارنة", shortAr: "مقارنة", icon: Columns2 },
  { id: "sources", en: "Archives", shortEn: "Sources", ar: "المصادر", shortAr: "المصادر", icon: Library },
];

export const AtlasNavbar: React.FC<AtlasNavbarProps> = ({
  activeView,
  onNavigate,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  favoritesCount,
  onOpenFavorites,
  onOpenSearch,
}) => {
  const isAr = lang === "ar";
  const isDark = theme === "dark";

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: isDark ? "rgba(15, 11, 10, 0.9)" : "rgba(247, 243, 236, 0.9)",
          borderColor: "var(--kh-border)",
        }}
      >
        {/* Palestinian flag silk-thread hairline */}
        <div className="flex h-[3px] w-full" aria-hidden="true">
          <div className="flex-1 bg-[#111111]" />
          <div className="flex-1 bg-[#F5EFE6]" />
          <div className="flex-1 bg-[#4A5D3F]" />
          <div className="flex-1 bg-[#A8202A]" />
        </div>

        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-2.5 py-2 sm:gap-3 sm:px-5 lg:px-7">
          {/* Return + Brand Mark */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/projects/palestine"
              title={isAr ? "العودة إلى مشاريع فلسطين" : "Back to Palestine Projects"}
              aria-label={isAr ? "العودة إلى مشاريع فلسطين" : "Back to Palestine Projects"}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition hover:border-[#E8BE68] sm:px-3"
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border)",
                color: "var(--kh-ink-secondary)",
              }}
            >
              <ArrowLeft className={`h-3.5 w-3.5 ${isAr ? "rotate-180" : ""}`} />
              <span className="hidden sm:inline">{isAr ? "فلسطين" : "Palestine"}</span>
            </Link>

            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="group flex items-center gap-2.5 text-start focus:outline-none cursor-pointer min-w-0"
            >
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#A8202A] shadow-sm transition-transform duration-200 group-hover:scale-105 border border-[#E8BE68]/40">
                <MapIcon className="h-4.5 w-4.5 text-[#FFFDF9]" />
              </div>
              <div className="flex flex-col leading-tight min-w-0">
                <span className="flex items-baseline gap-1.5 sm:gap-2">
                  <span className="font-serif text-lg sm:text-xl font-bold tracking-tight" style={{ color: "var(--kh-ink)" }}>
                    Al-Kharita
                  </span>
                  <span className="hidden font-arabic text-base sm:text-lg font-bold min-[420px]:inline" style={{ color: "var(--kh-crimson)" }}>
                    الخريطة
                  </span>
                </span>
                <span className="hidden text-[10px] font-medium uppercase tracking-[0.15em] sm:block truncate" style={{ color: "var(--kh-muted)" }}>
                  {isAr ? "أطلس فلسطين التاريخي ومسوحاتها" : "Historical Maps & Survey Atelier"}
                </span>
              </div>
            </button>
          </div>

          {/* Primary Center Pill Nav */}
          <nav
            aria-label={isAr ? "أقسام الأطلس" : "Atlas navigation"}
            className="hidden items-center gap-0.5 rounded-full border p-1 shadow-xs md:flex lg:gap-1"
            style={{
              background: "var(--kh-surface)",
              borderColor: "var(--kh-border)",
            }}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer lg:px-3 xl:px-3.5 ${
                    active ? "bg-[#A8202A] text-[#FFFDF9] shadow-xs" : "hover:bg-[#A8202A]/10"
                  }`}
                  style={active ? undefined : { color: "var(--kh-ink-secondary)" }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="xl:hidden">{isAr ? item.shortAr : item.shortEn}</span>
                  <span className="hidden xl:inline">{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              title={isAr ? "بحث سريع (Ctrl+K)" : "Quick Search (Ctrl+K)"}
              aria-label={isAr ? "فتح البحث السريع" : "Open Quick Search"}
              className="flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition hover:border-[#E8BE68] cursor-pointer lg:px-3"
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border)",
                color: "var(--kh-ink-secondary)",
              }}
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <kbd
                className="hidden items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none lg:inline-flex"
                style={{
                  background: "var(--kh-ground)",
                  borderColor: "var(--kh-border)",
                  color: "var(--kh-muted)",
                }}
              >
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onOpenFavorites}
              title={isAr ? "الخرائط المحفوظة" : "Saved Plates"}
              aria-label={isAr ? `المحفوظات (${favoritesCount})` : `Saved Plates (${favoritesCount})`}
              className="flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition hover:border-[#E8BE68] cursor-pointer sm:px-3"
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border)",
                color: "var(--kh-ink-secondary)",
              }}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  favoritesCount > 0 ? "fill-[#E04550] text-[#E04550]" : ""
                }`}
              />
              <span className="font-mono tabular-nums">{favoritesCount}</span>
            </button>

            <MusicToggle variant="heritage" theme={theme} lang={lang} />

            <button
              type="button"
              onClick={onToggleTheme}
              title={
                isDark
                  ? isAr
                    ? "التبديل إلى الوضع الكتاني الفاتح"
                    : "Switch to Light Linen Mode"
                  : isAr
                    ? "التبديل إلى الوضع الليلي الفحمي"
                    : "Switch to Obsidian Dark Mode"
              }
              aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition hover:border-[#E8BE68] cursor-pointer"
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border)",
              }}
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-[#E8BE68]" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[#4A423A]" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={isAr ? "Switch to English" : "التبديل إلى العربية"}
              className="flex h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition hover:border-[#E8BE68] cursor-pointer sm:gap-1.5 sm:px-3"
              style={{
                background: "var(--kh-surface)",
                borderColor: "var(--kh-border)",
                color: "var(--kh-ink)",
              }}
            >
              <Globe className="h-3.5 w-3.5" style={{ color: "var(--kh-crimson)" }} />
              <span className="sm:hidden">{isAr ? "EN" : "ع"}</span>
              <span className="hidden sm:inline">{isAr ? "EN" : "العربية"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Fixed Mobile Bottom App Tab Bar */}
      <nav
        aria-label={isAr ? "التنقل الرئيسي" : "Primary navigation"}
        className="kharita-mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 backdrop-blur-lg md:hidden"
      >
        <div className="grid grid-cols-6">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className="relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold leading-tight transition-colors"
                style={{
                  color: active
                    ? isDark
                      ? "#E8BE68"
                      : "#A8202A"
                    : isDark
                      ? "#A69582"
                      : "#6C6257",
                }}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[2px] w-7 rounded-full"
                    style={{ backgroundColor: isDark ? "#E8BE68" : "#A8202A" }}
                  />
                )}
                <Icon className="h-[18px] w-[18px]" />
                <span className="max-w-full truncate">
                  {isAr ? item.shortAr : item.shortEn}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
