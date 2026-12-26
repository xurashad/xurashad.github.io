"use client";

import {
  useState,
  useMemo,
  useRef,
  useCallback,
  useDeferredValue,
  useSyncExternalStore,
  useEffect,
} from "react";
import {
  X,
  Search,
  Copy,
  Check,
  LayoutGrid,
  LayoutList,
  Sparkles,
  Star,
  History,
  Share2,
  Trash2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  FONT_STYLES,
  CATEGORIES,
  DECORATION_MARKS,
  BORDER_FRAMES,
  applyDecorations,
  type DecorationMark,
} from "./lib/fontData";
import { FontCard } from "./FontCard";

const QUICK_EXAMPLES = [
  "Hello World!",
  "Quantum Physics",
  "Creative Studio",
  "Stay Curious",
  "1337 Coder",
];

const FAVORITES_KEY = "font-gen-favorites-v1";
const HISTORY_KEY = "font-gen-history-v1";
const UNICODE_FONT_STACK =
  'system-ui, -apple-system, "Segoe UI Symbol", "Apple Symbols", "Cambria Math", "STIX Two Math", sans-serif';

interface HistoryEntry {
  id: string;
  styleName: string;
  text: string;
  timestamp: number;
}

// ── Safe localStorage subscription (React 19 hydration-safe) ───────────────
const emptySubscribe = () => () => {};
function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, val: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

// ── Social Preview Cards ──────────────────────────────────────────────────
const SOCIAL_PLATFORMS = [
  { id: "x", label: "X / Twitter Bio", handle: "@quantum_dev", displayName: "Alex Rivera", limit: 160, accent: "bg-sky-500" },
  { id: "ig", label: "Instagram Bio", handle: "alex.studio", displayName: "Alex Rivera", limit: 150, accent: "bg-pink-500" },
  { id: "discord", label: "Discord Name", handle: "alexrivera", displayName: "Server Member", limit: 32, accent: "bg-indigo-500" },
  { id: "linkedin", label: "LinkedIn Headline", handle: "Alex Rivera · 1st", displayName: "Product Engineer", limit: 220, accent: "bg-blue-600" },
] as const;

