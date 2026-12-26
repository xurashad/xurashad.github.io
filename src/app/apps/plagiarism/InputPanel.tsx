"use client";

import { useRef, useState, DragEvent, ChangeEvent } from "react";
import {
  Keyboard,
  FileUp,
  Trash2,
  Globe,
  StopCircle,
  CloudUpload,
  Loader2,
  GitCompareArrows,
  ShieldCheck,
} from "lucide-react";
import { extractTextFromFile } from "./lib/fileParser";

interface InputPanelProps {
  mode: "web" | "local";
  text: string;
  referenceText: string;
  excludeUrls: string;
  phase: "idle" | "scanning" | "done" | "cancelled";
  onModeChange: (m: "web" | "local") => void;
  onTextChange: (v: string) => void;
  onReferenceChange: (v: string) => void;
  onExcludeChange: (v: string) => void;
  onScan: () => void;
  onStop: () => void;
  onError: (msg: string) => void;
}

export function InputPanel({
  mode,
  text,
  referenceText,
  excludeUrls,
  phase,
  onModeChange,
  onTextChange,
  onReferenceChange,
  onExcludeChange,
  onScan,
  onStop,
  onError,
}: InputPanelProps) {
  const [isDraggingMain, setIsDraggingMain] = useState(false);
  const [isDraggingRef, setIsDraggingRef] = useState(false);
  const [parsingTarget, setParsingTarget] = useState<"main" | "ref" | null>(null);
  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const refFileInputRef = useRef<HTMLInputElement>(null);

  const wordCount = text.trim().split(/\s+/).filter((w) => w.length > 0).length;
  const refWordCount = referenceText.trim().split(/\s+/).filter((w) => w.length > 0).length;
  const charCount = text.length;

  const isScanning = phase === "scanning";
  const canRun =
    mode === "web"
      ? wordCount >= 10
      : wordCount >= 5 && refWordCount >= 5;

  async function handleFile(file: File | undefined, target: "main" | "ref") {
    if (!file) return;
    setParsingTarget(target);
    try {
      const extracted = await extractTextFromFile(file);
      if (target === "main") onTextChange(extracted);
      else onReferenceChange(extracted);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not read file.");
    } finally {
      setParsingTarget(null);
      if (target === "main" && mainFileInputRef.current) {
        mainFileInputRef.current.value = "";
      }
      if (target === "ref" && refFileInputRef.current) {
        refFileInputRef.current.value = "";
      }
    }
  }

  const onMainDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDraggingMain(false);
    handleFile(e.dataTransfer.files[0], "main");
  };

  const onRefDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDraggingRef(false);
    handleFile(e.dataTransfer.files[0], "ref");
  };

  return (
    <div className="glass-card p-4 sm:p-5 flex flex-col gap-4 h-full border border-foreground/10 dark:border-white/8">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-foreground/[0.04] dark:bg-white/[0.04] border border-foreground/10 dark:border-white/8">
        <button
          type="button"
          onClick={() => onModeChange("web")}
          disabled={isScanning}
          className={`flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg text-xs font-semibold transition-all ${
            mode === "web"
              ? "bg-quantum/20 text-quantum border border-quantum/35 shadow-sm"
              : "text-foreground/60 hover:text-foreground border border-transparent"
          }`}
        >
          <Globe size={14} />
          <span>Web Scan</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange("local")}
          disabled={isScanning}
          className={`flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg text-xs font-semibold transition-all ${
            mode === "local"
              ? "bg-olive/20 text-olive-700 dark:text-olive-300 border border-olive/35 shadow-sm"
              : "text-foreground/60 hover:text-foreground border border-transparent"
          }`}
        >
          <GitCompareArrows size={14} />
          <span>Local Diff (Offline)</span>
        </button>
      </div>

      {/* Primary Document Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-foreground/75 text-sm font-semibold">
          <Keyboard size={15} className="text-quantum" />
          <span>{mode === "local" ? "Document A (Source)" : "Document Input"}</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={mainFileInputRef}
            type="file"
            accept=".txt,.md,.html,.csv,.pdf,.docx,.doc"
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              handleFile(e.target.files?.[0], "main")
            }
          />
          <button
            type="button"
            onClick={() => mainFileInputRef.current?.click()}
            disabled={isScanning || parsingTarget !== null}
            className="flex items-center gap-1.5 text-xs font-medium px-3 min-h-[38px] rounded-lg border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/70 hover:text-foreground hover:bg-foreground/[0.08] dark:hover:bg-white/10 transition-all disabled:opacity-40"
          >
            <FileUp size={13} />
            <span>Upload</span>
          </button>
        </div>
      </div>

      {/* Primary Textarea */}
      <div
        className="relative"
        onDragOver={(e) => { e.preventDefault(); setIsDraggingMain(true); }}
        onDragLeave={(e) => { e.preventDefault(); setIsDraggingMain(false); }}
        onDrop={onMainDrop}
      >
        {isDraggingMain && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl bg-quantum/10 border-2 border-dashed border-quantum/60 pointer-events-none">
            <CloudUpload size={30} className="text-quantum mb-2" />
            <p className="text-xs text-quantum font-medium">Drop file to extract text</p>
          </div>
        )}

        {parsingTarget === "main" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl bg-background/85 dark:bg-black/65 backdrop-blur-sm">
            <Loader2 size={26} className="text-quantum animate-spin mb-2" />
            <p className="text-xs text-foreground/75">Extracting text…</p>
          </div>
        )}

        <textarea
          id="plagiarism-text-input"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          disabled={isScanning || parsingTarget === "main"}
          placeholder="Paste your document here, or drag & drop a PDF, DOCX, or TXT file…"
          className={`w-full ${mode === "local" ? "h-44" : "h-64 sm:h-72"} p-4 pr-10 font-mono text-sm bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-quantum/40 focus:border-quantum/40 transition-colors resize-y text-foreground/85 placeholder:text-foreground/35 disabled:opacity-50`}
        />

        {text && !isScanning && (
          <button
            type="button"
            onClick={() => onTextChange("")}
            title="Clear text"
            aria-label="Clear Document A"
            className="absolute top-2 right-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-foreground/35 hover:text-crimson hover:bg-crimson/10 transition-colors"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {/* Mode-specific secondary input */}
      {mode === "local" ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-foreground/75 text-sm font-semibold">
              <ShieldCheck size={15} className="text-olive-600 dark:text-olive-400" />
              <span>Document B (Reference)</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={refFileInputRef}
                type="file"
                accept=".txt,.md,.html,.csv,.pdf,.docx,.doc"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  handleFile(e.target.files?.[0], "ref")
                }
              />
              <button
                type="button"
                onClick={() => refFileInputRef.current?.click()}
                disabled={parsingTarget !== null}
                className="flex items-center gap-1.5 text-xs font-medium px-3 min-h-[38px] rounded-lg border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/70 hover:text-foreground hover:bg-foreground/[0.08] dark:hover:bg-white/10 transition-all disabled:opacity-40"
              >
                <FileUp size={13} />
                <span>Upload Ref</span>
              </button>
            </div>
          </div>

          <div
            className="relative"
            onDragOver={(e) => { e.preventDefault(); setIsDraggingRef(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDraggingRef(false); }}
            onDrop={onRefDrop}
          >
            {isDraggingRef && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl bg-olive/10 border-2 border-dashed border-olive/60 pointer-events-none">
                <CloudUpload size={28} className="text-olive-500 mb-2" />
                <p className="text-xs text-olive-600 dark:text-olive-400 font-medium">
                  Drop reference file here
                </p>
              </div>
            )}

            {parsingTarget === "ref" && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl bg-background/85 dark:bg-black/65 backdrop-blur-sm">
                <Loader2 size={24} className="text-olive-500 animate-spin mb-2" />
                <p className="text-xs text-foreground/75">Extracting reference text…</p>
              </div>
            )}

            <textarea
              id="plagiarism-ref-input"
              value={referenceText}
              onChange={(e) => onReferenceChange(e.target.value)}
              placeholder="Paste reference text or drop a PDF/DOCX/TXT to compare 100% offline with zero network calls…"
              className="w-full h-44 p-4 pr-10 font-mono text-sm bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-olive/40 focus:border-olive/40 transition-colors resize-y text-foreground/85 placeholder:text-foreground/35"
            />

            {referenceText && (
              <button
                type="button"
                onClick={() => onReferenceChange("")}
                title="Clear reference text"
                aria-label="Clear Document B"
                className="absolute top-2 right-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-foreground/35 hover:text-crimson hover:bg-crimson/10 transition-colors"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
          <p className="text-[11px] font-mono text-olive-600 dark:text-olive-400">
            Instant offline comparison — {refWordCount.toLocaleString()} reference words loaded.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="exclude-urls"
            className="text-[10px] font-mono text-foreground/45 uppercase tracking-widest"
          >
            Exclude URLs (comma-separated)
          </label>
          <input
            id="exclude-urls"
            type="text"
            value={excludeUrls}
            onChange={(e) => onExcludeChange(e.target.value)}
            placeholder="e.g., wikipedia.org, mywebsite.com"
            disabled={isScanning}
            className="px-3 min-h-[42px] text-sm bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-quantum/40 transition-colors text-foreground/85 placeholder:text-foreground/35 disabled:opacity-50"
          />
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="text-xs font-mono text-foreground/45">
          {wordCount.toLocaleString()} words &nbsp;·&nbsp; {charCount.toLocaleString()} chars
        </div>
        <div className="flex gap-2">
          {isScanning ? (
            <button
              type="button"
              onClick={onStop}
              className="flex items-center gap-2 px-4 min-h-[42px] text-sm font-semibold rounded-xl border border-crimson/35 bg-crimson/12 text-crimson hover:bg-crimson/20 transition-all"
            >
              <StopCircle size={15} />
              Stop Scan
            </button>
          ) : (
            <button
              type="button"
              onClick={onScan}
              disabled={!canRun}
              className={`flex items-center gap-2 px-5 min-h-[42px] text-sm font-semibold rounded-xl border transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                mode === "local"
                  ? "border-olive/35 bg-olive/18 text-olive-700 dark:text-olive-300 hover:bg-olive/28"
                  : "border-quantum/35 bg-quantum/15 text-quantum hover:bg-quantum/25 hover:shadow-[0_0_20px_rgba(0,195,245,0.15)]"
              }`}
            >
              {mode === "local" ? <GitCompareArrows size={15} /> : <Globe size={15} />}
              {mode === "local"
                ? "Compare Offline"
                : phase === "done" || phase === "cancelled"
                ? "Re-Check Plagiarism"
                : "Check Plagiarism"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
