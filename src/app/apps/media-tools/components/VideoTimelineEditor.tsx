"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Grid,
  Layers,
  Maximize,
  Move,
  Music,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Save,
  Scissors,
  SkipBack,
  SkipForward,
  Sparkles,
  Type,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from "lucide-react";
import {
  ACTIVE_PROJECT_STORAGE_KEY,
  exportProjectAsZip,
  importProjectFromZip,
  loadSavedProject,
  saveProjectToDb,
  type HydratedProject,
} from "../lib/capcutProjectStore";
import {
  applyAudioEffectChain,
  applyMultiBandEq,
  changeAudioPitch,
  changeAudioSpeed,
  decodeAudioFile,
  encodeWav,
  extractWaveformPeaks,
  normalizeAudioBuffer,
  reduceBackgroundNoise,
  removeSilences,
  detectSilences,
  splitVocalsAndStems,
  synthesizeSpeechToWav,
} from "../lib/audioEngine";
import {
  analyzeAutoReframeFocus,
  computeAutoColorCorrection,
  detectAudioBeats,
  detectVideoScenes,
  generateStockPhoto,
  generateStockVideo,
  renderDesignTemplate,
  synthesizeMusicTrack,
  synthesizeSfx,
} from "../lib/capcutAssets";
import {
  computeSpeedRampTiming,
  createDefaultBgRemoval,
  type CapCutVoiceFilter,
} from "../lib/capcutTypes";
import { transcodeVideoWithFfmpeg } from "../lib/ffmpegEngine";
import {
  blobToFile,
  downloadBlob,
  formatTimecode,
  generateDemoAudio,
  generateDemoImage,
  generateDemoVideo,
  stripExtension,
} from "../lib/mediaUtils";
import {
  createCapCutFrameState,
  DEFAULT_VIDEO_COLOR,
  drawCapCutOverlayAndTitles,
  drawCapCutPostEffects,
  drawCapCutVisualFrame,
  extractVideoThumbnails,
  probeVideoFile,
  renderCapCutProject,
  renderReverseOrBoomerangVideo,
  type CapCutAudioTrack,
  type CapCutGlobalFilter,
  type CapCutOverlayItem,
  type CapCutVisualClip,
  type VideoTitleOverlay,
} from "../lib/videoEngine";
import {
  CapCutInspector,
  type InspectorTab,
} from "./capcut/CapCutInspector";
import {
  CapCutLibraryPanel,
  type BinAsset,
  type DragAssetPayload,
} from "./capcut/CapCutLibraryPanel";
import {
  CapCutTimeline,
  type TimelineClipLayoutItem,
} from "./capcut/CapCutTimeline";
import {
  DEFAULT_STUDIO_PREFS,
  type MonitorGuideMode,
  type StudioPreferences,
} from "../lib/studioPreferences";
import {
  ErrorBox,
  MediaResultBanner,
  ProgressBar,
  SectionCard,
  ToolbarBtn,
  useInitialFile,
  useInitialFiles,
  type CommonMediaToolProps,
} from "./SharedUI";

const ASPECT_OPTIONS: Record<string, { label: string; w: number; h: number }> = {
  "16:9": { label: "16:9", w: 1280, h: 720 },
  "9:16": { label: "9:16", w: 720, h: 1280 },
  "1:1": { label: "1:1", w: 960, h: 960 },
  "4:5": { label: "4:5", w: 864, h: 1080 },
  "21:9": { label: "21:9", w: 1440, h: 616 },
};

interface ProjectSnapshot {
  clips: CapCutVisualClip[];
  audioTracks: CapCutAudioTrack[];
  overlays: CapCutOverlayItem[];
  titles: VideoTitleOverlay[];
}

export interface VideoTimelineEditorProps extends CommonMediaToolProps {
  loadProjectId?: string | null;
  onProjectLoaded?: () => void;
  onProjectsChanged?: () => void;
  newProjectNonce?: number;
}

