"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Moon, Search, Sun } from "lucide-react";
import { MusicToggle } from "@/components/MusicToggle";
import type { ScienceSuiteTheme } from "./sciencePrefs";

export interface ScienceNavItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

interface ScienceNavbarProps<T extends string> {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  navItems: ScienceNavItem<T>[];
  activeView: T;
  onNavigate: (view: T) => void;
  theme: ScienceSuiteTheme;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
}

export function ScienceNavbar<T extends string>({
  title,
  subtitle,
  icon: BrandIcon,
  navItems,
  activeView,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenSearch,
}: ScienceNavbarProps<T>) {
  const mobileCols =
    navItems.length <= 4 ? "grid-cols-4" : navItems.length === 5 ? "grid-cols-5" : "grid-cols-6";

  return (
    <>
      {/* Cosmic top ribbon */}
      <div
        className="fixed top-0 left-0 right-0 z-50 h-[3px] pointer-events-none"
        style={{
          background: "linear-gradient(90deg, #00d4ff 0%, #38bdf8 25%, #6366f1 55%, #a855f7 82%, #e879f9 100%)",
        }}
        aria-hidden="true"
      />

      {/* Top Navigation Bar */}
      <header className="sci-navbar fixed top-[3px] left-0 right-0 z-40 h-16">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
          {/* Left: Back link + Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/projects/science"
              className="sci-pill inline-flex h-9 items-center gap-1.5 px-2.5 sm:px-3 text-xs font-medium shrink-0"
              aria-label="Back to Science Projects hub"
            >
              <ArrowLeft size={13} />
              <span className="hidden sm:inline">Science</span>
            </Link>

            <button
              type="button"
              onClick={() => onNavigate(navItems[0].id)}
              className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 text-white shadow-md"
                style={{
                  background: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 52%, #9333ea 100%)",
                }}
              >
                <BrandIcon size={17} />
              </span>
              <span className="min-w-0 leading-tight">
                <span
                  className="sci-serif block text-base sm:text-lg font-bold tracking-tight truncate"
                  style={{ color: "var(--sci-ink)" }}
                >
                  {title}
                </span>
                <span
                  className="hidden sm:block text-[10px] sci-mono uppercase tracking-[0.16em] truncate"
                  style={{ color: "var(--sci-ink-muted)" }}
                >
                  {subtitle}
                </span>
              </span>
            </button>
          </div>

          {/* Center: Desktop View Pills */}
          <nav
            className="hidden lg:flex items-center gap-1 rounded-full border p-1"
            style={{
              background: "var(--sci-surface-alt)",
              borderColor: "var(--sci-border)",
            }}
            aria-label={`${title} views`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active ? "sci-pill-active" : ""
                  }`}
                  style={active ? undefined : { color: "var(--sci-ink-soft)" }}
                >
                  <Icon size={13} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="sci-pill inline-flex h-9 items-center gap-1.5 px-2.5 sm:px-3 text-xs font-medium cursor-pointer"
              aria-label="Quick search (Ctrl+K)"
            >
              <Search size={13} />
              <span className="hidden xl:inline">Search</span>
              <kbd className="hidden xl:inline sci-mono text-[10px] opacity-70">Ctrl K</kbd>
            </button>

            <MusicToggle variant="science" />

            <button
              type="button"
              onClick={onToggleTheme}
              className="sci-pill inline-flex h-9 w-9 items-center justify-center cursor-pointer"
              style={{ color: "var(--sci-cyan)" }}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="sci-bottom-nav fixed bottom-0 left-0 right-0 z-40 lg:hidden"
        aria-label={`${title} mobile navigation`}
      >
        <div className={`grid ${mobileCols} h-[58px] max-w-lg mx-auto`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className="flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors relative"
                style={{
                  color: active ? "var(--sci-cyan)" : "var(--sci-ink-muted)",
                }}
              >
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-8 rounded-full"
                    style={{
                      background: "linear-gradient(90deg, #00d4ff, #a855f7)",
                    }}
                    aria-hidden="true"
                  />
                )}
                <Icon size={17} />
                <span className="text-[10px] font-semibold leading-none truncate max-w-[70px]">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
