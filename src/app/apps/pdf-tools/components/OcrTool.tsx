"use client";

import { useState, useCallback } from "react";
import { Loader2, ScanText, Copy, Download, Check, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  InputField,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { OCR_LANGUAGES, runPdfOcr, type OcrRunResult } from "../lib/ocrEngine";
import {
  parsePageRanges,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import { getPdfPageCount } from "../lib/pdfRenderer";

type Phase = "upload" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function OcrTool({ onBack, initialFile, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [lang, setLang] = useState("eng");
  const [rangeInput, setRangeInput] = useState("");
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<OcrRunResult | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setResult(null);
    setOutputFile(null);
    try {
      setPageCount(await getPdfPageCount(f));
      setPhase("ready");
    } catch {
      setError("Could not read PDF pages.");
      setPhase("error");
    }
  }, []);

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleRunOcr = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    setStatusText("Initializing OCR worker…");
    try {
      const indices = rangeInput.trim()
        ? parsePageRanges(rangeInput, pageCount)
        : undefined;
      const res = await runPdfOcr(
        file,
        { lang, pageIndices: indices },
        (info) => {
          setProgress(info.pct);
          setStatusText(
            info.page > 0
              ? `Page ${info.page}/${info.total}: ${info.status}`
              : info.status
          );
        }
      );
      const outName = `${file.name.replace(/\.pdf$/i, "")}_ocr.pdf`;
      downloadBlob(res.pdfBlob, outName);
      setResult(res);
      setOutputFile(blobToFile(res.pdfBlob, outName));
      setPhase("ready");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "OCR failed. Check your internet connection for loading Tesseract language packs."
      );
      setPhase("error");
    }
  };

  const copyText = async () => {
    if (!result?.fullText) return;
    await navigator.clipboard.writeText(result.fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="Scanned PDF files"
          hint="Powered by Tesseract.js WebAssembly — converts image PDFs into searchable text PDFs"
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
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground/90 truncate max-w-xs">
            {file?.name}
          </p>
          <p className="text-xs font-mono text-foreground/50">
            {pageCount} page{pageCount !== 1 ? "s" : ""} · Client-side Tesseract OCR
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

      <SectionCard title="OCR Settings">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SelectField
            label="Document Language"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {OCR_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </SelectField>
          <InputField
            label="Page Range (optional, blank = all)"
            value={rangeInput}
            onChange={(e) => setRangeInput(e.target.value)}
            placeholder={`e.g. 1-${Math.min(5, pageCount)}`}
          />
        </div>
        <div className="flex justify-end pt-1">
          <ToolbarBtn
            variant="primary"
            onClick={handleRunOcr}
            disabled={phase === "processing"}
          >
            {phase === "processing" ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Recognizing…
              </>
            ) : (
              <>
                <ScanText size={14} /> Run OCR &amp; Create Searchable PDF
              </>
            )}
          </ToolbarBtn>
        </div>
      </SectionCard>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label={statusText || "Running OCR"} />
        </div>
      )}

      {result && outputFile && (
        <div className="space-y-4">
          <ResultBanner
            title="Searchable PDF created"
            subtitle={`Avg confidence ${result.avgConfidence}% · ${result.pages.length} page(s)`}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="ocr-pdf"
            extraActions={
              <>
                <ToolbarBtn variant="secondary" onClick={copyText}>
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? "Copied" : "Copy Text"}
                </ToolbarBtn>
                <ToolbarBtn
                  variant="secondary"
                  onClick={() =>
                    downloadBlob(
                      new Blob([result.fullText], { type: "text/plain;charset=utf-8" }),
                      `${file!.name.replace(/\.pdf$/i, "")}_ocr.txt`
                    )
                  }
                >
                  <Download size={12} /> .TXT
                </ToolbarBtn>
              </>
            }
          />

          <SectionCard title="Extracted Text Preview">
            <textarea
              readOnly
              value={result.fullText}
              rows={12}
              className="w-full rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/30 p-3 text-xs font-mono text-foreground/85 focus:outline-none"
            />
          </SectionCard>
        </div>
      )}
    </div>
  );
}
