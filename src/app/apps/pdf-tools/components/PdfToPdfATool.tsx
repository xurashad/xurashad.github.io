"use client";

import { useState, useCallback } from "react";
import { Loader2, Archive, CheckCircle2, Info, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  InputField,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  convertToPdfA,
  downloadBlob,
  blobToFile,
  formatFileSize,
} from "../lib/pdfOperations";
import type { PdfACheckItem } from "../lib/types";

type Phase = "upload" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function PdfToPdfATool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [conformance, setConformance] = useState<"1B" | "2B" | "3B">("2B");
  const [flattenForArchival, setFlattenForArchival] = useState(true);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [checks, setChecks] = useState<PdfACheckItem[]>([]);
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setTitle(f.name.replace(/\.pdf$/i, ""));
    setChecks([]);
    setOutputFile(null);
    setPhase("ready");
  }, []);

  const onInitialFile = useCallback((f: File) => handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleConvert = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const res = await convertToPdfA(
        file,
        { conformance, flattenForArchival, title, author },
        setProgress
      );
      const outName = `${file.name.replace(/\.pdf$/i, "")}_PDFA-${conformance}.pdf`;
      downloadBlob(res.blob, outName);
      setChecks(res.checks);
      setOutputFile(blobToFile(res.blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to convert PDF to archival PDF/A format.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Embeds sRGB ICC OutputIntent, ISO 19005 XMP metadata, and strips disallowed actions"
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
          <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
          <p className="text-xs font-mono text-foreground/50">
            {file ? formatFileSize(file.size) : ""} · ISO 19005 Archival Conversion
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

      <SectionCard title="PDF/A Archival Profile">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SelectField
            label="Conformance"
            value={conformance}
            onChange={(e) => setConformance(e.target.value as "1B" | "2B" | "3B")}
          >
            <option value="1B">PDF/A-1b (ISO 19005-1)</option>
            <option value="2B">PDF/A-2b (ISO 19005-2)</option>
            <option value="3B">PDF/A-3b (ISO 19005-3)</option>
          </SelectField>
          <InputField
            label="Document Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <InputField
            label="Author"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Optional"
          />
        </div>

        <ToggleSwitch
          label="Flatten pages onto opaque sRGB backing"
          checked={flattenForArchival}
          onChange={setFlattenForArchival}
          hint="Recommended: guarantees zero unembedded fonts or unsupported alpha transparency (strictly required by PDF/A-1b)."
        />
      </SectionCard>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label={`Converting to PDF/A-${conformance}`} />
        </div>
      )}

      {checks.length > 0 && (
        <SectionCard title="Archival Compliance Checklist">
          <div className="space-y-2">
            {checks.map((c, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.04] border border-foreground/10 dark:border-white/8 text-xs"
              >
                {c.status === "pass" ? (
                  <CheckCircle2 size={15} className="text-olive-500 shrink-0 mt-0.5" />
                ) : (
                  <Info size={15} className="text-quantum shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-semibold text-foreground/85">{c.label}: </span>
                  <span className="text-foreground/65">{c.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {outputFile && (
        <ResultBanner
          title={`Converted to PDF/A-${conformance}`}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="pdf-to-pdfa"
        />
      )}

      <div className="flex justify-end">
        <ToolbarBtn
          variant="primary"
          onClick={handleConvert}
          disabled={phase === "processing"}
          className="px-5 py-2.5 text-sm"
        >
          {phase === "processing" ? (
            <>
              <Loader2 size={15} className="animate-spin" /> Converting…
            </>
          ) : (
            <>
              <Archive size={15} /> Convert to PDF/A-{conformance}
            </>
          )}
        </ToolbarBtn>
      </div>
    </div>
  );
}
