"use client";

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useDeferredValue,
  useRef,
  useSyncExternalStore,
  ChangeEvent,
} from "react";
import dynamic from "next/dynamic";
import {
  Search,
  LayoutGrid,
  LayoutList,
  Loader2,
  BookOpen,
  X,
  AlertCircle,
  RefreshCw,
  Hash,
  Layers,
  Star,
  Clock,
  Grid3x3,
  ScanText,
  Check,
} from "lucide-react";
import { CATEGORIES_HIERARCHY } from "./lib/categories";
import {
  fetchUnicodeData,
  fetchUnicodeBlocks,
  type UnicodeChar,
  type UnicodeBlock,
} from "./lib/unicodeService";
import { CharacterCard, CharacterListItem } from "./CharacterViews";
import { CharacterDetailModal } from "./CharacterDetailModal";

const StringInspectorTab = dynamic(
  () => import("./StringInspectorTab").then((m) => m.StringInspectorTab),
  {
    ssr: false,
    loading: () => (
      <div className="glass-card p-8 flex items-center justify-center gap-2 text-sm text-foreground/60">
        <Loader2 size={16} className="animate-spin text-quantum" />
        Loading String Inspector…
      </div>
    ),
  }
);

const PlaneBlockMap = dynamic(
  () => import("./PlaneBlockMap").then((m) => m.PlaneBlockMap),
  {
    ssr: false,
    loading: () => (
      <div className="glass-card p-8 flex items-center justify-center gap-2 text-sm text-foreground/60">
        <Loader2 size={16} className="animate-spin text-quantum" />
        Loading Block Map…
      </div>
    ),
  }
);

const CHARS_PER_PAGE = 120;

/* ─── Pre-indexed character for fast O(N) filtering without parseInt/lower ─ */
interface IndexedUnicodeChar extends UnicodeChar {
  code: number;
  nameLower: string;
  codeLower: string;
}

/* ─── SSR-safe localStorage hook via useSyncExternalStore ─────────────────── */
interface StoredTrayItem {
  codePoint: string;
  character: string;
  name: string;
}

function createTrayStore(storageKey: string) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedArr: StoredTrayItem[] = [];
  const EMPTY: StoredTrayItem[] = [];

  return {
    subscribe(cb: () => void) {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === storageKey) {
          cachedRaw = null;
          cb();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot(): StoredTrayItem[] {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw === cachedRaw) return cachedArr;
        cachedRaw = raw;
        const parsed = raw ? (JSON.parse(raw) as unknown) : [];
        cachedArr = Array.isArray(parsed)
          ? parsed.filter(
              (x): x is StoredTrayItem =>
                typeof x === "object" &&
                x !== null &&
                typeof (x as StoredTrayItem).codePoint === "string" &&
                typeof (x as StoredTrayItem).character === "string"
            )
          : [];
        return cachedArr;
      } catch {
        return EMPTY;
      }
    },
    getServerSnapshot(): StoredTrayItem[] {
      return EMPTY;
    },
    write(items: StoredTrayItem[]) {
      try {
        const sliced = items.slice(0, 24);
        const raw = JSON.stringify(sliced);
        cachedRaw = raw;
        cachedArr = sliced;
        window.localStorage.setItem(storageKey, raw);
        listeners.forEach((cb) => cb());
      } catch {
        // ignore quota errors
      }
    },
  };
}

const favStore = createTrayStore("unicode-favorites-v1");
const recentStore = createTrayStore("unicode-recent-copied-v1");

