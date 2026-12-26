"use client";

import {
  useState,
  useCallback,
  useRef,
  useEffect,
  useMemo,
  DragEvent,
  ChangeEvent,
} from "react";
import { Preview } from "./Preview";
import {
  Upload,
  Copy,
  Check,
  Download,
  FileImage,
  FileAudio,
  FileVideo,
  File as FileIcon,
  X,
  Trash2,
  FolderArchive,
  Loader2,
  Code2,
  FileText,
  Layers,
} from "lucide-react";
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  PREVIEW_CHAR_LIMIT,
  formatBytes,
  utf8ByteLength,
  bytesToBase64Chunked,
  utf8ToBase64,
  applyBase64Options,
  calcMimeWrappedSize,
  buildCodeSnippet,
  truncateForTextarea,
  type SnippetFormat,
} from "./lib/base64Utils";

/* ─── Types ──────────────────────────────────────────────────────────────── */
type EncodeMode = "file" | "text" | "batch";
type FileTypeFilter = "all" | "image" | "audio" | "video" | "docs";

interface FileTypeConfig {
  accept: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const FILE_TYPE_CONFIGS: Record<FileTypeFilter, FileTypeConfig> = {
  all:   { accept: "*/*",                                  label: "All",    icon: FileIcon },
  image: { accept: "image/*",                              label: "Image",  icon: FileImage },
  audio: { accept: "audio/*",                              label: "Audio",  icon: FileAudio },
  video: { accept: "video/*",                              label: "Video",  icon: FileVideo },
  docs:  { accept: ".pdf,.json,.txt,.csv,.xml,.svg,.html", label: "Docs",   icon: FileText },
};

const SNIPPET_TABS: { id: SnippetFormat; label: string }[] = [
  { id: "datauri", label: "Data URI" },
  { id: "raw",     label: "Raw B64" },
  { id: "html",    label: "HTML" },
  { id: "css",     label: "CSS" },
  { id: "json",    label: "JSON" },
];

interface BatchItem {
  id: string;
  name: string;
  mimeType: string;
  rawSize: number;
  b64Length: number;
  status: "encoding" | "ready" | "error";
  error?: string;
}

/* ─── Byte-Size Overhead Visualizer ──────────────────────────────────────── */
function ByteOverheadBar({
  rawBytes,
  b64Bytes,
  wrappedBytes,
  wrapActive,
}: {
  rawBytes: number;
  b64Bytes: number;
  wrappedBytes: number;
  wrapActive: boolean;
}) {
  if (rawBytes <= 0 || b64Bytes <= 0) return null;
  const maxVal = Math.max(wrappedBytes, b64Bytes, rawBytes);
  const rawPct = Math.max(4, (rawBytes / maxVal) * 100);
  const b64Pct = Math.max(4, (b64Bytes / maxVal) * 100);
  const wrapPct = Math.max(4, (wrappedBytes / maxVal) * 100);
  const b64Delta = (((b64Bytes - rawBytes) / rawBytes) * 100).toFixed(1);
  const wrapDelta = (((wrappedBytes - rawBytes) / rawBytes) * 100).toFixed(1);

  return (
    <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/25 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono uppercase tracking-widest text-foreground/50">
          Size Overhead Visualizer
        </span>
        <span className="text-[10px] font-mono text-quantum">
          +{wrapActive ? wrapDelta : b64Delta}% expansion
        </span>
      </div>

      <div className="space-y-2 text-[11px] font-mono">
        <div className="space-y-1">
          <div className="flex justify-between text-foreground/65">
            <span>Raw UTF-8 / Binary</span>
            <span>{formatBytes(rawBytes)} (100%)</span>
          </div>
          <div className="h-2 rounded-full bg-foreground/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-olive-500 dark:bg-olive-400 transition-all duration-300"
              style={{ width: `${rawPct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-foreground/65">
            <span>Base64 (4/3 ratio)</span>
            <span>
              {formatBytes(b64Bytes)} (+{b64Delta}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-foreground/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-quantum transition-all duration-300"
              style={{ width: `${b64Pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-foreground/65">
            <span className={wrapActive ? "text-amber-500 dark:text-amber-400 font-semibold" : ""}>
              RFC 76-char MIME wrapped
            </span>
            <span>
              {formatBytes(wrappedBytes)} (+{wrapDelta}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-foreground/10 dark:bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                wrapActive ? "bg-amber-500 dark:bg-amber-400" : "bg-foreground/30 dark:bg-white/25"
              }`}
              style={{ width: `${wrapPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Filter Tabs ────────────────────────────────────────────────────────── */
function FilterTabs({
  current,
  onChange,
}: {
  current: FileTypeFilter;
  onChange: (v: FileTypeFilter) => void;
}) {
  return (
    <div className="flex flex-wrap sm:flex-nowrap p-1 gap-1 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/10">
      {(Object.keys(FILE_TYPE_CONFIGS) as FileTypeFilter[]).map((key) => {
        const cfg = FILE_TYPE_CONFIGS[key];
        const Icon = cfg.icon;
        const active = current === key;
        return (
          <button
            type="button"
            key={key}
            onClick={() => onChange(key)}
            className={`flex items-center gap-1.5 flex-1 justify-center min-h-[38px] py-1.5 px-2 text-xs font-mono rounded-lg transition-all duration-200 ${
              active
                ? "bg-quantum/20 text-quantum border border-quantum/30"
                : "text-foreground/60 dark:text-foreground/45 hover:text-foreground hover:bg-foreground/[0.06] dark:hover:bg-white/5 border border-transparent"
            }`}
          >
            <Icon size={13} />
            <span className="truncate">{cfg.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ─── Drop Zone ──────────────────────────────────────────────────────────── */
function DropZone({
  label,
  sublabel,
  multiple = false,
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onClick,
  icon: Icon,
}: {
  label: string;
  sublabel: string;
  multiple?: boolean;
  isDragging: boolean;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  onClick: () => void;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`flex flex-col items-center justify-center w-full min-h-[11rem] p-4 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-quantum/40 ${
        isDragging
          ? "border-quantum bg-quantum/10 shadow-[0_0_24px_rgba(0,195,245,0.16)]"
          : "border-foreground/15 dark:border-white/15 bg-foreground/[0.02] dark:bg-white/[0.02] hover:border-quantum/50 hover:bg-quantum/5"
      }`}
    >
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 transition-colors ${
          isDragging
            ? "bg-quantum/20 text-quantum"
            : "bg-foreground/[0.06] dark:bg-white/[0.06] text-foreground/45"
        }`}
      >
        {isDragging ? <Upload size={24} /> : <Icon size={24} />}
      </div>
      <p className="text-sm text-foreground/75 font-medium text-center">
        {isDragging ? (
          multiple ? "Drop files to queue!" : "Drop file to encode!"
        ) : (
          <>
            <span className="text-quantum font-semibold">{label}</span> or drag &amp; drop
          </>
        )}
      </p>
      <p className="text-xs text-foreground/45 mt-1 font-mono text-center">{sublabel}</p>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────────────────── */
export function Encoder() {
  const [encodeMode, setEncodeMode] = useState<EncodeMode>("file");
  const [fileTypeFilter, setFileTypeFilter] = useState<FileTypeFilter>("all");
  const [isDragging, setIsDragging] = useState(false);

  // Single file / text state
  const [fileMeta, setFileMeta] = useState<{
    name: string;
    mimeType: string;
    size: number;
  } | null>(null);
  const [previewSrc, setPreviewSrc] = useState("");
  const [firstBytes, setFirstBytes] = useState<Uint8Array | undefined>(undefined);
  const [inputText, setInputText] = useState("");
  const [rawSize, setRawSize] = useState(0);
  const [rawB64Length, setRawB64Length] = useState(0);
  const [outputPreview, setOutputPreview] = useState("");
  const [isTruncated, setIsTruncated] = useState(false);
  const [outputLength, setOutputLength] = useState(0);

  // Format options
  const [snippetTab, setSnippetTab] = useState<SnippetFormat>("datauri");
  const [urlSafe, setUrlSafe] = useState(false);
  const [wrap76, setWrap76] = useState(false);

  // Batch state
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [isZipping, setIsZipping] = useState(false);

  // UI feedback
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [copiedBatchId, setCopiedBatchId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Non-render refs for huge payloads and ObjectURL cleanup
  const fileInputRef = useRef<HTMLInputElement>(null);
  const batchInputRef = useRef<HTMLInputElement>(null);
  const activeObjectUrlRef = useRef<string>("");
  const rawBase64Ref = useRef<string>("");
  const fullOutputRef = useRef<string>("");
  const mimeRef = useRef<string>("text/plain");
  const nameRef = useRef<string | undefined>(undefined);
  const sizeRef = useRef<number>(0);
  const batchDataRef = useRef<Map<string, string>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const revokeActiveObjectUrl = useCallback(() => {
    if (activeObjectUrlRef.current && activeObjectUrlRef.current.startsWith("blob:")) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
    }
    activeObjectUrlRef.current = "";
  }, []);

  // Cleanup ObjectURL & timers on unmount
  useEffect(() => {
    return () => {
      revokeActiveObjectUrl();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [revokeActiveObjectUrl]);

  // Recompute formatted output string & truncated textarea preview from refs
  const rebuildOutput = useCallback(
    (nextTab: SnippetFormat, nextUrlSafe: boolean, nextWrap76: boolean) => {
      const rawB64 = rawBase64Ref.current;
      if (!rawB64) {
        fullOutputRef.current = "";
        setOutputPreview("");
        setIsTruncated(false);
        setOutputLength(0);
        return;
      }
      const transformed = applyBase64Options(rawB64, {
        urlSafe: nextUrlSafe,
        wrap76: nextWrap76,
      });
      const mime = mimeRef.current || "application/octet-stream";
      const dataUri = `data:${mime};base64,${transformed}`;
      const snippet = buildCodeSnippet(nextTab, mime, transformed, dataUri, {
        name: nameRef.current,
        sizeBytes: sizeRef.current,
      });
      fullOutputRef.current = snippet;
      const { preview, truncated } = truncateForTextarea(snippet, PREVIEW_CHAR_LIMIT);
      setOutputPreview(preview);
      setIsTruncated(truncated);
      setOutputLength(snippet.length);
    },
    []
  );

  const clearState = useCallback(() => {
    revokeActiveObjectUrl();
    rawBase64Ref.current = "";
    fullOutputRef.current = "";
    mimeRef.current = "text/plain";
    nameRef.current = undefined;
    sizeRef.current = 0;

    setFileMeta(null);
    setPreviewSrc("");
    setFirstBytes(undefined);
    setInputText("");
    setRawSize(0);
    setRawB64Length(0);
    setOutputPreview("");
    setIsTruncated(false);
    setOutputLength(0);
    setError("");
    setIsCopied(false);
    setIsDownloaded(false);
    setIsLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [revokeActiveObjectUrl]);

  const switchMode = (mode: EncodeMode) => {
    if (mode === encodeMode) return;
    clearState();
    setEncodeMode(mode);
  };

  const handleFilterChange = (f: FileTypeFilter) => {
    if (f !== fileTypeFilter) {
      clearState();
      setFileTypeFilter(f);
    }
  };

  /* ── Single file handling ── */
  const handleFileChange = useCallback(
    async (selectedFile: File | null | undefined) => {
      if (!selectedFile) return;

      const mediaType = (selectedFile.type || "").split("/")[0];
      if (fileTypeFilter !== "all" && fileTypeFilter !== "docs" && mediaType !== fileTypeFilter) {
        setError(`Invalid file type. Please choose a ${fileTypeFilter} file.`);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
        setError(`File is too large (${formatBytes(selectedFile.size)}). Max is ${MAX_FILE_SIZE_MB} MB.`);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      setError("");
      setIsLoading(true);
      const mime = selectedFile.type || "application/octet-stream";

      revokeActiveObjectUrl();
      const nextUrl = URL.createObjectURL(selectedFile);
      activeObjectUrlRef.current = nextUrl;

      setFileMeta({ name: selectedFile.name, mimeType: mime, size: selectedFile.size });
      setPreviewSrc(nextUrl);
      mimeRef.current = mime;
      nameRef.current = selectedFile.name;
      sizeRef.current = selectedFile.size;
      setRawSize(selectedFile.size);

      try {
        const buffer = await selectedFile.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        setFirstBytes(bytes.slice(0, 256));
        const b64 = bytesToBase64Chunked(bytes);
        rawBase64Ref.current = b64;
        setRawB64Length(b64.length);
        rebuildOutput(snippetTab, urlSafe, wrap76);
        showToast(`Encoded ${selectedFile.name}`);
      } catch {
        setError("Failed to read and encode file.");
        rawBase64Ref.current = "";
        fullOutputRef.current = "";
        setOutputPreview("");
        setRawB64Length(0);
      } finally {
        setIsLoading(false);
      }
    },
    [fileTypeFilter, revokeActiveObjectUrl, rebuildOutput, snippetTab, urlSafe, wrap76, showToast]
  );

  /* ── Text encoding (UTF-8 safe, zero escape/unescape) ── */
  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setInputText(text);
    setIsCopied(false);
    setError("");
    if (!text) {
      rawBase64Ref.current = "";
      fullOutputRef.current = "";
      setOutputPreview("");
      setIsTruncated(false);
      setOutputLength(0);
      setRawSize(0);
      setRawB64Length(0);
      setFirstBytes(undefined);
      return;
    }
    try {
      const encoded = new TextEncoder().encode(text);
      const b64 = bytesToBase64Chunked(encoded);
      rawBase64Ref.current = b64;
      mimeRef.current = "text/plain;charset=utf-8";
      nameRef.current = "text-payload.txt";
      sizeRef.current = encoded.length;
      setRawSize(encoded.length);
      setRawB64Length(b64.length);
      setFirstBytes(encoded.slice(0, 256));
      rebuildOutput(snippetTab, urlSafe, wrap76);
    } catch {
      setError("Failed to encode UTF-8 text.");
    }
  };

  /* ── Format option handlers ── */
  const handleSnippetTab = (tab: SnippetFormat) => {
    setSnippetTab(tab);
    setIsCopied(false);
    rebuildOutput(tab, urlSafe, wrap76);
  };

  const handleToggleUrlSafe = () => {
    const next = !urlSafe;
    setUrlSafe(next);
    setIsCopied(false);
    rebuildOutput(snippetTab, next, wrap76);
  };

  const handleToggleWrap76 = () => {
    const next = !wrap76;
    setWrap76(next);
    setIsCopied(false);
    rebuildOutput(snippetTab, urlSafe, next);
  };

  /* ── Batch encoding ── */
  const handleBatchFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const incoming = Array.from(fileList);
      const newItems: BatchItem[] = incoming.map((f, idx) => ({
        id: `${Date.now()}-${idx}-${f.name}`,
        name: f.name,
        mimeType: f.type || "application/octet-stream",
        rawSize: f.size,
        b64Length: 0,
        status: f.size > MAX_FILE_SIZE_BYTES ? "error" : "encoding",
        error: f.size > MAX_FILE_SIZE_BYTES ? `Exceeds ${MAX_FILE_SIZE_MB} MB limit` : undefined,
      }));
      setBatchItems((prev) => [...prev, ...newItems]);

      for (let i = 0; i < incoming.length; i++) {
        const f = incoming[i];
        const item = newItems[i];
        if (item.status === "error") continue;
        try {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const rawB64 = bytesToBase64Chunked(bytes);
          const transformed = applyBase64Options(rawB64, { urlSafe, wrap76 });
          const dataUri = `data:${item.mimeType};base64,${transformed}`;
          batchDataRef.current.set(item.id, dataUri);
          setBatchItems((prev) =>
            prev.map((x) =>
              x.id === item.id ? { ...x, status: "ready", b64Length: rawB64.length } : x
            )
          );
        } catch {
          setBatchItems((prev) =>
            prev.map((x) =>
              x.id === item.id ? { ...x, status: "error", error: "Read failed" } : x
            )
          );
        }
      }
      if (batchInputRef.current) batchInputRef.current.value = "";
      showToast(`Processed ${incoming.length} file${incoming.length === 1 ? "" : "s"}`);
    },
    [urlSafe, wrap76, showToast]
  );

  const handleCopyBatchItem = (item: BatchItem) => {
    const val = batchDataRef.current.get(item.id);
    if (!val) return;
    navigator.clipboard.writeText(val).then(() => {
      setCopiedBatchId(item.id);
      showToast(`Copied ${item.name}`);
      setTimeout(() => setCopiedBatchId((curr) => (curr === item.id ? null : curr)), 1800);
    });
  };

  const handleRemoveBatchItem = (id: string) => {
    batchDataRef.current.delete(id);
    setBatchItems((prev) => prev.filter((x) => x.id !== id));
  };

  const handleClearBatch = () => {
    batchDataRef.current.clear();
    setBatchItems([]);
  };

  const handleDownloadZip = async () => {
    const readyItems = batchItems.filter((x) => x.status === "ready");
    if (readyItems.length === 0) return;
    setIsZipping(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const manifest = readyItems.map((item) => ({
        name: item.name,
        mimeType: item.mimeType,
        rawBytes: item.rawSize,
        base64Chars: item.b64Length,
        outputFile: `${item.name}.b64.txt`,
      }));
      for (const item of readyItems) {
        const content = batchDataRef.current.get(item.id);
        if (content) zip.file(`${item.name}.b64.txt`, content);
      }
      zip.file("manifest.json", JSON.stringify(manifest, null, 2));
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `base64-batch-${readyItems.length}-files.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`Downloaded ZIP (${readyItems.length} files)`);
    } catch {
      setError("Failed to generate ZIP archive.");
    } finally {
      setIsZipping(false);
    }
  };

  /* ── Single Copy / Download ── */
  const handleCopy = () => {
    const content = fullOutputRef.current;
    if (!content) return;
    navigator.clipboard.writeText(content).then(() => {
      setIsCopied(true);
      showToast(`Copied ${formatBytes(content.length)} to clipboard`);
      setTimeout(() => setIsCopied(false), 2200);
    });
  };

  const handleDownload = () => {
    const content = fullOutputRef.current;
    if (!content) return;
    const ext =
      snippetTab === "html"
        ? "html"
        : snippetTab === "css"
        ? "css"
        : snippetTab === "json"
        ? "json"
        : "b64.txt";
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileMeta?.name ?? "encoded"}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setIsDownloaded(true);
    showToast(`Saved .${ext}`);
    setTimeout(() => setIsDownloaded(false), 2200);
  };

  const wrappedSize = useMemo(() => calcMimeWrappedSize(rawB64Length), [rawB64Length]);
  const textByteLen = useMemo(
    () => (encodeMode === "text" ? utf8ByteLength(inputText) : 0),
    [encodeMode, inputText]
  );

  // Use utf8ToBase64 for unused export lint check? No, we use bytesToBase64Chunked directly.
  void utf8ToBase64;

  const readyBatchCount = batchItems.filter((x) => x.status === "ready").length;
  const totalBatchRaw = batchItems.reduce((acc, x) => acc + x.rawSize, 0);
  const totalBatchB64 = batchItems.reduce((acc, x) => acc + x.b64Length, 0);

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const onDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const hasOutput = !isLoading && outputLength > 0;

  return (
    <div className="space-y-5 relative pb-20 lg:pb-0">
      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 px-3.5 py-2 rounded-xl bg-foreground text-background text-xs font-medium shadow-lg flex items-center gap-2 pointer-events-none"
        >
          <Check size={13} />
          {toast}
        </div>
      )}

      {/* Mode toggle */}
      <div className="flex p-1 gap-1 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/10 max-w-md mx-auto">
        {(
          [
            { id: "file", label: "Single File", icon: FileIcon },
            { id: "text", label: "Text (UTF-8)", icon: Code2 },
            { id: "batch", label: "Batch ZIP", icon: Layers },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            onClick={() => switchMode(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 min-h-[40px] px-2 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-200 ${
              encodeMode === id
                ? "bg-quantum/20 text-quantum border border-quantum/30"
                : "text-foreground/55 hover:text-foreground border border-transparent"
            }`}
          >
            <Icon size={14} />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* Format toggles bar */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleToggleUrlSafe}
          className={`flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono border transition-all ${
            urlSafe
              ? "bg-quantum/15 border-quantum/35 text-quantum"
              : "bg-foreground/[0.03] dark:bg-white/[0.03] border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-foreground"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${urlSafe ? "bg-quantum" : "bg-foreground/25"}`}
          />
          Base64URL (RFC 4648)
        </button>
        <button
          type="button"
          onClick={handleToggleWrap76}
          className={`flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono border transition-all ${
            wrap76
              ? "bg-amber-500/15 border-amber-500/35 text-amber-600 dark:text-amber-400"
              : "bg-foreground/[0.03] dark:bg-white/[0.03] border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-foreground"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              wrap76 ? "bg-amber-500 dark:bg-amber-400" : "bg-foreground/25"
            }`}
          />
          76-char MIME wrap
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl border border-crimson/30 bg-crimson/10 text-crimson text-sm">
          <X size={15} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="p-1 hover:opacity-80"
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── BATCH MODE ── */}
      {encodeMode === "batch" ? (
        <div className="space-y-4">
          <input
            type="file"
            ref={batchInputRef}
            multiple
            onChange={(e) => handleBatchFiles(e.target.files)}
            className="hidden"
          />
          <DropZone
            label="Select multiple files"
            sublabel={`Queue any number of files · up to ${MAX_FILE_SIZE_MB} MB each · export as ZIP`}
            multiple
            isDragging={isDragging}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleBatchFiles(e.dataTransfer.files);
            }}
            onClick={() => batchInputRef.current?.click()}
            icon={FolderArchive}
          />

          {batchItems.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-foreground/60">
                  {readyBatchCount}/{batchItems.length} encoded · {formatBytes(totalBatchRaw)} →{" "}
                  <span className="text-quantum">{formatBytes(totalBatchB64)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearBatch}
                    className="flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-crimson hover:border-crimson/30 transition-colors"
                  >
                    <Trash2 size={13} /> Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={readyBatchCount === 0 || isZipping}
                    className="flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-lg border border-quantum/35 bg-quantum/15 text-quantum hover:bg-quantum/25 transition-colors disabled:opacity-40"
                  >
                    {isZipping ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <FolderArchive size={14} />
                    )}
                    Download ZIP ({readyBatchCount})
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {batchItems.map((item) => {
                  const overhead =
                    item.rawSize > 0 && item.b64Length > 0
                      ? (((item.b64Length - item.rawSize) / item.rawSize) * 100).toFixed(0)
                      : "0";
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-3 rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/25"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground/85 truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] font-mono text-foreground/50 truncate">
                          {item.status === "error" ? (
                            <span className="text-crimson">{item.error}</span>
                          ) : item.status === "encoding" ? (
                            "Encoding…"
                          ) : (
                            `${item.mimeType} · ${formatBytes(item.rawSize)} → ${formatBytes(
                              item.b64Length
                            )} (+${overhead}%)`
                          )}
                        </p>
                      </div>
                      {item.status === "ready" && (
                        <button
                          type="button"
                          onClick={() => handleCopyBatchItem(item)}
                          className="min-h-[40px] min-w-[40px] px-2.5 flex items-center justify-center gap-1 rounded-lg border border-quantum/25 bg-quantum/10 text-quantum text-xs hover:bg-quantum/20 transition-colors shrink-0"
                          aria-label={`Copy Base64 for ${item.name}`}
                        >
                          {copiedBatchId === item.id ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveBatchItem(item.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-foreground/10 dark:border-white/10 text-foreground/45 hover:text-crimson hover:border-crimson/30 transition-colors shrink-0"
                        aria-label={`Remove ${item.name}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ── SINGLE FILE & TEXT MODE (2-col on desktop) ── */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* LEFT: Input + Preview */}
          <div className="space-y-4 min-w-0">
            {encodeMode === "file" ? (
              <>
                <FilterTabs current={fileTypeFilter} onChange={handleFilterChange} />
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                  className="hidden"
                  accept={FILE_TYPE_CONFIGS[fileTypeFilter].accept}
                />
                <DropZone
                  label="Click to upload"
                  sublabel={`${FILE_TYPE_CONFIGS[fileTypeFilter].label} files · max ${MAX_FILE_SIZE_MB} MB · local only`}
                  isDragging={isDragging}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFileChange(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  icon={FILE_TYPE_CONFIGS[fileTypeFilter].icon}
                />

                {fileMeta && (
                  <div className="rounded-2xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.03] dark:bg-black/25 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-foreground/85 truncate">
                          {fileMeta.name}
                        </h3>
                        <p className="text-[11px] font-mono text-foreground/50">
                          {fileMeta.mimeType} · {formatBytes(fileMeta.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={clearState}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-foreground/10 dark:border-white/10 text-foreground/50 hover:text-crimson hover:border-crimson/30 transition-colors shrink-0"
                        aria-label="Clear file"
                      >
                        <X size={15} />
                      </button>
                    </div>
                    <Preview
                      src={previewSrc}
                      mimeType={fileMeta.mimeType}
                      firstBytes={firstBytes}
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="enc-text-input"
                    className="text-xs font-mono text-foreground/55 uppercase tracking-widest"
                  >
                    Text / Unicode input
                  </label>
                  <span className="text-[11px] font-mono text-foreground/50">
                    {[...inputText].length} chars · {formatBytes(textByteLen)} UTF-8
                  </span>
                </div>
                <textarea
                  id="enc-text-input"
                  value={inputText}
                  onChange={handleTextChange}
                  className="w-full h-56 p-3.5 font-mono text-sm bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-quantum/40 focus:border-quantum/40 focus:outline-none transition-colors resize-y text-foreground/90 placeholder:text-foreground/35"
                  placeholder="Type or paste any text, JSON, SVG, or emojis (🚀 ✨ 中文)…"
                />
                {inputText && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={clearState}
                      className="flex items-center gap-1.5 min-h-[36px] px-3 text-xs font-mono text-foreground/55 hover:text-crimson rounded-lg border border-foreground/10 dark:border-white/10 transition-colors"
                    >
                      <X size={13} /> Clear text
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Overhead Visualizer */}
            <ByteOverheadBar
              rawBytes={rawSize}
              b64Bytes={rawB64Length}
              wrappedBytes={wrappedSize}
              wrapActive={wrap76}
            />
          </div>

          {/* RIGHT: Output + Snippet Tabs */}
          <div className="space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="enc-b64-output"
                className="text-xs font-mono text-foreground/55 uppercase tracking-widest"
              >
                Encoded output
              </label>
              {outputLength > 0 && (
                <span className="text-[11px] font-mono text-foreground/50">
                  {formatBytes(outputLength)}
                  {isTruncated ? " (preview capped)" : ""}
                </span>
              )}
            </div>

            {/* Snippet format tabs */}
            <div className="flex overflow-x-auto p-1 gap-1 rounded-xl bg-foreground/[0.04] dark:bg-black/25 border border-foreground/10 dark:border-white/10">
              {SNIPPET_TABS.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => handleSnippetTab(t.id)}
                  className={`flex-1 whitespace-nowrap min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg transition-all ${
                    snippetTab === t.id
                      ? "bg-quantum/20 text-quantum border border-quantum/30"
                      : "text-foreground/55 hover:text-foreground border border-transparent"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <textarea
                id="enc-b64-output"
                readOnly
                value={isLoading ? "Encoding…" : outputPreview}
                className="w-full h-64 lg:h-72 p-3.5 font-mono text-xs bg-foreground/[0.04] dark:bg-black/25 border border-foreground/12 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-quantum/40 focus:outline-none transition-colors resize-y text-foreground/85 placeholder:text-foreground/35 break-all"
                placeholder="Encoded output, HTML tag, CSS url(), or JSON snippet will appear here…"
              />
              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-background/50 backdrop-blur-[2px]">
                  <Loader2 size={22} className="animate-spin text-quantum" />
                </div>
              )}
            </div>

            {isTruncated && (
              <p className="text-[11px] font-mono text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
                Large payload detected (&gt;250 KB). Showing fast preview to keep the UI smooth — Copy &amp; Download use the full {formatBytes(outputLength)} payload.
              </p>
            )}

            {/* Desktop Copy/Download strip */}
            {hasOutput && (
              <div className="hidden lg:flex gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`flex items-center gap-2 min-h-[42px] text-xs font-semibold px-4 py-2 rounded-xl border transition-all flex-1 justify-center ${
                    isCopied
                      ? "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/35"
                      : "bg-quantum/15 text-quantum border-quantum/30 hover:bg-quantum/25"
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check size={14} /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy {SNIPPET_TABS.find((t) => t.id === snippetTab)?.label}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className={`flex items-center gap-2 min-h-[42px] text-xs font-semibold px-4 py-2 rounded-xl border transition-all flex-1 justify-center ${
                    isDownloaded
                      ? "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/35"
                      : "bg-foreground/[0.04] dark:bg-white/[0.05] text-foreground/75 border-foreground/15 dark:border-white/12 hover:border-quantum/35 hover:text-quantum"
                  }`}
                >
                  {isDownloaded ? (
                    <>
                      <Check size={14} /> Saved!
                    </>
                  ) : (
                    <>
                      <Download size={14} /> Save file
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sticky mobile Copy/Download action strip */}
      {encodeMode !== "batch" && hasOutput && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] bg-background/90 backdrop-blur-md border-t border-foreground/12 dark:border-white/10 flex gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className={`flex items-center gap-1.5 min-h-[44px] text-xs font-semibold px-3 py-2 rounded-xl border transition-all flex-1 justify-center ${
              isCopied
                ? "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/35"
                : "bg-quantum/15 text-quantum border-quantum/35"
            }`}
          >
            {isCopied ? (
              <>
                <Check size={15} /> Copied!
              </>
            ) : (
              <>
                <Copy size={15} /> Copy
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className={`flex items-center gap-1.5 min-h-[44px] text-xs font-semibold px-3 py-2 rounded-xl border transition-all flex-1 justify-center ${
              isDownloaded
                ? "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/35"
                : "bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground/85 border-foreground/15 dark:border-white/15"
            }`}
          >
            {isDownloaded ? (
              <>
                <Check size={15} /> Saved!
              </>
            ) : (
              <>
                <Download size={15} /> Save
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