function SocialPreviewPanel({
  previewText,
  styleName,
  onCopy,
}: {
  previewText: string;
  styleName: string;
  onCopy: (text: string, label: string) => void;
}) {
  const charCount = [...previewText].length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-mono text-foreground/55">
          Previewing style: <span className="text-quantum font-semibold">{styleName}</span>{" "}
          <span className="text-foreground/40">(tap the eye icon on any card to swap)</span>
        </p>
        <span className="text-[11px] font-mono text-foreground/50">
          {charCount} code points
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {SOCIAL_PLATFORMS.map((p) => {
          const pct = Math.min(100, (charCount / p.limit) * 100);
          const over = charCount > p.limit;
          return (
            <div
              key={p.id}
              className="glass-card p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full ${p.accent} text-white flex items-center justify-center text-xs font-bold shrink-0`}
                    >
                      AR
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground/85 truncate">
                        {p.label}
                      </p>
                      <p className="text-[11px] font-mono text-foreground/45 truncate">
                        {p.handle}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCopy(previewText, p.label)}
                    disabled={!previewText}
                    className="min-h-[36px] px-2.5 flex items-center gap-1 rounded-lg border border-quantum/25 bg-quantum/10 text-quantum text-[11px] font-semibold hover:bg-quantum/20 disabled:opacity-35 shrink-0"
                  >
                    <Copy size={12} /> Copy
                  </button>
                </div>

                <div
                  className="p-3 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/8 text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground/90 min-h-[58px]"
                  style={{ fontFamily: UNICODE_FONT_STACK }}
                >
                  {previewText || (
                    <span className="text-foreground/30 italic">Type something above…</span>
                  )}
                </div>
              </div>

              {/* Character-limit progress bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-mono">
                  <span className={over ? "text-crimson font-semibold" : "text-foreground/50"}>
                    {over ? `Exceeds limit by ${charCount - p.limit}` : "Within platform limit"}
                  </span>
                  <span className={over ? "text-crimson font-semibold" : "text-foreground/55"}>
                    {charCount} / {p.limit}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-foreground/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      over
                        ? "bg-crimson"
                        : pct > 80
                        ? "bg-amber-500"
                        : "bg-olive-500 dark:bg-olive-400"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────
export function FontGeneratorApp() {
  const hydrated = useIsHydrated();
  const [input, setInput] = useState("Hello World!");
  const deferredInput = useDeferredValue(input);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [activeTab, setActiveTab] = useState<"styles" | "social" | "history">("styles");
  const [copiedAll, setCopiedAll] = useState(false);

  // Decoration studio state
  const [studioOpen, setStudioOpen] = useState(false);
  const [decorMark, setDecorMark] = useState<DecorationMark>("none");
  const [zalgoIntensity, setZalgoIntensity] = useState(0);
  const [frameId, setFrameId] = useState("none");

  // Social preview selected style
  const [previewStyleId, setPreviewStyleId] = useState("sans-bold");

  // Favorites & copy history (lazy-init safely for SSR/hydration)
  const [favorites, setFavorites] = useState<string[]>(() =>
    readLocalJson<string[]>(FAVORITES_KEY, ["sans-bold", "script-bold"])
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    readLocalJson<HistoryEntry[]>(HISTORY_KEY, [])
  );

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Use safe defaults before hydration so SSR HTML matches client first paint
  const visibleFavorites = useMemo(
    () => (hydrated ? favorites : []),
    [hydrated, favorites]
  );
  const visibleHistory = useMemo(
    () => (hydrated ? history : []),
    [hydrated, history]
  );

  const favoriteSet = useMemo(() => new Set(visibleFavorites), [visibleFavorites]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      writeLocalJson(FAVORITES_KEY, next);
      return next;
    });
  }, []);

  const recordCopy = useCallback(
    (styleName: string, text: string) => {
      if (!text) return;
      navigator.clipboard.writeText(text).catch(() => {});
      setHistory((prev) => {
        const deduped = prev.filter((h) => !(h.styleName === styleName && h.text === text));
        const next: HistoryEntry[] = [
          { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, styleName, text, timestamp: Date.now() },
          ...deduped,
        ].slice(0, 30);
        writeLocalJson(HISTORY_KEY, next);
        return next;
      });
      showToast(`Copied ${styleName}`);
    },
    [showToast]
  );

  const handleCardCopy = useCallback(
    (_id: string, name: string, text: string) => {
      recordCopy(name, text);
    },
    [recordCopy]
  );

  const handleSelectPreview = useCallback((id: string) => {
    setPreviewStyleId(id);
    setActiveTab("social");
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    writeLocalJson(HISTORY_KEY, []);
    showToast("History cleared");
  }, [showToast]);

  /* Generate all converted + decorated texts (uses deferred input for smoothness) */
  const generated = useMemo(() => {
    return FONT_STYLES.map((style) => {
      const raw = style.convert(deferredInput);
      const converted = applyDecorations(raw, decorMark, zalgoIntensity, frameId);
      return { ...style, converted };
    });
  }, [deferredInput, decorMark, zalgoIntensity, frameId]);

  /* Filter by category + search */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return generated.filter((f) => {
      const catMatch =
        activeCategory === "All"
          ? true
          : activeCategory === "Favorites"
          ? favoriteSet.has(f.id)
          : f.category === activeCategory;
      const searchMatch =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [generated, search, activeCategory, favoriteSet]);

  const previewEntry = useMemo(
    () => generated.find((g) => g.id === previewStyleId) ?? generated[0],
    [generated, previewStyleId]
  );

  const handleCopyAll = useCallback(() => {
    const combined = filtered
      .map((f) => `[${f.name}]\n${f.converted}`)
      .join("\n\n");
    navigator.clipboard.writeText(combined).then(() => {
      setCopiedAll(true);
      showToast(`Copied ${filtered.length} styles`);
      setTimeout(() => setCopiedAll(false), 2000);
    });
  }, [filtered, showToast]);

  const wordCount = input
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
  const charCount = [...input].length;
  const hasDecorations = decorMark !== "none" || zalgoIntensity > 0 || frameId !== "none";

  const categoryTabs = useMemo(
    () => ["All", "Favorites", ...CATEGORIES],
    []
  );

  return (
    <div className="space-y-4 pb-8">
      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-4 z-50 px-3.5 py-2 rounded-xl bg-foreground text-background text-xs font-medium shadow-lg flex items-center gap-2 pointer-events-none"
        >
          <Check size={13} />
          {toast}
        </div>
      )}

      {/* ── Sticky Compact Input Bar ── */}
      <div className="sticky top-[44px] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 pt-2 pb-3 bg-background/85 backdrop-blur-md border-b border-foreground/8 dark:border-white/8 space-y-2.5">
        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type or paste your text to transform across 45 Unicode styles…"
            rows={2}
            className="w-full p-3 pr-11 text-sm sm:text-base rounded-2xl glass border border-foreground/15 dark:border-white/12 bg-foreground/[0.02] dark:bg-black/25 text-foreground/90 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/45 focus:ring-2 focus:ring-quantum/15 transition-all resize-none leading-snug"
            aria-label="Input text to convert"
          />
          {input && (
            <button
              type="button"
              onClick={() => setInput("")}
              className="absolute top-2.5 right-2.5 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-foreground/45 hover:text-foreground hover:bg-foreground/5 transition-colors"
              aria-label="Clear input"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="text-[10px] font-mono text-foreground/40 shrink-0 mr-0.5">
              Try:
            </span>
            {QUICK_EXAMPLES.map((ex) => (
              <button
                type="button"
                key={ex}
                onClick={() => setInput(ex)}
                className="shrink-0 min-h-[34px] text-xs px-2.5 rounded-lg border border-foreground/10 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/65 hover:text-foreground hover:border-quantum/35 hover:bg-quantum/10 transition-all"
              >
                {ex}
              </button>
            ))}
          </div>
          <span className="text-[10px] font-mono text-foreground/45 shrink-0">
            {charCount} chars · {wordCount} word{wordCount !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {/* ── Decorations & Combining-Mark Studio (Collapsible) ── */}
      <div className="glass-card overflow-hidden">
        <button
          type="button"
          onClick={() => setStudioOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-4 py-3 min-h-[44px] text-left hover:bg-foreground/[0.03] transition-colors"
          aria-expanded={studioOpen}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={15} className="text-quantum shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-foreground/85 truncate">
              Decorations &amp; Combining-Mark Studio
            </span>
            {hasDecorations && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-quantum/15 border border-quantum/30 text-quantum shrink-0">
                Active
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasDecorations && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setDecorMark("none");
                  setZalgoIntensity(0);
                  setFrameId("none");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.stopPropagation();
                    e.preventDefault();
                    setDecorMark("none");
                    setZalgoIntensity(0);
                    setFrameId("none");
                  }
                }}
                className="text-[11px] font-mono text-crimson hover:underline px-2 py-1"
              >
                Reset
              </span>
            )}
            {studioOpen ? (
              <ChevronUp size={16} className="text-foreground/50" />
            ) : (
              <ChevronDown size={16} className="text-foreground/50" />
            )}
          </div>
        </button>

        {studioOpen && (
          <div className="px-4 pb-4 pt-1 border-t border-foreground/8 dark:border-white/8 grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Combining marks */}
            <div className="space-y-2">
              <p className="text-[10px] font-mono uppercase tracking-widest text-foreground/50">
                Combining Mark
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DECORATION_MARKS.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => setDecorMark(m.id)}
                    className={`min-h-[38px] px-3 text-xs rounded-lg border transition-all ${
                      decorMark === m.id
                        ? "bg-quantum/20 border-quantum/40 text-quantum font-semibold"
                        : "border-foreground/12 dark:border-white/10 text-foreground/65 hover:border-quantum/30"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Zalgo slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-mono uppercase tracking-widest text-foreground/50">
                  Zalgo Glitch Intensity
                </p>
                <span className="text-xs font-mono text-quantum">{zalgoIntensity}</span>
              </div>
              <input
                type="range"
                min={0}
                max={6}
                step={1}
                value={zalgoIntensity}
                onChange={(e) => setZalgoIntensity(Number(e.target.value))}
                className="w-full h-2 accent-cyan-500 cursor-pointer"
                aria-label="Zalgo intensity"
              />
              <p className="text-[11px] text-foreground/45">
                Stacks deterministic combining diacritics above &amp; below letters.
              </p>
            </div>

            {/* Aesthetic borders/frames */}
            <div className="space-y-2">
              <p className="text-[10px] font-mono uppercase tracking-widest text-foreground/50">
                Aesthetic Frame
              </p>
              <div className="flex flex-wrap gap-1.5">
                {BORDER_FRAMES.map((fr) => (
                  <button
                    type="button"
                    key={fr.id}
                    onClick={() => setFrameId(fr.id)}
                    className={`min-h-[36px] px-2.5 text-xs rounded-lg border transition-all ${
                      frameId === fr.id
                        ? "bg-quantum/20 border-quantum/40 text-quantum font-semibold"
                        : "border-foreground/12 dark:border-white/10 text-foreground/65 hover:border-quantum/30"
                    }`}
                  >
                    {fr.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Primary Workspace Tabs (Styles / Social Previews / Copy History) ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground/10 dark:border-white/10 pb-2.5">
        <div className="flex p-1 gap-1 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/10 w-full sm:w-auto">
          {(
            [
              { id: "styles", label: `Styles (${FONT_STYLES.length})`, icon: LayoutGrid },
              { id: "social", label: "Social Preview", icon: Share2 },
              { id: "history", label: `History (${visibleHistory.length})`, icon: History },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              type="button"
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 min-h-[40px] px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeTab === id
                  ? "bg-quantum/20 text-quantum border border-quantum/35"
                  : "text-foreground/55 hover:text-foreground border border-transparent"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        {activeTab === "styles" && (
          <p className="text-xs font-mono text-foreground/45 hidden sm:block">
            {filtered.length} of {FONT_STYLES.length} shown
            {visibleFavorites.length > 0 ? ` · ${visibleFavorites.length} pinned` : ""}
          </p>
        )}
      </div>

      {/* ── TAB: SOCIAL PREVIEW ── */}
      {activeTab === "social" && (
        <SocialPreviewPanel
          previewText={previewEntry?.converted ?? ""}
          styleName={previewEntry?.name ?? ""}
          onCopy={(text, label) => recordCopy(`${previewEntry?.name ?? "Style"} → ${label}`, text)}
        />
      )}

      {/* ── TAB: COPY HISTORY ── */}
      {activeTab === "history" && (
        <div className="space-y-3">
          {visibleHistory.length === 0 ? (
            <div className="glass-card p-10 text-center text-foreground/45 space-y-2">
              <History size={24} className="mx-auto opacity-40" />
              <p className="text-sm">Your copy history is empty.</p>
              <p className="text-xs">Copy any styled font card and it will be saved locally here.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono text-foreground/50">
                  Recent copies saved in your browser (max 30)
                </p>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="flex items-center gap-1.5 min-h-[38px] px-3 text-xs rounded-lg border border-crimson/25 text-crimson hover:bg-crimson/10 transition-colors"
                >
                  <Trash2 size={13} /> Clear history
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleHistory.map((item) => (
                  <div
                    key={item.id}
                    className="glass-card p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-foreground/45 block">
                        {item.styleName}
                      </span>
                      <p
                        className="text-sm text-foreground/90 truncate"
                        style={{ fontFamily: UNICODE_FONT_STACK }}
                      >
                        {item.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(item.text).catch(() => {});
                        showToast(`Re-copied ${item.styleName}`);
                      }}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-quantum/30 bg-quantum/10 text-quantum hover:bg-quantum/20 shrink-0"
                      aria-label={`Copy ${item.styleName} again`}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── TAB: FONT STYLES ── */}
      {activeTab === "styles" && (
        <div className="space-y-4">
          {/* Horizontal scrollable category rail with edge fades */}
          <div className="relative">
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-background to-transparent z-10 sm:hidden" />
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-background to-transparent z-10 sm:hidden" />
            <div className="flex gap-1.5 overflow-x-auto pb-1 pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {categoryTabs.map((cat) => {
                const isActive = activeCategory === cat;
                const count =
                  cat === "All"
                    ? FONT_STYLES.length
                    : cat === "Favorites"
                    ? visibleFavorites.length
                    : FONT_STYLES.filter((f) => f.category === cat).length;
                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`shrink-0 flex items-center gap-1.5 min-h-[40px] text-xs px-3.5 rounded-full border transition-all whitespace-nowrap ${
                      isActive
                        ? "bg-quantum/20 text-quantum border-quantum/40 font-semibold"
                        : "border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-white/[0.03] text-foreground/60 hover:border-quantum/30 hover:text-foreground"
                    }`}
                  >
                    {cat === "Favorites" && (
                      <Star
                        size={12}
                        className={isActive ? "text-amber-400" : "text-amber-500/70"}
                        fill={visibleFavorites.length > 0 ? "currentColor" : "none"}
                      />
                    )}
                    {cat}
                    <span className="text-[10px] font-mono opacity-60">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clean full-width Search + Actions toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40 pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 45+ styles by name or category…"
                className="w-full min-h-[42px] pl-10 pr-9 text-sm rounded-xl glass border border-foreground/12 dark:border-white/10 bg-transparent text-foreground/85 placeholder:text-foreground/40 focus:outline-none focus:border-quantum/45 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center text-foreground/45 hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyAll}
                disabled={!input || !filtered.length}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 min-h-[42px] text-xs font-semibold px-4 rounded-xl border transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                  copiedAll
                    ? "border-olive/35 bg-olive/15 text-olive-600 dark:text-olive-400"
                    : "border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.05] text-foreground/75 hover:border-quantum/35 hover:bg-quantum/10 hover:text-quantum"
                }`}
              >
                {copiedAll ? <Check size={14} /> : <Copy size={14} />}
                {copiedAll ? "Copied!" : `Copy all (${filtered.length})`}
              </button>

              <div className="flex items-center gap-1 glass rounded-xl p-1 border border-foreground/12 dark:border-white/10">
                {(["grid", "list"] as const).map((v) => (
                  <button
                    type="button"
                    key={v}
                    onClick={() => setViewMode(v)}
                    aria-label={v === "grid" ? "Grid view" : "List view"}
                    className={`min-h-[34px] min-w-[38px] flex items-center justify-center rounded-lg transition-all ${
                      viewMode === v
                        ? "bg-quantum/20 text-quantum"
                        : "text-foreground/45 hover:text-foreground"
                    }`}
                  >
                    {v === "grid" ? <LayoutGrid size={15} /> : <LayoutList size={15} />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Font cards grid/list */}
          {filtered.length === 0 ? (
            <div className="glass-card flex flex-col items-center gap-3 py-14 text-foreground/45">
              <p className="text-sm">
                {activeCategory === "Favorites"
                  ? "No pinned styles yet. Tap the star on any style card!"
                  : "No styles match your filters."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveCategory("All");
                }}
                className="min-h-[40px] px-4 text-xs font-semibold rounded-lg border border-quantum/30 bg-quantum/10 text-quantum hover:bg-quantum/20"
              >
                Show all styles
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5">
              {filtered.map((f) => (
                <FontCard
                  key={f.id}
                  id={f.id}
                  name={f.name}
                  category={f.category}
                  text={f.converted}
                  highlight={f.category === activeCategory && activeCategory !== "All"}
                  isFavorite={favoriteSet.has(f.id)}
                  isPreviewSelected={previewStyleId === f.id}
                  a11yRisk={f.a11yRisk}
                  a11yNote={f.a11yNote}
                  onCopy={handleCardCopy}
                  onToggleFavorite={toggleFavorite}
                  onSelectPreview={handleSelectPreview}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {filtered.map((f) => (
                <FontCard
                  key={f.id}
                  id={f.id}
                  name={f.name}
                  category={f.category}
                  text={f.converted}
                  highlight={f.category === activeCategory && activeCategory !== "All"}
                  isFavorite={favoriteSet.has(f.id)}
                  isPreviewSelected={previewStyleId === f.id}
                  a11yRisk={f.a11yRisk}
                  a11yNote={f.a11yNote}
                  onCopy={handleCardCopy}
                  onToggleFavorite={toggleFavorite}
                  onSelectPreview={handleSelectPreview}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
