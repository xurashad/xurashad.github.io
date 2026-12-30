import React from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Compass, Globe, Heart, Home, Moon, Scissors, ScrollText, Search, Sparkles, Sun } from 'lucide-react';
import { MusicToggle } from '@/components/MusicToggle';
import type { ActiveView, Lang, TatreezTheme } from '../types/tatreez';

interface NavbarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  lang: Lang;
  onToggleLang: () => void;
  theme: TatreezTheme;
  onToggleTheme: () => void;
  favoritesCount: number;
  savedCount: number;
  onOpenFavorites: () => void;
  onOpenSearch?: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveView;
  en: string;
  shortEn?: string;
  ar: string;
  shortAr?: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', en: 'Home', ar: 'الرئيسية', icon: Home },
  { id: 'archive', en: 'Archive', ar: 'الأرشيف', icon: BookOpen },
  { id: 'studio', en: 'Motif Studio', shortEn: 'Studio', ar: 'استوديو الغرز', shortAr: 'الاستوديو', icon: Scissors },
  { id: 'map', en: 'Heritage Map', shortEn: 'Map', ar: 'خريطة التراث', shortAr: 'الخريطة', icon: Compass },
  { id: 'thobe', en: 'Thobe Designer', shortEn: 'Thobe', ar: 'مصمم الثوب', shortAr: 'الثوب', icon: Sparkles },
  { id: 'heritage', en: 'Heritage & Stories', shortEn: 'Heritage', ar: 'تراث وحكايات', shortAr: 'التراث', icon: ScrollText },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  favoritesCount,
  savedCount,
  onOpenFavorites,
  onOpenSearch,
}) => {
  const isAr = lang === 'ar';
  const isDark = theme === 'dark';
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform || '');

  return (
    <>
      <header className="sticky top-0 z-40 no-print border-b border-[#E6DDD0]/90 bg-[#F7F3EC]/88 backdrop-blur-md">
        {/* Subtle Palestinian flag silk-thread hairline */}
        <div className="flex h-[3px] w-full" aria-hidden="true">
          <div className="flex-1" style={{ backgroundColor: '#111111' }} />
          <div className="flex-1" style={{ backgroundColor: '#F5EFE6' }} />
          <div className="flex-1" style={{ backgroundColor: '#4A5D3F' }} />
          <div className="flex-1" style={{ backgroundColor: '#A8202A' }} />
        </div>
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-2.5 py-2 sm:gap-3 sm:px-6 sm:py-2.5 lg:px-8">
        {/* Return + Brand mark */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href="/projects/palestine"
            title={isAr ? 'العودة إلى مشاريع فلسطين' : 'Back to Palestine Projects'}
            aria-label={isAr ? 'العودة إلى مشاريع فلسطين' : 'Back to Palestine Projects'}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 text-xs font-semibold text-[#4A423A] transition hover:border-[#A8202A]/50 hover:text-[#A8202A] sm:px-3"
          >
            <ArrowLeft className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
            <span className="hidden sm:inline">{isAr ? 'فلسطين' : 'Palestine'}</span>
          </Link>

          <button
            onClick={() => onNavigate('home')}
            className="group flex items-center gap-2.5 sm:gap-3 text-start focus:outline-none cursor-pointer min-w-0"
          >
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#A8202A] shadow-sm transition-transform duration-200 group-hover:scale-105">
              <svg viewBox="0 0 32 32" className="h-6 w-6">
                <path
                  d="M16 4 L28 16 L16 28 L4 16 Z"
                  fill="none"
                  stroke="#F7F3EC"
                  strokeWidth="2.4"
                />
                <path d="M16 10 L22 16 L16 22 L10 16 Z" fill="#C49238" />
                <circle cx="16" cy="16" r="2" fill="#FFFDF9" />
              </svg>
            </div>
            <div className="flex flex-col leading-tight min-w-0">
              <span className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="font-serif text-lg sm:text-xl font-bold tracking-tight text-[#1B1815]">
                  Tiraz
                </span>
                <span className="hidden font-arabic text-base sm:text-lg font-bold text-[#A8202A] min-[400px]:inline">طراز</span>
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-[#6C6257] sm:block truncate">
                {isAr ? 'أرشيف واستوديو التطريز الفلسطيني' : 'Palestinian Tatreez Atelier'}
              </span>
            </div>
          </button>
        </div>

        {/* Primary nav */}
        <nav
          aria-label={isAr ? 'أقسام تطبيق طراز' : 'Tiraz navigation'}
          className="hidden items-center gap-0.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9]/80 p-1 shadow-xs md:flex lg:gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-200 lg:px-3 lg:text-sm xl:px-3.5 ${
                  active
                    ? 'bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                    : 'text-[#4A423A] hover:bg-[#EFE8DC] hover:text-[#1B1815]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="xl:hidden">{isAr ? item.shortAr ?? item.ar : item.shortEn ?? item.en}</span>
                <span className="hidden xl:inline">{isAr ? item.ar : item.en}</span>
                {item.id === 'studio' && savedCount > 0 && (
                  <span
                    className={`ms-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-[#FFFDF9]/25 text-[#FFFDF9]' : 'bg-[#A8202A]/12 text-[#A8202A]'
                    }`}
                  >
                    {savedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              title={isAr ? 'بحث سريع (Ctrl+K)' : 'Quick Search (Ctrl+K)'}
              aria-label={isAr ? 'فتح البحث السريع' : 'Open Quick Search'}
              className="flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 py-1.5 text-xs font-medium text-[#4A423A] transition hover:border-[#A8202A]/50 hover:text-[#A8202A] lg:px-3"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <kbd className="hidden items-center rounded border border-[#E6DDD0] bg-[#F7F3EC] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-[#6C6257] lg:inline-flex">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenFavorites}
            title={isAr ? 'المفضلة' : 'Saved Favorites'}
            aria-label={
              isAr
                ? `المفضلة (${favoritesCount})`
                : `Saved Favorites (${favoritesCount})`
            }
            className="flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 py-1.5 text-xs font-semibold text-[#4A423A] transition hover:border-[#A8202A]/50 hover:text-[#A8202A] sm:px-3"
          >
            <Heart
              className={`h-3.5 w-3.5 ${favoritesCount > 0 ? 'fill-[#A8202A] text-[#A8202A]' : ''}`}
            />
            <span className="font-mono">{favoritesCount}</span>
          </button>

          <MusicToggle
            variant="heritage"
            theme={theme}
            lang={lang}
            className="h-9 w-9 sm:h-8 sm:w-8"
          />

          <button
            type="button"
            onClick={onToggleTheme}
            title={
              isDark
                ? isAr
                  ? 'التبديل إلى الوضع النهاري الكتاني'
                  : 'Switch to Light Linen Mode'
                : isAr
                  ? 'التبديل إلى الوضع الليلي الفحمي'
                  : 'Switch to Obsidian Dark Mode'
            }
            aria-label={
              isDark
                ? isAr
                  ? 'التبديل إلى الوضع النهاري الكتاني'
                  : 'Switch to Light Linen Mode'
                : isAr
                  ? 'التبديل إلى الوضع الليلي الفحمي'
                  : 'Switch to Obsidian Dark Mode'
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFDF9] transition hover:border-[#C49238] hover:bg-[#F8F0DF] cursor-pointer sm:h-8 sm:w-8"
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
            aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
            className="flex h-9 items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] px-2.5 text-xs font-semibold text-[#1B1815] transition hover:border-[#C49238] hover:bg-[#F8F0DF] sm:h-auto sm:gap-1.5 sm:px-3 sm:py-1.5"
          >
            <Globe className="h-3.5 w-3.5 text-[#A8202A]" />
            <span className="sm:hidden">{isAr ? 'EN' : 'ع'}</span>
            <span className="hidden sm:inline">{isAr ? 'EN' : 'العربية'}</span>
          </button>
        </div>
      </div>
    </header>

      {/* Fixed Mobile Bottom App Tab Bar */}
      <nav
        aria-label={isAr ? 'التنقل الرئيسي' : 'Primary navigation'}
        className="tz-mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 no-print backdrop-blur-lg md:hidden"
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
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold leading-tight transition-colors ${
                  active
                    ? isDark
                      ? 'text-[#E8BE68]'
                      : 'text-[#A8202A]'
                    : isDark
                      ? 'text-[#AA9A88] active:text-[#F5EFE6]'
                      : 'text-[#6C6257] active:text-[#1B1815]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 h-[2px] w-7 rounded-full ${
                      isDark ? 'bg-[#E8BE68]' : 'bg-[#A8202A]'
                    }`}
                  />
                )}
                <span className="relative flex items-center justify-center">
                  <Icon className="h-[18px] w-[18px]" />
                  {item.id === 'studio' && savedCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -end-1.5 -top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#A8202A] px-1 text-[8px] font-bold leading-none text-[#FFFDF9]"
                    >
                      {savedCount > 9 ? '9+' : savedCount}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">
                  {isAr ? item.shortAr ?? item.ar : item.shortEn ?? item.en}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
