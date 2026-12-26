"use client";

import { useCallback, useEffect, useState, DragEvent, ChangeEvent, useRef } from "react";
import {
  Upload,
  CloudUpload,
  CheckCircle2,
  Download,
  ArrowRight,
  RotateCw,
  Trash2,
} from "lucide-react";
import type { ToolId } from "../lib/types";
import { formatFileSize } from "../lib/pdfOperations";

export interface CommonToolProps {
  onBack: () => void;
  initialFile?: File | null;
  onHandoff?: (tool: ToolId, file: File) => void;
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

/* ─── DropZone ───────────────────────────────────────────────────────────── */

interface DropZoneProps {
  accept: string;
  multiple?: boolean;
  label: string;
  hint?: string;
  compact?: boolean;
  onFiles: (files: File[]) => void;
}

export function DropZone({
  accept,
  multiple = false,
  label,
  hint,
  compact = false,
  onFiles,
}: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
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

  return (
    <div
      className={`relative flex flex-col items-center justify-center w-full ${
        compact ? "min-h-36 p-5" : "min-h-56 p-8"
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
      <div className="flex flex-col items-center gap-3 pointer-events-none">
        {isDragging ? (
          <CloudUpload size={compact ? 30 : 40} className="text-quantum" />
        ) : (
          <Upload size={compact ? 28 : 36} className="text-foreground/35" />
        )}
        <div className="text-center">
          <p className="text-sm font-medium text-foreground/75">
            <span className="text-quantum font-semibold">Click to upload</span> or drag &amp; drop
          </p>
          <p className="text-xs text-foreground/45 mt-1">{label}</p>
          {hint && <p className="text-[11px] text-foreground/35 mt-0.5">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

/* ─── Page thumbnail ─────────────────────────────────────────────────────── */

interface ThumbProps {
  page: { id: number; imageUrl: string };
  isSelected?: boolean;
  variant?: "select" | "remove";
  rotationDeg?: number;
  badge?: string;
  onSelect?: (id: number) => void;
  footer?: React.ReactNode;
}

export function PageThumbnail({
  page,
  isSelected = false,
  variant = "select",
  rotationDeg = 0,
  badge,
  onSelect,
  footer,
}: ThumbProps) {
  const activeCls =
    variant === "remove"
      ? "ring-2 ring-crimson shadow-[0_0_16px_rgba(220,20,60,0.3)] scale-[1.01]"
      : "ring-2 ring-quantum shadow-[0_0_16px_rgba(0,195,245,0.28)] scale-[1.01]";

  return (
    <div
      onClick={() => onSelect?.(page.id)}
      className={`relative rounded-xl overflow-hidden bg-white dark:bg-slate-900 transition-all duration-150 ${
        onSelect ? "cursor-pointer" : ""
      } ${
        isSelected
          ? activeCls
          : "ring-1 ring-foreground/12 dark:ring-white/10 hover:ring-quantum/50"
      }`}
    >
      <div className="aspect-[3/4] w-full flex items-center justify-center overflow-hidden bg-slate-100 dark:bg-black/40 p-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={page.imageUrl}
          alt={`Page ${page.id + 1}`}
          style={
            rotationDeg
              ? { transform: `rotate(${rotationDeg}deg)`, transition: "transform 180ms ease" }
              : undefined
          }
          className="max-w-full max-h-full object-contain shadow-sm"
        />
      </div>

      <div className="absolute top-1.5 right-1.5 bg-black/70 text-white text-[10px] font-mono font-bold rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center">
        {page.id + 1}
      </div>

      {badge && (
        <div className="absolute top-1.5 left-1.5 bg-quantum/90 text-white text-[9px] font-mono font-semibold rounded-full px-1.5 py-0.5">
          {badge}
        </div>
      )}

      {isSelected && (
        <div
          className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
            variant === "remove" ? "bg-crimson/20" : "bg-quantum/18"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center shadow ${
              variant === "remove" ? "bg-crimson" : "bg-quantum"
            }`}
          >
            {variant === "remove" ? (
              <Trash2 size={15} className="text-white" />
            ) : (
              <svg
                className="w-4 h-4 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </div>
        </div>
      )}

      {footer && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="border-t border-foreground/10 dark:border-white/10 bg-background/90 px-2 py-1.5"
        >
          {footer}
        </div>
      )}
    </div>
  );
}

/* ─── Progress bar ───────────────────────────────────────────────────────── */

export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="space-y-1.5 w-full max-w-sm">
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

/* ─── Toolbar button ─────────────────────────────────────────────────────── */

type BtnVariant = "primary" | "secondary" | "danger" | "success";

interface ToolbarBtnProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  children: React.ReactNode;
}

