"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  Loader2,
  PenLine,
  Upload,
  Trash2,
  Mail,
  Copy,
  Check,
  UserPlus,
  Plus,
  SlidersHorizontal,
  X,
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
  CanvasZoomBar,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  getPdfPageCount,
  renderPdfPageToDataUrl,
  evictCachedPdfDocument,
} from "../lib/pdfRenderer";
import {
  applySignatures,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { SignaturePlacement } from "../lib/types";

type Phase = "upload" | "loading" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

const TYPE_STYLES = [
  { id: "classic", label: "Classic Script", font: "italic 700 38px Georgia, serif" },
  { id: "modern", label: "Modern Sans", font: "italic 600 34px system-ui, sans-serif" },
  { id: "formal", label: "Calligraphic", font: "italic 700 40px 'Times New Roman', serif" },
  { id: "mono", label: "Architect", font: "700 30px 'Courier New', monospace" },
];

export function SignTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");

  const [signMode, setSignMode] = useState<"self" | "request">("self");
  const [creatorTab, setCreatorTab] = useState<"draw" | "type" | "upload">("draw");
  const [inkColor, setInkColor] = useState("#0f172a");
  const [typedName, setTypedName] = useState("Rashad Hamidi");
  const [typedStyleIdx, setTypedStyleIdx] = useState(0);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [includeAuditCert, setIncludeAuditCert] = useState(true);

  const [recipients, setRecipients] = useState<Array<{ name: string; email: string }>>([
    { name: "Recipient 1", email: "" },
  ]);
  const [activeRecipientIdx, setActiveRecipientIdx] = useState(0);

  const [placements, setPlacements] = useState<SignaturePlacement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const padRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<File | null>(null);

  useEffect(() => {
    fileRef.current = file;
  }, [file]);

  useEffect(() => {
    return () => {
      evictCachedPdfDocument(fileRef.current);
    };
  }, []);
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
      setPlacements([]);
      setOutputFile(null);
      setPhase("loading");
      try {
        const count = await getPdfPageCount(f);
        setPageCount(count);
        setActivePage(0);
        await loadPage(f, 0);
        setPhase("ready");
      } catch {
        setError("Failed to open PDF for signing.");
        setPhase("error");
      }
    },
    [loadPage]
  );

  const onInitialFile = useCallback((f: File) => void handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  // Pad drawing handlers
  const getPadPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const startStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = padRef.current?.getContext("2d");
    if (!ctx) return;
    isDrawingRef.current = true;
    const pt = getPadPoint(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const moveStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const ctx = padRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPadPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endStroke = () => {
    if (!isDrawingRef.current || !padRef.current) return;
    isDrawingRef.current = false;
    setSignatureDataUrl(padRef.current.toDataURL("image/png"));
  };

  const clearPad = () => {
    const c = padRef.current;
    if (!c) return;
    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setSignatureDataUrl("");
  };

  const renderTypedSignature = useCallback(
    (name: string, styleIdx: number, color: string) => {
      const c = document.createElement("canvas");
      c.width = 460;
      c.height = 130;
      const ctx = c.getContext("2d");
      if (!ctx) return "";
      ctx.font = TYPE_STYLES[styleIdx].font;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(name || "Signature", c.width / 2, c.height / 2);
      return c.toDataURL("image/png");
    },
    []
  );

  const handleUploadSig = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        // Auto-remove near-white background for clean signature stamp
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) d[i + 3] = 0;
        }
        ctx.putImageData(imgData, 0, 0);
        setSignatureDataUrl(c.toDataURL("image/png"));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(f);
  };

  const addStamp = (kind: SignaturePlacement["kind"]) => {
    let imgUrl = signatureDataUrl;
    if (kind === "signature" && creatorTab === "type") {
      imgUrl = renderTypedSignature(typedName, typedStyleIdx, inkColor);
    }
    if (kind === "signature" && !imgUrl) {
      imgUrl = renderTypedSignature(typedName, typedStyleIdx, inkColor);
    }

    const id = crypto.randomUUID();
    const rec = recipients[activeRecipientIdx];
    const placement: SignaturePlacement = {
      id,
      pageIndex: activePage,
      kind,
      x: 0.32,
      y: 0.72,
      width: kind === "initials" ? 0.14 : 0.28,
      height: kind === "date" || kind === "text" ? 0.045 : 0.085,
      imageDataUrl: kind === "signature" ? imgUrl : undefined,
      text:
        kind === "initials"
          ? (typedName || "RH")
              .split(/\s+/)
              .map((w) => w[0]?.toUpperCase() ?? "")
              .join("")
          : kind === "date"
            ? new Date().toLocaleDateString()
            : kind === "text"
              ? typedName
              : undefined,
      color: inkColor,
      signerLabel: kind === "placeholder" ? rec?.name || "Signer" : undefined,
    };
    setPlacements((prev) => [...prev, placement]);
    setSelectedId(id);
  };

  const getNorm = (cx: number, cy: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (cx - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (cy - r.top) / r.height)),
    };
  };

  const handleSave = async () => {
    if (!file || !placements.length) return;
    setPhase("processing");
    setProgress(0);
    try {
      const audit =
        signMode === "self" && includeAuditCert
          ? {
              signerName: typedName || "Signer",
              signerEmail: signerEmail || "Local Browser Signer",
              reason: "Electronically signed in browser",
            }
          : null;
      const blob = await applySignatures(file, placements, audit, setProgress);
      const suffix = signMode === "self" ? "_signed.pdf" : "_signature_request.pdf";
      const outName = `${file.name.replace(/\.pdf$/i, "")}${suffix}`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to apply signatures.");
      setPhase("error");
    }
  };

  const shareInviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/apps/pdf-tools/?tool=sign-pdf`
      : "";

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Draw, type, or upload your signature — or prepare signature-request placeholders"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <Loader2 size={36} className="text-quantum animate-spin" />
        <p className="text-sm text-foreground/60">Preparing signing workspace…</p>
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

  const pagePlacements = placements.filter((p) => p.pageIndex === activePage);

  return (
    <div className="space-y-4">
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-3 sm:px-4 py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSignMode("self")}
              className={`min-h-10 sm:min-h-0 text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer ${
                signMode === "self"
                  ? "bg-quantum/15 border-quantum text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65"
              }`}
            >
              Sign Yourself
            </button>
            <button
              type="button"
              onClick={() => setSignMode("request")}
              className={`min-h-10 sm:min-h-0 text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer ${
                signMode === "request"
                  ? "bg-quantum/15 border-quantum text-quantum"
                  : "border-foreground/12 dark:border-white/10 text-foreground/65"
              }`}
            >
              Request Signatures
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <ToolbarBtn
              variant={drawerOpen ? "primary" : "secondary"}
              onClick={() => setDrawerOpen((v) => !v)}
              className="lg:hidden"
            >
              <SlidersHorizontal size={13} /> Signature Pad
            </ToolbarBtn>
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                evictCachedPdfDocument(file);
                setPhase("upload");
                setFile(null);
              }}
            >
              <Plus size={13} /> Change PDF
            </ToolbarBtn>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={handleSave}
              disabled={!placements.length || phase === "processing"}
            >
              {phase === "processing" ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Signing…
                </>
              ) : (
                <>
                  <PenLine size={13} /> {signMode === "self" ? "Sign & Download" : "Export Request PDF"}
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {phase === "processing" && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Embedding signatures & certificate" />
        </div>
      )}

      {outputFile && (
        <div className="w-full px-4">
          <ResultBanner
            title={
              signMode === "self"
                ? "Document signed successfully"
                : "Signature-ready PDF created"
            }
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="sign-pdf"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 px-1 sm:px-2">
        <div
          className={`${
            drawerOpen ? "block" : "hidden lg:block"
          } lg:col-span-5 space-y-4`}
        >
          <div className="flex items-center justify-between lg:hidden px-1">
            <span className="text-xs font-mono uppercase tracking-wider text-quantum">
              {signMode === "self" ? "Signature Creator & Stamps" : "Recipients & Placeholders"}
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close signature drawer"
              className="min-w-9 min-h-9 flex items-center justify-center rounded-lg border border-foreground/12 dark:border-white/10 text-foreground/65 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          {signMode === "self" ? (
            <>
              <SectionCard title="Create Your Signature">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["draw", "Draw"],
                      ["type", "Type"],
                      ["upload", "Upload"],
                    ] as const
                  ).map(([t, label]) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCreatorTab(t)}
                      className={`text-xs font-semibold py-1.5 rounded-lg border cursor-pointer ${
                        creatorTab === t
                          ? "bg-quantum/15 border-quantum text-quantum"
                          : "border-foreground/12 dark:border-white/10 text-foreground/65"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <InputField
                    label="Full Name"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value)}
                  />
                  <InputField
                    label="Email (optional)"
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                    placeholder="you@domain.com"
                  />
                </div>

                {creatorTab === "draw" && (
                  <div className="space-y-2">
                    <canvas
                      ref={padRef}
                      width={440}
                      height={140}
                      onPointerDown={startStroke}
                      onPointerMove={moveStroke}
                      onPointerUp={endStroke}
                      onPointerLeave={endStroke}
                      className="w-full h-32 rounded-xl border border-foreground/15 dark:border-white/12 bg-white cursor-crosshair touch-none"
                    />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {["#0f172a", "#1d4ed8", "#dc143c"].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setInkColor(c)}
                            style={{ backgroundColor: c }}
                            className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                              inkColor === c ? "border-quantum scale-110" : "border-white"
                            }`}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={clearPad}
                        className="text-xs text-crimson hover:underline cursor-pointer"
                      >
                        Clear Pad
                      </button>
                    </div>
                  </div>
                )}

                {creatorTab === "type" && (
                  <div className="grid grid-cols-2 gap-2">
                    {TYPE_STYLES.map((st, idx) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTypedStyleIdx(idx)}
                        className={`p-2.5 rounded-xl border bg-white text-slate-900 cursor-pointer ${
                          typedStyleIdx === idx
                            ? "border-quantum ring-2 ring-quantum/35"
                            : "border-foreground/12"
                        }`}
                      >
                        <div className="text-lg italic truncate" style={{ color: inkColor }}>
                          {typedName || "Signature"}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">{st.label}</div>
                      </button>
                    ))}
                  </div>
                )}

                {creatorTab === "upload" && (
                  <label className="flex flex-col items-center gap-2 p-5 rounded-xl border border-dashed border-foreground/20 dark:border-white/15 cursor-pointer hover:border-quantum/50 text-xs text-foreground/70">
                    <Upload size={20} className="text-quantum" />
                    <span>Upload PNG / JPG signature (white background auto-removed)</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadSig(f);
                      }}
                    />
                  </label>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <ToolbarBtn variant="primary" onClick={() => addStamp("signature")}>
                    + Place Signature
                  </ToolbarBtn>
                  <ToolbarBtn variant="secondary" onClick={() => addStamp("initials")}>
                    + Initials
                  </ToolbarBtn>
                  <ToolbarBtn variant="secondary" onClick={() => addStamp("date")}>
                    + Date
                  </ToolbarBtn>
                  <ToolbarBtn variant="secondary" onClick={() => addStamp("text")}>
                    + Name
                  </ToolbarBtn>
                </div>

                <ToggleSwitch
                  label="Append SHA-256 Audit Certificate page"
                  checked={includeAuditCert}
                  onChange={setIncludeAuditCert}
                  hint="Attaches a verification summary with UTC timestamp and document hash."
                />
              </SectionCard>
            </>
          ) : (
            <SectionCard title="Signature Request Recipients">
              <div className="space-y-2.5">
                {recipients.map((rec, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActiveRecipientIdx(idx)}
                    className={`p-2.5 rounded-xl border space-y-2 cursor-pointer ${
                      activeRecipientIdx === idx
                        ? "border-quantum bg-quantum/8"
                        : "border-foreground/12 dark:border-white/10"
                    }`}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <InputField
                        label="Recipient Name"
                        value={rec.name}
                        onChange={(e) =>
                          setRecipients((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                          )
                        }
                      />
                      <InputField
                        label="Email"
                        value={rec.email}
                        onChange={(e) =>
                          setRecipients((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, email: e.target.value } : r))
                          )
                        }
                        placeholder="signer@example.com"
                      />
                    </div>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <ToolbarBtn
                    variant="secondary"
                    onClick={() =>
                      setRecipients((prev) => [
                        ...prev,
                        { name: `Recipient ${prev.length + 1}`, email: "" },
                      ])
                    }
                  >
                    <UserPlus size={12} /> Add Recipient
                  </ToolbarBtn>
                  <ToolbarBtn variant="primary" onClick={() => addStamp("placeholder")}>
                    + Place Sign-Here Box
                  </ToolbarBtn>
                </div>

                <div className="pt-2 border-t border-foreground/10 dark:border-white/10 flex flex-wrap gap-2">
                  <ToolbarBtn
                    variant="secondary"
                    onClick={async () => {
                      await navigator.clipboard.writeText(shareInviteLink);
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 1800);
                    }}
                  >
                    {copiedInvite ? <Check size={12} /> : <Copy size={12} />}
                    {copiedInvite ? "Copied Sign Link" : "Copy Signer Tool Link"}
                  </ToolbarBtn>
                  {recipients[0]?.email && (
                    <a
                      href={`mailto:${encodeURIComponent(
                        recipients.map((r) => r.email).filter(Boolean).join(",")
                      )}?subject=${encodeURIComponent(
                        `Signature Request: ${file?.name ?? "Document"}`
                      )}&body=${encodeURIComponent(
                        `Please sign the attached PDF using this private browser tool: ${shareInviteLink}`
                      )}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] hover:text-quantum"
                    >
                      <Mail size={12} /> Open Email Draft
                    </a>
                  )}
                </div>
              </div>
            </SectionCard>
          )}

          {placements.length > 0 && (
            <SectionCard title={`Placed Stamps (${placements.length})`}>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {placements.map((p, i) => (
                  <div
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                      selectedId === p.id
                        ? "border-quantum bg-quantum/12 text-quantum"
                        : "border-foreground/10 dark:border-white/8"
                    }`}
                  >
                    <span className="font-mono">
                      #{i + 1} {p.kind} (P{p.pageIndex + 1})
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlacements((prev) => prev.filter((item) => item.id !== p.id));
                      }}
                      className="text-foreground/45 hover:text-crimson cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </div>

        {/* Right Page Stage */}
        <div className="lg:col-span-7 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <ToolbarBtn
              variant="secondary"
              disabled={activePage === 0}
              onClick={() =>
                void loadPage(file!, activePage - 1).then(() =>
                  setActivePage(activePage - 1)
                )
              }
            >
              ← Prev
            </ToolbarBtn>
            <span className="font-mono text-foreground/65">
              Page {activePage + 1} / {pageCount}
            </span>
            <div className="flex items-center gap-2">
              <CanvasZoomBar zoom={zoom} onChange={setZoom} />
              <ToolbarBtn
                variant="secondary"
                disabled={activePage >= pageCount - 1}
                onClick={() =>
                  void loadPage(file!, activePage + 1).then(() =>
                    setActivePage(activePage + 1)
                  )
                }
              >
                Next →
              </ToolbarBtn>
            </div>
          </div>

          <div className="flex justify-center bg-slate-100 dark:bg-black/40 p-2 sm:p-4 rounded-2xl overflow-auto overscroll-contain max-h-[75dvh]">
            <div
              ref={stageRef}
              onPointerMove={(e) => {
                const dm = dragMove.current;
                if (!dm) return;
                const pt = getNorm(e.clientX, e.clientY);
                setPlacements((prev) =>
                  prev.map((item) =>
                    item.id === dm.id
                      ? {
                          ...item,
                          x: Math.max(0, Math.min(0.92, dm.origX + (pt.x - dm.startX))),
                          y: Math.max(0, Math.min(0.94, dm.origY + (pt.y - dm.startY))),
                        }
                      : item
                  )
                );
              }}
              onPointerUp={() => {
                dragMove.current = null;
              }}
              onPointerCancel={() => {
                dragMove.current = null;
              }}
              className="relative inline-block shadow-xl bg-white select-none touch-none shrink-0"
              style={{
                width: zoom === null ? undefined : `${Math.round(zoom * 100)}%`,
                minWidth: zoom === null ? undefined : `${Math.round(zoom * 320)}px`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Sign page"
                draggable={false}
                className={`${
                  zoom === null ? "max-h-[66dvh] w-auto max-w-full" : "w-full h-auto"
                } block pointer-events-none`}
              />

              {pagePlacements.map((p) => (
                <div
                  key={p.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedId(p.id);
                    const pt = getNorm(e.clientX, e.clientY);
                    dragMove.current = {
                      id: p.id,
                      startX: pt.x,
                      startY: pt.y,
                      origX: p.x,
                      origY: p.y,
                    };
                  }}
                  style={{
                    left: `${p.x * 100}%`,
                    top: `${p.y * 100}%`,
                    width: `${p.width * 100}%`,
                    height: `${p.height * 100}%`,
                  }}
                  className={`absolute cursor-move flex items-center justify-center rounded ${
                    p.kind === "placeholder"
                      ? "border-2 border-dashed border-quantum bg-quantum/15 text-[10px] font-mono text-quantum font-bold"
                      : selectedId === p.id
                        ? "ring-2 ring-quantum bg-quantum/10"
                        : "hover:ring-1 hover:ring-quantum/60"
                  }`}
                >
                  {p.kind === "placeholder" ? (
                    <span>Sign: {p.signerLabel}</span>
                  ) : p.imageDataUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={p.imageDataUrl}
                      alt="Signature"
                      draggable={false}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  ) : (
                    <span
                      style={{ color: p.color || "#0f172a" }}
                      className="text-xs font-semibold truncate px-1"
                    >
                      {p.text}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
