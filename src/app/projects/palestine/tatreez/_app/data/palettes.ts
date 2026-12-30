import type { ClothPreset, RegionalPalette } from '../types/tatreez';

export const REGIONAL_PALETTES: RegionalPalette[] = [
  {
    id: 'original',
    nameEn: 'Original Archive',
    nameAr: 'ألوان الأرشيف الأصلية',
    shortEn: 'Original',
    shortAr: 'الأصلية',
    descEn: 'Authentic documented colors extracted directly from each Tirazain chart.',
    descAr: 'الألوان الموثّقة الأصلية المستخرجة مباشرة من كل لوحة في طرازين.',
    colors: [],
  },
  {
    id: 'ramallah',
    nameEn: 'Ramallah Silk Crimson',
    nameAr: 'قرمزي رام الله الحريري',
    shortEn: 'Ramallah',
    shortAr: 'رام الله',
    descEn: 'Classic wine-crimson silk balanced with ink black, warm gold, and deep olive.',
    descAr: 'حرير قرمزي كلاسيكي متوازن مع الأسود والذهبي الدافئ والزيتوني العميق.',
    colors: ['#A81D24', '#1C1917', '#C98A2C', '#2D4C3E', '#6B1D2F', '#D8C7A6', '#7A3E1D', '#3D5A80'],
  },
  {
    id: 'hebron',
    nameEn: 'Hebron Earth & Rust',
    nameAr: 'ترابي وصدئ الخليل',
    shortEn: 'Hebron',
    shortAr: 'الخليل',
    descEn: 'Deep brick reds, burnt sienna, and olive greens inspired by southern highlands.',
    descAr: 'أحمر آجري عميق ونحاسي محروق وأخضر زيتوني مستلهم من جبال الخليل.',
    colors: ['#7A1B1E', '#231A16', '#C96A24', '#4D5E32', '#1F3654', '#D9A738', '#9E3D22', '#C8B094'],
  },
  {
    id: 'bethlehem',
    nameEn: 'Bethlehem Royal Gold',
    nameAr: 'ذهبي بيت لحم الملكي',
    shortEn: 'Bethlehem',
    shortAr: 'بيت لحم',
    descEn: 'Regal couched-gold tones paired with burgundy silk, deep indigo, and plum.',
    descAr: 'درجات القصب الذهبي الملكي ممزوجة بالعنابي والنيلي العميق والبرقوقي.',
    colors: ['#B5892E', '#8E1C28', '#213354', '#5E2352', '#2D5944', '#D4682A', '#E6D5B8', '#191716'],
  },
  {
    id: 'gaza',
    nameEn: 'Gaza Magenta & Emerald',
    nameAr: 'فوشيا وزمرد غزة',
    shortEn: 'Gaza',
    shortAr: 'غزة',
    descEn: 'Vibrant coastal contrast of magenta, emerald green, saffron, and cobalt.',
    descAr: 'تباين ساحلي نابض بالفوشيا والأخضر الزمردي والزعفراني والأزرق الكوبالت.',
    colors: ['#B51F5D', '#1D6B4A', '#D97719', '#223A66', '#7D1E2E', '#E0B422', '#191716', '#8E44AD'],
  },
  {
    id: 'beersheba',
    nameEn: 'Beersheba & Negev',
    nameAr: 'بئر السبع والنقب',
    shortEn: 'Beersheba',
    shortAr: 'بئر السبع',
    descEn: 'Bold desert contrast — crimson red for married women, deep indigo-blue for youth.',
    descAr: 'تباين صحراوي جريء بين الأحمر القرمزي والأزرق النيلي والبرتقالي الدافئ.',
    colors: ['#C42126', '#1F4A8A', '#E68A1E', '#1A1A1A', '#336E48', '#992659', '#E8D5B7', '#6E351A'],
  },
  {
    id: 'galilee',
    nameEn: 'Galilee Olive & Indigo',
    nameAr: 'زيتوني ونيلي الجليل',
    shortEn: 'Galilee',
    shortAr: 'الجليل',
    descEn: 'Muted northern palette evoking ancient olive groves, indigo linen, and crimson sumac.',
    descAr: 'لوحة ألوان شمالية هادئة تستحضر بيارات الزيتون والكتان النيلي والسماق.',
    colors: ['#3D5A3E', '#223656', '#9E2A2B', '#C89B3C', '#1E1B18', '#7A4F2B', '#8FA382', '#D8C7A6'],
  },
  {
    id: 'blackwork',
    nameEn: 'Monochrome Blackwork',
    nameAr: 'تطريز أحادي أسود',
    shortEn: 'Mono',
    shortAr: 'أحادي',
    descEn: 'Minimalist architectural charcoal and ink tones for contemporary editorial prints.',
    descAr: 'درجات الفحمي والحبر الأحادية لأعمال فنية معاصرة ومبسطة.',
    colors: ['#1A1816', '#4A453F', '#7D756C', '#A69E94', '#2E2A26', '#635C54', '#C4BCB0', '#0A0908'],
  },
];