export function VideoTimelineEditor({
  toolId,
  initialFile,
  initialFiles,
  onHandoff,
  studioPrefs,
  onUpdateStudioPrefs,
  onNotify,
  initialAspect,
  isActive = true,
  onRegisterSessionFiles,
  onOpenProjects,
  loadProjectId,
  onProjectLoaded,
  onProjectsChanged,
  newProjectNonce = 0,
}: VideoTimelineEditorProps) {
  const [localPrefs, setLocalPrefs] = useState<StudioPreferences>(DEFAULT_STUDIO_PREFS);
  const prefs = studioPrefs ?? localPrefs;
  const updatePrefs = useCallback(
    (patch: Partial<StudioPreferences>) => {
      if (onUpdateStudioPrefs) {
        onUpdateStudioPrefs(patch);
      } else {
        setLocalPrefs((p) => ({ ...p, ...patch }));
      }
    },
    [onUpdateStudioPrefs]
  );

  const [binAssets, setBinAssets] = useState<BinAsset[]>([]);

  const [clips, setClips] = useState<CapCutVisualClip[]>([]);
  const [audioTracks, setAudioTracks] = useState<CapCutAudioTrack[]>([]);
  const [overlays, setOverlays] = useState<CapCutOverlayItem[]>([]);
  const [titles, setTitles] = useState<VideoTitleOverlay[]>([]);

  const [historyPast, setHistoryPast] = useState<ProjectSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<ProjectSnapshot[]>([]);

  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedAudioId, setSelectedAudioId] = useState<string | null>(null);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [selectedTitleIdx, setSelectedTitleIdx] = useState<number>(0);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("edit");

  const [globalFilter, setGlobalFilter] = useState<CapCutGlobalFilter>({
    enabled: false,
    filterPreset: "none",
    colorAdjust: { ...DEFAULT_VIDEO_COLOR },
    vignette: 0,
    grain: 0,
    vhs: false,
    glitch: 0,
    blur: 0,
  });
  const [filterScope, setFilterScope] = useState<"clip" | "global">("clip");
  const [copiedClipStyle, setCopiedClipStyle] = useState<Partial<CapCutVisualClip> | null>(null);
  const [bypassEffects, setBypassEffects] = useState(false);
  const [trackHidden, setTrackHidden] = useState<{
    O1: boolean;
    T1: boolean;
    A1Muted: boolean;
  }>({ O1: false, T1: false, A1Muted: false });

  const [aspectKey, setAspectKey] = useState<string>(initialAspect ?? prefs.defaultAspect);
  const [resScale, setResScale] = useState<"1080p" | "720p" | "480p">("720p");
  const [exportFps, setExportFps] = useState<24 | 30 | 60>(prefs.defaultFps);
  const [exportFmt, setExportFmt] = useState<"fast" | "mp4">(prefs.defaultExportFmt);
  const [monitorWhileExporting, setMonitorWhileExporting] = useState(true);
  const [previewRate, setPreviewRate] = useState<0.5 | 1 | 1.5 | 2>(1);

  const [projectId, setProjectId] = useState<string>(() => `proj-${Date.now()}`);
  const [projectName, setProjectName] = useState("Untitled Project");
  const [projectCreatedAt, setProjectCreatedAt] = useState<number>(() => Date.now());
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [startedEmpty, setStartedEmpty] = useState(false);

  const [overlayLayerCount, setOverlayLayerCount] = useState(2);
  const [textLayerCount, setTextLayerCount] = useState(1);
  const [audioLayerCount, setAudioLayerCount] = useState(2);
  const [hiddenOverlayLayers, setHiddenOverlayLayers] = useState<number[]>([]);
  const [hiddenTextLayers, setHiddenTextLayers] = useState<number[]>([]);
  const [mutedAudioLayers, setMutedAudioLayers] = useState<number[]>([]);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "media" | InspectorTab>("none");
  const [customAspectDims, setCustomAspectDims] = useState<{ w: number; h: number } | null>(null);
  const [canvasBgColor, setCanvasBgColor] = useState<string>(prefs.defaultBgColor || "#050714");
  const [mediaReadyTick, setMediaReadyTick] = useState(0);
  const [mediaDimsMap, setMediaDimsMap] = useState<Record<string, { w: number; h: number }>>({});
  const [isXlDesktop, setIsXlDesktop] = useState(false);
  const monitorStageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [masterVolume, setMasterVolume] = useState(100);
  const [masterMuted, setMasterMuted] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [snapToBeats, setSnapToBeats] = useState(true);
  const [eyedropperActive, setEyedropperActive] = useState(false);

  const [reverseBusy, setReverseBusy] = useState(false);
  const [sceneBusy, setSceneBusy] = useState(false);
  const [audioBusy, setAudioBusy] = useState<string | null>(null);

  const [exportPct, setExportPct] = useState<number | null>(null);
  const [exportPhase, setExportPhase] = useState("Mixing audio & compositing timeline");
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const workspaceRowRef = useRef<HTMLDivElement | null>(null);
  const editorRootRef = useRef<HTMLDivElement | null>(null);
  const [activeSplitDrag, setActiveSplitDrag] = useState<
    "library" | "inspector" | "timeline" | null
  >(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameStateRef = useRef(createCapCutFrameState());
  const videoPoolRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const pipVideoPoolRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const imagePoolRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioPoolRef = useRef<Map<string, { el: HTMLAudioElement; url: string }>>(new Map());
  const binUrlsRef = useRef<string[]>([]);

  const [canvasDragTarget, setCanvasDragTarget] = useState<
    | {
        kind: "overlay" | "title";
        key: string;
        mode: "move" | "resize" | "scaleX" | "scaleY";
        startDist?: number;
        startScale?: number;
        startScaleX?: number;
        startScaleY?: number;
        startClientX?: number;
        startClientY?: number;
        boxW?: number;
        boxH?: number;
      }
    | null
  >(null);

  // Track responsive xl (>=1280px) breakpoint safely for desktop pane splitters
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1280px)");
    const t = window.setTimeout(() => setIsXlDesktop(mq.matches), 0);
    const onChange = (e: MediaQueryListEvent) => setIsXlDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => {
      window.clearTimeout(t);
      mq.removeEventListener("change", onChange);
    };
  }, []);

  useEffect(() => {
    if (!initialAspect) return;
    const t = window.setTimeout(() => setAspectKey(initialAspect), 0);
    return () => window.clearTimeout(t);
  }, [initialAspect]);

  // Drag-resize Library, Inspector & Timeline pane splitters cleanly with cursor lock
  useEffect(() => {
    if (!activeSplitDrag) return;
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = activeSplitDrag === "timeline" ? "row-resize" : "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (e: PointerEvent) => {
      if (activeSplitDrag === "timeline" && editorRootRef.current) {
        const rect = editorRootRef.current.getBoundingClientRect();
        const nextH = Math.max(180, Math.min(460, Math.round(rect.bottom - e.clientY)));
        updatePrefs({ timelineHeightPx: nextH });
      } else if (workspaceRowRef.current) {
        const rect = workspaceRowRef.current.getBoundingClientRect();
        if (activeSplitDrag === "library") {
          const pct = Math.max(
            14,
            Math.min(42, Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100))
          );
          updatePrefs({ libraryWidthPct: pct });
        } else {
          const pct = Math.max(
            16,
            Math.min(46, Math.round(((rect.right - e.clientX) / Math.max(1, rect.width)) * 100))
          );
          updatePrefs({ inspectorWidthPct: pct });
        }
      }
    };
    const onUp = () => setActiveSplitDrag(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [activeSplitDrag, updatePrefs]);

  const projectDims = useMemo(() => {
    const base =
      aspectKey === "original" && customAspectDims
        ? { label: "Fit Media", w: customAspectDims.w, h: customAspectDims.h }
        : ASPECT_OPTIONS[aspectKey] ?? ASPECT_OPTIONS["16:9"];
    const mul = resScale === "1080p" ? 1.5 : resScale === "480p" ? 0.667 : 1;
    return {
      w: Math.max(240, Math.round((base.w * mul) / 2) * 2),
      h: Math.max(240, Math.round((base.h * mul) / 2) * 2),
    };
  }, [aspectKey, customAspectDims, resScale]);

  const fittedPreviewBox = useMemo(() => {
    if (stageSize.w <= 8 || stageSize.h <= 8) return null;
    const scale = Math.min(
      stageSize.w / Math.max(1, projectDims.w),
      stageSize.h / Math.max(1, projectDims.h)
    );
    return {
      width: Math.max(40, Math.floor(projectDims.w * scale)),
      height: Math.max(40, Math.floor(projectDims.h * scale)),
    };
  }, [stageSize.w, stageSize.h, projectDims.w, projectDims.h]);

  const recordUndoSnapshot = useCallback(() => {
    setHistoryPast((prev) => [
      ...prev.slice(-24),
      { clips, audioTracks, overlays, titles },
    ]);
    setHistoryFuture([]);
  }, [clips, audioTracks, overlays, titles]);

  const handleUndo = useCallback(() => {
    setHistoryPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setHistoryFuture((f) => [{ clips, audioTracks, overlays, titles }, ...f.slice(0, 24)]);
      setClips(last.clips);
      setAudioTracks(last.audioTracks);
      setOverlays(last.overlays);
      setTitles(last.titles);
      return prev.slice(0, -1);
    });
  }, [clips, audioTracks, overlays, titles]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setHistoryPast((p) => [...p.slice(-24), { clips, audioTracks, overlays, titles }]);
      setClips(next.clips);
      setAudioTracks(next.audioTracks);
      setOverlays(next.overlays);
      setTitles(next.titles);
      return prev.slice(1);
    });
  }, [clips, audioTracks, overlays, titles]);

  const makeClipFromAsset = (asset: BinAsset): CapCutVisualClip => ({
    id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: asset.kind === "image" ? "image" : "video",
    file: asset.file,
    name: asset.name,
    trimStartSec: 0,
    trimEndSec: asset.durationSec,
    durationSec: asset.kind === "image" ? 3.5 : asset.durationSec,
    speed: 1,
    volume: 1,
    muted: false,
    rotateDeg: 0,
    flipH: false,
    flipV: false,
    fitMode: "contain",
    kenBurns: asset.kind === "image" ? "zoom-in" : "none",
    filterPreset: "none",
    colorAdjust: { ...DEFAULT_VIDEO_COLOR },
    vignette: 0,
    grain: 0,
    vhs: false,
    glitch: 0,
    blur: 0,
    transition: "cross-dissolve",
    transitionDurSec: 0.5,
  });

  const makeAudioTrack = useCallback(
    (file: File, name: string, durationSec: number, startAt: number, peaks?: number[], beatsSec?: number[], bpm?: number): CapCutAudioTrack => {
      const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const url = URL.createObjectURL(file);
      const aEl = new Audio(url);
      aEl.preload = "auto";
      audioPoolRef.current.set(id, { el: aEl, url });
      return {
        id,
        file,
        name,
        startSec: Number(Math.max(0, startAt).toFixed(2)),
        trimStartSec: 0,
        durationSec,
        volume: 0.85,
        muted: false,
        fadeInSec: 0.25,
        fadeOutSec: 0.45,
        loop: false,
        speed: 1,
        pitchSemitones: 0,
        peaks,
        beatsSec,
        bpm,
        sourceDurationSec: durationSec,
      };
    },
    []
  );

  const ensureVideoLoaded = useCallback((file: File): string => {
    const key = file.name + file.size;
    if (!videoPoolRef.current.has(key)) {
      const url = URL.createObjectURL(file);
      binUrlsRef.current.push(url);
      const vEl = document.createElement("video");
      vEl.playsInline = true;
      vEl.preload = "auto";
      vEl.addEventListener(
        "loadeddata",
        () => {
          if (vEl.videoWidth > 0 && vEl.videoHeight > 0) {
            setMediaDimsMap((prev) => ({
              ...prev,
              [key]: { w: vEl.videoWidth, h: vEl.videoHeight },
            }));
          }
          setMediaReadyTick((n) => n + 1);
        },
        { once: true }
      );
      vEl.src = url;
      videoPoolRef.current.set(key, vEl);
    }
    return key;
  }, []);

  const registerPipOverlayVideo = useCallback((overlayId: string, file: File) => {
    const url = URL.createObjectURL(file);
    binUrlsRef.current.push(url);
    const vEl = document.createElement("video");
    vEl.playsInline = true;
    vEl.preload = "auto";
    vEl.addEventListener(
      "loadeddata",
      () => {
        if (vEl.videoWidth > 0 && vEl.videoHeight > 0) {
          setMediaDimsMap((prev) => ({
            ...prev,
            [file.name + file.size]: { w: vEl.videoWidth, h: vEl.videoHeight },
          }));
        }
        setMediaReadyTick((n) => n + 1);
      },
      { once: true }
    );
    vEl.src = url;
    pipVideoPoolRef.current.set(overlayId, vEl);
  }, []);

  const ingestFiles = useCallback(
    async (
      incoming: File[],
      autoAddToTimeline = true,
      targetOverride?: { track?: "V1" | "O1" | "A1"; dropSec?: number; layer?: number }
    ) => {
      setError(null);
      if (incoming.length > 0) {
        onRegisterSessionFiles?.(incoming);
      }
      const addedAssets: BinAsset[] = [];
      const newClips: CapCutVisualClip[] = [];
      const newAudios: CapCutAudioTrack[] = [];
      const newOverlays: CapCutOverlayItem[] = [];

      for (const f of incoming) {
        const mime = (f.type || "").toLowerCase();
        const lower = f.name.toLowerCase();
        const isAudio =
          mime.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(lower);
        const isImage =
          mime.startsWith("image/") || /\.(png|jpe?g|webp|avif|gif|bmp)$/i.test(lower);

        const url = URL.createObjectURL(f);
        binUrlsRef.current.push(url);

        try {
          if (isAudio) {
            const buf = await decodeAudioFile(f);
            const peaks = Array.from(extractWaveformPeaks(buf, 48));
            const beats = detectAudioBeats(buf);
            const asset: BinAsset = {
              id: `bin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: "audio",
              file: f,
              name: f.name,
              url,
              durationSec: buf.duration || 4,
            };
            addedAssets.push(asset);
            if (autoAddToTimeline || targetOverride?.track === "A1") {
              newAudios.push(
                makeAudioTrack(
                  f,
                  f.name,
                  buf.duration || 4,
                  targetOverride?.dropSec ?? 0,
                  peaks,
                  beats.beatsSec,
                  beats.bpm
                )
              );
            }
          } else if (isImage) {
            const img = new Image();
            await new Promise<void>((res, rej) => {
              img.onload = () => res();
              img.onerror = () => rej(new Error(`Invalid image: ${f.name}`));
              img.src = url;
            });
            const asset: BinAsset = {
              id: `bin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: "image",
              file: f,
              name: f.name,
              url,
              durationSec: 3.5,
            };
            addedAssets.push(asset);
            imagePoolRef.current.set(f.name + f.size, img);
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              setMediaDimsMap((prev) => ({
                ...prev,
                [f.name + f.size]: { w: img.naturalWidth, h: img.naturalHeight },
              }));
            }

            if (targetOverride?.track === "O1") {
              const s = targetOverride.dropSec ?? 0;
              const emptyV1 = clips.length === 0;
              newOverlays.push({
                id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                kind: "image",
                name: f.name,
                file: f,
                startSec: s,
                endSec: Number((s + 3.5).toFixed(1)),
                x: emptyV1 ? 0.5 : 0.78,
                y: emptyV1 ? 0.5 : 0.24,
                scale: emptyV1 ? 0.95 : 0.26,
                opacity: 1,
                borderRadius: emptyV1 ? 0 : 8,
                layer: targetOverride.layer ?? 0,
                trimStartSec: 0,
              });
            } else if (autoAddToTimeline) {
              newClips.push(makeClipFromAsset(asset));
            }
          } else {
            const meta = await probeVideoFile(f);
            const asset: BinAsset = {
              id: `bin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: "video",
              file: f,
              name: f.name,
              url,
              durationSec: meta.duration,
            };
            addedAssets.push(asset);
            ensureVideoLoaded(f);

            if (targetOverride?.track === "O1") {
              const s = targetOverride.dropSec ?? 0;
              const emptyV1 = clips.length === 0;
              const ovId = `ov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
              registerPipOverlayVideo(ovId, f);
              newOverlays.push({
                id: ovId,
                kind: "video",
                name: f.name,
                file: f,
                startSec: s,
                endSec: Number((s + Math.min(8, meta.duration)).toFixed(1)),
                x: emptyV1 ? 0.5 : 0.78,
                y: emptyV1 ? 0.5 : 0.72,
                scale: emptyV1 ? 0.95 : 0.28,
                opacity: 1,
                volume: 0.8,
                muted: false,
                borderRadius: emptyV1 ? 0 : 12,
                layer: targetOverride.layer ?? 0,
                trimStartSec: 0,
                sourceDurationSec: meta.duration,
              });
            } else if (autoAddToTimeline) {
              newClips.push(makeClipFromAsset(asset));
            }
          }
        } catch (e) {
          setError(e instanceof Error ? e.message : `Could not import ${f.name}`);
        }
      }

      if (addedAssets.length) setBinAssets((prev) => [...prev, ...addedAssets]);
      if (newClips.length) {
        setClips((prev) => [...prev, ...newClips]);
        setSelectedClipId((curr) => curr ?? newClips[0].id);
      }
      if (newAudios.length) {
        const laneedAudios = newAudios.map((a) => ({
          ...a,
          lane: targetOverride?.layer ?? a.lane ?? 0,
        }));
        setAudioTracks((prev) => [...prev, ...laneedAudios]);
        setSelectedAudioId((curr) => curr ?? laneedAudios[0].id);
      }
      if (newOverlays.length) {
        setOverlays((prev) => [...prev, ...newOverlays]);
        setSelectedOverlayId(newOverlays[0].id);
      }
    },
    [clips.length, ensureVideoLoaded, makeAudioTrack, onRegisterSessionFiles, registerPipOverlayVideo]
  );

  useInitialFile(initialFile, (f) => ingestFiles([f], true));
  useInitialFiles(initialFiles, (fs) => ingestFiles(fs, true));

  // Unmount cleanup
  useEffect(() => {
    const binUrls = binUrlsRef.current;
    const audioPool = audioPoolRef.current;
    const pipPool = pipVideoPoolRef.current;
    const vidPool = videoPoolRef.current;
    return () => {
      vidPool.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      pipPool.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      audioPool.forEach((a) => {
        a.el.pause();
        a.el.removeAttribute("src");
        URL.revokeObjectURL(a.url);
      });
      binUrls.forEach((u) => URL.revokeObjectURL(u));
      binUrls.length = 0;
    };
  }, []);

  const hasAnyMedia =
    clips.length > 0 || overlays.length > 0 || titles.length > 0 || audioTracks.length > 0;
  const inWorkspace = startedEmpty || binAssets.length > 0 || hasAnyMedia;

  // Measure Monitor stage container so Preview Canvas always fits pixel-exact without overflow
  useEffect(() => {
    const el = monitorStageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      setStageSize((prev) =>
        Math.abs(prev.w - w) < 2 && Math.abs(prev.h - h) < 2 ? prev : { w, h }
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [inWorkspace]);

  const handleFitMediaAspect = () => {
    let nw = 0;
    let nh = 0;
    if (selectedClip) {
      const key = selectedClip.file.name + selectedClip.file.size;
      const v = videoPoolRef.current.get(key);
      const img = imagePoolRef.current.get(key);
      if (v && v.videoWidth > 0) {
        nw = v.videoWidth;
        nh = v.videoHeight;
      } else if (img && img.naturalWidth > 0) {
        nw = img.naturalWidth;
        nh = img.naturalHeight;
      }
    } else if (selectedOverlay && selectedOverlay.file) {
      const pv = pipVideoPoolRef.current.get(selectedOverlay.id);
      const img = imagePoolRef.current.get(selectedOverlay.file.name + selectedOverlay.file.size);
      if (pv && pv.videoWidth > 0) {
        nw = pv.videoWidth;
        nh = pv.videoHeight;
      } else if (img && img.naturalWidth > 0) {
        nw = img.naturalWidth;
        nh = img.naturalHeight;
      }
    }
    if (nw > 0 && nh > 0) {
      const scale = 1280 / Math.max(nw, nh);
      const fw = Math.max(320, Math.round((nw * scale) / 2) * 2);
      const fh = Math.max(320, Math.round((nh * scale) / 2) * 2);
      setCustomAspectDims({ w: fw, h: fh });
      setAspectKey("original");
      onNotify?.(`Preview fitted to source media (${nw}×${nh})`);
    } else {
      onNotify?.("Select a loaded image or video to match its natural size");
    }
  };

  // Pause active playback cleanly whenever user switches away to another tool while this stays mounted
  useEffect(() => {
    if (isActive) return;
    videoPoolRef.current.forEach((v) => v.pause());
    pipVideoPoolRef.current.forEach((v) => v.pause());
    audioPoolRef.current.forEach((a) => a.el.pause());
    const t = window.setTimeout(() => setIsPlaying(false), 0);
    return () => window.clearTimeout(t);
  }, [isActive]);

  // Compute speed-ramp-aware timeline layout
  const timelineLayout = useMemo(() => {
    let cursor = 0;
    const mapped: TimelineClipLayoutItem[] = clips.map((c) => {
      const span =
        c.kind === "image"
          ? Math.max(0.3, c.durationSec)
          : computeSpeedRampTiming(Math.max(0.2, c.trimEndSec - c.trimStartSec), c.speed, c.speedCurve)
              .effectiveDuration;
      const start = cursor;
      cursor += span;
      return { clip: c, span, start, end: cursor };
    });
    const maxAudioEnd = audioTracks.reduce(
      (mx, a) => Math.max(mx, a.startSec + a.durationSec / Math.max(0.5, a.speed ?? 1)),
      0
    );
    const maxOverlayEnd = overlays.reduce((mx, o) => Math.max(mx, o.endSec), 0);
    const maxTitleEnd = titles.reduce((mx, t) => Math.max(mx, t.endSec), 0);
    const totalDuration = Math.max(
      0.5,
      cursor,
      maxOverlayEnd,
      maxTitleEnd,
      maxAudioEnd
    );
    return { items: mapped, videoDuration: cursor, totalDuration };
  }, [clips, audioTracks, overlays, titles]);

  const activeLayoutItem = useMemo(() => {
    return (
      timelineLayout.items.find((it) => playheadSec >= it.start && playheadSec < it.end) ??
      timelineLayout.items[timelineLayout.items.length - 1]
    );
  }, [timelineLayout.items, playheadSec]);

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? clips[0] ?? null;
  const selectedLayoutItem =
    timelineLayout.items.find((it) => it.clip.id === selectedClip?.id) ?? activeLayoutItem;
  const selectedAudio =
    audioTracks.find((a) => a.id === selectedAudioId) ?? audioTracks[0] ?? null;
  const selectedOverlay =
    overlays.find((o) => o.id === selectedOverlayId) ?? overlays[0] ?? null;

  const beatMarkers = useMemo(() => {
    const all: number[] = [];
    for (const a of audioTracks) {
      for (const b of a.beatsSec ?? []) {
        const abs = a.startSec + b / Math.max(0.5, a.speed ?? 1);
        if (abs >= 0 && abs <= timelineLayout.totalDuration) all.push(abs);
      }
    }
    return Array.from(new Set(all.map((x) => Number(x.toFixed(2))))).sort((a, b) => a - b);
  }, [audioTracks, timelineLayout.totalDuration]);

  const updateSelectedClip = (patch: Partial<CapCutVisualClip>) => {
    if (!selectedClip) return;
    setClips((prev) =>
      prev.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c))
    );
  };

  const renderPreviewFrame = useCallback(
    (tSec: number) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      canvas.width = projectDims.w;
      canvas.height = projectDims.h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.fillStyle = canvasBgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const item =
        tSec < timelineLayout.videoDuration
          ? timelineLayout.items.find((it) => tSec >= it.start && tSec < it.end) ??
            timelineLayout.items[timelineLayout.items.length - 1]
          : undefined;
      const key = item ? item.clip.file.name + item.clip.file.size : "";
      const source = item
        ? item.clip.kind === "image"
          ? imagePoolRef.current.get(key)
          : videoPoolRef.current.get(key)
        : undefined;

      if (item && source) {
        const srcW =
          source instanceof HTMLVideoElement
            ? source.videoWidth || canvas.width
            : source.naturalWidth || canvas.width;
        const srcH =
          source instanceof HTMLVideoElement
            ? source.videoHeight || canvas.height
            : source.naturalHeight || canvas.height;
        const normProgress = Math.max(0, Math.min(1, (tSec - item.start) / item.span));

        const previewClip = bypassEffects
          ? {
              ...item.clip,
              filterPreset: "none",
              colorAdjust: DEFAULT_VIDEO_COLOR,
              lutPreset: "none" as const,
              colorWheels: undefined,
              toneCurve: undefined,
              vignette: 0,
              grain: 0,
              vhs: false,
              glitch: 0,
              blur: 0,
              visualEffect: "none" as const,
            }
          : item.clip;

        drawCapCutVisualFrame(
          ctx,
          source,
          srcW,
          srcH,
          canvas.width,
          canvas.height,
          previewClip,
          normProgress,
          canvasBgColor,
          bypassEffects ? undefined : globalFilter,
          frameStateRef.current
        );

        if (!bypassEffects) {
          const gf = globalFilter.enabled ? globalFilter : null;
          drawCapCutPostEffects(
            ctx,
            canvas.width,
            canvas.height,
            tSec,
            Math.max(item.clip.vignette, gf?.vignette ?? 0),
            Math.max(item.clip.grain, gf?.grain ?? 0),
            item.clip.vhs || Boolean(gf?.vhs),
            Math.max(item.clip.glitch, gf?.glitch ?? 0),
            gf?.visualEffect && gf.visualEffect !== "none" ? gf.visualEffect : item.clip.visualEffect,
            gf?.visualEffect && gf.visualEffect !== "none"
              ? gf.visualEffectIntensity ?? 0.75
              : item.clip.visualEffectIntensity ?? 0.75,
            frameStateRef.current,
            beatMarkers
          );
        }
      } else if (!bypassEffects && globalFilter.enabled) {
        drawCapCutPostEffects(
          ctx,
          canvas.width,
          canvas.height,
          tSec,
          globalFilter.vignette ?? 0,
          globalFilter.grain ?? 0,
          Boolean(globalFilter.vhs),
          globalFilter.glitch ?? 0,
          globalFilter.visualEffect ?? "none",
          globalFilter.visualEffectIntensity ?? 0.75,
          frameStateRef.current,
          beatMarkers
        );
      }

      const resolvedOverlays = overlays
        .filter((ov) => {
          const lay = ov.layer ?? 0;
          return lay === 0 ? !trackHidden.O1 : !hiddenOverlayLayers.includes(lay);
        })
        .map((ov) => ({
          item: ov,
          img:
            ov.file && (ov.kind === "image" || ov.kind === "banner")
              ? imagePoolRef.current.get(ov.file.name + ov.file.size)
              : undefined,
          video: ov.kind === "video" ? pipVideoPoolRef.current.get(ov.id) : undefined,
        }));
      const visibleTitles = titles.filter((t) => {
        const lay = t.layer ?? 0;
        return lay === 0 ? !trackHidden.T1 : !hiddenTextLayers.includes(lay);
      });
      drawCapCutOverlayAndTitles(
        ctx,
        canvas.width,
        canvas.height,
        tSec,
        resolvedOverlays,
        visibleTitles,
        frameStateRef.current
      );
    },
    [
      projectDims.w,
      projectDims.h,
      canvasBgColor,
      timelineLayout.items,
      timelineLayout.videoDuration,
      globalFilter,
      overlays,
      titles,
      beatMarkers,
      bypassEffects,
      trackHidden.O1,
      trackHidden.T1,
      hiddenOverlayLayers,
      hiddenTextLayers,
    ]
  );

  // Scrubbing / paused frame sync
  useEffect(() => {
    if (isPlaying) return;
    videoPoolRef.current.forEach((v) => {
      if (!v.paused) v.pause();
    });
    pipVideoPoolRef.current.forEach((v) => {
      if (!v.paused) v.pause();
    });
    audioPoolRef.current.forEach((a) => {
      if (!a.el.paused) a.el.pause();
    });

    if (activeLayoutItem && activeLayoutItem.clip.kind === "video") {
      const key = activeLayoutItem.clip.file.name + activeLayoutItem.clip.file.size;
      const v = videoPoolRef.current.get(key);
      if (v) {
        const rawSpan = Math.max(0.2, activeLayoutItem.clip.trimEndSec - activeLayoutItem.clip.trimStartSec);
        const timing = computeSpeedRampTiming(
          rawSpan,
          activeLayoutItem.clip.speed,
          activeLayoutItem.clip.speedCurve
        );
        const localT =
          activeLayoutItem.clip.trimStartSec +
          timing.sourceOffsetForElapsed(Math.max(0, playheadSec - activeLayoutItem.start));
        if (Math.abs(v.currentTime - localT) > 0.08) {
          const onS = () => {
            v.removeEventListener("seeked", onS);
            renderPreviewFrame(playheadSec);
          };
          v.addEventListener("seeked", onS, { once: true });
          v.currentTime = Math.max(0, Math.min(v.duration || 10, localT));
        }
      }
    }

    for (const ov of overlays) {
      if (ov.kind === "video") {
        const pv = pipVideoPoolRef.current.get(ov.id);
        if (pv && playheadSec >= ov.startSec && playheadSec <= ov.endSec) {
          const lt = (ov.trimStartSec ?? 0) + Math.max(0, playheadSec - ov.startSec);
          if (Math.abs(pv.currentTime - lt) > 0.12) {
            const onS = () => {
              pv.removeEventListener("seeked", onS);
              renderPreviewFrame(playheadSec);
            };
            pv.addEventListener("seeked", onS, { once: true });
            pv.currentTime = Math.min(pv.duration || 10, lt);
          }
        }
      }
    }

    renderPreviewFrame(playheadSec);
  }, [playheadSec, isPlaying, activeLayoutItem, overlays, mediaReadyTick, renderPreviewFrame]);

  // Audible real-time playback loop (works even when V1 is empty and only upper O1/T1/A1 tracks exist)
  useEffect(() => {
    if (!isPlaying || !hasAnyMedia) return;
    let raf = 0;
    let lastPerf = performance.now();
    let currentTime = playheadSec >= timelineLayout.totalDuration - 0.05 ? 0 : playheadSec;
    let lastVideoKey = "";

    const masterGainMul = masterMuted ? 0 : masterVolume / 100;
    const videoPool = videoPoolRef.current;
    const pipPool = pipVideoPoolRef.current;
    const audioPool = audioPoolRef.current;
    const anySolo = audioTracks.some((t) => Boolean(t.solo));

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastPerf) / 1000) * previewRate;
      lastPerf = now;
      currentTime += dt;

      if (currentTime >= timelineLayout.totalDuration) {
        if (prefs.loopPlayback) {
          currentTime = 0;
          lastVideoKey = "";
          videoPool.forEach((v) => v.pause());
          pipPool.forEach((v) => v.pause());
          audioPool.forEach((a) => {
            a.el.pause();
            a.el.currentTime = 0;
          });
        } else {
          setIsPlaying(false);
          setPlayheadSec(0);
          videoPool.forEach((v) => v.pause());
          pipPool.forEach((v) => v.pause());
          audioPool.forEach((a) => a.el.pause());
          return;
        }
      }

      const item =
        currentTime < timelineLayout.videoDuration
          ? timelineLayout.items.find((it) => currentTime >= it.start && currentTime < it.end) ??
            timelineLayout.items[timelineLayout.items.length - 1]
          : undefined;
      const activeKey =
        item && item.clip.kind === "video"
          ? item.clip.file.name + item.clip.file.size
          : "";

      if (activeKey !== lastVideoKey) {
        if (lastVideoKey) videoPool.get(lastVideoKey)?.pause();
        lastVideoKey = activeKey;
        if (item && activeKey) {
          const v = videoPool.get(activeKey);
          if (v) {
            const timing = computeSpeedRampTiming(
              Math.max(0.2, item.clip.trimEndSec - item.clip.trimStartSec),
              item.clip.speed,
              item.clip.speedCurve
            );
            const elapsed = Math.max(0, currentTime - item.start);
            v.currentTime = Math.max(
              0,
              Math.min(v.duration || 10, item.clip.trimStartSec + timing.sourceOffsetForElapsed(elapsed))
            );
            v.playbackRate = Math.max(0.25, Math.min(4, timing.speedAtElapsed(elapsed) * previewRate));
            v.muted = item.clip.muted || masterMuted;
            v.volume = Math.min(1, item.clip.volume * masterGainMul);
            void v.play().catch(() => {});
          }
        }
      } else if (item && activeKey) {
        const v = videoPool.get(activeKey);
        if (v) {
          const timing = computeSpeedRampTiming(
            Math.max(0.2, item.clip.trimEndSec - item.clip.trimStartSec),
            item.clip.speed,
            item.clip.speedCurve
          );
          const curSpeed = timing.speedAtElapsed(Math.max(0, currentTime - item.start)) * previewRate;
          if (Math.abs(v.playbackRate - curSpeed) > 0.05) {
            v.playbackRate = Math.max(0.25, Math.min(4, curSpeed));
          }
          v.muted = item.clip.muted || masterMuted;
          v.volume = Math.min(1, item.clip.volume * masterGainMul);
        }
      }

      // Sync active Video PiP overlays
      for (const ov of overlays) {
        if (ov.kind !== "video") continue;
        const pv = pipPool.get(ov.id);
        if (!pv) continue;
        const inside = currentTime >= ov.startSec && currentTime <= ov.endSec;
        if (inside) {
          pv.muted = Boolean(ov.muted) || masterMuted;
          pv.volume = Math.min(1, (ov.volume ?? 0.8) * masterGainMul);
          if (pv.paused) {
            pv.currentTime = Math.max(0, (ov.trimStartSec ?? 0) + (currentTime - ov.startSec));
            void pv.play().catch(() => {});
          }
        } else if (!pv.paused) {
          pv.pause();
        }
      }

      // Sync A1..An multi-track audio
      for (const tr of audioTracks) {
        const entry = audioPool.get(tr.id);
        if (!entry) continue;
        const aEl = entry.el;
        const lane = tr.lane ?? 0;
        const laneMuted = lane === 0 ? trackHidden.A1Muted : mutedAudioLayers.includes(lane);
        const rate = Math.max(0.5, Math.min(2, tr.speed ?? 1));
        const endAt = tr.startSec + tr.durationSec / rate;
        const inside =
          !tr.muted &&
          !laneMuted &&
          !masterMuted &&
          (!anySolo || Boolean(tr.solo)) &&
          currentTime >= tr.startSec &&
          currentTime < endAt;
        if (inside) {
          aEl.volume = Math.min(1, tr.volume * masterGainMul);
          aEl.playbackRate = Math.max(0.5, Math.min(2.5, rate * previewRate));
          const expected = tr.trimStartSec + (currentTime - tr.startSec) * rate;
          if (aEl.paused) {
            aEl.currentTime = Math.max(0, expected);
            void aEl.play().catch(() => {});
          } else if (Math.abs(aEl.currentTime - expected) > 0.35) {
            aEl.currentTime = Math.max(0, expected);
          }
        } else if (!aEl.paused) {
          aEl.pause();
        }
      }

      renderPreviewFrame(currentTime);
      setPlayheadSec(currentTime);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      videoPool.forEach((v) => v.pause());
      pipPool.forEach((v) => v.pause());
      audioPool.forEach((a) => a.el.pause());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, timelineLayout.totalDuration, masterMuted, masterVolume, audioTracks, overlays, previewRate, prefs.loopPlayback, trackHidden.A1Muted]);

  const splitAtPlayhead = useCallback(() => {
    const item = activeLayoutItem;
    if (!item || item.clip.kind !== "video") return;
    const rawSpan = Math.max(0.2, item.clip.trimEndSec - item.clip.trimStartSec);
    const timing = computeSpeedRampTiming(rawSpan, item.clip.speed, item.clip.speedCurve);
    const localOffset = timing.sourceOffsetForElapsed(Math.max(0, playheadSec - item.start));
    if (localOffset < 0.25 || rawSpan - localOffset < 0.25) return;
    recordUndoSnapshot();
    const splitPoint = item.clip.trimStartSec + localOffset;
    const first: CapCutVisualClip = { ...item.clip, trimEndSec: splitPoint, speedCurve: undefined };
    const second: CapCutVisualClip = {
      ...item.clip,
      id: `clip-${Date.now()}-split`,
      trimStartSec: splitPoint,
      speedCurve: undefined,
    };
    setClips((prev) =>
      prev.flatMap((c) => (c.id === item.clip.id ? [first, second] : [c]))
    );
    setSelectedClipId(second.id);
  }, [activeLayoutItem, playheadSec, recordUndoSnapshot]);

  const insertFreezeFrame = useCallback(async () => {
    const item = activeLayoutItem;
    if (!item) return;
    setError(null);
    let frozenFile: File;
    if (item.clip.kind === "image") {
      frozenFile = item.clip.file;
    } else {
      const localSec = Math.max(
        0,
        item.clip.trimStartSec + (playheadSec - item.start) * item.clip.speed
      );
      const thumbs = await extractVideoThumbnails(item.clip.file, [localSec], 1280);
      if (thumbs.length === 0) return;
      frozenFile = blobToFile(thumbs[0].blob, `freeze-${stripExtension(item.clip.name)}.png`);
      const u = URL.createObjectURL(frozenFile);
      binUrlsRef.current.push(u);
      const img = new Image();
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.src = u;
      });
      imagePoolRef.current.set(frozenFile.name + frozenFile.size, img);
    }

    recordUndoSnapshot();
    const freezeClip: CapCutVisualClip = {
      id: `freeze-${Date.now()}`,
      kind: "image",
      file: frozenFile,
      name: `❄️ ${item.clip.name}`,
      trimStartSec: 0,
      trimEndSec: 2.5,
      durationSec: 2.5,
      speed: 1,
      volume: 1,
      muted: true,
      rotateDeg: item.clip.rotateDeg,
      flipH: item.clip.flipH,
      flipV: item.clip.flipV,
      fitMode: item.clip.fitMode,
      kenBurns: "none",
      filterPreset: item.clip.filterPreset,
      colorAdjust: { ...item.clip.colorAdjust },
      vignette: item.clip.vignette,
      grain: item.clip.grain,
      vhs: item.clip.vhs,
      glitch: item.clip.glitch,
      blur: item.clip.blur,
      transition: "none",
      transitionDurSec: 0.4,
    };
    const idx = clips.findIndex((c) => c.id === item.clip.id);
    setClips((prev) => [
      ...prev.slice(0, idx + 1),
      freezeClip,
      ...prev.slice(idx + 1),
    ]);
    setSelectedClipId(freezeClip.id);
  }, [activeLayoutItem, clips, playheadSec, recordUndoSnapshot]);

  const handleReverseClip = async (clip: CapCutVisualClip) => {
    if (clip.kind !== "video") return;
    setReverseBusy(true);
    setError(null);
    try {
      const res = await renderReverseOrBoomerangVideo(clip.file, "reverse");
      const revFile = blobToFile(res.blob, `rev-${stripExtension(clip.name)}.${res.ext}`);
      ensureVideoLoaded(revFile);
      const meta = await probeVideoFile(revFile);
      recordUndoSnapshot();
      setClips((prev) =>
        prev.map((c) =>
          c.id === clip.id
            ? {
                ...c,
                file: revFile,
                name: `⏪ ${stripExtension(clip.name)}`,
                trimStartSec: 0,
                trimEndSec: meta.duration,
                reversed: !c.reversed,
              }
            : c
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reverse clip.");
    } finally {
      setReverseBusy(false);
    }
  };

  const handleAutoSplitScenes = async () => {
    const clip = selectedClip;
    if (!clip || clip.kind !== "video") return;
    setSceneBusy(true);
    setError(null);
    try {
      const cuts = await detectVideoScenes(clip.file, 0.24);
      const innerCuts = cuts.filter(
        (t) => t > clip.trimStartSec + 0.4 && t < clip.trimEndSec - 0.4
      );
      if (innerCuts.length === 0) {
        setError("No abrupt scene changes detected in this clip.");
        return;
      }
      recordUndoSnapshot();
      const bounds = [clip.trimStartSec, ...innerCuts, clip.trimEndSec];
      const parts: CapCutVisualClip[] = [];
      for (let i = 0; i < bounds.length - 1; i++) {
        parts.push({
          ...clip,
          id: `${clip.id}-sc-${i}`,
          trimStartSec: bounds[i],
          trimEndSec: bounds[i + 1],
          speedCurve: undefined,
        });
      }
      setClips((prev) => prev.flatMap((c) => (c.id === clip.id ? parts : [c])));
      setSelectedClipId(parts[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scene detection failed.");
    } finally {
      setSceneBusy(false);
    }
  };

  const handleExtractClipAudio = async (clip: CapCutVisualClip) => {
    if (clip.kind !== "video") return;
    try {
      const buf = await decodeAudioFile(clip.file);
      const wav = encodeWav(buf, 16);
      const f = blobToFile(wav, `${stripExtension(clip.name)}-audio.wav`);
      const peaks = Array.from(extractWaveformPeaks(buf, 48));
      const beats = detectAudioBeats(buf);
      const startSec =
        timelineLayout.items.find((it) => it.clip.id === clip.id)?.start ?? 0;
      const track = makeAudioTrack(
        f,
        `🔊 ${stripExtension(clip.name)}`,
        buf.duration,
        startSec,
        peaks,
        beats.beatsSec,
        beats.bpm
      );
      recordUndoSnapshot();
      setAudioTracks((p) => [...p, track]);
      setClips((p) => p.map((c) => (c.id === clip.id ? { ...c, muted: true } : c)));
      setSelectedAudioId(track.id);
      setInspectorTab("audio");
    } catch {
      setError("Could not extract audio stream from this clip.");
    }
  };

  const handleDetectBeats = async (track: CapCutAudioTrack) => {
    setAudioBusy("Detecting BPM");
    try {
      const buf = await decodeAudioFile(track.file);
      const res = detectAudioBeats(buf);
      setAudioTracks((p) =>
        p.map((a) =>
          a.id === track.id ? { ...a, beatsSec: res.beatsSec, bpm: res.bpm } : a
        )
      );
    } finally {
      setAudioBusy(null);
    }
  };

  const handleMatchClipsToBeats = () => {
    if (beatMarkers.length === 0 || clips.length === 0) return;
    recordUndoSnapshot();
    const intervals: number[] = [];
    for (let i = 0; i < clips.length; i++) {
      const b0 = i === 0 ? 0 : beatMarkers[i % beatMarkers.length];
      const b1 = beatMarkers[(i + 1) % beatMarkers.length];
      const span = b1 > b0 ? Math.max(0.4, b1 - b0) : 1.5;
      intervals.push(Number(span.toFixed(2)));
    }
    setClips((prev) =>
      prev.map((c, idx) => {
        const targetDur = intervals[idx] ?? 1.5;
        if (c.kind === "image") {
          return { ...c, durationSec: targetDur };
        }
        const avail = Math.max(0.4, c.trimEndSec - c.trimStartSec);
        return {
          ...c,
          trimEndSec: c.trimStartSec + Math.min(avail, targetDur),
          speedCurve: undefined,
        };
      })
    );
  };

  const handleProcessVoiceCleanup = async (
    track: CapCutAudioTrack,
    action:
      | "vocal-isolate"
      | "vocal-remove"
      | "noise-reduce"
      | "normalize"
      | "remove-silence"
      | CapCutVoiceFilter
  ) => {
    setAudioBusy(action);
    try {
      let buf = await decodeAudioFile(track.file);
      if (action === "vocal-isolate") {
        buf = (await splitVocalsAndStems(buf, 1.35, 0.15)).customMix;
      } else if (action === "vocal-remove") {
        buf = (await splitVocalsAndStems(buf, 0.08, 1.25)).customMix;
      } else if (action === "noise-reduce") {
        buf = await reduceBackgroundNoise(buf, 0.72, 60);
      } else if (action === "normalize") {
        buf = normalizeAudioBuffer(buf, "lufs", -14);
      } else if (action === "remove-silence") {
        const regions = detectSilences(buf, -38, 0.35);
        buf = removeSilences(buf, regions, 0.08);
      } else if (action === "podcast") {
        buf = await applyMultiBandEq(buf, [-6, -3, 0, 2, 1, 3, 4, 3, 1, -1]);
      } else if (action === "chipmunk") {
        buf = changeAudioPitch(buf, 7);
      } else if (action === "deep") {
        buf = changeAudioPitch(buf, -6);
      } else if (action !== "none") {
        buf = await applyAudioEffectChain(buf, action, 0.72);
      }

      if (track.speed && Math.abs(track.speed - 1) > 0.02) {
        buf = changeAudioSpeed(buf, track.speed, true);
      }

      const wav = encodeWav(buf, 16);
      const nextFile = blobToFile(wav, `${stripExtension(track.name)}-${action}.wav`);
      const nextUrl = URL.createObjectURL(nextFile);
      const prevEntry = audioPoolRef.current.get(track.id);
      if (prevEntry) {
        prevEntry.el.pause();
        URL.revokeObjectURL(prevEntry.url);
      }
      const nextEl = new Audio(nextUrl);
      nextEl.preload = "auto";
      audioPoolRef.current.set(track.id, { el: nextEl, url: nextUrl });

      const peaks = Array.from(extractWaveformPeaks(buf, 48));
      recordUndoSnapshot();
      setAudioTracks((prev) =>
        prev.map((a) =>
          a.id === track.id
            ? {
                ...a,
                file: nextFile,
                name: `${stripExtension(track.name)} (${action})`,
                durationSec: buf.duration,
                peaks,
                voiceFilter: action === "vocal-isolate" || action === "vocal-remove" || action === "noise-reduce" || action === "normalize" || action === "remove-silence" ? a.voiceFilter : action,
              }
            : a
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Audio processing failed.");
    } finally {
      setAudioBusy(null);
    }
  };

  const handleGenerateTts = async (
    script: string,
    persona: "narrator" | "bright" | "deep" | "robot",
    speed: number,
    addCaption: boolean
  ) => {
    const pitch =
      persona === "bright" ? 185 : persona === "deep" ? 98 : persona === "robot" ? 130 : 145;
    let blob = synthesizeSpeechToWav(script, { basePitchHz: pitch, rate: speed });
    if (persona === "robot") {
      const fTmp = blobToFile(blob, "tts.wav");
      const processed = await applyAudioEffectChain(await decodeAudioFile(fTmp), "robot", 0.75);
      blob = encodeWav(processed, 16);
    }
    const ttsFile = blobToFile(blob, `tts-${Date.now()}.wav`);
    const buf = await decodeAudioFile(ttsFile);
    const track = makeAudioTrack(
      ttsFile,
      `🎙 ${script.slice(0, 22)}`,
      buf.duration,
      playheadSec,
      Array.from(extractWaveformPeaks(buf, 48))
    );
    recordUndoSnapshot();
    setAudioTracks((p) => [...p, track]);
    setSelectedAudioId(track.id);

    if (addCaption && script.trim()) {
      setTitles((prev) => [
        ...prev,
        {
          id: `tts-cap-${Date.now()}`,
          text: script.trim(),
          startSec: Number(playheadSec.toFixed(2)),
          endSec: Number((playheadSec + Math.max(1.2, buf.duration)).toFixed(2)),
          x: 0.5,
          y: 0.82,
          fontSize: 40,
          color: "#ffffff",
          bgColor: "#00c3f5",
          fontFamily: "impact",
          stylePreset: "tiktok-box",
          animation: "karaoke",
          uppercase: true,
          isCaption: true,
        },
      ]);
      setSelectedTitleIdx(titles.length);
    }
  };

  const handleMoveClipToOverlayLayer = (clipId: string, layerIdx: number, dropSec = 0) => {
    const clip = clips.find((c) => c.id === clipId);
    if (!clip) return;
    recordUndoSnapshot();
    const ovId = `ov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    if (clip.kind === "video") registerPipOverlayVideo(ovId, clip.file);
    const span =
      clip.kind === "image"
        ? Math.max(0.5, clip.durationSec)
        : Math.max(0.5, clip.trimEndSec - clip.trimStartSec);
    const ov: CapCutOverlayItem = {
      id: ovId,
      kind: clip.kind,
      name: clip.name,
      file: clip.file,
      startSec: Number(Math.max(0, dropSec).toFixed(2)),
      endSec: Number((Math.max(0, dropSec) + span).toFixed(2)),
      x: 0.5,
      y: 0.5,
      scale: 0.65,
      opacity: 1,
      volume: clip.volume ?? 0.8,
      muted: clip.muted,
      borderRadius: 8,
      layer: layerIdx,
      trimStartSec: clip.trimStartSec,
      sourceDurationSec: Math.max(clip.durationSec, clip.trimEndSec),
    };
    setClips((p) => p.filter((c) => c.id !== clipId));
    setOverlays((p) => [...p, ov]);
    setOverlayLayerCount((n) => Math.max(n, layerIdx + 1));
    setSelectedOverlayId(ovId);
    setInspectorTab("text");
    onNotify?.(`Moved "${clip.name}" to Overlay Layer O${layerIdx + 1}`);
  };

  const handlePromoteOverlayToV1 = async (overlayId: string) => {
    const ov = overlays.find((o) => o.id === overlayId);
    if (!ov || !ov.file || (ov.kind !== "video" && ov.kind !== "image")) return;
    recordUndoSnapshot();
    const span = Math.max(0.5, ov.endSec - ov.startSec);
    if (ov.kind === "video") {
      ensureVideoLoaded(ov.file);
    } else if (!imagePoolRef.current.has(ov.file.name + ov.file.size)) {
      const img = new Image();
      const u = URL.createObjectURL(ov.file);
      binUrlsRef.current.push(u);
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        img.src = u;
      });
      imagePoolRef.current.set(ov.file.name + ov.file.size, img);
    }
    const trimStart = ov.trimStartSec ?? 0;
    const cl: CapCutVisualClip = {
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: ov.kind,
      file: ov.file,
      name: ov.name,
      trimStartSec: trimStart,
      trimEndSec: trimStart + span,
      durationSec: ov.kind === "video" ? Math.max(ov.sourceDurationSec ?? 0, trimStart + span) : span,
      speed: 1,
      volume: ov.volume ?? 1,
      muted: Boolean(ov.muted),
      rotateDeg: 0,
      flipH: false,
      flipV: false,
      fitMode: "contain",
      kenBurns: ov.kind === "image" ? "zoom-in" : "none",
      filterPreset: "none",
      colorAdjust: { ...DEFAULT_VIDEO_COLOR },
      vignette: 0,
      grain: 0,
      vhs: false,
      glitch: 0,
      blur: 0,
      transition: "cross-dissolve",
      transitionDurSec: 0.5,
    };
    pipVideoPoolRef.current.get(overlayId)?.pause();
    pipVideoPoolRef.current.delete(overlayId);
    setOverlays((p) => p.filter((o) => o.id !== overlayId));
    setClips((p) => [...p, cl]);
    setSelectedClipId(cl.id);
    setInspectorTab("edit");
    onNotify?.(`Moved "${ov.name}" to Main Track V1`);
  };

  const handleDropOnTrack = async (
    track: "V1" | "O1" | "A1",
    dropSec: number,
    files: File[],
    payload?: DragAssetPayload,
    targetLayer = 0
  ) => {
    if (files.length > 0 && !payload) {
      await ingestFiles(files, true, { track, dropSec, layer: targetLayer });
      return;
    }
    if (!payload) return;

    if (payload.source === "bin" && payload.assetId) {
      const asset = binAssets.find((a) => a.id === payload.assetId);
      if (!asset) return;
      recordUndoSnapshot();
      if (track === "A1" || asset.kind === "audio") {
        const buf = await decodeAudioFile(asset.file);
        const tr = {
          ...makeAudioTrack(
            asset.file,
            asset.name,
            asset.durationSec,
            dropSec,
            Array.from(extractWaveformPeaks(buf, 48))
          ),
          lane: targetLayer,
        };
        setAudioTracks((p) => [...p, tr]);
        setSelectedAudioId(tr.id);
        setInspectorTab("audio");
      } else if (track === "O1") {
        const ovId = `ov-${Date.now()}`;
        const emptyV1 = clips.length === 0;
        if (asset.kind === "video") registerPipOverlayVideo(ovId, asset.file);
        const ov: CapCutOverlayItem = {
          id: ovId,
          kind: asset.kind === "video" ? "video" : "image",
          name: asset.name,
          file: asset.file,
          startSec: dropSec,
          endSec: Number((dropSec + Math.min(5, asset.durationSec)).toFixed(1)),
          x: emptyV1 ? 0.5 : 0.78,
          y: emptyV1 ? 0.5 : 0.25,
          scale: emptyV1 ? 0.95 : 0.26,
          opacity: 1,
          borderRadius: emptyV1 ? 0 : 10,
          volume: 0.8,
          layer: targetLayer,
          trimStartSec: 0,
          sourceDurationSec: asset.kind === "video" ? asset.durationSec : undefined,
        };
        setOverlays((p) => [...p, ov]);
        setSelectedOverlayId(ovId);
        setInspectorTab("text");
      } else {
        const cl = makeClipFromAsset(asset);
        setClips((p) => [...p, cl]);
        setSelectedClipId(cl.id);
        setInspectorTab("edit");
      }
    } else if (payload.source === "sticker" && payload.emoji) {
      recordUndoSnapshot();
      const ov: CapCutOverlayItem = {
        id: `st-${Date.now()}`,
        kind: "sticker",
        name: payload.emoji,
        emoji: payload.emoji,
        startSec: dropSec,
        endSec: Number((dropSec + 3).toFixed(1)),
        x: 0.5,
        y: 0.25,
        scale: 0.16,
        opacity: 1,
        bounce: true,
        layer: targetLayer,
      };
      setOverlays((p) => [...p, ov]);
      setSelectedOverlayId(ov.id);
      setInspectorTab("text");
    } else if (payload.source === "music" && payload.musicId) {
      await ingestFiles([synthesizeMusicTrack(payload.musicId, 10)], true, {
        track: "A1",
        dropSec,
        layer: targetLayer,
      });
    } else if (payload.source === "sfx" && payload.sfxId) {
      await ingestFiles([synthesizeSfx(payload.sfxId)], true, {
        track: "A1",
        dropSec,
        layer: targetLayer,
      });
    } else if (payload.source === "stock-photo" && payload.stockId) {
      const f = await generateStockPhoto(payload.stockId);
      await ingestFiles([f], true, {
        track: track === "A1" ? "V1" : track,
        dropSec,
        layer: targetLayer,
      });
    } else if (payload.source === "stock-video" && payload.stockId) {
      const f = await generateStockVideo(payload.stockId, 3.5);
      await ingestFiles([f], true, {
        track: track === "A1" ? "V1" : track,
        dropSec,
        layer: targetLayer,
      });
    } else if (payload.source === "template" && payload.templateId) {
      const f = await renderDesignTemplate(
        payload.templateId,
        payload.headline ?? "TITLE",
        payload.subhead ?? "Subtitle",
        payload.accent ?? "#00c3f5"
      );
      await ingestFiles([f], true, {
        track: track === "A1" ? "V1" : track,
        dropSec,
        layer: targetLayer,
      });
    }
  };

  // Monitor canvas pointer drag (move + resize) & Eyedropper
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / Math.max(1, rect.height)));

    if (eyedropperActive && selectedClip) {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        const px = Math.min(canvas.width - 1, Math.floor(nx * canvas.width));
        const py = Math.min(canvas.height - 1, Math.floor(ny * canvas.height));
        const d = ctx.getImageData(px, py, 1, 1).data;
        const hex =
          "#" +
          [d[0], d[1], d[2]]
            .map((v) => v.toString(16).padStart(2, "0"))
            .join("");
        updateSelectedClip({
          bgRemoval: { ...(selectedClip.bgRemoval ?? createDefaultBgRemoval()), keyColor: hex, mode: "chroma-key", enabled: true },
        });
        onNotify?.(`Picked Chroma Color ${hex}`);
      }
      setEyedropperActive(false);
      return;
    }

    // Check visible overlays (Hold Alt or click edge to resize scale, otherwise drag position)
    const visOv = overlays.find(
      (o) =>
        playheadSec >= o.startSec &&
        playheadSec <= o.endSec &&
        Math.hypot(o.x - nx, o.y - ny) < Math.max(0.14, o.scale * 0.65)
    );
    if (visOv) {
      setSelectedOverlayId(visOv.id);
      const dist = Math.hypot(nx - visOv.x, ny - visOv.y);
      const mode = e.altKey || dist > visOv.scale * 0.42 ? "resize" : "move";
      setCanvasDragTarget({
        kind: "overlay",
        key: visOv.id,
        mode,
        startDist: Math.max(0.04, dist),
        startScale: visOv.scale,
      });
      setInspectorTab("text");
      return;
    }

    const visTitleIdx = titles.findIndex(
      (t) =>
        playheadSec >= t.startSec &&
        playheadSec <= t.endSec &&
        Math.hypot(t.x - nx, t.y - ny) < 0.22
    );
    if (visTitleIdx >= 0) {
      setSelectedTitleIdx(visTitleIdx);
      setCanvasDragTarget({ kind: "title", key: String(visTitleIdx), mode: "move" });
      setInspectorTab("text");
    }
  };

  useEffect(() => {
    if (!canvasDragTarget) return;
    const onMove = (e: PointerEvent) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height)));
      if (canvasDragTarget.kind === "overlay") {
        if (canvasDragTarget.mode === "resize") {
          setOverlays((p) =>
            p.map((o) => {
              if (o.id !== canvasDragTarget.key) return o;
              const curDist = Math.max(0.04, Math.hypot(nx - o.x, ny - o.y));
              const ratio = curDist / Math.max(0.04, canvasDragTarget.startDist ?? 0.1);
              const nextScale = Math.max(0.06, Math.min(1.8, Number(((canvasDragTarget.startScale ?? o.scale) * ratio).toFixed(2))));
              return { ...o, scale: nextScale };
            })
          );
        } else if (canvasDragTarget.mode === "scaleX") {
          const dxPx = (e.clientX - (canvasDragTarget.startClientX ?? e.clientX)) * 2;
          const bw = Math.max(24, canvasDragTarget.boxW ?? rect.width * 0.4);
          const nextSX = Math.max(
            0.2,
            Math.min(2.5, Number(((canvasDragTarget.startScaleX ?? 1) + dxPx / bw).toFixed(2)))
          );
          setOverlays((p) =>
            p.map((o) => (o.id === canvasDragTarget.key ? { ...o, scaleX: nextSX } : o))
          );
        } else if (canvasDragTarget.mode === "scaleY") {
          const dyPx = (e.clientY - (canvasDragTarget.startClientY ?? e.clientY)) * 2;
          const bh = Math.max(24, canvasDragTarget.boxH ?? rect.height * 0.4);
          const nextSY = Math.max(
            0.2,
            Math.min(2.5, Number(((canvasDragTarget.startScaleY ?? 1) + dyPx / bh).toFixed(2)))
          );
          setOverlays((p) =>
            p.map((o) => (o.id === canvasDragTarget.key ? { ...o, scaleY: nextSY } : o))
          );
        } else {
          setOverlays((p) =>
            p.map((o) => (o.id === canvasDragTarget.key ? { ...o, x: nx, y: ny } : o))
          );
        }
      } else {
        const ti = Number(canvasDragTarget.key);
        setTitles((p) => p.map((t, idx) => (idx === ti ? { ...t, x: nx, y: ny } : t)));
      }
    };
    const onUp = () => setCanvasDragTarget(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [canvasDragTarget]);

  const handleCopyClipStyle = useCallback(() => {
    if (!selectedClip) return;
    setCopiedClipStyle({
      filterPreset: selectedClip.filterPreset,
      colorAdjust: { ...selectedClip.colorAdjust },
      vignette: selectedClip.vignette,
      grain: selectedClip.grain,
      vhs: selectedClip.vhs,
      glitch: selectedClip.glitch,
      blur: selectedClip.blur,
      lutPreset: selectedClip.lutPreset,
      customLut: selectedClip.customLut,
      lutIntensity: selectedClip.lutIntensity,
      colorWheels: selectedClip.colorWheels,
      toneCurve: selectedClip.toneCurve,
      visualEffect: selectedClip.visualEffect,
      visualEffectIntensity: selectedClip.visualEffectIntensity,
    });
    onNotify?.(`Copied FX style from ${selectedClip.name}`);
  }, [selectedClip, onNotify]);

  const handlePasteClipStyle = useCallback(() => {
    if (!selectedClip || !copiedClipStyle) return;
    recordUndoSnapshot();
    updateSelectedClip(copiedClipStyle);
    onNotify?.(`Pasted FX style to ${selectedClip.name}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClip, copiedClipStyle, recordUndoSnapshot, onNotify]);

  const handleSnapshotFrame = () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(blob, `frame-${Math.round(playheadSec * 100)}ms.png`);
      onNotify?.("Saved frame snapshot (.png)");
    }, "image/png");
  };

  // Global keyboard shortcuts (Space, J/K/L shuttle, Frame step, Home/End, S, F, B, M, Ctrl+D, Del, [/], Ctrl+Z/Y)
  useEffect(() => {
    if (!isActive) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selectedClip) {
        e.preventDefault();
        recordUndoSnapshot();
        const dup = { ...selectedClip, id: `clip-${Date.now()}-dup` };
        setClips((p) => [...p, dup]);
        setSelectedClipId(dup.id);
        onNotify?.("Duplicated selected clip");
      } else if (e.code === "Space" && hasAnyMedia) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.key === "j" || e.key === "J") && hasAnyMedia) {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadSec((t) => Math.max(0, t - 0.5));
      } else if ((e.key === "k" || e.key === "K") && hasAnyMedia) {
        e.preventDefault();
        setIsPlaying(false);
      } else if ((e.key === "l" || e.key === "L") && hasAnyMedia) {
        e.preventDefault();
        if (!isPlaying) {
          setPreviewRate(1);
          setIsPlaying(true);
        } else {
          setPreviewRate((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1));
        }
      } else if (e.key === "Home" && hasAnyMedia) {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadSec(0);
      } else if (e.key === "End" && hasAnyMedia) {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadSec(timelineLayout.totalDuration);
      } else if ((e.key === "s" || e.key === "S") && clips.length > 0) {
        e.preventDefault();
        splitAtPlayhead();
      } else if ((e.key === "f" || e.key === "F") && clips.length > 0) {
        e.preventDefault();
        void insertFreezeFrame();
      } else if ((e.key === "b" || e.key === "B") && hasAnyMedia) {
        e.preventDefault();
        setBypassEffects((b) => !b);
      } else if ((e.key === "m" || e.key === "M") && hasAnyMedia) {
        e.preventDefault();
        setMasterMuted((m) => !m);
      } else if (e.key === "[" && hasAnyMedia) {
        setTimelineZoom((z) => Math.max(0.4, Number((z - 0.35).toFixed(2))));
      } else if (e.key === "]" && hasAnyMedia) {
        setTimelineZoom((z) => Math.min(5, Number((z + 0.35).toFixed(2))));
      } else if (e.key === "ArrowLeft" && hasAnyMedia) {
        e.preventDefault();
        setIsPlaying(false);
        const step = e.shiftKey ? 1 : 1 / 30;
        setPlayheadSec((t) => Math.max(0, Number((t - step).toFixed(3))));
      } else if (e.key === "ArrowRight" && hasAnyMedia) {
        e.preventDefault();
        setIsPlaying(false);
        const step = e.shiftKey ? 1 : 1 / 30;
        setPlayheadSec((t) => Math.min(timelineLayout.totalDuration, Number((t + step).toFixed(3))));
      } else if (e.key === "Delete" && selectedClip) {
        recordUndoSnapshot();
        setClips((p) => p.filter((c) => c.id !== selectedClip.id));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    isActive,
    hasAnyMedia,
    clips.length,
    selectedClip,
    isPlaying,
    splitAtPlayhead,
    insertFreezeFrame,
    timelineLayout.totalDuration,
    handleUndo,
    handleRedo,
    recordUndoSnapshot,
    onNotify,
  ]);

  const captureProjectThumbnail = useCallback((): string | undefined => {
    try {
      const c = previewCanvasRef.current;
      if (!c || c.width === 0 || c.height === 0) return undefined;
      return c.toDataURL("image/jpeg", 0.55);
    } catch {
      return undefined;
    }
  }, []);

  const handleSaveProject = useCallback(
    async (silent = false) => {
      if (!hasAnyMedia && binAssets.length === 0) return;
      if (!silent) setSaveStatus("saving");
      try {
        const saved = await saveProjectToDb({
          id: projectId,
          name: projectName,
          createdAt: projectCreatedAt,
          aspectKey,
          bgColor: canvasBgColor,
          durationSec: timelineLayout.totalDuration,
          thumbnailDataUrl: captureProjectThumbnail(),
          overlayLayerCount,
          textLayerCount,
          audioLayerCount,
          globalFilter,
          clips,
          overlays,
          audioTracks,
          titles,
          binAssets: binAssets.map((b) => ({
            id: b.id,
            name: b.name,
            kind: b.kind,
            file: b.file,
            durationSec: b.durationSec,
          })),
        });
        if (typeof window !== "undefined") {
          window.localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, saved.id);
        }
        setSaveStatus("saved");
        setLastSavedAt(saved.updatedAt);
        onProjectsChanged?.();
        if (!silent) onNotify?.(`Project "${saved.name}" saved locally`);
      } catch (e) {
        setSaveStatus("idle");
        if (!silent) {
          setError(e instanceof Error ? e.message : "Failed to save project locally.");
        }
      }
    },
    [
      aspectKey,
      audioLayerCount,
      audioTracks,
      binAssets,
      canvasBgColor,
      captureProjectThumbnail,
      clips,
      globalFilter,
      hasAnyMedia,
      onNotify,
      onProjectsChanged,
      overlayLayerCount,
      overlays,
      projectCreatedAt,
      projectId,
      projectName,
      textLayerCount,
      timelineLayout.totalDuration,
      titles,
    ]
  );

  // Debounced background auto-save to IndexedDB
  useEffect(() => {
    if (!prefs.autoSaveEnabled) return;
    if (!hasAnyMedia && binAssets.length === 0) return;
    const t = window.setTimeout(() => {
      void handleSaveProject(true);
    }, 2500);
    return () => window.clearTimeout(t);
  }, [prefs.autoSaveEnabled, hasAnyMedia, binAssets.length, handleSaveProject]);

  const hydrateLoadedProject = useCallback(
    async (proj: HydratedProject) => {
      setIsPlaying(false);
      videoPoolRef.current.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      pipVideoPoolRef.current.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      audioPoolRef.current.forEach((a) => {
        a.el.pause();
        a.el.removeAttribute("src");
        URL.revokeObjectURL(a.url);
      });
      binUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      binUrlsRef.current = [];
      videoPoolRef.current.clear();
      pipVideoPoolRef.current.clear();
      imagePoolRef.current.clear();
      audioPoolRef.current.clear();

      // Reconstruct object URLs & pools
      const hydratedBin: BinAsset[] = proj.binAssets.map((b) => {
        const u = URL.createObjectURL(b.file);
        binUrlsRef.current.push(u);
        return {
          id: b.id,
          name: b.name,
          kind: b.kind,
          file: b.file,
          url: u,
          durationSec: b.durationSec ?? 4,
        };
      });

      const hydratedDims: Record<string, { w: number; h: number }> = {};
      for (const cl of proj.clips) {
        if (cl.kind === "video") {
          ensureVideoLoaded(cl.file);
        } else {
          const img = new Image();
          const u = URL.createObjectURL(cl.file);
          binUrlsRef.current.push(u);
          await new Promise<void>((res) => {
            img.onload = () => res();
            img.onerror = () => res();
            img.src = u;
          });
          imagePoolRef.current.set(cl.file.name + cl.file.size, img);
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            hydratedDims[cl.file.name + cl.file.size] = {
              w: img.naturalWidth,
              h: img.naturalHeight,
            };
          }
        }
      }

      for (const ov of proj.overlays) {
        if (ov.kind === "video" && ov.file) {
          registerPipOverlayVideo(ov.id, ov.file);
        } else if ((ov.kind === "image" || ov.kind === "banner") && ov.file) {
          const img = new Image();
          const u = URL.createObjectURL(ov.file);
          binUrlsRef.current.push(u);
          await new Promise<void>((res) => {
            img.onload = () => res();
            img.onerror = () => res();
            img.src = u;
          });
          imagePoolRef.current.set(ov.file.name + ov.file.size, img);
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            hydratedDims[ov.file.name + ov.file.size] = {
              w: img.naturalWidth,
              h: img.naturalHeight,
            };
          }
        }
      }

      setMediaDimsMap((prev) => ({ ...prev, ...hydratedDims }));

      for (const tr of proj.audioTracks) {
        const u = URL.createObjectURL(tr.file);
        const el = new Audio(u);
        el.preload = "auto";
        audioPoolRef.current.set(tr.id, { el, url: u });
      }

      setProjectId(proj.id);
      setProjectName(proj.name);
      setProjectCreatedAt(proj.createdAt);
      setAspectKey(proj.aspectKey);
      if (proj.bgColor) setCanvasBgColor(proj.bgColor);
      setOverlayLayerCount(proj.overlayLayerCount);
      setTextLayerCount(proj.textLayerCount);
      setAudioLayerCount(proj.audioLayerCount);
      setGlobalFilter(proj.globalFilter);
      setBinAssets(hydratedBin);
      setClips(proj.clips);
      setOverlays(proj.overlays);
      setAudioTracks(proj.audioTracks);
      setTitles(proj.titles);
      setSelectedClipId(proj.clips[0]?.id ?? null);
      setSelectedOverlayId(proj.overlays[0]?.id ?? null);
      setSelectedAudioId(proj.audioTracks[0]?.id ?? null);
      setSelectedTitleIdx(0);
      setPlayheadSec(0);
      setSaveStatus("saved");
      setLastSavedAt(proj.updatedAt);
      setHistoryPast([]);
      setHistoryFuture([]);
    },
    [ensureVideoLoaded, registerPipOverlayVideo]
  );

  // Load requested saved project from Hub or Projects Modal
  useEffect(() => {
    if (!loadProjectId) return;
    let cancelled = false;
    void loadSavedProject(loadProjectId)
      .then(async (proj) => {
        if (cancelled || !proj) return;
        await hydrateLoadedProject(proj);
        onProjectLoaded?.();
        onNotify?.(`Opened project "${proj.name}"`);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load saved project.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadProjectId, hydrateLoadedProject, onProjectLoaded, onNotify]);

  const handleResetBlankProject = useCallback(
    (openEmptyEditor = false) => {
      setIsPlaying(false);
      videoPoolRef.current.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      pipVideoPoolRef.current.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      audioPoolRef.current.forEach((a) => {
        a.el.pause();
        a.el.removeAttribute("src");
        URL.revokeObjectURL(a.url);
      });
      binUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      binUrlsRef.current = [];
      videoPoolRef.current.clear();
      pipVideoPoolRef.current.clear();
      imagePoolRef.current.clear();
      audioPoolRef.current.clear();

      setProjectId(`proj-${Date.now()}`);
      setProjectName("Untitled Project");
      setProjectCreatedAt(Date.now());
      setBinAssets([]);
      setClips([]);
      setOverlays([]);
      setAudioTracks([]);
      setTitles([]);
      setSelectedClipId(null);
      setSelectedOverlayId(null);
      setSelectedAudioId(null);
      setSelectedTitleIdx(0);
      setOverlayLayerCount(2);
      setTextLayerCount(1);
      setAudioLayerCount(2);
      setPlayheadSec(0);
      setSaveStatus("idle");
      setLastSavedAt(null);
      setOutputFile(null);
      setHistoryPast([]);
      setHistoryFuture([]);
      setStartedEmpty(openEmptyEditor);
    },
    []
  );

  useEffect(() => {
    if (newProjectNonce <= 0) return;
    const t = window.setTimeout(() => {
      handleResetBlankProject(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, [newProjectNonce, handleResetBlankProject]);

  const handleExportZip = async () => {
    try {
      const blob = await exportProjectAsZip({
        id: projectId,
        name: projectName,
        createdAt: projectCreatedAt,
        aspectKey,
        bgColor: canvasBgColor,
        durationSec: timelineLayout.totalDuration,
        thumbnailDataUrl: captureProjectThumbnail(),
        overlayLayerCount,
        textLayerCount,
        audioLayerCount,
        globalFilter,
        clips,
        overlays,
        audioTracks,
        titles,
        binAssets: binAssets.map((b) => ({
          id: b.id,
          name: b.name,
          kind: b.kind,
          file: b.file,
          durationSec: b.durationSec,
        })),
      });
      downloadBlob(blob, `${stripExtension(projectName) || "project"}.mforge.zip`);
      onNotify?.("Exported portable project bundle (.mforge.zip)");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not export .mforge.zip bundle.");
    }
  };

  const handleImportZip = async (file: File) => {
    try {
      const hydrated = await importProjectFromZip(file, `proj-${Date.now()}`);
      await hydrateLoadedProject(hydrated);
      await saveProjectToDb({
        ...hydrated,
        bgColor: "#050714",
        durationSec: timelineLayout.totalDuration,
        thumbnailDataUrl: captureProjectThumbnail(),
      });
      onProjectsChanged?.();
      onNotify?.(`Imported "${hydrated.name}"`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to import .mforge.zip bundle.");
    }
  };

  const handleExportProject = async () => {
    if (!hasAnyMedia) return;
    setIsPlaying(false);
    setError(null);
    setOutputFile(null);
    setExportPct(0);
    setExportPhase("Mixing audio, effects & compositing CapCut project");
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await renderCapCutProject(
        {
          width: projectDims.w,
          height: projectDims.h,
          fps: exportFps,
          bgColor: canvasBgColor,
          clips,
          audioTracks: audioTracks.map((a) => {
            const lane = a.lane ?? 0;
            const laneMuted = lane === 0 ? trackHidden.A1Muted : mutedAudioLayers.includes(lane);
            return laneMuted ? { ...a, muted: true } : a;
          }),
          overlays: overlays.filter((o) => {
            const lay = o.layer ?? 0;
            return lay === 0 ? !trackHidden.O1 : !hiddenOverlayLayers.includes(lay);
          }),
          titles: titles.filter((t) => {
            const lay = t.layer ?? 0;
            return lay === 0 ? !trackHidden.T1 : !hiddenTextLayers.includes(lay);
          }),
          globalFilter,
          beatTimesSec: beatMarkers,
          monitorAudio: monitorWhileExporting,
          signal: ac.signal,
        },
        (p) => setExportPct(exportFmt === "mp4" ? Math.round(p * 0.6) : p)
      );

      if (exportFmt === "mp4") {
        setExportPhase("Converting to universal H.264 MP4 via FFmpeg.wasm");
        const rawFile = blobToFile(res.blob, `raw.${res.ext}`);
        const mp4Blob = await transcodeVideoWithFfmpeg(rawFile, "mp4", {
          crf: 22,
          onProgress: (p) => setExportPct(60 + Math.round(p * 0.4)),
        });
        setOutputFile(blobToFile(mp4Blob, "capcut-studio-project.mp4"));
      } else {
        setOutputFile(blobToFile(res.blob, `capcut-studio-project.${res.ext}`));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Project export failed.");
    } finally {
      abortRef.current = null;
      setExportPct(null);
    }
  };

  const handleAddDemoKit = async () => {
    setError(null);
    const [vid, img, aud] = await Promise.all([
      generateDemoVideo(3.0),
      generateDemoImage("cosmos"),
      generateDemoAudio(4.5),
    ]);
    await ingestFiles([vid, img, aud], true);
  };

  const selectedOverlayBox = useMemo(() => {
    if (!selectedOverlay) return null;
    const lay = selectedOverlay.layer ?? 0;
    const isHidden = lay === 0 ? trackHidden.O1 : hiddenOverlayLayers.includes(lay);
    if (isHidden || playheadSec < selectedOverlay.startSec || playheadSec > selectedOverlay.endSec) {
      return null;
    }
    let wFrac = 0.25;
    let hFrac = 0.25;
    if (selectedOverlay.kind === "sticker") {
      const sz = Math.max(24, projectDims.h * selectedOverlay.scale * 1.25);
      wFrac = (sz * (selectedOverlay.scaleX ?? 1)) / Math.max(1, projectDims.w);
      hFrac = (sz * (selectedOverlay.scaleY ?? 1)) / Math.max(1, projectDims.h);
    } else if (selectedOverlay.file) {
      const dims = mediaDimsMap[selectedOverlay.file.name + selectedOverlay.file.size];
      const natW = dims?.w || projectDims.w;
      const natH = dims?.h || projectDims.h;
      const fitScale = Math.min(
        projectDims.w / Math.max(1, natW),
        projectDims.h / Math.max(1, natH)
      );
      const iw = natW * fitScale * selectedOverlay.scale * (selectedOverlay.scaleX ?? 1);
      const ih = natH * fitScale * selectedOverlay.scale * (selectedOverlay.scaleY ?? 1);
      wFrac = iw / Math.max(1, projectDims.w);
      hFrac = ih / Math.max(1, projectDims.h);
    }
    return {
      leftPct: selectedOverlay.x * 100,
      topPct: selectedOverlay.y * 100,
      widthPct: Math.max(6, Math.min(100, wFrac * 100)),
      heightPct: Math.max(6, Math.min(100, hFrac * 100)),
    };
  }, [
    selectedOverlay,
    trackHidden.O1,
    hiddenOverlayLayers,
    playheadSec,
    projectDims.w,
    projectDims.h,
    mediaDimsMap,
  ]);

  if (!startedEmpty && binAssets.length === 0 && !hasAnyMedia) {
    return (
      <div className="space-y-4">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const fs = Array.from(e.dataTransfer.files);
            if (fs.length) void ingestFiles(fs, true);
          }}
          className="rounded-3xl bg-background/85 dark:bg-[#0a0f22]/88 backdrop-blur-md border-2 border-dashed border-quantum/35 p-6 sm:p-8 text-center space-y-5 shadow-xl"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-quantum/12 border border-quantum/30 flex items-center justify-center text-quantum">
            <Film size={28} />
          </div>
          <div className="space-y-1.5 max-w-2xl mx-auto">
            <h2 className="text-xl font-serif font-bold text-foreground/95">
              CapCut-Style Video Creation Studio
            </h2>
            <p className="text-xs sm:text-sm text-foreground/60 leading-relaxed">
              Drag &amp; drop multiple <strong>videos</strong>, <strong>photos</strong>, and{" "}
              <strong>music/SFX</strong> onto any track layer (O1..On, V1, T1..Tn, A1..An). Edit
              with Keyframes, Speed Ramps, AI Cutout, Chroma Key, 3D LUTs, Color Wheels, Video PiP
              Overlays, Beat Sync, TTS, and Auto Captions — plus automatic project saving.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl border border-quantum/40 bg-quantum/15 text-quantum hover:bg-quantum/25 cursor-pointer">
              <Upload size={14} /> Add Videos / Photos / Audio
              <input
                type="file"
                accept="video/*,image/*,audio/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const fs = Array.from(e.target.files ?? []);
                  if (fs.length) void ingestFiles(fs, true);
                }}
              />
            </label>
            <ToolbarBtn variant="secondary" onClick={() => setStartedEmpty(true)}>
              <Film size={14} /> Open Blank Timeline (O1 / V1 / T1)
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" onClick={() => void handleAddDemoKit()}>
              <Sparkles size={14} /> Load Demo Project
            </ToolbarBtn>
            {onOpenProjects && (
              <ToolbarBtn variant="secondary" onClick={onOpenProjects}>
                <FolderOpen size={14} /> Open Saved Projects
              </ToolbarBtn>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl border border-foreground/15 dark:border-white/15 hover:border-quantum cursor-pointer">
              <Archive size={13} /> Import .mforge.zip
              <input
                type="file"
                accept=".zip,.mforge.zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void handleImportZip(f);
                }}
              />
            </label>
          </div>
        </div>
        {error && <ErrorBox message={error} onRetry={() => setError(null)} />}
      </div>
    );
  }

  const showLibPane = prefs.showLibraryPanel && prefs.layoutPreset !== "theater";
  const showInspPane = prefs.showInspectorPanel && prefs.layoutPreset !== "theater";
  const nextGuideMode = (cur: MonitorGuideMode): MonitorGuideMode => {
    const order: MonitorGuideMode[] = ["none", "thirds", "safe-9-16", "crosshair"];
    return order[(order.indexOf(cur) + 1) % order.length];
  };

  const backdropStyle: React.CSSProperties =
    prefs.monitorBackdrop === "checker"
      ? {
          backgroundImage:
            "linear-gradient(45deg,#111827 25%,transparent 25%),linear-gradient(-45deg,#111827 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#111827 75%),linear-gradient(-45deg,transparent 75%,#111827 75%)",
          backgroundSize: "18px 18px",
          backgroundPosition: "0 0,0 9px,9px -9px,-9px 0",
          backgroundColor: "#090d16",
        }
      : prefs.monitorBackdrop === "grid"
      ? {
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          backgroundColor: "#060812",
        }
      : prefs.monitorBackdrop === "slate"
      ? { backgroundColor: "#0f172a" }
      : { backgroundColor: "#000000" };

  return (
    <div
      ref={editorRootRef}
      className="min-h-[calc(100dvh-3.3rem)] pb-20 xl:pb-0 xl:h-[calc(100dvh-3.3rem)] xl:overflow-hidden flex flex-col gap-2"
    >
      {/* PROJECT HEADER BAR (Auto-save, Name, IndexedDB Projects, Zip Bundle, Clear) */}
      <div className="order-1 rounded-2xl bg-background/85 dark:bg-[#0a0f22]/90 backdrop-blur-md border border-foreground/12 dark:border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Film size={15} className="text-quantum shrink-0" />
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project Name"
            className="min-w-0 w-44 sm:w-64 px-2 py-1 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.03] dark:bg-black/30 text-xs font-semibold text-foreground/95 focus:outline-none focus:border-quantum"
          />
          <span className="hidden sm:inline text-[10px] font-mono text-foreground/50 truncate">
            {saveStatus === "saving"
              ? "Saving…"
              : lastSavedAt
              ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : "Unsaved draft"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleSaveProject(false)}
            className="px-2.5 py-1 rounded-lg bg-quantum/15 border border-quantum/35 text-quantum text-[11px] font-mono font-semibold hover:bg-quantum/25 cursor-pointer flex items-center gap-1"
            title="Save project snapshot & media blobs into browser IndexedDB"
          >
            <Save size={12} /> Save
          </button>
          {onOpenProjects && (
            <button
              type="button"
              onClick={onOpenProjects}
              className="px-2.5 py-1 rounded-lg border border-foreground/15 dark:border-white/15 text-[11px] font-mono text-foreground/75 hover:border-quantum/40 hover:text-quantum cursor-pointer flex items-center gap-1"
              title="Browse, duplicate, or open saved projects"
            >
              <FolderOpen size={12} /> Projects
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleExportZip()}
            className="hidden sm:flex px-2 py-1 rounded-lg border border-foreground/15 dark:border-white/15 text-[11px] font-mono text-foreground/70 hover:border-quantum cursor-pointer items-center gap-1"
            title="Download full portable project + media bundle (.mforge.zip)"
          >
            <Archive size={12} /> .mforge.zip
          </button>
          <label
            className="hidden md:flex px-2 py-1 rounded-lg border border-foreground/15 dark:border-white/15 text-[11px] font-mono text-foreground/70 hover:border-quantum cursor-pointer items-center gap-1"
            title="Open a .mforge.zip project file"
          >
            <Upload size={12} /> Import
            <input
              type="file"
              accept=".zip,.mforge.zip"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void handleImportZip(f);
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              handleResetBlankProject(false);
              onNotify?.("Cleared workspace to start a fresh project");
            }}
            className="p-1.5 rounded-lg border border-foreground/12 dark:border-white/12 text-foreground/55 hover:text-crimson hover:border-crimson/40 cursor-pointer"
            title="Clear current workspace & start new project"
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      <div
        ref={workspaceRowRef}
        className="contents xl:flex xl:flex-row xl:flex-1 xl:min-h-0 xl:gap-1.5 xl:items-stretch xl:overflow-hidden"
      >
        {/* LEFT DOCK: Media Bin · Stock · Music/SFX · Design Templates · AI Generators */}
        <CapCutLibraryPanel
          style={
            isXlDesktop && showLibPane
              ? {
                  width: `${prefs.libraryWidthPct}%`,
                  flexBasis: `${prefs.libraryWidthPct}%`,
                  maxWidth: `${prefs.libraryWidthPct}%`,
                }
              : undefined
          }
          className={`order-5 xl:order-1 ${mobileDrawer === "media" ? "block" : "hidden"} ${
            showLibPane ? "xl:flex" : "xl:hidden"
          } w-full shrink-0 xl:h-full xl:min-h-0 xl:overflow-hidden`}
          binAssets={binAssets}
          onIngestFiles={(fs, auto) => ingestFiles(fs, auto)}
          onAddBinToTimeline={(a) => {
            recordUndoSnapshot();
            if (a.kind === "audio") {
              void ingestFiles([a.file], true, { track: "A1", dropSec: playheadSec });
            } else {
              const cl = makeClipFromAsset(a);
              setClips((p) => [...p, cl]);
              setSelectedClipId(cl.id);
            }
          }}
          onAddBinAsPip={(a) => {
            recordUndoSnapshot();
            const ovId = `ov-${Date.now()}`;
            const emptyV1 = clips.length === 0;
            const startAt = emptyV1 && playheadSec < 0.08 ? 0 : Number(playheadSec.toFixed(1));
            if (a.kind === "video") registerPipOverlayVideo(ovId, a.file);
            const ov: CapCutOverlayItem = {
              id: ovId,
              kind: a.kind === "video" ? "video" : "image",
              name: a.name,
              file: a.file,
              startSec: startAt,
              endSec: Number((startAt + Math.min(4, a.durationSec)).toFixed(1)),
              x: emptyV1 ? 0.5 : 0.8,
              y: emptyV1 ? 0.5 : 0.24,
              scale: emptyV1 ? 0.95 : 0.24,
              opacity: 1,
              borderRadius: emptyV1 ? 0 : 10,
              volume: 0.85,
              layer: 0,
              trimStartSec: 0,
              sourceDurationSec: a.kind === "video" ? a.durationSec : undefined,
            };
            setOverlays((p) => [...p, ov]);
            setSelectedOverlayId(ovId);
            setInspectorTab("text");
          }}
          onAddSticker={(em) => {
            recordUndoSnapshot();
            const startAt = clips.length === 0 && playheadSec < 0.08 ? 0 : Number(playheadSec.toFixed(1));
            const ov: CapCutOverlayItem = {
              id: `st-${Date.now()}`,
              kind: "sticker",
              name: em,
              emoji: em,
              startSec: startAt,
              endSec: Number((startAt + 3).toFixed(1)),
              x: 0.82,
              y: 0.22,
              scale: 0.14,
              opacity: 1,
              bounce: true,
              layer: 0,
            };
            setOverlays((p) => [...p, ov]);
            setSelectedOverlayId(ov.id);
            setInspectorTab("text");
          }}
          onAddGeneratedFile={async (file, target) => {
            await ingestFiles([file], true, {
              track: target === "pip" ? "O1" : target === "audio" ? "A1" : "V1",
              dropSec: clips.length === 0 && target === "pip" ? 0 : playheadSec,
            });
          }}
          onOpenPhotoEditor={(f) => {
            if (!onHandoff) return;
            if (f) {
              onHandoff("image-editor-layers", f);
            } else {
              void generateDemoImage("cosmos").then((demo) =>
                onHandoff("image-editor-layers", demo)
              );
            }
          }}
        />

        {/* Resizable Vertical Splitter: Library <-> Monitor */}
        {showLibPane && (
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              setActiveSplitDrag("library");
            }}
            title="Drag horizontally to resize Media Library width"
            className="hidden xl:flex xl:order-2 w-3 -mx-1 z-30 shrink-0 cursor-col-resize items-center justify-center group touch-none select-none"
          >
            <div className="w-0.5 h-20 rounded-full bg-foreground/20 group-hover:bg-quantum group-hover:w-1 transition-all" />
          </div>
        )}

        {/* CENTER: FULL-HEIGHT INTERACTIVE AUDIBLE PROGRAM MONITOR (Sticky on Mobile!) */}
        <div
          className="order-2 xl:order-3 sticky top-12 z-20 xl:static flex-1 min-w-0 flex flex-col xl:h-full xl:min-h-0"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const fs = Array.from(e.dataTransfer.files ?? []);
            if (fs.length) void ingestFiles(fs, true);
          }}
        >
          <SectionCard className="flex-1 flex flex-col gap-2 min-h-0 p-2.5 sm:p-3.5">
            {/* Monitor Top Control Strip */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-foreground/10">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs({
                      showLibraryPanel: !prefs.showLibraryPanel,
                      layoutPreset: "balanced",
                    })
                  }
                  className={`hidden xl:inline-flex p-1.5 rounded-lg border text-[10px] font-mono cursor-pointer ${
                    showLibPane
                      ? "border-quantum/45 bg-quantum/12 text-quantum"
                      : "border-foreground/12 text-foreground/60"
                  }`}
                  title="Toggle Library Dock"
                >
                  <PanelLeft size={12} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs({
                      showInspectorPanel: !prefs.showInspectorPanel,
                      layoutPreset: "balanced",
                    })
                  }
                  className={`hidden xl:inline-flex p-1.5 rounded-lg border text-[10px] font-mono cursor-pointer ${
                    showInspPane
                      ? "border-quantum/45 bg-quantum/12 text-quantum"
                      : "border-foreground/12 text-foreground/60"
                  }`}
                  title="Toggle Right Inspector"
                >
                  <PanelRight size={12} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs({
                      layoutPreset: prefs.layoutPreset === "theater" ? "balanced" : "theater",
                      showLibraryPanel: prefs.layoutPreset === "theater",
                      showInspectorPanel: prefs.layoutPreset === "theater",
                    })
                  }
                  className={`hidden xl:inline-flex p-1.5 rounded-lg border text-[10px] font-mono cursor-pointer ${
                    prefs.layoutPreset === "theater"
                      ? "border-quantum bg-quantum/18 text-quantum"
                      : "border-foreground/12 text-foreground/60"
                  }`}
                  title="Theater Preview Mode (Hide Side Docks)"
                >
                  <Maximize size={12} />
                </button>

                {/* Mobile Aspect Selector */}
                <select
                  value={aspectKey}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v !== "original") setCustomAspectDims(null);
                    setAspectKey(v);
                  }}
                  aria-label="Aspect Ratio"
                  className="sm:hidden px-2 py-0.5 rounded-lg border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-[10px] font-mono text-quantum"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                  <option value="4:5">4:5</option>
                  <option value="21:9">21:9</option>
                  {aspectKey === "original" && <option value="original">Media Size</option>}
                </select>

                {/* Desktop Aspect Ratio Pills */}
                <div className="hidden sm:flex items-center gap-1">
                  {(["16:9", "9:16", "1:1", "4:5", "21:9"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setCustomAspectDims(null);
                        setAspectKey(r);
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                        aspectKey === r
                          ? "border-quantum bg-quantum/18 text-quantum font-semibold"
                          : "border-foreground/12 text-foreground/60 hover:text-foreground"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleFitMediaAspect}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                    aspectKey === "original"
                      ? "border-quantum bg-quantum/18 text-quantum font-semibold"
                      : "border-foreground/12 text-foreground/65 hover:text-quantum"
                  }`}
                  title="Match preview canvas size cleanly to active media aspect ratio"
                >
                  Fit Media
                </button>
                {selectedClip ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedClip({
                        fitMode:
                          selectedClip.fitMode === "contain"
                            ? "cover"
                            : selectedClip.fitMode === "cover"
                            ? "blur-bg"
                            : "contain",
                      })
                    }
                    className="px-2 py-0.5 rounded text-[10px] font-mono border border-foreground/12 text-foreground/70 hover:border-quantum hover:text-quantum cursor-pointer"
                    title="Cycle clip screen fit (Contain / Cover Fill / Blur Pillarboxes)"
                  >
                    {selectedClip.fitMode === "contain"
                      ? "Fit"
                      : selectedClip.fitMode === "cover"
                      ? "Fill"
                      : "Blur BG"}
                  </button>
                ) : selectedOverlay ? (
                  <button
                    type="button"
                    onClick={() =>
                      setOverlays((p) =>
                        p.map((o) =>
                          o.id === selectedOverlay.id
                            ? { ...o, x: 0.5, y: 0.5, scale: 1, borderRadius: 0 }
                            : o
                        )
                      )
                    }
                    className="px-2 py-0.5 rounded text-[10px] font-mono border border-nebula/40 text-nebula-300 hover:bg-nebula/15 cursor-pointer"
                    title="Scale overlay to fill preview screen cleanly"
                  >
                    Fit Screen
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs({ monitorGuide: nextGuideMode(prefs.monitorGuide) })
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                    prefs.monitorGuide !== "none"
                      ? "border-quantum/45 bg-quantum/15 text-quantum"
                      : "border-foreground/12 text-foreground/65"
                  }`}
                  title="Cycle Safe-Zone / Composition Guides"
                >
                  <Grid size={11} />
                  {prefs.monitorGuide === "none"
                    ? "Guides"
                    : prefs.monitorGuide === "thirds"
                    ? "3rds"
                    : prefs.monitorGuide === "safe-9-16"
                    ? "9:16 Safe"
                    : "Cross"}
                </button>
                <button
                  type="button"
                  onClick={() => setBypassEffects((b) => !b)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                    bypassEffects
                      ? "border-amber-400 bg-amber-500/20 text-amber-300 font-semibold"
                      : "border-foreground/12 text-foreground/65 hover:text-foreground"
                  }`}
                  title="Compare Original vs Graded/Effects (B)"
                >
                  {bypassEffects ? <EyeOff size={11} /> : <Eye size={11} />}
                  {bypassEffects ? "FX Bypassed" : "FX On"}
                </button>
                <button
                  type="button"
                  onClick={handleSnapshotFrame}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-foreground/12 text-[10px] font-mono text-foreground/70 hover:text-quantum cursor-pointer"
                  title="Save Current Frame as PNG"
                >
                  <Camera size={11} /> Snap
                </button>
              </div>
            </div>

            {/* Canvas Monitor Stage with Pixel-Exact Fitted Box, Safe Guides & Interactive Edge/Corner Handles */}
            <div
              ref={monitorStageRef}
              style={backdropStyle}
              className="relative flex-1 h-[26dvh] sm:h-[32dvh] min-h-[175px] max-h-[300px] xl:h-full xl:max-h-none xl:min-h-0 rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center p-1"
            >
              <div
                style={
                  fittedPreviewBox
                    ? { width: `${fittedPreviewBox.width}px`, height: `${fittedPreviewBox.height}px` }
                    : undefined
                }
                className="relative max-w-full max-h-full flex items-center justify-center shadow-lg"
              >
                <canvas
                  ref={previewCanvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  className={`w-full h-full block touch-none rounded-lg ${
                    eyedropperActive ? "cursor-crosshair" : "cursor-move"
                  }`}
                />

                {/* Composition / Safe-Zone SVG Guide Overlay (Locked 1:1 to fitted canvas) */}
                {prefs.monitorGuide !== "none" && (
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none rounded-lg"
                  >
                    {prefs.monitorGuide === "thirds" && (
                      <g stroke="rgba(0,195,245,0.42)" strokeWidth="0.35">
                        <line x1="33.3" y1="0" x2="33.3" y2="100" />
                        <line x1="66.6" y1="0" x2="66.6" y2="100" />
                        <line x1="0" y1="33.3" x2="100" y2="33.3" />
                        <line x1="0" y1="66.6" x2="100" y2="66.6" />
                      </g>
                    )}
                    {prefs.monitorGuide === "safe-9-16" && (
                      <g stroke="rgba(250,204,21,0.55)" strokeWidth="0.4" strokeDasharray="1.5 1.5" fill="none">
                        <rect x="8" y="10" width="84" height="72" />
                        <rect x="78" y="45" width="16" height="36" stroke="rgba(239,68,68,0.65)" />
                      </g>
                    )}
                    {prefs.monitorGuide === "crosshair" && (
                      <g stroke="rgba(0,195,245,0.5)" strokeWidth="0.35">
                        <line x1="50" y1="0" x2="50" y2="100" />
                        <line x1="0" y1="50" x2="100" y2="50" />
                        <circle cx="50" cy="50" r="8" fill="none" />
                      </g>
                    )}
                  </svg>
                )}

                {/* Interactive On-Canvas Overlay Bounding Box with Horizontal/Vertical Edge & Corner Handles */}
                {selectedOverlay && selectedOverlayBox && !eyedropperActive && (
                  <div
                    style={{
                      left: `${selectedOverlayBox.leftPct}%`,
                      top: `${selectedOverlayBox.topPct}%`,
                      width: `${selectedOverlayBox.widthPct}%`,
                      height: `${selectedOverlayBox.heightPct}%`,
                      transform: `translate(-50%, -50%) rotate(${selectedOverlay.rotateDeg ?? 0}deg)`,
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setCanvasDragTarget({ kind: "overlay", key: selectedOverlay.id, mode: "move" });
                    }}
                    className="absolute border border-quantum/80 rounded-sm cursor-move touch-none z-10 pointer-events-auto"
                  >
                    {/* Left Horizontal Size Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const box = e.currentTarget.parentElement?.getBoundingClientRect();
                        setCanvasDragTarget({
                          kind: "overlay",
                          key: selectedOverlay.id,
                          mode: "scaleX",
                          startClientX: e.clientX,
                          startScaleX: selectedOverlay.scaleX ?? 1,
                          boxW: box ? box.width / Math.max(0.2, selectedOverlay.scaleX ?? 1) : 120,
                        });
                      }}
                      title="Drag horizontally to resize Width (X)"
                      className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-6 rounded-full bg-quantum border border-black cursor-ew-resize touch-none shadow"
                    />
                    {/* Right Horizontal Size Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const box = e.currentTarget.parentElement?.getBoundingClientRect();
                        setCanvasDragTarget({
                          kind: "overlay",
                          key: selectedOverlay.id,
                          mode: "scaleX",
                          startClientX: e.clientX,
                          startScaleX: selectedOverlay.scaleX ?? 1,
                          boxW: box ? box.width / Math.max(0.2, selectedOverlay.scaleX ?? 1) : 120,
                        });
                      }}
                      title="Drag horizontally to resize Width (X)"
                      className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-6 rounded-full bg-quantum border border-black cursor-ew-resize touch-none shadow"
                    />
                    {/* Top Vertical Size Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const box = e.currentTarget.parentElement?.getBoundingClientRect();
                        setCanvasDragTarget({
                          kind: "overlay",
                          key: selectedOverlay.id,
                          mode: "scaleY",
                          startClientY: e.clientY,
                          startScaleY: selectedOverlay.scaleY ?? 1,
                          boxH: box ? box.height / Math.max(0.2, selectedOverlay.scaleY ?? 1) : 120,
                        });
                      }}
                      title="Drag vertically to resize Height (Y)"
                      className="absolute left-1/2 -top-1.5 -translate-x-1/2 w-6 h-3 rounded-full bg-quantum border border-black cursor-ns-resize touch-none shadow"
                    />
                    {/* Bottom Vertical Size Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const box = e.currentTarget.parentElement?.getBoundingClientRect();
                        setCanvasDragTarget({
                          kind: "overlay",
                          key: selectedOverlay.id,
                          mode: "scaleY",
                          startClientY: e.clientY,
                          startScaleY: selectedOverlay.scaleY ?? 1,
                          boxH: box ? box.height / Math.max(0.2, selectedOverlay.scaleY ?? 1) : 120,
                        });
                      }}
                      title="Drag vertically to resize Height (Y)"
                      className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-6 h-3 rounded-full bg-quantum border border-black cursor-ns-resize touch-none shadow"
                    />
                    {/* Bottom-Right Proportional Scale Corner Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const canvas = previewCanvasRef.current;
                        if (!canvas) return;
                        const rect = canvas.getBoundingClientRect();
                        const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
                        const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
                        setCanvasDragTarget({
                          kind: "overlay",
                          key: selectedOverlay.id,
                          mode: "resize",
                          startDist: Math.max(0.04, Math.hypot(nx - selectedOverlay.x, ny - selectedOverlay.y)),
                          startScale: selectedOverlay.scale,
                        });
                      }}
                      title="Drag corner to resize proportionally"
                      className="absolute -right-2 -bottom-2 w-4 h-4 rounded-full bg-white border-2 border-quantum cursor-nwse-resize touch-none shadow"
                    />
                  </div>
                )}

                {/* Active Overlay On-Canvas Transform Hint Pill */}
                {selectedOverlay && selectedOverlayBox && (
                  <div
                    style={{
                      left: `${selectedOverlay.x * 100}%`,
                      top: `${Math.max(6, selectedOverlay.y * 100 - selectedOverlayBox.heightPct / 2 - 7)}%`,
                    }}
                    className="hidden sm:block absolute -translate-x-1/2 px-2 py-0.5 rounded-full bg-nebula/85 text-[9px] font-mono text-white pointer-events-none whitespace-nowrap"
                  >
                    {Math.round(selectedOverlay.scale * 100)}% · H:{Math.round((selectedOverlay.scaleX ?? 1) * 100)}% · V:{Math.round((selectedOverlay.scaleY ?? 1) * 100)}%
                  </div>
                )}
              </div>

              <div className="absolute top-2.5 left-2.5 font-mono text-[10px] px-2 py-0.5 rounded-full bg-black/75 text-white/80 border border-white/15 pointer-events-none">
                {projectDims.w}×{projectDims.h} · {exportFps}fps
              </div>
              <div className="absolute top-2.5 right-2.5 font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-black/75 text-quantum border border-quantum/30 pointer-events-none">
                {formatTimecode(playheadSec)} / {formatTimecode(timelineLayout.totalDuration)}
              </div>
            </div>

            {/* Pro Shuttle & Transport Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlayheadSec(0);
                  }}
                  className="p-1.5 rounded-lg border border-foreground/15 text-foreground/75 hover:text-quantum cursor-pointer"
                  title="Jump to Start (Home)"
                >
                  <SkipBack size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlayheadSec((t) => Math.max(0, Number((t - 1 / 30).toFixed(3))));
                  }}
                  className="hidden sm:inline-flex p-1.5 rounded-lg border border-foreground/15 text-foreground/75 hover:text-quantum cursor-pointer"
                  title="Previous Frame (←)"
                >
                  <ChevronLeft size={13} />
                </button>
                <ToolbarBtn onClick={() => setIsPlaying((p) => !p)}>
                  {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  {isPlaying ? "Pause" : "Play"}
                </ToolbarBtn>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlayheadSec((t) =>
                      Math.min(timelineLayout.totalDuration, Number((t + 1 / 30).toFixed(3)))
                    );
                  }}
                  className="hidden sm:inline-flex p-1.5 rounded-lg border border-foreground/15 text-foreground/75 hover:text-quantum cursor-pointer"
                  title="Next Frame (→)"
                >
                  <ChevronRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlayheadSec(timelineLayout.totalDuration);
                  }}
                  className="hidden sm:inline-flex p-1.5 rounded-lg border border-foreground/15 text-foreground/75 hover:text-quantum cursor-pointer"
                  title="Jump to End (End)"
                >
                  <SkipForward size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => updatePrefs({ loopPlayback: !prefs.loopPlayback })}
                  className={`hidden sm:inline-flex p-1.5 rounded-lg border cursor-pointer ${
                    prefs.loopPlayback
                      ? "border-quantum bg-quantum/18 text-quantum"
                      : "border-foreground/15 text-foreground/65"
                  }`}
                  title="Loop Timeline Playback"
                >
                  <Repeat size={13} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewRate((r) =>
                      r === 1 ? 1.5 : r === 1.5 ? 2 : r === 2 ? 0.5 : 1
                    )
                  }
                  className="px-2 py-1 rounded-lg border border-foreground/15 text-[10px] font-mono text-foreground/80 hover:border-quantum cursor-pointer"
                  title="Cycle Preview Speed (L)"
                >
                  {previewRate}×
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMasterMuted((m) => !m)}
                  className="p-1.5 rounded-lg border border-foreground/15 text-foreground/75 hover:text-quantum cursor-pointer"
                  title={masterMuted ? "Unmute Monitor (M)" : "Mute Monitor (M)"}
                >
                  {masterMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={masterMuted ? 0 : masterVolume}
                  onChange={(e) => {
                    setMasterMuted(false);
                    setMasterVolume(Number(e.target.value));
                  }}
                  className="hidden sm:block w-16 accent-quantum cursor-pointer"
                  aria-label="Monitor Volume"
                />
                <ToolbarBtn
                  variant="success"
                  disabled={exportPct !== null || !hasAnyMedia}
                  onClick={handleExportProject}
                >
                  <Sparkles size={13} /> Export
                </ToolbarBtn>
              </div>
            </div>
          </SectionCard>
        </div>

        {/* Resizable Vertical Splitter: Monitor <-> Inspector */}
        {showInspPane && (
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              setActiveSplitDrag("inspector");
            }}
            title="Drag horizontally to resize Inspector width"
            className="hidden xl:flex xl:order-4 w-3 -mx-1 z-30 shrink-0 cursor-col-resize items-center justify-center group touch-none select-none"
          >
            <div className="w-0.5 h-20 rounded-full bg-foreground/20 group-hover:bg-quantum group-hover:w-1 transition-all" />
          </div>
        )}

        {/* RIGHT INSPECTOR (7 Comprehensive Tabs) */}
        <CapCutInspector
          style={
            isXlDesktop && showInspPane
              ? {
                  width: `${prefs.inspectorWidthPct}%`,
                  flexBasis: `${prefs.inspectorWidthPct}%`,
                  maxWidth: `${prefs.inspectorWidthPct}%`,
                }
              : undefined
          }
          className={`order-5 xl:order-5 ${
            mobileDrawer !== "none" && mobileDrawer !== "media" ? "block" : "hidden"
          } ${showInspPane ? "xl:flex" : "xl:hidden"} w-full shrink-0 xl:h-full xl:min-h-0 xl:overflow-hidden`}
          tab={inspectorTab}
          onChangeTab={setInspectorTab}
          selectedClip={selectedClip}
          clips={clips}
          activeClipSpan={selectedLayoutItem?.span ?? 3}
          playheadSec={playheadSec}
          activeClipStartSec={selectedLayoutItem?.start ?? 0}
          aspectKey={aspectKey}
          onChangeAspect={setAspectKey}
          onUpdateClip={updateSelectedClip}
          onMoveClip={(id, dir) => {
            recordUndoSnapshot();
            setClips((prev) => {
              const idx = prev.findIndex((c) => c.id === id);
              const tgt = idx + dir;
              if (idx < 0 || tgt < 0 || tgt >= prev.length) return prev;
              const copy = [...prev];
              const [it] = copy.splice(idx, 1);
              copy.splice(tgt, 0, it);
              return copy;
            });
          }}
          onDuplicateClip={(clip) => {
            recordUndoSnapshot();
            const dup = { ...clip, id: `clip-${Date.now()}-dup` };
            setClips((p) => [...p, dup]);
            setSelectedClipId(dup.id);
          }}
          onDeleteClip={(id) => {
            recordUndoSnapshot();
            setClips((p) => p.filter((c) => c.id !== id));
          }}
          onSplitClip={splitAtPlayhead}
          onFreezeFrame={() => void insertFreezeFrame()}
          onReverseClip={handleReverseClip}
          onAutoSplitScenes={handleAutoSplitScenes}
          onExtractClipAudio={handleExtractClipAudio}
          onSmartAutoReframe={() => {
            if (!selectedClip) return;
            const key = selectedClip.file.name + selectedClip.file.size;
            const src =
              selectedClip.kind === "image"
                ? imagePoolRef.current.get(key)
                : videoPoolRef.current.get(key);
            if (!src) return;
            const focus = analyzeAutoReframeFocus(src);
            recordUndoSnapshot();
            updateSelectedClip({ reframeX: focus.x, reframeY: focus.y, fitMode: "cover" });
          }}
          reverseBusy={reverseBusy}
          sceneBusy={sceneBusy}
          globalFilter={globalFilter}
          filterScope={filterScope}
          onChangeFilterScope={setFilterScope}
          onUpdateGlobalFilter={(patch) => setGlobalFilter((g) => ({ ...g, ...patch }))}
          onApplyFilterToAll={() => {
            if (!selectedClip) return;
            recordUndoSnapshot();
            setClips((prev) =>
              prev.map((c) => ({
                ...c,
                filterPreset: selectedClip.filterPreset,
                colorAdjust: { ...selectedClip.colorAdjust },
                vignette: selectedClip.vignette,
                grain: selectedClip.grain,
                vhs: selectedClip.vhs,
                glitch: selectedClip.glitch,
                blur: selectedClip.blur,
                lutPreset: selectedClip.lutPreset,
                customLut: selectedClip.customLut,
                lutIntensity: selectedClip.lutIntensity,
                colorWheels: selectedClip.colorWheels,
                toneCurve: selectedClip.toneCurve,
                visualEffect: selectedClip.visualEffect,
                visualEffectIntensity: selectedClip.visualEffectIntensity,
              }))
            );
          }}
          onAiAutoColor={() => {
            const canvas = previewCanvasRef.current;
            if (!canvas) return;
            const adj = computeAutoColorCorrection(canvas);
            if (filterScope === "global") {
              setGlobalFilter((g) => ({
                ...g,
                enabled: true,
                colorAdjust: { ...g.colorAdjust, ...adj },
              }));
            } else if (selectedClip) {
              updateSelectedClip({
                colorAdjust: { ...selectedClip.colorAdjust, ...adj },
              });
            }
          }}
          eyedropperActive={eyedropperActive}
          onToggleEyedropper={() => setEyedropperActive((e) => !e)}
          audioTracks={audioTracks}
          selectedAudio={selectedAudio}
          onSelectAudio={setSelectedAudioId}
          onUpdateAudio={(id, patch) =>
            setAudioTracks((p) => p.map((a) => (a.id === id ? { ...a, ...patch } : a)))
          }
          onDeleteAudio={(id) => {
            recordUndoSnapshot();
            const entry = audioPoolRef.current.get(id);
            if (entry) {
              entry.el.pause();
              URL.revokeObjectURL(entry.url);
              audioPoolRef.current.delete(id);
            }
            setAudioTracks((p) => p.filter((a) => a.id !== id));
          }}
          onIngestAudioFiles={(fs) => ingestFiles(fs, true, { track: "A1", dropSec: playheadSec })}
          onDetectBeats={handleDetectBeats}
          onMatchClipsToBeats={handleMatchClipsToBeats}
          onProcessVoiceCleanup={handleProcessVoiceCleanup}
          audioBusy={audioBusy}
          onGenerateTts={handleGenerateTts}
          titles={titles}
          selectedTitleIdx={selectedTitleIdx}
          onSelectTitleIdx={setSelectedTitleIdx}
          onAddTitle={(partial) => {
            recordUndoSnapshot();
            const next: VideoTitleOverlay = {
              id: `title-${Date.now()}`,
              text: "New Title",
              startSec: Number(playheadSec.toFixed(1)),
              endSec: Number((playheadSec + 2.5).toFixed(1)),
              x: 0.5,
              y: 0.8,
              fontSize: 44,
              color: "#ffffff",
              animation: "slide-up",
              ...partial,
            };
            setTitles((p) => [...p, next]);
            setSelectedTitleIdx(titles.length);
            setInspectorTab("text");
          }}
          onUpdateTitle={(idx, patch) =>
            setTitles((p) => p.map((t, i) => (i === idx ? { ...t, ...patch } : t)))
          }
          onDeleteTitle={(idx) => {
            recordUndoSnapshot();
            setTitles((p) => p.filter((_, i) => i !== idx));
          }}
          onBatchReplaceTitles={(next) => {
            recordUndoSnapshot();
            setTitles(next);
          }}
          onAutoAlignScript={(script) => {
            const words = script.trim().split(/\s+/).filter(Boolean);
            if (words.length === 0) return;
            const chunks: string[] = [];
            for (let i = 0; i < words.length; i += 4) {
              chunks.push(words.slice(i, i + 4).join(" "));
            }
            const spanPer = Math.max(0.9, (timelineLayout.totalDuration - playheadSec) / chunks.length);
            recordUndoSnapshot();
            const generated: VideoTitleOverlay[] = chunks.map((txt, idx) => ({
              id: `ac-${Date.now()}-${idx}`,
              text: txt,
              startSec: Number((playheadSec + idx * spanPer).toFixed(2)),
              endSec: Number((playheadSec + (idx + 1) * spanPer - 0.05).toFixed(2)),
              x: 0.5,
              y: 0.82,
              fontSize: 44,
              color: "#ffffff",
              bgColor: "#00c3f5",
              fontFamily: "impact",
              stylePreset: "tiktok-box",
              animation: "karaoke",
              uppercase: true,
              isCaption: true,
            }));
            setTitles((p) => [...p, ...generated]);
          }}
          selectedOverlay={selectedOverlay}
          onUpdateOverlay={(id, patch) =>
            setOverlays((p) => p.map((o) => (o.id === id ? { ...o, ...patch } : o)))
          }
          onDeleteOverlay={(id) => {
            recordUndoSnapshot();
            pipVideoPoolRef.current.get(id)?.pause();
            pipVideoPoolRef.current.delete(id);
            setOverlays((p) => p.filter((o) => o.id !== id));
          }}
          resScale={resScale}
          onChangeResScale={setResScale}
          exportFps={exportFps}
          onChangeExportFps={setExportFps}
          exportFmt={exportFmt}
          onChangeExportFmt={setExportFmt}
          monitorWhileExporting={monitorWhileExporting}
          onChangeMonitorExport={setMonitorWhileExporting}
          exporting={exportPct !== null}
          onExport={handleExportProject}
          totalDuration={timelineLayout.totalDuration}
          canExport={hasAnyMedia}
          customWidth={projectDims.w}
          customHeight={projectDims.h}
          onChangeCustomDims={(w, h) => {
            setCustomAspectDims({ w, h });
            setAspectKey("original");
          }}
          canvasBgColor={canvasBgColor}
          onChangeCanvasBgColor={setCanvasBgColor}
          overlayLayerCount={overlayLayerCount}
          textLayerCount={textLayerCount}
          audioLayerCount={audioLayerCount}
          onPromoteOverlayToV1={(ovId) => void handlePromoteOverlayToV1(ovId)}
          onExportProjectJson={() => {
            const payload = {
              name: projectName,
              aspectKey,
              fps: exportFps,
              resScale,
              clips: clips.map((c) => ({ ...c, file: c.name })),
              audioTracks: audioTracks.map((a) => ({ ...a, file: a.name })),
              overlays: overlays.map((o) => ({ ...o, file: o.name })),
              titles,
              globalFilter,
            };
            downloadBlob(
              new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
              `${stripExtension(projectName) || "capcut-project"}.json`
            );
          }}
        />
      </div>

      {/* MOBILE ACTIVE TOOL SHEET HEADER + CAPCUT BOTTOM NAVIGATION BAR */}
      {mobileDrawer !== "none" && (
        <div className="xl:hidden order-4 flex items-center justify-between px-3 py-1.5 rounded-xl bg-quantum/12 border border-quantum/30 text-xs">
          <span className="font-mono font-semibold text-quantum uppercase">
            {mobileDrawer === "media" ? "Media & Assets Bin" : `${mobileDrawer} Inspector`}
          </span>
          <button
            type="button"
            onClick={() => setMobileDrawer("none")}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-background/80 border border-foreground/15 text-[11px] font-mono text-foreground/80 cursor-pointer"
          >
            <X size={11} /> Done
          </button>
        </div>
      )}

      {/* Horizontal Splitter: Top Workspace <-> Timeline */}
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          setActiveSplitDrag("timeline");
        }}
        title="Drag vertically to resize Timeline height"
        className="hidden xl:flex h-3 -my-1 z-30 w-full cursor-row-resize items-center justify-center group touch-none select-none"
      >
        <div className="h-0.5 w-24 rounded-full bg-foreground/20 group-hover:bg-quantum group-hover:h-1 transition-all" />
      </div>

      {/* BOTTOM: DRAG-AND-DROP MULTI-LAYER INTERACTIVE TIMELINE */}
      <div className="order-3 xl:order-none shrink-0 xl:max-h-[39dvh] xl:overflow-y-auto">
        <CapCutTimeline
          heightPx={prefs.timelineHeightPx}
          overlayLayerCount={overlayLayerCount}
          textLayerCount={textLayerCount}
          audioLayerCount={audioLayerCount}
          onAddOverlayLayer={() => setOverlayLayerCount((n) => Math.min(10, n + 1))}
          onRemoveOverlayLayer={() => setOverlayLayerCount((n) => Math.max(1, n - 1))}
          onAddTextLayer={() => setTextLayerCount((n) => Math.min(10, n + 1))}
          onRemoveTextLayer={() => setTextLayerCount((n) => Math.max(1, n - 1))}
          onAddAudioLayer={() => setAudioLayerCount((n) => Math.min(10, n + 1))}
          onRemoveAudioLayer={() => setAudioLayerCount((n) => Math.max(1, n - 1))}
          hiddenOverlayLayers={hiddenOverlayLayers}
          onToggleOverlayLayerHidden={(lay) =>
            setHiddenOverlayLayers((prev) =>
              prev.includes(lay) ? prev.filter((x) => x !== lay) : [...prev, lay]
            )
          }
          hiddenTextLayers={hiddenTextLayers}
          onToggleTextLayerHidden={(lay) =>
            setHiddenTextLayers((prev) =>
              prev.includes(lay) ? prev.filter((x) => x !== lay) : [...prev, lay]
            )
          }
          mutedAudioLayers={mutedAudioLayers}
          onToggleAudioLayerMuted={(lay) =>
            setMutedAudioLayers((prev) =>
              prev.includes(lay) ? prev.filter((x) => x !== lay) : [...prev, lay]
            )
          }
          onMoveClipToOverlayLayer={handleMoveClipToOverlayLayer}
          onPromoteOverlayToV1={(ovId) => void handlePromoteOverlayToV1(ovId)}
          copiedStyleAvailable={Boolean(copiedClipStyle)}
        onCopyClipStyle={handleCopyClipStyle}
        onPasteClipStyle={handlePasteClipStyle}
        onDuplicateClip={(clip) => {
          recordUndoSnapshot();
          const dup = { ...clip, id: `clip-${Date.now()}-dup` };
          setClips((p) => [...p, dup]);
          setSelectedClipId(dup.id);
        }}
        onDeleteClip={(id) => {
          recordUndoSnapshot();
          setClips((p) => p.filter((c) => c.id !== id));
        }}
        onReverseClip={(clip) => void handleReverseClip(clip)}
        onExtractClipAudio={(clip) => void handleExtractClipAudio(clip)}
        onDeleteOverlay={(id) => {
          recordUndoSnapshot();
          pipVideoPoolRef.current.get(id)?.pause();
          pipVideoPoolRef.current.delete(id);
          setOverlays((p) => p.filter((o) => o.id !== id));
        }}
        onDeleteTitle={(idx) => {
          recordUndoSnapshot();
          setTitles((p) => p.filter((_, i) => i !== idx));
        }}
        onDeleteAudio={(id) => {
          recordUndoSnapshot();
          const entry = audioPoolRef.current.get(id);
          if (entry) {
            entry.el.pause();
            URL.revokeObjectURL(entry.url);
            audioPoolRef.current.delete(id);
          }
          setAudioTracks((p) => p.filter((a) => a.id !== id));
        }}
        trackHidden={trackHidden}
        onToggleTrackState={(trk) =>
          setTrackHidden((prev) => ({ ...prev, [trk]: !prev[trk] }))
        }
        items={timelineLayout.items}
        totalDuration={timelineLayout.totalDuration}
        playheadSec={playheadSec}
        timelineZoom={timelineZoom}
        onChangeZoom={setTimelineZoom}
        onScrub={(t) => {
          setIsPlaying(false);
          setPlayheadSec(t);
        }}
        selectedClipId={selectedClip?.id ?? null}
        onSelectClip={(id, start) => {
          setSelectedClipId(id);
          setPlayheadSec(start);
        }}
        onUpdateClip={(id, patch) =>
          setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
        }
        onReorderClip={(srcId, tgtId) => {
          recordUndoSnapshot();
          setClips((prev) => {
            const si = prev.findIndex((c) => c.id === srcId);
            const ti = prev.findIndex((c) => c.id === tgtId);
            if (si < 0 || ti < 0) return prev;
            const copy = [...prev];
            const [moved] = copy.splice(si, 1);
            copy.splice(ti, 0, moved);
            return copy;
          });
        }}
        overlays={overlays}
        selectedOverlayId={selectedOverlay?.id ?? null}
        onSelectOverlay={(id) => {
          setSelectedOverlayId(id);
          setInspectorTab("text");
        }}
        onUpdateOverlay={(id, patch) =>
          setOverlays((p) => p.map((o) => (o.id === id ? { ...o, ...patch } : o)))
        }
        titles={titles}
        selectedTitleIdx={selectedTitleIdx}
        onSelectTitle={(i) => {
          setSelectedTitleIdx(i);
          setInspectorTab("text");
        }}
        onUpdateTitle={(i, patch) =>
          setTitles((p) => p.map((t, ti) => (ti === i ? { ...t, ...patch } : t)))
        }
          onQuickAddTitle={(layer = 0) => {
            recordUndoSnapshot();
            const startAt = clips.length === 0 && playheadSec < 0.08 ? 0 : Number(playheadSec.toFixed(1));
            const next: VideoTitleOverlay = {
              id: `title-${Date.now()}`,
              text: "Headline Text",
              startSec: startAt,
              endSec: Number((startAt + 2.5).toFixed(1)),
              x: 0.5,
              y: 0.8,
              fontSize: 44,
              color: "#ffffff",
              animation: "slide-up",
              layer,
            };
            setTitles((p) => [...p, next]);
            setSelectedTitleIdx(titles.length);
            setInspectorTab("text");
          }}
          audioTracks={audioTracks}
          selectedAudioId={selectedAudio?.id ?? null}
          onSelectAudio={(id) => {
            setSelectedAudioId(id);
            setInspectorTab("audio");
          }}
          onUpdateAudio={(id, patch) =>
            setAudioTracks((p) => p.map((a) => (a.id === id ? { ...a, ...patch } : a)))
          }
          onTriggerAddAudio={(fs, lane = 0) =>
            ingestFiles(fs, true, { track: "A1", dropSec: playheadSec, layer: lane })
          }
          beatMarkers={beatMarkers}
          snapToBeats={snapToBeats}
          onToggleSnapToBeats={() => setSnapToBeats((b) => !b)}
          canUndo={historyPast.length > 0}
          canRedo={historyFuture.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onSplit={splitAtPlayhead}
          onFreezeFrame={() => void insertFreezeFrame()}
          onDetectScenes={() => void handleAutoSplitScenes()}
          canSplit={Boolean(activeLayoutItem && activeLayoutItem.clip.kind === "video")}
          sceneBusy={sceneBusy}
          showWaveforms={prefs.showWaveforms}
          snapToGrid={prefs.snapToGrid}
          onNudgePlayhead={(d) => {
            setIsPlaying(false);
            setPlayheadSec((t) =>
              Math.max(0, Math.min(timelineLayout.totalDuration, Number((t + d).toFixed(2))))
            );
          }}
          onDropOnTrack={handleDropOnTrack}
        />
      </div>

      {/* FIXED CAPCUT-STYLE MOBILE BOTTOM TOOLBAR */}
      <nav
        aria-label="Mobile Studio Controls"
        className="xl:hidden fixed bottom-0 inset-x-0 z-40 bg-background/95 dark:bg-[#070b1a]/95 backdrop-blur-xl border-t border-foreground/15 dark:border-white/12 px-1.5 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar shadow-2xl"
      >
        {(
          [
            { id: "media", label: "Media", icon: Layers },
            { id: "edit", label: "Edit", icon: Scissors },
            { id: "motion", label: "Motion", icon: Move },
            { id: "cutout", label: "Cutout", icon: Eraser },
            { id: "color", label: "Color", icon: Wand2 },
            { id: "audio", label: "Audio", icon: Music },
            { id: "text", label: "Text", icon: Type },
            { id: "export", label: "Export", icon: Download },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = mobileDrawer === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (active) {
                  setMobileDrawer("none");
                } else {
                  setMobileDrawer(id);
                  if (id !== "media") setInspectorTab(id);
                }
              }}
              className={`shrink-0 flex-1 min-w-[54px] flex flex-col items-center gap-0.5 py-1 px-1.5 rounded-xl text-[10px] font-mono transition-colors cursor-pointer ${
                active
                  ? "bg-quantum text-black font-semibold"
                  : "text-foreground/75 hover:text-quantum"
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {exportPct !== null && (
        <div className="space-y-2">
          <ProgressBar pct={exportPct} label={exportPhase} />
          <div className="flex justify-center">
            <ToolbarBtn variant="danger" onClick={() => abortRef.current?.abort()}>
              Cancel Export
            </ToolbarBtn>
          </div>
        </div>
      )}
      {error && <ErrorBox message={error} onRetry={() => setError(null)} />}
      {outputFile && (
        <MediaResultBanner
          title="CapCut Studio Video Exported"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
