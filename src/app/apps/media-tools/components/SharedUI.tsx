"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  ArrowRight,
  CheckCircle2,
  CloudUpload,
  Cpu,
  Download,
  RotateCw,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  formatFileSize,
  generateDemoAudio,
  generateDemoGif,
  generateDemoImage,
  generateDemoVideo,
} from "../lib/mediaUtils";
import {
  CATEGORY_META,
  detectMediaKind,
  getToolById,
  type ActiveToolId,
  type ToolId,
} from "../lib/types";
import type { StudioPreferences } from "../lib/studioPreferences";

export interface CommonMediaToolProps {
  toolId: ActiveToolId;
  onBack: () => void;
  initialFile?: File | null;
  initialFiles?: File[];
  onHandoff?: (tool: ToolId, file: File) => void;
  onHandoffFiles?: (tool: ToolId, files: File[]) => void;
  studioPrefs?: StudioPreferences;
  onUpdateStudioPrefs?: (patch: Partial<StudioPreferences>) => void;
  onNotify?: (msg: string) => void;
  initialAspect?: string;
  isActive?: boolean;
  onRegisterSessionFiles?: (files: File[]) => void;
  onOpenProjects?: () => void;
}

/**
 * Safely consumes an initialFile handoff asynchronously so React 19
 * set-state-in-effect checks remain clean and duplicate loads are avoided.
 */
export function useInitialFile(
  initialFile: File | null | undefined,
  onLoad: (file: File) => void | Promise<void>
) {
  const consumedRef = useRef<File | null>(null);
  useEffect(() => {
    if (!initialFile || consumedRef.current === initialFile) return;
    consumedRef.current = initialFile;
    const timer = window.setTimeout(() => {
      void onLoad(initialFile);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialFile, onLoad]);
}

/**
 * Safely consumes an array of initialFiles asynchronously for multi-file studios.
 */
export function useInitialFiles(
  initialFiles: File[] | undefined,
  onLoad: (files: File[]) => void | Promise<void>
) {
  const consumedRef = useRef<File[] | undefined>(undefined);
  useEffect(() => {
    if (!initialFiles || initialFiles.length === 0 || consumedRef.current === initialFiles) {
      return;
    }
    consumedRef.current = initialFiles;
    const timer = window.setTimeout(() => {
      void onLoad(initialFiles);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialFiles, onLoad]);
}

/* ─── DropZone with Optional Demo Media Loader ───────────────────────────── */

interface MediaDropZoneProps {
  accept: string;
  multiple?: boolean;
  label: string;
  hint?: string;
  compact?: boolean;
  demoKind?: "video" | "audio" | "image" | "gif";
  onFiles: (files: File[]) => void;
}

export function MediaDropZone({
  accept,
  multiple = false,
  label,
  hint,
  compact = false,
  demoKind,
  onFiles,
}: MediaDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length) onFiles(files);
    },
    [onFiles]
  );

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) onFiles(files);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleLoadDemo = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!demoKind || loadingDemo) return;
    setLoadingDemo(true);
    try {
      const file =
        demoKind === "video"
          ? await generateDemoVideo()
          : demoKind === "audio"
          ? await generateDemoAudio()
          : demoKind === "gif"
          ? await generateDemoGif()
          : await generateDemoImage();
      onFiles([file]);
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center w-full ${
        compact ? "min-h-32 p-4" : "min-h-52 p-7"
      } rounded-2xl border-2 border-dashed cursor-pointer transition-all duration-200 ${
        isDragging
          ? "border-quantum/70 bg-quantum/8 shadow-[0_0_30px_rgba(0,195,245,0.14)]"
          : "border-foreground/15 dark:border-white/12 bg-foreground/[0.03] dark:bg-black/20 hover:border-quantum/45 hover:bg-quantum/[0.04]"
      }`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={onChange}
      />
      <div className="flex flex-col items-center gap-2.5 text-center">
        {isDragging ? (
          <CloudUpload size={compact ? 28 : 36} className="text-quantum" />
        ) : (
          <Upload size={compact ? 24 : 32} className="text-foreground/40" />
        )}
        <div>
          <p className="text-sm font-medium text-foreground/80">
            <span className="text-quantum font-semibold">Click to upload</span> or drag &amp; drop
          </p>
          <p className="text-xs text-foreground/50 mt-0.5">{label}</p>
          {hint && <p className="text-[11px] text-foreground/40 mt-0.5">{hint}</p>}
        </div>

        {demoKind && (
          <button
            type="button"
            onClick={handleLoadDemo}
            disabled={loadingDemo}
            className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono px-3 py-1.5 rounded-xl border border-quantum/35 bg-quantum/10 text-quantum hover:bg-quantum/20 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles size={12} />
            {loadingDemo ? "Generating Demo Media…" : `Try Demo ${demoKind.toUpperCase()}`}
          </button>
        )}
      </div>
    </div>
  );
}

/* ─── Controls & Form Fields ─────────────────────────────────────────────── */

type BtnVariant = "primary" | "secondary" | "danger" | "success";

const BTN_CLS: Record<BtnVariant, string> = {
  primary:
    "border-quantum/35 bg-quantum/15 text-quantum hover:bg-quantum/25 hover:shadow-[0_0_16px_rgba(0,195,245,0.16)]",
  secondary:
    "border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/80 hover:bg-foreground/[0.08] dark:hover:bg-white/10 hover:text-foreground",
  danger:
    "border-crimson/35 bg-crimson/10 text-crimson hover:bg-crimson/20",
  success:
    "border-olive/40 bg-olive/15 text-olive-600 dark:text-olive-400 hover:bg-olive/25",
};

export function ToolbarBtn({
  variant = "primary",
  className = "",
  type = "button",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  children: React.ReactNode;
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${BTN_CLS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function SelectField({
  label,
  className = "",
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1 min-w-0 w-full ${className}`}>
      <span className="text-[10px] font-mono text-foreground/55 uppercase tracking-widest truncate">
        {label}
      </span>
      <select
        className="w-full min-w-0 px-3 py-1.5 rounded-lg border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs text-foreground/90 focus:outline-none focus:border-quantum/60 transition-colors cursor-pointer"
        {...rest}
      >
        {children}
      </select>
    </label>
  );
}