const variantCls: Record<BtnVariant, string> = {
  primary:
    "border-quantum/35 bg-quantum/15 text-quantum hover:bg-quantum/25 hover:shadow-[0_0_16px_rgba(0,195,245,0.16)]",
  secondary:
    "border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:bg-foreground/[0.08] dark:hover:bg-white/10 hover:text-foreground",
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
}: ToolbarBtnProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-0 text-xs font-semibold px-3 py-2 rounded-xl border transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${variantCls[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ─── Form inputs ────────────────────────────────────────────────────────── */

interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  children: React.ReactNode;
}

export function SelectField({ label, className = "", children, ...rest }: SelectFieldProps) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
        {label}
      </span>
      <select
        className="px-3 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-background text-xs text-foreground/85 focus:outline-none focus:border-quantum/50 transition-all cursor-pointer"
        {...rest}
      >
        {children}
      </select>
    </label>
  );
}

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function InputField({ label, className = "", ...rest }: InputFieldProps) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
        {label}
      </span>
      <input
        className="px-3 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-foreground/[0.03] dark:bg-black/25 text-xs text-foreground/90 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/50 transition-all"
        {...rest}
      />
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
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-mono text-foreground/55 uppercase tracking-wider text-[10px]">
          {label}
        </span>
        <span className="font-mono font-semibold text-quantum">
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
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-quantum cursor-pointer"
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
      className={`glass-card p-4 sm:p-5 border border-foreground/10 dark:border-white/8 space-y-3 ${className}`}
    >
      {title && (
        <h3 className="text-xs font-mono uppercase tracking-widest text-foreground/55">
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

/* ─── Error box ──────────────────────────────────────────────────────────── */

export function ErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="p-6 rounded-2xl border border-crimson/35 bg-crimson/8 space-y-3 max-w-md mx-auto text-center">
      <p className="text-sm font-semibold text-crimson">Operation could not complete</p>
      <p className="text-xs text-foreground/65 leading-relaxed">{message}</p>
      <div className="pt-1 flex justify-center">
        <ToolbarBtn variant="primary" onClick={onRetry}>
          <RotateCw size={12} /> Try Again
        </ToolbarBtn>
      </div>
    </div>
  );
}

/* ─── Result Banner with Quick Handoff ───────────────────────────────────── */

const QUICK_HANDOFF_TARGETS: Array<{ id: ToolId; label: string }> = [
  { id: "compress-pdf", label: "Compress" },
  { id: "protect-pdf", label: "Protect" },
  { id: "add-watermark", label: "Watermark" },
  { id: "add-page-numbers", label: "Page Numbers" },
  { id: "sign-pdf", label: "Sign" },
  { id: "rotate-pdf", label: "Rotate" },
  { id: "organize-pdf", label: "Organize" },
  { id: "split-pdf", label: "Split" },
];

export function ResultBanner({
  title,
  subtitle,
  outputFile,
  onDownload,
  onHandoff,
  currentToolId,
  extraActions,
}: {
  title: string;
  subtitle?: string;
  outputFile: File;
  onDownload: () => void;
  onHandoff?: (tool: ToolId, file: File) => void;
  currentToolId?: ToolId;
  extraActions?: React.ReactNode;
}) {
  const isPdf =
    outputFile.type === "application/pdf" ||
    outputFile.name.toLowerCase().endsWith(".pdf");

  return (
    <div className="rounded-2xl border border-olive/35 bg-olive/[0.08] p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <CheckCircle2 size={20} className="text-olive-500 dark:text-olive-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-foreground/90">{title}</h4>
            <p className="text-xs text-foreground/60 truncate">
              {outputFile.name} · {formatFileSize(outputFile.size)}
              {subtitle ? ` · ${subtitle}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {extraActions}
          <ToolbarBtn variant="success" onClick={onDownload}>
            <Download size={13} /> Download Again
          </ToolbarBtn>
        </div>
      </div>

      {isPdf && onHandoff && (
        <div className="pt-2 border-t border-foreground/10 dark:border-white/10 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-foreground/50 mr-1">
            Continue with:
          </span>
          {QUICK_HANDOFF_TARGETS.filter((t) => t.id !== currentToolId).map(
            (target) => (
              <button
                key={target.id}
                type="button"
                onClick={() => onHandoff(target.id, outputFile)}
                className="inline-flex items-center gap-1 min-h-9 sm:min-h-0 text-[11px] font-medium px-2.5 py-1.5 sm:py-1 rounded-lg border border-foreground/12 dark:border-white/10 bg-background/70 hover:border-quantum/45 hover:text-quantum transition-colors cursor-pointer"
              >
                {target.label}
                <ArrowRight size={10} />
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Responsive Zoom Control Bar ────────────────────────────────────────── */

export function CanvasZoomBar({
  zoom,
  onChange,
  min = 0.5,
  max = 2.5,
  step = 0.25,
}: {
  zoom: number | null; // null = Fit
  onChange: (next: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const effective = zoom ?? 1;
  const label = zoom === null ? "Fit" : `${Math.round(zoom * 100)}%`;

  return (
    <div
      className="inline-flex items-center rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 overflow-hidden shrink-0"
      role="group"
      aria-label="Canvas zoom controls"
    >
      <button
        type="button"
        onClick={() => {
          const next = Math.max(min, Math.round((effective - step) * 100) / 100);
          onChange(next);
        }}
        disabled={zoom !== null && zoom <= min}
        aria-label="Zoom out"
        className="min-w-10 min-h-10 sm:min-w-8 sm:min-h-8 flex items-center justify-center text-sm font-mono text-foreground/75 hover:text-quantum hover:bg-foreground/[0.06] dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
      >
        −
      </button>
      <button
        type="button"
        onClick={() => onChange(null)}
        title="Reset to fit viewport"
        className={`min-w-12 min-h-10 sm:min-h-8 px-2 text-[11px] font-mono font-semibold border-x border-foreground/12 dark:border-white/10 transition-colors cursor-pointer ${
          zoom === null
            ? "text-quantum bg-quantum/10"
            : "text-foreground/75 hover:text-quantum"
        }`}
      >
        {label}
      </button>
      <button
        type="button"
        onClick={() => {
          const next = Math.min(max, Math.round((effective + step) * 100) / 100);
          onChange(next);
        }}
        disabled={zoom !== null && zoom >= max}
        aria-label="Zoom in"
        className="min-w-10 min-h-10 sm:min-w-8 sm:min-h-8 flex items-center justify-center text-sm font-mono text-foreground/75 hover:text-quantum hover:bg-foreground/[0.06] dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
      >
        +
      </button>
    </div>
  );
}
