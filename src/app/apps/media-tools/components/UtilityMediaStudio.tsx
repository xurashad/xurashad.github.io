"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download, Sparkles } from "lucide-react";
import { exportCanvasAsFormat, loadImageFromFile, type ImageExportFormat } from "../lib/imageEngine";
import {
  blobToFile,
  downloadBlob,
  formatFileSize,
  getExtension,
  stripExtension,
  zipFiles,
} from "../lib/mediaUtils";
import {
  inspectMediaFile,
  type MediaInspectionReport,
} from "../lib/metadataInspector";
import {
  ColorPickerField,
  CompareSlider,
  ErrorBox,
  InputField,
  MediaDropZone,
  MediaResultBanner,
  RangeSlider,
  SectionCard,
  SelectField,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

export function UtilityMediaStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  // Media Inspector
  const [report, setReport] = useState<MediaInspectionReport | null>(null);

  // QR & Gradient Studio
  const [studioTab, setStudioTab] = useState<"qr" | "gradient">("qr");
  const [qrText, setQrText] = useState("https://xurashad.github.io/apps/media-tools");
  const [qrFg, setQrFg] = useState("#00e5ff");
  const [qrBg, setQrBg] = useState("#080d22");
  const [qrSize, setQrSize] = useState(512);
  const [gradAngle, setGradAngle] = useState(135);
  const [gradColorA, setGradColorA] = useState("#090d22");
  const [gradColorB, setGradColorB] = useState("#6366f1");
  const [gradColorC, setGradColorC] = useState("#00c3f5");
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Batch Renamer & Converter
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState("media_");
  const [suffix, setSuffix] = useState("");
  const [caseMode, setCaseMode] = useState<"keep" | "lower" | "upper">("lower");
  const [convertImgFmt, setConvertImgFmt] = useState<"keep" | ImageExportFormat>("keep");

  // Compare & Base64
  const [compareBeforeUrl, setCompareBeforeUrl] = useState<string | null>(null);
  const [compareAfterUrl, setCompareAfterUrl] = useState<string | null>(null);
  const [base64Str, setBase64Str] = useState("");
  const compareBeforeRef = useRef<string | null>(null);
  const compareAfterRef = useRef<string | null>(null);

  const replaceCompareBeforeUrl = (next: string | null) => {
    if (compareBeforeRef.current) URL.revokeObjectURL(compareBeforeRef.current);
    compareBeforeRef.current = next;
    setCompareBeforeUrl(next);
  };

  const replaceCompareAfterUrl = (next: string | null) => {
    if (compareAfterRef.current) URL.revokeObjectURL(compareAfterRef.current);
    compareAfterRef.current = next;
    setCompareAfterUrl(next);
  };

  useEffect(() => {
    return () => {
      if (compareBeforeRef.current) URL.revokeObjectURL(compareBeforeRef.current);
      if (compareAfterRef.current) URL.revokeObjectURL(compareAfterRef.current);
    };
  }, []);

  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleInspectFile = async (f: File) => {
    setError(null);
    try {
      const rep = await inspectMediaFile(f);
      setReport(rep);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not inspect file.");
    }
  };

  const handleLoadCompareOrB64 = async (fs: File[]) => {
    const f = fs[0];
    if (!f) return;
    replaceCompareBeforeUrl(URL.createObjectURL(f));
    if (fs[1]) replaceCompareAfterUrl(URL.createObjectURL(fs[1]));
    else replaceCompareAfterUrl(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setBase64Str(reader.result);
    };
    reader.readAsDataURL(f);
  };

  useInitialFile(initialFile, (f) => {
    if (toolId === "media-inspector") void handleInspectFile(f);
    else if (toolId === "batch-renamer-converter") setBatchFiles([f]);
    else if (toolId === "media-compare-base64") void handleLoadCompareOrB64([f]);
  });

  // Render QR or Gradient preview
  useEffect(() => {
    if (toolId !== "qr-gradient-studio") return;
    const c = qrCanvasRef.current;
    if (!c) return;
    let cancelled = false;
    if (studioTab === "qr") {
      void import("qrcode")
        .then(({ default: QRCode }) => {
          if (cancelled) return;
          return QRCode.toCanvas(c, qrText || "MediaForge", {
            width: qrSize,
            margin: 2,
            color: { dark: qrFg, light: qrBg },
            errorCorrectionLevel: "H",
          });
        })
        .catch(() => {});
    } else {
      c.width = 1280;
      c.height = 720;
      const ctx = c.getContext("2d")!;
      const rad = (gradAngle * Math.PI) / 180;
      const x1 = 640 - Math.cos(rad) * 640;
      const y1 = 360 - Math.sin(rad) * 360;
      const x2 = 640 + Math.cos(rad) * 640;
      const y2 = 360 + Math.sin(rad) * 360;
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, gradColorA);
      g.addColorStop(0.5, gradColorB);
      g.addColorStop(1, gradColorC);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 720);
    }
    return () => {
      cancelled = true;
    };
  }, [toolId, studioTab, qrText, qrFg, qrBg, qrSize, gradAngle, gradColorA, gradColorB, gradColorC]);

  if (toolId === "media-inspector") {
    return (
      <div className="space-y-5">
        {!report ? (
          <MediaDropZone
            accept="*/*"
            demoKind="image"
            label="Drop any video, audio, image, or GIF file to inspect codecs, EXIF, GPS, ID3 & SHA-256"
            onFiles={(fs) => void handleInspectFile(fs[0])}
          />
        ) : (
          <SectionCard title={`Binary Inspection: ${report.container}`}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                <div className="text-[10px] font-mono text-foreground/50">SIZE</div>
                <div className="font-mono font-bold text-quantum">{formatFileSize(report.fileSize)}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                <div className="text-[10px] font-mono text-foreground/50">DIMENSIONS</div>
                <div className="font-mono font-bold">{report.dimensions || "—"}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                <div className="text-[10px] font-mono text-foreground/50">CODECS</div>
                <div className="font-mono font-bold truncate">{report.codecs.join(", ") || "Container"}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                <div className="text-[10px] font-mono text-foreground/50">PRIVACY</div>
                <div className={`font-mono font-bold ${report.hasGps ? "text-crimson" : "text-olive-500"}`}>
                  {report.hasGps ? "GPS Detected" : report.hasExif ? "EXIF Present" : "Clean"}
                </div>
              </div>
            </div>

            <div className="text-[11px] font-mono text-foreground/60 break-all bg-black/20 p-2.5 rounded-xl border border-foreground/10">
              SHA-256: {report.sha256}
            </div>

            <div className="max-h-72 overflow-y-auto space-y-1">
              {report.entries.map((e, i) => (
                <div key={i} className="flex justify-between gap-4 text-xs py-1 border-b border-foreground/8">
                  <span className="font-mono text-foreground/55">{e.section} · {e.key}</span>
                  <span className={`font-mono text-right truncate ${e.sensitive ? "text-amber-500" : "text-foreground/85"}`}>
                    {e.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <ToolbarBtn
                onClick={() =>
                  downloadBlob(
                    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
                    `${stripExtension(report.fileName)}-metadata.json`
                  )
                }
              >
                <Download size={13} /> Export JSON Report
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => setReport(null)}>
                Inspect Another File
              </ToolbarBtn>
            </div>
          </SectionCard>
        )}
        {error && <ErrorBox message={error} onRetry={() => setReport(null)} />}
      </div>
    );
  }

  if (toolId === "qr-gradient-studio") {
    const exportQrOrGrad = async (svg = false) => {
      if (studioTab === "qr" && svg) {
        const QRCode = (await import("qrcode")).default;
        const svgStr = await QRCode.toString(qrText || "MediaForge", {
          type: "svg",
          color: { dark: qrFg, light: qrBg },
        });
        const f = new File([svgStr], "qr-code.svg", { type: "image/svg+xml" });
        setOutputFile(f);
        return;
      }
      const c = qrCanvasRef.current;
      if (!c) return;
      const exp = await exportCanvasAsFormat(c, "png", 1);
      setOutputFile(blobToFile(exp.blob, `${studioTab}-asset.png`));
    };

    return (
      <div className="space-y-5">
        <div className="flex gap-2">
          <ToolbarBtn variant={studioTab === "qr" ? "primary" : "secondary"} onClick={() => setStudioTab("qr")}>
            QR Code Studio
          </ToolbarBtn>
          <ToolbarBtn variant={studioTab === "gradient" ? "primary" : "secondary"} onClick={() => setStudioTab("gradient")}>
            Gradient Wallpaper Generator
          </ToolbarBtn>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title="Live Preview" className="lg:col-span-2">
            <div className="flex justify-center rounded-xl border border-white/10 bg-black/30 p-3">
              <canvas ref={qrCanvasRef} className="max-h-72 w-auto rounded-lg" />
            </div>
          </SectionCard>
          <SectionCard title="Generator Settings">
            {studioTab === "qr" ? (
              <>
                <InputField label="URL / Text Payload" value={qrText} onChange={(e) => setQrText(e.target.value)} />
                <RangeSlider label="Resolution" value={qrSize} min={256} max={1024} step={64} unit="px" onChange={setQrSize} />
                <ColorPickerField label="QR Foreground" value={qrFg} onChange={setQrFg} />
                <ColorPickerField label="QR Background" value={qrBg} onChange={setQrBg} />
                <div className="flex gap-2 pt-2">
                  <ToolbarBtn onClick={() => void exportQrOrGrad(false)}>Export PNG</ToolbarBtn>
                  <ToolbarBtn variant="secondary" onClick={() => void exportQrOrGrad(true)}>Export SVG</ToolbarBtn>
                </div>
              </>
            ) : (
              <>
                <RangeSlider label="Gradient Angle" value={gradAngle} min={0} max={360} unit="°" onChange={setGradAngle} />
                <ColorPickerField label="Color Stop 1" value={gradColorA} onChange={setGradColorA} />
                <ColorPickerField label="Color Stop 2" value={gradColorB} onChange={setGradColorB} />
                <ColorPickerField label="Color Stop 3" value={gradColorC} onChange={setGradColorC} />
                <div className="pt-2">
                  <ToolbarBtn onClick={() => void exportQrOrGrad(false)}>
                    <Sparkles size={13} /> Export 1280×720 PNG
                  </ToolbarBtn>
                </div>
              </>
            )}
          </SectionCard>
        </div>

        {outputFile && (
          <MediaResultBanner
            title="Asset Exported"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId={toolId}
          />
        )}
      </div>
    );
  }

  if (toolId === "batch-renamer-converter") {
    const computeNewName = (f: File, idx: number) => {
      let stem = stripExtension(f.name);
      if (caseMode === "lower") stem = stem.toLowerCase();
      else if (caseMode === "upper") stem = stem.toUpperCase();
      const ext =
        convertImgFmt !== "keep" && f.type.startsWith("image/")
          ? convertImgFmt === "jpeg"
            ? "jpg"
            : convertImgFmt
          : getExtension(f.name) || "bin";
      return `${prefix}${stem}${suffix}_${String(idx + 1).padStart(3, "0")}.${ext}`;
    };

    const runBatch = async () => {
      if (batchFiles.length === 0) return;
      const entries: Array<{ name: string; data: Blob }> = [];
      for (let i = 0; i < batchFiles.length; i++) {
        const f = batchFiles[i];
        const outName = computeNewName(f, i);
        if (convertImgFmt !== "keep" && f.type.startsWith("image/")) {
          const loaded = await loadImageFromFile(f);
          const exp = await exportCanvasAsFormat(loaded.canvas, convertImgFmt, 0.92);
          entries.push({ name: outName, data: exp.blob });
        } else {
          entries.push({ name: outName, data: f });
        }
      }
      const zip = await zipFiles(entries);
      setOutputFile(blobToFile(zip, "batch-renamed-files.zip"));
    };

    return (
      <div className="space-y-5">
        {batchFiles.length === 0 ? (
          <MediaDropZone
            accept="*/*"
            multiple
            demoKind="image"
            label="Drop multiple files to batch rename & optionally convert image formats into a ZIP"
            onFiles={setBatchFiles}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard title={`Filename Preview (${batchFiles.length} files)`} className="lg:col-span-2">
              <div className="max-h-64 overflow-y-auto space-y-1.5 text-xs font-mono">
                {batchFiles.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="flex justify-between gap-2 border-b border-foreground/8 py-1">
                    <span className="text-foreground/50 truncate">{f.name}</span>
                    <span className="text-quantum truncate">→ {computeNewName(f, i)}</span>
                  </div>
                ))}
              </div>
            </SectionCard>
            <SectionCard title="Naming & Conversion">
              <InputField label="Prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} />
              <InputField label="Suffix" value={suffix} onChange={(e) => setSuffix(e.target.value)} />
              <SelectField label="Filename Case" value={caseMode} onChange={(e) => setCaseMode(e.target.value as typeof caseMode)}>
                <option value="keep">Keep Original Case</option>
                <option value="lower">lowercase</option>
                <option value="upper">UPPERCASE</option>
              </SelectField>
              <SelectField label="Convert Images To" value={convertImgFmt} onChange={(e) => setConvertImgFmt(e.target.value as typeof convertImgFmt)}>
                <option value="keep">Keep Original Formats</option>
                <option value="webp">Convert Images → WebP</option>
                <option value="png">Convert Images → PNG</option>
                <option value="jpeg">Convert Images → JPG</option>
              </SelectField>
              <div className="pt-2 flex gap-2">
                <ToolbarBtn onClick={() => void runBatch()}>
                  <Sparkles size={13} /> Package ZIP
                </ToolbarBtn>
                <ToolbarBtn variant="secondary" onClick={() => { setBatchFiles([]); setOutputFile(null); }}>
                  Reset
                </ToolbarBtn>
              </div>
            </SectionCard>
          </div>
        )}
        {outputFile && (
          <MediaResultBanner
            title="Batch Archive Ready"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId={toolId}
          />
        )}
      </div>
    );
  }

  // media-compare-base64
  return (
    <div className="space-y-5">
      {!compareBeforeUrl ? (
        <MediaDropZone
          accept="image/*"
          multiple
          demoKind="image"
          label="Drop 1 or 2 images to compare A/B or inspect Base64 Data URI"
          onFiles={(fs) => void handleLoadCompareOrB64(fs)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SectionCard title="A/B Visual Comparator">
            <CompareSlider
              beforeUrl={compareBeforeUrl}
              afterUrl={compareAfterUrl ?? compareBeforeUrl}
              beforeLabel="Image A"
              afterLabel={compareAfterUrl ? "Image B" : "Upload 2nd Image"}
            />
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-quantum/35 text-quantum cursor-pointer">
              Load Second Image (B)
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) replaceCompareAfterUrl(URL.createObjectURL(f));
                }}
              />
            </label>
          </SectionCard>
          <SectionCard title="Base64 Data URI">
            <textarea
              rows={7}
              value={base64Str}
              onChange={(e) => setBase64Str(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-foreground/15 bg-black/20 font-mono text-[11px]"
            />
            <div className="flex gap-2">
              <ToolbarBtn onClick={() => void navigator.clipboard?.writeText(base64Str)}>
                <Copy size={13} /> Copy Base64
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { replaceCompareBeforeUrl(null); replaceCompareAfterUrl(null); setBase64Str(""); }}>
                Reset
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
