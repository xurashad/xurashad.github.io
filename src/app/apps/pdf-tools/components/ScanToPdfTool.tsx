"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Camera,
  QrCode,
  Upload,
  RotateCw,
  Trash2,
  Loader2,
  FileCheck2,
  RefreshCw,
  Smartphone,
  Sparkles,
} from "lucide-react";
import {
  ToolbarBtn,
  SectionCard,
  SelectField,
  RangeSlider,
  ErrorBox,
  ProgressBar,
  ResultBanner,
  type CommonToolProps,
} from "./SharedUI";
import {
  renderEnhancedScanDataUrl,
  type ScanFilterPreset,
} from "../lib/scanEnhance";
import {
  imagesToPdf,
  downloadBlob,
  blobToFile,
} from "../lib/pdfOperations";
import type { ImageFileItem, MarginSize, Orientation, PageSize } from "../lib/types";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

interface ScanItem {
  id: string;
  rawDataUrl: string;
  enhancedDataUrl: string;
  filter: ScanFilterPreset;
  brightness: number;
  contrast: number;
  rotation: 0 | 90 | 180 | 270;
}

export function ScanToPdfTool({ onBack, onHandoff }: CommonToolProps) {
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [sessionId] = useState(() =>
    Math.random().toString(36).slice(2, 10).toUpperCase()
  );
  const [mobileModeSession, setMobileModeSession] = useState<string | null>(null);
  const [mobileConnected, setMobileConnected] = useState(false);
  const [syncNotice, setSyncNotice] = useState("");
  const [pageSize, setPageSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [margin, setMargin] = useState<MarginSize>("small");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabaseBrowserClient>>["channel"]> | null>(null);

  const activeScan = scans.find((s) => s.id === activeId) ?? scans[0] ?? null;

  // Detect ?mobile=1&session=XXX when opened from phone QR
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const mobile = params.get("mobile");
    const sess = params.get("session");
    if (mobile === "1" && sess) {
      setMobileModeSession(sess);
    }
  }, []);

  // Generate QR code pointing to current origin + ?tool=scan-to-pdf&session=XXX&mobile=1
  useEffect(() => {
    if (typeof window === "undefined" || mobileModeSession) return;
    const url = `${window.location.origin}/apps/pdf-tools/?tool=scan-to-pdf&session=${sessionId}&mobile=1`;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(url, {
          width: 180,
          margin: 1,
          color: { dark: "#0f172a", light: "#ffffff" },
        })
      )
      .then(setQrDataUrl)
      .catch(() => {});
  }, [sessionId, mobileModeSession]);

  const addRawDataUrl = useCallback(async (rawDataUrl: string) => {
    const id = crypto.randomUUID();
    const enhanced = await renderEnhancedScanDataUrl(rawDataUrl, {
      filter: "auto",
      brightness: 0,
      contrast: 0,
      rotation: 0,
    });
    setScans((prev) => [
      ...prev,
      {
        id,
        rawDataUrl,
        enhancedDataUrl: enhanced,
        filter: "auto",
        brightness: 0,
        contrast: 0,
        rotation: 0,
      },
    ]);
    setActiveId(id);
    setOutputFile(null);
  }, []);

  // Subscribe to Supabase Realtime channel for Phone -> Desktop QR scan beaming
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const client = getSupabaseBrowserClient();
    if (!client) return;

    const targetRoom = mobileModeSession || sessionId;
    const channel = client.channel(`pdf-scan-${targetRoom}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "mobile-ready" }, () => {
        setMobileConnected(true);
        setSyncNotice("Mobile scanner connected.");
      })
      .on("broadcast", { event: "scan-frame" }, (msg) => {
        const payload = msg.payload as { dataUrl?: string } | undefined;
        if (payload?.dataUrl) {
          setMobileConnected(true);
          void addRawDataUrl(payload.dataUrl);
          setSyncNotice("Received new scan from mobile!");
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && mobileModeSession) {
          void channel.send({
            type: "broadcast",
            event: "mobile-ready",
            payload: { connectedAt: Date.now() },
          });
        }
      });

    channelRef.current = channel;
    return () => {
      void client.removeChannel(channel);
      channelRef.current = null;
    };
  }, [sessionId, mobileModeSession, addRawDataUrl]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = async (mode: "environment" | "user" = facingMode) => {
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setError("Camera access was denied or no camera device was found.");
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    await addRawDataUrl(dataUrl);
    if (mobileModeSession && channelRef.current) {
      await sendToDesktop(dataUrl);
    }
  };

  const sendToDesktop = async (dataUrl: string) => {
    if (!channelRef.current) return;
    // Compress slightly to fit Supabase broadcast payload comfortably
    const compressed = await renderEnhancedScanDataUrl(dataUrl, {
      filter: "auto",
      brightness: 0,
      contrast: 0,
      rotation: 0,
    });
    await channelRef.current.send({
      type: "broadcast",
      event: "scan-frame",
      payload: { dataUrl: compressed },
    });
    setSyncNotice("Sent scan to desktop browser!");
  };

  const handleFileInput = async (files: File[]) => {
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((res, rej) => {
        reader.onload = () => res(String(reader.result));
        reader.onerror = rej;
        reader.readAsDataURL(f);
      });
      await addRawDataUrl(dataUrl);
      if (mobileModeSession && channelRef.current) {
        await sendToDesktop(dataUrl);
      }
    }
  };

  const updateActiveScan = async (
    patch: Partial<Pick<ScanItem, "filter" | "brightness" | "contrast" | "rotation">>
  ) => {
    if (!activeScan) return;
    const nextOpts = {
      filter: patch.filter ?? activeScan.filter,
      brightness: patch.brightness ?? activeScan.brightness,
      contrast: patch.contrast ?? activeScan.contrast,
      rotation: patch.rotation ?? activeScan.rotation,
    };
    const enhanced = await renderEnhancedScanDataUrl(activeScan.rawDataUrl, nextOpts);
    setScans((prev) =>
      prev.map((s) =>
        s.id === activeScan.id ? { ...s, ...nextOpts, enhancedDataUrl: enhanced } : s
      )
    );
  };

  const buildPdf = async () => {
    if (!scans.length) return;
    setProcessing(true);
    setProgress(0);
    try {
      const items: ImageFileItem[] = await Promise.all(
        scans.map(async (s, idx) => {
          const blob = await (await fetch(s.enhancedDataUrl)).blob();
          return {
            id: s.id,
            file: new File([blob], `scan_${idx + 1}.jpg`, { type: "image/jpeg" }),
            previewUrl: s.enhancedDataUrl,
            rotation: 0,
          };
        })
      );
      const pdfBlob = await imagesToPdf(
        items,
        pageSize,
        orientation,
        margin,
        setProgress
      );
      const outName = `scanned_document_${new Date().toISOString().slice(0, 10)}.pdf`;
      downloadBlob(pdfBlob, outName);
      setOutputFile(blobToFile(pdfBlob, outName));
    } catch {
      setError("Failed to generate PDF from scanned pages.");
    } finally {
      setProcessing(false);
    }
  };

  if (error) {
    return (
      <ErrorBox
        message={error}
        onRetry={() => {
          setError("");
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="sticky top-11 z-20 glass border-b border-foreground/10 dark:border-white/10 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-quantum flex items-center gap-2">
              {mobileModeSession ? (
                <>
                  <Smartphone size={15} /> Mobile Scanner Bridge (Session {mobileModeSession})
                </>
              ) : (
                <>Scan to PDF ({scans.length} page{scans.length !== 1 ? "s" : ""})</>
              )}
            </p>
            {syncNotice && (
              <p className="text-[11px] font-mono text-olive-600 dark:text-olive-400">
                {syncNotice}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ToolbarBtn
              variant="secondary"
              onClick={() => (cameraOpen ? stopCamera() : void startCamera())}
            >
              <Camera size={13} /> {cameraOpen ? "Close Camera" : "Open Camera"}
            </ToolbarBtn>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:bg-foreground/[0.08] dark:hover:bg-white/10 cursor-pointer transition-all">
              <Upload size={13} /> Capture / Upload Photos
              <input
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length) void handleFileInput(files);
                  e.target.value = "";
                }}
              />
            </label>
            <ToolbarBtn variant="danger" onClick={onBack}>
              ← Back
            </ToolbarBtn>
            <ToolbarBtn
              variant="primary"
              onClick={buildPdf}
              disabled={!scans.length || processing}
            >
              {processing ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Building…
                </>
              ) : (
                <>
                  <FileCheck2 size={13} /> Create PDF ({scans.length})
                </>
              )}
            </ToolbarBtn>
          </div>
        </div>
      </div>

      {processing && (
        <div className="flex justify-center">
          <ProgressBar pct={progress} label="Compiling scanned PDF" />
        </div>
      )}

      {outputFile && (
        <div className="max-w-7xl mx-auto px-2">
          <ResultBanner
            title="Scanned PDF created"
            subtitle={`${scans.length} enhanced scan(s)`}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="scan-to-pdf"
          />
        </div>
      )}

      {/* Live Camera View */}
      {cameraOpen && (
        <SectionCard title="Live Document Camera">
          <div className="relative rounded-xl overflow-hidden bg-black max-w-2xl mx-auto">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full max-h-[420px] object-contain"
            />
          </div>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <ToolbarBtn
              variant="secondary"
              onClick={() => {
                const next = facingMode === "environment" ? "user" : "environment";
                setFacingMode(next);
                void startCamera(next);
              }}
            >
              <RefreshCw size={13} /> Switch Camera
            </ToolbarBtn>
            <ToolbarBtn variant="primary" onClick={captureFromCamera}>
              <Camera size={13} /> Capture Scan
            </ToolbarBtn>
          </div>
        </SectionCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 px-2">
        {/* Left: Capture & Phone QR Sync + Output settings */}
        <div className="lg:col-span-4 space-y-4">
          {!mobileModeSession && (
            <SectionCard title="Send Scans From Mobile">
              {qrDataUrl && isSupabaseConfigured ? (
                <div className="flex flex-col items-center text-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white border border-foreground/10 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrDataUrl} alt="Scan QR with phone" className="w-36 h-36" />
                  </div>
                  <p className="text-xs text-foreground/65 leading-relaxed">
                    Scan this QR code with your phone camera to snap documents and beam them directly here.
                  </p>
                  <span
                    className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${
                      mobileConnected
                        ? "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/35"
                        : "bg-foreground/[0.04] text-foreground/50 border-foreground/12 dark:border-white/10"
                    }`}
                  >
                    {mobileConnected ? "Phone connected" : `Waiting on session ${sessionId}`}
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 text-xs text-foreground/60">
                  <QrCode size={18} className="text-quantum shrink-0 mt-0.5" />
                  <p>
                    Use <strong>Open Camera</strong> or <strong>Capture / Upload Photos</strong> to scan documents directly from your device camera or photo library.
                  </p>
                </div>
              )}
            </SectionCard>
          )}

          {activeScan && (
            <SectionCard title="Scan Enhancement">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["original", "Original"],
                    ["auto", "Auto Enhance"],
                    ["magic-color", "Magic Color"],
                    ["bw", "B&W Document"],
                    ["grayscale", "Grayscale"],
                  ] as const
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => void updateActiveScan({ filter: preset })}
                    className={`text-xs font-medium py-1.5 px-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeScan.filter === preset
                        ? "bg-quantum/15 border-quantum/45 text-quantum"
                        : "border-foreground/12 dark:border-white/10 text-foreground/70 hover:text-foreground"
                    }`}
                  >
                    <Sparkles size={11} />
                    {label}
                  </button>
                ))}
              </div>

              <RangeSlider
                label="Brightness"
                min={-40}
                max={40}
                value={activeScan.brightness}
                onChange={(v) => void updateActiveScan({ brightness: v })}
              />
              <RangeSlider
                label="Contrast"
                min={-40}
                max={40}
                value={activeScan.contrast}
                onChange={(v) => void updateActiveScan({ contrast: v })}
              />

              <div className="flex items-center gap-2 pt-1">
                <ToolbarBtn
                  variant="secondary"
                  onClick={() =>
                    void updateActiveScan({
                      rotation: ((activeScan.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                    })
                  }
                >
                  <RotateCw size={12} /> Rotate 90°
                </ToolbarBtn>
                <ToolbarBtn
                  variant="danger"
                  onClick={() => {
                    setScans((prev) => prev.filter((s) => s.id !== activeScan.id));
                    setActiveId(null);
                  }}
                >
                  <Trash2 size={12} /> Remove
                </ToolbarBtn>
              </div>
            </SectionCard>
          )}

          <SectionCard title="PDF Page Settings">
            <div className="grid grid-cols-3 gap-2">
              <SelectField
                label="Paper"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as PageSize)}
              >
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
                <option value="legal">Legal</option>
                <option value="fit">Fit Scan</option>
              </SelectField>
              <SelectField
                label="Orient."
                value={orientation}
                disabled={pageSize === "fit"}
                onChange={(e) => setOrientation(e.target.value as Orientation)}
              >
                <option value="auto">Auto</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </SelectField>
              <SelectField
                label="Margin"
                value={margin}
                disabled={pageSize === "fit"}
                onChange={(e) => setMargin(e.target.value as MarginSize)}
              >
                <option value="none">None</option>
                <option value="small">Small</option>
                <option value="big">Large</option>
              </SelectField>
            </div>
          </SectionCard>
        </div>

        {/* Right: Active scan preview & filmstrip */}
        <div className="lg:col-span-8 space-y-4">
          {activeScan ? (
            <SectionCard title="Enhanced Scan Preview">
              <div className="rounded-xl bg-slate-100 dark:bg-black/40 p-3 flex items-center justify-center min-h-[340px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeScan.enhancedDataUrl}
                  alt="Active scan preview"
                  className="max-h-[460px] w-auto object-contain rounded shadow-md"
                />
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 pt-2">
                {scans.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveId(s.id)}
                    className={`relative rounded-lg overflow-hidden border transition-all cursor-pointer ${
                      s.id === activeScan.id
                        ? "border-quantum ring-2 ring-quantum/40"
                        : "border-foreground/12 dark:border-white/10"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={s.enhancedDataUrl}
                      alt={`Scan ${idx + 1}`}
                      className="w-full aspect-[3/4] object-cover"
                    />
                    <span className="absolute top-1 right-1 bg-black/70 text-white text-[9px] font-mono rounded-full w-4 h-4 flex items-center justify-center">
                      {idx + 1}
                    </span>
                  </button>
                ))}
              </div>
            </SectionCard>
          ) : (
            <div className="glass-card p-10 text-center space-y-4 border border-foreground/10 dark:border-white/8">
              <Camera size={40} className="mx-auto text-quantum/70" />
              <h3 className="text-base font-semibold text-foreground/85">
                Capture or upload a document page
              </h3>
              <p className="text-xs text-foreground/50 max-w-md mx-auto leading-relaxed">
                Open your camera, upload photos from your device, or scan the QR code with your phone to send scans directly into this workspace.
              </p>
              <div className="flex justify-center gap-2 flex-wrap">
                <ToolbarBtn variant="primary" onClick={() => void startCamera()}>
                  <Camera size={13} /> Open Camera
                </ToolbarBtn>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.04] dark:bg-white/5 text-foreground/75 hover:text-foreground cursor-pointer">
                  <Upload size={13} /> Choose Photos
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      if (files.length) void handleFileInput(files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
