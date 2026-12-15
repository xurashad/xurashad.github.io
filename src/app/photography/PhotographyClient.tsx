"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  ArrowLeft,
  X,
  Tag,
  ChevronLeft,
  ChevronRight,
  Camera,
  Calendar,
  MapPin,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { PHOTOGRAPHY_PHOTOS, getPhotoThumbSrc, type PhotoEntry } from "./data";

const BATCH_SIZE = 24;

type SortOrder = "newest" | "oldest";

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
function formatPhotoDate(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const [y, m, d] = parts;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  return isoDate;
}

function getYearFromDate(isoDate: string): string {
  return isoDate.slice(0, 4);
}

function getFilename(src: string): string {
  return src.split("/").pop() ?? src;
}

function getPhotoAlt(photo: PhotoEntry): string {
  const desc = photo.description.trim();
  if (desc) return desc;
  const loc = photo.location.trim();
  const formattedDate = formatPhotoDate(photo.date);
  return loc
    ? `Photograph in ${loc} (${formattedDate})`
    : `Photograph from ${formattedDate}`;
}

/* ─── Derived static collections ──────────────────────────────────────────── */
const YEAR_COUNTS = (() => {
  const counts = new Map<string, number>();
  for (const photo of PHOTOGRAPHY_PHOTOS) {
    const y = getYearFromDate(photo.date);
    if (y) counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[0].localeCompare(a[0]));
})();

const ALL_LOCATIONS = [
  ...new Set(
    PHOTOGRAPHY_PHOTOS.map((p) => p.location.trim()).filter((loc) => loc.length > 0)
  ),
].sort();

const ALL_TAGS = [
  ...new Set(
    PHOTOGRAPHY_PHOTOS.flatMap((p) => p.tags ?? [])
      .map((t) => t.trim())
      .filter((t) => t.length > 0)
  ),
].sort();

const YEAR_SPAN = (() => {
  if (YEAR_COUNTS.length === 0) return "";
  const newest = YEAR_COUNTS[0][0];
  const oldest = YEAR_COUNTS[YEAR_COUNTS.length - 1][0];
  return oldest === newest ? newest : `${oldest} – ${newest}`;
})();

/* ─── Photo Card ──────────────────────────────────────────────────────────── */
function PhotoCard({
  photo,
  index,
  onClick,
}: {
  photo: PhotoEntry;
  index: number;
  onClick: () => void;
}) {
  const formattedDate = formatPhotoDate(photo.date);
  const hasLocation = photo.location.trim().length > 0;
  const hasDescription = photo.description.trim().length > 0;
  const thumbSrc = getPhotoThumbSrc(photo);
  const [fallbackStage, setFallbackStage] = useState<0 | 1 | 2>(0);
  const [isLoaded, setIsLoaded] = useState(false);

  const activeSrc = fallbackStage === 0 ? thumbSrc : photo.src;
  const isBroken = fallbackStage === 2;

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: Math.min((index % BATCH_SIZE) * 0.02, 0.24), duration: 0.35 }}
      whileHover={{ y: -4 }}
      onClick={onClick}
      className="block w-full group cursor-pointer relative overflow-hidden rounded-2xl border border-foreground/10 dark:border-white/8 hover:border-amber-500/45 dark:hover:border-solar-300/45 transition-all duration-300 hover:shadow-[0_0_28px_rgba(245,158,11,0.16)] text-left"
    >
      <span className="block relative w-full aspect-square overflow-hidden bg-foreground/[0.04] dark:bg-void/30">
        {!isLoaded && !isBroken && (
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-foreground/[0.06] dark:bg-white/[0.05] animate-pulse"
          />
        )}

        {isBroken ? (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-foreground/40 text-[11px] font-mono p-3 text-center">
            <Camera size={22} className="opacity-50" />
            <span>Failed to load</span>
          </span>
        ) : (
          <Image
            src={activeSrc}
            alt={getPhotoAlt(photo)}
            fill
            loading={index < 8 ? "eager" : "lazy"}
            decoding="async"
            onLoad={() => setIsLoaded(true)}
            onError={() => {
              if (fallbackStage === 0 && thumbSrc !== photo.src) {
                setFallbackStage(1);
              } else {
                setFallbackStage(2);
              }
            }}
            className="object-cover opacity-100 transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
        )}

        {/* Gradient overlay on hover */}
        <span className="block absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Year pill */}
        <span className="block absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-black/55 backdrop-blur-sm text-white/85 text-[10px] font-mono border border-white/10">
          {getYearFromDate(photo.date)}
        </span>

        {/* Description / date / location overlay on hover */}
        <span className="block absolute bottom-0 left-0 right-0 p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
          {hasDescription && (
            <span className="block text-xs font-medium text-white line-clamp-2 mb-1">
              {photo.description}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono text-white/80">
            <span className="inline-flex items-center gap-1">
              <Calendar size={10} className="text-solar-300" />
              {formattedDate}
            </span>
            {hasLocation && (
              <span className="inline-flex items-center gap-1 truncate max-w-full">
                <MapPin size={10} className="text-solar-300 flex-shrink-0" />
                <span className="truncate">{photo.location}</span>
              </span>
            )}
          </span>
        </span>
      </span>
    </motion.button>
  );
}

