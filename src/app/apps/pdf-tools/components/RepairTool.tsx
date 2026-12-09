"use client";

import { useState, useCallback } from "react";
import { Loader2, Wrench, CheckCircle2, AlertTriangle, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  repairPdf,
  formatFileSize,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { RepairDiagnostic } from "../lib/types";

type Phase = "upload" | "ready" | "processing" | "error";

export function RepairTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [deepVisualRebuild, setDeepVisualRebuild] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [diagnostics, setDiagnostics] = useState<RepairDiagnostic[]>([]);
  const [recoveredPages, setRecoveredPages] = useState<number>(0);
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setDiagnostics([]);
    setOutputFile(null);
    setPhase("ready");
  }, []);

  const onInitialFile = useCallback((f: File) => handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleRepair = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    setDiagnostics([]);
    try {
      const res = await repairPdf(file, { deepVisualRebuild }, setProgress);
      const outName = `${file.name.replace(/\.pdf$/i, "")}_repaired.pdf`;
      downloadBlob(res.blob, outName);
      setDiagnostics(res.diagnostics);
      setRecoveredPages(res.recoveredPages);
      setOutputFile(blobToFile(res.blob, outName));
      setPhase("ready");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to recover readable pages from this file."
      );
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf,*/*"
          label="Damaged or malformed PDF files"
          hint="Strips stray header bytes, rebuilds XRef tables, or visually recovers pages"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "error") {
    return (
      <ErrorBox
        message={error}
        onRetry={() => {
          setPhase("upload");
          setFile(null);
        }}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground/90 truncate max-w-xs">
            {file?.name}
          </p>
          <p className="text-xs font-mono text-foreground/50">
            {file ? formatFileSize(file.size) : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change File
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
        </div>
      </div>

      <SectionCard title="Recovery Strategy">
        <ToggleSwitch
          label="Force Deep Visual Rebuild"
          checked={deepVisualRebuild}
          onChange={setDeepVisualRebuild}
          hint="Uses PDF.js's forgiving renderer to rescue pages even when structural tables are severely corrupt. (Leave off first to try lossless XRef repair.)"
        />
      </SectionCard>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Scanning & repairing PDF structure" />
        </div>
      )}

      {diagnostics.length > 0 && (
        <SectionCard title={`Repair Diagnostics (${recoveredPages} pages recovered)`}>
          <div className="space-y-2">
            {diagnostics.map((d, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.04] border border-foreground/10 dark:border-white/8 text-xs"
              >
                {d.status === "warn" ? (
                  <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 size={15} className="text-olive-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-semibold text-foreground/85">{d.step}: </span>
                  <span className="text-foreground/65">{d.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {outputFile && (
        <ResultBanner
          title="PDF repaired successfully"
          subtitle={`${recoveredPages} page(s) recovered`}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="repair-pdf"
        />
      )}

      <div className="flex justify-end">
        <ToolbarBtn
          variant="primary"
          onClick={handleRepair}
          disabled={phase === "processing"}
          className="px-5 py-2.5 text-sm"
        >
          {phase === "processing" ? (
            <>
              <Loader2 size={15} className="animate-spin" /> Repairing…
            </>
          ) : (
            <>
              <Wrench size={15} /> Repair PDF
            </>
          )}
        </ToolbarBtn>
      </div>
    </div>
  );
}
