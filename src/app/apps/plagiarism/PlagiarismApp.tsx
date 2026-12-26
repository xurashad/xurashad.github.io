"use client";

import { useState, useRef } from "react";
import { FileText, BarChart2, X } from "lucide-react";
import { InputPanel } from "./InputPanel";
import { ResultsPanel } from "./ResultsPanel";
import { performScan, performLocalDiffScan, ScanReport } from "./lib/scanner";

type Phase = "idle" | "scanning" | "done" | "cancelled";

export function PlagiarismApp() {
  const [mode, setMode] = useState<"web" | "local">("web");
  const [text, setText] = useState("");
  const [referenceText, setReferenceText] = useState("");
  const [excludeUrls, setExcludeUrls] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");
  const [report, setReport] = useState<ScanReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Mobile tab switcher below `lg` so results aren't buried below InputPanel
  const [mobilePane, setMobilePane] = useState<"input" | "report">("input");

  const abortControllerRef = useRef<AbortController | null>(null);

  async function handleScan() {
    const wc = text.trim().split(/\s+/).filter((w) => w.length > 0).length;

    if (mode === "local") {
      const rwc = referenceText.trim().split(/\s+/).filter((w) => w.length > 0).length;
      if (wc < 5 || rwc < 5) {
        setError("Please provide at least 5 words in both Document A and Document B.");
        return;
      }
      setError(null);
      const localReport = performLocalDiffScan(text, referenceText);
      setReport(localReport);
      setPhase("done");
      setMobilePane("report");
      return;
    }

    if (wc < 10) {
      setError("Please enter at least 10 words.");
      return;
    }
    setError(null);
    setReport(null);
    setProgress(0);
    setProgressMessage("Initialising scan…");
    setPhase("scanning");
    setMobilePane("report");

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await performScan(
        text,
        excludeUrls,
        controller.signal,
        (pct, msg) => {
          setProgress(pct);
          setProgressMessage(msg);
        }
      );

      if (!controller.signal.aborted) {
        setReport(result);
        setPhase("done");
      }
    } catch (err) {
      if (
        (err as DOMException).name === "AbortError" ||
        (err as Error).message === "User Cancelled"
      ) {
        setPhase("cancelled");
      } else {
        setError(
          "Scan failed. Please ensure you have an internet connection and try again, or switch to Local Diff (Offline)."
        );
        setPhase("idle");
      }
    } finally {
      abortControllerRef.current = null;
    }
  }

  function handleStop() {
    abortControllerRef.current?.abort();
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Dismissible error banner */}
      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl border border-crimson/35 bg-crimson/10 text-crimson text-sm flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg hover:bg-crimson/15 shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Mobile Input / Report Tab Switcher (< lg) */}
      <div className="lg:hidden grid grid-cols-2 gap-1.5 p-1 rounded-xl glass-card border border-foreground/10 dark:border-white/8">
        <button
          type="button"
          onClick={() => setMobilePane("input")}
          className={`flex items-center justify-center gap-2 min-h-[42px] rounded-lg text-xs font-semibold transition-all ${
            mobilePane === "input"
              ? "bg-quantum/20 text-quantum border border-quantum/35"
              : "text-foreground/60 border border-transparent"
          }`}
        >
          <FileText size={14} />
          <span>Input</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("report")}
          className={`flex items-center justify-center gap-2 min-h-[42px] rounded-lg text-xs font-semibold transition-all ${
            mobilePane === "report"
              ? "bg-quantum/20 text-quantum border border-quantum/35"
              : "text-foreground/60 border border-transparent"
          }`}
        >
          <BarChart2 size={14} />
          <span>
            Report
            {report ? ` (${report.plagiarizedPercent}%)` : phase === "scanning" ? "…" : ""}
          </span>
        </button>
      </div>

      {/* Two-column layout on large screens; tabbed on mobile/tablet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <div className={mobilePane === "input" ? "block" : "hidden lg:block"}>
          <InputPanel
            mode={mode}
            text={text}
            referenceText={referenceText}
            excludeUrls={excludeUrls}
            phase={phase}
            onModeChange={(m) => {
              setMode(m);
              setError(null);
            }}
            onTextChange={setText}
            onReferenceChange={setReferenceText}
            onExcludeChange={setExcludeUrls}
            onScan={handleScan}
            onStop={handleStop}
            onError={setError}
          />
        </div>
        <div className={mobilePane === "report" ? "block" : "hidden lg:block"}>
          <ResultsPanel
            phase={phase}
            progress={progress}
            progressMessage={progressMessage}
            report={report}
          />
        </div>
      </div>
    </div>
  );
}
