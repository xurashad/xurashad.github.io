"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Feather,
  History,
  Home,
  Languages,
  Moon,
  ScrollText,
  Search,
  Sun,
} from "lucide-react";
import type { LitLang } from "../_data/poetryAndVoicesData";
import { MusicToggle } from "@/components/MusicToggle";

export type LitView = "home" | "poetry" | "scrolls" | "timeline" | "books";
export type LitTheme = "dark" | "light";

interface LiteratureNavbarProps {
  activeView: LitView;
  onNavigate: (view: LitView) => void;
  lang: LitLang;
  onToggleLang: () => void;
  theme: LitTheme;
  onToggleTheme: () => void;
  savedCount: number;
  onOpenSaved: () => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{
  id: LitView;
  labelEn: string;
  labelAr: string;
  shortEn: string;
  shortAr: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: "home", labelEn: "Overview", labelAr: "الرئيسية", shortEn: "Home", shortAr: "الرئيسية", icon: Home },
  { id: "poetry", labelEn: "Poetry & Sayings", labelAr: "الشعر والأقوال", shortEn: "Poetry", shortAr: "الشعر", icon: Feather },
  { id: "scrolls", labelEn: "Ancient Scrolls", labelAr: "المخطوطات القديمة", shortEn: "Scrolls", shortAr: "المخطوطات", icon: ScrollText },
  { id: "timeline", labelEn: "Names Timeline", labelAr: "تاريخ التسمية", shortEn: "Names", shortAr: "التسمية", icon: History },
  { id: "books", labelEn: "Books & PDF", labelAr: "الكتب و PDF", shortEn: "Books", shortAr: "الكتب", icon: BookOpen },
];

export function LiteratureNavbar({
  activeView,
  onNavigate,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  savedCount,
  onOpenSaved,
  onOpenSearch,
}: LiteratureNavbarProps) {
  const isAr = lang === "ar";

  return (
    <>
      {/* Subtle flag thread top accent */}
      <div className="fixed top-0 left-0 right-0 z-50 h-[3px] flex pointer-events-none" aria-hidden="true">
        <div className="flex-1 bg-[#1B1815]" />
        <div className="flex-1 bg-[#F7F3EC]" />
        <div className="flex-1 bg-[#4A5D3F]" />
        <div className="flex-1 bg-[#A8202A]" />
      </div>

      {/* Top Navigation Bar */}
      <header className="diwan-navbar fixed top-[3px] left-0 right-0 z-40 h-16">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
          {/* Left: Back link + Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/projects/palestine"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 sm:px-3 text-xs font-medium transition-colors shrink-0 hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
              aria-label={isAr ? "العودة إلى صفحة فلسطين" : "Back to Palestine hub"}
            >
              <ArrowLeft size={13} className={isAr ? "rotate-180" : ""} />
              <span className="hidden sm:inline">{isAr ? "فلسطين" : "Palestine"}</span>
            </Link>

            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8BE68]/45 bg-[#A8202A] shadow-sm">
                <svg viewBox="0 0 28 28" className="h-5 w-5" aria-hidden="true">
                  <path
                    d="M5 7.5C8 6.5 11.5 7 14 9C16.5 7 20 6.5 23 7.5V20.5C20 19.5 16.5 20 14 22C11.5 20 8 19.5 5 20.5V7.5Z"
                    fill="none"
                    stroke="#FFFDF9"
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                  />
                  <path d="M14 9V22" stroke="#E8BE68" strokeWidth="1.7" />
                </svg>
              </span>
              <span className="min-w-0 leading-tight">
                <span className="diwan-serif block text-lg font-bold tracking-tight truncate" style={{ color: "var(--diwan-ink)" }}>
                  {isAr ? "الديوان" : "Al-Diwan"}{" "}
                  <span style={{ color: "var(--diwan-crimson)" }}>
                    {isAr ? "· Al-Diwan" : "· الديوان"}
                  </span>
                </span>
                <span className="hidden sm:block text-[10px] diwan-mono uppercase tracking-[0.16em]" style={{ color: "var(--diwan-ink-muted)" }}>
                  {isAr ? "فلسطين في الأدب والتوثيق" : "Palestine in Literature"}
                </span>
              </span>
            </button>
          </div>

          {/* Center: Desktop View Pills */}
          <nav
            className="hidden lg:flex items-center gap-1 rounded-full border p-1"
            style={{
              background: "var(--diwan-surface-alt)",
              borderColor: "var(--diwan-border)",
            }}
            aria-label={isAr ? "أقسام التطبيق" : "App sections"}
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
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                  style={
                    active
                      ? {
                          background: "var(--diwan-crimson-solid)",
                          color: "#FFFDF9",
                          boxShadow: "0 4px 14px -4px rgba(168,32,42,0.6)",
                        }
                      : {
                          color: "var(--diwan-ink-soft)",
                        }
                  }
                >
                  <Icon size={13} />
                  <span>{isAr ? item.labelAr : item.labelEn}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 sm:px-3 text-xs font-medium cursor-pointer transition-colors hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink-soft)",
              }}
              aria-label={isAr ? "بحث سريع" : "Quick search"}
            >
              <Search size={13} />
              <span className="hidden xl:inline">{isAr ? "بحث..." : "Search"}</span>
              <kbd className="hidden xl:inline diwan-mono text-[10px] opacity-70">Ctrl K</kbd>
            </button>

            <button
              type="button"
              onClick={onOpenSaved}
              className="relative inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-medium cursor-pointer transition-colors hover:border-[var(--diwan-gold)]"
              style={{
                background: savedCount > 0 ? "var(--diwan-gold-soft)" : "var(--diwan-surface-alt)",
                borderColor: savedCount > 0 ? "var(--diwan-border-strong)" : "var(--diwan-border)",
                color: savedCount > 0 ? "var(--diwan-gold)" : "var(--diwan-ink-soft)",
              }}
              aria-label={isAr ? "المحفوظات" : "Saved items"}
              title={isAr ? "عرض المحفوظات" : "View saved poems, sayings & references"}
            >
              <Bookmark size={13} className={savedCount > 0 ? "fill-current" : ""} />
              <span className="diwan-mono text-[11px]">{savedCount}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold cursor-pointer transition-colors hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-ink)",
              }}
              aria-label="Toggle language"
            >
              <Languages size={13} style={{ color: "var(--diwan-gold)" }} />
              <span>{isAr ? "EN" : "ع"}</span>
            </button>

            <MusicToggle variant="heritage" theme={theme} lang={lang} />

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer transition-colors hover:border-[var(--diwan-gold)]"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border)",
                color: "var(--diwan-gold)",
              }}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="diwan-bottom-nav fixed bottom-0 left-0 right-0 z-40 lg:hidden"
        aria-label={isAr ? "التنقل السفلي" : "Mobile navigation"}
      >
        <div className="grid grid-cols-5 h-[58px] max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className="flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors relative"
                style={{
                  color: active ? "var(--diwan-crimson)" : "var(--diwan-ink-muted)",
                }}
              >
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-8 rounded-full"
                    style={{ background: "var(--diwan-crimson)" }}
                    aria-hidden="true"
                  />
                )}
                <Icon size={17} />
                <span className="text-[10px] font-semibold leading-none truncate max-w-[68px]">
                  {isAr ? item.shortAr : item.shortEn}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
