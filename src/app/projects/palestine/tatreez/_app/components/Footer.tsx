import React from 'react';
import type { Lang } from '../types/tatreez';
import { PalestineSuiteBar } from '../../../_shared/PalestineSuiteBar';

interface FooterProps {
  lang: Lang;
  totalMotifs: number;
  theme?: 'dark' | 'light';
}

export const Footer: React.FC<FooterProps> = ({ lang, totalMotifs, theme = 'dark' }) => {
  const isAr = lang === 'ar';
  return (
    <footer className="mt-10 no-print border-t border-[#E6DDD0] bg-[#EFE8DC]/70 sm:mt-16">
      <div className="tatreez-divider opacity-80" />
      <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-8">
        <PalestineSuiteBar current="tatreez" lang={lang} theme={theme} />
      </div>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-7 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-xl font-bold text-[#1B1815]">Tiraz</span>
            <span className="font-arabic text-xl font-bold text-[#A8202A]">طراز</span>
            <span className="rounded-full bg-[#A8202A]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#A8202A]">
              {totalMotifs > 0
                ? isAr
                  ? `${totalMotifs.toLocaleString()} مصفوفة`
                  : `${totalMotifs.toLocaleString()} Matrices`
                : isAr
                  ? 'الأرشيف الرقمي'
                  : 'Digital Archive'}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#5C5349]">
            {isAr
              ? 'منصة تفاعلية لحفظ وإعادة إحياء التطريز الفلسطيني كـمصفوفات رقمية قابلة للتلوين والتصميم. صُنعت تخليداً لذكرى الأجداد والنساء الفلسطينيات اللواتي أبدعن هذه الزخارف.'
              : 'An interactive digital atelier preserving Palestinian Tatreez — UNESCO Intangible Cultural Heritage — as exact, recolorable stitch matrices for makers, researchers, and designers.'}
          </p>
        </div>
      </div>
    </footer>
  );
};