export function InputField({
  label,
  className = "",
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={`flex flex-col gap-1 min-w-0 w-full ${className}`}>
      <span className="text-[10px] font-mono text-foreground/55 uppercase tracking-widest truncate">
        {label}
      </span>
      <input
        className="w-full min-w-0 px-3 py-1.5 rounded-lg border border-foreground/15 dark:border-white/15 bg-foreground/[0.03] dark:bg-[#0b1024]/90 text-xs text-foreground/90 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/60 transition-colors"
        {...rest}
      />
    </label>
  );
}

export function ColorPickerField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 min-w-0 w-full text-xs">
      <span className="text-[10px] font-mono text-foreground/55 uppercase tracking-wider truncate">
        {label}
      </span>
      <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg border border-foreground/15 dark:border-white/15 bg-foreground/[0.03] dark:bg-[#0b1024]/90 min-w-0">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-6 h-6 shrink-0 rounded border border-foreground/15 cursor-pointer bg-transparent p-0"
        />
        <span className="font-mono text-[11px] text-foreground/75 truncate uppercase">
          {value}
        </span>
      </div>
    </label>
  );
}

export function RangeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  defaultValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  defaultValue?: number;
  onChange: (v: number) => void;
}) {
  const handleReset = () => {
    if (defaultValue !== undefined) onChange(defaultValue);
  };
  return (
    <label
      className="flex flex-col gap-1.5 min-w-0 w-full"
      title={defaultValue !== undefined ? "Double-click slider or readout to reset" : undefined}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] min-w-0">
        <span className="font-mono text-foreground/55 uppercase tracking-wider text-[10px] truncate">
          {label}
        </span>
        <span
          onDoubleClick={handleReset}
          className="font-mono font-semibold text-quantum cursor-pointer select-none shrink-0"
        >
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onDoubleClick={handleReset}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-quantum cursor-pointer touch-pan-y"
      />
    </label>
  );
}

export function ToggleSwitch({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex items-start gap-2.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 accent-quantum w-4 h-4 rounded cursor-pointer"
      />
      <div className="min-w-0">
        <div className="text-xs font-medium text-foreground/85">{label}</div>
        {hint && <div className="text-[11px] text-foreground/45">{hint}</div>}
      </div>
    </label>
  );
}

