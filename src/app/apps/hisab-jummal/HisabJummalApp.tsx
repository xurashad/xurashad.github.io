"use client";

import React, {
  useState,
  useMemo,
  useDeferredValue,
  useEffect,
  useRef,
  useCallback,
  useSyncExternalStore,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Hash,
  Copy,
  Check,
  RotateCcw,
  Sliders,
  Sparkles,
  BookOpen,
  ArrowRightLeft,
  Search,
  Download,
  Layers,
  ChevronDown,
  Flame,
  Globe2,
  Wind,
  Droplets,
  Scissors,
  Share2,
  AlignRight,
  BarChart3,
  Palette,
  Edit3,
  Bookmark,
  History,
  Trash2,
  Image as ImageIcon,
  FileCode2,
  Keyboard,
  Plus,
  X,
} from "lucide-react";
import {
  calculateJummal,
  stripTashkeel,
  generateCanonicalLettersForNumber,
  suggestChronogramCombinations,
  PRESET_PHRASES,
  ARABIC_LETTERS_MAP,
  DEFAULT_JUMMAL_OPTIONS,
  JummalOptions,
  LetterElement,
  AbjadTier,
  CharacterAnalysis,
  tafqeet,
} from "./lib/jummalEngine";
import {
  ElementsRadarDonutChart,
  WordContributionChart,
  ComparisonElementalVisual,
  downloadCalligraphySVG,
  downloadCalligraphyPNG,
} from "./HisabJummalVisuals";

/* ─── Saved Entry Storage (SSR-safe via useSyncExternalStore) ─────────────── */
interface SavedEntry {
  id: string;
  text: string;
  totalKabir: number;
  system: "mashriqi" | "maghrebi";
  pinned: boolean;
  savedAt: number;
}

const STORAGE_KEY = "hisab-jummal-saved-v1";
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: SavedEntry[] = [];
const EMPTY_ENTRIES: SavedEntry[] = [];

function emitStoreChange() {
  listeners.forEach((cb) => cb());
}

function subscribeSaved(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cachedRaw = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getSavedSnapshot(): SavedEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    cachedParsed = Array.isArray(parsed)
      ? parsed.filter(
          (x): x is SavedEntry =>
            typeof x === "object" &&
            x !== null &&
            typeof (x as SavedEntry).text === "string" &&
            typeof (x as SavedEntry).totalKabir === "number"
        )
      : [];
    return cachedParsed;
  } catch {
    return EMPTY_ENTRIES;
  }
}

function getServerSavedSnapshot(): SavedEntry[] {
  return EMPTY_ENTRIES;
}

function writeSavedEntries(next: SavedEntry[]) {
  try {
    const raw = JSON.stringify(next.slice(0, 24));
    cachedRaw = raw;
    cachedParsed = next.slice(0, 24);
    window.localStorage.setItem(STORAGE_KEY, raw);
    emitStoreChange();
  } catch {
    // ignore quota errors
  }
}

/* ─── Element Styling Configuration ───────────────────────────────────────── */
const ELEMENT_CONFIG: Record<
  LetterElement,
  {
    icon: React.ComponentType<{ size?: number; className?: string }>;
    label: string;
    sublabel: string;
    color: string;
    bg: string;
    border: string;
    bar: string;
  }
> = {
  ناري: {
    icon: Flame,
    label: "نارية",
    sublabel: "أ، هـ، ط، م، ف، ش، ذ",
    color: "text-red-600 dark:text-red-400",
    bg: "bg-red-500/12",
    border: "border-red-500/30",
    bar: "bg-red-500",
  },
  ترابي: {
    icon: Globe2,
    label: "ترابية",
    sublabel: "ب، و، ي، ن، ص، ت، ض",
    color: "text-[#7C4A22] dark:text-[#C48B5C]",
    bg: "bg-[#8B5A2B]/15",
    border: "border-[#A66332]/35",
    bar: "bg-[#A66332]",
  },
  هوائي: {
    icon: Wind,
    label: "هوائية",
    sublabel: "ج، ز، ك، س، ق، ث، ظ",
    color: "text-green-600 dark:text-green-400",
    bg: "bg-green-500/12",
    border: "border-green-500/30",
    bar: "bg-green-500",
  },
  مائي: {
    icon: Droplets,
    label: "مائية",
    sublabel: "د، ح، ل، ع، ر، خ، غ",
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-500/12",
    border: "border-blue-500/30",
    bar: "bg-blue-500",
  },
};

const TIER_CONFIG: Record<AbjadTier, { label: string; range: string; color: string }> = {
  آحاد: { label: "الآحاد", range: "1 – 9", color: "text-quantum" },
  عشرات: { label: "العشرات", range: "10 – 90", color: "text-olive-600 dark:text-olive-400" },
  مئات: { label: "المئات", range: "100 – 900", color: "text-amber-600 dark:text-amber-400" },
  ألوف: { label: "الألوف", range: "1000", color: "text-crimson" },
};

/* Helper to resolve base Arabic letter metadata for special chars */
function getBaseLetterMeta(ch: CharacterAnalysis, options: JummalOptions) {
  const n = ch.normalized;
  if (n in ARABIC_LETTERS_MAP) return ARABIC_LETTERS_MAP[n];
  if (n === "ة") return ARABIC_LETTERS_MAP[options.taaMarbuta === 5 ? "ه" : "ت"];
  if (n === "ى") return ARABIC_LETTERS_MAP[options.alifMaqsura === 10 ? "ي" : "ا"];
  if (["أ", "إ", "آ", "ٱ", "ء", "ئ", "ؤ"].includes(n)) {
    if (options.hamzaAsCarrier) {
      if (n === "ئ") return ARABIC_LETTERS_MAP["ي"];
      if (n === "ؤ") return ARABIC_LETTERS_MAP["و"];
    }
    return ARABIC_LETTERS_MAP["ا"];
  }
  return null;
}

