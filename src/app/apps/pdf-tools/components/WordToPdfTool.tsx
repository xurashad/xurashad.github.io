"use client";

import { useState, useCallback } from "react";
import { Loader2, FileText, Plus, AlertTriangle } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import { wordToHtmlPreview, wordToPdf } from "../lib/officeConverters";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { MarginSize, Orientation, PageSize } from "../lib/types";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

export function WordToPdfTool({ onBack, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [html, setHtml] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState<Exclude<PageSize, "fit">>("a4");
  const [orientation, setOrientation] = useState<Exclude<Orientation, "auto">>("portrait");
  const [margin, setMargin] = useState<MarginSize>("small");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !/\.(docx|doc)$/i.test(f.name)) {
      setError("Please upload a .docx or .doc Word document.");
      setPhase("error");
      return;
    }
    setFile(f);
    setOutputFile(null);
    setPhase("loading");
    try {
      const res = await wordToHtmlPreview(f);
      setHtml(res.html);
      setWarnings(res.warnings);
      setPhase("ready");
    } catch {
      setError("Could not parse this Word document. Ensure it is a valid DOCX/DOC file.");
      setPhase("error");
    }
  }, []);

  const handleConvert = async () => {
    if (!file || !html) return;
    setPhase("processing");
    setProgress(0);
    try {
      const blob = await wordToPdf(
        html,
        { pageSize, orientation, margin },
        setProgress
      );
      const outName = file.name.replace(/\.(docx|doc)$/i, "") + ".pdf";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to render Word document to PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          label="Microsoft Word files (.docx, .doc)"
          hint="Converts headings, paragraphs, lists, tables, and embedded images into PDF"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Parsing Word document…</p>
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
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FileText size={20} className="text-quantum" />
          <div>
            <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
            <p className="text-xs font-mono text-foreground/50">Word → PDF Preview</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SelectField
            label="Paper"
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as Exclude<PageSize, "fit">)}
          >
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
            <option value="legal">US Legal</option>
          </SelectField>
          <SelectField
            label="Orientation"
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as Exclude<Orientation, "auto">)}
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </SelectField>
          <SelectField
            label="Margin"
            value={margin}
            onChange={(e) => setMargin(e.target.value as MarginSize)}
          >
            <option value="none">None</option>
            <option value="small">Small</option>
            <option value="big">Large</option>
          </SelectField>
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change File
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
          <ToolbarBtn
            variant="primary"
            onClick={handleConvert}
            disabled={phase === "processing"}
          >
            {phase === "processing" ? (
              <>
                <Loader2 size={13} className="animate-spin" /> Converting…
              </>
            ) : (
              "Convert to PDF"
            )}
          </ToolbarBtn>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Rendering paginated PDF" />
        </div>
      )}

      {warnings.length > 0 && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-foreground/80 flex items-start gap-2">
          <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
          <div>{warnings[0]}</div>
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="Word document converted to PDF"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="word-to-pdf"
        />
      )}

      <SectionCard title="Document Preview">
        <div className="rounded-xl bg-white text-slate-900 p-6 sm:p-8 max-h-[540px] overflow-y-auto border border-foreground/10 shadow-inner prose prose-sm max-w-none">
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </SectionCard>
    </div>
  );
}