export const STAGE_PALETTES: RegionalPalette[] = [
  {
    id: 'beersheba-maiden',
    nameEn: 'Beersheba Maiden Cobalt & Indigo',
    nameAr: 'أزرق عازبات بئر السبع والنيلي',
    shortEn: 'Maiden Blue',
    shortAr: 'أزرق العازبة',
    descEn: 'Deep cobalt and indigo-blue embroidery on obsidian black cotton marking unmarried youth.',
    descAr: 'خيوط كوبالت ونيلي عميقة على قطن أسود ترمز إلى الشباب وعدم الزواج.',
    colors: ['#2359B0', '#4A82D6', '#1B3E78', '#8EB8EE', '#E4D8C0', '#3868A8'],
  },
  {
    id: 'beersheba-widow',
    nameEn: 'Beersheba Mourning Indigo',
    nameAr: 'نيلي الحداد — بئر السبع',
    shortEn: 'Mourning Blue',
    shortAr: 'نيلي الحداد',
    descEn: 'Somber indigo-blue threads returned to replace celebratory crimson during mourning.',
    descAr: 'عودة خيوط الأزرق النيلي الهادئ بديلاً عن القرمزي الاحتفالي في زمن الحداد.',
    colors: ['#3B6AA8', '#628CC4', '#26497A', '#90B0D8', '#C6D4E6', '#4A74AA'],
  },
  {
    id: 'beersheba-remarrying',
    nameEn: 'Beersheba Crimson Over Indigo',
    nameAr: 'القرمزي والوردي فوق النيلي — بئر السبع',
    shortEn: 'Renewed',
    shortAr: 'متجدد',
    descEn: 'Bright crimson and rose silk stitched directly over older mourning indigo lines.',
    descAr: 'حرير قرمزي ووردي زاهٍ مطرّز فوق خطوط النيلي القديمة.',
    colors: ['#C42126', '#2E5FA8', '#E0527C', '#5280C4', '#E68A2E', '#E8D5B7'],
  },
  {
    id: 'ramallah-maiden',
    nameEn: 'Ramallah Maiden Wine Silk',
    nameAr: 'حرير عازبات رام الله القرمزي',
    shortEn: 'Maiden Wine',
    shortAr: 'قرمزي العازبة',
    descEn: 'Delicate wine-red silk worked with disciplined dark accents on unbleached linen.',
    descAr: 'حرير قرمزي دقيق مع لمسات داكنة متزنة على الكتان الطبيعي الفاتح.',
    colors: ['#A81D24', '#7A1620', '#2E2A26', '#C48B32', '#6B1D2F'],
  },
  {
    id: 'ramallah-widow',
    nameEn: 'Ramallah Mourning Indigo & Slate',
    nameAr: 'نيلي وفحمي الحداد — رام الله',
    shortEn: 'Slate Indigo',
    shortAr: 'نيلي فحمي',
    descEn: 'Muted slate, charcoal, and deep indigo cotton threads replacing luminous red.',
    descAr: 'خيوط فحمية ونيلية هادئة تحل محل الأحمر الزاهي في زمن الحداد.',
    colors: ['#687FA6', '#94A6C4', '#44587A', '#C0CBD9', '#354866'],
  },
  {
    id: 'ramallah-remarrying',
    nameEn: 'Ramallah Renewed Burgundy & Indigo',
    nameAr: 'عنابي متجدد مع النيلي — رام الله',
    shortEn: 'Renewed Wine',
    shortAr: 'عنابي متجدد',
    descEn: 'Warm burgundy and wine-red silk reintroduced beside calm indigo grounding.',
    descAr: 'عودة الحرير العنابي الدافئ والقرمزي إلى جانب النيلي الهادئ.',
    colors: ['#8E1C28', '#3B5680', '#B5384B', '#64799B', '#C9963A'],
  },
  {
    id: 'bethlehem-maiden',
    nameEn: 'Bethlehem Maiden Crimson Silk',
    nameAr: 'حرير عازبات بيت لحم القرمزي',
    shortEn: 'Maiden Silk',
    shortAr: 'حرير العازبة',
    descEn: 'Modest crimson and plum silk accents prior to royal bridal gold qasab couching.',
    descAr: 'لمسات حريرية قرمزية وبرقوقية هادئة قبل مرحلة القصب الذهبي الملكي.',
    colors: ['#9B1D2C', '#6B2246', '#2C4268', '#C45A4A', '#3D624C'],
  },
  {
    id: 'bethlehem-widow',
    nameEn: 'Bethlehem Matte Mourning Silk',
    nameAr: 'حرير الحداد المطفأ — بيت لحم',
    shortEn: 'Matte Mourning',
    shortAr: 'حداد مطفأ',
    descEn: 'Legible matte pewter and charcoal silk replacing shimmering gold qasab in mourning.',
    descAr: 'حرير رمادي فحمي مطفأ يطفئ البريق الذهبي إجلالاً للحداد مع بقاء التفاصيل واضحة.',
    colors: ['#7A8599', '#556075', '#A5AEBC', '#3D4759', '#CFD5DE'],
  },
  {
    id: 'hebron-maiden',
    nameEn: 'Hebron Maiden Rust & Olive',
    nameAr: 'صدئ وزيتوني عازبات الخليل',
    shortEn: 'Maiden Earth',
    shortAr: 'ترابي العازبة',
    descEn: 'Warm rust-red and dark olive-green accents stitched across lighter village linen.',
    descAr: 'لمسات الصدئ الدافئ والأخضر الزيتوني فوق كتان قروي فاتح.',
    colors: ['#9E3424', '#4D5E32', '#C96A24', '#3D4D66', '#D9A738'],
  },
  {
    id: 'hebron-widow',
    nameEn: 'Hebron Mourning Indigo & Charcoal',
    nameAr: 'نيلي وفحمي الحداد — الخليل',
    shortEn: 'Mourning Slate',
    shortAr: 'نيلي الخليل',
    descEn: 'Subdued deep indigo and charcoal replacing warm orange and brick crimson.',
    descAr: 'نيلي عميق وفحمي هادئ يحل محل البرتقالي والقرميدي.',
    colors: ['#5E7699', '#8A9EB8', '#3F5473', '#B5C2D4', '#334663'],
  },
  {
    id: 'gaza-widow',
    nameEn: 'Gaza Mourning Indigo & Sage',
    nameAr: 'نيلي وأخضر هادئ للحداد — غزة',
    shortEn: 'Calm Indigo',
    shortAr: 'نيلي هادئ',
    descEn: 'Subdued coastal blue and sage-green threads replacing bright magenta and saffron.',
    descAr: 'خيوط زرقاء وخضراء هادئة تحل محل الفوشيا والزعفراني المتوهج.',
    colors: ['#4879AD', '#578770', '#315A85', '#82B09A', '#A8C2D9'],
  },
];

