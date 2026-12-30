import type { MotifLoreEntry, MotifMeta } from '../types/tatreez';

export const MOTIF_LORE_ENTRIES: MotifLoreEntry[] = [
  {
    id: 'cypress-sarwa',
    nameEn: 'Cypress Tree (Al-Sarwa)',
    nameAr: 'شجرة السرو (السروة)',
    category: 'nature',
    meaningEn:
      'One of Palestine’s oldest and most beloved vertical motifs, lining side panels (banayiq) and coastal wedding dresses. Evergreen cypresses symbolize eternity, steadfast resilience, dignity, and shelter from sorrow.',
    meaningAr:
      'من أقدم وأحبّ الزخارف العمودية الفلسطينية؛ تصطف على البنايق الجانبية وأثواب الزفاف الساحلية. ترمز شجرة السرو الدائمة الخضرة إلى الخلود والصمود والشموخ والحماية من الحزن.',
    regions: ['ramallah', 'jaffa', 'bayt-dajan', 'gaza', 'ashdod'],
    keywords: ['cypress', 'sarwa', 'saru', 'سرو', 'سروة'],
    featuredMotifId: 'heritage-sarwat-al-karmel-cypress',
    citation: 'Skinner & Kawar (2007); Weir (1989)',
  },
  {
    id: 'moon-qamar',
    nameEn: 'Moon & Star Rosette (Al-Qamar)',
    nameAr: 'القمر (قمر بيت لحم ورام الله)',
    category: 'celestial',
    meaningEn:
      'Radiating circular-diamond medallions honoring moonlight guiding travelers across hills and desert sands. Famous variants include Qamar Beit Lahem and Ramallah’s radiant star-moons, embodying beauty, illumination, and calm blessing.',
    meaningAr:
      'ميداليات دائرية معينية مشعّة تحتفي بنور القمر الذي يهدي المسافرين فوق التلال والصحراء. ومن أشهر صيغها قمر بيت لحم وأقمار رام الله المضيئة رمزاً للجمال والنور والبركة الهادئة.',
    regions: ['bethlehem', 'ramallah', 'beersheba', 'negev', 'jerusalem'],
    keywords: ['moon', 'qamar', 'crescent', 'قمر', 'هلال'],
    citation: 'Kawar & Nasir (1992); Skinner & Kawar (2007)',
  },
  {
    id: 'star-of-bethlehem',
    nameEn: 'Star of Bethlehem (Nijmat Beit Lahem)',
    nameAr: 'نجمة بيت لحم الثمانية',
    category: 'christmas',
    meaningEn:
      'A symmetrical eight-pointed star rooted in ancient Levantine geometry and deeply cherished in Bethlehem’s Christian Christmas heritage. It symbolizes guiding light, Nativity hope, balance across the four winds, and festive celebration.',
    meaningAr:
      'نجمة ثمانية متناظرة تضرب بجذورها في الهندسة الشامية القديمة وتحتل مكانة عزيزة في التراث الميلادي التلحمي. ترمز إلى نور الهداية ورجاء الميلاد والتوازن بين الجهات الأربع وبهجة العيد.',
    regions: ['bethlehem', 'jerusalem', 'ramallah', 'safed'],
    keywords: ['star of bethlehem', 'nativity', 'christmas', 'eight-pointed', 'nijmat', 'najma', 'milad', 'نجمة بيت لحم', 'ميلاد', 'المهد', 'نجمة'],
    citation: 'Weir (1989); Palestinian Heritage Center Bethlehem',
  },
  {
    id: 'orange-blossom',
    nameEn: 'Jaffa Orange Blossom (Zahr al-Burtuqal)',
    nameAr: 'زهر البرتقال اليافاوي',
    category: 'nature',
    meaningEn:
      'Celebrates the fragrant coastal citrus groves that made Jaffa famous worldwide. Stitched in joyful coral, emerald, and gold silks, it evokes Mediterranean abundance, spring warmth, and longing for lost orchards.',
    meaningAr:
      'يحتفي ببيارات الحمضيات العطرة التي حملت اسم يافا إلى العالم. يُطرّز بحرير مرجاني وزمردي وذهبي مبهج، ليستحضر وفرة الساحل ودفء الربيع والحنين إلى البساتين.',
    regions: ['jaffa', 'bayt-dajan', 'al-ramla', 'yazoor'],
    keywords: ['orange', 'blossom', 'burtuqal', 'citrus', 'برتقال', 'زهر'],
    citation: 'Kawar (2011); Skinner & Kawar (2007)',
  },
  {
    id: 'olive-tree',
    nameEn: 'Ancient Olive Tree (Al-Zaytoun)',
    nameAr: 'شجرة الزيتون (الصمود)',
    category: 'nature',
    meaningEn:
      'The living heart of Palestinian land and memory, capable of fruiting for millennia. On thobes, olive sprigs signify peace, rooted permanence (sumud), generosity, and family continuity across generations.',
    meaningAr:
      'نبض الأرض والذاكرة الفلسطينية المعمرة لآلاف السنين. ترمز أغصان الزيتون في التطريز إلى السلام والتجذر والصمود والكرم واستمرارية العائلة عبر الأجيال.',
    regions: ['galilee', 'ramallah', 'nablus', 'bethlehem', 'hebron'],
    keywords: ['olive', 'zaytoun', 'zaytun', 'sumud', 'زيتون', 'صمود'],
    citation: 'UNESCO ICH No. 01722 (2021); Ghnaim (2018)',
  },
  {
    id: 'pomegranate',
    nameEn: 'Pomegranate (Al-Rumman)',
    nameAr: 'شجرة الرمان (الوفرة)',
    category: 'nature',
    meaningEn:
      'Bursting with jewel-red seeds, the pomegranate carries ancient Levantine meanings of fertility, prosperity, healing, and joyful autumn harvests—especially cherished on bridal panels and coastal hems.',
    meaningAr:
      'تحمل ثمرة الرمان المكتنزة بحباتها الياقوتية معاني شامية قديمة للخصوبة والوفرة والشفاء ومواسم الحصاد الخريفية المبهجة، وتُفضّل على لوحات العرائس وحواف الساحل.',
    regions: ['hebron', 'gaza', 'jaffa', 'bayt-dajan'],
    keywords: ['pomegranate', 'rumman', 'رمان'],
    citation: 'Skinner & Kawar (2007); Munayyer (2011)',
  },
  {
    id: 'amulet-hijab',
    nameEn: 'Protective Amulet (Al-Hijab)',
    nameAr: 'الحجاب / التميمة الحافظة',
    category: 'protective',
    meaningEn:
      'Triangular and diamond-nested talismans stitched across necklines, hems, and children’s caps. Inspired by traditional protective folds, Hijabat visually guard the wearer from envy (the evil eye) and misfortune.',
    meaningAr:
      'تمائم مثلثة ومعينية متداخلة تُطرّز عند القبة والذيل وطواقي الأطفال، استلهاماً من الحُجب الشعبية، لدرء الحسد واستجلاب الحماية والسكينة لصاحبة الثوب.',
    regions: ['hebron', 'gaza', 'beersheba', 'negev', 'yibna'],
    keywords: ['amulet', 'hijab', 'talisman', 'triangle', 'حجاب', 'تميمة', 'تمائم', 'حافظة'],
    citation: 'Weir (1989); Munayyer (2011)',
  },
  {
    id: 'keys-miftah',
    nameEn: 'Keys of Home (Al-Miftah)',
    nameAr: 'المفتاح (مفتاح العودة)',
    category: 'heritage',
    meaningEn:
      'Originally depicting household keys of hospitality and trust, the iron key gained profound post-1948 resonance as the enduring emblem of displaced families guarding the right to return home.',
    meaningAr:
      'رمز قديماً لمفاتيح البيوت والكرم والأمانة، ثم اكتسب بعد نكبة ١٩٤٨ دلالة وطنية عميقة بوصفه شعار العائلات المهجّرة التي تحفظ حق العودة إلى ديارها.',
    regions: ['all-areas', 'ramallah', 'gaza', 'hebron', 'bethlehem'],
    keywords: ['key', 'keys', 'miftah', 'return', 'مفتاح', 'عودة'],
    citation: 'Kawar (2011); The Palestinian Museum',
  },
  {
    id: 'dome-of-the-rock',
    nameEn: 'Dome of the Rock (Qubbat al-Sakhra)',
    nameAr: 'قبة الصخرة المشرفة',
    category: 'architecture',
    meaningEn:
      'Jerusalem’s octagonal golden dome enters Tatreez through arched geometric silhouettes—celebrated historically on urban scarves and powerfully revived during the 1987 First Intifada as a unifying national sanctuary.',
    meaningAr:
      'حضرت قبة الصخرة المثمنة الذهبية في التطريز بأقواس هندسية مهيبة، ثم تجلّت بقوة في أثواب الانتفاضة الأولى عام ١٩٨٧ رمزاً مقدساً جامعاً للقدس والوطن.',
    regions: ['jerusalem', 'bethlehem', 'ramallah', 'hebron'],
    keywords: ['dome', 'rock', 'sakhra', 'aqsa', 'jerusalem', 'quds', 'قبة الصخرة', 'الأقصى', 'القدس'],
    citation: 'The Palestinian Museum; Kawar (2011)',
  },
  {
    id: 'peacock',
    nameEn: 'Peacock (Al-Tawous)',
    nameAr: 'الطاووس',
    category: 'birds',
    meaningEn:
      'Splendid fan-tailed bird prized in Bayt Dajan, Jaffa, and southern bridal gowns. Symbolizes grace, immortal paradise gardens, watchful protection, and joyous pride on festive occasions.',
    meaningAr:
      'طائر مهيب بذيله المرصّع، يُحتفى به في أثواب زفاف بيت دجن ويافا والجنوب، ويرمز إلى الرشاقة وبساتين الفردوس واليقظة والبهاء في المناسبات السعيدة.',
    regions: ['bayt-dajan', 'jaffa', 'gaza', 'yazoor'],
    keywords: ['peacock', 'tawous', 'tawus', 'طاووس'],
    citation: 'Skinner & Kawar (2007); Weir (1989)',
  },
  {
    id: 'rooster',
    nameEn: 'Village Rooster (Al-Deek)',
    nameAr: 'الديك القروي',
    category: 'birds',
    meaningEn:
      'A spirited rural motif stitched with bright magenta, crimson, and saffron combs. Greeting the dawn across village courtyards, the rooster stands for vigilance, courage, awakening, and family abundance.',
    meaningAr:
      'زخرفة ريفية حيوية تُطرّز بألوان الفوشيا والقرمزي والزعفراني؛ يحيّي الديك الفجر في ساحات القرى فيرمز إلى اليقظة والشجاعة وبدايات الخير والوفرة.',
    regions: ['gaza', 'bayt-dajan', 'al-ramla', 'majdal'],
    keywords: ['rooster', 'cock', 'deek', 'chicken', 'ديك', 'دجاجة'],
    featuredMotifId: '623360328855877a00defc2c',
    citation: 'Skinner & Kawar (2007)',
  },
  {
    id: 'peace-dove',
    nameEn: 'Peace Dove (Hamamat al-Salam)',
    nameAr: 'حمامة السلام',
    category: 'christmas',
    meaningEn:
      'Gracing both Bethlehem Christmas ornaments and First Intifada thobes, the soaring dove—often carrying an olive twig—unites sacred peace symbolism with an unbroken longing for justice and freedom.',
    meaningAr:
      'تحلّق الحمامة—غالباً وفي منقارها غصن زيتون—في زينة عيد الميلاد التلحمية وأثواب الانتفاضة الأولى معاً، جامعةً بين رمزية السلام المقدس والتوق العميق للحرية والعدل.',
    regions: ['bethlehem', 'jerusalem', 'ramallah', 'gaza'],
    keywords: ['dove', 'pigeon', 'peace', 'hamama', 'salam', 'حمامة', 'حمام', 'سلام'],
    citation: 'The Palestinian Museum; Palestinian Heritage Center',
  },
  {
    id: 'road-to-jerusalem',
    nameEn: 'Road to Egypt / Jerusalem (Tariq)',
    nameAr: 'طريق مصر / طريق القدس',
    category: 'architecture',
    meaningEn:
      'Stepped zigzag paths running vertically along borders and sleeves, tracing ancient pilgrimage and trade roads linking historic Palestine, Jerusalem, and Egypt—evoking safe journeys and steadfast connection.',
    meaningAr:
      'مسارات متعرجة متدرجة تمتد على الحدود والأكمام، تقتفي طرق الحج والتجارة القديمة التي ربطت فلسطين التاريخية والقدس بمصر، رمزاً لسلامة السفر والتواصل العريق.',
    regions: ['gaza', 'majdal', 'beersheba', 'jerusalem', 'rafah'],
    keywords: ['road', 'path', 'egypt', 'tariq', 'zigzag', 'طريق', 'مصر', 'سكة'],
    citation: 'Skinner & Kawar (2007); Weir & Shahid (1988)',
  },
  {
    id: 'foreigners-floor',
    nameEn: 'Foreigner’s Floor (Siniyyet al-Ajaneb)',
    nameAr: 'أرضية الأجانب / صينية الأجانب',
    category: 'heritage',
    meaningEn:
      'An intricate tiled diamond pattern inspired by decorative Mediterranean floor tiles introduced to Palestinian merchant homes around the late 19th century—showing how embroiderers absorbed global craft into local geometry.',
    meaningAr:
      'زخرفة بلاط هندسية دقيقة استُلهمت من البلاط المزخرف المتوسطي الذي دخل بيوت التجار أواخر القرن التاسع عشر، كاشفةً عن براعة المطرزات في تطويع الفنون الوافدة ضمن لغتهن الأصيلة.',
    regions: ['ramallah', 'al-ramla', 'jaffa', 'bethlehem'],
    keywords: ['foreigner', 'floor', 'tile', 'siniyye', 'ajaneb', 'بلاط', 'الأجانب', 'أرضية', 'صينية'],
    citation: 'Kawar & Nasir (1992); Skinner & Kawar (2007)',
  },
  {
    id: 'pashas-tent',
    nameEn: 'Pasha’s Tent (Khiyam al-Basha)',
    nameAr: 'خيمة الباشا',
    category: 'heritage',
    meaningEn:
      'A commanding stepped octagon echoing grand woven campaign tents and desert hospitality pavilions. Widely stitched across Hebron, Beersheba, and southern hills to symbolize nobility, shelter, and gathering.',
    meaningAr:
      'مثمّن هندسي مهيب يستحضر الخيام المنسوجة الكبرى ومجالس الضيافة الصحراوية؛ ينتشر في الخليل وبئر السبع وتلال الجنوب رمزاً للنبل والحماية والاجتماع الكريم.',
    regions: ['hebron', 'beersheba', 'negev', 'ad-dhahiriya'],
    keywords: ['tent', 'pasha', 'basha', 'khiyam', 'khaima', 'خيمة', 'الباشا'],
    citation: 'Weir (1989); Skinner & Kawar (2007)',
  },
  {
    id: 'fish-eyes',
    nameEn: 'Fish Eyes (Oyun al-Samaka)',
    nameAr: 'عيون السمكة',
    category: 'protective',
    meaningEn:
      'Crisp repeating eye-shaped diamond bands often bordering lower hems (dail). Representing tireless vigilance—since fish never close their eyes—these charms guard the home and family from envy.',
    meaningAr:
      'أشرطة معينية متكررة تشبه العيون وتؤطّر الذيل السفلي؛ ولأن السمكة لا تغمض عينيها أبداً، ترمز هذه الزخرفة إلى اليقظة الدائمة وحراسة البيت والأسرة من الحسد.',
    regions: ['gaza', 'hebron', 'jaffa', 'majdal', 'ashkelon'],
    keywords: ['fish', 'eye', 'eyes', 'samaka', 'oyun', 'سمكة', 'عيون', 'عين'],
    citation: 'Skinner & Kawar (2007); Munayyer (2011)',
  },
  {
    id: 'wheat-ears',
    nameEn: 'Golden Wheat Ears (Sabel al-Qamh)',
    nameAr: 'سنابل القمح',
    category: 'nature',
    meaningEn:
      'Diagonal feathered stalks honoring historic grain plains from the Galilee to Gaza and the Beersheba hills. Celebrates honest agricultural labor, daily bread, generosity, and fertile harvest blessings.',
    meaningAr:
      'سنابل مائلة متراصة تحتفي بسهول الحبوب العريقة من الجليل إلى غزة وتلال بئر السبع؛ وتكرّم عرق الفلاح والخبز اليومي والكرم وبركات الحصاد.',
    regions: ['haifa', 'galilee', 'gaza', 'beersheba', 'tulkarem'],
    keywords: ['wheat', 'grain', 'qamh', 'sabel', 'harvest', 'قمح', 'سنابل', 'سنبلة', 'حصاد'],
    citation: 'Skinner & Kawar (2007); Weir (1989)',
  },
  {
    id: 'palm-tree',
    nameEn: 'Palm Tree (Al-Nakhl)',
    nameAr: 'شجرة النخيل (النخلة)',
    category: 'nature',
    meaningEn:
      'Tall towering columns radiating outward fronds, prominent along Deir al-Balah, Gaza, Jericho, and Ramallah linen dresses. Symbolizes upright dignity, sweet oasis nourishment, longevity, and joyous hospitality.',
    meaningAr:
      'أعمدة باسقة تتفرع سعفاتها برشاقة، تشتهر في أثواب دير البلح وغزة وأريحا وكتان رام الله. ترمز إلى علو الهمة وعطاء الواحات وطول العمر وكرم الضيافة.',
    regions: ['deir-al-balah-beersheba', 'gaza', 'ramallah', 'beit-lahia', 'khan-yunis'],
    keywords: ['palm', 'nakhl', 'nakhla', 'date', 'نخل', 'نخلة', 'نخيل'],
    citation: 'Kawar & Nasir (1992); Kawar (2011)',
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesKeyword(haystack: string, kw: string): boolean {
  if (!kw) return false;
  // Use word-boundary regex for pure ASCII keywords to avoid false hits like "key" in "turkey" or "date" in "mandate"
  if (/^[a-z0-9 ]+$/.test(kw)) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escaped}(?:s|es)?(?:$|\\s)`).test(haystack);
  }
  return haystack.includes(kw);
}

export function findMotifLore(motif: MotifMeta): MotifLoreEntry | null {
  const titleText = normalizeText([motif.titleEn, motif.titleAr, motif.slug].join(' '));
  const haystack = normalizeText(
    [
      motif.titleEn,
      motif.titleAr,
      motif.slug,
      motif.collectionTags?.join(' ') ?? '',
      motif.culturalNoteEn ?? '',
      motif.culturalNoteAr ?? '',
    ].join(' '),
  );

  if (!haystack) return null;

  let bestEntry: MotifLoreEntry | null = null;
  let bestScore = 0;

  for (const entry of MOTIF_LORE_ENTRIES) {
    let score = 0;
    for (const rawKw of entry.keywords) {
      const kw = normalizeText(rawKw);
      if (matchesKeyword(haystack, kw)) {
        // Favor exact title/slug matches and more specific multi-word keywords
        const titleHit = matchesKeyword(titleText, kw);
        score += kw.length + (titleHit ? 20 : 4);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  return bestEntry;
}
