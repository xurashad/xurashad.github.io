import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Feather,
  FlipHorizontal2,
  Hand,
  Layers,
  MapPin,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ActiveView,
  DecodedMatrix,
  Lang,
  MotifMeta,
  TatreezTheme,
} from '../types/tatreez';
import { STITCH_TUTORIALS, type StitchTutorial, type StitchTutorialStep } from '../data/heritageArticles';
import { getClothById } from '../data/palettes';
import { MotifCanvas } from './MotifCanvas';

export interface StitchStudioLabProps {
  lang: Lang;
  theme?: TatreezTheme;
  catalog: MotifMeta[];
  getDecodedMatrix: (id: string) => DecodedMatrix | null;
  onOpenMotif: (motif: MotifMeta, paletteId?: string, clothId?: string) => void;
  onNavigate: (view: ActiveView) => void;
}

type StudioClothId = 'linen' | 'obsidian' | 'indigo' | 'sand';
type ViewSide = 'front' | 'xray' | 'back';
type StudioMode = 'watch' | 'practice';
type PlaybackSpeed = 0.5 | 1 | 1.5;

interface StudioClothPreset {
  id: StudioClothId;
  nameEn: string;
  nameAr: string;
  bg: string;
  weave: string;
  weaveStrong: string;
  hole: string;
  seamBg: string;
  seamFold: string;
  labelInk: string;
  undersideInk: string;
  swatchHex: string;
  clothPresetId: string;
  isDark: boolean;
}

interface ThreadSwatch {
  id: string;
  nameEn: string;
  nameAr: string;
  dmc: string;
  hex: string;
}

interface HoleSpec {
  id: string;
  x: number;
  y: number;
  num: string;
  labelDx?: number;
  labelDy?: number;
}

interface Point2D {
  x: number;
  y: number;
}

interface NeedlePose {
  x: number;
  y: number;
  angle: number;
  under: boolean;
  scale?: number;
}

const STUDIO_CLOTHS: StudioClothPreset[] = [
  {
    id: 'linen',
    nameEn: 'Linen',
    nameAr: 'كتان',
    bg: '#F4ECDE',
    weave: 'rgba(130, 108, 82, 0.14)',
    weaveStrong: 'rgba(130, 108, 82, 0.25)',
    hole: '#B6A286',
    seamBg: '#DFD2BC',
    seamFold: '#C9B89D',
    labelInk: '#4A423A',
    undersideInk: '#5F5448',
    swatchHex: '#F4ECDE',
    clothPresetId: 'linen',
    isDark: false,
  },
  {
    id: 'obsidian',
    nameEn: 'Obsidian',
    nameAr: 'أسود قاتم',
    bg: '#1C1816',
    weave: 'rgba(235, 220, 200, 0.08)',
    weaveStrong: 'rgba(235, 220, 200, 0.15)',
    hole: '#52443C',
    seamBg: '#120F0E',
    seamFold: '#342A25',
    labelInk: '#D5C7B6',
    undersideInk: '#C4B19C',
    swatchHex: '#1C1816',
    clothPresetId: 'black',
    isDark: true,
  },
  {
    id: 'indigo',
    nameEn: 'Indigo',
    nameAr: 'نيلي',
    bg: '#1B2840',
    weave: 'rgba(218, 228, 245, 0.09)',
    weaveStrong: 'rgba(218, 228, 245, 0.17)',
    hole: '#526D95',
    seamBg: '#121B2D',
    seamFold: '#33486B',
    labelInk: '#C9DAF2',
    undersideInk: '#B6CBEA',
    swatchHex: '#1B2840',
    clothPresetId: 'indigo',
    isDark: true,
  },
  {
    id: 'sand',
    nameEn: 'Sand',
    nameAr: 'رملي',
    bg: '#E7D9C1',
    weave: 'rgba(110, 88, 60, 0.16)',
    weaveStrong: 'rgba(110, 88, 60, 0.28)',
    hole: '#A38C6D',
    seamBg: '#D1C0A3',
    seamFold: '#B9A483',
    labelInk: '#4A3C2C',
    undersideInk: '#554434',
    swatchHex: '#E7D9C1',
    clothPresetId: 'sand',
    isDark: false,
  },
];

const THREAD_SWATCHES: ThreadSwatch[] = [
  { id: 'ramallah-wine', nameEn: 'Ramallah Wine', nameAr: 'قرمزي رام الله', dmc: '815', hex: '#A8202A' },
  { id: 'hebron-rust', nameEn: 'Hebron Rust', nameAr: 'صدئ الخليل', dmc: '919', hex: '#B84A24' },
  { id: 'bethlehem-gold', nameEn: 'Bethlehem Gold', nameAr: 'ذهبي بيت لحم', dmc: '783', hex: '#C49238' },
  { id: 'galilee-olive', nameEn: 'Galilee Olive', nameAr: 'زيتوني الجليل', dmc: '909', hex: '#2F6B48' },
  { id: 'beersheba-cobalt', nameEn: 'Beersheba Cobalt', nameAr: 'أزرق بئر السبع', dmc: '797', hex: '#224B82' },
  { id: 'gaza-magenta', nameEn: 'Gaza Magenta', nameAr: 'فوشيا غزة', dmc: '600', hex: '#B52265' },
];

const SVG_W = 440;
const SVG_H = 270;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function segmentT(progress: number, start: number, end: number): number {
  if (end <= start) return progress >= end ? 1 : 0;
  return easeInOutCubic((progress - start) / (end - start));
}

