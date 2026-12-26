"use client";

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
  useDeferredValue,
} from "react";
import { Columns2, Heart, Search, X } from "lucide-react";
import {
  SHAPES,
  MODEL_OPTIONS,
  STYLE_QUICK_PICKS,
  STYLE_LABEL_TO_VALUE,
  MODEL_LABEL_TO_VALUE,
  type ImageEntry,
} from "./components/types";
import { GalleryCard } from "./components/GalleryCard";
import { LightboxModal } from "./components/LightboxModal";
import { CompareModal } from "./components/CompareModal";
import "./imgen.css";

const API_BASE = "https://image.pollinations.ai/prompt";

const RANDOM_PROMPTS = [
  "A mystical anime girl with flowing galaxy hair, wearing a celestial kimono, floating among stars and nebulae",
  "A cyberpunk samurai standing on a neon-lit rooftop in Neo Tokyo at night, rain pouring, holographic billboards reflecting on puddle water",
  "A magical ancient forest with bioluminescent mushrooms, fairy lights, crystal-clear stream, towering mossy willow trees",
  "A steampunk airship navigating through golden thunderclouds at sunset, polished brass gears and glowing steam copper pipes",
  "An ethereal underwater palace carved from iridescent coral and pearls, bioluminescent manta rays and jellyfish swimming around",
  "A majestic dragon perched on a snow-capped alpine mountain peak, vibrant aurora borealis dancing across the midnight sky",
  "A cozy traditional Japanese ramen shop in autumn, warm paper lanterns, steam rising from bowls, falling crimson maple leaves",
  "A futuristic deep space research station orbiting a banded violet gas giant, sleek glass domes, distant galaxy clusters",
  "An enchanted grand library with floating leatherbound books, glowing arcane runes on stone arches, spiral crystal staircase",
  "A nine-tailed kitsune fox spirit with glowing cyan tails, cherry blossom petals drifting around a moonlit Shinto shrine",
  "Cinematic portrait of a courageous desert nomad warrior, golden hour rim light, intricate embroidered silk garments, windblown sands",
  "Retro 90s anime aesthetic of a teenager riding a motorcycle along a coastal highway at twilight, lo-fi nostalgic vibes",
  "Isometric 3D miniature diorama of a lush floating bonsai island, miniature waterfall cascading into clouds, glowing miniature cottage",
  "Hyperdetailed studio portrait of an owl with feathers made of polished obsidian and gold leaf, piercing amber eyes, dark velvet background",
  "Vibrant watercolor painting of Venice canals during sunrise, soft pastel reflections in gentle rippling water, gondolas moored",
];

const PRESETS = [
  { label: "FHD 1080p", w: 1920, h: 1080 },
  { label: "QHD 1440p", w: 2560, h: 1440 },
  { label: "4K UHD", w: 3840, h: 2160 },
  { label: "Mobile (9:16)", w: 1080, h: 1920 },
  { label: "2K Square", w: 2048, h: 2048 },
  { label: "Banner (3:1)", w: 1500, h: 500 },
];

const NEGATIVE_CHIPS = [
  "blurry",
  "low quality",
  "distorted",
  "bad anatomy",
  "watermark",
  "text",
  "deformed",
  "extra limbs",
];

const LIGHTING = [
  "soft golden hour rim lighting",
  "dramatic cinematic chiaroscuro lighting",
  "ethereal moonlight radiance",
  "vibrant cyberpunk neon illumination",
  "atmospheric volumetric god rays",
  "soft diffused studio box lighting",
];

const ATMO = [
  "dreamlike and surreal atmosphere",
  "moody and mysterious cinematic ambiance",
  "serene and peaceful tranquil vibes",
  "epic, legendary and grandiose scale",
  "vibrant, energetic and electric aura",
];

const COMP = [
  "rule of thirds composition",
  "symmetrical centered heroic framing",
  "extreme macro close-up detail",
  "sweeping cinematic wide-angle panorama",
  "dramatic low-angle perspective",
];

const QUAL = [
  "ultra detailed 8K resolution masterpiece",
  "photorealistic render quality, Unreal Engine 5 render",
  "masterpiece digital illustration, sharp focus",
  "highly detailed concept art, trending on ArtStation",
  "hyperrealistic fine textures and crisp contours",
];

const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

interface Toast {
  id: string;
  msg: string;
  type: "af-success" | "af-error" | "af-info";
}

const STORAGE_KEY_COUNT = "artforge_count";
const STORAGE_KEY_HISTORY = "artforge_history_v2";
const STORAGE_KEY_FAVORITES = "artforge_favorites_v1";