/* ─── Main Component ──────────────────────────────────────────────────────── */
export function HisabJummalApp() {
  const [text, setText] = useState<string>("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ");
  const [options, setOptions] = useState<JummalOptions>(DEFAULT_JUMMAL_OPTIONS);
  const [showSettings, setShowSettings] = useState(false);
  const [showPresetsMenu, setShowPresetsMenu] = useState(false);
  const [showRibbonMobile, setShowRibbonMobile] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [viewColorTokens, setViewColorTokens] = useState(false);

  const [activeTab, setActiveTab] = useState<
    "breakdown" | "words" | "lines" | "frequency" | "elements" | "comparison" | "reverse" | "table"
  >("breakdown");

  // Comparison Tab State
  const [compareText1, setCompareText1] = useState("القدس");
  const [compareText2, setCompareText2] = useState("فلسطين");

  // Reverse Lookup / Chronogram Solver State
  const [reverseTarget, setReverseTarget] = useState<number>(1447);
  const [chronogramHemistich, setChronogramHemistich] = useState("دام في عز ونصر");

  // Full CharacterAnalysis stored instead of bare string (fixes ة / ى / Hamza / Shaddah bug!)
  const [selectedChar, setSelectedChar] = useState<CharacterAnalysis | null>(null);

  // Copy & Toast feedback states
  const [copiedMain, setCopiedMain] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Filter for Abjad reference table
  const [tableSearch, setTableSearch] = useState("");
  const [tableTierFilter, setTableTierFilter] = useState<string>("ALL");

  // Refs for outside click dismissal on presets dropdown
  const presetsWrapRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Deferred inputs for responsive typing on long texts
  const deferredText = useDeferredValue(text);
  const deferredComp1 = useDeferredValue(compareText1);
  const deferredComp2 = useDeferredValue(compareText2);
  const deferredChrono = useDeferredValue(chronogramHemistich);
  const deferredTableSearch = useDeferredValue(tableSearch);

  // Saved bookmarks & recent history from localStorage
  const savedEntries = useSyncExternalStore(
    subscribeSaved,
    getSavedSnapshot,
    getServerSavedSnapshot
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Dismiss presets dropdown on Escape or outside click
  useEffect(() => {
    if (!showPresetsMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowPresetsMenu(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        presetsWrapRef.current &&
        !presetsWrapRef.current.contains(e.target as Node)
      ) {
        setShowPresetsMenu(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [showPresetsMenu]);

  // Main Calculation Result (deferred!)
  const result = useMemo(() => {
    return calculateJummal(deferredText, options);
  }, [deferredText, options]);

  // Comparison Results — computed ONLY when comparison tab is active!
  const comp1Result = useMemo(() => {
    if (activeTab !== "comparison") return null;
    return calculateJummal(deferredComp1, options);
  }, [activeTab, deferredComp1, options]);

  const comp2Result = useMemo(() => {
    if (activeTab !== "comparison") return null;
    return calculateJummal(deferredComp2, options);
  }, [activeTab, deferredComp2, options]);

  // Reverse Lookup & Chronogram Results — computed ONLY when reverse tab is active!
  const reverseResult = useMemo(() => {
    if (activeTab !== "reverse") return null;
    return generateCanonicalLettersForNumber(reverseTarget, options.system);
  }, [activeTab, reverseTarget, options.system]);

  const chronoResult = useMemo(() => {
    if (activeTab !== "reverse") return null;
    return calculateJummal(deferredChrono, options);
  }, [activeTab, deferredChrono, options]);

  const chronoDeltaSuggestions = useMemo(() => {
    if (activeTab !== "reverse" || !chronoResult) return [];
    const diff = reverseTarget - chronoResult.totalKabir;
    if (diff === 0) return [];
    return suggestChronogramCombinations(diff, options.system);
  }, [activeTab, chronoResult, reverseTarget, options.system]);

  // Filtered Table Letters — computed ONLY when table tab is active!
  const filteredLetters = useMemo(() => {
    if (activeTab !== "table") return [];
    const q = deferredTableSearch.trim().toLowerCase();
    const list = Object.values(ARABIC_LETTERS_MAP);
    return list.filter((m) => {
      const matchSearch =
        !q ||
        m.char.includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.nameArabic.includes(q) ||
        String(options.system === "maghrebi" ? m.maghrebiValue : m.mashriqiValue).includes(q);
      const matchTier = tableTierFilter === "ALL" || m.tier === tableTierFilter;
      return matchSearch && matchTier;
    });
  }, [activeTab, deferredTableSearch, tableTierFilter, options.system]);

  // Selected character derived base metadata for Mashriqi/Maghrebi comparison
  const selectedBaseMeta = useMemo(
    () => (selectedChar ? getBaseLetterMeta(selectedChar, options) : null),
    [selectedChar, options]
  );

  // Handlers
  const handleCopy = (
    value: string | number,
    setCopied: (v: boolean) => void,
    toastLabel = "تم النسخ إلى الحافظة"
  ) => {
    navigator.clipboard.writeText(String(value)).then(() => {
      setCopied(true);
      showToast(toastLabel);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleStripDiacritics = () => {
    setText((prev) => stripTashkeel(prev));
    showToast("تمت إزالة التشكيل والشدّات");
  };

  const handleAppendChar = (c: string) => {
    setText((prev) => prev + c);
  };

  const handleSaveBookmark = (pin: boolean) => {
    const clean = text.trim();
    if (!clean) {
      showToast("اكتب نصاً أولاً لحفظه");
      return;
    }
    const existing = savedEntries.filter(
      (e) => !(e.text === clean && e.system === options.system)
    );
    const entry: SavedEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: clean,
      totalKabir: result.totalKabir,
      system: options.system,
      pinned: pin,
      savedAt: Date.now(),
    };
    const next = [entry, ...existing].sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.savedAt - a.savedAt
    );
    writeSavedEntries(next);
    showToast(pin ? "تمت إضافة النص إلى المفضلة" : "تم حفظ العملية في السجل");
  };

  const handleTogglePin = (id: string) => {
    const next = savedEntries
      .map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.savedAt - a.savedAt);
    writeSavedEntries(next);
  };

  const handleDeleteSaved = (id: string) => {
    writeSavedEntries(savedEntries.filter((e) => e.id !== id));
    showToast("تم حذف العنصر");
  };

  const handleClearSaved = () => {
    writeSavedEntries(savedEntries.filter((e) => e.pinned));
    showToast("تم مسح السجل (مع الإبقاء على المفضلة)");
  };

  const handleExportJSON = () => {
    const payload = {
      text: result.text,
      options,
      results: {
        totalKabir: result.totalKabir,
        totalKabirWritten: tafqeet(result.totalKabir),
        totalSaghir: result.totalSaghir,
        digitalRoot: result.digitalRoot,
        totalLafzi: result.totalLafzi,
        stats: result.stats,
      },
      words: result.words.map((w) => ({
        word: w.word,
        clean: w.cleanWord,
        value: w.value,
        percentage: w.percentage,
        letters: w.characters.map((c) => ({
          char: c.original,
          value: c.value,
          element: c.element,
        })),
      })),
      lines: result.lines,
      letterFrequencies: result.letterFrequencies,
      timestamp: new Date().toISOString(),
      tool: "Hisab Al-Jummal (حساب الجُمَّل) by Rashad Hamidi",
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jummal-analysis-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("تم تنزيل ملف JSON");
  };

  const handleExportSVG = () => {
    downloadCalligraphySVG(result, options.system);
    showToast("تم تنزيل بطاقة SVG الفنية");
  };

  const handleExportPNG = async () => {
    setExportingPng(true);
    try {
      await downloadCalligraphyPNG(result, options.system);
      showToast("تم تنزيل بطاقة PNG بدقة عالية");
    } catch {
      showToast("تعذر تصدير PNG، جرب تصدير SVG");
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyFullReport = () => {
    const lines: string[] = [
      `📜 تقرير حساب الجُمَّل (Hisab Al-Jummal Report)`,
      `──────────────────────────────`,
      `النص: "${result.text}"`,
      `النظام الأبجدي: ${options.system === "mashriqi" ? "المشرقي (المعياري)" : "المغربي"}`,
      ``,
      `✨ النتائج الحسابية:`,
      `• الجُمَّل الكبير: ${result.totalKabir.toLocaleString()} (${tafqeet(result.totalKabir)})`,
      `• الجُمَّل الصغير: ${result.totalSaghir}`,
      `• الجذر الرقمي: ${result.digitalRoot}`,
      `• الجُمَّل اللفظي (بسط الحروف): ${result.totalLafzi.toLocaleString()}`,
      ``,
      `📊 إحصاءات النص:`,
      `• عدد الحروف الخالصة: ${result.stats.pureLettersCount}`,
      `• عدد الكلمات: ${result.stats.wordsCount}`,
      `• عدد الأسطر/الأبيات: ${result.stats.linesCount}`,
      `• الحركات المفلترة: ${result.stats.diacriticsCount}`,
      ``,
      `🔤 تفصيل الكلمات:`,
      ...result.words.map(
        (w, i) =>
          `${i + 1}. [${w.word}]: ${w.value} (${w.percentage}%) = ${w.characters.map((c) => `${c.original}(${c.value})`).join(" + ")}`
      ),
      ``,
      `تم الحساب عبر موقع رشاد حميدي (Rashad Hamidi)`,
    ];
    handleCopy(lines.join("\n"), setCopiedReport, "تم نسخ التقرير الكامل");
  };

  const tabs = [
    { id: "breakdown", label: "التشريح الحرفي", icon: Layers, count: result.characters.length },
    { id: "words", label: "تحليل الكلمات", icon: Hash, count: result.words.length },
    { id: "lines", label: "الأبيات والأسطر", icon: AlignRight, count: result.lines.length },
    { id: "frequency", label: "تكرار الحروف", icon: BarChart3, count: result.letterFrequencies.length },
    { id: "elements", label: "طبائع الحروف", icon: Flame },
    { id: "comparison", label: "مقارنة نصين", icon: ArrowRightLeft },
    { id: "reverse", label: "البحث العكسي والتأريخ", icon: Search },
    { id: "table", label: "جدول الأبجدية", icon: BookOpen, count: 28 },
  ] as const;

  const isCurrentBookmarked = savedEntries.some(
    (e) => e.pinned && e.text === text.trim() && e.system === options.system
  );

  return (
    <div className="space-y-6 sm:space-y-8 overflow-x-clip" dir="rtl">
      {/* ── Non-blocking Toast ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-background/95 dark:bg-[#0e172a]/95 border border-quantum/40 text-foreground text-xs font-medium shadow-2xl backdrop-blur-xl flex items-center gap-2 whitespace-nowrap"
          >
            <Check size={14} className="text-quantum shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Input Card ────────────────────────────────────────────────── */}
      <div className="glass-card p-4 sm:p-7 border border-foreground/10 dark:border-white/8 relative">
        {/* Glow corner */}
        <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none -z-10">
          <div className="absolute top-0 left-0 w-64 h-64 bg-quantum/5 rounded-full blur-3xl" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <label className="text-sm font-semibold text-foreground/85 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-quantum animate-pulse shrink-0" />
            <span>النص المراد حسابه:</span>
          </label>

          {/* Quick Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Quick Presets Dropdown */}
            <div className="relative" ref={presetsWrapRef}>
              <button
                type="button"
                onClick={() => setShowPresetsMenu((p) => !p)}
                aria-expanded={showPresetsMenu}
                className={`flex items-center gap-1.5 text-xs px-3 min-h-[40px] rounded-lg border transition-all ${
                  showPresetsMenu
                    ? "bg-quantum/20 text-quantum border-quantum/40 font-medium"
                    : "bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/75 border-foreground/10 dark:border-white/8"
                }`}
                title="اختر مثالاً سريعاً"
              >
                <Sparkles size={13} className="text-quantum" />
                <span>أمثلة</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-200 ${showPresetsMenu ? "rotate-180" : ""}`}
                />
              </button>

              <AnimatePresence>
                {showPresetsMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    className="fixed inset-x-3 bottom-4 sm:bottom-auto sm:inset-x-auto sm:absolute sm:left-0 sm:top-full sm:mt-2 sm:w-80 max-w-[calc(100vw-1.5rem)] p-2.5 rounded-2xl sm:rounded-xl bg-background/98 dark:bg-[#0b1322]/98 backdrop-blur-xl border border-foreground/15 dark:border-white/15 shadow-2xl z-50 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-foreground/55 px-2 py-1 border-b border-foreground/10 dark:border-white/8 mb-1">
                      <span>نماذج مختارة للتحليل الفوري:</span>
                      <button
                        type="button"
                        onClick={() => setShowPresetsMenu(false)}
                        aria-label="إغلاق القائمة"
                        className="p-1 rounded hover:bg-foreground/10 text-foreground/50"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto overscroll-contain space-y-1">
                      {PRESET_PHRASES.map((preset) => (
                        <button
                          key={preset.title}
                          type="button"
                          onClick={() => {
                            setText(preset.text);
                            setShowPresetsMenu(false);
                          }}
                          className="w-full text-right p-2.5 min-h-[44px] rounded-lg hover:bg-foreground/[0.06] dark:hover:bg-white/8 transition-colors flex items-center justify-between gap-2 group"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground/90 group-hover:text-quantum transition-colors truncate font-serif">
                              {preset.title}
                            </div>
                            <div className="text-[11px] text-foreground/50 truncate font-serif">
                              {preset.text}
                            </div>
                          </div>
                          <span className="shrink-0 text-[10px] font-mono text-quantum px-1.5 py-0.5 rounded bg-quantum/10 font-bold">
                            {preset.expectedKabirMashriqi}
                          </span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setText(
                            "إذا الشَّعْبُ يَوْمَاً أرَادَ الْحَيَاةَ *** فَلا بُدَّ أنْ يَسْتَجِيبَ الْقَدَر"
                          );
                          setShowPresetsMenu(false);
                        }}
                        className="w-full text-right p-2.5 min-h-[44px] rounded-lg hover:bg-foreground/[0.06] dark:hover:bg-white/8 transition-colors flex items-center justify-between gap-2 group border-t border-foreground/10 dark:border-white/8 pt-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-foreground/90 group-hover:text-quantum transition-colors truncate font-serif">
                            بيت شعر (الشابي)
                          </div>
                          <div className="text-[11px] text-foreground/50 truncate font-serif">
                            إذا الشعب يوماً أراد الحياة...
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] font-mono text-olive-600 dark:text-olive-400 px-1.5 py-0.5 rounded bg-olive/10 font-bold">
                          شعر
                        </span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bookmark button */}
            <button
              type="button"
              onClick={() => handleSaveBookmark(true)}
              title="حفظ في المفضلة"
              aria-label="حفظ في المفضلة"
              className={`flex items-center gap-1 text-xs px-2.5 min-h-[40px] rounded-lg border transition-all ${
                isCurrentBookmarked
                  ? "bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40"
                  : "bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/70 border-foreground/10 dark:border-white/8"
              }`}
            >
              <Bookmark size={13} className={isCurrentBookmarked ? "fill-current" : ""} />
              <span className="hidden sm:inline">حفظ</span>
            </button>

            {/* Saved History Toggle */}
            <button
              type="button"
              onClick={() => setShowSavedDrawer((p) => !p)}
              title="السجل والمفضلة"
              className={`flex items-center gap-1 text-xs px-2.5 min-h-[40px] rounded-lg border transition-all ${
                showSavedDrawer
                  ? "bg-quantum/15 text-quantum border-quantum/35"
                  : "bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/70 border-foreground/10 dark:border-white/8"
              }`}
            >
              <History size={13} />
              <span className="font-mono text-[11px]">{savedEntries.length}</span>
            </button>

            {/* View Colorized Tokens Toggle */}
            <button
              type="button"
              onClick={() => setViewColorTokens(!viewColorTokens)}
              title="معاينة الحروف ملونة بحسب الطبائع الأربعة"
              className={`flex items-center gap-1 text-xs px-2.5 min-h-[40px] rounded-lg border transition-all ${
                viewColorTokens
                  ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40 font-medium"
                  : "bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/70 border-foreground/10 dark:border-white/8"
              }`}
            >
              {viewColorTokens ? <Edit3 size={13} /> : <Palette size={13} />}
              <span className="hidden md:inline">{viewColorTokens ? "المحرر" : "تلوين الطبائع"}</span>
            </button>

            <button
              type="button"
              onClick={handleStripDiacritics}
              title="إزالة جميع الحركات والتنوين والشدات"
              className="flex items-center gap-1 text-xs px-2.5 min-h-[40px] rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/70 border border-foreground/10 dark:border-white/8 transition-all"
            >
              <Scissors size={13} />
              <span className="hidden md:inline">إزالة التشكيل</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy(text, setCopiedText, "تم نسخ النص")}
              title="نسخ النص الحالي"
              className="flex items-center gap-1 text-xs px-2.5 min-h-[40px] rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/70 border border-foreground/10 dark:border-white/8 transition-all"
            >
              {copiedText ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
              <span className="hidden lg:inline">{copiedText ? "تم النسخ" : "نسخ"}</span>
            </button>

            <button
              type="button"
              onClick={() => setText("")}
              title="مسح حقل الإدخال"
              aria-label="تفريغ النص"
              className="flex items-center gap-1 text-xs px-2.5 min-h-[40px] rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-crimson/15 text-foreground/70 hover:text-crimson border border-foreground/10 dark:border-white/8 transition-all"
            >
              <RotateCcw size={13} />
              <span className="hidden lg:inline">تفريغ</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              aria-expanded={showSettings}
              className={`flex items-center gap-1.5 text-xs px-3 min-h-[40px] rounded-lg border transition-all ${
                showSettings
                  ? "bg-olive/20 text-olive-700 dark:text-olive-300 border-olive/40 font-medium"
                  : "bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/75 border-foreground/12 dark:border-white/10"
              }`}
            >
              <Sliders size={13} />
              <span>خيارات</span>
              <ChevronDown
                size={12}
                className={`transition-transform duration-300 ${showSettings ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Collapsible Bookmarks & Recent Calculations Drawer */}
        <AnimatePresence>
          {showSavedDrawer && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-3"
            >
              <div className="p-3 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/10 dark:border-white/8 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground/80 flex items-center gap-1.5">
                    <History size={13} className="text-quantum" />
                    المحفوظات والمفضلة (محلياً في المتصفح)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveBookmark(false)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-quantum/15 text-quantum border border-quantum/30 hover:bg-quantum/25"
                    >
                      + حفظ الحالي
                    </button>
                    {savedEntries.some((e) => !e.pinned) && (
                      <button
                        type="button"
                        onClick={handleClearSaved}
                        className="text-[11px] text-foreground/50 hover:text-crimson"
                      >
                        مسح السجل
                      </button>
                    )}
                  </div>
                </div>

                {savedEntries.length === 0 ? (
                  <p className="text-[11px] text-foreground/45 py-2">
                    لا توجد نصوص محفوظة بعد. اضغط «حفظ» لتثبيت أي نص والعودة إليه سريعاً.
                  </p>
                ) : (
                  <div className="flex gap-2 overflow-x-auto pb-1 overscroll-x-contain">
                    {savedEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className={`shrink-0 max-w-[240px] flex items-center gap-2 px-3 py-2 rounded-xl border transition-all ${
                          entry.pinned
                            ? "bg-amber-500/10 border-amber-500/30"
                            : "bg-foreground/[0.04] dark:bg-white/[0.04] border-foreground/10 dark:border-white/8"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setText(entry.text);
                            setOptions((o) => ({ ...o, system: entry.system }));
                            showToast("تم تحميل النص المحفوظ");
                          }}
                          className="text-right min-w-0 flex-1"
                        >
                          <div className="text-xs font-serif font-semibold text-foreground/90 truncate">
                            {entry.text}
                          </div>
                          <div className="text-[10px] font-mono text-quantum flex items-center gap-1.5">
                            <span>{entry.totalKabir.toLocaleString()}</span>
                            <span className="text-foreground/40">
                              · {entry.system === "mashriqi" ? "مشرقي" : "مغربي"}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTogglePin(entry.id)}
                          aria-label={entry.pinned ? "إلغاء التثبيت" : "تثبيت في المفضلة"}
                          className={`p-1.5 rounded-lg transition-colors ${
                            entry.pinned
                              ? "text-amber-500 hover:bg-amber-500/15"
                              : "text-foreground/35 hover:text-amber-500"
                          }`}
                        >
                          <Bookmark size={12} className={entry.pinned ? "fill-current" : ""} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSaved(entry.id)}
                          aria-label="حذف"
                          className="p-1.5 rounded-lg text-foreground/35 hover:text-crimson hover:bg-crimson/10 transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Textarea or Colorized Tokens Preview */}
        {viewColorTokens ? (
          <div className="w-full min-h-[116px] bg-foreground/[0.04] dark:bg-black/50 border border-amber-500/30 rounded-xl p-4 text-xl sm:text-2xl leading-loose font-serif flex flex-wrap gap-1.5 items-center">
            {result.characters.map((ch, idx) => {
              if (!ch.isArabicLetter) {
                return (
                  <span key={idx} className="text-foreground/30 px-0.5">
                    {ch.original}
                  </span>
                );
              }
              const conf = ch.element ? ELEMENT_CONFIG[ch.element] : null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedChar(ch)}
                  title={`${ch.original} (${ch.value}) · ${conf?.label || ""}`}
                  className={`inline-flex flex-col items-center justify-center px-2 py-1 rounded-md border text-lg sm:text-xl font-bold transition-transform hover:scale-105 ${
                    conf
                      ? `${conf.bg} ${conf.color} ${conf.border}`
                      : "bg-foreground/[0.05] dark:bg-white/5 text-foreground border-foreground/12 dark:border-white/10"
                  }`}
                >
                  <span>{ch.original}</span>
                  <span className="text-[9px] font-mono leading-none opacity-75">
                    {ch.value}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="relative">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              dir="rtl"
              placeholder="اكتب هنا أي نص، كلمة، آية، أو بيت شعر لحساب قيمته فورياً..."
              className="w-full bg-foreground/[0.04] dark:bg-black/40 border border-foreground/12 dark:border-white/10 focus:border-quantum/50 focus:ring-1 focus:ring-quantum/30 rounded-xl p-4 text-xl sm:text-2xl text-foreground font-serif leading-relaxed placeholder:text-foreground/35 transition-all outline-none resize-y"
              style={{
                fontFamily:
                  "var(--font-playfair), 'Amiri', 'Traditional Arabic', 'Scheherazade New', 'Cairo', serif",
              }}
            />
          </div>
        )}

        {/* Live Text Stats Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-foreground/8 dark:border-white/6 text-xs text-foreground/55 font-mono">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>
              الحروف الخالصة:{" "}
              <strong className="text-foreground/85">{result.stats.pureLettersCount}</strong>
            </span>
            <span>
              الكلمات:{" "}
              <strong className="text-foreground/85">{result.stats.wordsCount}</strong>
            </span>
            {result.stats.linesCount > 1 && (
              <span>
                الأسطر/الأبيات:{" "}
                <strong className="text-foreground/85">{result.stats.linesCount}</strong>
              </span>
            )}
            <span>
              الحركات المفلترة:{" "}
              <strong className="text-foreground/85">{result.stats.diacriticsCount}</strong>
            </span>
            {result.stats.shaddahCount > 0 && (
              <span>
                الشدّات:{" "}
                <strong className="text-foreground/85">{result.stats.shaddahCount}</strong>
              </span>
            )}
          </div>
          <div className="text-[11px] text-quantum font-medium">
            {options.system === "mashriqi" ? "الأبجدية المشرقية القياسية" : "الأبجدية المغربية"}
          </div>
        </div>

        {/* ── Calculation Settings Drawer (now includes hamzaAsCarrier!) ──── */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mt-4 pt-4 border-t border-foreground/10 dark:border-white/10 space-y-4"
            >
              <div className="text-xs font-semibold text-olive-600 dark:text-olive-400 flex items-center gap-1.5">
                <Sliders size={13} />
                <span>إعدادات وقواعد حساب الجُمَّل:</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                {/* 1. Abjad System */}
                <div className="bg-foreground/[0.03] dark:bg-white/[0.03] p-3 rounded-xl border border-foreground/10 dark:border-white/8 space-y-2">
                  <div className="font-semibold text-foreground/85">الترتيب الأبجدي</div>
                  <div className="space-y-1.5">
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="system"
                        checked={options.system === "mashriqi"}
                        onChange={() => setOptions({ ...options, system: "mashriqi" })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>المشرقي (س=60، ص=90، ش=300)</span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="system"
                        checked={options.system === "maghrebi"}
                        onChange={() => setOptions({ ...options, system: "maghrebi" })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>المغربي (ص=60، س=300، ش=1000)</span>
                    </label>
                  </div>
                </div>

                {/* 2. Taa Marbuta */}
                <div className="bg-foreground/[0.03] dark:bg-white/[0.03] p-3 rounded-xl border border-foreground/10 dark:border-white/8 space-y-2">
                  <div className="font-semibold text-foreground/85">التاء المربوطة (ة)</div>
                  <div className="space-y-1.5">
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="taaMarbuta"
                        checked={options.taaMarbuta === 5}
                        onChange={() => setOptions({ ...options, taaMarbuta: 5 })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>5 (كالهاء — الأصل)</span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="taaMarbuta"
                        checked={options.taaMarbuta === 400}
                        onChange={() => setOptions({ ...options, taaMarbuta: 400 })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>400 (كالتاء المفتوحة)</span>
                    </label>
                  </div>
                </div>

                {/* 3. Alif Maqsura */}
                <div className="bg-foreground/[0.03] dark:bg-white/[0.03] p-3 rounded-xl border border-foreground/10 dark:border-white/8 space-y-2">
                  <div className="font-semibold text-foreground/85">الألف المقصورة (ى)</div>
                  <div className="space-y-1.5">
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="alifMaqsura"
                        checked={options.alifMaqsura === 10}
                        onChange={() => setOptions({ ...options, alifMaqsura: 10 })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>10 (كالياء — رسماً)</span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="alifMaqsura"
                        checked={options.alifMaqsura === 1}
                        onChange={() => setOptions({ ...options, alifMaqsura: 1 })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>1 (كالألف — صوتاً)</span>
                    </label>
                  </div>
                </div>

                {/* 4. Shaddah */}
                <div className="bg-foreground/[0.03] dark:bg-white/[0.03] p-3 rounded-xl border border-foreground/10 dark:border-white/8 space-y-2">
                  <div className="font-semibold text-foreground/85">الحرف المشدّد (ّ)</div>
                  <div className="space-y-1.5">
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="shaddah"
                        checked={!options.shaddahDoubled}
                        onChange={() => setOptions({ ...options, shaddahDoubled: false })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>حرف واحد (الرسم الإملائي)</span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="shaddah"
                        checked={options.shaddahDoubled}
                        onChange={() => setOptions({ ...options, shaddahDoubled: true })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>حرفان (التضعيف العروضي)</span>
                    </label>
                  </div>
                </div>

                {/* 5. Hamza as Carrier (EXPOSED!) */}
                <div className="bg-foreground/[0.03] dark:bg-white/[0.03] p-3 rounded-xl border border-foreground/10 dark:border-white/8 space-y-2">
                  <div className="font-semibold text-foreground/85">الهمزات (ئ / ؤ)</div>
                  <div className="space-y-1.5">
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="hamzaAsCarrier"
                        checked={!options.hamzaAsCarrier}
                        onChange={() => setOptions({ ...options, hamzaAsCarrier: false })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>الجميع = 1 (كالألف)</span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer min-h-[32px]">
                      <input
                        type="radio"
                        name="hamzaAsCarrier"
                        checked={options.hamzaAsCarrier}
                        onChange={() => setOptions({ ...options, hamzaAsCarrier: true })}
                        className="mt-0.5 accent-[#00c3f5]"
                      />
                      <span>حسب الكرسي (ئ=10، ؤ=6)</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOptions(DEFAULT_JUMMAL_OPTIONS);
                    showToast("تمت استعادة الإعدادات القياسية");
                  }}
                  className="text-xs text-foreground/55 hover:text-foreground flex items-center gap-1.5 underline underline-offset-4 min-h-[36px]"
                >
                  <RotateCcw size={12} />
                  <span>استعادة الإعدادات الافتراضية القياسية</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Virtual Abjad Ribbon (Collapsible on mobile, ≥42px touch keys) ── */}
        <div className="mt-4 pt-3 border-t border-foreground/10 dark:border-white/6">
          <button
            type="button"
            onClick={() => setShowRibbonMobile((p) => !p)}
            className="sm:hidden w-full flex items-center justify-between py-2 px-2 rounded-lg text-xs text-foreground/70 bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/10 dark:border-white/8 min-h-[42px]"
          >
            <span className="flex items-center gap-2 font-medium">
              <Keyboard size={14} className="text-quantum" />
              لوحة الحروف الأبجدية (إدراج سريع)
            </span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-200 ${showRibbonMobile ? "rotate-180" : ""}`}
            />
          </button>

          <div className={`${showRibbonMobile ? "block mt-2.5" : "hidden"} sm:block`}>
            <div className="hidden sm:flex text-[11px] text-foreground/50 mb-2 items-center justify-between">
              <span>لوحة الحروف الأبجدية للإدراج السريع:</span>
              <span className="font-mono text-[10px]">انقر على أي حرف لإضافته</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(ARABIC_LETTERS_MAP).map((m) => {
                const val = options.system === "maghrebi" ? m.maghrebiValue : m.mashriqiValue;
                return (
                  <button
                    key={m.char}
                    type="button"
                    onClick={() => handleAppendChar(m.char)}
                    title={`${m.nameArabic} = ${val}`}
                    className="flex flex-col items-center justify-center min-w-[42px] min-h-[44px] px-1 rounded-lg bg-foreground/[0.04] dark:bg-white/[0.04] hover:bg-quantum/20 hover:border-quantum/40 border border-foreground/10 dark:border-white/8 text-foreground/85 hover:text-quantum transition-all duration-150 active:scale-95 group"
                  >
                    <span className="text-base font-serif font-bold group-hover:scale-105 transition-transform leading-none">
                      {m.char}
                    </span>
                    <span className="text-[9px] font-mono text-foreground/45 group-hover:text-quantum mt-0.5 leading-none">
                      {val}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── Primary Results Showcase ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Hero Card: Total Jummal Kabir (7 cols) */}
        <div className="lg:col-span-7 glass-card p-5 sm:p-8 border border-quantum/30 relative overflow-hidden flex flex-col justify-between bg-gradient-to-br from-quantum/10 via-foreground/[0.02] dark:via-black/40 to-olive/10 shadow-xl dark:shadow-2xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-quantum/10 rounded-full blur-3xl pointer-events-none -z-10" />

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-quantum/20 border border-quantum/40 text-quantum text-[11px] font-mono font-semibold tracking-wider">
                  المجموع الكلي القياسي
                </span>
                <span className="text-xs text-foreground/50 font-mono">
                  Al-Jummal Al-Kabir
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopy(result.totalKabir, setCopiedMain, "تم نسخ المجموع الكلي")}
                  title="نسخ الرقم"
                  aria-label="نسخ الرقم"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-quantum/20 text-foreground/70 hover:text-quantum border border-foreground/12 dark:border-white/10 transition-all"
                >
                  {copiedMain ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
                </button>
                <button
                  type="button"
                  onClick={handleCopyFullReport}
                  title="نسخ تقرير التحليل كاملاً"
                  aria-label="نسخ تقرير التحليل كاملاً"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-quantum/20 text-foreground/70 hover:text-quantum border border-foreground/12 dark:border-white/10 transition-all"
                >
                  {copiedReport ? <Check size={15} className="text-emerald-500" /> : <Share2 size={15} />}
                </button>
                <button
                  type="button"
                  onClick={handleExportPNG}
                  disabled={exportingPng}
                  title="تنزيل بطاقة PNG"
                  aria-label="تنزيل بطاقة PNG"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-quantum/20 text-foreground/70 hover:text-quantum border border-foreground/12 dark:border-white/10 transition-all disabled:opacity-50"
                >
                  <ImageIcon size={15} />
                </button>
              </div>
            </div>

            {/* Responsive Giant Glowing Number (multi-million safe!) */}
            <div className="my-4 min-w-0">
              <div
                className="font-mono font-bold tracking-tight text-foreground dark:text-white break-words leading-none tabular-nums drop-shadow-[0_0_25px_rgba(0,126,168,0.22)] dark:drop-shadow-[0_0_25px_rgba(0,195,245,0.4)]"
                style={{ fontSize: "clamp(2.4rem, 10vw, 5.5rem)" }}
              >
                {result.totalKabir.toLocaleString()}
              </div>
              <div className="text-base sm:text-lg font-serif text-quantum mt-2.5 font-medium leading-relaxed">
                {tafqeet(result.totalKabir)}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-foreground/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-foreground/55">
            <div className="truncate max-w-full sm:max-w-md">
              النص المحسوب:{" "}
              <span className="text-foreground/90 font-serif">«{result.text || "—"}»</span>
            </div>
            <div className="font-mono text-[11px] text-quantum font-medium">
              {options.system === "mashriqi" ? "الترتيب المشرقي" : "الترتيب المغربي"}
            </div>
          </div>
        </div>

        {/* 3 Secondary Cards (5 cols) */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4">
          <div className="glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 flex items-center justify-between gap-3 group hover:border-olive/35 transition-all">
            <div className="min-w-0">
              <div className="text-[11px] text-foreground/50 font-mono mb-1">
                الجُمَّل الصغير (بحذف الأصفار)
              </div>
              <div className="text-3xl font-mono font-bold text-olive-600 dark:text-olive-400 tabular-nums">
                {result.totalSaghir.toLocaleString()}
              </div>
              <div className="text-[10px] text-foreground/45 mt-1">
                رد العشرات والمئات للآحاد (1..9)
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-olive/15 border border-olive/30 text-olive-600 dark:text-olive-400 flex items-center justify-center font-serif text-lg font-bold shrink-0">
              ص
            </div>
          </div>

          <div className="glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 flex items-center justify-between gap-3 group hover:border-quantum/35 transition-all">
            <div className="min-w-0">
              <div className="text-[11px] text-foreground/50 font-mono mb-1">
                الجذر الرقمي (Digital Root)
              </div>
              <div className="text-3xl font-mono font-bold text-quantum tabular-nums">
                {result.digitalRoot}
              </div>
              <div className="text-[10px] text-foreground/45 mt-1">
                اختزال خانات المجموع تكرارياً إلى 1..9
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-quantum/15 border border-quantum/30 text-quantum flex items-center justify-center font-mono text-lg font-bold shrink-0">
              {result.digitalRoot}
            </div>
          </div>

          <div className="glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 flex items-center justify-between gap-3 group hover:border-amber-500/35 transition-all">
            <div className="min-w-0">
              <div className="text-[11px] text-foreground/50 font-mono mb-1">
                الجُمَّل اللفظي (بسط أسماء الحروف)
              </div>
              <div className="text-3xl font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {result.totalLafzi.toLocaleString()}
              </div>
              <div className="text-[10px] text-foreground/45 mt-1">
                نطق الحروف مفرودة (ألف = 111، لام = 71...)
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-serif text-base font-bold shrink-0">
              لفظ
            </div>
          </div>
        </div>
      </div>

      {/* ── Interactive Multi-Tab Deep Dive ─────────────────────────────────── */}
      <div className="space-y-6">
        {/* Horizontal RTL Scroll Rail Tab Switcher with Edge Fades */}
        <div className="relative border-b border-foreground/10 dark:border-white/8 pb-3">
          <div
            className="flex flex-nowrap gap-2 overflow-x-auto overscroll-x-contain pb-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="أقسام تحليل حساب الجمل"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 whitespace-nowrap flex items-center gap-2 px-3.5 min-h-[42px] rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? "bg-quantum/15 text-quantum border border-quantum/35 shadow-sm font-semibold"
                      : "bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/65 hover:bg-foreground/[0.08] dark:hover:bg-white/[0.08] hover:text-foreground border border-foreground/10 dark:border-white/6"
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                  {"count" in tab && tab.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? "bg-quantum/25 text-quantum"
                          : "bg-foreground/[0.06] dark:bg-white/8 text-foreground/55"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {/* Subtle edge fades on horizontal rail */}
          <div className="pointer-events-none absolute top-0 bottom-3 left-0 w-8 bg-gradient-to-r from-background/90 to-transparent" />
          <div className="pointer-events-none absolute top-0 bottom-3 right-0 w-4 bg-gradient-to-l from-background/70 to-transparent" />
        </div>

        {/* Tab 1: Character Breakdown (lightweight CSS buttons — no per-char framer-motion!) */}
        {activeTab === "breakdown" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/55">
              <span>انقر على أي حرف لعرض بطاقة تفاصيله الكاملة وطبيعته:</span>
              <span className="font-mono">
                {result.characters.filter((c) => c.isArabicLetter).length} حرف محسوب
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
              {result.characters.map((ch, idx) => {
                if (!ch.isArabicLetter) {
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.02] border border-foreground/8 dark:border-white/5 text-center text-foreground/40 flex flex-col items-center justify-center min-h-[96px]"
                    >
                      <span className="text-xl font-mono">{ch.original}</span>
                      <span className="text-[10px] mt-1 text-foreground/35">رمز مهمل</span>
                    </div>
                  );
                }

                const elementData = ch.element ? ELEMENT_CONFIG[ch.element] : null;
                const isSelected =
                  selectedChar !== null &&
                  selectedChar.original === ch.original &&
                  selectedChar.value === ch.value;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedChar(ch)}
                    className={`p-3 rounded-xl border transition-all duration-150 hover:scale-[1.03] active:scale-[0.97] text-center flex flex-col items-center justify-between min-h-[104px] group relative overflow-hidden ${
                      isSelected
                        ? "bg-quantum/15 border-quantum/50 ring-1 ring-quantum/35"
                        : "bg-foreground/[0.04] dark:bg-white/[0.04] hover:bg-foreground/[0.08] dark:hover:bg-white/[0.08] border-foreground/10 dark:border-white/8 hover:border-quantum/40"
                    }`}
                  >
                    {elementData && (
                      <span
                        className={`absolute top-2 left-2 w-2 h-2 rounded-full ${elementData.bar}`}
                        title={`طبيعة ${elementData.label}`}
                      />
                    )}
                    {ch.isDoubledByShaddah && (
                      <span
                        className="absolute top-1.5 right-1.5 text-[9px] font-mono font-bold px-1 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300"
                        title="مضاعف بالشدّة"
                      >
                        ×2
                      </span>
                    )}

                    <div className="text-2xl sm:text-3xl font-serif font-bold text-foreground/95 group-hover:text-quantum transition-colors mt-1">
                      {ch.original}
                    </div>

                    <div className="w-full mt-2 pt-1.5 border-t border-foreground/8 dark:border-white/6 flex items-center justify-between text-[11px] font-mono px-0.5">
                      <span className="text-foreground/45 text-[9px] truncate max-w-[40px]">
                        {ch.bastSpelling}
                      </span>
                      <span className="text-quantum font-bold">{ch.value}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Fixed Selected Character Details Card (full CharacterAnalysis — works for ة, ى, Hamza, Shaddah!) */}
            {selectedChar && (
              <div className="glass-card p-5 border border-quantum/35 rounded-2xl bg-quantum/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-4">
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="w-16 h-16 shrink-0 rounded-2xl bg-quantum/20 border border-quantum/40 text-quantum flex items-center justify-center font-serif text-3xl font-bold shadow-lg">
                    {selectedChar.original}
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground/95">
                        {selectedChar.nameArabic}
                      </span>
                      {selectedChar.isDoubledByShaddah && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/35">
                          مشدّد ×2 (تضعيف عروضي)
                        </span>
                      )}
                      {selectedChar.element && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border ${ELEMENT_CONFIG[selectedChar.element].bg} ${ELEMENT_CONFIG[selectedChar.element].color} ${ELEMENT_CONFIG[selectedChar.element].border}`}
                        >
                          {ELEMENT_CONFIG[selectedChar.element].label}
                        </span>
                      )}
                      {selectedChar.tier && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.06] text-foreground/70">
                          {selectedChar.tier}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-foreground/65 flex flex-wrap gap-x-3 gap-y-1 leading-relaxed">
                      <span>
                        القيمة المحسوبة:{" "}
                        <strong className="text-quantum font-mono">{selectedChar.value}</strong>
                      </span>
                      <span>
                        الجُمَّل الصغير:{" "}
                        <strong className="text-olive-600 dark:text-olive-400 font-mono">
                          {selectedChar.saghirValue}
                        </strong>
                      </span>
                      <span>
                        بسط الحرف:{" "}
                        <strong className="text-amber-600 dark:text-amber-400">
                          {selectedChar.bastSpelling} ({selectedChar.bastValue})
                        </strong>
                      </span>
                      {selectedBaseMeta && (
                        <>
                          <span>
                            المشرقي (الأساس):{" "}
                            <strong className="text-quantum font-mono">
                              {selectedChar.normalized === "ة"
                                ? options.taaMarbuta
                                : selectedChar.normalized === "ى"
                                ? options.alifMaqsura
                                : selectedBaseMeta.mashriqiValue}
                            </strong>
                          </span>
                          <span>
                            المغربي (الأساس):{" "}
                            <strong className="text-olive-600 dark:text-olive-400 font-mono">
                              {selectedChar.normalized === "ة"
                                ? options.taaMarbuta
                                : selectedChar.normalized === "ى"
                                ? options.alifMaqsura
                                : selectedBaseMeta.maghrebiValue}
                            </strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedChar(null)}
                  className="text-xs px-4 min-h-[40px] rounded-lg bg-foreground/[0.06] dark:bg-white/6 hover:bg-foreground/12 dark:hover:bg-white/12 text-foreground/75 border border-foreground/12 dark:border-white/10 shrink-0"
                >
                  إغلاق
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Word-by-Word Analysis + Visual Word Contribution Bar Chart */}
        {activeTab === "words" && (
          <div className="space-y-4">
            <WordContributionChart
              words={result.words}
              totalKabir={result.totalKabir}
            />

            {result.words.length === 0 ? (
              <div className="text-center py-10 text-foreground/45">لا توجد كلمات لحسابها.</div>
            ) : (
              <div className="space-y-3">
                {result.words.map((w, index) => (
                  <div
                    key={index}
                    className="glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 hover:border-quantum/25 transition-all rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5 mb-2">
                        <span className="text-xs font-mono w-6 h-6 rounded-md bg-foreground/[0.05] dark:bg-white/5 flex items-center justify-center text-foreground/50">
                          {index + 1}
                        </span>
                        <span className="text-2xl font-serif font-bold text-foreground/95">
                          {w.word}
                        </span>
                        <span className="text-xs font-mono text-quantum font-semibold px-2 py-0.5 rounded bg-quantum/10 border border-quantum/20">
                          {w.value.toLocaleString()}
                        </span>
                        <span className="text-xs font-mono text-foreground/45">
                          ({w.percentage}% من المجموع)
                        </span>
                      </div>

                      <div className="text-xs text-foreground/55 font-mono flex flex-wrap items-center gap-1.5 mt-2">
                        {w.characters.map((c, ci) => (
                          <span key={ci} className="inline-flex items-center gap-1">
                            <span className="text-foreground/85 font-serif font-bold">
                              {c.original}
                            </span>
                            <span className="text-foreground/45 text-[10px]">({c.value})</span>
                            {ci < w.characters.length - 1 && (
                              <span className="text-foreground/30">+</span>
                            )}
                          </span>
                        ))}
                        <span className="text-quantum font-bold">= {w.value}</span>
                      </div>
                    </div>

                    <div className="w-full sm:w-44 flex flex-col gap-1.5">
                      <div className="flex justify-between text-[11px] font-mono text-foreground/50">
                        <span>الوزن النسبي</span>
                        <span>{w.percentage}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-foreground/[0.08] dark:bg-white/8 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-l from-quantum to-olive-400 rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(2, w.percentage))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Poetic Stanzas & Line Analysis */}
        {activeTab === "lines" && (
          <div className="space-y-4">
            <div className="text-xs text-foreground/55">
              تحليل الأسطر والأبيات الشعرية. يُمكن الفصل بين شطري البيت بـ (***) أو (...) أو (—) لحساب الصدر والعجز كلٍ على حدة:
            </div>

            {result.lines.map((l) => (
              <div
                key={l.lineNumber}
                className="glass-card p-5 border border-foreground/10 dark:border-white/8 rounded-xl space-y-3 hover:border-quantum/25 transition-all"
              >
                <div className="flex items-center justify-between border-b border-foreground/8 dark:border-white/6 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono w-6 h-6 rounded-md bg-foreground/[0.05] dark:bg-white/5 flex items-center justify-center text-foreground/50">
                      {l.lineNumber}
                    </span>
                    <span className="text-xs font-semibold text-foreground/85">
                      {l.isPoeticBayt ? "بيت شعري (صدر وعجز)" : `سطر ${l.lineNumber}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-foreground/50">مجموع السطر:</span>
                    <span className="text-lg font-mono font-bold text-quantum">
                      {l.totalValue.toLocaleString()}
                    </span>
                  </div>
                </div>

                {l.isPoeticBayt ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    <div className="p-3.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-quantum">
                        <span>صدر البيت (الشطر الأول)</span>
                        <strong className="text-sm font-bold">{l.sadrValue}</strong>
                      </div>
                      <div className="text-lg font-serif font-bold text-foreground/90">
                        {l.sadrText}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-olive-600 dark:text-olive-400">
                        <span>عجز البيت (الشطر الثاني)</span>
                        <strong className="text-sm font-bold">{l.ajuzValue}</strong>
                      </div>
                      <div className="text-lg font-serif font-bold text-foreground/90">
                        {l.ajuzText}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-lg font-serif text-foreground/90 pt-1">{l.rawLine}</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tab 4: Letter Frequency & Ranking */}
        {activeTab === "frequency" && (
          <div className="space-y-4">
            <div className="text-xs text-foreground/55">
              ترتيب الحروف الواردة في النص حسب إجمالي النقاط المساهم بها في المجموع الكلي:
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {result.letterFrequencies.map((lf, idx) => {
                const conf = ELEMENT_CONFIG[lf.element];
                return (
                  <div
                    key={lf.char}
                    className="glass-card p-3.5 rounded-xl border border-foreground/10 dark:border-white/8 flex items-center justify-between gap-4 hover:border-quantum/30 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-mono w-5 h-5 rounded bg-foreground/[0.05] dark:bg-white/5 flex items-center justify-center text-foreground/45 shrink-0">
                        {idx + 1}
                      </span>
                      <div className="w-10 h-10 rounded-xl bg-foreground/[0.06] dark:bg-white/6 border border-foreground/10 dark:border-white/8 flex items-center justify-center text-2xl font-serif font-bold text-foreground/90 shrink-0">
                        {lf.char}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground/90 flex items-center gap-1.5 flex-wrap">
                          <span>{lf.name}</span>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded-full border ${conf.bg} ${conf.color} ${conf.border}`}
                          >
                            {conf.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-foreground/50 font-mono">
                          تكرر: <strong className="text-foreground/80">{lf.count}×</strong> (قيمة الحرف: {lf.valuePerLetter})
                        </div>
                      </div>
                    </div>

                    <div className="text-left flex flex-col items-end gap-0.5 shrink-0">
                      <div className="text-base font-mono font-bold text-quantum">
                        {lf.totalPoints.toLocaleString()}
                      </div>
                      <div className="text-[10px] font-mono text-foreground/45">
                        {lf.percentageOfTotal}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 5: Elements & Abjad Tiers + Interactive Radar/Donut Chart */}
        {activeTab === "elements" && (
          <div className="space-y-6">
            <ElementsRadarDonutChart
              distribution={result.elementalDistribution}
              totalLetters={result.stats.pureLettersCount}
            />

            <div>
              <div className="text-sm font-bold text-foreground/90 mb-3 flex items-center gap-2">
                <Flame size={16} className="text-red-500 dark:text-red-400" />
                <span>تفصيل طبائع الحروف الأربعة:</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(Object.keys(ELEMENT_CONFIG) as LetterElement[]).map((elem) => {
                  const conf = ELEMENT_CONFIG[elem];
                  const Icon = conf.icon;
                  const stats = result.elementalDistribution[elem];

                  return (
                    <div
                      key={elem}
                      className={`p-5 rounded-2xl border backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 ${conf.border} ${conf.bg} space-y-3`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon size={18} className={conf.color} />
                          <span className={`font-bold text-base ${conf.color}`}>
                            الحروف {conf.label}
                          </span>
                        </div>
                        <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-foreground/10 font-semibold">
                          {stats.count} حرف
                        </span>
                      </div>

                      <div className="text-xs text-foreground/55 font-serif">{conf.sublabel}</div>

                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-[11px] font-mono text-foreground/65">
                          <span>النسبة في النص</span>
                          <span className={`font-bold ${conf.color}`}>{stats.percentage}%</span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-foreground/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${conf.bar}`}
                            style={{ width: `${stats.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-foreground/10 dark:border-white/8">
              <div className="text-sm font-bold text-foreground/90 mb-3">
                مراتب الأبجدية العددية (Abjad Numerical Tiers):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(Object.keys(TIER_CONFIG) as AbjadTier[]).map((tier) => {
                  const conf = TIER_CONFIG[tier];
                  const stats = result.tierDistribution[tier];
                  return (
                    <div
                      key={tier}
                      className="glass-card p-4 rounded-xl border border-foreground/10 dark:border-white/6 text-center space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-foreground/65">{conf.label}</div>
                      <div className={`text-2xl font-mono font-bold ${conf.color}`}>
                        {stats.count}
                      </div>
                      <div className="text-[10px] text-foreground/45 font-mono">
                        نطاق {conf.range} ({stats.percentage}%)
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 6: Dual Text Comparison + Side-by-Side Elemental Visual */}
        {activeTab === "comparison" && comp1Result && comp2Result && (
          <div className="space-y-6">
            <div className="text-xs text-foreground/55">
              قارن بين كلمتين أو عبارتين أو اسمين لاكتشاف الفروق العددية والجذور الرقمية وتوازن الطبائع:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="glass-card p-5 border border-foreground/10 dark:border-white/8 space-y-3">
                <label className="text-xs font-semibold text-quantum">النص الأول (Text A):</label>
                <input
                  type="text"
                  value={compareText1}
                  onChange={(e) => setCompareText1(e.target.value)}
                  className="w-full bg-foreground/[0.04] dark:bg-black/40 border border-foreground/12 dark:border-white/10 focus:border-quantum rounded-lg p-3 text-lg font-serif outline-none"
                  placeholder="اكتب النص الأول..."
                />
                <div className="flex items-center justify-between text-xs font-mono text-foreground/55 pt-2 border-t border-foreground/8 dark:border-white/6">
                  <span>المجموع الكبير:</span>
                  <strong className="text-quantum text-base font-bold">
                    {comp1Result.totalKabir.toLocaleString()}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-foreground/55">
                  <span>الجُمَّل الصغير:</span>
                  <span className="text-foreground/85">{comp1Result.totalSaghir}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-foreground/55">
                  <span>الجذر الرقمي:</span>
                  <span className="text-quantum font-bold">{comp1Result.digitalRoot}</span>
                </div>
              </div>

              <div className="glass-card p-5 border border-foreground/10 dark:border-white/8 space-y-3">
                <label className="text-xs font-semibold text-olive-600 dark:text-olive-400">
                  النص الثاني (Text B):
                </label>
                <input
                  type="text"
                  value={compareText2}
                  onChange={(e) => setCompareText2(e.target.value)}
                  className="w-full bg-foreground/[0.04] dark:bg-black/40 border border-foreground/12 dark:border-white/10 focus:border-olive-400 rounded-lg p-3 text-lg font-serif outline-none"
                  placeholder="اكتب النص الثاني..."
                />
                <div className="flex items-center justify-between text-xs font-mono text-foreground/55 pt-2 border-t border-foreground/8 dark:border-white/6">
                  <span>المجموع الكبير:</span>
                  <strong className="text-olive-600 dark:text-olive-400 text-base font-bold">
                    {comp2Result.totalKabir.toLocaleString()}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-foreground/55">
                  <span>الجُمَّل الصغير:</span>
                  <span className="text-foreground/85">{comp2Result.totalSaghir}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-foreground/55">
                  <span>الجذر الرقمي:</span>
                  <span className="text-olive-600 dark:text-olive-400 font-bold">
                    {comp2Result.digitalRoot}
                  </span>
                </div>
              </div>
            </div>

            <div className="glass-card p-5 sm:p-6 border border-foreground/10 dark:border-white/10 rounded-2xl bg-foreground/[0.02] dark:bg-white/[0.02] space-y-4">
              <div className="text-sm font-bold text-foreground/90">
                نتائج المقارنة والموازنة العددية:
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 text-center">
                <div className="p-3 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6">
                  <div className="text-xs text-foreground/50 mb-1 font-mono">الفرق المطلق</div>
                  <div className="text-2xl font-mono font-bold text-foreground/95 tabular-nums">
                    {Math.abs(comp1Result.totalKabir - comp2Result.totalKabir).toLocaleString()}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6">
                  <div className="text-xs text-foreground/50 mb-1 font-mono">مجموع النصين</div>
                  <div className="text-2xl font-mono font-bold text-quantum tabular-nums">
                    {(comp1Result.totalKabir + comp2Result.totalKabir).toLocaleString()}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6">
                  <div className="text-xs text-foreground/50 mb-1 font-mono">تطابق الجذر</div>
                  <div
                    className={`text-lg font-bold ${
                      comp1Result.digitalRoot === comp2Result.digitalRoot
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-foreground/55"
                    }`}
                  >
                    {comp1Result.digitalRoot === comp2Result.digitalRoot ? "متطابقان ✓" : "مختلفان"}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6">
                  <div className="text-xs text-foreground/50 mb-1 font-mono">النسبة</div>
                  <div className="text-xl font-mono font-bold text-olive-600 dark:text-olive-400 tabular-nums">
                    {comp2Result.totalKabir > 0
                      ? (comp1Result.totalKabir / comp2Result.totalKabir).toFixed(2)
                      : "—"}
                  </div>
                </div>
              </div>
            </div>

            <ComparisonElementalVisual
              label1={compareText1}
              result1={comp1Result}
              label2={compareText2}
              result2={comp2Result}
            />
          </div>
        )}

        {/* Tab 7: Reverse Lookup & Chronogram Solver + Smart Delta Assistant */}
        {activeTab === "reverse" && reverseResult && chronoResult && (
          <div className="space-y-6">
            <div className="glass-card p-5 sm:p-6 border border-foreground/10 dark:border-white/8 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-quantum">
                <Search size={16} />
                <span>البحث العكسي: توليد حروف تطابق رقماً معيناً</span>
              </div>
              <p className="text-xs text-foreground/55 leading-relaxed font-serif">
                أدخل أي رقم صحيح (مثل عام ميلاد أو سنة هجرية كـ 1447)، وسيحسب المحرك التركيب الأبجدي القانوني الأقصر له:
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="number"
                  min="1"
                  max="100000"
                  value={reverseTarget}
                  onChange={(e) => setReverseTarget(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full sm:w-48 bg-foreground/[0.04] dark:bg-black/40 border border-foreground/12 dark:border-white/10 focus:border-quantum rounded-xl p-3 text-xl font-mono font-bold text-center outline-none min-h-[48px]"
                />
                <div className="flex flex-wrap gap-2">
                  {[786, 1447, 2026, 651, 558].map((presetNum) => (
                    <button
                      key={presetNum}
                      type="button"
                      onClick={() => setReverseTarget(presetNum)}
                      className="text-xs font-mono px-3.5 min-h-[40px] rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-quantum/20 hover:text-quantum border border-foreground/10 dark:border-white/8 transition-all"
                    >
                      {presetNum}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6 space-y-2">
                <div className="text-xs text-foreground/50 font-mono">
                  الحروف الأبجدية المطابقة للرقم {reverseTarget}:
                </div>
                <div className="text-2xl font-serif font-bold text-quantum tracking-wider">
                  {reverseResult.letters.join(" ")}
                </div>
                <div className="text-xs text-foreground/65 font-mono pt-2 border-t border-foreground/8 dark:border-white/6">
                  المعادلة: {reverseResult.equation} = {reverseTarget}
                </div>
              </div>
            </div>

            <div className="glass-card p-5 sm:p-6 border border-foreground/10 dark:border-white/8 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-olive-600 dark:text-olive-400">
                <BookOpen size={16} />
                <span>مساعد التأريخ الشعري (Chronogram Delta Assistant)</span>
              </div>
              <p className="text-xs text-foreground/55 leading-relaxed font-serif">
                اكتب شطراً شعرياً والسنة المستهدفة، وسيرصد المحرك الفارق ويقترح عليك تراكيب حروف عربية تغلق الفجوة بدقة:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-foreground/65 block mb-1">
                    الشطر الشعري المؤرخ:
                  </label>
                  <input
                    type="text"
                    value={chronogramHemistich}
                    onChange={(e) => setChronogramHemistich(e.target.value)}
                    className="w-full bg-foreground/[0.04] dark:bg-black/40 border border-foreground/12 dark:border-white/10 focus:border-olive-400 rounded-lg p-3 text-lg font-serif outline-none min-h-[48px]"
                    placeholder="اكتب الشطر المؤرخ هنا..."
                  />
                </div>
                <div>
                  <label className="text-xs text-foreground/65 block mb-1">
                    السنة المستهدفة:
                  </label>
                  <input
                    type="number"
                    value={reverseTarget}
                    onChange={(e) => setReverseTarget(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full bg-foreground/[0.04] dark:bg-black/40 border border-foreground/12 dark:border-white/10 focus:border-olive-400 rounded-lg p-3 text-lg font-mono outline-none min-h-[48px]"
                    placeholder="مثال: 558 أو 1447"
                  />
                </div>
              </div>

              {/* Evaluation Card */}
              <div className="p-4 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/8 dark:border-white/6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-foreground/50 font-mono">
                    مجموع شطر التأريخ الحالي:
                  </div>
                  <div className="text-2xl font-mono font-bold text-foreground/95 tabular-nums">
                    {chronoResult.totalKabir.toLocaleString()}
                  </div>
                </div>

                <div className="text-right">
                  {chronoResult.totalKabir === reverseTarget ? (
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 bg-emerald-500/12 border border-emerald-500/30 px-3.5 py-2 rounded-lg">
                      <Check size={16} />
                      <span>تطابق تام ومثالي مع سنة {reverseTarget}!</span>
                    </div>
                  ) : (
                    <div className="text-xs font-mono text-foreground/70">
                      الفارق عن السنة المستهدفة:{" "}
                      <strong
                        className={
                          chronoResult.totalKabir > reverseTarget
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-quantum"
                        }
                      >
                        {chronoResult.totalKabir > reverseTarget
                          ? `+${(chronoResult.totalKabir - reverseTarget).toLocaleString()} (زائد — احذف ما يساويه)`
                          : `-${(reverseTarget - chronoResult.totalKabir).toLocaleString()} (ناقص — أضف ما يساويه)`}
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Smart Delta Suggestions */}
              {chronoResult.totalKabir !== reverseTarget && chronoDeltaSuggestions.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div className="text-xs font-semibold text-foreground/80 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-quantum" />
                    <span>
                      {reverseTarget > chronoResult.totalKabir
                        ? `اقتراحات حروف لإضافتها (+${(reverseTarget - chronoResult.totalKabir).toLocaleString()}) وإتمام التاريخ:`
                        : `اقتراحات قيم لحذفها (-${(chronoResult.totalKabir - reverseTarget).toLocaleString()}) لضبط التاريخ:`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {chronoDeltaSuggestions.map((s, idx) => {
                      const isDeficit = reverseTarget > chronoResult.totalKabir;
                      return (
                        <div
                          key={`${s.letters}-${idx}`}
                          className="p-3.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/10 dark:border-white/8 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-[11px] text-foreground/50">{s.label}</div>
                            <div className="text-xl font-serif font-bold text-quantum tracking-wider">
                              {s.letterList.join(" + ")}
                            </div>
                            <div className="text-[10px] font-mono text-foreground/55">
                              {s.equation} = {s.sum}
                            </div>
                          </div>
                          {isDeficit && (
                            <button
                              type="button"
                              onClick={() => {
                                setChronogramHemistich((prev) =>
                                  `${prev.trim()} ${s.letters}`.trim()
                                );
                                showToast(`تمت إضافة «${s.letters}» (+${s.sum})`);
                              }}
                              className="shrink-0 flex items-center gap-1 px-3 min-h-[40px] rounded-lg bg-quantum/15 text-quantum border border-quantum/30 hover:bg-quantum/25 text-xs font-medium transition-all"
                            >
                              <Plus size={13} />
                              <span>إضافة</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 8: Complete Reference Table (sticky الحرف column + horizontal scroll) */}
        {activeTab === "table" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/45"
                />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="ابحث بالحرف أو الاسم أو القيمة الرقمية..."
                  className="w-full bg-foreground/[0.04] dark:bg-black/30 border border-foreground/12 dark:border-white/10 focus:border-quantum rounded-lg pr-9 pl-4 min-h-[42px] text-xs outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {["ALL", "آحاد", "عشرات", "مئات", "ألوف"].map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTableTierFilter(tier)}
                    className={`text-xs px-3 min-h-[40px] rounded-lg border transition-all ${
                      tableTierFilter === tier
                        ? "bg-quantum/20 text-quantum border-quantum/40 font-semibold"
                        : "bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/65 border-foreground/10 dark:border-white/6 hover:bg-foreground/[0.08] dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    {tier === "ALL" ? "جميع المراتب" : tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto overscroll-x-contain rounded-xl border border-foreground/10 dark:border-white/8">
              <table className="w-full min-w-[680px] text-right text-xs">
                <thead>
                  <tr className="bg-foreground/[0.04] dark:bg-white/5 border-b border-foreground/10 dark:border-white/8 text-foreground/65 font-mono">
                    <th className="p-3 sticky right-0 z-10 bg-background/95 dark:bg-[#0d1526]/95 backdrop-blur-sm border-l border-foreground/10 dark:border-white/8">
                      الحرف
                    </th>
                    <th className="p-3">اسم الحرف</th>
                    <th className="p-3">المشرقي (القياسي)</th>
                    <th className="p-3">المغربي</th>
                    <th className="p-3">البسط اللفظي</th>
                    <th className="p-3">المرتبة</th>
                    <th className="p-3">الطبيعة</th>
                    <th className="p-3 text-center">إدراج</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foreground/8 dark:divide-white/6 font-serif">
                  {filteredLetters.map((m) => {
                    const isDiff = m.mashriqiValue !== m.maghrebiValue;
                    return (
                      <tr
                        key={m.char}
                        className={`hover:bg-foreground/[0.04] dark:hover:bg-white/[0.04] transition-colors ${
                          isDiff ? "bg-amber-500/[0.04]" : ""
                        }`}
                      >
                        <td className="p-3 text-xl font-bold text-foreground/95 sticky right-0 z-10 bg-background/95 dark:bg-[#0b1220]/95 backdrop-blur-sm border-l border-foreground/10 dark:border-white/8">
                          {m.char}
                        </td>
                        <td className="p-3 text-foreground/85 font-serif whitespace-nowrap">
                          {m.nameArabic}
                        </td>
                        <td className="p-3 font-mono font-bold text-quantum">{m.mashriqiValue}</td>
                        <td
                          className={`p-3 font-mono font-bold whitespace-nowrap ${
                            isDiff
                              ? "text-amber-600 dark:text-amber-400 underline"
                              : "text-foreground/65"
                          }`}
                        >
                          {m.maghrebiValue}
                          {isDiff && (
                            <span className="text-[10px] mr-1 text-amber-600 dark:text-amber-400 font-sans">
                              (مختلف)
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-foreground/65 font-mono whitespace-nowrap">
                          {m.bastSpelling} ({m.bastValue})
                        </td>
                        <td className="p-3 text-foreground/65 font-sans text-[11px] whitespace-nowrap">
                          {m.tier}
                        </td>
                        <td className="p-3 text-[11px] font-sans whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full ${ELEMENT_CONFIG[m.element].bg} ${ELEMENT_CONFIG[m.element].color} border ${ELEMENT_CONFIG[m.element].border}`}
                          >
                            {m.element}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              handleAppendChar(m.char);
                              showToast(`تمت إضافة حرف «${m.char}»`);
                            }}
                            className="text-[11px] px-3 min-h-[36px] rounded-lg bg-foreground/[0.05] dark:bg-white/5 hover:bg-quantum/20 hover:text-quantum border border-foreground/10 dark:border-white/8 transition-all whitespace-nowrap"
                          >
                            + إضافة
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── Export & Actions Footer Bar ─────────────────────────────────────── */}
      <div className="glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs text-foreground/55 text-center sm:text-right">
          تصدير ومشاركة النتائج كبطاقة فنية (SVG / PNG) أو تقرير نصي أو ملف بيانات JSON:
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleExportPNG}
            disabled={exportingPng}
            className="flex items-center gap-1.5 text-xs font-medium px-3.5 min-h-[40px] rounded-xl bg-olive/15 text-olive-700 dark:text-olive-300 border border-olive/35 hover:bg-olive/25 transition-all disabled:opacity-50"
          >
            <ImageIcon size={14} />
            <span>{exportingPng ? "جاري التصدير…" : "بطاقة PNG"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportSVG}
            className="flex items-center gap-1.5 text-xs font-medium px-3.5 min-h-[40px] rounded-xl bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition-all"
          >
            <FileCode2 size={14} />
            <span>بطاقة SVG</span>
          </button>

          <button
            type="button"
            onClick={handleCopyFullReport}
            className="flex items-center gap-1.5 text-xs font-medium px-3.5 min-h-[40px] rounded-xl bg-quantum/15 text-quantum border border-quantum/35 hover:bg-quantum/25 transition-all"
          >
            {copiedReport ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedReport ? "تم النسخ!" : "نسخ التقرير"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center gap-1.5 text-xs font-medium px-3.5 min-h-[40px] rounded-xl bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/80 border border-foreground/12 dark:border-white/10 transition-all"
          >
            <Download size={14} />
            <span>JSON</span>
          </button>
        </div>
      </div>
    </div>
  );
}