/* ─── Pagination (>=40px touch targets) ──────────────────────────────────── */
function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  const [draftInput, setDraftInput] = useState<string | null>(null);
  const input = draftInput ?? String(currentPage);

  if (totalPages <= 1) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(input, 10);
    if (!isNaN(n)) {
      onPageChange(Math.max(1, Math.min(n, totalPages)));
    }
    setDraftInput(null);
  };

  const btnCls =
    "min-w-[40px] min-h-[40px] px-3 rounded-lg text-xs font-mono border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/65 hover:bg-quantum/12 hover:text-quantum hover:border-quantum/35 transition-all disabled:opacity-30 disabled:cursor-not-allowed";

  const pageNums: (number | "…")[] = [];
  const delta = 2;
  for (let i = 1; i <= totalPages; i++) {
    if (
      i === 1 ||
      i === totalPages ||
      (i >= currentPage - delta && i <= currentPage + delta)
    ) {
      pageNums.push(i);
    } else if (pageNums[pageNums.length - 1] !== "…") {
      pageNums.push("…");
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 my-8">
      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          aria-label="First page"
          className={btnCls}
        >
          «
        </button>
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className={btnCls}
        >
          ‹ Prev
        </button>

        {pageNums.map((p, i) =>
          p === "…" ? (
            <span key={`ellipsis-${i}`} className="px-1 text-foreground/35 text-xs">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`min-w-[40px] min-h-[40px] rounded-lg text-xs font-mono transition-all border ${
                p === currentPage
                  ? "bg-quantum/20 text-quantum border-quantum/40 font-bold"
                  : "border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/55 hover:bg-quantum/12 hover:text-quantum hover:border-quantum/35"
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className={btnCls}
        >
          Next ›
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage === totalPages}
          aria-label="Last page"
          className={btnCls}
        >
          »
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <span className="text-xs font-mono text-foreground/45">Page</span>
        <input
          type="text"
          inputMode="numeric"
          value={input}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setDraftInput(e.target.value)}
          onBlur={() => setDraftInput(null)}
          aria-label="Jump to page"
          className="w-16 min-h-[40px] text-center text-xs font-mono bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-lg focus:ring-2 focus:ring-quantum/40 outline-none text-foreground/85"
        />
        <span className="text-xs font-mono text-foreground/45">
          of {totalPages.toLocaleString()}
        </span>
        <button type="submit" className={btnCls}>
          Go
        </button>
      </form>
    </div>
  );
}

/* ─── Loading skeleton ───────────────────────────────────────────────────── */
function LoadingSkeleton({ mode }: { mode: "grid" | "list" }) {
  if (mode === "list") {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="glass-card flex items-center gap-4 p-3 h-20 animate-pulse">
            <div className="w-14 h-14 rounded-xl bg-foreground/8 dark:bg-white/5 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3 bg-foreground/8 dark:bg-white/5 rounded w-2/3" />
              <div className="h-2.5 bg-foreground/8 dark:bg-white/5 rounded w-1/4" />
              <div className="h-2 bg-foreground/8 dark:bg-white/5 rounded w-1/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 2xl:grid-cols-[repeat(16,minmax(0,1fr))] gap-2">
      {Array.from({ length: 60 }).map((_, i) => (
        <div
          key={i}
          className="glass-card aspect-square animate-pulse"
          style={{ animationDelay: `${(i % 12) * 35}ms` }}
        />
      ))}
    </div>
  );
}

/* ─── Main App ───────────────────────────────────────────────────────────── */
export function UnicodeApp() {
  const [activeTab, setActiveTab] = useState<"explorer" | "inspector" | "map">("explorer");

  const [allChars, setAllChars] = useState<IndexedUnicodeChar[]>([]);
  const [charByHex, setCharByHex] = useState<Map<string, IndexedUnicodeChar>>(() => new Map());
  const [blocks, setBlocks] = useState<UnicodeBlock[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState("Connecting to unicode.org…");
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedBlock, setSelectedBlock] = useState("All");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedChar, setSelectedChar] = useState<UnicodeChar | null>(null);
  const [selectedCharBlock, setSelectedCharBlock] = useState<string | undefined>();

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const favorites = useSyncExternalStore(
    favStore.subscribe,
    favStore.getSnapshot,
    favStore.getServerSnapshot
  );
  const recentCopied = useSyncExternalStore(
    recentStore.subscribe,
    recentStore.getSnapshot,
    recentStore.getServerSnapshot
  );

  const favoriteSet = useMemo(
    () => new Set(favorites.map((f) => f.codePoint)),
    [favorites]
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  /* ── Data loading (pre-index numeric code & lowercase strings once!) ── */
  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setLoadingMessage("Fetching Unicode character database…");

    try {
      const [charData, blockData] = await Promise.all([
        fetchUnicodeData(),
        fetchUnicodeBlocks(),
      ]);

      const hexMap = new Map<string, IndexedUnicodeChar>();
      const indexed: IndexedUnicodeChar[] = charData.map((c) => {
        const entry: IndexedUnicodeChar = {
          ...c,
          code: parseInt(c.codePoint, 16),
          nameLower: c.name.toLowerCase(),
          codeLower: c.codePoint.toLowerCase(),
        };
        hexMap.set(c.codePoint.toUpperCase(), entry);
        return entry;
      });

      setAllChars(indexed);
      setCharByHex(hexMap);
      setBlocks(blockData);
      setLoadingMessage(`Loaded ${indexed.length.toLocaleString()} characters`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load Unicode data."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /* ── Block counts for Plane & Block Map (computed once when loaded) ── */
  const blockCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (allChars.length === 0 || blocks.length === 0) return counts;

    const sortedBlocks = [...blocks].sort((a, b) => a.startCode - b.startCode);
    let bIdx = 0;

    // Single pass assuming chars sorted by code point, with safe binary fallback if not
    for (let i = 0; i < allChars.length; i++) {
      const code = allChars[i].code;
      while (bIdx < sortedBlocks.length && sortedBlocks[bIdx].endCode < code) {
        bIdx++;
      }
      if (
        bIdx < sortedBlocks.length &&
        code >= sortedBlocks[bIdx].startCode &&
        code <= sortedBlocks[bIdx].endCode
      ) {
        const name = sortedBlocks[bIdx].name;
        counts.set(name, (counts.get(name) ?? 0) + 1);
      } else {
        // Fallback linear check in case dataset order varies
        const found = sortedBlocks.find((b) => code >= b.startCode && code <= b.endCode);
        if (found) counts.set(found.name, (counts.get(found.name) ?? 0) + 1);
      }
    }
    return counts;
  }, [allChars, blocks]);

  /* ── Filtering using pre-indexed fields + deferred search ── */
  const filtered = useMemo(() => {
    let chars = allChars;

    if (selectedBlock !== "All") {
      const block = blocks.find((b) => b.name === selectedBlock);
      if (block) {
        chars = chars.filter(
          (c) => c.code >= block.startCode && c.code <= block.endCode
        );
      }
    }

    if (selectedCategory !== "All") {
      chars =
        selectedCategory.length === 1
          ? chars.filter((c) => c.category.startsWith(selectedCategory))
          : chars.filter((c) => c.category === selectedCategory);
    }

    const trimmed = deferredSearch.trim();
    if (trimmed) {
      const q = trimmed.toLowerCase();
      const normalised = q.startsWith("u+") ? q.slice(2) : q;
      chars = chars.filter(
        (c) =>
          c.nameLower.includes(q) ||
          c.codeLower.includes(normalised) ||
          c.character === trimmed
      );
    }

    return chars;
  }, [allChars, blocks, selectedBlock, selectedCategory, deferredSearch]);

  const totalPages = Math.ceil(filtered.length / CHARS_PER_PAGE);

  const paginated = useMemo(() => {
    const start = (currentPage - 1) * CHARS_PER_PAGE;
    return filtered.slice(start, start + CHARS_PER_PAGE);
  }, [filtered, currentPage]);

  const resetPage = useCallback(() => setCurrentPage(1), []);

  /* ── Favorites & Recently Copied handlers ── */
  const handleToggleFavorite = useCallback(
    (char: UnicodeChar) => {
      const current = favStore.getSnapshot();
      const exists = current.some((f) => f.codePoint === char.codePoint);
      const next = exists
        ? current.filter((f) => f.codePoint !== char.codePoint)
        : [
            { codePoint: char.codePoint, character: char.character, name: char.name },
            ...current,
          ];
      favStore.write(next);
      notify(exists ? `Removed U+${char.codePoint} from favorites` : `Saved U+${char.codePoint} to favorites`);
    },
    [notify]
  );

  const handleRecordCopied = useCallback(
    (char: UnicodeChar) => {
      const current = recentStore.getSnapshot();
      const next = [
        { codePoint: char.codePoint, character: char.character, name: char.name },
        ...current.filter((r) => r.codePoint !== char.codePoint),
      ];
      recentStore.write(next);
      notify(`Copied "${char.character}" (U+${char.codePoint})`);
    },
    [notify]
  );

  /* ── Modal handlers ── */
  const handleSelect = useCallback(
    (char: UnicodeChar) => {
      const code = "code" in char && typeof (char as IndexedUnicodeChar).code === "number"
        ? (char as IndexedUnicodeChar).code
        : parseInt(char.codePoint, 16);
      const block = blocks.find((b) => code >= b.startCode && code <= b.endCode);
      setSelectedCharBlock(block?.name);
      setSelectedChar(char);
    },
    [blocks]
  );

  const handleInspectCodePoint = useCallback(
    (hex: string, fallbackChar: string) => {
      const found = charByHex.get(hex.toUpperCase());
      if (found) {
        handleSelect(found);
      } else {
        const code = parseInt(hex, 16);
        const block = blocks.find((b) => code >= b.startCode && code <= b.endCode);
        setSelectedCharBlock(block?.name);
        setSelectedChar({
          codePoint: hex.toUpperCase(),
          name: `Unicode Code Point U+${hex.toUpperCase()}`,
          character: fallbackChar,
          category: "Cn",
          combiningClass: "0",
          bidiClass: "",
          decomposition: "",
          numericValue: "",
          bidiMirrored: "",
          uppercase: "",
          lowercase: "",
          titlecase: "",
        });
      }
    },
    [charByHex, blocks, handleSelect]
  );

  const handleCloseModal = useCallback(() => {
    setSelectedChar(null);
    setSelectedCharBlock(undefined);
  }, []);

  const handlePageChange = useCallback(
    (page: number) => {
      if (page > 0 && page <= totalPages) {
        setCurrentPage(page);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [totalPages]
  );

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("All");
    setSelectedBlock("All");
    resetPage();
  };

  const hasActiveFilters =
    search !== "" || selectedCategory !== "All" || selectedBlock !== "All";

  const stats = useMemo(() => {
    if (allChars.length === 0) return null;
    const categories = new Set(allChars.map((c) => c.category.charAt(0))).size;
    return { total: allChars.length, blocks: blocks.length, categories };
  }, [allChars, blocks]);

  const openTrayItem = (item: StoredTrayItem) => {
    handleInspectCodePoint(item.codePoint, item.character);
  };

  return (
    <div className="space-y-5">
      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-background/95 dark:bg-[#0e172a]/95 border border-quantum/40 text-foreground text-xs font-medium shadow-2xl backdrop-blur-xl flex items-center gap-2 whitespace-nowrap"
        >
          <Check size={14} className="text-quantum shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Mode Tabs (Explorer / String & Grapheme Inspector / Plane & Block Map) */}
      <div className="flex flex-nowrap overflow-x-auto gap-2 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[
          { id: "explorer", label: "Character Explorer", icon: Hash },
          { id: "inspector", label: "String & Grapheme Inspector", icon: ScanText },
          { id: "map", label: "Plane & Block Map", icon: Grid3x3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`shrink-0 flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium border transition-all ${
                active
                  ? "bg-quantum/18 text-quantum border-quantum/40 font-semibold shadow-sm"
                  : "bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/65 border-foreground/10 dark:border-white/8 hover:text-foreground"
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Favorites & Recently Copied Tray (persisted in localStorage) */}
      {(favorites.length > 0 || recentCopied.length > 0) && (
        <div className="glass-card p-3 sm:p-3.5 border border-foreground/10 dark:border-white/8 space-y-2.5">
          {favorites.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="shrink-0 flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
                <Star size={11} className="fill-current" />
                Favorites
              </span>
              {favorites.map((item) => (
                <button
                  key={item.codePoint}
                  type="button"
                  onClick={() => openTrayItem(item)}
                  title={`${item.name} (U+${item.codePoint})`}
                  className="shrink-0 flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg bg-amber-500/10 border border-amber-500/25 hover:border-amber-500/50 text-xs transition-colors"
                >
                  <span className="text-base leading-none">{item.character}</span>
                  <span className="font-mono text-[10px] text-foreground/60">
                    U+{item.codePoint}
                  </span>
                </button>
              ))}
            </div>
          )}

          {recentCopied.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="shrink-0 flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-quantum">
                <Clock size={11} />
                Recent
              </span>
              {recentCopied.slice(0, 12).map((item) => (
                <button
                  key={item.codePoint}
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(item.character).then(() => {
                      notify(`Copied "${item.character}" (U+${item.codePoint})`);
                    });
                  }}
                  title={`Click to copy ${item.name} (U+${item.codePoint})`}
                  className="shrink-0 flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg bg-foreground/[0.04] dark:bg-white/[0.04] border border-foreground/10 dark:border-white/8 hover:border-quantum/40 text-xs transition-colors"
                >
                  <span className="text-base leading-none">{item.character}</span>
                  <span className="font-mono text-[10px] text-foreground/55">
                    {item.codePoint}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => recentStore.write([])}
                className="shrink-0 text-[10px] font-mono text-foreground/45 hover:text-crimson px-2 min-h-[32px]"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Tab 2: String & Grapheme Inspector ── */}
      {activeTab === "inspector" && (
        <StringInspectorTab
          onInspectCodePoint={handleInspectCodePoint}
          onNotify={notify}
        />
      )}

      {/* ── Tab 3: Plane & Block Overview Map ── */}
      {activeTab === "map" && (
        isLoading ? (
          <div className="glass-card p-8 flex items-center justify-center gap-2 text-sm text-foreground/60">
            <Loader2 size={16} className="animate-spin text-quantum" />
            Loading block map…
          </div>
        ) : (
          <PlaneBlockMap
            blocks={blocks}
            blockCounts={blockCounts}
            onSelectBlock={(blockName) => {
              setSelectedBlock(blockName);
              setSelectedCategory("All");
              setSearch("");
              resetPage();
              setActiveTab("explorer");
              notify(`Filtered to ${blockName}`);
            }}
          />
        )
      )}

      {/* ── Tab 1: Explorer ── */}
      {activeTab === "explorer" && (
        <div className="space-y-5">
          {stats && !isLoading && !error && (
            <div className="flex flex-wrap gap-4 text-xs font-mono text-foreground/50">
              <span className="flex items-center gap-1.5">
                <Hash size={11} className="text-quantum/70" />
                {stats.total.toLocaleString()} characters
              </span>
              <span className="flex items-center gap-1.5">
                <Layers size={11} className="text-quantum/70" />
                {stats.blocks} script blocks
              </span>
              <span className="flex items-center gap-1.5">
                <BookOpen size={11} className="text-quantum/70" />
                {stats.categories} major categories
              </span>
            </div>
          )}

          {/* Search bar */}
          <div className="relative w-full">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground/40 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search by name, U+ code point, or paste a character…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetPage();
              }}
              className="w-full pl-11 pr-11 min-h-[46px] rounded-2xl glass border border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/25 text-sm text-foreground placeholder:text-foreground/40 focus:outline-none focus:border-quantum/50 focus:ring-2 focus:ring-quantum/20 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  resetPage();
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-foreground/45 hover:text-foreground transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filters row — fixed dark & light mode <select> contrast! */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                resetPage();
              }}
              aria-label="Filter by Unicode category"
              className="flex-1 px-4 min-h-[44px] rounded-xl border border-foreground/15 dark:border-white/12 bg-background text-foreground text-sm focus:outline-none focus:border-quantum/50 transition-all cursor-pointer"
            >
              <option value="All" className="bg-background text-foreground">
                All Categories
              </option>
              {Object.entries(CATEGORIES_HIERARCHY).map(([mainCode, { name, subgroups }]) => (
                <optgroup
                  key={mainCode}
                  label={name}
                  className="bg-background text-foreground font-semibold"
                >
                  <option value={mainCode} className="bg-background text-foreground font-normal">
                    All {name}s
                  </option>
                  {subgroups.map((s) => (
                    <option
                      key={s.code}
                      value={s.code}
                      className="bg-background text-foreground font-normal"
                    >
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <select
              value={selectedBlock}
              onChange={(e) => {
                setSelectedBlock(e.target.value);
                resetPage();
              }}
              aria-label="Filter by script block"
              className="flex-1 px-4 min-h-[44px] rounded-xl border border-foreground/15 dark:border-white/12 bg-background text-foreground text-sm focus:outline-none focus:border-quantum/50 transition-all cursor-pointer"
            >
              <option value="All" className="bg-background text-foreground">
                All Script Blocks
              </option>
              {blocks.map((b) => (
                <option key={b.name} value={b.name} className="bg-background text-foreground">
                  {b.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 shrink-0">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="flex items-center gap-1.5 text-xs font-mono text-crimson border border-crimson/25 bg-crimson/10 px-3 min-h-[44px] rounded-xl hover:bg-crimson/15 transition-colors"
                >
                  <X size={12} /> Clear
                </button>
              )}

              <div className="flex items-center gap-1 glass rounded-xl p-1 border border-foreground/12 dark:border-white/10">
                {(["grid", "list"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setViewMode(v)}
                    aria-label={v === "grid" ? "Grid view" : "List view"}
                    className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg transition-all duration-200 ${
                      viewMode === v
                        ? "bg-quantum/20 text-quantum"
                        : "text-foreground/50 hover:text-foreground"
                    }`}
                  >
                    {v === "grid" ? <LayoutGrid size={16} /> : <LayoutList size={16} />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Results count */}
          {!isLoading && !error && allChars.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-foreground/45">
              <span>
                Showing{" "}
                {filtered.length === 0
                  ? 0
                  : ((currentPage - 1) * CHARS_PER_PAGE + 1).toLocaleString()}
                –{Math.min(currentPage * CHARS_PER_PAGE, filtered.length).toLocaleString()} of{" "}
                <span className="text-quantum font-semibold">
                  {filtered.length.toLocaleString()}
                </span>
                {hasActiveFilters && (
                  <span className="text-foreground/35">
                    {" "}
                    (filtered from {allChars.length.toLocaleString()})
                  </span>
                )}
              </span>
              {totalPages > 1 && (
                <span>
                  Page {currentPage} / {totalPages.toLocaleString()}
                </span>
              )}
            </div>
          )}

          {/* Content */}
          {isLoading ? (
            <div className="space-y-6">
              <div className="flex items-center gap-3 p-4 rounded-2xl border border-quantum/25 bg-quantum/8">
                <Loader2 size={18} className="text-quantum animate-spin shrink-0" />
                <div>
                  <p className="text-sm text-foreground/80 font-medium">{loadingMessage}</p>
                  <p className="text-xs text-foreground/50 mt-0.5">
                    Fetching from unicode.org via secure server proxy…
                  </p>
                </div>
              </div>
              <LoadingSkeleton mode={viewMode} />
            </div>
          ) : error ? (
            <div className="p-6 rounded-2xl border border-crimson/30 bg-crimson/8 space-y-4">
              <div className="flex items-start gap-3">
                <AlertCircle size={20} className="text-crimson shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-crimson">
                    Failed to load Unicode data
                  </p>
                  <p className="text-xs text-foreground/60 mt-1">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={loadData}
                className="flex items-center gap-2 text-xs font-medium px-4 min-h-[40px] rounded-xl border border-quantum/35 bg-quantum/12 text-quantum hover:bg-quantum/22 transition-colors"
              >
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-foreground/45">
              <BookOpen size={40} className="text-foreground/20" />
              <p className="text-sm font-medium">No characters found</p>
              <p className="text-xs">Try a different search term or filter.</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-2 text-xs text-quantum hover:underline transition-colors min-h-[36px]"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <>
              <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 2xl:grid-cols-[repeat(16,minmax(0,1fr))] gap-2">
                {paginated.map((char) => (
                  <CharacterCard
                    key={char.codePoint}
                    character={char}
                    isFavorite={favoriteSet.has(char.codePoint)}
                    onSelect={handleSelect}
                    onCopied={handleRecordCopied}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                {paginated.map((char) => (
                  <CharacterListItem
                    key={char.codePoint}
                    character={char}
                    isFavorite={favoriteSet.has(char.codePoint)}
                    onSelect={handleSelect}
                    onCopied={handleRecordCopied}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </>
          )}
        </div>
      )}

      {/* Character detail modal */}
      {selectedChar && (
        <CharacterDetailModal
          character={selectedChar}
          blockName={selectedCharBlock}
          isFavorite={favoriteSet.has(selectedChar.codePoint)}
          onToggleFavorite={handleToggleFavorite}
          onCopied={handleRecordCopied}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}
