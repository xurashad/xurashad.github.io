"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { GitFork, Link2, Mail, Sparkles } from "lucide-react";
import { getLunarPhase } from "@/lib/celestialAstronomy";
import { cycleCelestialQualityGlobal, useCelestialQuality } from "@/lib/celestialPerformance";
import { isFocusModePath } from "@/lib/focusMode";

const emptySubscribe = () => () => {};

interface FooterNavItem {
  href: string;
  label: string;
  children?: { href: string; label: string }[];
}

const FOOTER_LINKS: FooterNavItem[] = [
  { href: "/", label: "Home" },
  { href: "/apps", label: "Apps" },
  {
    href: "/resources",
    label: "Resources",
    children: [
      { href: "/datasets", label: "Datasets" },
      { href: "/documents", label: "Documents" },
      { href: "/books", label: "Books" },
    ],
  },
  {
    href: "/projects",
    label: "Projects",
    children: [
      { href: "/projects/science", label: "Science" },
      { href: "/projects/palestine", label: "Palestine" },
    ],
  },
  {
    href: "/personal",
    label: "Personal",
    children: [
      { href: "/blog", label: "Blog" },
      { href: "/art", label: "Art" },
      { href: "/photography", label: "Photography" },
    ],
  },
  { href: "/cv", label: "CV" },
  { href: "/pricing", label: "Plans (Free / Pro / Max)" },
  { href: "/account", label: "Account" },
  { href: "/contact", label: "Contact" },
];

const SOCIALS = [
  { href: "https://github.com/xurashad/", icon: GitFork, label: "GitHub" },
  //{ href: "https://twitter.com", icon: XIcon, label: "X (Twitter)" },
  { href: "https://www.linkedin.com/in/rashad-hamidi/", icon: Link2, label: "LinkedIn" },
  { href: "mailto:xurashad@gmail.com", icon: Mail, label: "Email" },
];

export function Footer() {
  const pathname = usePathname();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { quality, setting } = useCelestialQuality();

  if (isFocusModePath(pathname)) return null;

  const lunar = mounted ? getLunarPhase() : null;
  const qualityBadge =
    setting === "auto"
      ? `Auto · ${quality.charAt(0).toUpperCase() + quality.slice(1)}`
      : quality.charAt(0).toUpperCase() + quality.slice(1);

  return (
    <footer className="relative border-t border-foreground/10 dark:border-white/8 bg-background/35 backdrop-blur-sm overflow-hidden">
      {/* Celestial Horizon Eclipse Arc Divider */}
      <div className="relative w-full h-5 -mt-2.5 pointer-events-none select-none overflow-hidden">
        <svg viewBox="0 0 1440 28" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="footerHorizonArc" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(56,189,248,0)" />
              <stop offset="28%" stopColor="rgba(0,229,255,0.45)" />
              <stop offset="50%" stopColor="rgba(252,211,77,0.65)" />
              <stop offset="72%" stopColor="rgba(192,132,252,0.48)" />
              <stop offset="100%" stopColor="rgba(192,132,252,0)" />
            </linearGradient>
          </defs>
          <path
            d="M0,24 Q720,4 1440,24"
            fill="none"
            stroke="url(#footerHorizonArc)"
            strokeWidth="1.4"
          />
          <polygon
            points="720,7 724.5,14 720,21 715.5,14"
            className="fill-indigo-500/75 dark:fill-indigo-100/85"
          />
        </svg>
      </div>

      <div className="celestial-bg">
        <div className="section-container py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">

            {/* Brand */}
            <div className="space-y-4">
              <Link href="/" className="flex items-center gap-2.5 w-fit group">
                <motion.div
                  className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-[#030b20] ring-1 ring-quantum/25 dark:ring-white/15 shadow-[0_0_16px_rgba(0,195,245,0.16)]"
                  whileHover={{ scale: 1.08 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                >
                  <Image src="/images/logo-mark.png" alt="Rashad Hamidi logo" width={40} height={40} className="w-full h-full object-cover" />
                </motion.div>
                <span className="font-serif font-bold gradient-text-celestial">Rashad Hamidi</span>
              </Link>
              <p className="text-sm text-foreground/50 leading-relaxed max-w-xs">
                Exploring the realms of science, logic, and thought.
              </p>
              {/* Palestinian flag colors */}
              <div className="flex gap-1 items-center">
                <div className="w-4 h-4 rounded-sm bg-black" />
                <div className="w-4 h-4 rounded-sm bg-photon-dim" />
                <div className="w-4 h-4 rounded-sm bg-olive" />
                <div className="w-4 h-4 rounded-sm bg-crimson" />
                {/*<span className="text-xs text-foreground/40 ml-1 font-mono">🇵🇸</span>*/}
              </div>
            </div>

            {/* Navigation */}
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-widest text-foreground/45 mb-4 pb-3 border-b border-foreground/10 dark:border-white/10">
                Navigation
              </h4>
              <ul className="space-y-2">
                {FOOTER_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-foreground/65 hover:text-nebula-600 dark:hover:text-nebula-300 transition-colors duration-200 font-medium"
                    >
                      {link.label}
                    </Link>
                    {link.children && (
                      <ul className="mt-1.5 ml-3 pl-3 border-l border-foreground/10 dark:border-white/10 space-y-1">
                        {link.children.map((child) => (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              className="text-xs text-foreground/50 hover:text-quantum transition-colors duration-200"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Socials */}
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-widest text-foreground/45 mb-4 pb-3 border-b border-foreground/10 dark:border-white/10">
                Connect
              </h4>
              <div className="flex flex-col gap-3">
                {SOCIALS.map(({ href, icon: Icon, label }) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-foreground/60 hover:text-nebula-600 dark:hover:text-nebula-300 transition-all duration-200 group"
                  >
                    <span className="w-8 h-8 rounded-lg glass flex items-center justify-center group-hover:border-fluor-cyan/45 group-hover:shadow-[0_0_16px_rgba(0,229,255,0.2)] transition-all">
                      <Icon size={14} />
                    </span>
                    {label}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="mt-12 pt-6 border-t border-foreground/10 dark:border-white/8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-foreground/50 dark:text-foreground/35 font-mono">
              © {new Date().getFullYear()} Rashad Hamidi. Built with ⚛️ & 🌿
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
              {lunar && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] border border-foreground/10 dark:border-white/10 text-foreground/55"
                  title="Calculated locally via synodic orbital math"
                >
                  <span>{lunar.emoji}</span>
                  <span>{lunar.name}</span>
                  <span className="text-quantum/80">{lunar.illumination}%</span>
                </span>
              )}
              {mounted && (
                <button
                  type="button"
                  onClick={() => cycleCelestialQualityGlobal()}
                  title="Click to cycle Celestial 3D visual quality tier"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] border border-foreground/10 dark:border-nebula/25 text-foreground/55 hover:text-quantum hover:border-quantum/40 transition-colors cursor-pointer"
                >
                  <Sparkles size={11} className="text-nebula-500 dark:text-nebula-400" />
                  <span>{qualityBadge}</span>
                </button>
              )}
              <p className="text-foreground/50 dark:text-foreground/35">
                <span className="text-nebula-600 dark:text-nebula-300">Theoretical</span>
                {" · "}
                <span className="text-quantum">Physics</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
