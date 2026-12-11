"use client";

import { motion } from "framer-motion";
import { Clock, ArrowLeft, ArrowRight, BookOpen, Tag, Calendar, Search, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { TagBadge, WaveDivider } from "@/components/ui";
import { CelestialCard3D } from "@/components/celestial/CelestialCard3D";
import { useState, useMemo } from "react";
import type { Post } from "@/lib/blogData";

export type PostSummary = Omit<Post, "sections">;

/* ─── Post Card ──────────────────────────────────────────────────────────── */
function PostCard({ post, index }: { post: PostSummary; index: number }) {
  const accentText =
    post.accent === "quantum"
      ? "text-quantum"
      : post.accent === "olive"
        ? "text-olive-400"
        : "text-crimson";

  return (
    <CelestialCard3D
      variant={post.accent === "quantum" ? "lunar" : post.accent}
      depth="subtle"
      fluxBorder
      delay={Math.min(index * 0.04, 0.28)}
      wrapperClassName="h-full"
      className="h-full rounded-xl relative overflow-hidden"
    >
      <Link href={`/blog/${post.id}`} className="flex flex-col justify-between h-full p-5 sm:p-6 group focus:outline-none cursor-pointer">
        <div>
          {post.coverImage && (
            <div className="relative w-full h-40 sm:h-44 mb-4 rounded-lg overflow-hidden border border-foreground/10 dark:border-white/10 group-hover:border-quantum/30 transition-colors shadow-md celestial-z-1">
              <Image
                src={post.coverImage.src}
                alt={post.coverImage.alt}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                className="object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
              <div className="absolute top-2.5 left-2.5">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/65 backdrop-blur-md border border-white/15 text-white/90 uppercase tracking-widest">
                  {post.category}
                </span>
              </div>
            </div>
          )}

          {!post.coverImage && (
            <div className="flex items-center justify-between text-[10px] font-mono text-foreground/35 uppercase tracking-widest mb-2.5">
              <span>{post.category}</span>
            </div>
          )}

          <h3 className="font-serif font-bold text-base leading-snug mb-2.5 text-foreground/90 group-hover:text-quantum transition-colors">
            {post.title}
          </h3>

          <p className="text-xs text-foreground/50 leading-relaxed mb-4 line-clamp-2">
            {post.excerpt}
          </p>

          <div className="flex flex-wrap gap-1 mb-4">
            {post.tags.slice(0, 3).map((t) => (
              <TagBadge key={t} label={t} />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-foreground/45 dark:text-foreground/35 pt-3 border-t border-foreground/10 dark:border-white/6 mt-auto">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Calendar size={10} /> {post.date}
            </span>
            <span className="flex items-center gap-1">
              <Clock size={10} /> {post.readTime} min
            </span>
          </div>
          <span
            className={`flex items-center gap-1 ${accentText} text-xs font-medium group-hover:translate-x-0.5 transition-transform`}
          >
            Read <ArrowRight size={11} />
          </span>
        </div>
      </Link>
    </CelestialCard3D>
  );
}

/* ─── Client Blog Index ──────────────────────────────────────────────────── */
export function BlogClient({
  posts,
  categories,
}: {
  posts: PostSummary[];
  categories: string[];
}) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      const matchesCategory = !activeCategory || p.category === activeCategory;
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        p.title.toLowerCase().includes(query) ||
        p.excerpt.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.tags.some((t) => t.toLowerCase().includes(query));

      return matchesCategory && matchesSearch;
    });
  }, [posts, activeCategory, searchQuery]);

  const isFiltering = activeCategory !== null || searchQuery.trim() !== "";

  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-16 pb-32">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="mb-10"
        >
          <Link
            href="/personal"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-foreground/50 hover:text-quantum transition-colors mb-4 group"
          >
            <ArrowLeft size={13} className="group-hover:-translate-x-0.5 transition-transform" />
            Back to Personal
          </Link>
          <div className="text-xs font-mono text-quantum/55 tracking-widest uppercase mb-3">
            {"// Longform Writing & Research"}
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-quantum">Blog</span>
          </h1>
          <p className="text-foreground/55 max-w-2xl leading-relaxed text-sm sm:text-base">
            Long-form essays on physics, cosmology, culture, computation, and the intersections where they blur.
            {" "}All {posts.length} articles are available below.
          </p>
        </motion.div>

        {/* Search & Category Filter Controls */}
        <div className="space-y-4 mb-10">
          {/* Search bar */}
          <div className="relative max-w-md">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles by title, tag, or topic..."
              className="w-full pl-9 pr-9 py-2 rounded-xl bg-foreground/[0.04] dark:bg-white/4 border border-foreground/12 dark:border-white/10 text-xs sm:text-sm text-foreground placeholder:text-foreground/40 focus:outline-none focus:border-quantum/50 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground transition-colors"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Category filter pills */}
          <div className="flex flex-wrap gap-2 items-center">
            <button
              onClick={() => setActiveCategory(null)}
              className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-full border transition-all cursor-pointer ${!activeCategory
                ? "bg-quantum/15 text-quantum border-quantum/30 font-medium"
                : "border-foreground/10 dark:border-white/8 text-foreground/55 dark:text-foreground/40 hover:border-foreground/25 dark:hover:border-white/20 hover:text-foreground/85"
                }`}
            >
              <BookOpen size={11} /> All ({posts.length})
            </button>
            {categories.map((c) => {
              const count = posts.filter((p) => p.category === c).length;
              const isActive = activeCategory === c;
              return (
                <button
                  key={c}
                  onClick={() => setActiveCategory(isActive ? null : c)}
                  className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-full border transition-all cursor-pointer ${isActive
                    ? "bg-quantum/15 text-quantum border-quantum/30 font-medium"
                    : "border-foreground/10 dark:border-white/8 text-foreground/55 dark:text-foreground/40 hover:border-foreground/25 dark:hover:border-white/20 hover:text-foreground/85"
                    }`}
                >
                  <Tag size={10} /> {c} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* ─── CASE A: Active Filter or Search ─── */}
        {isFiltering ? (
          <div>
            <div className="flex items-center justify-between mb-6 pb-2 border-b border-foreground/10 dark:border-white/8">
              <div className="text-xs font-mono text-foreground/40 uppercase tracking-widest">
                {"// "}{activeCategory ? `Category: ${activeCategory}` : "Search Results"} ({filteredPosts.length})
              </div>
              <button
                onClick={() => {
                  setActiveCategory(null);
                  setSearchQuery("");
                }}
                className="text-xs font-mono text-quantum hover:underline flex items-center gap-1"
              >
                <X size={12} /> Clear all filters
              </button>
            </div>

            {filteredPosts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredPosts.map((post, i) => (
                  <PostCard key={post.id} post={post} index={i} />
                ))}
              </div>
            ) : (
              <div className="glass-card border border-foreground/10 dark:border-white/8 rounded-2xl p-12 text-center my-8">
                <p className="text-sm font-mono text-foreground/50 mb-3">
                  No articles matched your criteria.
                </p>
                <button
                  onClick={() => {
                    setActiveCategory(null);
                    setSearchQuery("");
                  }}
                  className="text-xs font-mono px-4 py-2 rounded-lg bg-quantum/15 text-quantum border border-quantum/30 hover:bg-quantum/25 transition-all"
                >
                  Reset all filters
                </button>
              </div>
            )}
          </div>
        ) : (
          /* ─── CASE B: Default "All" View ─── */
          <>
            {/* Complete Post Library — All articles displayed */}
            <div className="mb-10">
              <div className="flex items-center justify-between mb-6 pb-2 border-b border-foreground/10 dark:border-white/8">
                <div className="text-xs font-mono text-foreground/45 uppercase tracking-widest">
                  {"// Complete Archive ("}{posts.length}{" Articles)"}
                </div>
                <span className="text-xs font-mono text-foreground/35">
                  Chronological order
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {posts.map((post, i) => (
                  <PostCard key={post.id} post={post} index={i} />
                ))}
              </div>
            </div>
          </>
        )}

        {/* Wave footer */}
        <WaveDivider variant="crimson" />
        <div className="text-center py-8">
          <p className="text-xs font-mono text-foreground/30">
            More essays and research notes are currently being drafted. ψ
          </p>
        </div>
      </div>
    </div>
  );
}