/* ─── Detail Lightbox Modal ───────────────────────────────────────────────── */
function PhotoModal({
  photo,
  currentIndex,
  totalCount,
  prevSrc,
  nextSrc,
  onClose,
  onPrev,
  onNext,
}: {
  photo: PhotoEntry;
  currentIndex: number;
  totalCount: number;
  prevSrc?: string;
  nextSrc?: string;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < totalCount - 1;
  const hasLocation = photo.location.trim().length > 0;
  const hasDescription = photo.description.trim().length > 0;
  const tags = (photo.tags ?? []).map((t) => t.trim()).filter(Boolean);

  const photoAlt = getPhotoAlt(photo);

  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const isFullLoaded = loadedSrc === photo.src;
  const hasLoadError = failedSrc === photo.src;

  useEffect(() => {
    const targets = [prevSrc, nextSrc].filter((src): src is string => Boolean(src));
    for (const url of targets) {
      const img = new window.Image();
      img.src = url;
    }
  }, [prevSrc, nextSrc]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && hasPrev) onPrev();
      else if (e.key === "ArrowRight" && hasNext) onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={photoAlt}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/82 backdrop-blur-md" />

      {/* Modal content */}
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="relative z-10 w-full max-w-6xl max-h-[90vh] overflow-y-auto overscroll-contain glass-card border border-foreground/10 dark:border-white/10 rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo details"
          className="absolute top-4 right-4 z-20 w-10 h-10 rounded-xl bg-foreground/10 dark:bg-black/45 backdrop-blur-sm border border-foreground/15 dark:border-white/10 flex items-center justify-center text-foreground/70 dark:text-white/75 hover:text-foreground dark:hover:text-white hover:bg-foreground/15 dark:hover:bg-white/10 transition-all cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="flex flex-col lg:flex-row">
          {/* Image pane */}
          <div className="flex-1 p-4 lg:p-6 flex flex-col items-center justify-center min-h-[320px] lg:min-h-[520px]">
            <div className="relative w-full min-h-[260px] flex items-center justify-center">
              {!isFullLoaded && !hasLoadError && (
                <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm border border-white/15 text-[11px] font-mono text-white/85 pointer-events-none">
                  <Loader2 size={12} className="animate-spin text-solar-300" />
                  <span>Loading…</span>
                </div>
              )}

              {hasLoadError ? (
                <div className="flex flex-col items-center justify-center gap-3 py-14 px-6 rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.03] dark:bg-white/[0.03] text-center">
                  <Camera size={28} className="text-foreground/35" />
                  <p className="text-xs font-mono text-foreground/55">
                    Could not load photograph.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFailedSrc(null);
                      setLoadedSrc(null);
                      setRetryNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass border border-amber-500/40 dark:border-solar-300/40 text-xs font-mono text-amber-700 dark:text-solar-300 hover:border-amber-500/70 transition-all cursor-pointer"
                  >
                    <RefreshCw size={12} />
                    <span>Retry</span>
                  </button>
                </div>
              ) : (
                <Image
                  key={`${photo.src}-${retryNonce}`}
                  src={photo.src}
                  alt={photoAlt}
                  width={1400}
                  height={1050}
                  onLoad={() => {
                    setFailedSrc((prev) => (prev === photo.src ? null : prev));
                    setLoadedSrc(photo.src);
                  }}
                  onError={() => {
                    setFailedSrc(photo.src);
                  }}
                  className="object-contain max-h-[68vh] w-auto h-auto rounded-xl opacity-100"
                  loading="eager"
                />
              )}
            </div>

            {/* Previous / Next gallery navigation */}
            {totalCount > 1 && (
              <div className="flex items-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!hasPrev}
                  aria-label="Previous photo"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-foreground/[0.06] dark:bg-white/5 border border-foreground/12 dark:border-white/10 text-xs font-mono text-foreground/70 dark:text-white/75 hover:text-foreground dark:hover:text-white hover:border-amber-500/40 dark:hover:border-solar-300/40 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ChevronLeft size={15} />
                  <span>Prev</span>
                </button>

                <span className="text-xs font-mono text-foreground/50">
                  {currentIndex + 1} / {totalCount}
                </span>

                <button
                  type="button"
                  onClick={onNext}
                  disabled={!hasNext}
                  aria-label="Next photo"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-foreground/[0.06] dark:bg-white/5 border border-foreground/12 dark:border-white/10 text-xs font-mono text-foreground/70 dark:text-white/75 hover:text-foreground dark:hover:text-white hover:border-amber-500/40 dark:hover:border-solar-300/40 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>

          {/* Metadata panel */}
          <div className="w-full lg:w-[380px] border-t lg:border-t-0 lg:border-l border-foreground/10 dark:border-white/8 p-6 flex flex-col gap-5 bg-foreground/[0.03] dark:bg-black/20">
            {/* Date & Location */}
            <div className="pr-8">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-foreground/65 font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={12} className="text-amber-600 dark:text-solar-300" />
                  {formatPhotoDate(photo.date)}
                </span>
                {hasLocation && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={12} className="text-amber-600 dark:text-solar-300" />
                    {photo.location}
                  </span>
                )}
              </div>
            </div>

            {/* Description */}
            {hasDescription && (
              <div>
                <div className="text-[10px] font-mono text-foreground/40 uppercase tracking-widest mb-1.5">
                  Description
                </div>
                <p className="text-base text-foreground/85 leading-relaxed whitespace-pre-wrap">
                  {photo.description}
                </p>
              </div>
            )}

            {/* Camera */}
            {photo.camera && photo.camera.trim().length > 0 && (
              <div>
                <div className="text-[10px] font-mono text-foreground/40 uppercase tracking-widest mb-1 flex items-center gap-1">
                  <Camera size={10} />
                  Camera
                </div>
                <span className="text-sm font-medium text-foreground/75">
                  {photo.camera}
                </span>
              </div>
            )}

            {/* Tags */}
            {tags.length > 0 && (
              <div>
                <div className="text-[10px] font-mono text-foreground/40 uppercase tracking-widest mb-2 flex items-center gap-1">
                  <Tag size={10} />
                  Tags
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-solar-300 border border-amber-500/25 dark:border-solar-300/25"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Footer: ID, filename & original file link */}
            <div className="mt-auto pt-4 border-t border-foreground/10 dark:border-white/8 flex items-center justify-between gap-3 text-[11px] font-mono text-foreground/45">
              <span className="truncate" title={`${photo.id} · ${getFilename(photo.src)}`}>
                {photo.id} · {getFilename(photo.src)}
              </span>
              <a
                href={photo.src}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-amber-600 dark:text-solar-300 hover:underline flex-shrink-0"
              >
                <span>Open original</span>
                <ExternalLink size={11} />
              </a>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Main Photography Gallery ────────────────────────────────────────────── */
export default function PhotographyClient() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [selectedSrc, setSelectedSrc] = useState<string | null>(null);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setVisibleCount(BATCH_SIZE);
  }, []);

  const handleSortToggle = useCallback(() => {
    setSort((s) => (s === "newest" ? "oldest" : "newest"));
    setVisibleCount(BATCH_SIZE);
  }, []);

  const handleYearSelect = useCallback((year: string | null) => {
    setSelectedYear((prev) => (prev === year ? null : year));
    setVisibleCount(BATCH_SIZE);
  }, []);

  const handleLocationSelect = useCallback((location: string | null) => {
    setSelectedLocation((prev) => (prev === location ? null : location));
    setVisibleCount(BATCH_SIZE);
  }, []);

  const toggleTag = useCallback((tag: string) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
    setVisibleCount(BATCH_SIZE);
  }, []);

  const clearFilters = useCallback(() => {
    setSearch("");
    setSelectedYear(null);
    setSelectedLocation(null);
    setSelectedTags(new Set());
    setVisibleCount(BATCH_SIZE);
  }, []);

  const filtered = useMemo(() => {
    let photos = [...PHOTOGRAPHY_PHOTOS];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      photos = photos.filter((p) => {
        const filename = getFilename(p.src).toLowerCase();
        return (
          p.description.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          p.date.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          filename.includes(q) ||
          (p.camera?.toLowerCase().includes(q) ?? false) ||
          (p.tags?.some((t) => t.toLowerCase().includes(q)) ?? false)
        );
      });
    }

    if (selectedYear) {
      photos = photos.filter((p) => getYearFromDate(p.date) === selectedYear);
    }

    if (selectedLocation) {
      photos = photos.filter((p) => p.location.trim() === selectedLocation);
    }

    if (selectedTags.size > 0) {
      photos = photos.filter((p) =>
        [...selectedTags].every((t) => p.tags?.includes(t))
      );
    }

    photos.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return sort === "newest" ? -cmp : cmp;
      return sort === "newest"
        ? b.src.localeCompare(a.src)
        : a.src.localeCompare(b.src);
    });

    return photos;
  }, [search, selectedYear, selectedLocation, selectedTags, sort]);

  const visiblePhotos = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const selectedIndex = useMemo(
    () => (selectedSrc ? filtered.findIndex((p) => p.src === selectedSrc) : -1),
    [filtered, selectedSrc]
  );

  const selectedPhoto = selectedIndex >= 0 ? filtered[selectedIndex] : null;
  const isModalOpen = Boolean(selectedPhoto);

  useEffect(() => {
    if (!isModalOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isModalOpen]);

  const remainingCount = Math.max(0, filtered.length - visiblePhotos.length);
  const hasFilters = Boolean(
    search.trim() || selectedYear || selectedLocation || selectedTags.size > 0
  );

  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-16 pb-32">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
          className="mb-10"
        >
          <Link
            href="/personal"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-foreground/50 hover:text-amber-600 dark:hover:text-solar-300 transition-colors mb-4 group"
          >
            <ArrowLeft
              size={13}
              className="group-hover:-translate-x-0.5 transition-transform"
            />
            Back to Personal
          </Link>

          <div className="text-xs font-mono text-amber-600/80 dark:text-solar-300/70 tracking-widest uppercase mb-3">
            {"// Personal / Photography"}
          </div>

          <h1 className="text-5xl sm:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-solar">Photography</span>
          </h1>

          <p className="text-foreground/60 dark:text-foreground/55 max-w-2xl leading-relaxed">
            A visual archive of moments captured across travels, seasons, and places.
            Click any photograph to inspect its full view, location, story, and date.
          </p>

          {/* Stats */}
          <div className="flex flex-wrap items-center gap-3 mt-6">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/75">
              <Camera size={12} className="text-amber-600 dark:text-solar-300" />
              {PHOTOGRAPHY_PHOTOS.length} photographs
            </span>
            {YEAR_SPAN && (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/75">
                <Calendar size={12} className="text-amber-600 dark:text-solar-300" />
                {YEAR_SPAN}
              </span>
            )}
            {ALL_LOCATIONS.length > 0 && (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-mono text-foreground/75">
                <MapPin size={12} className="text-amber-600 dark:text-solar-300" />
                {ALL_LOCATIONS.length} {ALL_LOCATIONS.length === 1 ? "location" : "locations"}
              </span>
            )}
          </div>
        </motion.div>

        {/* Controls */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="space-y-4 mb-8"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/35"
              />
              <input
                type="text"
                placeholder="Search descriptions, locations, dates…"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl glass border border-foreground/10 dark:border-white/8 bg-transparent text-sm text-foreground/85 placeholder:text-foreground/35 focus:outline-none focus:border-amber-500/45 dark:focus:border-solar-300/45 transition-all"
              />
            </div>

            {/* Sort toggle */}
            <button
              type="button"
              onClick={handleSortToggle}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl glass border border-foreground/10 dark:border-white/8 text-sm text-foreground/70 hover:text-foreground hover:border-amber-500/40 dark:hover:border-solar-300/40 transition-all cursor-pointer"
            >
              <ArrowUpDown size={14} />
              {sort === "newest" ? "Newest First" : "Oldest First"}
            </button>

            {/* Filter toggle */}
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl glass border text-sm transition-all cursor-pointer ${
                showFilters || hasFilters
                  ? "border-amber-500/40 dark:border-solar-300/40 text-amber-700 dark:text-solar-300 bg-amber-500/8 dark:bg-solar-300/8"
                  : "border-foreground/10 dark:border-white/8 text-foreground/70 hover:text-foreground"
              }`}
            >
              <SlidersHorizontal size={14} />
              Filters
              {hasFilters && (
                <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-solar-300 animate-pulse" />
              )}
            </button>
          </div>

          {/* Collapsible Filter Panel */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="glass-card border border-foreground/10 dark:border-white/8 p-5 space-y-4">
                  {/* Years */}
                  <div>
                    <div className="text-[10px] font-mono text-foreground/45 uppercase tracking-widest mb-2 flex items-center gap-1">
                      <Calendar size={10} />
                      Year
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedYear(null);
                          setVisibleCount(BATCH_SIZE);
                        }}
                        className={`text-[11px] font-mono px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                          !selectedYear
                            ? "bg-amber-500/15 text-amber-700 dark:text-solar-300 border-amber-500/40 dark:border-solar-300/40"
                            : "border-foreground/10 dark:border-white/8 text-foreground/60 hover:border-foreground/25 dark:hover:border-white/20"
                        }`}
                      >
                        All ({PHOTOGRAPHY_PHOTOS.length})
                      </button>
                      {YEAR_COUNTS.map(([year, count]) => (
                        <button
                          key={year}
                          type="button"
                          onClick={() => handleYearSelect(year)}
                          className={`text-[11px] font-mono px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                            selectedYear === year
                              ? "bg-amber-500/15 text-amber-700 dark:text-solar-300 border-amber-500/40 dark:border-solar-300/40"
                              : "border-foreground/10 dark:border-white/8 text-foreground/60 hover:border-foreground/25 dark:hover:border-white/20"
                          }`}
                        >
                          {year} <span className="opacity-65">({count})</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Locations (shown when populated) */}
                  {ALL_LOCATIONS.length > 0 && (
                    <div>
                      <div className="text-[10px] font-mono text-foreground/45 uppercase tracking-widest mb-2 flex items-center gap-1">
                        <MapPin size={10} />
                        Location
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLocation(null);
                            setVisibleCount(BATCH_SIZE);
                          }}
                          className={`text-[11px] font-mono px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                            !selectedLocation
                              ? "bg-amber-500/15 text-amber-700 dark:text-solar-300 border-amber-500/40 dark:border-solar-300/40"
                              : "border-foreground/10 dark:border-white/8 text-foreground/60 hover:border-foreground/25 dark:hover:border-white/20"
                          }`}
                        >
                          All
                        </button>
                        {ALL_LOCATIONS.map((loc) => (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => handleLocationSelect(loc)}
                            className={`text-[11px] font-mono px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                              selectedLocation === loc
                                ? "bg-amber-500/15 text-amber-700 dark:text-solar-300 border-amber-500/40 dark:border-solar-300/40"
                                : "border-foreground/10 dark:border-white/8 text-foreground/60 hover:border-foreground/25 dark:hover:border-white/20"
                            }`}
                          >
                            {loc}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tags (shown when populated) */}
                  {ALL_TAGS.length > 0 && (
                    <div>
                      <div className="text-[10px] font-mono text-foreground/45 uppercase tracking-widest mb-2 flex items-center gap-1">
                        <Tag size={10} />
                        Tags
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_TAGS.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            className={`text-[11px] font-mono px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                              selectedTags.has(tag)
                                ? "bg-amber-500/15 text-amber-700 dark:text-solar-300 border-amber-500/40 dark:border-solar-300/40"
                                : "border-foreground/10 dark:border-white/8 text-foreground/60 hover:border-foreground/25 dark:hover:border-white/20"
                            }`}
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Clear */}
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-mono text-foreground/45 hover:text-amber-600 dark:hover:text-solar-300 transition-colors cursor-pointer"
                    >
                      Clear all filters ×
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Results count */}
          <div className="text-xs font-mono text-foreground/40 flex items-center gap-2">
            Showing {visiblePhotos.length} of {filtered.length} matching photographs
            {filtered.length !== PHOTOGRAPHY_PHOTOS.length &&
              ` (${PHOTOGRAPHY_PHOTOS.length} total)`}
          </div>
        </motion.div>

        {/* Gallery Grid */}
        <AnimatePresence mode="wait">
          {filtered.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center py-20 text-foreground/35 font-mono"
            >
              <Camera size={40} className="mx-auto mb-4 opacity-30" />
              <p>No photographs match your filters.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs text-amber-600 dark:text-solar-300 hover:underline mt-2 cursor-pointer"
              >
                Clear filters
              </button>
            </motion.div>
          ) : (
            <motion.div
              key={`grid-${sort}-${selectedYear ?? "all"}-${selectedLocation ?? "all"}-${[...selectedTags].join()}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3"
            >
              {visiblePhotos.map((photo, i) => (
                <PhotoCard
                  key={photo.src}
                  photo={photo}
                  index={i}
                  onClick={() => setSelectedSrc(photo.src)}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Batch Pagination Controls */}
        {remainingCount > 0 && (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + BATCH_SIZE)}
              className="px-5 py-2.5 rounded-xl glass border border-amber-500/35 dark:border-solar-300/35 hover:border-amber-500/65 dark:hover:border-solar-300/65 text-sm font-mono text-amber-700 dark:text-solar-300 hover:shadow-[0_0_24px_rgba(245,158,11,0.18)] transition-all cursor-pointer"
            >
              Load More ({remainingCount} remaining)
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(filtered.length)}
              className="px-4 py-2.5 rounded-xl glass border border-foreground/10 dark:border-white/10 text-xs font-mono text-foreground/60 hover:text-foreground hover:border-foreground/25 dark:hover:border-white/25 transition-all cursor-pointer"
            >
              Show All ({filtered.length})
            </button>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedPhoto && (
          <PhotoModal
            key="photo-modal"
            photo={selectedPhoto}
            currentIndex={selectedIndex}
            totalCount={filtered.length}
            prevSrc={selectedIndex > 0 ? filtered[selectedIndex - 1].src : undefined}
            nextSrc={
              selectedIndex < filtered.length - 1
                ? filtered[selectedIndex + 1].src
                : undefined
            }
            onClose={() => setSelectedSrc(null)}
            onPrev={() => {
              if (selectedIndex > 0) {
                setSelectedSrc(filtered[selectedIndex - 1].src);
              }
            }}
            onNext={() => {
              if (selectedIndex < filtered.length - 1) {
                setSelectedSrc(filtered[selectedIndex + 1].src);
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
