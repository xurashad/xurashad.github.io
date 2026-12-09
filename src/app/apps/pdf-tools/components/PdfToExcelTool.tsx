"use client";

import { useState, useCallback } from "react";
import { Loader2, Table2, RefreshCw, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  RangeSlider,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  extractPdfTables,
  exportTablesToExcel,
  type ExtractedPageTable,
} from "../lib/officeConverters";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";

type Phase = "upload" | "loading" | "ready" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function PdfToExcelTool({ onBack, initialFile }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [tables, setTables] = useState<ExtractedPageTable[]>([]);
  const [activePage, setActivePage] = useState(0);
  const [rowTol, setRowTol] = useState(4.5);
  const [colGap, setColGap] = useState(14);
  const [mergeSheets, setMergeSheets] = useState(false);
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const runExtraction = useCallback(
    async (f: File, rTol: number, cGap: number) => {
      setPhase("loading");
      setProgress(0);
      try {
        const res = await extractPdfTables(
          f,
          { rowTolerancePt: rTol, colGapThresholdPt: cGap },
          setProgress
        );
        setTables(res);
        setActivePage(0);
        setPhase("ready");
      } catch {
        setError("Failed to extract table rows from PDF.");
        setPhase("error");
      }
    },
    []
  );

  const handleFiles = useCallback(
    (files: File[]) => {
      const f = files[0];
      if (!f || !isPdf(f)) {
        setError("Please upload a valid PDF file.");
        setPhase("error");
        return;
      }
      setFile(f);
      setOutputFile(null);
      void runExtraction(f, rowTol, colGap);
    },
    [runExtraction, rowTol, colGap]
  );

  const onInitialFile = useCallback((f: File) => handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const updateCell = (rIdx: number, cIdx: number, value: string) => {
    setTables((prev) =>
      prev.map((t, idx) => {
        if (idx !== activePage) return t;
        const nextRows = t.rows.map((r, ri) =>
          ri === rIdx ? r.map((c, ci) => (ci === cIdx ? value : c)) : r
        );
        return { ...t, rows: nextRows };
      })
    );
  };

  const handleExport = async () => {
    if (!file || !tables.length) return;
    const blob = await exportTablesToExcel(tables, { mergeSheets, format });
    const outName = `${file.name.replace(/\.pdf$/i, "")}.${format}`;
    downloadBlob(blob, outName);
    setOutputFile(blobToFile(blob, outName));
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Detects tabular rows and columns and exports editable .XLSX or .CSV"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <ProgressBar pct={progress} label="Detecting rows & columns" />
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

  const current = tables[activePage];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Table2 size={20} className="text-olive-500" />
          <div>
            <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
            <p className="text-xs font-mono text-foreground/50">
              {tables.length} page(s) parsed · Editable grid before export
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SelectField
            label="Format"
            value={format}
            onChange={(e) => setFormat(e.target.value as "xlsx" | "csv")}
          >
            <option value="xlsx">Excel (.xlsx)</option>
            <option value="csv">CSV (.csv)</option>
          </SelectField>
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change PDF
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
          <ToolbarBtn variant="primary" onClick={handleExport}>
            Export .{format.toUpperCase()}
          </ToolbarBtn>
        </div>
      </div>

      {outputFile && (
        <ResultBanner
          title="Spreadsheet exported"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 space-y-4">
          <SectionCard title="Detection Tuning">
            <RangeSlider
              label="Row tolerance"
              min={2}
              max={12}
              step={0.5}
              unit="pt"
              value={rowTol}
              onChange={setRowTol}
            />
            <RangeSlider
              label="Column gap"
              min={6}
              max={36}
              step={1}
              unit="pt"
              value={colGap}
              onChange={setColGap}
            />
            <ToolbarBtn
              variant="secondary"
              onClick={() => file && void runExtraction(file, rowTol, colGap)}
              className="w-full"
            >
              <RefreshCw size={12} /> Re-detect Tables
            </ToolbarBtn>
          </SectionCard>

          <SectionCard title="Workbook Options">
            <ToggleSwitch
              label="Merge all pages into 1 sheet"
              checked={mergeSheets}
              onChange={setMergeSheets}
              hint="Otherwise each PDF page becomes its own Excel tab."
            />
          </SectionCard>

          <SectionCard title="Pages">
            <div className="flex flex-wrap gap-1.5">
              {tables.map((t, idx) => (
                <button
                  key={t.pageIndex}
                  type="button"
                  onClick={() => setActivePage(idx)}
                  className={`text-xs font-mono px-2.5 py-1 rounded-lg border cursor-pointer ${
                    activePage === idx
                      ? "bg-quantum/15 border-quantum/45 text-quantum font-bold"
                      : "border-foreground/12 dark:border-white/10 text-foreground/65"
                  }`}
                >
                  P{t.pageIndex + 1} ({t.rows.length})
                </button>
              ))}
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-9">
          <SectionCard
            title={`Page ${activePage + 1} Detected Grid (${current?.rows.length ?? 0} rows — click cells to edit)`}
          >
            {current && current.rows.length > 0 ? (
              <div className="overflow-auto max-h-[480px] rounded-xl border border-foreground/12 dark:border-white/10 bg-white text-slate-900">
                <table className="w-full text-xs border-collapse">
                  <tbody>
                    {current.rows.slice(0, 200).map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? "bg-slate-100 font-semibold" : ""}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="border border-slate-200 p-0 min-w-[90px]">
                            <input
                              type="text"
                              value={cell}
                              onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                              className="w-full px-2 py-1.5 bg-transparent text-xs text-slate-900 focus:outline-none focus:bg-sky-50"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-foreground/55 py-6 text-center">
                No selectable text rows found on this page. If it is a scanned table, run <strong>OCR PDF</strong> first.
              </p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
