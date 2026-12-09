"use client";

import { useState, useCallback } from "react";
import { Loader2, Table2, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  SelectField,
  ToggleSwitch,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import {
  parseExcelWorkbook,
  excelToPdf,
  type ParsedWorkbook,
} from "../lib/officeConverters";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { MarginSize, Orientation, PageSize } from "../lib/types";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

export function ExcelToPdfTool({ onBack, onHandoff }: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [selectedSheets, setSelectedSheets] = useState<Set<string>>(new Set());
  const [activeSheet, setActiveSheet] = useState<string>("");
  const [pageSize, setPageSize] = useState<Exclude<PageSize, "fit">>("a4");
  const [orientation, setOrientation] = useState<Exclude<Orientation, "auto">>("landscape");
  const [margin, setMargin] = useState<MarginSize>("small");
  const [showGridlines, setShowGridlines] = useState(true);
  const [accentHeader, setAccentHeader] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f || !/\.(xlsx|xls|csv|ods)$/i.test(f.name)) {
      setError("Please upload an Excel (.xlsx, .xls, .ods) or CSV file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setOutputFile(null);
    setPhase("loading");
    try {
      const wb = await parseExcelWorkbook(f);
      setWorkbook(wb);
      setSelectedSheets(new Set(wb.sheetNames));
      setActiveSheet(wb.sheetNames[0] ?? "");
      setPhase("ready");
    } catch {
      setError("Failed to read spreadsheet workbook.");
      setPhase("error");
    }
  }, []);

  const toggleSheet = (name: string) =>
    setSelectedSheets((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const handleConvert = async () => {
    if (!file || !workbook || selectedSheets.size === 0) return;
    setPhase("processing");
    setProgress(0);
    try {
      const ordered = workbook.sheetNames.filter((s) => selectedSheets.has(s));
      const blob = await excelToPdf(
        workbook,
        ordered,
        { pageSize, orientation, margin, showGridlines, accentHeader },
        setProgress
      );
      const outName = file.name.replace(/\.(xlsx|xls|csv|ods)$/i, "") + ".pdf";
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to convert spreadsheet to PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept=".xlsx,.xls,.csv,.ods"
          label="Excel & CSV files (.xlsx, .xls, .csv, .ods)"
          hint="Select worksheets, customize orientation & gridlines, and export clean PDF tables"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Parsing workbook sheets…</p>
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

  const previewRows = (workbook?.sheets[activeSheet] ?? []).slice(0, 60);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Table2 size={20} className="text-olive-500" />
          <div>
            <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
            <p className="text-xs font-mono text-foreground/50">
              {workbook?.sheetNames.length} sheet(s) · {selectedSheets.size} selected
            </p>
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
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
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
            disabled={selectedSheets.size === 0 || phase === "processing"}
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
          <ProgressBar pct={progress} label="Rendering spreadsheet tables" />
        </div>
      )}

      {outputFile && (
        <ResultBanner
          title="Spreadsheet converted to PDF"
          subtitle={`${selectedSheets.size} sheet(s) exported`}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId="excel-to-pdf"
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 space-y-4">
          <SectionCard title="Worksheets">
            <div className="space-y-2">
              {workbook?.sheetNames.map((name) => (
                <div key={name} className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs cursor-pointer truncate">
                    <input
                      type="checkbox"
                      checked={selectedSheets.has(name)}
                      onChange={() => toggleSheet(name)}
                      className="accent-quantum"
                    />
                    <span className="truncate">{name}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveSheet(name)}
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border cursor-pointer ${
                      activeSheet === name
                        ? "border-quantum text-quantum bg-quantum/10"
                        : "border-foreground/12 dark:border-white/10 text-foreground/55"
                    }`}
                  >
                    View
                  </button>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Table Styling">
            <ToggleSwitch
              label="Show cell gridlines"
              checked={showGridlines}
              onChange={setShowGridlines}
            />
            <ToggleSwitch
              label="Accent first row header"
              checked={accentHeader}
              onChange={setAccentHeader}
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-9">
          <SectionCard title={`Preview: ${activeSheet} (first 60 rows)`}>
            <div className="overflow-auto max-h-[480px] rounded-xl border border-foreground/12 dark:border-white/10 bg-white text-slate-900">
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {previewRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        accentHeader && rIdx === 0
                          ? "bg-slate-900 text-white font-semibold"
                          : rIdx % 2 === 1
                            ? "bg-slate-50"
                            : "bg-white"
                      }
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-2.5 py-1.5 whitespace-nowrap ${
                            showGridlines
                              ? "border border-slate-200"
                              : "border-b border-slate-100"
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