export function getPaletteById(id: string): RegionalPalette | undefined {
  return (
    REGIONAL_PALETTES.find((p) => p.id === id) ??
    STAGE_PALETTES.find((p) => p.id === id)
  );
}

export const CLOTH_PRESETS: ClothPreset[] = [
  {
    id: 'linen',
    nameEn: 'Natural Linen',
    nameAr: 'كتان طبيعي',
    shortEn: 'Linen',
    shortAr: 'كتان',
    bg: '#F2EAE0',
    weave: '#E6DACB',
    hole: '#C8B9A5',
    grid: 'rgba(110, 90, 68, 0.17)',
    majorGrid: 'rgba(110, 90, 68, 0.36)',
    isDark: false,
  },
  {
    id: 'ivory',
    nameEn: 'Ivory Aida',
    nameAr: 'إيتامين عاجي',
    shortEn: 'Ivory',
    shortAr: 'عاجي',
    bg: '#FCFBF8',
    weave: '#EFECE4',
    hole: '#D6CFC2',
    grid: 'rgba(120, 112, 100, 0.16)',
    majorGrid: 'rgba(90, 82, 70, 0.35)',
    isDark: false,
  },
  {
    id: 'black',
    nameEn: 'Black Thobe',
    nameAr: 'ثوب أسود',
    shortEn: 'Black',
    shortAr: 'أسود',
    bg: '#171615',
    weave: '#22201E',
    hole: '#090808',
    grid: 'rgba(247, 243, 236, 0.12)',
    majorGrid: 'rgba(247, 243, 236, 0.28)',
    isDark: true,
  },
  {
    id: 'indigo',
    nameEn: 'Indigo Cotton',
    nameAr: 'قطن نيلي',
    shortEn: 'Indigo',
    shortAr: 'نيلي',
    bg: '#1B273A',
    weave: '#24344D',
    hole: '#0F1623',
    grid: 'rgba(230, 221, 208, 0.14)',
    majorGrid: 'rgba(230, 221, 208, 0.32)',
    isDark: true,
  },
  {
    id: 'sand',
    nameEn: 'Desert Sand',
    nameAr: 'رمل الصحراء',
    shortEn: 'Sand',
    shortAr: 'رملي',
    bg: '#E6D6BE',
    weave: '#D9C6AA',
    hole: '#BDA88B',
    grid: 'rgba(92, 72, 48, 0.18)',
    majorGrid: 'rgba(92, 72, 48, 0.38)',
    isDark: false,
  },
  {
    id: 'olive',
    nameEn: 'Olive Linen',
    nameAr: 'كتان زيتوني',
    shortEn: 'Olive',
    shortAr: 'زيتوني',
    bg: '#3B4635',
    weave: '#46533F',
    hole: '#262E22',
    grid: 'rgba(247, 243, 236, 0.12)',
    majorGrid: 'rgba(247, 243, 236, 0.28)',
    isDark: true,
  },
];

export function resolvePaletteOverride(
  originalPalette: string[],
  regionalPaletteId: string,
  customMap?: Record<number, string> | null,
): string[] {
  const base = (() => {
    if (!regionalPaletteId || regionalPaletteId === 'original') {
      return [...originalPalette];
    }
    const rp = getPaletteById(regionalPaletteId);
    if (!rp || rp.colors.length === 0) return [...originalPalette];
    return originalPalette.map((_, i) => rp.colors[i % rp.colors.length]);
  })();

  if (customMap) {
    for (const [k, hex] of Object.entries(customMap)) {
      const idx = Number(k);
      if (idx >= 0 && idx < base.length && hex) {
        base[idx] = hex;
      }
    }
  }
  return base;
}

export function getClothById(id: string): ClothPreset {
  return CLOTH_PRESETS.find((c) => c.id === id) ?? CLOTH_PRESETS[0];
}
