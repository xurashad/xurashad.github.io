"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Download, Moon, Orbit, Sun } from "lucide-react";
import {
  readScienceTheme,
  writeScienceTheme,
  type ScienceSuiteTheme,
} from "../../projects/science/_shared/sciencePrefs";
import "../../projects/science/_shared/science-suite.css";
import {
  BookReaderLab,
  type BookEdition,
} from "../../projects/science/theoretical-physics/_components/BookReaderLab";
import { BOOK_META } from "../../projects/science/theoretical-physics/_data/bookTocData";

const THEME_KEY = "books-theophys-theme-v1";

function readQueryPage(): number {
  if (typeof window === "undefined") return 1;
  const raw = new URLSearchParams(window.location.search).get("page");
  const parsed = parseInt(raw ?? "", 10);
  if (Number.isNaN(parsed)) return 1;
  return Math.max(1, Math.min(BOOK_META.pageCount, parsed));
}

function readQueryEdition(): BookEdition | undefined {
  if (typeof window === "undefined") return undefined;
  const ed = new URLSearchParams(window.location.search).get("edition");
  return ed === "dark" || ed === "light" ? ed : undefined;
}

export default function FoundationsBookStudioPage() {
  const [theme, setTheme] = useState<ScienceSuiteTheme>(() =>
    readScienceTheme(THEME_KEY, "dark"),
  );
  const [page, setPage] = useState(1);
  const [edition, setEdition] = useState<BookEdition | undefined>(undefined);
  const [sessionKey, setSessionKey] = useState(0);

  useEffect(() => {
    writeScienceTheme(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const qPage = readQueryPage();
    const qEd = readQueryEdition();
    if (qPage === 1 && qEd === undefined) return;
    const id = window.setTimeout(() => {
      setPage(qPage);
      if (qEd) setEdition(qEd);
      setSessionKey((k) => k + 1);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const handlePageChange = useCallback((nextPage: number) => {
    setPage(nextPage);
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (nextPage > 1) params.set("page", String(nextPage));
    else params.delete("page");
    const qs = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`,
    );
  }, []);

  const handleEditionChange = useCallback((nextEdition: BookEdition) => {
    setEdition(nextEdition);
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    params.set("edition", nextEdition);
    const qs = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`,
    );
  }, []);

  const activeEdition: BookEdition = edition ?? theme;
  const isDarkUi = theme === "dark";

  return (
    <div
      data-theme={theme}
      className="science-app-root flex h-dvh flex-col overflow-hidden antialiased"
    >
      {/* Full-Viewport Book Studio Top Bar */}
      <header
        className="flex flex-nowrap items-center justify-between gap-2 px-2.5 sm:px-4 py-2 border-b shrink-0"
        style={{
          background: "var(--sci-surface)",
          borderColor: "var(--sci-border)",
        }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link
            href="/books"
            className="sci-pill inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold shrink-0"
            aria-label="Back to Books"
          >
            <ArrowLeft size={13} />
            <span className="hidden sm:inline">Books</span>
          </Link>

          <Link
            href="/projects/science/theoretical-physics"
            className="sci-pill hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium shrink-0"
            title="Open Theoretical Physics Interactive Lab"
          >
            <Orbit size={13} style={{ color: "var(--sci-cyan)" }} />
            <span>Physics Lab</span>
          </Link>

          <div
            className="hidden sm:block h-5 w-px mx-0.5 shrink-0"
            style={{ background: "var(--sci-border)" }}
          />

          <span
            className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
            style={{
              background: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 55%, #9333ea 100%)",
            }}
          >
            <BookOpen size={15} />
          </span>

          <div className="min-w-0">
            <h1 className="sci-serif text-[13px] sm:text-base font-bold truncate leading-tight">
              {BOOK_META.title}
            </h1>
            <p
              className="hidden sm:block text-[10px] sci-mono truncate leading-tight"
              style={{ color: "var(--sci-ink-muted)" }}
            >
              {`${BOOK_META.pageCount} pp. · ${BOOK_META.partsCount} Parts · ${BOOK_META.chaptersCount} Chapters · Updated ${BOOK_META.lastUpdatedLabel}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={activeEdition === "dark" ? BOOK_META.darkPdfUrl : BOOK_META.pdfUrl}
            download={
              activeEdition === "dark"
                ? BOOK_META.darkDownloadFilename
                : BOOK_META.downloadFilename
            }
            className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg border cursor-pointer hover:border-[var(--sci-border-strong)]"
            style={{
              background: "var(--sci-surface-alt)",
              borderColor: "var(--sci-border)",
              color: "var(--sci-ink)",
            }}
            aria-label={`Download ${activeEdition === "dark" ? "Dark" : "Light"} Edition PDF`}
            title={`Download ${activeEdition === "dark" ? "Dark" : "Light"} PDF`}
          >
            <Download size={14} />
          </a>
          <a
            href={BOOK_META.darkPdfUrl}
            download={BOOK_META.darkDownloadFilename}
            className="sci-pill hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold"
            title="Download Dark Celestial Edition PDF"
          >
            <Download size={12} />
            Dark PDF
          </a>
          <a
            href={BOOK_META.pdfUrl}
            download={BOOK_META.downloadFilename}
            className="sci-pill hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold"
            title="Download Light Celestial Edition PDF"
          >
            <Download size={12} />
            Light PDF
          </a>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer hover:border-[var(--sci-border-strong)]"
            style={{
              background: "var(--sci-surface-alt)",
              borderColor: "var(--sci-border)",
              color: "var(--sci-cyan)",
            }}
            aria-label={isDarkUi ? "Switch studio chrome to light mode" : "Switch studio chrome to dark mode"}
            title={isDarkUi ? "Light studio chrome" : "Dark studio chrome"}
          >
            {isDarkUi ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      {/* Main Full-Viewport PDF Studio Workspace */}
      <main className="flex-1 min-h-0 p-0 sm:p-3 flex flex-col">
        <BookReaderLab
          studioMode
          key={sessionKey}
          theme={theme}
          initialPage={page}
          initialEdition={activeEdition}
          onPageChange={handlePageChange}
          onEditionChange={handleEditionChange}
        />
      </main>
    </div>
  );
}
