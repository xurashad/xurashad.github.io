"use client";

import { useState, useCallback } from "react";
import { Loader2, Unlock, Eye, EyeOff, Plus, Info } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  SectionCard,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  unlockPdf,
  downloadBlob,
  blobToFile,
  formatFileSize,
} from "../lib/pdfOperations";

type Phase = "upload" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function UnlockTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [inlineErr, setInlineErr] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setInlineErr("");
    setNote("");
    setOutputFile(null);
    setPhase("ready");
  }, []);

  const onInitialFile = useCallback((f: File) => handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setPhase("processing");
    setInlineErr("");
    setNote("");
    try {
      const res = await unlockPdf(file, password);
      const outName = `${file.name.replace(/\.pdf$/i, "")}_unlocked.pdf`;
      downloadBlob(res.blob, outName);
      setOutputFile(blobToFile(res.blob, outName));
      if (res.note) setNote(res.note);
      setPhase("ready");
    } catch (err) {
      setInlineErr(
        err instanceof Error
          ? err.message
          : "Incorrect password or unsupported encryption."
      );
      setPhase("ready");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="Password-protected PDF files"
          hint="Removes user/owner password protection locally in your browser"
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
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
          <p className="text-xs font-mono text-foreground/50">
            {file ? formatFileSize(file.size) : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change PDF
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
        </div>
      </div>

      <form onSubmit={handleUnlock}>
        <SectionCard title="Enter PDF Password">
          <p className="text-xs text-foreground/60">
            Enter the password required to open or edit this PDF (leave blank if the PDF only restricts printing/editing with an empty user password).
          </p>
          <div className="relative">
            <input
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="PDF password"
              className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-foreground/15 dark:border-white/12 bg-background text-sm text-foreground/90 focus:outline-none focus:border-quantum/50"
            />
            <button
              type="button"
              onClick={() => setShowPw(!showPw)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/45 hover:text-foreground cursor-pointer"
            >
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          {inlineErr && (
            <p className="text-xs font-medium text-crimson">{inlineErr}</p>
          )}

          {note && (
            <div className="p-2.5 rounded-xl bg-quantum/10 border border-quantum/25 text-xs text-foreground/75 flex items-start gap-2">
              <Info size={14} className="text-quantum shrink-0 mt-0.5" />
              <span>{note}</span>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <ToolbarBtn
              type="submit"
              variant="primary"
              disabled={phase === "processing"}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Unlocking…
                </>
              ) : (
                <>
                  <Unlock size={14} /> Unlock PDF
                </>
              )}
            </ToolbarBtn>
          </div>
        </SectionCard>
      </form>

      {outputFile && (
        <ResultBanner
          title="PDF unlocked successfully"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="unlock-pdf"
        />
      )}
    </div>
  );
}
