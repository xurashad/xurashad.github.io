"use client";

import { useState, useCallback, useRef } from "react";
import {
  Loader2,
  Sparkles,
  FormInput,
  CheckSquare,
  ListFilter,
  CircleDot,
  Trash2,
  Check,
  Plus,
} from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  ProgressBar,
  SectionCard,
  InputField,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import { getPdfPageCount, renderPdfPageToDataUrl } from "../lib/pdfRenderer";
import {
  inspectPdfForm,
  fillPdfForm,
  autoDetectFormFields,
  createFillablePdf,
  type ExistingFormFieldInfo,
} from "../lib/pdfForms";
import { downloadBlob, blobToFile } from "../lib/pdfOperations";
import type { FormFieldDraft, FormFieldType } from "../lib/types";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function PdfFormsTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");

  const [mode, setMode] = useState<"fill" | "build">("build");
  const [existingFields, setExistingFields] = useState<ExistingFormFieldInfo[]>([]);
  const [fillValues, setFillValues] = useState<Record<string, string | boolean>>({});

  const [drafts, setDrafts] = useState<FormFieldDraft[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placingType, setPlacingType] = useState<FormFieldType | null>(null);
  const [flatten, setFlatten] = useState(false);

  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragMove = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const loadPage = useCallback(async (f: File, idx: number) => {
    const res = await renderPdfPageToDataUrl(f, idx, 1.35);
    setPreviewUrl(res.dataUrl);
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f || !isPdf(f)) {
        setError("Please upload a valid PDF file.");
        setPhase("error");
        return;
      }
      setFile(f);
      setOutputFile(null);
      setDrafts([]);
      setPhase("loading");
      try {
        const count = await getPdfPageCount(f);
        setPageCount(count);
        setActivePage(0);
        await loadPage(f, 0);

        const existing = await inspectPdfForm(f);
        setExistingFields(existing);
        const initVals: Record<string, string | boolean> = {};
        existing.forEach((field) => {
          initVals[field.name] =
            field.type === "checkbox" ? Boolean(field.checked) : field.value;
        });
        setFillValues(initVals);
        setMode(existing.length > 0 ? "fill" : "build");
        setPhase("ready");
      } catch {
        setError("Failed to load PDF form.");
        setPhase("error");
      }
    },
    [loadPage]
  );

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const handleAutoDetect = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(0);
    try {
      const detected = await autoDetectFormFields(file, setProgress);
      setDrafts((prev) => [...prev, ...detected]);
      setMode("build");
      setPhase("ready");
    } catch {
      setError("Failed to auto-detect form fields.");
      setPhase("error");
    }
  };

  const getNorm = (cx: number, cy: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (cx - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (cy - r.top) / r.height)),
    };
  };

  const handleStageDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== "build" || !placingType) {
      setSelectedId(null);
      return;
    }
    const { x, y } = getNorm(e.clientX, e.clientY);
    const id = crypto.randomUUID();
    const isCheck = placingType === "checkbox";
    const field: FormFieldDraft = {
      id,
      pageIndex: activePage,
      type: placingType,
      name: `${placingType}_${drafts.length + 1}`,
      x: Math.min(0.85, x),
      y: Math.min(0.92, y),
      width: isCheck ? 0.03 : 0.24,
      height: isCheck ? 0.028 : 0.034,
      options:
        placingType === "dropdown"
          ? ["Option 1", "Option 2", "Option 3"]
          : placingType === "radio"
            ? ["Yes", "No"]
            : undefined,
      fontSize: 11,
    };
    setDrafts((prev) => [...prev, field]);
    setSelectedId(id);
    setPlacingType(null);
  };

  const handleStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const dm = dragMove.current;
    if (!dm) return;
    const { x, y } = getNorm(e.clientX, e.clientY);
    const dx = x - dm.startX;
    const dy = y - dm.startY;
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === dm.id
          ? {
              ...d,
              x: Math.max(0, Math.min(0.95, dm.origX + dx)),
              y: Math.max(0, Math.min(0.95, dm.origY + dy)),
            }
          : d
      )
    );
  };

  const handleSave = async () => {
    if (!file) return;
    setPhase("processing");
    setProgress(60);
    try {
      const blob =
        mode === "fill"
          ? await fillPdfForm(file, fillValues, flatten)
          : await createFillablePdf(file, drafts, flatten);
      const suffix = mode === "fill" ? "_filled.pdf" : "_fillable.pdf";
      const outName = `${file.name.replace(/\.pdf$/i, "")}${suffix}`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to generate form PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Fill existing PDF forms, auto-detect blank fields, or build fillable AcroForm fields"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Inspecting PDF form fields…</p>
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

  const pageDrafts = drafts.filter((d) => d.pageIndex === activePage);
  const selected = drafts.find((d) => d.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode("build")}
              className={`text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer ${
                mode === "build"
                  ? "bg-quantum/15 border-quantum text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65"
              }`}
            >
              Build / Detect Fields ({drafts.length})
            </button>
            <button
              type="button"
              onClick={() => setMode("fill")}
              className={`text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer ${
                mode === "fill"
                  ? "bg-quantum/15 border-quantum text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65"
              }`}
            >
              Fill Existing ({existingFields.length})
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mode === "build" && (
              <ToolbarBtn variant="secondary" onClick={handleAutoDetect}>
                <Sparkles size={13} /> Auto-Detect Fields
              </ToolbarBtn>
            )}
            <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
              <Plus size={13} /> New
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleSave}
              disabled={
                phase === "processing" ||
                (mode === "build" && drafts.length === 0) ||
                (mode === "fill" && existingFields.length === 0)
              }
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Check size={13} /> {mode === "fill" ? "Save Filled PDF" : "Export Fillable PDF"}
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Processing PDF form" />
        </div>
      )}

      {outputFile && (
        <div className="max-w-7xl mx-auto px-4">
          <ResultBanner
            title="PDF form saved"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="pdf-forms"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 px-2">
        {/* Left Controls */}
        <div className="lg:col-span-4 space-y-4">
          {mode === "build" ? (
            <>
              <SectionCard title="Place Form Field (click field then click page)">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["text", "Text Input", FormInput],
                      ["checkbox", "Checkbox", CheckSquare],
                      ["dropdown", "Dropdown", ListFilter],
                      ["radio", "Radio Group", CircleDot],
                    ] as const
                  ).map(([t, label, Icon]) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setPlacingType(placingType === t ? null : t)}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border cursor-pointer ${
                        placingType === t
                          ? "bg-quantum/18 border-quantum text-quantum"
                          : "border-foreground/12 dark:border-white/10 text-foreground/75"
                      }`}
                    >
                      <Icon size={13} /> {label}
                    </button>
                  ))}
                </div>
                {placingType && (
                  <p className="text-[11px] font-mono text-quantum">
                    Click anywhere on the PDF page preview to place a {placingType} field.
                  </p>
                )}
              </SectionCard>

              {selected && (
                <SectionCard title="Selected Field Properties">
                  <InputField
                    label="Field Name"
                    value={selected.name}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((d) =>
                          d.id === selected.id ? { ...d, name: e.target.value } : d
                        )
                      )
                    }
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <InputField
                      label="Width (%)"
                      type="number"
                      min={2}
                      max={90}
                      value={Math.round(selected.width * 100)}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.id === selected.id
                              ? { ...d, width: Math.max(0.02, Number(e.target.value) / 100) }
                              : d
                          )
                        )
                      }
                    />
                    <InputField
                      label="Height (%)"
                      type="number"
                      min={2}
                      max={40}
                      value={Math.round(selected.height * 100)}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.id === selected.id
                              ? { ...d, height: Math.max(0.02, Number(e.target.value) / 100) }
                              : d
                          )
                        )
                      }
                    />
                  </div>
                  {(selected.type === "dropdown" || selected.type === "radio") && (
                    <InputField
                      label="Options (comma-separated)"
                      value={(selected.options ?? []).join(", ")}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.id === selected.id
                              ? {
                                  ...d,
                                  options: e.target.value
                                    .split(",")
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }
                              : d
                          )
                        )
                      }
                    />
                  )}
                  <ToolbarBtn
                    variant="danger"
                    onClick={() => {
                      setDrafts((prev) => prev.filter((d) => d.id !== selected.id));
                      setSelectedId(null);
                    }}
                  >
                    <Trash2 size={12} /> Delete Field
                  </ToolbarBtn>
                </SectionCard>
              )}

              <SectionCard title="Output Options">
                <ToggleSwitch
                  label="Flatten fields (bake values as static text)"
                  checked={flatten}
                  onChange={setFlatten}
                  hint="Leave unchecked so recipients can fill the PDF in any viewer."
                />
              </SectionCard>
            </>
          ) : (
            <SectionCard title={`Fill Existing Fields (${existingFields.length})`}>
              {existingFields.length === 0 ? (
                <p className="text-xs text-foreground/55">
                  No AcroForm fields were found in this PDF. Switch to{" "}
                  <strong>Build / Detect Fields</strong> to create or auto-detect fillable fields!
                </p>
              ) : (
                <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                  {existingFields.map((f) => (
                    <div key={f.name} className="space-y-1">
                      {f.type === "checkbox" ? (
                        <ToggleSwitch
                          label={f.name}
                          checked={Boolean(fillValues[f.name])}
                          onChange={(v) =>
                            setFillValues((prev) => ({ ...prev, [f.name]: v }))
                          }
                        />
                      ) : f.options && f.options.length > 0 ? (
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] font-mono text-foreground/50 uppercase">
                            {f.name}
                          </span>
                          <select
                            value={String(fillValues[f.name] ?? "")}
                            onChange={(e) =>
                              setFillValues((prev) => ({
                                ...prev,
                                [f.name]: e.target.value,
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-background text-xs"
                          >
                            <option value="">-- Select --</option>
                            {f.options.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <InputField
                          label={f.name}
                          value={String(fillValues[f.name] ?? "")}
                          onChange={(e) =>
                            setFillValues((prev) => ({
                              ...prev,
                              [f.name]: e.target.value,
                            }))
                          }
                        />
                      )}
                    </div>
                  ))}
                  <div className="pt-2">
                    <ToggleSwitch
                      label="Flatten form after filling"
                      checked={flatten}
                      onChange={setFlatten}
                    />
                  </div>
                </div>
              )}
            </SectionCard>
          )}
        </div>

        {/* Right Page Preview */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between text-xs px-2">
            <ToolbarBtn
              variant="secondary"
              disabled={activePage === 0}
              onClick={() =>
                void loadPage(file!, activePage - 1).then(() =>
                  setActivePage(activePage - 1)
                )
              }
            >
              ← Prev Page
            </ToolbarBtn>
            <span className="font-mono text-foreground/65">
              Page {activePage + 1} / {pageCount}
            </span>
            <ToolbarBtn
              variant="secondary"
              disabled={activePage >= pageCount - 1}
              onClick={() =>
                void loadPage(file!, activePage + 1).then(() =>
                  setActivePage(activePage + 1)
                )
              }
            >
              Next Page →
            </ToolbarBtn>
          </div>

          <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-4 rounded-2xl">
            <div
              ref={stageRef}
              onPointerDown={handleStageDown}
              onPointerMove={handleStageMove}
              onPointerUp={() => {
                dragMove.current = null;
              }}
              className="relative inline-block shadow-xl bg-white select-none touch-none"
              style={{ cursor: placingType ? "crosshair" : "default" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Form preview"
                draggable={false}
                className="max-h-[600px] w-auto block pointer-events-none"
              />

              {mode === "build" &&
                pageDrafts.map((d) => (
                  <div
                    key={d.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(d.id);
                      const pt = getNorm(e.clientX, e.clientY);
                      dragMove.current = {
                        id: d.id,
                        startX: pt.x,
                        startY: pt.y,
                        origX: d.x,
                        origY: d.y,
                      };
                    }}
                    style={{
                      left: `${d.x * 100}%`,
                      top: `${d.y * 100}%`,
                      width: `${d.width * 100}%`,
                      height: `${d.height * 100}%`,
                    }}
                    className={`absolute flex items-center px-1.5 text-[10px] font-mono truncate rounded cursor-move border ${
                      selectedId === d.id
                        ? "border-quantum bg-quantum/25 text-quantum ring-2 ring-quantum/40"
                        : "border-aurora bg-aurora/20 text-aurora-700 dark:text-aurora-200"
                    }`}
                  >
                    {d.type === "checkbox" ? "☑" : d.name}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
