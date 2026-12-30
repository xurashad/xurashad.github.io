"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useScroll, useSpring, type Variants } from "framer-motion";
import {
  Menu,
  X,
  Search,
  ChevronDown,
  Database,
  FileText,
  BookOpen,
  Sparkles,
  Camera,
  ArrowRight,
  Atom,
  Compass,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { ThemeToggle } from "./ThemeToggle";
import { pauseAmbientMusic, MusicToggle } from "./MusicToggle";
import { KitsuneToggle } from "./KitsuneToggle";
import { AccountMenu, MobileAccountSection } from "./auth/AccountMenu";

const CommandPalette = dynamic(
  () => import("./CommandPalette").then((m) => m.CommandPalette),
  { ssr: false }
);
import { useAuth } from "./auth/AuthProvider";
import { ACCENT_COLOR_OPTIONS } from "@/lib/appAccess";
import { toggleKitsuneGlobal, useKitsuneEnabled } from "@/lib/kitsuneState";
import { isAmbientMusicAllowedPath, isFocusModePath, normalizePathname } from "@/lib/focusMode";

interface NavChild {
  href: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  matchPrefixes: string[];
}

interface NavItem {
  href: string;
  label: string;
  emoji: string;
  matchPrefixes?: string[];
  children?: NavChild[];
}

const NAV_LINKS: NavItem[] = [
  { href: "/", label: "Home", emoji: "⚛️" },
  { href: "/apps", label: "Apps", emoji: "🚀", matchPrefixes: ["/apps"] },
  {
    href: "/resources",
    label: "Resources",
    emoji: "📡",
    matchPrefixes: ["/resources", "/datasets", "/documents", "/books"],
    children: [
      {
        href: "/datasets",
        label: "Datasets",
        desc: "Open research data nodes",
        icon: Database,
        matchPrefixes: ["/datasets"],
      },
      {
        href: "/documents",
        label: "Documents",
        desc: "Mathematica notebooks & PDFs",
        icon: FileText,
        matchPrefixes: ["/documents"],
      },
      {
        href: "/books",
        label: "Books",
        desc: "Full-length treatises & monographs",
        icon: BookOpen,
        matchPrefixes: ["/books"],
      },
    ],
  },
  {
    href: "/projects",
    label: "Projects",
    emoji: "🧭",
    matchPrefixes: ["/projects"],
    children: [
      {
        href: "/projects/science",
        label: "Science",
        desc: "Integrability, Quantum Info, Physics & Math",
        icon: Atom,
        matchPrefixes: ["/projects/science"],
      },
      {
        href: "/projects/palestine",
        label: "Palestine",
        desc: "Tatreez, Historical Maps & Literature",
        icon: Compass,
        matchPrefixes: ["/projects/palestine"],
      },
    ],
  },
  {
    href: "/personal",
    label: "Personal",
    emoji: "✨",
    matchPrefixes: ["/personal", "/blog", "/art", "/photography"],
    children: [
      {
        href: "/blog",
        label: "Blog",
        desc: "Longform essays & physics notes",
        icon: BookOpen,
        matchPrefixes: ["/blog"],
      },
      {
        href: "/art",
        label: "Art",
        desc: "AI image & music galleries",
        icon: Sparkles,
        matchPrefixes: ["/art"],
      },
      {
        href: "/photography",
        label: "Photography",
        desc: "Personal photo archive & stories",
        icon: Camera,
        matchPrefixes: ["/photography"],
      },
    ],
  },
  { href: "/cv", label: "CV", emoji: "🛸", matchPrefixes: ["/cv"] },
  { href: "/contact", label: "Contact", emoji: "✉️", matchPrefixes: ["/contact"] },
];

function isPathMatching(pathname: string | null, href: string, prefixes?: string[]): boolean {
  const normalized = normalizePathname(pathname);
  if (!normalized) return false;
  if (href === "/") return normalized === "/";
  if (normalized === href) return true;
  if (!prefixes) return false;
  return prefixes.some((p) => normalized === p || normalized.startsWith(`${p}/`));
}

const menuVariants: Variants = {
  hidden: {
    opacity: 0,
    height: 0,
    transition: { duration: 0.3, ease: "easeInOut" as const },
  },
  visible: {
    opacity: 1,
    height: "auto",
    transition: {
      duration: 0.4,
      ease: "easeOut" as const,
      staggerChildren: 0.05,
      when: "beforeChildren",
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

export function Navbar() {
  const pathname = usePathname();
  const { activeAccentColor } = useAuth();
  const accent = ACCENT_COLOR_OPTIONS[activeAccentColor];
  const [kitsuneEnabled] = useKitsuneEnabled();
  const isFocusMode = isFocusModePath(pathname);
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const isOpen = openMenuPath !== null && openMenuPath === pathname;
  const setIsOpen = (val: boolean | ((prev: boolean) => boolean)) => {
    setOpenMenuPath((prev) => {
      const currentOpen = prev !== null && prev === pathname;
      const next = typeof val === "function" ? val(currentOpen) : val;
      return next ? (pathname ?? "/") : null;
    });
  };
  const [scrolled, setScrolled] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<Record<string, boolean>>({});
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navContainerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });

  useEffect(() => {
    if (isFocusMode) return;
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isFocusMode]);

  useEffect(() => {
    if (!isAmbientMusicAllowedPath(pathname)) {
      pauseAmbientMusic();
    }
  }, [pathname]);

  // Global Cmd+K / Ctrl+K shortcut & Escape / outside click to close dropdown
  useEffect(() => {
    if (isFocusMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpenDropdown(null);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [isFocusMode]);

  const handleGroupEnter = (href: string) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenDropdown(href);
  };

  const handleGroupLeave = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdown(null);
    }, 120);
  };

  if (isFocusMode) return null;

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
            className="lg:hidden fixed inset-0 top-16 bg-black/50 backdrop-blur-[2px] z-40"
          />
        )}
      </AnimatePresence>

      <motion.nav
        ref={navContainerRef}
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.34, 1.56, 0.64, 1] }}
        style={
          scrolled
            ? {
                boxShadow: `0 8px 28px rgba(15,23,42,0.12), 0 1px 0 ${accent.border}, 0 0 24px ${accent.cssGlow}`,
              }
            : undefined
        }
        className={`
          fixed top-0 left-0 right-0 z-50 transition-all duration-500
          ${scrolled || isOpen
            ? "glass-nav py-2"
            : "bg-transparent py-3 sm:py-4"
          }
        `}
      >
        {scrolled && (
          <div
            style={{
              background: `linear-gradient(90deg, transparent, ${accent.primary}, transparent)`,
            }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-75"
          />
        )}
        <div className="section-container">
          <div className="flex items-center justify-between gap-2">

            {/* Logo */}
            <Link href="/" className="flex items-center gap-2.5 group min-w-0" onClick={() => setOpenDropdown(null)}>
              <motion.div
                className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg overflow-hidden flex-shrink-0 bg-[#030b20] ring-1 ring-quantum/25 dark:ring-white/15 shadow-[0_0_12px_rgba(0,195,245,0.16)]"
                whileHover={{ scale: 1.08 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
              >
                <Image src="/images/logo-mark.png" alt="Rashad Hamidi logo" width={36} height={36} priority className="w-full h-full object-cover" />
                <span className="absolute inset-0 rounded-lg bg-gradient-to-br from-sky-400 via-aurora-400 to-nebula-400 opacity-0 group-hover:opacity-25 blur-md transition-opacity duration-300" />
              </motion.div>
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-serif font-bold text-sm sm:text-base truncate bg-gradient-to-r from-sky-600 via-indigo-600 to-purple-600 dark:from-sky-400 dark:via-aurora-400 dark:to-nebula-300 bg-clip-text text-transparent">
                  Rashad Hamidi
                </span>
                <span
                  className="font-serif font-bold text-xs sm:text-base bg-gradient-to-r from-sky-600 via-indigo-600 to-purple-600 dark:from-sky-400 dark:via-aurora-400 dark:to-nebula-300 bg-clip-text text-transparent"
                  style={{
                    fontFamily: '"DecoTypeThuluth", serif',
                    lineHeight: 1.5,
                    textAlign: "center",
                    direction: "rtl",
                  }}
                >
                  رشاد حميدي
                </span>
              </div>
            </Link>

            {/* Desktop Navigation (6 main items + dropdown sublists) */}
            <div className="hidden lg:flex items-center gap-1">
              {NAV_LINKS.map((link) => {
                const isActive = isPathMatching(pathname, link.href, link.matchPrefixes);
                const hasChildren = Boolean(link.children && link.children.length > 0);
                const isDropdownOpen = hasChildren && openDropdown === link.href;

                if (!hasChildren) {
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setOpenDropdown(null)}
                      style={
                        isActive
                          ? {
                              color: accent.primary,
                              backgroundColor: accent.softBg,
                            }
                          : undefined
                      }
                      className={`
                        nav-link relative px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200
                        ${isActive
                          ? ""
                          : "text-foreground/70 hover:text-foreground hover:bg-foreground/[0.04] dark:hover:bg-white/5"
                        }
                      `}
                    >
                      {link.label}
                      {isActive && (
                        <motion.div
                          layoutId="nav-indicator"
                          style={{
                            background: `linear-gradient(90deg, ${accent.primary}, ${accent.secondary})`,
                          }}
                          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full"
                          transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        />
                      )}
                    </Link>
                  );
                }

                return (
                  <div
                    key={link.href}
                    className="relative"
                    onMouseEnter={() => handleGroupEnter(link.href)}
                    onMouseLeave={handleGroupLeave}
                  >
                    <div
                      style={
                        isActive
                          ? {
                              color: accent.primary,
                              backgroundColor: accent.softBg,
                            }
                          : undefined
                      }
                      className={`
                        nav-link relative inline-flex items-center rounded-lg text-sm font-medium transition-all duration-200
                        ${isActive
                          ? ""
                          : "text-foreground/70 hover:text-foreground hover:bg-foreground/[0.04] dark:hover:bg-white/5"
                        }
                      `}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setOpenDropdown(null)}
                        className="pl-3 pr-1 py-2"
                      >
                        {link.label}
                      </Link>
                      <button
                        type="button"
                        aria-label={`Toggle ${link.label} submenu`}
                        aria-haspopup="menu"
                        aria-expanded={isDropdownOpen}
                        onClick={() =>
                          setOpenDropdown((prev) => (prev === link.href ? null : link.href))
                        }
                        className="pr-2.5 pl-0.5 py-2 text-current opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        <ChevronDown
                          size={13}
                          className={`transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""}`}
                        />
                      </button>
                      {isActive && (
                        <motion.div
                          layoutId="nav-indicator"
                          style={{
                            background: `linear-gradient(90deg, ${accent.primary}, ${accent.secondary})`,
                          }}
                          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full"
                          transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        />
                      )}
                    </div>

                    {/* Dropdown sublist */}
                    <AnimatePresence>
                      {isDropdownOpen && link.children && (
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.97 }}
                          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                          role="menu"
                          className="absolute left-0 top-full pt-2 w-64 z-50"
                        >
                          <div
                            style={{
                              borderColor: accent.border,
                              boxShadow: `0 14px 36px rgba(15,23,42,0.14), 0 0 24px ${accent.cssGlow}`,
                            }}
                            className="relative overflow-hidden glass-card border p-2 space-y-1 shadow-xl dark:shadow-[0_18px_50px_rgba(2,4,18,0.45)]"
                          >
                            <div
                              style={{
                                background: `linear-gradient(90deg, transparent, ${accent.primary}, transparent)`,
                              }}
                              className="pointer-events-none absolute inset-x-4 top-0 h-px opacity-75"
                            />
                            <Link
                              href={link.href}
                              role="menuitem"
                              onClick={() => setOpenDropdown(null)}
                              className="flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-mono uppercase tracking-wider text-foreground/50 hover:text-foreground hover:bg-foreground/[0.04] dark:hover:bg-white/5 transition-colors"
                            >
                              <span>All {link.label}</span>
                              <ArrowRight size={11} />
                            </Link>
                            <div className="h-px bg-foreground/10 dark:bg-white/10 my-1" />
                            {link.children.map((child) => {
                              const ChildIcon = child.icon;
                              const childActive = isPathMatching(pathname, child.href, child.matchPrefixes);
                              return (
                                <Link
                                  key={child.href}
                                  href={child.href}
                                  role="menuitem"
                                  onClick={() => setOpenDropdown(null)}
                                  style={
                                    childActive
                                      ? {
                                          backgroundColor: accent.softBg,
                                          borderColor: accent.border,
                                          color: accent.primary,
                                        }
                                      : undefined
                                  }
                                  className={`flex items-start gap-3 px-3 py-2.5 rounded-xl border transition-colors ${
                                    childActive
                                      ? ""
                                      : "hover:bg-foreground/[0.04] dark:hover:bg-white/5 border-transparent"
                                  }`}
                                >
                                  <span
                                    style={
                                      childActive
                                        ? {
                                            backgroundColor: accent.softBg,
                                            color: accent.primary,
                                          }
                                        : undefined
                                    }
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                                      childActive
                                        ? ""
                                        : "bg-foreground/[0.05] dark:bg-white/5 text-foreground/65"
                                    }`}
                                  >
                                    <ChildIcon size={15} />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block text-sm font-medium text-foreground/90">
                                      {child.label}
                                    </span>
                                    <span className="block text-[11px] text-foreground/50 leading-snug">
                                      {child.desc}
                                    </span>
                                  </span>
                                </Link>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            {/* Right side controls */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
              {/* Command Palette trigger (desktop/tablet pill; on < sm phones available inside menu drawer) */}
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setPaletteOpen(true)}
                aria-label="Open quick search (Ctrl+K)"
                title="Quick Search (Ctrl+K / ⌘K)"
                className="hidden sm:flex h-10 px-3 rounded-full glass border border-foreground/10 dark:border-white/10 hover:border-quantum/40 items-center justify-center gap-2 text-foreground/65 hover:text-quantum transition-colors cursor-pointer"
              >
                <Search size={15} />
                <span className="hidden sm:inline text-xs font-mono text-foreground/45">Search</span>
                <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-foreground/[0.05] dark:bg-white/5 border border-foreground/10 dark:border-white/10 text-[10px] font-mono text-foreground/45">
                  ⌘K
                </kbd>
              </motion.button>

              <MusicToggle />
              <div className="hidden sm:block">
                <KitsuneToggle />
              </div>
              <ThemeToggle />
              <AccountMenu />

              {/* Mobile hamburger */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsOpen((v) => !v)}
                aria-expanded={isOpen}
                style={isOpen ? { borderColor: accent.border } : undefined}
                className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-xl glass border border-foreground/10 dark:border-white/10 flex items-center justify-center text-foreground/80 hover:text-foreground transition-colors cursor-pointer"
                aria-label="Toggle menu"
              >
                <AnimatePresence mode="wait">
                  {isOpen ? (
                    <motion.div
                      key="close"
                      initial={{ rotate: -90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: 90, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <X size={20} />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="menu"
                      initial={{ rotate: 90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: -90, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Menu size={20} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>
          </div>

          {/* Mobile Dropdown Menu */}
          <AnimatePresence>
            {isOpen && (
              <motion.div
                variants={menuVariants}
                initial="hidden"
                animate="visible"
                exit="hidden"
                className="lg:hidden max-h-[calc(100dvh-4.75rem)] overflow-y-auto overscroll-contain pb-4"
              >
                <div className="pt-4 pb-2 space-y-1">
                  {NAV_LINKS.map((link) => {
                    const isActive = isPathMatching(pathname, link.href, link.matchPrefixes);
                    const hasChildren = Boolean(link.children && link.children.length > 0);
                    const isExpanded = mobileExpanded[link.href] ?? isActive;

                    return (
                      <motion.div key={link.href} variants={itemVariants}>
                        <div
                          style={
                            isActive
                              ? {
                                  backgroundColor: accent.softBg,
                                  borderColor: accent.border,
                                  color: accent.primary,
                                }
                              : undefined
                          }
                          className={`
                            flex items-center rounded-xl text-sm font-medium border transition-all duration-200
                            ${isActive
                              ? ""
                              : "border-transparent text-foreground/75 hover:text-foreground hover:bg-foreground/[0.04] dark:hover:bg-white/5"
                            }
                          `}
                        >
                          <Link
                            href={link.href}
                            onClick={() => setIsOpen(false)}
                            className="flex-1 flex items-center gap-3 px-4 py-3"
                          >
                            <span className="text-lg w-7 text-center">{link.emoji}</span>
                            <span>{link.label}</span>
                          </Link>

                          {hasChildren && (
                            <button
                              type="button"
                              aria-label={`Expand ${link.label} sublist`}
                              aria-expanded={isExpanded}
                              onClick={() =>
                                setMobileExpanded((prev) => ({
                                  ...prev,
                                  [link.href]: !(prev[link.href] ?? isActive),
                                }))
                              }
                              className="px-4 py-3 text-foreground/60 hover:text-foreground cursor-pointer"
                            >
                              <ChevronDown
                                size={16}
                                className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                              />
                            </button>
                          )}
                        </div>

                        {/* Mobile indented sublist */}
                        {hasChildren && isExpanded && link.children && (
                          <div className="mt-1 ml-6 pl-3 border-l border-foreground/10 dark:border-white/10 space-y-1">
                            {link.children.map((child) => {
                              const ChildIcon = child.icon;
                              const childActive = isPathMatching(pathname, child.href, child.matchPrefixes);
                              return (
                                <Link
                                  key={child.href}
                                  href={child.href}
                                  onClick={() => setIsOpen(false)}
                                  style={
                                    childActive
                                      ? {
                                          color: accent.primary,
                                          backgroundColor: accent.softBg,
                                        }
                                      : undefined
                                  }
                                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                                    childActive
                                      ? ""
                                      : "text-foreground/65 hover:text-foreground hover:bg-foreground/[0.04] dark:hover:bg-white/5"
                                  }`}
                                >
                                  <ChildIcon size={14} />
                                  <span>{child.label}</span>
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>

                {/* Mobile quick utilities for compact phones (< sm) */}
                <div className="sm:hidden grid grid-cols-2 gap-2 px-1 pt-2 pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setPaletteOpen(true);
                    }}
                    className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl glass border border-foreground/10 dark:border-white/10 text-xs font-mono text-foreground/80 cursor-pointer"
                  >
                    <Search size={13} />
                    Quick Search
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleKitsuneGlobal()}
                    style={
                      kitsuneEnabled
                        ? { borderColor: accent.border, color: accent.primary }
                        : undefined
                    }
                    className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl glass border border-foreground/10 dark:border-white/10 text-xs font-mono text-foreground/80 cursor-pointer"
                  >
                    <span>🦊</span>
                    Kitsune: {kitsuneEnabled ? "On" : "Off"}
                  </button>
                </div>

                <MobileAccountSection onNavigate={() => setIsOpen(false)} />
                {/* Personalised cosmic accent strip */}
                <div
                  style={{
                    background: `linear-gradient(90deg, ${accent.primary}, ${accent.secondary}, ${accent.primary})`,
                  }}
                  className="h-0.5 mt-3 rounded-full mx-4 opacity-85"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* GPU-accelerated top scroll progress bar synced with Personal Accent Aura */}
        <motion.div
          style={{
            scaleX,
            background: `linear-gradient(90deg, ${accent.primary}, ${accent.secondary}, ${accent.primary})`,
          }}
          className="absolute bottom-0 left-0 right-0 h-[2px] origin-left pointer-events-none"
        />
      </motion.nav>

      {paletteOpen && <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />}
    </>
  );
}