function evalQuadBezier(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function evalCubicBezier(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, t: number): Point2D {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

function shiftHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mix = (c: number) =>
    Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  const toHex = (n: number) => clamp(n, 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(mix(r))}${toHex(mix(g))}${toHex(mix(b))}`;
}

function getDifficultyMeta(difficulty: StitchTutorial['difficulty'], isAr: boolean) {
  switch (difficulty) {
    case 'Beginner':
      return {
        label: isAr ? 'مبتدئ' : 'Beginner',
        cls: 'bg-[#E9EEE6] text-[#3B5232] border-[#CAD7C4]',
      };
    case 'Intermediate':
      return {
        label: isAr ? 'متوسط' : 'Intermediate',
        cls: 'bg-[#E4E9F2] text-[#223656] border-[#C9D3E3]',
      };
    case 'Master':
      return {
        label: isAr ? 'متقدم (ملكي)' : 'Master',
        cls: 'bg-[#F8F0DF] text-[#8A611B] border-[#E3CFA4]',
      };
  }
}

function getMotionMeta(motion: StitchTutorialStep['motion'], isAr: boolean) {
  switch (motion) {
    case 'up':
      return {
        label: isAr ? 'خروج الإبرة للأعلى' : 'Needle Up',
        cls: 'bg-[#E9EEE6] text-[#2F5233] border-[#C1D4BC]',
        dot: '#2F6B48',
      };
    case 'surface':
      return {
        label: isAr ? 'مسار على الوجه الأمامي' : 'Over Surface',
        cls: 'bg-[#F8F0DF] text-[#8A611B] border-[#E3CFA4]',
        dot: '#C49238',
      };
    case 'under':
      return {
        label: isAr ? 'انتقال تحت القماش' : 'Under Cloth',
        cls: 'bg-[#E4E9F2] text-[#223656] border-[#C6D2E4]',
        dot: '#224B82',
      };
    case 'complete':
      return {
        label: isAr ? 'إتمام الغرزة' : 'Stitch Locked',
        cls: 'bg-[#F5E5E6] text-[#8E1C28] border-[#E2BFC2]',
        dot: '#A8202A',
      };
  }
}

const STITCH_HOLES: Record<StitchTutorial['id'], HoleSpec[]> = {
  fallahi: [
    { id: '1', x: 158, y: 196, num: '1', labelDx: -20, labelDy: 6 },
    { id: '2', x: 282, y: 72, num: '2', labelDx: 20, labelDy: -6 },
    { id: '3', x: 282, y: 196, num: '3', labelDx: 20, labelDy: 6 },
    { id: '4', x: 158, y: 72, num: '4', labelDx: -20, labelDy: -6 },
  ],
  tahriri: [
    { id: '1', x: 56, y: 186, num: '1', labelDx: -16, labelDy: 14 },
    { id: '2', x: 384, y: 186, num: '2', labelDx: 16, labelDy: 14 },
    { id: '3', x: 164, y: 132, num: '3', labelDx: 2, labelDy: 20 },
    { id: '4', x: 152, y: 80, num: '4', labelDx: -4, labelDy: -18 },
    { id: '5', x: 276, y: 132, num: '5', labelDx: -2, labelDy: 20 },
    { id: '6', x: 288, y: 80, num: '6', labelDx: 4, labelDy: -18 },
  ],
  manajel: [
    { id: '1', x: 172, y: 92, num: '1', labelDx: -20, labelDy: 0 },
    { id: '2', x: 268, y: 92, num: '2', labelDx: 20, labelDy: 0 },
    { id: '3', x: 172, y: 162, num: '3', labelDx: -20, labelDy: 0 },
    { id: '4', x: 268, y: 162, num: '4', labelDx: 20, labelDy: 0 },
  ],
  sinsal: [
    { id: '1', x: 88, y: 138, num: '1', labelDx: -16, labelDy: -22 },
    { id: '2', x: 176, y: 138, num: '2', labelDx: 0, labelDy: -48 },
    { id: '3', x: 264, y: 138, num: '3', labelDx: 0, labelDy: -48 },
    { id: '4', x: 352, y: 138, num: '4', labelDx: 16, labelDy: -22 },
  ],
  ghazleh: [
    { id: '1', x: 152, y: 194, num: '1', labelDx: -18, labelDy: 10 },
    { id: '2', x: 186, y: 78, num: '2', labelDx: -18, labelDy: -10 },
    { id: '3', x: 176, y: 194, num: '3', labelDx: 0, labelDy: 20 },
    { id: '4', x: 210, y: 78, num: '4', labelDx: 0, labelDy: -20 },
  ],
  tashbik: [
    { id: '1', x: 108, y: 180, num: '1', labelDx: -18, labelDy: 10 },
    { id: '2', x: 212, y: 92, num: '2', labelDx: 12, labelDy: -18 },
    { id: '3', x: 172, y: 92, num: '3', labelDx: -12, labelDy: -18 },
    { id: '4', x: 276, y: 180, num: '4', labelDx: 18, labelDy: 10 },
  ],
};

// Target hole id required for each practice step (0..3)
const PRACTICE_TARGETS: Record<StitchTutorial['id'], [string, string, string, string]> = {
  fallahi: ['1', '2', '3', '4'],
  tahriri: ['1', '3', '4', '6'],
  manajel: ['1', '2', '3', '4'],
  sinsal: ['1', '1', '2', '3'],
  ghazleh: ['1', '2', '3', '4'],
  tashbik: ['1', '2', '3', '4'],
};

const PRACTICE_HINTS: Record<
  StitchTutorial['id'],
  Array<{ en: string; ar: string }>
> = {
  fallahi: [
    { en: 'Click hole 1 to emerge at bottom-left', ar: 'انقر الثقب ١ لإخراج الإبرة من أسفل اليسار' },
    { en: 'Click hole 2 to draw the first diagonal', ar: 'انقر الثقب ٢ لرسم الضلع المائل الأول' },
    { en: 'Click hole 3 to travel straight down behind', ar: 'انقر الثقب ٣ للانتقال عمودياً من الخلف' },
    { en: 'Click hole 4 to finish the cross (×)', ar: 'انقر الثقب ٤ لإتمام التقاطع (×)' },
  ],
  tahriri: [
    { en: 'Click point 1 to lay the gold qasab cord', ar: 'انقر النقطة ١ لفرش خيط القصب الذهبي' },
    { en: 'Click hole 3 to raise the fine tack thread', ar: 'انقر الثقب ٣ لإخراج خيط التثبيت الرفيع' },
    { en: 'Click hole 4 to pin tightly over the cord', ar: 'انقر الثقب ٤ لتثبيت القصب بغرزة عابرة' },
    { en: 'Click hole 6 to lock the second tack', ar: 'انقر الثقب ٦ لإحكام غرزة التثبيت الثانية' },
  ],
  manajel: [
    { en: 'Click hole 1 on the left folded edge', ar: 'انقر الثقب ١ على الحافة اليسرى المطوية' },
    { en: 'Click hole 2 to bridge across the seam', ar: 'انقر الثقب ٢ للعبور نحو الحافة المقابلة' },
    { en: 'Click hole 3 to angle back underneath', ar: 'انقر الثقب ٣ للرجوع المائل من الخلف' },
    { en: 'Click hole 4 to lock the alternating rung', ar: 'انقر الثقب ٤ لإحكام الضلع المتناوب' },
  ],
  sinsal: [
    { en: 'Click hole 1 to bring thread up on the line', ar: 'انقر الثقب ١ لإخراج الخيط على الخط' },
    { en: 'Click hole 1 again to form an open loop', ar: 'انقر الثقب ١ مجدداً لإبقاء الحلقة مفتوحة' },
    { en: 'Click hole 2 to catch the first chain link', ar: 'انقر الثقب ٢ لالتقاط الحلقة الأولى' },
    { en: 'Click hole 3 to braid the next link', ar: 'انقر الثقب ٣ لبناء الرابط التالي' },
  ],
  ghazleh: [
    { en: 'Click hole 1 on the lower outline', ar: 'انقر الثقب ١ على الحد السفلي للبتلة' },
    { en: 'Click hole 2 to span to the top edge', ar: 'انقر الثقب ٢ للمدّ إلى الحد العلوي' },
    { en: 'Click hole 3 to return parallel beneath', ar: 'انقر الثقب ٣ للعودة المتوازية بالخلف' },
    { en: 'Click hole 4 to pack the next silk row', ar: 'انقر الثقب ٤ لرصّ صف الحرير المجاور' },
  ],
  tashbik: [
    { en: 'Click hole 1 on the lower border track', ar: 'انقر الثقب ١ على المسار السفلي للحافة' },
    { en: 'Click hole 2 to cross up diagonally', ar: 'انقر الثقب ٢ للعبور قطرياً للأعلى' },
    { en: 'Click hole 3 for the upper back-bite', ar: 'انقر الثقب ٣ للغرزة الخلفية العلوية' },
    { en: 'Click hole 4 to cross down into the hem', ar: 'انقر الثقب ٤ للنزول المائل نحو الحافة' },
  ],
};

function computeNeedlePose(stitchId: StitchTutorial['id'], p: number): NeedlePose {
  const c = clamp(p, 0, 4);
  if (stitchId === 'fallahi') {
    const h1 = { x: 158, y: 196 };
    const h2 = { x: 282, y: 72 };
    const h3 = { x: 282, y: 196 };
    const h4 = { x: 158, y: 72 };
    if (c < 1) {
      const t = segmentT(c, 0, 1);
      return { x: h1.x - (1 - t) * 18, y: h1.y + (1 - t) * 18, angle: -42, under: t < 0.25, scale: 0.92 + 0.08 * t };
    }
    if (c < 2) {
      const t = segmentT(c, 1, 2);
      const pt = lerpPt(h1, h2, t);
      return { x: pt.x, y: pt.y, angle: lerp(-42, -135, t), under: t > 0.88 };
    }
    if (c < 3) {
      const t = segmentT(c, 2, 3);
      const pt = lerpPt(h2, h3, t);
      return { x: pt.x, y: pt.y, angle: 92, under: t > 0.06 && t < 0.92 };
    }
    const t = segmentT(c, 3, 4);
    const pt = lerpPt(h3, h4, t);
    return { x: pt.x, y: pt.y, angle: lerp(-135, -148, t), under: t > 0.88 };
  }

  if (stitchId === 'tahriri') {
    const p0 = { x: 56, y: 186 };
    const p1 = { x: 145, y: 58 };
    const p2 = { x: 295, y: 58 };
    const p3 = { x: 384, y: 186 };
    if (c < 1) {
      const t = segmentT(c, 0, 1);
      const pt = evalCubicBezier(p0, p1, p2, p3, t);
      return { x: pt.x, y: pt.y - 6, angle: lerp(-35, 32, t), under: false };
    }
    if (c < 2) {
      const t = segmentT(c, 1, 2);
      const pt = lerpPt({ x: 220, y: 150 }, { x: 164, y: 132 }, t);
      return { x: pt.x, y: pt.y, angle: -110, under: t < 0.35 };
    }
    if (c < 3) {
      const t = segmentT(c, 2, 3);
      const pt = lerpPt({ x: 164, y: 132 }, { x: 152, y: 80 }, t);
      return { x: pt.x, y: pt.y, angle: -102, under: t > 0.85 };
    }
    const t = segmentT(c, 3, 4);
    if (t < 0.45) {
      const pt = lerpPt({ x: 152, y: 80 }, { x: 276, y: 132 }, t / 0.45);
      return { x: pt.x, y: pt.y, angle: 28, under: true };
    }
    const pt = lerpPt({ x: 276, y: 132 }, { x: 288, y: 80 }, (t - 0.45) / 0.55);
    return { x: pt.x, y: pt.y, angle: -78, under: t > 0.9 };
  }

  if (stitchId === 'manajel') {
    const h1 = { x: 172, y: 92 };
    const h2 = { x: 268, y: 92 };
    const h3 = { x: 172, y: 162 };
    const h4 = { x: 268, y: 162 };
    if (c < 1) {
      const t = segmentT(c, 0, 1);
      return { x: h1.x - (1 - t) * 18, y: h1.y + (1 - t) * 12, angle: -28, under: t < 0.25 };
    }
    if (c < 2) {
      const t = segmentT(c, 1, 2);
      const pt = lerpPt(h1, h2, t);
      return { x: pt.x, y: pt.y, angle: -6, under: t > 0.88 };
    }
    if (c < 3) {
      const t = segmentT(c, 2, 3);
      const pt = lerpPt(h2, h3, t);
      return { x: pt.x, y: pt.y, angle: 142, under: t > 0.08 && t < 0.9 };
    }
    const t = segmentT(c, 3, 4);
    const pt = lerpPt(h3, h4, t);
    return { x: pt.x, y: pt.y, angle: -6, under: t > 0.88 };
  }

  if (stitchId === 'sinsal') {
    const h1 = { x: 88, y: 138 };
    const h2 = { x: 176, y: 138 };
    const h4 = { x: 352, y: 138 };
    if (c < 1) {
      const t = segmentT(c, 0, 1);
      return { x: h1.x - (1 - t) * 16, y: h1.y + (1 - t) * 16, angle: -40, under: t < 0.25 };
    }
    if (c < 2) {
      const t = segmentT(c, 1, 2);
      const pt = evalQuadBezier(h1, { x: 132, y: 92 }, h2, t * 0.55);
      return { x: pt.x, y: pt.y, angle: lerp(145, -22, t), under: false };
    }
    if (c < 3) {
      const t = segmentT(c, 2, 3);
      const pt = lerpPt(h1, h2, t);
      return { x: pt.x, y: pt.y, angle: -18, under: t < 0.72 };
    }
    const t = segmentT(c, 3, 4);
    const pt = lerpPt(h2, h4, t);
    return { x: pt.x, y: pt.y, angle: -12, under: false };
  }

  if (stitchId === 'ghazleh') {
    const h1 = { x: 152, y: 194 };
    const h2 = { x: 186, y: 78 };
    const h3 = { x: 176, y: 194 };
    const h4 = { x: 210, y: 78 };
    if (c < 1) {
      const t = segmentT(c, 0, 1);
      return { x: h1.x, y: h1.y + (1 - t) * 16, angle: -66, under: t < 0.25 };
    }
    if (c < 2) {
      const t = segmentT(c, 1, 2);
      const pt = lerpPt(h1, h2, t);
      return { x: pt.x, y: pt.y, angle: -72, under: t > 0.88 };
    }
    if (c < 3) {
      const t = segmentT(c, 2, 3);
      const pt = lerpPt(h2, h3, t);
      return { x: pt.x, y: pt.y, angle: 96, under: t > 0.08 && t < 0.9 };
    }
    const t = segmentT(c, 3, 4);
    const pt = lerpPt(h3, h4, t);
    return { x: pt.x, y: pt.y, angle: -72, under: t > 0.88 };
  }

  // tashbik (herringbone)
  const h1 = { x: 108, y: 180 };
  const h2 = { x: 212, y: 92 };
  const h3 = { x: 172, y: 92 };
  const h4 = { x: 276, y: 180 };
  const h5 = { x: 236, y: 180 };
  if (c < 1) {
    const t = segmentT(c, 0, 1);
    return { x: h1.x - (1 - t) * 14, y: h1.y + (1 - t) * 14, angle: -40, under: t < 0.25 };
  }
  if (c < 2) {
    const t = segmentT(c, 1, 2);
    if (t < 0.72) {
      const pt = lerpPt(h1, h2, t / 0.72);
      return { x: pt.x, y: pt.y, angle: -40, under: false };
    }
    const pt = lerpPt(h2, h3, (t - 0.72) / 0.28);
    return { x: pt.x, y: pt.y, angle: 175, under: true };
  }
  if (c < 3) {
    const t = segmentT(c, 2, 3);
    const pt = lerpPt(h3, h4, t);
    return { x: pt.x, y: pt.y, angle: 40, under: t > 0.88 };
  }
  const t = segmentT(c, 3, 4);
  if (t < 0.35) {
    const pt = lerpPt(h4, h5, t / 0.35);
    return { x: pt.x, y: pt.y, angle: 175, under: true };
  }
  const pt = lerpPt(h5, { x: 332, y: 92 }, (t - 0.35) / 0.65);
  return { x: pt.x, y: pt.y, angle: -40, under: false };
}

const SilkStroke: React.FC<{
  d: string;
  color: string;
  width?: number;
  t: number;
  opacity?: number;
  dashed?: boolean;
  isMetallic?: boolean;
}> = ({ d, color, width = 9.5, t, opacity = 1, dashed = false, isMetallic = false }) => {
  const prog = clamp(t, 0, 1);
  if (prog <= 0.002) return null;

  const core = isMetallic ? '#8F681B' : shiftHex(color, -0.3);
  const sheen = isMetallic ? '#F5DF98' : shiftHex(color, 0.42);
  const dashProps = dashed
    ? { strokeDasharray: '6 5' }
    : { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - prog };

  return (
    <g opacity={opacity} strokeLinecap="round" strokeLinejoin="round" fill="none">
      {/* Fabric cast shadow */}
      {!dashed && (
        <path
          d={d}
          stroke="rgba(18, 12, 8, 0.28)"
          strokeWidth={width + 1.8}
          transform="translate(0, 2.2)"
          {...dashProps}
        />
      )}
      {/* Twisted edge outline */}
      <path d={d} stroke={core} strokeWidth={width + 1.4} {...dashProps} />
      {/* Primary dyed silk / gold qasab body */}
      <path d={d} stroke={color} strokeWidth={width} {...dashProps} />
      {/* Diagonal silk specular sheen */}
      {!dashed && (
        <path
          d={d}
          stroke={sheen}
          strokeWidth={Math.max(1.6, width * 0.24)}
          opacity={isMetallic ? 0.78 : 0.48}
          transform="translate(0, -1.1)"
          {...dashProps}
        />
      )}
    </g>
  );
};

const UndersideStroke: React.FC<{
  d: string;
  color: string;
  viewSide: ViewSide;
  t: number;
  width?: number;
  cloth: StudioClothPreset;
}> = ({ d, color, viewSide, t, width = 4.6, cloth }) => {
  const prog = clamp(t, 0, 1);
  if (prog <= 0.002) return null;

  if (viewSide === 'back') {
    return (
      <SilkStroke
        d={d}
        color={color}
        width={Math.max(width + 2.4, 7)}
        t={prog}
        opacity={0.96}
      />
    );
  }

  return (
    <path
      d={d}
      pathLength={1}
      fill="none"
      stroke={viewSide === 'xray' ? color : cloth.undersideInk}
      strokeWidth={viewSide === 'xray' ? width : 3.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={viewSide === 'xray' ? '6 4' : '5 5'}
      opacity={viewSide === 'xray' ? 0.78 * prog : 0.52 * prog}
    />
  );
};

const RealisticNeedle: React.FC<{
  pose: NeedlePose;
  threadColor: string;
  viewSide: ViewSide;
}> = ({ pose, threadColor, viewSide }) => {
  const ghost = viewSide === 'front' ? pose.under : viewSide === 'back' ? !pose.under : false;
  const opacity = viewSide === 'xray' ? (pose.under ? 0.72 : 1) : ghost ? 0.34 : 1;
  const sc = pose.scale ?? 1;

  return (
    <g
      transform={`translate(${pose.x}, ${pose.y}) rotate(${pose.angle}) scale(${sc})`}
      opacity={opacity}
      style={{ pointerEvents: 'none' }}
    >
      {/* Needle shadow */}
      {!ghost && (
        <path
          d="M0 0 L42 -2.6 L46 0 L42 2.6 Z"
          fill="rgba(12, 8, 6, 0.28)"
          transform="translate(0, 3.2)"
        />
      )}
      {/* Tapered steel shaft */}
      <path
        d="M0 0 L42 -2.5 L46 0 L42 2.5 Z"
        fill="url(#tzNeedleSteel)"
        stroke="#403B36"
        strokeWidth="0.6"
        strokeDasharray={ghost ? '3 2.5' : undefined}
      />
      {/* Specular highlight spine */}
      <line x1="6" y1="-0.8" x2="39" y2="-0.8" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.82" />
      {/* Pierced oval eye */}
      <ellipse cx="38" cy="0" rx="3.2" ry="1" fill="#1F1B18" opacity="0.85" />
      {/* Threaded silk loop tail */}
      <path
        d="M40 0 C50 6, 58 -2, 68 8"
        fill="none"
        stroke={threadColor}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </g>
  );
};

export const StitchStudioLab: React.FC<StitchStudioLabProps> = ({
  lang,
  theme = 'dark',
  catalog,
  getDecodedMatrix,
  onOpenMotif,
  onNavigate,
}) => {
  const isAr = lang === 'ar';
  const arrowFlip = isAr ? 'rotate-180' : '';

  const [activeStitchId, setActiveStitchId] = useState<StitchTutorial['id']>('fallahi');
  const [mode, setMode] = useState<StudioMode>('watch');
  const [progress, setProgress] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [loop, setLoop] = useState<boolean>(true);
  const [viewSide, setViewSide] = useState<ViewSide>('front');
  const [userClothId, setUserClothId] = useState<StudioClothId | null>(null);
  const [userThreadHex, setUserThreadHex] = useState<string | null>(null);
  const [showRowRhythm, setShowRowRhythm] = useState<boolean>(true);
  const [macroZoom, setMacroZoom] = useState<boolean>(false);

  // Practice mode state
  const [practiceStep, setPracticeStep] = useState<number>(0);
  const [practiceDoneCount, setPracticeDoneCount] = useState<number>(0);
  const [practiceComplete, setPracticeComplete] = useState<boolean>(false);
  const [wrongHoleId, setWrongHoleId] = useState<string | null>(null);
  const [wrongShakeTick, setWrongShakeTick] = useState<number>(0);
  const [rippleKey, setRippleKey] = useState<number>(0);
  const [ripplePt, setRipplePt] = useState<Point2D | null>(null);

  // Smooth step tween state refs (avoid extra rerenders / stale closures)
  const tweenRef = useRef<{
    active: boolean;
    from: number;
    to: number;
    startMs: number;
    durationMs: number;
  }>({ active: false, from: 0, to: 0, startMs: 0, durationMs: 360 });
  const rafRef = useRef<number>(0);
  const progressRef = useRef<number>(1);
  const studioRef = useRef<HTMLElement>(null);
  const wrongTimerRef = useRef<number | null>(null);

  const activeStitch = useMemo(
    () => STITCH_TUTORIALS.find((s) => s.id === activeStitchId) ?? STITCH_TUTORIALS[0],
    [activeStitchId],
  );

  const effectiveClothId: StudioClothId =
    userClothId ?? (theme === 'dark' ? 'obsidian' : 'linen');
  const cloth = useMemo(
    () => STUDIO_CLOTHS.find((c) => c.id === effectiveClothId) ?? STUDIO_CLOTHS[0],
    [effectiveClothId],
  );
  const effectiveThreadHex = userThreadHex ?? activeStitch.accentHex;
  const goldCordColor = '#C99A3B';

  const currentStepIdx = useMemo(() => {
    if (mode === 'practice') return practiceComplete ? 3 : practiceStep;
    return clamp(Math.floor(progress - 0.0001), 0, 3);
  }, [mode, practiceComplete, practiceStep, progress]);

  const activeStepData = activeStitch.steps[currentStepIdx] ?? activeStitch.steps[0];
  const holes = STITCH_HOLES[activeStitch.id];
  const targetHoleId = PRACTICE_TARGETS[activeStitch.id][practiceStep];

  const catalogById = useMemo(
    () => new Map(catalog.map((m) => [m.id, m])),
    [catalog],
  );

  const relatedMotifs = useMemo(
    () =>
      activeStitch.relatedMotifIds
        .map((id) => catalogById.get(id))
        .filter((m): m is MotifMeta => Boolean(m)),
    [activeStitch.relatedMotifIds, catalogById],
  );

  const motifClothPreset = useMemo(
    () => getClothById(cloth.clothPresetId),
    [cloth.clothPresetId],
  );

  // Sync ref for event handlers without touching refs during render in an unsafe way
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Clear wrong-hole timeout on unmount
  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const triggerRipple = useCallback((pt: Point2D) => {
    setRipplePt(pt);
    setRippleKey((k) => k + 1);
  }, []);

  const startTweenTo = useCallback((target: number, durationMs = 420) => {
    const clamped = clamp(target, 0, 4);
    tweenRef.current = {
      active: true,
      from: progressRef.current,
      to: clamped,
      startMs: performance.now(),
      durationMs,
    };
    const stepFrame = (now: number) => {
      const tw = tweenRef.current;
      if (!tw.active) return;
      const raw = clamp((now - tw.startMs) / tw.durationMs, 0, 1);
      const val = lerp(tw.from, tw.to, easeInOutCubic(raw));
      progressRef.current = val;
      setProgress(val);
      if (raw < 1) {
        rafRef.current = window.requestAnimationFrame(stepFrame);
      } else {
        tw.active = false;
      }
    };
    window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(stepFrame);
  }, []);

  // Continuous Watch Mode requestAnimationFrame loop
  useEffect(() => {
    if (!isPlaying || mode !== 'watch') return;
    tweenRef.current.active = false;
    let lastMs = performance.now();
    let active = true;

    const tick = (now: number) => {
      if (!active) return;
      const dtSec = Math.min((now - lastMs) / 1000, 0.08);
      lastMs = now;
      // 1 full stitch cycle takes ~6.4 seconds at 1x speed
      const next = progressRef.current + dtSec * 0.625 * speed;
      if (next >= 4) {
        if (loop) {
          const wrapped = next % 4;
          progressRef.current = wrapped;
          setProgress(wrapped);
        } else {
          progressRef.current = 4;
          setProgress(4);
          setIsPlaying(false);
          return;
        }
      } else {
        progressRef.current = next;
        setProgress(next);
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      active = false;
      window.cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, mode, speed, loop]);

  const handleSelectStitch = useCallback((id: StitchTutorial['id']) => {
    window.cancelAnimationFrame(rafRef.current);
    tweenRef.current.active = false;
    setIsPlaying(false);
    setActiveStitchId(id);
    setUserThreadHex(null);
    setPracticeStep(0);
    setPracticeComplete(false);
    setWrongHoleId(null);
    if (mode === 'practice') {
      progressRef.current = 0;
      setProgress(0);
    } else {
      progressRef.current = 1;
      setProgress(1);
    }
  }, [mode]);

  const handleSwitchMode = useCallback((nextMode: StudioMode) => {
    window.cancelAnimationFrame(rafRef.current);
    tweenRef.current.active = false;
    setIsPlaying(false);
    setMode(nextMode);
    setWrongHoleId(null);
    if (nextMode === 'practice') {
      setPracticeStep(0);
      setPracticeComplete(false);
      progressRef.current = 0;
      setProgress(0);
    } else {
      progressRef.current = 1;
      setProgress(1);
    }
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (mode !== 'watch') {
      handleSwitchMode('watch');
      setIsPlaying(true);
      return;
    }
    if (!isPlaying && progressRef.current >= 3.98) {
      progressRef.current = 0;
      setProgress(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, mode, handleSwitchMode]);

  const handleStepTo = useCallback(
    (stepIdx: number) => {
      setIsPlaying(false);
      const clampedIdx = clamp(stepIdx, 0, 3);
      if (mode === 'practice') {
        handleSwitchMode('watch');
      }
      const target = clampedIdx + 1;
      const hole = STITCH_HOLES[activeStitchId][clampedIdx];
      if (hole) triggerRipple({ x: hole.x, y: hole.y });
      startTweenTo(target, 480);
    },
    [activeStitchId, mode, handleSwitchMode, startTweenTo, triggerRipple],
  );

  const handleStepDelta = useCallback(
    (delta: number) => {
      const cur = clamp(Math.round(progressRef.current) - 1, 0, 3);
      const next = (cur + delta + 4) % 4;
      handleStepTo(next);
    },
    [handleStepTo],
  );

  const handlePracticeHoleClick = useCallback(
    (hole: HoleSpec) => {
      if (mode !== 'practice' || practiceComplete) return;
      if (hole.id === targetHoleId) {
        setWrongHoleId(null);
        triggerRipple({ x: hole.x, y: hole.y });
        const nextStep = practiceStep + 1;
        startTweenTo(nextStep, 520);
        if (nextStep >= 4) {
          setPracticeComplete(true);
          setPracticeStep(3);
          setPracticeDoneCount((n) => n + 1);
        } else {
          setPracticeStep(nextStep);
        }
      } else {
        setWrongHoleId(hole.id);
        setWrongShakeTick((t) => t + 1);
        if (wrongTimerRef.current !== null) {
          window.clearTimeout(wrongTimerRef.current);
        }
        wrongTimerRef.current = window.setTimeout(() => {
          setWrongHoleId(null);
        }, 900);
      }
    },
    [mode, practiceComplete, practiceStep, targetHoleId, startTweenTo, triggerRipple],
  );

  const handlePracticeAgain = useCallback(() => {
    setPracticeStep(0);
    setPracticeComplete(false);
    setWrongHoleId(null);
    progressRef.current = 0;
    setProgress(0);
  }, []);

  const handleNextStitch = useCallback(() => {
    const idx = STITCH_TUTORIALS.findIndex((s) => s.id === activeStitchId);
    const next = STITCH_TUTORIALS[(idx + 1) % STITCH_TUTORIALS.length];
    handleSelectStitch(next.id);
  }, [activeStitchId, handleSelectStitch]);

  // Keyboard accessibility when studio section is focused
  useEffect(() => {
    const el = studioRef.current;
    if (!el) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          (e.code === 'Space' && (target.tagName === 'BUTTON' || target.tagName === 'A')))
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleStepDelta(isAr ? -1 : 1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStepDelta(isAr ? 1 : -1);
      }
    };
    el.addEventListener('keydown', onKeyDown);
    return () => el.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleStepDelta, isAr]);

  const viewBoxStr = useMemo(() => {
    if (!macroZoom) return `0 0 ${SVG_W} ${SVG_H}`;
    const zw = SVG_W / 1.35;
    const zh = SVG_H / 1.35;
    const zx = (SVG_W - zw) / 2;
    const zy = (SVG_H - zh) / 2;
    return `${zx.toFixed(1)} ${zy.toFixed(1)} ${zw.toFixed(1)} ${zh.toFixed(1)}`;
  }, [macroZoom]);

  const pose = computeNeedlePose(activeStitch.id, progress);
  const diffMeta = getDifficultyMeta(activeStitch.difficulty, isAr);
  const motionMeta = getMotionMeta(activeStepData.motion, isAr);
  const activePracticeHint = PRACTICE_HINTS[activeStitch.id][practiceStep] ?? PRACTICE_HINTS[activeStitch.id][0];
  const mirrorTransform = viewSide === 'back' ? `translate(${SVG_W}, 0) scale(-1, 1)` : undefined;

  // Cloth opacity for X-Ray translucency
  const frontThreadOpacity = viewSide === 'back' ? 0.14 : viewSide === 'xray' ? 0.88 : 1;

  // Segment progress helpers
  const s1 = segmentT(progress, 0, 1);
  const s2 = segmentT(progress, 1, 2);
  const s3 = segmentT(progress, 2, 3);
  const s4 = segmentT(progress, 3, 4);

  return (
    <section
      ref={studioRef}
      tabIndex={-1}
      className="atelier-card overflow-hidden rounded-3xl border-[#C49238]/40 bg-gradient-to-br from-[#FFFDF9] to-[#FAF4E8] p-4 outline-none focus-visible:ring-2 focus-visible:ring-[#C49238]/50 sm:p-7"
    >
      {/* Header Row */}
      <div className="mb-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#A8202A]">
            <Feather className="h-3.5 w-3.5" />
            <span>{isAr ? 'مختبر الغرز التفاعلي' : 'Interactive Needlework Lab'}</span>
          </span>
          <h2
            className={`mt-1 text-2xl font-bold text-[#1B1815] sm:text-3xl ${
              isAr ? 'font-arabic' : 'font-serif'
            }`}
          >
            {isAr ? 'استوديو الغرز المتحرك' : 'Animated SVG Stitch Studio'}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[#524940]">
            {isAr
              ? 'تعلّم ست غرز فلسطينية أصيلة بحركة إبرة سلسة، وافحص الوجه والظهر والأشعة السينية، أو جرّب الغرزة بنفسك في وضع التمرين.'
              : 'Explore six authentic Palestinian stitches with smooth needle choreography. Inspect front, X-ray, and reverse sides, or switch to Practice mode to stitch hole by hole.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Watch / Practice Mode Switcher */}
          <div className="inline-flex rounded-full border border-[#D8CBB8] bg-[#FAF6EE] p-1">
            <button
              type="button"
              onClick={() => handleSwitchMode('watch')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'watch'
                  ? 'bg-[#1B1815] text-[#FFFDF9] shadow-xs'
                  : 'text-[#524940] hover:text-[#1B1815]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{isAr ? 'مشاهدة' : 'Watch'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('practice')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'practice'
                  ? 'bg-[#A8202A] text-[#FFFDF9] shadow-xs'
                  : 'text-[#524940] hover:text-[#1B1815]'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              <span>{isAr ? 'تمرّن بنفسك' : 'Practice'}</span>
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${diffMeta.cls}`}
          >
            <span>{diffMeta.label}</span>
          </span>

          {practiceDoneCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C49238]/50 bg-[#F8F0DF] px-3 py-1.5 text-xs font-semibold text-[#8A611B]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {isAr
                  ? `أُنجزت: ${practiceDoneCount}`
                  : `Completed: ${practiceDoneCount}`}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* 6-Stitch Selector Ribbon */}
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        {STITCH_TUTORIALS.map((st) => {
          const active = st.id === activeStitch.id;
          const stDiff = getDifficultyMeta(st.difficulty, isAr);
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => handleSelectStitch(st.id)}
              className={`group shrink-0 rounded-2xl border px-3.5 py-2 text-start transition sm:shrink ${
                active
                  ? 'border-[#1B1815] bg-[#1B1815] text-[#FFFDF9] shadow-sm'
                  : 'border-[#D8CBB8] bg-[#FFFDF9] text-[#4A423A] hover:border-[#C49238] hover:bg-[#FCF8EE]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/60"
                  style={{ backgroundColor: st.accentHex }}
                />
                <span className="text-xs font-bold sm:text-[13px]">
                  {isAr ? st.nameAr : st.nameEn}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 ps-[18px] text-[10px] opacity-80">
                <span>{stDiff.label}</span>
                <span>·</span>
                <span className="line-clamp-1 max-w-[140px]">
                  {isAr ? st.regionAr.split('،')[0] : st.regionEn.split(',')[0]}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Studio Grid */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: SVG Canvas + Controls */}
        <div className="space-y-3.5 lg:col-span-7">
          {/* Top Canvas Toolbar: View Side + Row Rhythm + Zoom */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Front / X-Ray / Back 3-mode toggle */}
            <div className="inline-flex rounded-full border border-[#D8CBB8] bg-[#FFFDF9] p-0.5">
              {(
                [
                  { id: 'front', en: 'Front', ar: 'الوجه', icon: Layers },
                  { id: 'xray', en: 'X-Ray', ar: 'شفاف', icon: Eye },
                  { id: 'back', en: 'Back', ar: 'الظهر', icon: FlipHorizontal2 },
                ] as const
              ).map(({ id, en, ar, icon: Icon }) => {
                const active = viewSide === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewSide(id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-[#C49238] text-[#1B1815] shadow-xs'
                        : 'text-[#524940] hover:text-[#1B1815]'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{isAr ? ar : en}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowRowRhythm((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  showRowRhythm
                    ? 'border-[#C49238] bg-[#F8F0DF] text-[#8A611B]'
                    : 'border-[#D8CBB8] bg-[#FFFDF9] text-[#524940] hover:border-[#C49238]'
                }`}
              >
                <span>{isAr ? 'إيقاع الصف' : 'Row Rhythm'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMacroZoom((z) => !z)}
                aria-label={isAr ? 'تكبير دقيق' : 'Toggle macro zoom'}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  macroZoom
                    ? 'border-[#1B1815] bg-[#1B1815] text-[#FFFDF9]'
                    : 'border-[#D8CBB8] bg-[#FFFDF9] text-[#524940] hover:border-[#C49238]'
                }`}
              >
                {macroZoom ? <ZoomOut className="h-3 w-3" /> : <ZoomIn className="h-3 w-3" />}
                <span>{macroZoom ? '1.35×' : '1×'}</span>
              </button>
            </div>
          </div>

          {/* Interactive SVG Frame (kept LTR for accurate needle geometry) */}
          <div
            dir="ltr"
            className="tz-stitch-canvas-frame relative overflow-hidden rounded-2xl border shadow-inner"
            style={{
              backgroundColor: cloth.bg,
              borderColor: cloth.isDark ? '#423630' : '#D8CBB8',
            }}
          >
            {/* Practice status pill inside canvas */}
            {mode === 'practice' && (
              <div
                dir={isAr ? 'rtl' : 'ltr'}
                className={`absolute top-3 z-10 flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-sm ${
                  isAr ? 'right-3' : 'left-3'
                } ${
                  practiceComplete
                    ? 'border-[#8FC29B] bg-[#EAF5EC]/95 text-[#22502E]'
                    : wrongHoleId
                      ? 'border-[#E6AE68] bg-[#FDF1E0]/95 text-[#8A4E0B]'
                      : 'border-[#C49238]/60 bg-[#1B1815]/85 text-[#FFFDF9]'
                }`}
              >
                <Hand className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {practiceComplete
                    ? isAr
                      ? 'أحسنتِ! اكتملت الغرزة بنجاح'
                      : 'Beautifully stitched! Complete'
                    : wrongHoleId
                      ? isAr
                        ? `حاولي النقر على الثقب ${targetHoleId}`
                        : `Try clicking hole ${targetHoleId} next`
                      : isAr
                        ? activePracticeHint.ar
                        : activePracticeHint.en}
                </span>
              </div>
            )}

            {/* Back view badge */}
            {viewSide !== 'front' && (
              <div
                dir={isAr ? 'rtl' : 'ltr'}
                className={`absolute top-3 z-10 rounded-full border border-[#C49238]/60 bg-[#1B1815]/80 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#F2CC78] backdrop-blur-sm ${
                  isAr ? 'left-3' : 'right-3'
                }`}
                style={isAr ? undefined : { letterSpacing: '0.08em' }}
              >
                {viewSide === 'back'
                  ? isAr
                    ? 'ظهر القماش (معكوس)'
                    : 'Wrong Side · Mirrored'
                  : isAr
                    ? 'الأشعة السينية للنسيج'
                    : 'X-Ray · Both Sides'}
              </div>
            )}

            <svg
              viewBox={viewBoxStr}
              className="block h-auto w-full select-none transition-all duration-500 ease-out"
              role="img"
              aria-label={
                isAr
                  ? `استوديو غرزة ${activeStitch.nameAr} — خطوة ${currentStepIdx + 1}`
                  : `${activeStitch.nameEn} stitch studio diagram — step ${currentStepIdx + 1}`
              }
            >
              <defs>
                {/* Realistic woven linen warp & weft */}
                <pattern
                  id={`tzWeave-${cloth.id}`}
                  width="16"
                  height="16"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="16" height="16" fill={cloth.bg} />
                  <path
                    d="M0 4 H16 M0 12 H16"
                    stroke={cloth.weave}
                    strokeWidth="1.2"
                  />
                  <path
                    d="M4 0 V16 M12 0 V16"
                    stroke={cloth.weaveStrong}
                    strokeWidth="1.1"
                  />
                  <circle cx="4" cy="4" r="0.8" fill={cloth.hole} opacity="0.28" />
                  <circle cx="12" cy="12" r="0.8" fill={cloth.hole} opacity="0.28" />
                </pattern>

                <linearGradient id="tzNeedleSteel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F5F3EF" />
                  <stop offset="45%" stopColor="#9D968E" />
                  <stop offset="100%" stopColor="#4B4641" />
                </linearGradient>

                <radialGradient id="tzCanvasVignette" cx="50%" cy="50%" r="72%">
                  <stop offset="65%" stopColor="rgba(0,0,0,0)" />
                  <stop offset="100%" stopColor={cloth.isDark ? 'rgba(0,0,0,0.42)' : 'rgba(92,70,42,0.16)'} />
                </radialGradient>
              </defs>

              {/* Cloth background */}
              <rect
                x="0"
                y="0"
                width={SVG_W}
                height={SVG_H}
                fill={`url(#tzWeave-${cloth.id})`}
                opacity={viewSide === 'xray' ? 0.62 : 1}
              />
              {viewSide === 'xray' && (
                <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={cloth.bg} opacity="0.22" />
              )}

              {/* Subtle architectural center crosshair guides */}
              <line
                x1="0"
                y1={SVG_H / 2}
                x2={SVG_W}
                y2={SVG_H / 2}
                stroke={cloth.weaveStrong}
                strokeWidth="0.8"
                strokeDasharray="3 6"
                opacity="0.5"
              />
              <line
                x1={SVG_W / 2}
                y1="0"
                x2={SVG_W / 2}
                y2={SVG_H}
                stroke={cloth.weaveStrong}
                strokeWidth="0.8"
                strokeDasharray="3 6"
                opacity="0.5"
              />

              {/* Mirrored stitch geometry group for Back view */}
              <g transform={mirrorTransform}>
                {/* ─── FALLAHI CROSS-STITCH ─────────────────────────────────── */}
                {activeStitch.id === 'fallahi' && (
                  <g>
                    {/* Counting grid frame */}
                    <rect
                      x="158"
                      y="72"
                      width="124"
                      height="124"
                      fill="none"
                      stroke={cloth.hole}
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                      opacity="0.65"
                    />

                    {/* Row Rhythm neighbor stitches */}
                    {showRowRhythm && (
                      <g opacity={viewSide === 'back' ? 0.8 : 0.45}>
                        {viewSide !== 'front' && (
                          <>
                            <UndersideStroke d="M34 72 L34 196" color={effectiveThreadHex} viewSide={viewSide} t={1} cloth={cloth} />
                            <UndersideStroke d="M158 72 L158 196" color={effectiveThreadHex} viewSide={viewSide} t={1} cloth={cloth} />
                          </>
                        )}
                        <g opacity={frontThreadOpacity}>
                          <SilkStroke d="M34 196 L158 72" color={effectiveThreadHex} width={8.5} t={1} />
                          <SilkStroke d="M158 196 L34 72" color={effectiveThreadHex} width={8.5} t={1} />
                        </g>
                        {/* Ghost upcoming repeat */}
                        <path
                          d="M282 196 L406 72 M406 196 L282 72"
                          fill="none"
                          stroke={cloth.hole}
                          strokeWidth="2.4"
                          strokeDasharray="5 6"
                          opacity={viewSide === 'back' ? 0.2 : 0.42}
                        />
                      </g>
                    )}

                    {/* Underside vertical bar 2 -> 3 */}
                    <UndersideStroke
                      d="M282 72 L282 196"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={s3}
                      cloth={cloth}
                    />

                    {/* Front diagonals */}
                    <g opacity={frontThreadOpacity}>
                      <SilkStroke d="M158 196 L282 72" color={effectiveThreadHex} width={10.5} t={s2} />
                      <SilkStroke d="M282 196 L158 72" color={effectiveThreadHex} width={10.5} t={s4} />
                    </g>
                  </g>
                )}

                {/* ─── BETHLEHEM GOLD COUCHING (TAHRIRI) ───────────────────── */}
                {activeStitch.id === 'tahriri' && (
                  <g>
                    {/* Faint traced scroll guide */}
                    <path
                      d="M56 186 C145 58, 295 58, 384 186"
                      fill="none"
                      stroke={cloth.hole}
                      strokeWidth="1.6"
                      strokeDasharray="4 6"
                      opacity="0.55"
                    />

                    {/* Neighbor subtle scroll echo when Row Rhythm is active */}
                    {showRowRhythm && (
                      <g opacity={viewSide === 'back' ? 0.35 : 0.26}>
                        <path
                          d="M56 218 C145 96, 295 96, 384 218"
                          fill="none"
                          stroke={goldCordColor}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Underside tiny tack travel */}
                    <UndersideStroke
                      d="M152 80 L276 132"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={segmentT(progress, 2.9, 3.55)}
                      width={3}
                      cloth={cloth}
                    />
                    {viewSide === 'back' && (
                      <g>
                        <UndersideStroke
                          d="M164 132 L152 80"
                          color={effectiveThreadHex}
                          viewSide="back"
                          t={s3}
                          width={3.8}
                          cloth={cloth}
                        />
                        <UndersideStroke
                          d="M276 132 L288 80"
                          color={effectiveThreadHex}
                          viewSide="back"
                          t={segmentT(progress, 3.45, 4)}
                          width={3.8}
                          cloth={cloth}
                        />
                        {showRowRhythm && (
                          <g opacity="0.65">
                            <line x1="106" y1="126" x2="116" y2="112" stroke={effectiveThreadHex} strokeWidth="5" strokeLinecap="round" />
                            <line x1="220" y1="74" x2="220" y2="96" stroke={effectiveThreadHex} strokeWidth="5" strokeLinecap="round" />
                            <line x1="334" y1="126" x2="324" y2="112" stroke={effectiveThreadHex} strokeWidth="5" strokeLinecap="round" />
                          </g>
                        )}
                      </g>
                    )}

                    {/* Laid gold qasab metallic cord stays strictly on the front */}
                    <g opacity={viewSide === 'back' ? 0.14 : viewSide === 'xray' ? 0.85 : 1}>
                      <SilkStroke
                        d="M56 186 C145 58, 295 58, 384 186"
                        color={goldCordColor}
                        width={11.5}
                        t={s1}
                        isMetallic
                      />
                    </g>

                    {/* Fine perpendicular couching tack stitches */}
                    <g opacity={frontThreadOpacity}>
                      {showRowRhythm && s1 > 0.7 && (
                        <line
                          x1="106"
                          y1="142"
                          x2="96"
                          y2="122"
                          stroke={effectiveThreadHex}
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          opacity="0.45"
                        />
                      )}
                      <SilkStroke d="M164 132 L152 80" color={effectiveThreadHex} width={4.2} t={s3} />
                      <SilkStroke d="M276 132 L288 80" color={effectiveThreadHex} width={4.2} t={segmentT(progress, 3.45, 4)} />
                    </g>
                  </g>
                )}

                {/* ─── MANAJEL JOINING STITCH ──────────────────────────────── */}
                {activeStitch.id === 'manajel' && (
                  <g>
                    {/* Central seam gap separating two woven linen panels */}
                    <rect x="194" y="0" width="52" height={SVG_H} fill={cloth.seamBg} opacity={viewSide === 'xray' ? 0.55 : 0.95} />
                    <line x1="194" y1="0" x2="194" y2={SVG_H} stroke={cloth.seamFold} strokeWidth="2.5" />
                    <line x1="246" y1="0" x2="246" y2={SVG_H} stroke={cloth.seamFold} strokeWidth="2.5" />
                    <line x1="220" y1="0" x2="220" y2={SVG_H} stroke={cloth.hole} strokeWidth="1" strokeDasharray="4 5" opacity="0.5" />

                    {/* Row Rhythm neighbor rungs */}
                    {showRowRhythm && (
                      <g opacity={viewSide === 'back' ? 0.75 : 0.45}>
                        {viewSide !== 'front' && (
                          <UndersideStroke d="M268 42 L172 92" color={effectiveThreadHex} viewSide={viewSide} t={1} cloth={cloth} />
                        )}
                        <g opacity={frontThreadOpacity}>
                          <SilkStroke d="M172 42 L268 42" color={effectiveThreadHex} width={7.5} t={1} />
                        </g>
                        <path
                          d="M172 222 L268 222"
                          stroke={cloth.hole}
                          strokeWidth="2.5"
                          strokeDasharray="5 5"
                          opacity={viewSide === 'back' ? 0.2 : 0.48}
                        />
                      </g>
                    )}

                    {/* Underside diagonal seam bar 2 -> 3 */}
                    <UndersideStroke
                      d="M268 92 L172 162"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={s3}
                      cloth={cloth}
                    />

                    {/* Top joining rungs */}
                    <g opacity={frontThreadOpacity}>
                      <SilkStroke d="M172 92 L268 92" color={effectiveThreadHex} width={8.8} t={s2} />
                      <SilkStroke d="M172 162 L268 162" color={effectiveThreadHex} width={8.8} t={s4} />
                    </g>
                  </g>
                )}

                {/* ─── SILSILA CHAIN STITCH (SINSAL) ───────────────────────── */}
                {activeStitch.id === 'sinsal' && (
                  <g>
                    <line
                      x1="34"
                      y1="138"
                      x2="406"
                      y2="138"
                      stroke={cloth.hole}
                      strokeWidth="1.2"
                      strokeDasharray="4 6"
                      opacity="0.55"
                    />

                    {/* Row Rhythm neighbor preview */}
                    {showRowRhythm && (
                      <g opacity={viewSide === 'back' ? 0.72 : 0.42}>
                        {viewSide !== 'front' && (
                          <UndersideStroke d="M36 138 L88 138" color={effectiveThreadHex} viewSide={viewSide} t={1} cloth={cloth} />
                        )}
                        <g opacity={frontThreadOpacity}>
                          <SilkStroke
                            d="M36 138 C48 106, 74 106, 88 138 C74 170, 48 170, 36 138 Z"
                            color={effectiveThreadHex}
                            width={6.5}
                            t={1}
                          />
                        </g>
                        <path
                          d="M352 138 C366 106, 394 106, 408 138 C394 170, 366 170, 352 138 Z"
                          fill="none"
                          stroke={cloth.hole}
                          strokeWidth="2"
                          strokeDasharray="4 5"
                          opacity={viewSide === 'back' ? 0.2 : 0.45}
                        />
                      </g>
                    )}

                    {/* Underside straight chain spine */}
                    <UndersideStroke
                      d="M88 138 L176 138"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={s3}
                      cloth={cloth}
                    />
                    <UndersideStroke
                      d="M176 138 L264 138"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={segmentT(progress, 3.2, 4)}
                      cloth={cloth}
                    />

                    {/* Chain loops on surface */}
                    <g opacity={frontThreadOpacity}>
                      <SilkStroke
                        d="M88 138 C108 92, 156 92, 176 138 C156 184, 108 184, 88 138 Z"
                        color={effectiveThreadHex}
                        width={7.4}
                        t={s2}
                      />
                      <SilkStroke
                        d="M176 138 C196 92, 244 92, 264 138 C244 184, 196 184, 176 138 Z"
                        color={effectiveThreadHex}
                        width={7.4}
                        t={s4}
                      />
                      <SilkStroke
                        d="M264 138 C284 92, 332 92, 352 138 C332 184, 284 184, 264 138 Z"
                        color={effectiveThreadHex}
                        width={7.4}
                        t={segmentT(progress, 3.55, 4)}
                        opacity={0.92}
                      />
                    </g>
                  </g>
                )}

                {/* ─── HASHWA / SATIN SILK FILL (GHAZLEH) ──────────────────── */}
                {activeStitch.id === 'ghazleh' && (
                  <g>
                    {/* Petal / band traced outline */}
                    <path
                      d="M96 194 L130 78 L314 78 L280 194 Z"
                      fill="none"
                      stroke={cloth.hole}
                      strokeWidth="1.5"
                      strokeDasharray="5 5"
                      opacity="0.6"
                    />

                    {/* Row Rhythm flanking lustrous satin strands */}
                    {showRowRhythm && (
                      <g opacity={viewSide === 'back' ? 0.8 : 0.48}>
                        {[0, 1].map((idx) => {
                          const xBot = 104 + idx * 24;
                          const xTop = 138 + idx * 24;
                          return (
                            <g key={idx}>
                              {viewSide !== 'front' && (
                                <UndersideStroke
                                  d={`M${xBot} 194 L${xTop} 78`}
                                  color={effectiveThreadHex}
                                  viewSide={viewSide}
                                  t={1}
                                  width={6.8}
                                  cloth={cloth}
                                />
                              )}
                              <g opacity={frontThreadOpacity}>
                                <SilkStroke
                                  d={`M${xBot} 194 L${xTop} 78`}
                                  color={effectiveThreadHex}
                                  width={9}
                                  t={1}
                                />
                              </g>
                            </g>
                          );
                        })}
                        {/* Ghost upcoming rows */}
                        {[0, 1, 2].map((idx) => (
                          <line
                            key={idx}
                            x1={200 + idx * 24}
                            y1="194"
                            x2={234 + idx * 24}
                            y2="78"
                            stroke={cloth.hole}
                            strokeWidth="2"
                            strokeDasharray="4 6"
                            opacity={viewSide === 'back' ? 0.2 : 0.45}
                          />
                        ))}
                      </g>
                    )}

                    {/* Underside parallel return 2 -> 3 */}
                    <UndersideStroke
                      d="M186 78 L176 194"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={s3}
                      width={6.5}
                      cloth={cloth}
                    />
                    {viewSide === 'back' && (
                      <>
                        <UndersideStroke d="M152 194 L186 78" color={effectiveThreadHex} viewSide="back" t={s2} width={6.8} cloth={cloth} />
                        <UndersideStroke d="M176 194 L210 78" color={effectiveThreadHex} viewSide="back" t={s4} width={6.8} cloth={cloth} />
                      </>
                    )}

                    {/* Active satin rows */}
                    <g opacity={frontThreadOpacity}>
                      <SilkStroke d="M152 194 L186 78" color={effectiveThreadHex} width={10.2} t={s2} />
                      <SilkStroke d="M176 194 L210 78" color={effectiveThreadHex} width={10.2} t={s4} />
                    </g>
                  </g>
                )}

                {/* ─── RIJL AL-GHURAB HERRINGBONE (TASHBIK) ───────────────── */}
                {activeStitch.id === 'tashbik' && (
                  <g>
                    {/* Folded hem band preview */}
                    <rect
                      x="0"
                      y="156"
                      width={SVG_W}
                      height="64"
                      fill={cloth.seamBg}
                      opacity={viewSide === 'xray' ? 0.4 : 0.65}
                    />
                    <line x1="0" y1="92" x2={SVG_W} y2="92" stroke={cloth.hole} strokeWidth="1.2" strokeDasharray="4 6" opacity="0.5" />
                    <line x1="0" y1="180" x2={SVG_W} y2="180" stroke={cloth.hole} strokeWidth="1.2" strokeDasharray="4 6" opacity="0.5" />

                    {/* Row Rhythm neighbor lattice */}
                    {showRowRhythm && (
                      <g opacity={viewSide === 'back' ? 0.78 : 0.42}>
                        {viewSide !== 'front' && (
                          <>
                            <UndersideStroke d="M44 92 L84 92" color={effectiveThreadHex} viewSide={viewSide} t={1} width={4.2} cloth={cloth} />
                            <UndersideStroke d="M108 180 L148 180" color={effectiveThreadHex} viewSide={viewSide} t={1} width={4.2} cloth={cloth} />
                          </>
                        )}
                        <g opacity={frontThreadOpacity}>
                          <SilkStroke d="M44 92 L148 180" color={effectiveThreadHex} width={7.2} t={1} />
                        </g>
                        <path
                          d="M236 180 L340 92 M300 92 L404 180"
                          fill="none"
                          stroke={cloth.hole}
                          strokeWidth="2.2"
                          strokeDasharray="5 5"
                          opacity={viewSide === 'back' ? 0.2 : 0.44}
                        />
                      </g>
                    )}

                    {/* Underside back-bites on upper and lower rails */}
                    <UndersideStroke
                      d="M212 92 L172 92"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={segmentT(progress, 1.72, 2)}
                      width={4.6}
                      cloth={cloth}
                    />
                    <UndersideStroke
                      d="M276 180 L236 180"
                      color={effectiveThreadHex}
                      viewSide={viewSide}
                      t={segmentT(progress, 3, 3.38)}
                      width={4.6}
                      cloth={cloth}
                    />

                    {/* Diagonal crossing lattice bars */}
                    <g opacity={frontThreadOpacity}>
                      <SilkStroke d="M108 180 L212 92" color={effectiveThreadHex} width={8.6} t={segmentT(progress, 1, 1.72)} />
                      <SilkStroke d="M172 92 L276 180" color={effectiveThreadHex} width={8.6} t={s3} />
                      <SilkStroke
                        d="M236 180 L332 92"
                        color={effectiveThreadHex}
                        width={8.6}
                        t={segmentT(progress, 3.38, 4)}
                      />
                    </g>
                  </g>
                )}

                {/* Expanding fabric pierce ripple */}
                {ripplePt && (
                  <circle
                    key={rippleKey}
                    cx={ripplePt.x}
                    cy={ripplePt.y}
                    r="6"
                    fill="none"
                    stroke={effectiveThreadHex}
                    strokeWidth="2.5"
                    className="tz-pierce-ripple"
                  />
                )}

                {/* Interactive needle hole rings (inside mirror group) */}
                {holes.map((h) => {
                  const isPracticeTarget =
                    mode === 'practice' && !practiceComplete && h.id === targetHoleId;
                  const isWrong = wrongHoleId === h.id;
                  const reached =
                    mode === 'practice'
                      ? PRACTICE_TARGETS[activeStitch.id].slice(0, practiceStep).includes(h.id) ||
                        practiceComplete
                      : currentStepIdx >= Number(h.id) - 1;

                  return (
                    <g key={h.id}>
                      {isPracticeTarget && (
                        <circle
                          cx={h.x}
                          cy={h.y}
                          r="16"
                          fill={effectiveThreadHex}
                          opacity="0.24"
                          className="animate-pin-pulse"
                        />
                      )}
                      {isWrong && (
                        <circle
                          key={`wrong-${wrongShakeTick}`}
                          cx={h.x}
                          cy={h.y}
                          r="14"
                          fill="none"
                          stroke="#D97719"
                          strokeWidth="3"
                          className="tz-pierce-ripple"
                        />
                      )}
                      <circle
                        cx={h.x}
                        cy={h.y}
                        r={isPracticeTarget ? 8 : reached ? 6.2 : 5}
                        fill={
                          isWrong
                            ? '#D97719'
                            : isPracticeTarget
                              ? effectiveThreadHex
                              : reached
                                ? cloth.bg
                                : cloth.isDark
                                  ? '#2C2522'
                                  : '#EFE7D8'
                        }
                        stroke={
                          isWrong
                            ? '#FFFDF9'
                            : isPracticeTarget || reached
                              ? effectiveThreadHex
                              : cloth.hole
                        }
                        strokeWidth={isPracticeTarget ? 2.4 : 1.7}
                      />
                    </g>
                  );
                })}

                {/* Animated Needle Pin */}
                <RealisticNeedle
                  pose={pose}
                  threadColor={effectiveThreadHex}
                  viewSide={viewSide}
                />
              </g>

              {/* Un-mirrored hole labels & accessible click hit-targets */}
              {holes.map((h) => {
                const screenX = viewSide === 'back' ? SVG_W - h.x : h.x;
                const dx = (viewSide === 'back' ? -1 : 1) * (h.labelDx ?? 0);
                const dy = h.labelDy ?? -16;
                const isPracticeTarget =
                  mode === 'practice' && !practiceComplete && h.id === targetHoleId;
                const interactive = mode === 'practice' && !practiceComplete;

                return (
                  <g
                    key={`label-${h.id}`}
                    role={interactive ? 'button' : undefined}
                    tabIndex={interactive ? 0 : undefined}
                    aria-label={
                      interactive
                        ? isAr
                          ? `ثقب رقم ${h.num}`
                          : `Hole ${h.num}`
                        : undefined
                    }
                    onClick={interactive ? () => handlePracticeHoleClick(h) : undefined}
                    onKeyDown={
                      interactive
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handlePracticeHoleClick(h);
                            }
                          }
                        : undefined
                    }
                    style={{ cursor: interactive ? 'pointer' : 'default' }}
                  >
                    <text
                      x={screenX + dx}
                      y={h.y + dy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="select-none font-mono text-[12px] font-bold"
                      fill={isPracticeTarget ? effectiveThreadHex : cloth.labelInk}
                    >
                      {h.num}
                    </text>
                    {interactive && (
                      <circle cx={screenX} cy={h.y} r="20" fill="transparent" />
                    )}
                  </g>
                );
              })}

              {/* Soft vignette overlay */}
              <rect
                x="0"
                y="0"
                width={SVG_W}
                height={SVG_H}
                fill="url(#tzCanvasVignette)"
                pointerEvents="none"
              />
            </svg>

            {/* Bottom Canvas Legend & Progress Scrubber */}
            <div
              dir={isAr ? 'rtl' : 'ltr'}
              className="border-t px-4 py-2.5 text-[11px]"
              style={{
                borderColor: cloth.isDark ? '#3A2F2A' : '#DFD2BE',
                backgroundColor: cloth.isDark ? 'rgba(20, 15, 13, 0.88)' : 'rgba(250, 244, 232, 0.92)',
                color: cloth.labelInk,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3.5 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-5 rounded-full"
                      style={{ backgroundColor: activeStitch.id === 'tahriri' ? goldCordColor : effectiveThreadHex }}
                    />
                    <span>
                      {activeStitch.id === 'tahriri'
                        ? isAr
                          ? 'خيط القصب الذهبي'
                          : 'Qasab Gold Cord'
                        : isAr
                          ? 'خيط الوجه الأمامي'
                          : 'Top Thread'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-0 w-5 border-t-2 border-dashed"
                      style={{ borderColor: cloth.undersideInk }}
                    />
                    <span>{isAr ? 'مسار ظهر القماش' : 'Underside Path'}</span>
                  </span>
                </div>
                <span className="font-mono text-[10px] font-bold uppercase text-[#C49238]">
                  {isAr
                    ? `خطوة ${currentStepIdx + 1} / 4 · ${Math.round((progress / 4) * 100)}%`
                    : `Step ${currentStepIdx + 1} / 4 · ${Math.round((progress / 4) * 100)}%`}
                </span>
              </div>
            </div>
          </div>

          {/* Playback Controls + Continuous Scrubber */}
          <div className="space-y-3 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-3.5 sm:p-4">
            {mode === 'practice' && practiceComplete ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2F6B48]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isAr
                      ? 'أتقنتِ الغرزة! جرّبيها مرة أخرى أو انتقلي للغرزة التالية.'
                      : 'Stitch mastered! Practice again or advance to the next stitch.'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePracticeAgain}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CBB8] bg-[#FAF6F0] px-3.5 py-1.5 text-xs font-semibold text-[#4A423A] transition hover:border-[#C49238]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تطريز مجدداً' : 'Stitch Again'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStitch}
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-[#FFFDF9] transition hover:opacity-90"
                    style={{ backgroundColor: effectiveThreadHex }}
                  >
                    <span>{isAr ? 'الغرزة التالية' : 'Next Stitch'}</span>
                    <ArrowRight className={`h-3.5 w-3.5 ${arrowFlip}`} />
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Scrubbing slider with 4 step tick marks */}
                <div className="space-y-1.5" dir="ltr">
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={0.01}
                    value={progress}
                    aria-label={isAr ? 'شريط التمرير الزمني للغرزة' : 'Stitch animation timeline scrubber'}
                    onChange={(e) => {
                      window.cancelAnimationFrame(rafRef.current);
                      tweenRef.current.active = false;
                      setIsPlaying(false);
                      if (mode === 'practice') setMode('watch');
                      const val = parseFloat(e.target.value);
                      progressRef.current = val;
                      setProgress(val);
                    }}
                    className="tz-stitch-scrubber w-full cursor-pointer"
                    style={{ ['--tz-scrubber-accent' as string]: effectiveThreadHex }}
                  />
                  <div className="flex justify-between px-0.5">
                    {[1, 2, 3, 4].map((stepNum, idx) => (
                      <button
                        key={stepNum}
                        type="button"
                        onClick={() => handleStepTo(idx)}
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                          currentStepIdx === idx
                            ? 'text-[#C49238]'
                            : 'text-[#8C8275] hover:text-[#1B1815]'
                        }`}
                      >
                        0{stepNum}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Transport buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStepDelta(-1)}
                      aria-label={isAr ? 'الخطوة السابقة' : 'Previous step'}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D8CBB8] bg-[#FAF6F0] px-2.5 py-1.5 text-xs font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
                    >
                      <ChevronLeft className={`h-3.5 w-3.5 ${arrowFlip}`} />
                      <span className="hidden sm:inline">{isAr ? 'السابق' : 'Prev'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-[#FFFDF9] shadow-xs transition hover:opacity-90"
                      style={{ backgroundColor: effectiveThreadHex }}
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>{isAr ? 'إيقاف' : 'Pause'}</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>{isAr ? 'تشغيل' : 'Play'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStepDelta(1)}
                      aria-label={isAr ? 'الخطوة التالية' : 'Next step'}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D8CBB8] bg-[#FAF6F0] px-2.5 py-1.5 text-xs font-semibold text-[#4A423A] transition hover:border-[#A8202A] hover:text-[#A8202A]"
                    >
                      <span className="hidden sm:inline">{isAr ? 'التالي' : 'Next'}</span>
                      <ChevronRight className={`h-3.5 w-3.5 ${arrowFlip}`} />
                    </button>
                  </div>

                  {/* Speed + Loop controls */}
                  <div className="flex items-center gap-1.5">
                    {([0.5, 1, 1.5] as PlaybackSpeed[]).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setSpeed(spd)}
                        className={`rounded-full px-2 py-1 font-mono text-[10px] font-bold transition ${
                          speed === spd
                            ? 'bg-[#1B1815] text-[#FFFDF9]'
                            : 'border border-[#D8CBB8] bg-[#FAF6F0] text-[#5B5147] hover:border-[#C49238]'
                        }`}
                      >
                        {spd}×
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setLoop((l) => !l)}
                      aria-label={isAr ? 'تكرار التشغيل' : 'Toggle loop playback'}
                      title={isAr ? 'تكرار تلقائي' : 'Loop playback'}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition ${
                        loop
                          ? 'border-[#C49238] bg-[#F8F0DF] text-[#8A611B]'
                          : 'border-[#D8CBB8] bg-[#FAF6F0] text-[#6C6257]'
                      }`}
                    >
                      <Repeat className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Fabric & DMC Thread Customizer Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-3.5 sm:flex-row sm:items-center sm:justify-between">
            {/* 4 Cloth swatches */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {isAr ? 'القماش' : 'Cloth'}
              </span>
              {STUDIO_CLOTHS.map((c) => {
                const active = c.id === cloth.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setUserClothId(c.id)}
                    title={isAr ? c.nameAr : c.nameEn}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-semibold transition ${
                      active
                        ? 'border-[#C49238] bg-[#F8F0DF] text-[#1B1815] shadow-xs'
                        : 'border-[#D8CBB8] text-[#5B5147] hover:border-[#C49238]'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-black/20"
                      style={{ backgroundColor: c.swatchHex }}
                    />
                    <span className="hidden sm:inline">{isAr ? c.nameAr : c.nameEn}</span>
                  </button>
                );
              })}
            </div>

            {/* 6 DMC thread swatches */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="me-1 text-[10px] font-bold uppercase tracking-wider text-[#6C6257]">
                {activeStitch.id === 'tahriri'
                  ? isAr
                    ? 'خيط التثبيت'
                    : 'Tack'
                  : isAr
                    ? 'الخيط'
                    : 'Thread'}
              </span>
              {THREAD_SWATCHES.map((sw) => {
                const active = effectiveThreadHex.toLowerCase() === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => setUserThreadHex(sw.hex)}
                    title={`${isAr ? sw.nameAr : sw.nameEn} (DMC ${sw.dmc})`}
                    aria-label={`${isAr ? sw.nameAr : sw.nameEn} DMC ${sw.dmc}`}
                    className={`relative h-6 w-6 rounded-full border transition ${
                      active
                        ? 'scale-110 border-[#1B1815] ring-2 ring-[#C49238]'
                        : 'border-white/70 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  >
                    {active && <Check className="mx-auto h-3 w-3 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wrong-side / X-Ray Craft Callout */}
          {viewSide !== 'front' && (
            <div className="rounded-2xl border border-[#C49238]/40 bg-[#FCF8EE] px-4 py-3 text-xs leading-relaxed text-[#4A423A]">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8A611B]">
                {viewSide === 'back'
                  ? isAr
                    ? 'علامة الإتقان على ظهر القماش'
                    : 'Reading the Wrong Side'
                  : isAr
                    ? 'رؤية مزدوجة لمسار الخيط'
                    : 'X-Ray Structure Insight'}
              </p>
              <p>{isAr ? activeStitch.backTipAr : activeStitch.backTipEn}</p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Pedagogical Guide, Craft Strip & Archive Links */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Active Step Card */}
          <div
            key={`${activeStitch.id}-${currentStepIdx}`}
            className="animate-fade-up rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#FFFDF9]"
                  style={{ backgroundColor: effectiveThreadHex }}
                >
                  {isAr ? `الخطوة ${currentStepIdx + 1} من ٤` : `Step ${currentStepIdx + 1} of 4`}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${motionMeta.cls}`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: motionMeta.dot }}
                  />
                  <span>{motionMeta.label}</span>
                </span>
              </div>
              <span className="text-[11px] font-medium text-[#6C6257]">
                {isAr ? activeStitch.nameEn : activeStitch.nameAr}
              </span>
            </div>

            <h3
              className={`text-xl font-bold leading-snug text-[#1B1815] sm:text-[22px] ${
                isAr ? 'font-arabic' : 'font-serif'
              }`}
            >
              {isAr ? activeStepData.titleAr : activeStepData.titleEn}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#433B33]">
              {isAr ? activeStepData.descAr : activeStepData.descEn}
            </p>
          </div>

          {/* 4 Interactive Step Checklist Cards */}
          <div className="grid grid-cols-2 gap-2">
            {activeStitch.steps.map((s, idx) => {
              const active = idx === currentStepIdx;
              const completed =
                mode === 'practice'
                  ? practiceComplete || idx < practiceStep
                  : idx < currentStepIdx || progress >= 3.98;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleStepTo(idx)}
                  className={`rounded-xl border px-3 py-2.5 text-start transition ${
                    active
                      ? 'border-[#C49238] bg-[#FCF8EE] shadow-xs'
                      : 'border-[#E6DDD0] bg-[#FAF6F0]/75 hover:bg-[#FFFDF9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8A611B]">
                      {isAr ? `٠${idx + 1}` : `0${idx + 1}`}
                    </p>
                    {completed && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2F6B48]" />
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-[#1B1815]">
                    {isAr ? s.titleAr : s.titleEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Craft Metadata Strip */}
          <div className="space-y-2.5 rounded-2xl border border-[#E6DDD0] bg-[#F4F7F2] p-4 text-xs">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B5232]" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#3B5232]">
                  {isAr ? 'الأقاليم والمدن' : 'Heartland Regions'}
                </p>
                <p className="text-[#3E4939]">{isAr ? activeStitch.regionAr : activeStitch.regionEn}</p>
              </div>
            </div>
            <div className="flex items-start gap-2 border-t border-[#DDE5D9] pt-2">
              <Feather className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B5232]" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#3B5232]">
                  {isAr ? 'الإبرة والخيوط' : 'Needle & Strands'}
                </p>
                <p className="text-[#3E4939]">{isAr ? activeStitch.needleAr : activeStitch.needleEn}</p>
              </div>
            </div>
            <div className="border-t border-[#DDE5D9] pt-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#3B5232]">
                {isAr ? 'موضع الاستخدام التقليدي' : 'Traditional Garment Use'}
              </p>
              <p className="mt-0.5 leading-relaxed text-[#3E4939]">
                {isAr ? activeStitch.useAr : activeStitch.useEn}
              </p>
            </div>
            <div className="border-t border-[#DDE5D9] pt-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8A611B]">
                {isAr ? 'نصيحة المُطَرِّزة' : 'Artisan Pro Tip'}
              </p>
              <p className="mt-0.5 leading-relaxed text-[#3E4939]">
                {isAr ? activeStitch.proTipAr : activeStitch.proTipEn}
              </p>
            </div>
          </div>

          {/* Related Archive Motif Cards */}
          {relatedMotifs.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#6C6257]">
                {isAr ? 'نقوش أرشيفية تستخدم هذه الغرزة' : 'Archive Motifs Using This Stitch'}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {relatedMotifs.map((motif) => {
                  const matrix = getDecodedMatrix(motif.id);
                  return (
                    <button
                      key={motif.id}
                      type="button"
                      onClick={() => onOpenMotif(motif, undefined, cloth.clothPresetId)}
                      className="group overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] text-start transition hover:border-[#C49238] hover:shadow-sm"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#EFE8DC]">
                        <MotifCanvas
                          matrix={matrix}
                          cloth={motifClothPreset}
                          style="cross"
                          padding={6}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="line-clamp-1 text-xs font-semibold text-[#1B1815] group-hover:text-[#A8202A]">
                          {isAr ? motif.titleAr : motif.titleEn}
                        </p>
                        <p className="font-mono text-[10px] text-[#8A611B]">
                          {motif.cols}×{motif.rows} · {motif.colorCount}{' '}
                          {isAr ? 'ألوان' : 'colors'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Jump to Motif Studio */}
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#1B1815] bg-[#1B1815] px-4 py-2.5 text-xs font-bold text-[#FFFDF9] transition hover:border-[#A8202A] hover:bg-[#A8202A]"
          >
            <span>{isAr ? 'جرّبي في استوديو النقوش' : 'Practice in Motif Studio'}</span>
            <ArrowRight className={`h-3.5 w-3.5 ${arrowFlip}`} />
          </button>
        </div>
      </div>
    </section>
  );
};