export default function ImgenApp() {
  const [prompt, setPrompt] = useState("");
  const [negative, setNegative] = useState(
    "blurry, low quality, distorted, deformed, ugly, bad anatomy, bad proportions, watermark, text, signature"
  );
  const [negOpen, setNegOpen] = useState(false);
  const [style, setStyle] = useState(
    "anime style, detailed anime art, vibrant colors, makoto shinkai aesthetic"
  );
  const [model, setModel] = useState("flux");
  const [shape, setShape] = useState("square");
  const [customW, setCustomW] = useState(1024);
  const [customH, setCustomH] = useState(1024);
  const [seed, setSeed] = useState(-1);
  const [batchCount, setBatchCount] = useState<1 | 2 | 4>(1);
  const [generating, setGenerating] = useState(false);

  // Mobile Create / Gallery segmented tab state
  const [mobileTab, setMobileTab] = useState<"create" | "gallery">("create");

  // Gallery search & filter
  const [gallerySearch, setGallerySearch] = useState("");
  const deferredSearch = useDeferredValue(gallerySearch);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  // Favorites persisted in localStorage
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_FAVORITES);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Comparison slider state
  const [compareSelection, setCompareSelection] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Lazy initialize counter & history
  const [genCount, setGenCount] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    try {
      const stored = localStorage.getItem(STORAGE_KEY_COUNT);
      return stored ? parseInt(stored, 10) : 0;
    } catch {
      return 0;
    }
  });

  const [images, setImages] = useState<ImageEntry[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed.map((item: ImageEntry) => ({
            ...item,
            loading: false,
          }));
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const styleRef = useRef<HTMLSelectElement>(null);
  const modelRef = useRef<HTMLSelectElement>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const activePreloadsRef = useRef<Set<HTMLImageElement>>(new Set());
  const toastTimersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  // Clean up all preload Image listeners and toast timers on unmount
  useEffect(() => {
    mountedRef.current = true;
    const preloads = activePreloadsRef;
    const timers = toastTimersRef;
    return () => {
      mountedRef.current = false;
      preloads.current.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
      preloads.current.clear();
      timers.current.forEach((tid) => window.clearTimeout(tid));
      timers.current = [];
    };
  }, []);

  // Persist favorites
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const saveImagesHistory = useCallback((items: ImageEntry[]) => {
    try {
      const toSave = items
        .filter((item) => !item.error)
        .slice(0, 24)
        .map((item) => ({ ...item, loading: false }));
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(toSave));
    } catch {
      // Storage quota or disabled
    }
  }, []);

  const toast = useCallback(
    (msg: string, type: "af-success" | "af-error" | "af-info" = "af-success") => {
      const id = Date.now().toString() + Math.random().toString(36).slice(2, 6);
      setToasts((t) => [...t.slice(-3), { id, msg, type }]);
      const tid = window.setTimeout(() => {
        if (mountedRef.current) {
          setToasts((t) => t.filter((x) => x.id !== id));
        }
        toastTimersRef.current = toastTimersRef.current.filter((x) => x !== tid);
      }, 3200);
      toastTimersRef.current.push(tid);
    },
    []
  );

  const getDims = useCallback(() => {
    if (shape === "custom") {
      return {
        w: Math.max(64, Math.min(4096, customW)),
        h: Math.max(64, Math.min(4096, customH)),
      };
    }
    const s = SHAPES.find((sh) => sh.id === shape);
    return s ? { w: s.w, h: s.h } : { w: 1024, h: 1024 };
  }, [shape, customW, customH]);

  const preloadEntry = useCallback(
    (
      entry: ImageEntry,
      onSettled?: (ok: boolean) => void
    ) => {
      const img = new Image();
      img.referrerPolicy = "no-referrer";
      activePreloadsRef.current.add(img);

      const finish = (ok: boolean) => {
        img.onload = null;
        img.onerror = null;
        activePreloadsRef.current.delete(img);
        if (!mountedRef.current) return;

        setImages((prev) => {
          const updated = prev.map((e) =>
            e.id === entry.id ? { ...e, loading: false, error: !ok } : e
          );
          if (ok) saveImagesHistory(updated);
          return updated;
        });
        onSettled?.(ok);
      };

      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = entry.url;
    },
    [saveImagesHistory]
  );

  const runBatch = useCallback(
    (params: {
      promptText: string;
      styleVal: string;
      styleLabel: string;
      modelVal: string;
      modelLabel: string;
      negText: string;
      w: number;
      h: number;
      baseSeed: number;
      count: number;
    }) => {
      const {
        promptText,
        styleVal,
        styleLabel,
        modelVal,
        modelLabel,
        negText,
        w,
        h,
        baseSeed,
        count,
      } = params;

      setGenerating(true);
      if (typeof window !== "undefined" && window.innerWidth <= 900) {
        setMobileTab("gallery");
      }

      const fullPrompt = styleVal ? `${promptText}, ${styleVal}` : promptText;
      const newEntries: ImageEntry[] = [];
      const now = Date.now();

      for (let i = 0; i < count; i++) {
        const imgSeed = count === 1 ? baseSeed : baseSeed + i * 173;
        const urlParams = new URLSearchParams({
          width: String(w),
          height: String(h),
          seed: String(imgSeed),
          model: modelVal,
          nologo: "true",
          nofeed: "true",
        });
        if (negText.trim()) {
          urlParams.set("negative_prompt", negText.trim());
        }
        const url = `${API_BASE}/${encodeURIComponent(fullPrompt)}?${urlParams.toString()}`;
        const id = `${now}-${i}-${Math.random().toString(36).slice(2, 6)}`;

        newEntries.push({
          id,
          url,
          prompt: promptText,
          fullPrompt,
          negativePrompt: negText.trim() || undefined,
          style: styleLabel,
          styleValue: styleVal,
          model: modelLabel,
          modelValue: modelVal,
          seed: imgSeed,
          w,
          h,
          loading: true,
          error: false,
          timestamp: now,
        });
      }

      setImages((prev) => [...newEntries, ...prev]);

      let completed = 0;
      let failures = 0;
      newEntries.forEach((entry) => {
        preloadEntry(entry, (ok) => {
          completed++;
          if (!ok) failures++;
          if (completed >= newEntries.length) {
            setGenerating(false);
            if (failures === 0) {
              toast(
                count > 1
                  ? `Generated ${count} images successfully!`
                  : "Image generated successfully!",
                "af-success"
              );
            } else {
              toast("Failed to generate one or more images.", "af-error");
            }
          }
        });
      });

      setGenCount((prevCount) => {
        const nc = prevCount + count;
        try {
          localStorage.setItem(STORAGE_KEY_COUNT, String(nc));
        } catch {
          // ignore
        }
        return nc;
      });
    },
    [preloadEntry, toast]
  );

  const generate = useCallback(() => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      toast("Please enter a description for your image first!", "af-error");
      return;
    }
    if (generating) return;

    const dims = getDims();
    const modelLabel =
      MODEL_OPTIONS.find((m) => m.value === model)?.label ||
      modelRef.current?.options[modelRef.current.selectedIndex]?.text ||
      model;
    const styleLabel =
      styleRef.current?.options[styleRef.current.selectedIndex]?.text ||
      (style ? style : "None");
    const baseSeed = seed === -1 ? Math.floor(Math.random() * 999999) : seed;

    runBatch({
      promptText: trimmedPrompt,
      styleVal: style,
      styleLabel,
      modelVal: model,
      modelLabel,
      negText: negative,
      w: dims.w,
      h: dims.h,
      baseSeed,
      count: batchCount,
    });
  }, [prompt, generating, getDims, style, model, seed, negative, batchCount, runBatch, toast]);

  /* ── Retry failed entry in place ── */
  const retryEntry = useCallback(
    (entry: ImageEntry) => {
      const refreshed: ImageEntry = {
        ...entry,
        loading: true,
        error: false,
        timestamp: Date.now(),
      };
      setImages((prev) =>
        prev.map((e) => (e.id === entry.id ? refreshed : e))
      );
      preloadEntry(refreshed, (ok) => {
        toast(
          ok ? "Retry succeeded!" : "Retry failed — server may be busy.",
          ok ? "af-success" : "af-error"
        );
      });
    },
    [preloadEntry, toast]
  );

  /* ── Generate variation (seed + 1) from completed card or lightbox ── */
  const generateVariation = useCallback(
    (entry: ImageEntry) => {
      if (generating) {
        toast("Please wait for the current batch to finish.", "af-info");
        return;
      }
      const resolvedStyle =
        entry.styleValue ?? STYLE_LABEL_TO_VALUE[entry.style] ?? style;
      const resolvedModel =
        entry.modelValue ?? MODEL_LABEL_TO_VALUE[entry.model] ?? model;

      setLightboxId(null);
      runBatch({
        promptText: entry.prompt,
        styleVal: resolvedStyle,
        styleLabel: entry.style || "None",
        modelVal: resolvedModel,
        modelLabel: entry.model || resolvedModel,
        negText: entry.negativePrompt ?? negative,
        w: entry.w,
        h: entry.h,
        baseSeed: entry.seed + 1,
        count: 1,
      });
      toast(`Generating variation (seed #${entry.seed + 1})…`, "af-info");
    },
    [generating, style, model, negative, runBatch, toast]
  );

  const enhance = useCallback(() => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      toast("Enter a prompt first to enhance it", "af-error");
      return;
    }
    const additions = [pick(LIGHTING), pick(ATMO), pick(COMP), pick(QUAL)];
    const filteredAdditions = additions.filter(
      (token) => !trimmed.toLowerCase().includes(token.toLowerCase())
    );
    if (filteredAdditions.length === 0) {
      toast("Prompt is already richly detailed!", "af-info");
      return;
    }
    setPrompt(`${trimmed}, ${filteredAdditions.join(", ")}`);
    toast("Prompt enhanced with artistic details!", "af-success");
  }, [prompt, toast]);

  const download = useCallback(
    async (url: string, imgSeed: number) => {
      const fn = `artforge-${imgSeed}.png`;
      try {
        const res = await fetch(url, {
          mode: "cors",
          referrerPolicy: "no-referrer",
        });
        if (!res.ok) throw new Error("Fetch failed");
        const blob = await res.blob();

        // Native file picker if supported (desktop Chrome/Edge)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((window as any).showSaveFilePicker) {
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const handle = await (window as any).showSaveFilePicker({
              suggestedName: fn,
              types: [
                {
                  description: "Image file",
                  accept: { [blob.type || "image/png"]: [".png", ".jpg"] },
                },
              ],
            });
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            toast("Image saved to your computer!", "af-success");
            return;
          } catch (e: unknown) {
            if ((e as { name?: string }).name === "AbortError") return;
          }
        }

        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = fn;
        document.body.appendChild(a);
        a.click();
        window.setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(objectUrl);
        }, 3000);
        toast("Download started!", "af-success");
      } catch {
        window.open(url, "_blank", "noopener,noreferrer");
        toast("Opening image — long-press or right-click to save", "af-info");
      }
    },
    [toast]
  );

  const deleteImage = useCallback(
    (id: string, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      setImages((prev) => {
        const updated = prev.filter((img) => img.id !== id);
        saveImagesHistory(updated);
        return updated;
      });
      setFavorites((prev) => prev.filter((fid) => fid !== id));
      setCompareSelection((prev) => prev.filter((cid) => cid !== id));
      setLightboxId((curr) => (curr === id ? null : curr));
      toast("Image removed from gallery", "af-info");
    },
    [saveImagesHistory, toast]
  );

  const confirmClearAll = useCallback(() => {
    setImages([]);
    setFavorites([]);
    setCompareSelection([]);
    setLightboxId(null);
    setConfirmClear(false);
    try {
      localStorage.removeItem(STORAGE_KEY_HISTORY);
      localStorage.removeItem(STORAGE_KEY_FAVORITES);
    } catch {
      // ignore
    }
    toast("Gallery cleared", "af-info");
  }, [toast]);

  const copyPromptText = useCallback(
    (text: string) => {
      if (!text) return;
      navigator.clipboard?.writeText(text);
      toast("Prompt copied to clipboard!", "af-success");
    },
    [toast]
  );

  /* ── Restore ALL settings: prompt, negative, style, model, w, h, seed ── */
  const reuseImageSettings = useCallback(
    (item: ImageEntry) => {
      setPrompt(item.prompt);
      if (typeof item.negativePrompt === "string") {
        setNegative(item.negativePrompt);
      }

      const resolvedStyle =
        item.styleValue !== undefined
          ? item.styleValue
          : STYLE_LABEL_TO_VALUE[item.style];
      if (resolvedStyle !== undefined) {
        setStyle(resolvedStyle);
      }

      const resolvedModel =
        item.modelValue !== undefined
          ? item.modelValue
          : MODEL_LABEL_TO_VALUE[item.model];
      if (resolvedModel !== undefined) {
        setModel(resolvedModel);
      }

      const matchedShape = SHAPES.find(
        (s) => s.w === item.w && s.h === item.h
      );
      if (matchedShape) {
        setShape(matchedShape.id);
      } else {
        setShape("custom");
        setCustomW(item.w);
        setCustomH(item.h);
      }

      if (item.seed !== undefined) setSeed(item.seed);
      setLightboxId(null);
      setMobileTab("create");
      window.scrollTo({ top: 0, behavior: "smooth" });
      toast("All settings restored into studio!", "af-success");
    },
    [toast]
  );

  const toggleFavorite = useCallback((id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const toggleCompare = useCallback(
    (id: string, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      setCompareSelection((prev) => {
        if (prev.includes(id)) {
          return prev.filter((x) => x !== id);
        }
        const next = prev.length >= 2 ? [prev[1], id] : [...prev, id];
        if (next.length === 2) {
          toast("2 images selected — click Compare A/B to wipe-compare!", "af-info");
        }
        return next;
      });
    },
    [toast]
  );

  const openCompareWith = useCallback(
    (id: string) => {
      const completed = images.filter((i) => !i.loading && !i.error);
      if (completed.length < 2) {
        toast("Generate at least 2 images to compare!", "af-info");
        return;
      }
      const other = completed.find((i) => i.id !== id) ?? completed[0];
      setCompareSelection([id, other.id]);
      setLightboxId(null);
      setCompareOpen(true);
    },
    [images, toast]
  );

  const addNegativeChip = useCallback(
    (chip: string) => {
      if (negative.toLowerCase().includes(chip.toLowerCase())) return;
      setNegative((prev) => (prev ? `${prev}, ${chip}` : chip));
      toast(`Added "${chip}" to filter`, "af-info");
    },
    [negative, toast]
  );

  const handleOpenModal = useCallback((img: ImageEntry) => {
    setLightboxId(img.id);
  }, []);

  // Keyboard shortcut Ctrl+Enter to generate
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        generate();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [generate]);

  const completedImages = useMemo(
    () => images.filter((img) => !img.loading && !img.error),
    [images]
  );

  const filteredImages = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return images.filter((img) => {
      if (favoritesOnly && !favoriteSet.has(img.id)) return false;
      if (!q) return true;
      return (
        img.prompt.toLowerCase().includes(q) ||
        img.style.toLowerCase().includes(q) ||
        img.model.toLowerCase().includes(q) ||
        String(img.seed).includes(q)
      );
    });
  }, [images, deferredSearch, favoritesOnly, favoriteSet]);

  const dims = getDims();
  const megapixels = ((dims.w * dims.h) / 1e6).toFixed(1);
  const canCompare = completedImages.length >= 2;
  const compareLeftId = compareSelection[0] || completedImages[0]?.id || "";
  const compareRightId =
    compareSelection[1] ||
    completedImages.find((i) => i.id !== compareLeftId)?.id ||
    compareLeftId;

  return (
    <div className="af-root min-h-[calc(100dvh-44px)] w-full celestial-bg">
      {/* Sticky Mobile Segmented Tab Bar (<= 900px) */}
      <div className="af-mobile-tabs" role="tablist" aria-label="Studio sections">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "create"}
          className={`af-mobile-tab ${mobileTab === "create" ? "is-active" : ""}`}
          onClick={() => setMobileTab("create")}
        >
          ✨ Create
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "gallery"}
          className={`af-mobile-tab ${mobileTab === "gallery" ? "is-active" : ""}`}
          onClick={() => setMobileTab("gallery")}
        >
          🖼️ Gallery ({images.length})
        </button>
      </div>

      <div className="w-full px-3 sm:px-4 lg:px-5 py-3 sm:py-4">
        {/* Main layout */}
        <div className="af-layout">
          {/* Controls Panel */}
          <aside
            className={`af-panel af-controls ${
              mobileTab !== "create" ? "af-mobile-hidden" : ""
            }`}
          >
            <div className="af-panel-header">
              <h2 className="af-panel-title">
                <span>⚙️</span> Studio Controls
              </h2>
              <div className="af-stat-badge">
                <span>🎨</span>
                <span className="af-stat-value">{genCount}</span>
                <span className="af-stat-label">Generated</span>
              </div>
            </div>

            {/* Prompt */}
            <div className="af-section">
              <div className="af-label-row">
                <label htmlFor="promptInput" className="af-label">
                  Description / Prompt
                </label>
                <div className="af-label-actions">
                  <button
                    type="button"
                    className="af-action-btn"
                    onClick={() => {
                      const next =
                        RANDOM_PROMPTS[
                          Math.floor(Math.random() * RANDOM_PROMPTS.length)
                        ];
                      setPrompt(next);
                      toast("Random prompt loaded!", "af-info");
                    }}
                  >
                    🎲 Random
                  </button>
                  <button
                    type="button"
                    className="af-action-btn af-enhance"
                    onClick={enhance}
                    title="Add artistic and cinematic tokens to your prompt"
                  >
                    ✨ Enhance
                  </button>
                </div>
              </div>
              <textarea
                id="promptInput"
                className="af-textarea"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe your vision in detail...&#10;&#10;e.g., A cyberpunk samurai standing on a neon-lit rooftop in Tokyo at night, rain pouring, holographic billboards"
              />
            </div>

            {/* Negative Prompt / Filter */}
            <div className="af-section">
              <div className="af-label-row">
                <label htmlFor="negativeInput" className="af-label">
                  Avoid / Filter Out
                </label>
                <button
                  type="button"
                  className="af-action-btn af-toggle-btn"
                  onClick={() => setNegOpen((v) => !v)}
                  aria-expanded={negOpen}
                >
                  <span>{negOpen ? "Hide" : "Customize"}</span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={`af-chevron ${negOpen ? "af-open" : ""}`}
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 mt-1">
                {NEGATIVE_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className={`af-chip ${
                      negative.toLowerCase().includes(chip) ? "af-chip-active" : ""
                    }`}
                    onClick={() => addNegativeChip(chip)}
                  >
                    +{chip}
                  </button>
                ))}
              </div>

              <div className={`af-collapsible ${negOpen ? "" : "af-collapsed"}`}>
                <textarea
                  id="negativeInput"
                  className="af-textarea af-small"
                  rows={2}
                  value={negative}
                  onChange={(e) => setNegative(e.target.value)}
                  placeholder="Things to avoid (e.g. blurry, low quality, deformed, text)..."
                />
              </div>
            </div>

            {/* Visual Quick-Pick Style Grid + Full Style Select */}
            <div className="af-section">
              <label htmlFor="artStyleSelect" className="af-label">
                Art Style
              </label>
              <div className="af-style-grid" role="group" aria-label="Quick style presets">
                {STYLE_QUICK_PICKS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    className={`af-style-chip ${style === sp.value ? "is-active" : ""}`}
                    onClick={() => setStyle(sp.value)}
                  >
                    <span
                      className="af-style-swatch"
                      style={{ background: sp.gradient }}
                    >
                      {sp.emoji}
                    </span>
                    <span className="af-style-chip-label">{sp.label}</span>
                  </button>
                ))}
              </div>
              <div className="af-select-wrap mt-1">
                <select
                  id="artStyleSelect"
                  ref={styleRef}
                  className="af-select"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                >
                  <option value="">None (Raw Prompt Only)</option>
                  <optgroup label="🎨 Anime & Manga">
                    <option value="anime style, detailed anime art, vibrant colors, makoto shinkai aesthetic">
                      Anime (Makoto Shinkai)
                    </option>
                    <option value="chibi style, cute chibi character, kawaii, vibrant pastel colors">
                      Chibi (Kawaii)
                    </option>
                    <option value="manga style, black and white manga, ink drawing, cross-hatching, screentone">
                      Manga (Monochrome Ink)
                    </option>
                    <option value="90s anime style, retro anime, cel shading, VHS aesthetic, vintage anime screencap">
                      90s Retro Anime (Cel Shaded)
                    </option>
                    <option value="studio ghibli style, whimsical, soft hand-painted colors, detailed lush background, hayao miyazaki">
                      Studio Ghibli (Hand-Painted)
                    </option>
                  </optgroup>
                  <optgroup label="🖼️ Artistic & Fine Art">
                    <option value="oil painting style, rich impasto textured brushstrokes, classical oil on canvas">
                      Oil Painting (Classical)
                    </option>
                    <option value="watercolor painting, soft washes, delicate bleeding colors, ethereal paper texture">
                      Watercolor (Ethereal)
                    </option>
                    <option value="digital art, highly detailed, sharp rendering, vibrant lighting, masterpiece illustration">
                      Digital Art (Modern)
                    </option>
                    <option value="concept art, professional production art, cinematic, atmospheric, trending on ArtStation">
                      Concept Art (Production)
                    </option>
                    <option value="pixel art, retro 16-bit arcade game style, clean pixel grid, nostalgic palette">
                      Pixel Art (16-Bit)
                    </option>
                  </optgroup>
                  <optgroup label="📸 Photography & Realism">
                    <option value="photorealistic, 8k professional photography, high-end DSLR, 85mm lens, f/1.4 aperture, natural lighting">
                      Photorealistic (DSLR 8K)
                    </option>
                    <option value="cinematic photography, 35mm film stock, anamorphic lens, dramatic chiaroscuro, film grain">
                      Cinematic Film (35mm)
                    </option>
                    <option value="portrait photography, studio lighting, soft rim light, sharp focus, 85mm portraiture">
                      Studio Portrait Photo
                    </option>
                  </optgroup>
                  <optgroup label="✨ Fantasy & Sci-Fi">
                    <option value="dark fantasy art, gothic, moody volumetric fog, eldritch ambiance, dark souls aesthetic">
                      Dark Fantasy (Gothic)
                    </option>
                    <option value="cyberpunk style, neon glow, wet asphalt reflections, futuristic city, blade runner aesthetic">
                      Cyberpunk (Neon)
                    </option>
                    <option value="steampunk aesthetic, polished brass gears, copper steam pipes, Victorian industrial design">
                      Steampunk (Victorian)
                    </option>
                    <option value="space opera sci-fi art, cosmic nebula, futuristic starships, vast celestial scale">
                      Sci-Fi (Space Opera)
                    </option>
                  </optgroup>
                  <optgroup label="🎭 3D & Graphic">
                    <option value="isometric 3D style, clean geometry, miniature diorama, octane render, soft ambient shadows">
                      Isometric 3D Diorama
                    </option>
                    <option value="clean minimalist line art, vector illustration, precise outlines, monochrome simplicity">
                      Line Art (Minimalist)
                    </option>
                    <option value="comic book style, bold inked outlines, halftone dot pattern, dynamic superhero action">
                      Comic Book (Graphic Ink)
                    </option>
                  </optgroup>
                </select>
                <div className="af-select-icon">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Model & Batch Count */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="af-section">
                <label htmlFor="aiModelSelect" className="af-label">
                  AI Model
                </label>
                <div className="af-select-wrap">
                  <select
                    id="aiModelSelect"
                    ref={modelRef}
                    className="af-select"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  >
                    {MODEL_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <div className="af-select-icon">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="af-section">
                <label className="af-label">Batch Size</label>
                <div className="af-batch-selector">
                  {([1, 2, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className={`af-batch-btn ${
                        batchCount === cnt ? "af-active" : ""
                      }`}
                      onClick={() => setBatchCount(cnt)}
                    >
                      {cnt}×
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Shape / Aspect Ratio */}
            <div className="af-section">
              <div className="af-label-row">
                <label className="af-label">Aspect Ratio</label>
                <span className="text-[11px] font-mono text-quantum/70">
                  {dims.w}×{dims.h} ({megapixels} MP)
                </span>
              </div>
              <div className="af-shapes">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`af-shape-btn ${shape === s.id ? "af-active" : ""}`}
                    onClick={() => setShape(s.id)}
                  >
                    <div className={`af-shape-preview ${s.cls}`} />
                    <span>{s.label}</span>
                    <span className="af-shape-ratio">{s.ratio}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className={`af-shape-btn ${shape === "custom" ? "af-active" : ""}`}
                  onClick={() => setShape("custom")}
                >
                  <div className="af-shape-preview af-custom-icon">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M11 4H4v14a2 2 0 002 2h14v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </div>
                  <span>Custom</span>
                  <span className="af-shape-ratio">Any</span>
                </button>
              </div>

              <div
                className={`af-custom-panel ${
                  shape === "custom" ? "af-visible" : ""
                }`}
              >
                <div className="af-dims-row">
                  <div className="af-dim-field">
                    <label htmlFor="customWidthInput" className="af-dim-label">
                      Width
                    </label>
                    <div className="af-dim-wrap">
                      <input
                        id="customWidthInput"
                        type="number"
                        className="af-input af-dim-input"
                        value={customW}
                        min={64}
                        max={4096}
                        step={64}
                        onChange={(e) =>
                          setCustomW(parseInt(e.target.value, 10) || 1024)
                        }
                      />
                      <span className="af-dim-unit">px</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="af-swap-btn"
                    onClick={() => {
                      setCustomW(customH);
                      setCustomH(customW);
                    }}
                    title="Swap width & height"
                    aria-label="Swap dimensions"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
                    </svg>
                  </button>

                  <div className="af-dim-field">
                    <label htmlFor="customHeightInput" className="af-dim-label">
                      Height
                    </label>
                    <div className="af-dim-wrap">
                      <input
                        id="customHeightInput"
                        type="number"
                        className="af-input af-dim-input"
                        value={customH}
                        min={64}
                        max={4096}
                        step={64}
                        onChange={(e) =>
                          setCustomH(parseInt(e.target.value, 10) || 1024)
                        }
                      />
                      <span className="af-dim-unit">px</span>
                    </div>
                  </div>
                </div>

                <div className="af-presets">
                  {PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className={`af-preset ${
                        customW === p.w && customH === p.h ? "af-active" : ""
                      }`}
                      onClick={() => {
                        setCustomW(p.w);
                        setCustomH(p.h);
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Seed */}
            <div className="af-section">
              <div className="af-label-row">
                <label htmlFor="seedInput" className="af-label">
                  Seed (Reproducibility)
                </label>
                <button
                  type="button"
                  className="af-action-btn"
                  onClick={() => setSeed(Math.floor(Math.random() * 999999))}
                >
                  🎲 Random Seed
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  id="seedInput"
                  type="number"
                  className="af-input"
                  value={seed}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setSeed(Number.isNaN(val) ? -1 : val);
                  }}
                  placeholder="Random (-1)"
                />
                {seed !== -1 && (
                  <button
                    type="button"
                    className="af-action-btn px-3"
                    onClick={() => setSeed(-1)}
                    title="Reset to random"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Generate Button */}
            <button
              type="button"
              className="af-generate"
              disabled={generating}
              onClick={generate}
            >
              <div className="af-btn-inner">
                {generating ? (
                  <>
                    <div className="af-spinner" />
                    <span>Synthesizing Image{batchCount > 1 ? "s" : ""}…</span>
                  </>
                ) : (
                  <>
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
                    </svg>
                    <span>
                      Generate {batchCount > 1 ? `${batchCount} Images` : "Image"}
                    </span>
                  </>
                )}
              </div>
            </button>

            <div className="af-shortcut hidden sm:block">
              Press <kbd>Ctrl</kbd> + <kbd>Enter</kbd> to generate
            </div>
          </aside>

          {/* Gallery Section */}
          <section
            ref={galleryRef}
            id="gallerySection"
            className={`af-panel af-gallery ${
              mobileTab !== "gallery" ? "af-mobile-hidden" : ""
            }`}
          >
            <div className="af-panel-header">
              <div className="flex items-center gap-2">
                <h2 className="af-panel-title">
                  <span>🖼️</span> Generated Artwork
                </h2>
                {images.length > 0 && (
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-quantum/10 text-quantum border border-quantum/20">
                    {filteredImages.length}
                    {filteredImages.length !== images.length
                      ? `/${images.length}`
                      : ""}
                  </span>
                )}
              </div>

              {images.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  {canCompare && (
                    <button
                      type="button"
                      className={`af-action-btn ${
                        compareSelection.length === 2 ? "af-btn-highlight" : ""
                      }`}
                      onClick={() => setCompareOpen(true)}
                    >
                      <Columns2 size={14} />
                      <span>Compare A/B</span>
                    </button>
                  )}

                  {confirmClear ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="af-action-btn af-btn-danger"
                        onClick={confirmClearAll}
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        className="af-action-btn"
                        onClick={() => setConfirmClear(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="af-action-btn hover:text-red-400 hover:border-red-500/30"
                      onClick={() => setConfirmClear(true)}
                    >
                      🗑️ Clear Gallery
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Search & Favorites Toolbar */}
            {images.length > 0 && (
              <div className="af-gallery-toolbar">
                <div className="af-search-wrap">
                  <Search size={14} className="af-search-icon" />
                  <input
                    type="text"
                    className="af-input af-search-input"
                    value={gallerySearch}
                    onChange={(e) => setGallerySearch(e.target.value)}
                    placeholder="Search prompts, style, model, seed…"
                    aria-label="Search gallery"
                  />
                  {gallerySearch && (
                    <button
                      type="button"
                      className="af-search-clear"
                      onClick={() => setGallerySearch("")}
                      aria-label="Clear search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className={`af-action-btn af-fav-filter-btn ${
                    favoritesOnly ? "af-btn-fav-active" : ""
                  }`}
                  onClick={() => setFavoritesOnly((f) => !f)}
                  aria-pressed={favoritesOnly}
                >
                  <Heart
                    size={14}
                    fill={favoritesOnly ? "currentColor" : "none"}
                  />
                  <span>Favorites ({favorites.length})</span>
                </button>
              </div>
            )}

            {images.length === 0 ? (
              <div className="af-empty">
                <div className="af-empty-illus">
                  <div className="af-empty-circle" />
                  <svg
                    width="80"
                    height="80"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.5"
                    className="af-empty-icon"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="M21 15l-5-5L5 21" />
                  </svg>
                </div>
                <h3>Your Studio Canvas is Empty</h3>
                <p>
                  Enter a creative prompt, pick your favorite style, and click
                  Generate to bring your imagination to life.
                </p>
                <button
                  type="button"
                  className="af-action-btn mt-2 px-4 py-2 text-xs"
                  onClick={() => {
                    setPrompt(
                      RANDOM_PROMPTS[
                        Math.floor(Math.random() * RANDOM_PROMPTS.length)
                      ]
                    );
                    setMobileTab("create");
                    toast("Inspirational prompt loaded!", "af-info");
                  }}
                >
                  🎲 Try a Sample Prompt
                </button>
              </div>
            ) : filteredImages.length === 0 ? (
              <div className="af-empty">
                <h3>No matching artwork</h3>
                <p>
                  Try clearing your search filter or turning off Favorites Only.
                </p>
                <button
                  type="button"
                  className="af-action-btn"
                  onClick={() => {
                    setGallerySearch("");
                    setFavoritesOnly(false);
                  }}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="af-grid">
                {filteredImages.map((img, i) => (
                  <GalleryCard
                    key={img.id}
                    img={img}
                    index={i}
                    isFavorite={favoriteSet.has(img.id)}
                    isCompareSelected={compareSelection.includes(img.id)}
                    onOpenModal={handleOpenModal}
                    onDownload={download}
                    onCopyPrompt={copyPromptText}
                    onDelete={deleteImage}
                    onToggleFavorite={toggleFavorite}
                    onRetry={retryEntry}
                    onVariation={generateVariation}
                    onToggleCompare={toggleCompare}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Interactive Lightbox */}
      {lightboxId && completedImages.some((i) => i.id === lightboxId) && (
        <LightboxModal
          items={completedImages}
          activeId={lightboxId}
          isFavorite={favoriteSet.has(lightboxId)}
          onSelectId={setLightboxId}
          onClose={() => setLightboxId(null)}
          onDownload={download}
          onCopyPrompt={copyPromptText}
          onReuseSettings={reuseImageSettings}
          onVariation={generateVariation}
          onToggleFavorite={(id) => toggleFavorite(id)}
          onDelete={(id) => deleteImage(id)}
          onCompare={openCompareWith}
          onToast={toast}
        />
      )}

      {/* A/B Comparison Slider Modal */}
      {compareOpen && canCompare && (
        <CompareModal
          items={completedImages}
          leftId={compareLeftId}
          rightId={compareRightId}
          onChangeLeft={(id) =>
            setCompareSelection([id, compareRightId])
          }
          onChangeRight={(id) =>
            setCompareSelection([compareLeftId, id])
          }
          onClose={() => setCompareOpen(false)}
        />
      )}

      {/* Floating Toasts */}
      <div className="af-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`af-toast ${t.type}`}>
            <span className="af-toast-icon">
              {t.type === "af-success"
                ? "✅"
                : t.type === "af-error"
                ? "⚠️"
                : "ℹ️"}
            </span>
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