export function SectionCard({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl bg-background/85 dark:bg-[#0a0f22]/88 backdrop-blur-md p-4 sm:p-5 border border-foreground/12 dark:border-white/10 shadow-lg space-y-3 ${className}`}
    >
      {title && (
        <h3 className="text-[11px] font-mono uppercase tracking-widest text-foreground/55">
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="space-y-1.5 w-full max-w-md mx-auto">
      <div className="h-2 rounded-full bg-foreground/10 dark:bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-quantum via-aurora to-nebula transition-all duration-300"
          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
      </div>
      <p className="text-xs font-mono text-foreground/60 text-center">
        {label} ({pct}%)
      </p>
    </div>
  );
}

export function ErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="p-5 rounded-2xl border border-crimson/35 bg-crimson/8 space-y-3 max-w-lg mx-auto text-center">
      <p className="text-sm font-semibold text-crimson">Operation could not complete</p>
      <p className="text-xs text-foreground/70 leading-relaxed">{message}</p>
      <div className="pt-1 flex justify-center">
        <ToolbarBtn variant="primary" onClick={onRetry}>
          <RotateCw size={12} /> Try Again
        </ToolbarBtn>
      </div>
    </div>
  );
}

export function FfmpegBadge({ note }: { note?: string }) {
  return (
    <div className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-lg border border-quantum/25 bg-quantum/8 text-quantum">
      <Cpu size={12} />
      <span>{note ?? "Powered by single-threaded FFmpeg.wasm (lazy-loaded on demand)"}</span>
    </div>
  );
}

/* ─── Interactive Before / After Wipe Comparison Slider ──────────────────── */

export function CompareSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = "Before",
  afterLabel = "After",
}: {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}) {
  const [pos, setPos] = useState(50);

  return (
    <div className="space-y-2">
      <div className="relative w-full max-h-96 overflow-hidden rounded-xl border border-foreground/12 dark:border-white/12 bg-black/40 select-none flex items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={afterUrl}
          alt={afterLabel}
          className="max-h-96 w-auto object-contain block"
        />
        <div
          className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={beforeUrl}
            alt={beforeLabel}
            className="max-h-96 w-auto object-contain block"
          />
        </div>
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-quantum shadow-[0_0_8px_#00c3f5] pointer-events-none"
          style={{ left: `${pos}%` }}
        />
        <span className="absolute top-2 left-2 text-[10px] font-mono px-2 py-0.5 rounded bg-black/70 text-white">
          {beforeLabel}
        </span>
        <span className="absolute top-2 right-2 text-[10px] font-mono px-2 py-0.5 rounded bg-black/70 text-quantum">
          {afterLabel}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        className="w-full accent-quantum cursor-pointer"
        aria-label="Comparison slider"
      />
    </div>
  );
}

/* ─── Result Banner with Preview & Quick Tool Handoffs ───────────────────── */

export function MediaResultBanner({
  title,
  subtitle,
  outputFile,
  originalSize,
  onDownload,
  onHandoff,
  currentToolId,
  extraActions,
}: {
  title: string;
  subtitle?: string;
  outputFile: File;
  originalSize?: number;
  onDownload: () => void;
  onHandoff?: (tool: ToolId, file: File) => void;
  currentToolId: ActiveToolId;
  extraActions?: React.ReactNode;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(outputFile);
    const t = window.setTimeout(() => setPreviewUrl(url), 0);
    return () => {
      window.clearTimeout(t);
      URL.revokeObjectURL(url);
    };
  }, [outputFile]);

  const kind = detectMediaKind(outputFile);
  const currentDef = getToolById(currentToolId);
  const targets = (currentDef?.recommendedHandoffs ?? [])
    .map((id) => getToolById(id))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  const savingsPct =
    originalSize && originalSize > 0
      ? Math.round(((originalSize - outputFile.size) / originalSize) * 100)
      : null;

  return (
    <div className="rounded-2xl border border-olive/35 bg-olive/[0.08] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <CheckCircle2
            size={20}
            className="text-olive-500 dark:text-olive-400 shrink-0 mt-0.5"
          />
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-foreground/90">{title}</h4>
            <p className="text-xs text-foreground/60 truncate">
              {outputFile.name} · {formatFileSize(outputFile.size)}
              {savingsPct !== null && savingsPct > 0 ? ` (−${savingsPct}%)` : ""}
              {subtitle ? ` · ${subtitle}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {extraActions}
          <ToolbarBtn variant="success" onClick={onDownload}>
            <Download size={13} /> Download
          </ToolbarBtn>
        </div>
      </div>

      {previewUrl && kind === "video" && (
        <video
          src={previewUrl}
          controls
          playsInline
          className="w-full max-h-72 rounded-xl border border-foreground/10 bg-black/80"
        />
      )}
      {previewUrl && kind === "audio" && (
        <audio src={previewUrl} controls className="w-full" />
      )}
      {previewUrl && (kind === "image" || kind === "gif") && (
        <div className="flex justify-center rounded-xl border border-foreground/10 bg-black/25 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={outputFile.name}
            className="max-h-72 w-auto object-contain rounded-lg"
          />
        </div>
      )}

      {onHandoff && targets.length > 0 && (
        <div className="pt-2 border-t border-foreground/10 dark:border-white/10 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-foreground/50 mr-1">
            Continue with:
          </span>
          {targets.map((t) => {
            const meta = CATEGORY_META[t.category];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onHandoff(t.id, outputFile)}
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg border border-foreground/12 dark:border-white/10 bg-background/70 hover:border-quantum/45 ${meta.iconText} transition-colors cursor-pointer`}
              >
                {t.shortTitle}
                <ArrowRight size={10} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
