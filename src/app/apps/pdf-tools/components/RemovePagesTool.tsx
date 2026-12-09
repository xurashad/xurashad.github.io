"use client";

import { useState, useCallback } from "react";
import { Loader2, Trash2, Plus } from "lucide-react";
import {
  DropZone,
  PageThumbnail,
  ToolbarBtn,
  ErrorBox,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { renderPdfThumbnails } from "../lib/pdfRenderer";
import {
  removePages,
  parsePageRanges,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { PdfPage } from "../lib/types";

type Phase = "upload" | "loading" | "loaded" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function RemovePagesTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [toRemove, setToRemove] = useState<Set<number>>(new Set());
  const [rangeInput, setRangeInput] = useState("");
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setOutputFile(null);
    setPhase("loading");
    try {
      const rendered = await renderPdfThumbnails(f);
      setPages(rendered);
      setToRemove(new Set());
      setPhase("loaded");
    } catch {
      setError("Failed to render the PDF. It may be corrupted or password-protected.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const toggle = (id: number) =>
    setToRemove((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const applyRange = () => {
    setToRemove(new Set(parsePageRanges(rangeInput, pages.length)));
  };

  const handleRemove = async () => {
    if (!file || toRemove.size === 0 || toRemove.size >= pages.length) return;
    setPhase("processing");
    try {
      const blob = await removePages(file, Array.from(toRemove));
      const outName = `${file.name.replace(/\.pdf$/i, "")}_cleaned.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("loaded");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove pages.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Click pages you want to delete from the document"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Rendering PDF pages…</p>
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

  const remaining = pages.length - toRemove.size;

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs font-mono text-foreground/45 truncate max-w-xs">
              {file?.name}
            </p>
            <p className="text-sm font-bold text-crimson">
              {toRemove.size} marked for deletion ·{" "}
              <span className="text-quantum">{remaining} kept</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            <ToolbarBtn
              variant="secondary"
              onClick={() =>
                setToRemove(
                  new Set(pages.filter((_, i) => i % 2 === 0).map((p) => p.id))
                )
              }
            >
              Odd
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() =>
                setToRemove(
                  new Set(pages.filter((_, i) => i % 2 === 1).map((p) => p.id))
                )
              }
            >
              Even
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" onClick={() => setToRemove(new Set())}>
              Clear
            </ToolbarBtn>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyRange();
              }}
              className="flex gap-1"
            >
              <input
                type="text"
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                placeholder="e.g. 2-4, 9"
                className="text-xs px-2.5 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-background text-foreground/85 focus:outline-none focus:border-quantum/45 w-32"
              />
              <ToolbarBtn variant="secondary" type="submit">
                Apply
              </ToolbarBtn>
            </form>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
              <Plus size={13} /> New PDF
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleRemove}
              disabled={
                toRemove.size === 0 ||
                remaining <= 0 ||
                phase === "processing"
              }
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Removing…
                </>
              ) : (
                <>
                  <Trash2 size={13} /> Remove {toRemove.size} Page
                  {toRemove.size !== 1 ? "s" : ""}
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {outputFile && (
        <div className="max-w-7xl mx-auto px-4">
          <ResultBanner
            title="Pages removed successfully"
            subtitle={`${remaining} pages kept`}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="remove-pages"
          />
        </div>
      )}

      <div className="p-4 sm:p-6">
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2.5">
          {pages.map((p) => (
            <PageThumbnail
              key={p.id}
              page={p}
              variant="remove"
              isSelected={toRemove.has(p.id)}
              onSelect={toggle}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
