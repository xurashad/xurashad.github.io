"use client";

import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Copy,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Layers,
  Mic,
  Move,
  Music,
  Pipette,
  Plus,
  RotateCw,
  Scissors,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type,
  Upload,
  Wand2,
} from "lucide-react";
import {
  TEXT_TEMPLATES,
  TRANSITION_GROUPS,
  VISUAL_EFFECT_CATALOG,
  SPEED_RAMP_PRESETS,
  createDefaultBgRemoval,
  createDefaultColorWheels,
  createDefaultMask,
  createDefaultRetouch,
  createDefaultToneCurve,
  type CapCutBgRemovalConfig,
  type CapCutColorWheels,
  type CapCutEraseRegion,
  type CapCutKeyframe,
  type CapCutLutId,
  type CapCutMaskConfig,
  type CapCutMaskShape,
  type CapCutRetouchConfig,
  type CapCutToneCurve,
  type CapCutVisualEffectKind,
  type CapCutVoiceFilter,
  type CaptionFontFamily,
  type KenBurnsMode,
  type TitleAnimationKind,
  type TransitionKind,
} from "../../lib/capcutTypes";
import { parseSrtVtt, exportCuesToSrt, parseCubeLut, VIDEO_GRADING_PRESETS } from "../../lib/videoEngine";
import type {
  CapCutAudioTrack,
  CapCutGlobalFilter,
  CapCutOverlayItem,
  CapCutVisualClip,
  VideoTitleOverlay,
} from "../../lib/videoEngine";
import { downloadBlob } from "../../lib/mediaUtils";
import {
  ColorPickerField,
  FfmpegBadge,
  InputField,
  RangeSlider,
  SelectField,
  ToggleSwitch,
  ToolbarBtn,
} from "../SharedUI";

export type InspectorTab =
  | "edit"
  | "motion"
  | "cutout"
  | "color"
  | "audio"
  | "text"
  | "export";

interface CapCutInspectorProps {
  className?: string;
  style?: React.CSSProperties;
  tab: InspectorTab;
  onChangeTab: (t: InspectorTab) => void;
  selectedClip: CapCutVisualClip | null;
  clips: CapCutVisualClip[];
  activeClipSpan: number;
  playheadSec: number;
  activeClipStartSec: number;
  aspectKey: string;
  onChangeAspect: (k: string) => void;
  onUpdateClip: (patch: Partial<CapCutVisualClip>) => void;
  onMoveClip: (id: string, dir: -1 | 1) => void;
  onDuplicateClip: (clip: CapCutVisualClip) => void;
  onDeleteClip: (id: string) => void;
  onSplitClip: () => void;
  onFreezeFrame: () => void;
  onReverseClip: (clip: CapCutVisualClip) => Promise<void>;
  onAutoSplitScenes: () => Promise<void>;
  onExtractClipAudio: (clip: CapCutVisualClip) => Promise<void>;
  onSmartAutoReframe: () => void;
  reverseBusy: boolean;
  sceneBusy: boolean;
  // Color & FX
  globalFilter: CapCutGlobalFilter;
  filterScope: "clip" | "global";
  onChangeFilterScope: (s: "clip" | "global") => void;
  onUpdateGlobalFilter: (patch: Partial<CapCutGlobalFilter>) => void;
  onApplyFilterToAll: () => void;
  onAiAutoColor: () => void;
  // Eyedropper
  eyedropperActive: boolean;
  onToggleEyedropper: () => void;
  // Audio
  audioTracks: CapCutAudioTrack[];
  selectedAudio: CapCutAudioTrack | null;
  onSelectAudio: (id: string) => void;
  onUpdateAudio: (id: string, patch: Partial<CapCutAudioTrack>) => void;
  onDeleteAudio: (id: string) => void;
  onIngestAudioFiles: (files: File[]) => Promise<void>;
  onDetectBeats: (track: CapCutAudioTrack) => Promise<void>;
  onMatchClipsToBeats: () => void;
  onProcessVoiceCleanup: (
    track: CapCutAudioTrack,
    action: "vocal-isolate" | "vocal-remove" | "noise-reduce" | "normalize" | "remove-silence" | CapCutVoiceFilter
  ) => Promise<void>;
  audioBusy: string | null;
  onGenerateTts: (script: string, persona: "narrator" | "bright" | "deep" | "robot", speed: number, addCaption: boolean) => Promise<void>;
  // Text & Captions & Overlays
  titles: VideoTitleOverlay[];
  selectedTitleIdx: number;
  onSelectTitleIdx: (idx: number) => void;
  onAddTitle: (partial?: Partial<VideoTitleOverlay>) => void;
  onUpdateTitle: (idx: number, patch: Partial<VideoTitleOverlay>) => void;
  onDeleteTitle: (idx: number) => void;
  onBatchReplaceTitles: (next: VideoTitleOverlay[]) => void;
  onAutoAlignScript: (script: string) => void;
  selectedOverlay: CapCutOverlayItem | null;
  onUpdateOverlay: (id: string, patch: Partial<CapCutOverlayItem>) => void;
  onDeleteOverlay: (id: string) => void;
  onPromoteOverlayToV1?: (overlayId: string) => void;
  overlayLayerCount?: number;
  textLayerCount?: number;
  audioLayerCount?: number;
  totalDuration?: number;
  canExport?: boolean;
  customWidth?: number;
  customHeight?: number;
  onChangeCustomDims?: (w: number, h: number) => void;
  canvasBgColor?: string;
  onChangeCanvasBgColor?: (hex: string) => void;
  // Export
  resScale: "1080p" | "720p" | "480p";
  onChangeResScale: (r: "1080p" | "720p" | "480p") => void;
  exportFps: 24 | 30 | 60;
  onChangeExportFps: (f: 24 | 30 | 60) => void;
  exportFmt: "fast" | "mp4";
  onChangeExportFmt: (f: "fast" | "mp4") => void;
  monitorWhileExporting: boolean;
  onChangeMonitorExport: (v: boolean) => void;
  exporting: boolean;
  onExport: () => void;
  onExportProjectJson: () => void;
}

export function CapCutInspector(props: CapCutInspectorProps) {
  const {
    className = "w-full xl:w-80 shrink-0",
    style,
    tab,
    onChangeTab,
    selectedClip,
    clips,
    activeClipSpan,
    playheadSec,
    activeClipStartSec,
    aspectKey,
    onChangeAspect,
    onUpdateClip,
    onMoveClip,
    onDuplicateClip,
    onDeleteClip,
    onSplitClip,
    onFreezeFrame,
    onReverseClip,
    onAutoSplitScenes,
    onExtractClipAudio,
    onSmartAutoReframe,
    reverseBusy,
    sceneBusy,
    globalFilter,
    filterScope,
    onChangeFilterScope,
    onUpdateGlobalFilter,
    onApplyFilterToAll,
    onAiAutoColor,
    eyedropperActive,
    onToggleEyedropper,
    audioTracks,
    selectedAudio,
    onSelectAudio,
    onUpdateAudio,
    onDeleteAudio,
    onIngestAudioFiles,
    onDetectBeats,
    onMatchClipsToBeats,
    onProcessVoiceCleanup,
    audioBusy,
    onGenerateTts,
    titles,
    selectedTitleIdx,
    onSelectTitleIdx,
    onAddTitle,
    onUpdateTitle,
    onDeleteTitle,
    onBatchReplaceTitles,
    onAutoAlignScript,
    selectedOverlay,
    onUpdateOverlay,
    onDeleteOverlay,
    onPromoteOverlayToV1,
    overlayLayerCount = 2,
    textLayerCount = 2,
    audioLayerCount = 2,
    totalDuration = 8,
    canExport,
    customWidth = 1280,
    customHeight = 720,
    onChangeCustomDims,
    canvasBgColor = "#050714",
    onChangeCanvasBgColor,
    resScale,
    onChangeResScale,
    exportFps,
    onChangeExportFps,
    exportFmt,
    onChangeExportFmt,
    monitorWhileExporting,
    onChangeMonitorExport,
    exporting,
    onExport,
    onExportProjectJson,
  } = props;

  // Local UI state for Inspector sub-tools
  const [selectedKfIdx, setSelectedKfIdx] = useState(0);
  const [activeWheelTab, setActiveWheelTab] = useState<"lift" | "gamma" | "gain">("gamma");
  const [selectedEraseId, setSelectedEraseId] = useState<string | null>(null);
  const [voiceFilterPick, setVoiceFilterPick] = useState<CapCutVoiceFilter>("podcast");
  const [ttsScript, setTtsScript] = useState("Welcome to this cinematic edit!");
  const [ttsPersona, setTtsPersona] = useState<"narrator" | "bright" | "deep" | "robot">("narrator");
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [ttsAutoCap, setTtsAutoCap] = useState(true);

  const [batchOpen, setBatchOpen] = useState(false);
  const [scriptPaste, setScriptPaste] = useState("");
  const [liveDictating, setLiveDictating] = useState(false);
  const [speechHandle, setSpeechHandle] = useState<{ stop: () => void } | null>(null);
  const [lockScaleAspect, setLockScaleAspect] = useState(true);

  const activeFilterTarget =
    filterScope === "global" ? globalFilter : selectedClip ?? globalFilter;

  const updateFilterTarget = (patch: Partial<CapCutGlobalFilter>) => {
    if (filterScope === "global") {
      onUpdateGlobalFilter({ enabled: true, ...patch });
    } else if (selectedClip) {
      onUpdateClip(patch as Partial<CapCutVisualClip>);
    }
  };

  const clipNormTime = selectedClip
    ? Math.max(0, Math.min(1, (playheadSec - activeClipStartSec) / Math.max(0.2, activeClipSpan)))
    : 0;

  const currentMask: CapCutMaskConfig = selectedClip?.mask ?? createDefaultMask();
  const currentBg: CapCutBgRemovalConfig = selectedClip?.bgRemoval ?? createDefaultBgRemoval();
  const currentRetouch: CapCutRetouchConfig = selectedClip?.retouch ?? createDefaultRetouch();
  const currentWheels: CapCutColorWheels =
    activeFilterTarget.colorWheels ?? createDefaultColorWheels();
  const currentCurve: CapCutToneCurve =
    activeFilterTarget.toneCurve ?? createDefaultToneCurve();

  const toggleLiveCaptions = () => {
    if (liveDictating && speechHandle) {
      speechHandle.stop();
      setLiveDictating(false);
      setSpeechHandle(null);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: {
          results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: {
          results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SR) {
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.continuous = true;
    let cursorSec = playheadSec;
    rec.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      if (last && last.isFinal) {
        const phrase = last[0].transcript.trim();
        if (phrase) {
          onAddTitle({
            text: phrase,
            startSec: Number(cursorSec.toFixed(2)),
            endSec: Number((cursorSec + 2.2).toFixed(2)),
            stylePreset: "tiktok-box",
            animation: "karaoke",
            isCaption: true,
          });
          cursorSec += 2.2;
        }
      }
    };
    rec.onend = () => {
      setLiveDictating(false);
      setSpeechHandle(null);
    };
    rec.onerror = () => {
      setLiveDictating(false);
      setSpeechHandle(null);
    };
    rec.start();
    setSpeechHandle(rec);
    setLiveDictating(true);
  };

  return (
    <div
      style={style}
      className={`rounded-2xl bg-background/85 dark:bg-[#0a0f22]/90 backdrop-blur-md p-3.5 sm:p-4 border border-foreground/12 dark:border-white/10 shadow-lg flex flex-col gap-3 min-w-0 min-h-0 ${className}`}
    >
      {/* 7-Tab Navigation Bar */}
      <div className="grid grid-cols-7 gap-0.5 p-1 rounded-xl bg-foreground/[0.05] border border-foreground/10">
        {(
          [
            { id: "edit", label: "Edit", icon: Sliders },
            { id: "motion", label: "Motion", icon: Move },
            { id: "cutout", label: "Cutout", icon: Eraser },
            { id: "color", label: "Color", icon: Wand2 },
            { id: "audio", label: "Audio", icon: Music },
            { id: "text", label: "Text", icon: Type },
            { id: "export", label: "Export", icon: Sparkles },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChangeTab(id)}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[9px] font-mono transition-all cursor-pointer ${
              tab === id
                ? "bg-quantum/20 text-quantum font-semibold border border-quantum/35"
                : "text-foreground/60 hover:text-foreground"
            }`}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}
      </div>

      {/* ─── TAB 1: EDIT (Trim, Speed Graph Ramp, Reverse, Freeze, Scenes, Transitions) ─── */}
      {tab === "edit" && (
        <div className="space-y-3 flex-1 overflow-y-auto pr-1 min-h-0">
          {selectedClip ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate">{selectedClip.name}</span>
                <span className="text-[10px] font-mono text-quantum uppercase">{selectedClip.kind}</span>
              </div>

              {selectedClip.kind === "image" ? (
                <>
                  <RangeSlider
                    label="Photo Duration"
                    value={selectedClip.durationSec}
                    min={0.5}
                    max={15}
                    step={0.5}
                    unit="s"
                    onChange={(v) => onUpdateClip({ durationSec: v })}
                  />
                  <SelectField
                    label="Photo Motion (Ken Burns)"
                    value={selectedClip.kenBurns}
                    onChange={(e) => onUpdateClip({ kenBurns: e.target.value as KenBurnsMode })}
                  >
                    <option value="zoom-in">Slow Zoom In</option>
                    <option value="zoom-out">Slow Zoom Out</option>
                    <option value="pan-left">Pan Left</option>
                    <option value="pan-right">Pan Right</option>
                    <option value="none">Still Frame</option>
                  </SelectField>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <InputField
                      label="Trim In (s)"
                      type="number"
                      step={0.1}
                      min={0}
                      max={selectedClip.trimEndSec - 0.2}
                      value={Number(selectedClip.trimStartSec.toFixed(2))}
                      onChange={(e) =>
                        onUpdateClip({ trimStartSec: Math.max(0, Number(e.target.value)) })
                      }
                    />
                    <InputField
                      label="Trim Out (s)"
                      type="number"
                      step={0.1}
                      min={selectedClip.trimStartSec + 0.2}
                      value={Number(selectedClip.trimEndSec.toFixed(2))}
                      onChange={(e) =>
                        onUpdateClip({
                          trimEndSec: Math.max(selectedClip.trimStartSec + 0.2, Number(e.target.value)),
                        })
                      }
                    />
                  </div>

                  {/* Quick Clip Operations */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <ToolbarBtn variant="secondary" onClick={onSplitClip}>
                      <Scissors size={11} /> Split Here
                    </ToolbarBtn>
                    <ToolbarBtn variant="secondary" onClick={onFreezeFrame}>
                      ❄️ Freeze Frame
                    </ToolbarBtn>
                    <ToolbarBtn
                      variant="secondary"
                      disabled={reverseBusy}
                      onClick={() => void onReverseClip(selectedClip)}
                    >
                      {reverseBusy ? "Reversing…" : "⏪ Reverse Clip"}
                    </ToolbarBtn>
                    <ToolbarBtn
                      variant="secondary"
                      disabled={sceneBusy}
                      onClick={() => void onAutoSplitScenes()}
                    >
                      {sceneBusy ? "Scanning…" : "🎬 Split Scenes"}
                    </ToolbarBtn>
                  </div>

                  {/* Speed & Curve Ramp Graph */}
                  <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-quantum">
                        Speed &amp; Curve Ramp
                      </span>
                      <span className="text-[10px] font-mono text-foreground/55">
                        {selectedClip.speedCurve ? "Curve Active" : `${selectedClip.speed}×`}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {SPEED_RAMP_PRESETS.map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() =>
                            onUpdateClip({
                              speedCurve: pr.points ? pr.points.map((pt) => ({ ...pt })) : undefined,
                            })
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                            (!selectedClip.speedCurve && pr.id === "constant") ||
                            (selectedClip.speedCurve &&
                              pr.points &&
                              JSON.stringify(selectedClip.speedCurve) === JSON.stringify(pr.points))
                              ? "border-quantum bg-quantum/15 text-quantum"
                              : "border-foreground/12 text-foreground/65"
                          }`}
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>

                    {selectedClip.speedCurve ? (
                      <div className="space-y-1.5">
                        <svg
                          viewBox="0 0 200 56"
                          className="w-full h-14 rounded-lg bg-black/40 border border-white/10"
                        >
                          <line x1={0} y1={40} x2={200} y2={40} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
                          <polyline
                            fill="none"
                            stroke="#00c3f5"
                            strokeWidth={2.5}
                            points={selectedClip.speedCurve
                              .map((pt) => `${pt.t * 200},${52 - ((pt.speed - 0.25) / 3.75) * 44}`)
                              .join(" ")}
                          />
                          {selectedClip.speedCurve.map((pt, i) => (
                            <circle
                              key={i}
                              cx={pt.t * 200}
                              cy={52 - ((pt.speed - 0.25) / 3.75) * 44}
                              r={3.5}
                              fill="#fcd34d"
                            />
                          ))}
                        </svg>
                        <div className="grid grid-cols-5 gap-1">
                          {selectedClip.speedCurve.map((pt, idx) => (
                            <div key={idx} className="text-center">
                              <input
                                type="range"
                                min={0.25}
                                max={3.5}
                                step={0.1}
                                value={pt.speed}
                                onChange={(e) => {
                                  const next = selectedClip.speedCurve!.map((k, ki) =>
                                    ki === idx ? { ...k, speed: Number(e.target.value) } : k
                                  );
                                  onUpdateClip({ speedCurve: next });
                                }}
                                className="w-full accent-quantum cursor-pointer"
                              />
                              <span className="text-[9px] font-mono text-foreground/60">
                                {pt.speed.toFixed(1)}×
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <RangeSlider
                        label="Constant Speed"
                        value={selectedClip.speed}
                        min={0.25}
                        max={3.5}
                        step={0.05}
                        unit="×"
                        onChange={(v) => onUpdateClip({ speed: v })}
                      />
                    )}
                  </div>

                  {/* Audio Vol + Extract */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <RangeSlider
                        label="Clip Volume"
                        value={selectedClip.muted ? 0 : Math.round(selectedClip.volume * 100)}
                        min={0}
                        max={200}
                        unit="%"
                        onChange={(v) => onUpdateClip({ volume: v / 100, muted: v === 0 })}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void onExtractClipAudio(selectedClip)}
                      className="mt-4 px-2 py-1.5 rounded-lg text-[10px] font-mono border border-olive/40 bg-olive/12 text-olive-500 hover:bg-olive/20 cursor-pointer shrink-0"
                      title="Detach clip audio onto separate A1 track & mute clip"
                    >
                      Extract A1
                    </button>
                  </div>
                </>
              )}

              {/* Geometry + Categorized Transitions */}
              <div className="grid grid-cols-3 gap-1.5">
                <SelectField
                  label="Fit Mode"
                  value={selectedClip.fitMode}
                  onChange={(e) =>
                    onUpdateClip({ fitMode: e.target.value as CapCutVisualClip["fitMode"] })
                  }
                >
                  <option value="contain">Fit Whole</option>
                  <option value="cover">Fill / Crop</option>
                  <option value="blur-bg">Blur Backdrop</option>
                </SelectField>
                <div className="flex items-end gap-1 col-span-2">
                  <ToolbarBtn
                    variant="secondary"
                    className="flex-1"
                    onClick={() =>
                      onUpdateClip({ rotateDeg: (selectedClip.rotateDeg + 90) % 360 })
                    }
                  >
                    <RotateCw size={11} /> 90°
                  </ToolbarBtn>
                  <ToolbarBtn
                    variant="secondary"
                    onClick={() => onUpdateClip({ flipH: !selectedClip.flipH })}
                  >
                    <FlipHorizontal size={11} />
                  </ToolbarBtn>
                  <ToolbarBtn
                    variant="secondary"
                    onClick={() => onUpdateClip({ flipV: !selectedClip.flipV })}
                  >
                    <FlipVertical size={11} />
                  </ToolbarBtn>
                </div>
              </div>

              {/* Independent Horizontal & Vertical Clip Sizing / Offset */}
              <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase text-quantum">
                    Size &amp; Horizontal Stretch
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLockScaleAspect((v) => !v)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono border cursor-pointer ${
                        lockScaleAspect
                          ? "border-quantum/45 bg-quantum/12 text-quantum"
                          : "border-foreground/15 text-foreground/60"
                      }`}
                    >
                      {lockScaleAspect ? "Locked" : "Free H/V"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateClip({ scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 })
                      }
                      className="text-[9px] font-mono text-foreground/55 hover:text-quantum cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <RangeSlider
                    label="Width (X)"
                    value={Math.round((selectedClip.scaleX ?? 1) * 100)}
                    min={20}
                    max={250}
                    unit="%"
                    defaultValue={100}
                    onChange={(v) =>
                      onUpdateClip(
                        lockScaleAspect
                          ? { scaleX: v / 100, scaleY: v / 100 }
                          : { scaleX: v / 100 }
                      )
                    }
                  />
                  <RangeSlider
                    label="Height (Y)"
                    value={Math.round((selectedClip.scaleY ?? 1) * 100)}
                    min={20}
                    max={250}
                    unit="%"
                    defaultValue={100}
                    onChange={(v) =>
                      onUpdateClip(
                        lockScaleAspect
                          ? { scaleX: v / 100, scaleY: v / 100 }
                          : { scaleY: v / 100 }
                      )
                    }
                  />
                  <RangeSlider
                    label="Offset X"
                    value={Math.round((selectedClip.offsetX ?? 0) * 100)}
                    min={-50}
                    max={50}
                    unit="%"
                    defaultValue={0}
                    onChange={(v) => onUpdateClip({ offsetX: v / 100 })}
                  />
                  <RangeSlider
                    label="Offset Y"
                    value={Math.round((selectedClip.offsetY ?? 0) * 100)}
                    min={-50}
                    max={50}
                    unit="%"
                    defaultValue={0}
                    onChange={(v) => onUpdateClip({ offsetY: v / 100 })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <SelectField
                  label="Transition In (Category)"
                  value={selectedClip.transition}
                  onChange={(e) =>
                    onUpdateClip({ transition: e.target.value as TransitionKind })
                  }
                >
                  {TRANSITION_GROUPS.map((grp) => (
                    <optgroup key={grp.category} label={grp.category}>
                      {grp.items.map((tr) => (
                        <option key={tr.id} value={tr.id}>
                          {grp.category}: {tr.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </SelectField>
                <RangeSlider
                  label="Transition Dur"
                  value={selectedClip.transitionDurSec}
                  min={0.2}
                  max={1.8}
                  step={0.05}
                  unit="s"
                  onChange={(v) => onUpdateClip({ transitionDurSec: v })}
                />
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <ToolbarBtn variant="secondary" onClick={() => onMoveClip(selectedClip.id, -1)}>
                  <ArrowLeft size={12} /> Move
                </ToolbarBtn>
                <ToolbarBtn variant="secondary" onClick={() => onMoveClip(selectedClip.id, 1)}>
                  Move <ArrowRight size={12} />
                </ToolbarBtn>
                <ToolbarBtn variant="secondary" onClick={() => onDuplicateClip(selectedClip)}>
                  <Copy size={12} /> Dup
                </ToolbarBtn>
                <ToolbarBtn variant="danger" onClick={() => onDeleteClip(selectedClip.id)}>
                  <Trash2 size={12} />
                </ToolbarBtn>
              </div>
            </>
          ) : (
            <p className="text-xs text-foreground/50">Select a clip on V1 to edit.</p>
          )}
        </div>
      )}

      {/* ─── TAB 2: MOTION & FRAMING (Keyframes, Auto Reframe, Stabilization, Masks) ─── */}
      {tab === "motion" && (
        <div className="space-y-3 flex-1 overflow-y-auto pr-1 min-h-0">
          {selectedClip ? (
            <>
              {/* Auto Reframe */}
              <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-quantum">
                    Auto Reframe &amp; Canvas Aspect
                  </span>
                  <button
                    type="button"
                    onClick={onSmartAutoReframe}
                    className="text-[10px] font-mono px-2 py-0.5 rounded bg-quantum/20 text-quantum hover:bg-quantum/30 cursor-pointer"
                  >
                    ✨ Smart Subject Center
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {(["16:9", "9:16", "1:1", "4:5"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeAspect(r)}
                      className={`py-1 rounded text-[10px] font-mono border cursor-pointer ${
                        aspectKey === r
                          ? "border-quantum bg-quantum/18 text-quantum font-semibold"
                          : "border-foreground/12 text-foreground/65"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <RangeSlider
                    label="Reframe Pan X"
                    value={Math.round((selectedClip.reframeX ?? 0) * 100)}
                    min={-40}
                    max={40}
                    unit="%"
                    onChange={(v) => onUpdateClip({ reframeX: v / 100 })}
                  />
                  <RangeSlider
                    label="Reframe Pan Y"
                    value={Math.round((selectedClip.reframeY ?? 0) * 100)}
                    min={-40}
                    max={40}
                    unit="%"
                    onChange={(v) => onUpdateClip({ reframeY: v / 100 })}
                  />
                </div>
              </div>

              {/* Keyframe Animations */}
              <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-amber-400">
                    Keyframe Animations ({selectedClip.keyframes?.length ?? 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextKf: CapCutKeyframe = {
                        id: `kf-${Date.now()}`,
                        timeNorm: Number(clipNormTime.toFixed(2)),
                        x: 0,
                        y: 0,
                        scale: 1,
                        rotate: 0,
                        opacity: 1,
                        easing: "ease-in-out",
                      };
                      const nextList = [...(selectedClip.keyframes ?? []), nextKf].sort(
                        (a, b) => a.timeNorm - b.timeNorm
                      );
                      onUpdateClip({ keyframes: nextList });
                      setSelectedKfIdx(nextList.findIndex((k) => k.id === nextKf.id));
                    }}
                    className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 cursor-pointer"
                  >
                    + ◇ Add Keyframe
                  </button>
                </div>

                {selectedClip.keyframes && selectedClip.keyframes.length > 0 && (
                  <>
                    <div className="flex flex-wrap gap-1">
                      {selectedClip.keyframes.map((k, ki) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => setSelectedKfIdx(ki)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer flex items-center gap-1 ${
                            ki === selectedKfIdx
                              ? "border-amber-400 bg-amber-500/20 text-amber-300"
                              : "border-foreground/15 text-foreground/65"
                          }`}
                        >
                          ◇ {Math.round(k.timeNorm * 100)}%
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateClip({
                                keyframes: selectedClip.keyframes!.filter((x) => x.id !== k.id),
                              });
                            }}
                            className="text-crimson ml-0.5"
                          >
                            ×
                          </span>
                        </button>
                      ))}
                    </div>
                    {selectedClip.keyframes[selectedKfIdx] && (
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-2">
                          <RangeSlider
                            label="Position X"
                            value={Math.round(selectedClip.keyframes[selectedKfIdx].x * 100)}
                            min={-45}
                            max={45}
                            unit="%"
                            onChange={(v) =>
                              onUpdateClip({
                                keyframes: selectedClip.keyframes!.map((k, i) =>
                                  i === selectedKfIdx ? { ...k, x: v / 100 } : k
                                ),
                              })
                            }
                          />
                          <RangeSlider
                            label="Position Y"
                            value={Math.round(selectedClip.keyframes[selectedKfIdx].y * 100)}
                            min={-45}
                            max={45}
                            unit="%"
                            onChange={(v) =>
                              onUpdateClip({
                                keyframes: selectedClip.keyframes!.map((k, i) =>
                                  i === selectedKfIdx ? { ...k, y: v / 100 } : k
                                ),
                              })
                            }
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <RangeSlider
                            label="Zoom Scale"
                            value={Math.round(selectedClip.keyframes[selectedKfIdx].scale * 100)}
                            min={40}
                            max={250}
                            unit="%"
                            onChange={(v) =>
                              onUpdateClip({
                                keyframes: selectedClip.keyframes!.map((k, i) =>
                                  i === selectedKfIdx ? { ...k, scale: v / 100 } : k
                                ),
                              })
                            }
                          />
                          <RangeSlider
                            label="Rotation"
                            value={selectedClip.keyframes[selectedKfIdx].rotate}
                            min={-180}
                            max={180}
                            unit="°"
                            onChange={(v) =>
                              onUpdateClip({
                                keyframes: selectedClip.keyframes!.map((k, i) =>
                                  i === selectedKfIdx ? { ...k, rotate: v } : k
                                ),
                              })
                            }
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <RangeSlider
                            label="Opacity"
                            value={Math.round(selectedClip.keyframes[selectedKfIdx].opacity * 100)}
                            min={0}
                            max={100}
                            unit="%"
                            onChange={(v) =>
                              onUpdateClip({
                                keyframes: selectedClip.keyframes!.map((k, i) =>
                                  i === selectedKfIdx ? { ...k, opacity: v / 100 } : k
                                ),
                              })
                            }
                          />
                          <SelectField
                            label="Easing"
                            value={selectedClip.keyframes[selectedKfIdx].easing}
                            onChange={(e) =>
                              onUpdateClip({
                                keyframes: selectedClip.keyframes!.map((k, i) =>
                                  i === selectedKfIdx
                                    ? { ...k, easing: e.target.value as CapCutKeyframe["easing"] }
                                    : k
                                ),
                              })
                            }
                          >
                            <option value="ease-in-out">Smooth Ease</option>
                            <option value="linear">Linear</option>
                            <option value="bounce">Elastic Bounce</option>
                          </SelectField>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Stabilization & Camera Tracking */}
              <div className="grid grid-cols-2 gap-2">
                <RangeSlider
                  label="Stabilization"
                  value={Math.round((selectedClip.stabilization ?? 0) * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => onUpdateClip({ stabilization: v / 100 })}
                />
                <SelectField
                  label="Camera Tracking"
                  value={selectedClip.cameraTrack ?? "off"}
                  onChange={(e) =>
                    onUpdateClip({
                      cameraTrack: e.target.value as CapCutVisualClip["cameraTrack"],
                    })
                  }
                >
                  <option value="off">Off</option>
                  <option value="auto-motion">Auto Subject Follow</option>
                </SelectField>
              </div>

              {/* Geometric Mask */}
              <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
                <span className="text-[10px] font-mono uppercase text-nebula-400">Clip Mask</span>
                <SelectField
                  label="Mask Shape"
                  value={currentMask.shape}
                  onChange={(e) =>
                    onUpdateClip({ mask: { ...currentMask, shape: e.target.value as CapCutMaskShape } })
                  }
                >
                  <option value="none">No Mask</option>
                  <option value="circle">Circle</option>
                  <option value="rectangle">Rectangle</option>
                  <option value="rounded-rect">Rounded Card</option>
                  <option value="heart">Heart</option>
                  <option value="star">Star</option>
                  <option value="split-horizontal">Horizontal Strip</option>
                  <option value="split-vertical">Vertical Split</option>
                  <option value="filmstrip">Cinematic Letterbox</option>
                </SelectField>
                {currentMask.shape !== "none" && (
                  <>
                    <RangeSlider
                      label="Mask Size"
                      value={Math.round(currentMask.scale * 100)}
                      min={20}
                      max={135}
                      unit="%"
                      onChange={(v) => onUpdateClip({ mask: { ...currentMask, scale: v / 100 } })}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <RangeSlider
                        label="Center X"
                        value={Math.round(currentMask.x * 100)}
                        min={10}
                        max={90}
                        unit="%"
                        onChange={(v) => onUpdateClip({ mask: { ...currentMask, x: v / 100 } })}
                      />
                      <RangeSlider
                        label="Center Y"
                        value={Math.round(currentMask.y * 100)}
                        min={10}
                        max={90}
                        unit="%"
                        onChange={(v) => onUpdateClip({ mask: { ...currentMask, y: v / 100 } })}
                      />
                    </div>
                    <ToggleSwitch
                      label="Invert Mask Cutout"
                      checked={currentMask.invert}
                      onChange={(v) => onUpdateClip({ mask: { ...currentMask, invert: v } })}
                    />
                  </>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-foreground/50">Select a clip on V1 first.</p>
          )}
        </div>
      )}

      {/* ─── TAB 3: CUTOUT & RETOUCH (AI BG Removal, Chroma Key, Object Eraser, Face Retouch) ─── */}
      {tab === "cutout" && (
        <div className="space-y-3 flex-1 overflow-y-auto pr-1 min-h-0">
          {selectedClip ? (
            <>
              <div className="p-2.5 rounded-xl border border-quantum/25 bg-quantum/[0.04] space-y-2">
                <ToggleSwitch
                  label="AI Cutout / Chroma Key BG Removal"
                  checked={currentBg.enabled}
                  onChange={(v) => onUpdateClip({ bgRemoval: { ...currentBg, enabled: v } })}
                />
                {currentBg.enabled && (
                  <>
                    <SelectField
                      label="Removal Engine"
                      value={currentBg.mode}
                      onChange={(e) =>
                        onUpdateClip({
                          bgRemoval: {
                            ...currentBg,
                            mode: e.target.value as CapCutBgRemovalConfig["mode"],
                          },
                        })
                      }
                    >
                      <option value="smart-cutout">One-Click Smart Subject Cutout</option>
                      <option value="chroma-key">Chroma Key (Green / Blue Screen)</option>
                    </SelectField>
                    {currentBg.mode === "chroma-key" && (
                      <div className="flex items-end gap-2">
                        <div className="flex-1">
                          <ColorPickerField
                            label="Key Color"
                            value={currentBg.keyColor}
                            onChange={(c) =>
                              onUpdateClip({ bgRemoval: { ...currentBg, keyColor: c } })
                            }
                          />
                        </div>
                        <button
                          type="button"
                          onClick={onToggleEyedropper}
                          className={`px-2.5 py-2 rounded-lg text-[11px] font-mono border cursor-pointer flex items-center gap-1 ${
                            eyedropperActive
                              ? "border-quantum bg-quantum text-black font-semibold"
                              : "border-foreground/15 text-foreground/75"
                          }`}
                        >
                          <Pipette size={12} /> {eyedropperActive ? "Click Video…" : "Pick"}
                        </button>
                      </div>
                    )}
                    <RangeSlider
                      label="Edge Tolerance"
                      value={currentBg.similarity}
                      min={20}
                      max={160}
                      onChange={(v) => onUpdateClip({ bgRemoval: { ...currentBg, similarity: v } })}
                    />
                    <RangeSlider
                      label="Edge Smoothness"
                      value={currentBg.smoothness}
                      min={2}
                      max={60}
                      onChange={(v) => onUpdateClip({ bgRemoval: { ...currentBg, smoothness: v } })}
                    />
                    <SelectField
                      label="Replace Background With"
                      value={currentBg.replacement}
                      onChange={(e) =>
                        onUpdateClip({
                          bgRemoval: {
                            ...currentBg,
                            replacement: e.target.value as CapCutBgRemovalConfig["replacement"],
                          },
                        })
                      }
                    >
                      <option value="blur">Bokeh Portrait Blur</option>
                      <option value="gradient">Studio Gradient</option>
                      <option value="color">Solid Color</option>
                      <option value="transparent">Dark Transparent</option>
                    </SelectField>
                  </>
                )}
              </div>

              {/* Object Eraser / Privacy Remover */}
              <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-foreground/65">
                    Object / Watermark Eraser
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const reg: CapCutEraseRegion = {
                        id: `er-${Date.now()}`,
                        x: 0.8,
                        y: 0.16,
                        w: 0.18,
                        h: 0.1,
                        mode: "inpaint",
                      };
                      onUpdateClip({ eraseRegions: [...(selectedClip.eraseRegions ?? []), reg] });
                      setSelectedEraseId(reg.id);
                    }}
                    className="text-[10px] font-mono px-2 py-0.5 rounded bg-quantum/15 text-quantum cursor-pointer"
                  >
                    + Add Erase Box
                  </button>
                </div>
                {(selectedClip.eraseRegions ?? []).map((reg, i) => (
                  <div
                    key={reg.id}
                    onClick={() => setSelectedEraseId(reg.id)}
                    className={`p-2 rounded-lg border space-y-1.5 ${
                      selectedEraseId === reg.id ? "border-quantum/50" : "border-foreground/10"
                    }`}
                  >
                    <div className="flex justify-between items-center text-[11px]">
                      <span>Patch #{i + 1}</span>
                      <select
                        value={reg.mode}
                        onChange={(e) =>
                          onUpdateClip({
                            eraseRegions: selectedClip.eraseRegions!.map((r) =>
                              r.id === reg.id
                                ? { ...r, mode: e.target.value as CapCutEraseRegion["mode"] }
                                : r
                            ),
                          })
                        }
                        className="text-[10px] bg-background dark:bg-[#0b1024] text-foreground/90 border border-foreground/15 dark:border-white/15 rounded px-1.5 py-0.5"
                      >
                        <option value="inpaint">Smart Inpaint</option>
                        <option value="blur">Gaussian Blur</option>
                        <option value="pixelate">Mosaic Pixel</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateClip({
                            eraseRegions: selectedClip.eraseRegions!.filter((r) => r.id !== reg.id),
                          })
                        }
                        className="text-crimson cursor-pointer"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <RangeSlider
                        label="X"
                        value={Math.round(reg.x * 100)}
                        min={5}
                        max={95}
                        unit="%"
                        onChange={(v) =>
                          onUpdateClip({
                            eraseRegions: selectedClip.eraseRegions!.map((r) =>
                              r.id === reg.id ? { ...r, x: v / 100 } : r
                            ),
                          })
                        }
                      />
                      <RangeSlider
                        label="Y"
                        value={Math.round(reg.y * 100)}
                        min={5}
                        max={95}
                        unit="%"
                        onChange={(v) =>
                          onUpdateClip({
                            eraseRegions: selectedClip.eraseRegions!.map((r) =>
                              r.id === reg.id ? { ...r, y: v / 100 } : r
                            ),
                          })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <RangeSlider
                        label="Width"
                        value={Math.round(reg.w * 100)}
                        min={4}
                        max={60}
                        unit="%"
                        onChange={(v) =>
                          onUpdateClip({
                            eraseRegions: selectedClip.eraseRegions!.map((r) =>
                              r.id === reg.id ? { ...r, w: v / 100 } : r
                            ),
                          })
                        }
                      />
                      <RangeSlider
                        label="Height"
                        value={Math.round(reg.h * 100)}
                        min={4}
                        max={60}
                        unit="%"
                        onChange={(v) =>
                          onUpdateClip({
                            eraseRegions: selectedClip.eraseRegions!.map((r) =>
                              r.id === reg.id ? { ...r, h: v / 100 } : r
                            ),
                          })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Face / Body Portrait Retouching */}
              <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-amber-400">
                  Face &amp; Portrait Retouching
                </span>
                <RangeSlider
                  label="Skin Soft Smooth"
                  value={Math.round(currentRetouch.smoothSkin * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) =>
                    onUpdateClip({ retouch: { ...currentRetouch, smoothSkin: v / 100 } })
                  }
                />
                <RangeSlider
                  label="Brighten Complexion"
                  value={Math.round(currentRetouch.brightenFace * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) =>
                    onUpdateClip({ retouch: { ...currentRetouch, brightenFace: v / 100 } })
                  }
                />
                <RangeSlider
                  label="Warm Studio Glow"
                  value={Math.round(currentRetouch.warmGlow * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) =>
                    onUpdateClip({ retouch: { ...currentRetouch, warmGlow: v / 100 } })
                  }
                />
              </div>
            </>
          ) : (
            <p className="text-xs text-foreground/50">Select a clip on V1 first.</p>
          )}
        </div>
      )}

      {/* ─── TAB 4: COLOR & VISUAL EFFECTS (Presets, LUTs, Color Wheels, Curves, AI Auto Color, Tracking FX) ─── */}
      {tab === "color" && (
        <div className="space-y-3 flex-1 overflow-y-auto pr-1 min-h-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onChangeFilterScope("clip")}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono border cursor-pointer ${
                  filterScope === "clip"
                    ? "border-quantum bg-quantum/15 text-quantum"
                    : "border-foreground/15 text-foreground/65"
                }`}
              >
                Clip
              </button>
              <button
                type="button"
                onClick={() => onChangeFilterScope("global")}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono border cursor-pointer ${
                  filterScope === "global"
                    ? "border-nebula bg-nebula/15 text-nebula-400"
                    : "border-foreground/15 text-foreground/65"
                }`}
              >
                Whole Video
              </button>
            </div>
            <button
              type="button"
              onClick={onAiAutoColor}
              className="px-2 py-1 rounded-lg text-[10px] font-mono bg-amber-500/20 border border-amber-500/40 text-amber-400 hover:bg-amber-500/30 cursor-pointer"
            >
              ✨ AI Auto Color
            </button>
            {filterScope === "clip" && selectedClip && (
              <button
                type="button"
                onClick={onApplyFilterToAll}
                className="text-[10px] font-mono text-quantum hover:underline cursor-pointer"
              >
                Apply All
              </button>
            )}
          </div>

          {/* Preset Filters */}
          <div className="grid grid-cols-2 gap-1.5">
            {VIDEO_GRADING_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updateFilterTarget({ filterPreset: p.id })}
                className={`px-2 py-1 rounded-lg text-[11px] border text-left cursor-pointer ${
                  activeFilterTarget.filterPreset === p.id
                    ? "border-quantum bg-quantum/15 text-quantum font-semibold"
                    : "border-foreground/12 text-foreground/75 hover:border-quantum/40"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* 3D LUT Pack + Custom .cube */}
          <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-quantum">3D LUTs</span>
              <label className="text-[10px] font-mono text-quantum hover:underline cursor-pointer flex items-center gap-1">
                <Upload size={10} /> Load .cube
                <input
                  type="file"
                  accept=".cube,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const parsed = parseCubeLut(await f.text());
                    updateFilterTarget({ lutPreset: "custom", customLut: parsed, lutIntensity: 0.85 });
                  }}
                />
              </label>
            </div>
            <SelectField
              label="LUT Preset"
              value={activeFilterTarget.lutPreset ?? "none"}
              onChange={(e) => updateFilterTarget({ lutPreset: e.target.value as CapCutLutId })}
            >
              <option value="none">None</option>
              <option value="teal-orange">Blockbuster Teal &amp; Orange</option>
              <option value="kodak-portra">Kodak Portra 400 Film</option>
              <option value="fuji-velvia">Fuji Velvia Vivid</option>
              <option value="noir-silver">Silver Halide Noir</option>
              <option value="cyber-neon">Cyber Neon Blue</option>
              <option value="warm-sunset">Golden Hour Warm</option>
              {activeFilterTarget.customLut && (
                <option value="custom">Custom: {activeFilterTarget.customLut.title}</option>
              )}
            </SelectField>
            {(activeFilterTarget.lutPreset ?? "none") !== "none" && (
              <RangeSlider
                label="LUT Intensity"
                value={Math.round((activeFilterTarget.lutIntensity ?? 0.85) * 100)}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => updateFilterTarget({ lutIntensity: v / 100 })}
              />
            )}
          </div>

          {/* 3-Way Color Wheels */}
          <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-foreground/65">Color Wheels</span>
              <div className="flex gap-1">
                {(["lift", "gamma", "gain"] as const).map((wk) => (
                  <button
                    key={wk}
                    type="button"
                    onClick={() => setActiveWheelTab(wk)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase border cursor-pointer ${
                      activeWheelTab === wk
                        ? "border-quantum bg-quantum/15 text-quantum"
                        : "border-foreground/12 text-foreground/60"
                    }`}
                  >
                    {wk === "lift" ? "Shadows" : wk === "gamma" ? "Mids" : "Highs"}
                  </button>
                ))}
              </div>
            </div>
            {(["Red", "Green", "Blue"] as const).map((chLabel, ci) => (
              <RangeSlider
                key={chLabel}
                label={`${activeWheelTab.toUpperCase()} ${chLabel}`}
                value={Math.round(currentWheels[activeWheelTab][ci] * 100)}
                min={-35}
                max={35}
                onChange={(v) => {
                  const tuple: [number, number, number] = [...currentWheels[activeWheelTab]];
                  tuple[ci] = v / 100;
                  updateFilterTarget({
                    colorWheels: { ...currentWheels, [activeWheelTab]: tuple },
                  });
                }}
              />
            ))}
          </div>

          {/* Tone Curves */}
          <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-foreground/65">Tone Curve</span>
            <RangeSlider
              label="Shadows Lift"
              value={currentCurve.shadows}
              min={-40}
              max={40}
              onChange={(v) => updateFilterTarget({ toneCurve: { ...currentCurve, shadows: v } })}
            />
            <RangeSlider
              label="Midtones"
              value={currentCurve.midtones}
              min={-40}
              max={40}
              onChange={(v) => updateFilterTarget({ toneCurve: { ...currentCurve, midtones: v } })}
            />
            <RangeSlider
              label="Highlights"
              value={currentCurve.highlights}
              min={-40}
              max={40}
              onChange={(v) => updateFilterTarget({ toneCurve: { ...currentCurve, highlights: v } })}
            />
          </div>

          {/* Standard Color Sliders + Flicker Removal */}
          <RangeSlider
            label="Exposure"
            value={activeFilterTarget.colorAdjust.exposure}
            min={-40}
            max={40}
            onChange={(v) =>
              updateFilterTarget({
                colorAdjust: { ...activeFilterTarget.colorAdjust, exposure: v },
              })
            }
          />
          <RangeSlider
            label="Contrast"
            value={activeFilterTarget.colorAdjust.contrast}
            min={-40}
            max={40}
            onChange={(v) =>
              updateFilterTarget({
                colorAdjust: { ...activeFilterTarget.colorAdjust, contrast: v },
              })
            }
          />
          <RangeSlider
            label="Saturation"
            value={activeFilterTarget.colorAdjust.saturation}
            min={-100}
            max={100}
            onChange={(v) =>
              updateFilterTarget({
                colorAdjust: { ...activeFilterTarget.colorAdjust, saturation: v },
              })
            }
          />
          <RangeSlider
            label="Temperature"
            value={activeFilterTarget.colorAdjust.temperature}
            min={-45}
            max={45}
            onChange={(v) =>
              updateFilterTarget({
                colorAdjust: { ...activeFilterTarget.colorAdjust, temperature: v },
              })
            }
          />
          <RangeSlider
            label="Flicker Removal (Deflicker)"
            value={Math.round((activeFilterTarget.deflicker ?? 0) * 100)}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => updateFilterTarget({ deflicker: v / 100 })}
          />

          {/* Body-Tracking & Visual Effects */}
          <div className="pt-2 border-t border-foreground/10 space-y-2">
            <SelectField
              label="Video &amp; Body-Tracking Effects"
              value={activeFilterTarget.visualEffect ?? "none"}
              onChange={(e) =>
                updateFilterTarget({
                  visualEffect: e.target.value as CapCutVisualEffectKind,
                })
              }
            >
              {(["Body & Tracking", "Light & Atmosphere", "Retro & Stylize"] as const).map((grp) => (
                <optgroup key={grp} label={grp}>
                  {VISUAL_EFFECT_CATALOG.filter((e) => e.group === grp).map((ef) => (
                    <option key={ef.id} value={ef.id}>
                      {ef.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
            {(activeFilterTarget.visualEffect ?? "none") !== "none" && (
              <RangeSlider
                label="Effect Intensity"
                value={Math.round((activeFilterTarget.visualEffectIntensity ?? 0.75) * 100)}
                min={10}
                max={100}
                unit="%"
                onChange={(v) => updateFilterTarget({ visualEffectIntensity: v / 100 })}
              />
            )}
            <RangeSlider
              label="Vignette"
              value={Math.round(activeFilterTarget.vignette * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => updateFilterTarget({ vignette: v / 100 })}
            />
            <RangeSlider
              label="Film Grain"
              value={Math.round(activeFilterTarget.grain * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => updateFilterTarget({ grain: v / 100 })}
            />
            <RangeSlider
              label="RGB Glitch"
              value={Math.round(activeFilterTarget.glitch * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => updateFilterTarget({ glitch: v / 100 })}
            />
            <ToggleSwitch
              label="VHS Retro Scanlines"
              checked={activeFilterTarget.vhs}
              onChange={(v) => updateFilterTarget({ vhs: v })}
            />
          </div>
        </div>
      )}

      {/* ─── TAB 5: AUDIO & SPEECH (Mixer, Beat Sync, Speed/Pitch, Cleanup, Voice FX, TTS) ─── */}
      {tab === "audio" && (
        <div className="space-y-3 flex-1 overflow-y-auto pr-1 min-h-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-olive-500">
              Multi-Track Audio Mixer ({audioTracks.length} A1)
            </span>
            <label className="text-[11px] font-mono text-olive-500 hover:underline cursor-pointer flex items-center gap-1">
              <Plus size={11} /> Add Sound
              <input
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const fs = Array.from(e.target.files ?? []);
                  if (fs.length) void onIngestAudioFiles(fs);
                }}
              />
            </label>
          </div>

          {selectedAudio && (
            <div className="space-y-2 p-2.5 rounded-xl border border-olive/25 bg-olive/[0.06]">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onSelectAudio(selectedAudio.id)}
                  className="truncate text-left"
                >
                  🎵 {selectedAudio.name}
                </button>
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAudio(selectedAudio.id, { solo: !selectedAudio.solo })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                      selectedAudio.solo
                        ? "border-amber-400 bg-amber-500/20 text-amber-300"
                        : "border-foreground/15 text-foreground/60"
                    }`}
                  >
                    Solo
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAudio(selectedAudio.id)}
                    className="text-crimson cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Audio Time Placement & Multi-Layer Lane */}
              <div className="p-2 rounded-lg bg-foreground/[0.03] border border-foreground/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase text-foreground/55">
                    Timing &amp; Track Layer
                  </span>
                  <select
                    value={selectedAudio.lane ?? 0}
                    onChange={(e) =>
                      onUpdateAudio(selectedAudio.id, { lane: Number(e.target.value) })
                    }
                    className="text-[10px] font-mono px-2 py-0.5 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-foreground/90"
                  >
                    {Array.from(
                      { length: Math.max(audioLayerCount, (selectedAudio.lane ?? 0) + 1) },
                      (_, i) => (
                        <option key={i} value={i}>
                          Layer A{i + 1}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="text-[9px] font-mono uppercase text-foreground/50">
                      Start (s)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={selectedAudio.startSec}
                      onChange={(e) =>
                        onUpdateAudio(selectedAudio.id, {
                          startSec: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2 py-1 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="text-[9px] font-mono uppercase text-foreground/50">
                      Duration (s)
                    </span>
                    <input
                      type="number"
                      min={0.2}
                      step={0.1}
                      value={selectedAudio.durationSec}
                      onChange={(e) =>
                        onUpdateAudio(selectedAudio.id, {
                          durationSec: Math.max(0.2, Number(e.target.value) || 0.2),
                        })
                      }
                      className="w-full px-2 py-1 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs font-mono"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() => onUpdateAudio(selectedAudio.id, { startSec: 0 })}
                    className="px-2 py-0.5 rounded border border-olive/35 bg-olive/10 text-olive-400 hover:bg-olive/20 cursor-pointer"
                  >
                    Start 00:00
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAudio(selectedAudio.id, {
                        startSec: Number(playheadSec.toFixed(2)),
                      })
                    }
                    className="px-2 py-0.5 rounded border border-foreground/15 text-foreground/70 hover:border-quantum cursor-pointer"
                  >
                    @ Playhead
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAudio(selectedAudio.id, {
                        startSec: Math.max(0, Number((selectedAudio.startSec - 0.1).toFixed(2))),
                      })
                    }
                    className="px-1.5 py-0.5 rounded border border-foreground/15 text-foreground/70 cursor-pointer"
                  >
                    -0.1s
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAudio(selectedAudio.id, {
                        startSec: Number((selectedAudio.startSec + 0.1).toFixed(2)),
                      })
                    }
                    className="px-1.5 py-0.5 rounded border border-foreground/15 text-foreground/70 cursor-pointer"
                  >
                    +0.1s
                  </button>
                </div>
              </div>

              <RangeSlider
                label="Track Volume"
                value={selectedAudio.muted ? 0 : Math.round(selectedAudio.volume * 100)}
                min={0}
                max={200}
                unit="%"
                onChange={(v) =>
                  onUpdateAudio(selectedAudio.id, { volume: v / 100, muted: v === 0 })
                }
              />
              <div className="grid grid-cols-2 gap-2">
                <RangeSlider
                  label="Audio Speed"
                  value={selectedAudio.speed ?? 1}
                  min={0.5}
                  max={2}
                  step={0.05}
                  unit="×"
                  onChange={(v) => onUpdateAudio(selectedAudio.id, { speed: v })}
                />
                <RangeSlider
                  label="Pitch Shift"
                  value={selectedAudio.pitchSemitones ?? 0}
                  min={-12}
                  max={12}
                  step={1}
                  unit="st"
                  onChange={(v) => onUpdateAudio(selectedAudio.id, { pitchSemitones: v })}
                />
              </div>

              {/* Beat Detection & Auto-Match */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <ToolbarBtn
                  variant="secondary"
                  disabled={audioBusy !== null}
                  onClick={() => void onDetectBeats(selectedAudio)}
                >
                  <Activity size={11} />{" "}
                  {selectedAudio.bpm
                    ? `${selectedAudio.bpm} BPM (${selectedAudio.beatsSec?.length ?? 0})`
                    : "Detect Beats"}
                </ToolbarBtn>
                {selectedAudio.beatsSec && selectedAudio.beatsSec.length > 0 && (
                  <ToolbarBtn variant="secondary" onClick={onMatchClipsToBeats}>
                    ⚡ Match V1 to Beats
                  </ToolbarBtn>
                )}
              </div>

              {/* Vocal Cleanup & Voice Filters */}
              <div className="pt-1.5 border-t border-foreground/10 space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-foreground/55 block">
                  Voice Cleanup &amp; Filters {audioBusy ? `(${audioBusy}…)` : ""}
                </span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    disabled={audioBusy !== null}
                    onClick={() => void onProcessVoiceCleanup(selectedAudio, "vocal-isolate")}
                    className="px-2 py-1 rounded text-[10px] font-mono border border-foreground/15 hover:border-quantum cursor-pointer disabled:opacity-40"
                  >
                    Isolate Vocals
                  </button>
                  <button
                    type="button"
                    disabled={audioBusy !== null}
                    onClick={() => void onProcessVoiceCleanup(selectedAudio, "vocal-remove")}
                    className="px-2 py-1 rounded text-[10px] font-mono border border-foreground/15 hover:border-quantum cursor-pointer disabled:opacity-40"
                  >
                    Remove Vocals
                  </button>
                  <button
                    type="button"
                    disabled={audioBusy !== null}
                    onClick={() => void onProcessVoiceCleanup(selectedAudio, "noise-reduce")}
                    className="px-2 py-1 rounded text-[10px] font-mono border border-foreground/15 hover:border-quantum cursor-pointer disabled:opacity-40"
                  >
                    Reduce Noise
                  </button>
                  <button
                    type="button"
                    disabled={audioBusy !== null}
                    onClick={() => void onProcessVoiceCleanup(selectedAudio, "normalize")}
                    className="px-2 py-1 rounded text-[10px] font-mono border border-foreground/15 hover:border-quantum cursor-pointer disabled:opacity-40"
                  >
                    Normalize -14 LUFS
                  </button>
                  <button
                    type="button"
                    disabled={audioBusy !== null}
                    onClick={() => void onProcessVoiceCleanup(selectedAudio, "remove-silence")}
                    className="col-span-2 px-2 py-1 rounded text-[10px] font-mono border border-foreground/15 hover:border-quantum cursor-pointer disabled:opacity-40"
                  >
                    Remove Silences &amp; Dead Fillers
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <select
                    value={voiceFilterPick}
                    onChange={(e) => setVoiceFilterPick(e.target.value as CapCutVoiceFilter)}
                    className="flex-1 text-xs rounded-lg border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-foreground/90 px-2 py-1"
                  >
                    <option value="podcast">Voice: Podcast Warm</option>
                    <option value="chipmunk">Voice: Chipmunk High</option>
                    <option value="deep">Voice: Deep Movie</option>
                    <option value="robot">Voice: Robot</option>
                    <option value="radio">Voice: Vintage Radio</option>
                    <option value="lofi">Voice: Lo-Fi Tape</option>
                    <option value="reverb">FX: Hall Reverb</option>
                    <option value="echo">FX: Canyon Echo</option>
                    <option value="8d-audio">FX: 8D Spatial</option>
                  </select>
                  <ToolbarBtn
                    variant="secondary"
                    disabled={audioBusy !== null}
                    onClick={() => void onProcessVoiceCleanup(selectedAudio, voiceFilterPick)}
                  >
                    Apply FX
                  </ToolbarBtn>
                </div>
              </div>

              <ToggleSwitch
                label="Loop Track"
                checked={selectedAudio.loop}
                onChange={(v) => onUpdateAudio(selectedAudio.id, { loop: v })}
              />
            </div>
          )}

          {/* V1 Clip Volume Mixer */}
          <div className="pt-2 border-t border-foreground/10 space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-foreground/55">
              V1 Video Clip Audio Levels
            </span>
            {clips
              .filter((c) => c.kind === "video")
              .map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate flex-1">{c.name}</span>
                  <button
                    type="button"
                    onClick={() => void onExtractClipAudio(c)}
                    className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-olive/15 text-olive-500 cursor-pointer"
                    title="Extract to A1"
                  >
                    Extract
                  </button>
                </div>
              ))}
          </div>

          {/* Text-to-Speech Voiceover Generator */}
          <div className="p-2.5 rounded-xl border border-quantum/25 bg-quantum/[0.04] space-y-2">
            <span className="text-[10px] font-mono uppercase text-quantum flex items-center gap-1">
              <Mic size={10} /> Text-to-Speech (TTS) Voiceover
            </span>
            <textarea
              rows={2}
              value={ttsScript}
              onChange={(e) => setTtsScript(e.target.value)}
              placeholder="Enter voiceover script…"
              className="w-full p-2 rounded-lg border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs text-foreground/90"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <SelectField
                label="Voice Persona"
                value={ttsPersona}
                onChange={(e) => setTtsPersona(e.target.value as typeof ttsPersona)}
              >
                <option value="narrator">Warm Narrator</option>
                <option value="bright">Upbeat Bright</option>
                <option value="deep">Deep Trailer</option>
                <option value="robot">Synth Robot</option>
              </SelectField>
              <RangeSlider
                label="Rate"
                value={ttsSpeed}
                min={0.7}
                max={1.6}
                step={0.1}
                unit="×"
                onChange={setTtsSpeed}
              />
            </div>
            <ToggleSwitch
              label="Also add matching Auto Caption (T1)"
              checked={ttsAutoCap}
              onChange={setTtsAutoCap}
            />
            <ToolbarBtn
              className="w-full"
              onClick={() => void onGenerateTts(ttsScript, ttsPersona, ttsSpeed, ttsAutoCap)}
            >
              Speak &amp; Add to A1 Track
            </ToolbarBtn>
          </div>
        </div>
      )}

      {/* ─── TAB 6: TEXT, TEMPLATES, AUTO CAPTIONS & OVERLAYS (O1 / T1) ─── */}
      {tab === "text" && (
        <div className="space-y-3 flex-1 overflow-y-auto pr-1 min-h-0">
          {/* Selected PiP / Overlay Inspector if one exists & selected */}
          {selectedOverlay && (
            <div className="p-2.5 rounded-xl border border-nebula/35 bg-nebula/[0.06] space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="truncate flex items-center gap-1 text-nebula-300">
                  <Layers size={11} /> O{(selectedOverlay.layer ?? 0) + 1}: {selectedOverlay.name}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(selectedOverlay.kind === "video" || selectedOverlay.kind === "image") &&
                    onPromoteOverlayToV1 && (
                      <button
                        type="button"
                        onClick={() => onPromoteOverlayToV1(selectedOverlay.id)}
                        className="px-1.5 py-0.5 rounded border border-quantum/35 text-[10px] font-mono text-quantum hover:bg-quantum/15 cursor-pointer"
                        title="Move this media onto Main Track V1"
                      >
                        To V1
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => onDeleteOverlay(selectedOverlay.id)}
                    className="text-crimson cursor-pointer"
                    title="Delete overlay"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Layer + Precision Start / End Time Range Editor */}
              <div className="p-2 rounded-lg bg-foreground/[0.03] border border-foreground/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase text-foreground/55">
                    Overlay Timing &amp; Layer
                  </span>
                  <select
                    value={selectedOverlay.layer ?? 0}
                    onChange={(e) =>
                      onUpdateOverlay(selectedOverlay.id, { layer: Number(e.target.value) })
                    }
                    className="text-[10px] font-mono px-2 py-0.5 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-foreground/90"
                  >
                    {Array.from(
                      { length: Math.max(overlayLayerCount, (selectedOverlay.layer ?? 0) + 1) },
                      (_, i) => (
                        <option key={i} value={i}>
                          Layer O{i + 1}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="text-[9px] font-mono uppercase text-foreground/50">
                      Start (s)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={selectedOverlay.startSec}
                      onChange={(e) => {
                        const s = Math.max(0, Number(e.target.value) || 0);
                        const span = Math.max(0.25, selectedOverlay.endSec - selectedOverlay.startSec);
                        onUpdateOverlay(selectedOverlay.id, {
                          startSec: Number(s.toFixed(2)),
                          endSec:
                            selectedOverlay.endSec <= s
                              ? Number((s + span).toFixed(2))
                              : selectedOverlay.endSec,
                        });
                      }}
                      className="w-full px-2 py-1 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="text-[9px] font-mono uppercase text-foreground/50">
                      End (s)
                    </span>
                    <input
                      type="number"
                      min={0.25}
                      step={0.1}
                      value={selectedOverlay.endSec}
                      onChange={(e) => {
                        const end = Math.max(
                          selectedOverlay.startSec + 0.25,
                          Number(e.target.value) || 0.25
                        );
                        onUpdateOverlay(selectedOverlay.id, {
                          endSec: Number(end.toFixed(2)),
                        });
                      }}
                      className="w-full px-2 py-1 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs font-mono"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() => {
                      const span = Math.max(0.25, selectedOverlay.endSec - selectedOverlay.startSec);
                      onUpdateOverlay(selectedOverlay.id, {
                        startSec: 0,
                        endSec: Number(span.toFixed(2)),
                      });
                    }}
                    className="px-2 py-0.5 rounded border border-nebula/40 bg-nebula/15 text-nebula-300 hover:bg-nebula/25 cursor-pointer"
                  >
                    Start 00:00
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const span = Math.max(0.25, selectedOverlay.endSec - selectedOverlay.startSec);
                      const s = Number(playheadSec.toFixed(2));
                      onUpdateOverlay(selectedOverlay.id, {
                        startSec: s,
                        endSec: Number((s + span).toFixed(2)),
                      });
                    }}
                    className="px-2 py-0.5 rounded border border-foreground/15 text-foreground/70 hover:border-quantum cursor-pointer"
                  >
                    @ Playhead
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateOverlay(selectedOverlay.id, {
                        startSec: 0,
                        endSec: Number(Math.max(0.5, totalDuration).toFixed(2)),
                      })
                    }
                    className="px-2 py-0.5 rounded border border-foreground/15 text-foreground/70 hover:border-quantum cursor-pointer"
                  >
                    Full Video
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateOverlay(selectedOverlay.id, {
                        x: 0.5,
                        y: 0.5,
                        scale: 1,
                        borderRadius: 0,
                      })
                    }
                    className="px-2 py-0.5 rounded border border-quantum/40 bg-quantum/12 text-quantum hover:bg-quantum/20 cursor-pointer"
                  >
                    Fit Screen (100%)
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <RangeSlider
                  label="X"
                  value={Math.round(selectedOverlay.x * 100)}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) => onUpdateOverlay(selectedOverlay.id, { x: v / 100 })}
                />
                <RangeSlider
                  label="Y"
                  value={Math.round(selectedOverlay.y * 100)}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) => onUpdateOverlay(selectedOverlay.id, { y: v / 100 })}
                />
                <RangeSlider
                  label="Size"
                  value={Math.round(selectedOverlay.scale * 100)}
                  min={6}
                  max={150}
                  unit="%"
                  onChange={(v) => onUpdateOverlay(selectedOverlay.id, { scale: v / 100 })}
                />
                <RangeSlider
                  label="Roundness"
                  value={selectedOverlay.borderRadius ?? 0}
                  min={0}
                  max={50}
                  unit="%"
                  onChange={(v) => onUpdateOverlay(selectedOverlay.id, { borderRadius: v })}
                />
                <RangeSlider
                  label="Width (H)"
                  value={Math.round((selectedOverlay.scaleX ?? 1) * 100)}
                  min={20}
                  max={250}
                  unit="%"
                  defaultValue={100}
                  onChange={(v) =>
                    onUpdateOverlay(selectedOverlay.id, { scaleX: v / 100 })
                  }
                />
                <RangeSlider
                  label="Height (V)"
                  value={Math.round((selectedOverlay.scaleY ?? 1) * 100)}
                  min={20}
                  max={250}
                  unit="%"
                  defaultValue={100}
                  onChange={(v) =>
                    onUpdateOverlay(selectedOverlay.id, { scaleY: v / 100 })
                  }
                />
                <RangeSlider
                  label="Opacity"
                  value={Math.round(selectedOverlay.opacity * 100)}
                  min={5}
                  max={100}
                  unit="%"
                  defaultValue={100}
                  onChange={(v) =>
                    onUpdateOverlay(selectedOverlay.id, { opacity: v / 100 })
                  }
                />
                <RangeSlider
                  label="Rotation"
                  value={selectedOverlay.rotateDeg ?? 0}
                  min={-180}
                  max={180}
                  unit="°"
                  defaultValue={0}
                  onChange={(v) =>
                    onUpdateOverlay(selectedOverlay.id, { rotateDeg: v })
                  }
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOverlay(selectedOverlay.id, {
                      flipH: !selectedOverlay.flipH,
                    })
                  }
                  className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                    selectedOverlay.flipH
                      ? "border-quantum bg-quantum/15 text-quantum"
                      : "border-foreground/15 text-foreground/65"
                  }`}
                >
                  Flip H
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOverlay(selectedOverlay.id, {
                      flipV: !selectedOverlay.flipV,
                    })
                  }
                  className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                    selectedOverlay.flipV
                      ? "border-quantum bg-quantum/15 text-quantum"
                      : "border-foreground/15 text-foreground/65"
                  }`}
                >
                  Flip V
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOverlay(selectedOverlay.id, {
                      scale: 1,
                      scaleX: 1,
                      scaleY: 1,
                      rotateDeg: 0,
                      flipH: false,
                      flipV: false,
                      opacity: 1,
                    })
                  }
                  className="ml-auto px-2 py-1 rounded-lg border border-foreground/15 text-[10px] font-mono text-foreground/65 hover:text-quantum cursor-pointer"
                >
                  Reset Transform
                </button>
              </div>
              {selectedOverlay.kind === "video" && (
                <RangeSlider
                  label="PiP Audio Vol"
                  value={selectedOverlay.muted ? 0 : Math.round((selectedOverlay.volume ?? 1) * 100)}
                  min={0}
                  max={150}
                  unit="%"
                  onChange={(v) =>
                    onUpdateOverlay(selectedOverlay.id, { volume: v / 100, muted: v === 0 })
                  }
                />
              )}
              <ToggleSwitch
                label="Track Subject Motion (Follow Moving Object)"
                checked={Boolean(selectedOverlay.trackMotion)}
                onChange={(v) => onUpdateOverlay(selectedOverlay.id, { trackMotion: v })}
              />
            </div>
          )}

          {/* Animated Text Templates */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-amber-400">
                Text Templates &amp; Titles (T1)
              </span>
              <button
                type="button"
                onClick={() => onAddTitle()}
                className="text-[11px] font-mono text-quantum hover:underline cursor-pointer"
              >
                + Add Title
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {TEXT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    if (titles[selectedTitleIdx]) {
                      onUpdateTitle(selectedTitleIdx, {
                        fontFamily: tpl.fontFamily,
                        stylePreset: tpl.stylePreset,
                        animation: tpl.animation,
                        color: tpl.color,
                        bgColor: tpl.bgColor,
                        fontSize: tpl.fontSize,
                        uppercase: tpl.uppercase,
                      });
                    } else {
                      onAddTitle({
                        text: tpl.label,
                        fontFamily: tpl.fontFamily,
                        stylePreset: tpl.stylePreset,
                        animation: tpl.animation,
                        color: tpl.color,
                        bgColor: tpl.bgColor,
                        fontSize: tpl.fontSize,
                        uppercase: tpl.uppercase,
                      });
                    }
                  }}
                  className="px-2 py-1 rounded-lg border border-foreground/12 hover:border-amber-400 text-[10px] font-medium text-left truncate cursor-pointer"
                >
                  ✨ {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {titles[selectedTitleIdx] && (
            <div className="space-y-2.5 p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03]">
              <InputField
                label="Caption / Title Text"
                value={titles[selectedTitleIdx].text}
                onChange={(e) => onUpdateTitle(selectedTitleIdx, { text: e.target.value })}
              />

              {/* Layer + Start / End Timing Controls for Caption / Title */}
              <div className="p-2 rounded-lg bg-foreground/[0.03] border border-foreground/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase text-foreground/55">
                    Text Timing &amp; Layer
                  </span>
                  <select
                    value={titles[selectedTitleIdx].layer ?? 0}
                    onChange={(e) =>
                      onUpdateTitle(selectedTitleIdx, { layer: Number(e.target.value) })
                    }
                    className="text-[10px] font-mono px-2 py-0.5 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-foreground/90"
                  >
                    {Array.from(
                      {
                        length: Math.max(
                          textLayerCount,
                          (titles[selectedTitleIdx].layer ?? 0) + 1
                        ),
                      },
                      (_, i) => (
                        <option key={i} value={i}>
                          Layer T{i + 1}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="text-[9px] font-mono uppercase text-foreground/50">
                      Start (s)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={titles[selectedTitleIdx].startSec}
                      onChange={(e) => {
                        const s = Math.max(0, Number(e.target.value) || 0);
                        const span = Math.max(
                          0.25,
                          titles[selectedTitleIdx].endSec - titles[selectedTitleIdx].startSec
                        );
                        onUpdateTitle(selectedTitleIdx, {
                          startSec: Number(s.toFixed(2)),
                          endSec:
                            titles[selectedTitleIdx].endSec <= s
                              ? Number((s + span).toFixed(2))
                              : titles[selectedTitleIdx].endSec,
                        });
                      }}
                      className="w-full px-2 py-1 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="text-[9px] font-mono uppercase text-foreground/50">
                      End (s)
                    </span>
                    <input
                      type="number"
                      min={0.25}
                      step={0.1}
                      value={titles[selectedTitleIdx].endSec}
                      onChange={(e) => {
                        const end = Math.max(
                          titles[selectedTitleIdx].startSec + 0.25,
                          Number(e.target.value) || 0.25
                        );
                        onUpdateTitle(selectedTitleIdx, {
                          endSec: Number(end.toFixed(2)),
                        });
                      }}
                      className="w-full px-2 py-1 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs font-mono"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() => {
                      const span = Math.max(
                        0.25,
                        titles[selectedTitleIdx].endSec - titles[selectedTitleIdx].startSec
                      );
                      onUpdateTitle(selectedTitleIdx, {
                        startSec: 0,
                        endSec: Number(span.toFixed(2)),
                      });
                    }}
                    className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 cursor-pointer"
                  >
                    Start 00:00
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const span = Math.max(
                        0.25,
                        titles[selectedTitleIdx].endSec - titles[selectedTitleIdx].startSec
                      );
                      const s = Number(playheadSec.toFixed(2));
                      onUpdateTitle(selectedTitleIdx, {
                        startSec: s,
                        endSec: Number((s + span).toFixed(2)),
                      });
                    }}
                    className="px-2 py-0.5 rounded border border-foreground/15 text-foreground/70 hover:border-quantum cursor-pointer"
                  >
                    @ Playhead
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTitle(selectedTitleIdx, {
                        startSec: 0,
                        endSec: Number(Math.max(0.5, totalDuration).toFixed(2)),
                      })
                    }
                    className="px-2 py-0.5 rounded border border-foreground/15 text-foreground/70 hover:border-quantum cursor-pointer"
                  >
                    Full Video
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 items-start">
                <SelectField
                  label="Font Family"
                  value={titles[selectedTitleIdx].fontFamily ?? "sans"}
                  onChange={(e) =>
                    onUpdateTitle(selectedTitleIdx, {
                      fontFamily: e.target.value as CaptionFontFamily,
                    })
                  }
                >
                  <option value="sans">Modern Sans</option>
                  <option value="impact">Impact Bold</option>
                  <option value="serif">Editorial Serif</option>
                  <option value="mono">Cyber Mono</option>
                  <option value="handwritten">Vlog Handwritten</option>
                </SelectField>
                <SelectField
                  label="Animation"
                  value={titles[selectedTitleIdx].animation}
                  onChange={(e) =>
                    onUpdateTitle(selectedTitleIdx, {
                      animation: e.target.value as TitleAnimationKind,
                    })
                  }
                >
                  <option value="karaoke">Karaoke Highlight</option>
                  <option value="slide-up">Slide Up</option>
                  <option value="pop">Pop Bounce</option>
                  <option value="bounce">Jump Bounce</option>
                  <option value="typewriter">Typewriter</option>
                  <option value="glitch-text">Glitch Shake</option>
                  <option value="zoom-in">Slow Zoom</option>
                  <option value="lower-third">Lower Third</option>
                  <option value="fade">Fade</option>
                </SelectField>
              </div>

              <RangeSlider
                label="Font Size"
                value={titles[selectedTitleIdx].fontSize}
                min={18}
                max={96}
                unit="px"
                onChange={(v) => onUpdateTitle(selectedTitleIdx, { fontSize: v })}
              />

              <div className="grid grid-cols-2 gap-2.5 items-start">
                <ColorPickerField
                  label="Text Color"
                  value={titles[selectedTitleIdx].color}
                  onChange={(c) => onUpdateTitle(selectedTitleIdx, { color: c })}
                />
                <ColorPickerField
                  label="BG Pill"
                  value={
                    titles[selectedTitleIdx].bgColor?.startsWith("#")
                      ? titles[selectedTitleIdx].bgColor
                      : "#000000"
                  }
                  onChange={(c) => onUpdateTitle(selectedTitleIdx, { bgColor: c })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <RangeSlider
                  label="Pos X"
                  value={Math.round(titles[selectedTitleIdx].x * 100)}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) => onUpdateTitle(selectedTitleIdx, { x: v / 100 })}
                />
                <RangeSlider
                  label="Pos Y"
                  value={Math.round(titles[selectedTitleIdx].y * 100)}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) => onUpdateTitle(selectedTitleIdx, { y: v / 100 })}
                />
              </div>

              <div className="flex justify-between items-center pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTitle(selectedTitleIdx, {
                      uppercase: !titles[selectedTitleIdx].uppercase,
                    })
                  }
                  className={`text-[10px] font-mono px-2 py-1 rounded border cursor-pointer ${
                    titles[selectedTitleIdx].uppercase
                      ? "border-quantum bg-quantum/15 text-quantum"
                      : "border-foreground/15 text-foreground/65"
                  }`}
                >
                  ALL CAPS
                </button>
                <ToolbarBtn variant="danger" onClick={() => onDeleteTitle(selectedTitleIdx)}>
                  <Trash2 size={11} /> Delete
                </ToolbarBtn>
              </div>
            </div>
          )}

          {/* Auto Captions, Video Transcription & Batch Caption Editor */}
          <div className="p-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.04] space-y-2">
            <span className="text-[10px] font-mono uppercase text-amber-400 block">
              Auto Captions &amp; Video Transcription
            </span>
            <div className="flex flex-wrap gap-1.5">
              <ToolbarBtn
                variant={liveDictating ? "danger" : "secondary"}
                onClick={toggleLiveCaptions}
              >
                {liveDictating ? <Square size={11} /> : <Mic size={11} />}
                {liveDictating ? "Stop Live Captions" : "Live Auto Captions"}
              </ToolbarBtn>
              <ToolbarBtn
                variant="secondary"
                onClick={() => setBatchOpen((b) => !b)}
              >
                {batchOpen ? "Close Batch" : `Batch Edit (${titles.length})`}
              </ToolbarBtn>
            </div>

            {/* Auto-align pasted script */}
            <div className="space-y-1.5">
              <textarea
                rows={2}
                value={scriptPaste}
                onChange={(e) => setScriptPaste(e.target.value)}
                placeholder="Paste transcript or script lines to auto-time onto T1 captions…"
                className="w-full p-2 rounded-lg border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-xs text-foreground/90"
              />
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={!scriptPaste.trim()}
                  onClick={() => {
                    onAutoAlignScript(scriptPaste);
                    setScriptPaste("");
                  }}
                  className="text-[10px] font-mono px-2 py-1 rounded bg-amber-500/20 text-amber-300 cursor-pointer disabled:opacity-40"
                >
                  ✨ Auto-Align to Timeline
                </button>
                <label className="text-[10px] font-mono px-2 py-1 rounded border border-foreground/15 cursor-pointer hover:border-quantum">
                  Import .SRT
                  <input
                    type="file"
                    accept=".srt,.vtt"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const cues = parseSrtVtt(await f.text());
                      const mapped: VideoTitleOverlay[] = cues.map((c) => ({
                        id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                        text: c.text,
                        startSec: c.startSec,
                        endSec: c.endSec,
                        x: 0.5,
                        y: 0.84,
                        fontSize: 38,
                        color: "#ffffff",
                        bgColor: "rgba(0,0,0,0.7)",
                        fontFamily: "sans",
                        stylePreset: "netflix",
                        animation: "fade",
                        isCaption: true,
                      }));
                      onBatchReplaceTitles([...titles, ...mapped]);
                    }}
                  />
                </label>
                {titles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const srt = exportCuesToSrt(
                        titles.map((t, i) => ({
                          id: String(i + 1),
                          startSec: t.startSec,
                          endSec: t.endSec,
                          text: t.text,
                        }))
                      );
                      downloadBlob(new Blob([srt], { type: "text/plain" }), "captions.srt");
                    }}
                    className="text-[10px] font-mono px-2 py-1 rounded border border-foreground/15 cursor-pointer hover:border-quantum"
                  >
                    Export .SRT
                  </button>
                )}
              </div>
            </div>

            {batchOpen && titles.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-foreground/10">
                <div className="flex gap-1.5 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() =>
                      onBatchReplaceTitles(
                        titles.map((t) => ({
                          ...t,
                          startSec: Math.max(0, Number((t.startSec - 0.5).toFixed(2))),
                          endSec: Math.max(0.3, Number((t.endSec - 0.5).toFixed(2))),
                        }))
                      )
                    }
                    className="px-2 py-0.5 rounded border border-foreground/15 cursor-pointer"
                  >
                    Shift All -0.5s
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onBatchReplaceTitles(
                        titles.map((t) => ({
                          ...t,
                          startSec: Number((t.startSec + 0.5).toFixed(2)),
                          endSec: Number((t.endSec + 0.5).toFixed(2)),
                        }))
                      )
                    }
                    className="px-2 py-0.5 rounded border border-foreground/15 cursor-pointer"
                  >
                    Shift All +0.5s
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const base = titles[selectedTitleIdx] ?? titles[0];
                      onBatchReplaceTitles(
                        titles.map((t) => ({
                          ...t,
                          fontFamily: base.fontFamily,
                          stylePreset: base.stylePreset,
                          animation: base.animation,
                          color: base.color,
                          bgColor: base.bgColor,
                          fontSize: base.fontSize,
                        }))
                      );
                    }}
                    className="px-2 py-0.5 rounded border border-quantum/40 text-quantum cursor-pointer"
                  >
                    Style All
                  </button>
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {titles.map((t, idx) => (
                    <div key={t.id ?? idx} className="flex items-center gap-1 text-[11px]">
                      <input
                        type="text"
                        value={t.text}
                        onFocus={() => onSelectTitleIdx(idx)}
                        onChange={(e) => onUpdateTitle(idx, { text: e.target.value })}
                        className="flex-1 px-1.5 py-0.5 rounded border border-foreground/15 dark:border-white/15 bg-background dark:bg-[#0b1024] text-foreground/90"
                      />
                      <span className="text-[9px] font-mono text-foreground/50 shrink-0">
                        {t.startSec.toFixed(1)}s
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── TAB 7: EXPORT & PROJECT ─── */}
      {tab === "export" && (
        <div className="space-y-3">
          <SelectField
            label="Canvas Aspect Ratio (Auto Reframe)"
            value={aspectKey}
            onChange={(e) => onChangeAspect(e.target.value)}
          >
            <option value="16:9">YouTube / Landscape (16:9)</option>
            <option value="9:16">TikTok / Reels / Shorts (9:16)</option>
            <option value="1:1">Square Post (1:1)</option>
            <option value="4:5">Instagram Portrait (4:5)</option>
            <option value="21:9">CinemaScope Wide (21:9)</option>
            {aspectKey === "original" && <option value="original">Custom / Media Size</option>}
          </SelectField>
          {onChangeCustomDims && (
            <div className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] space-y-2">
              <span className="text-[10px] font-mono uppercase text-foreground/55 block">
                Custom Canvas Pixels &amp; Backdrop
              </span>
              <div className="grid grid-cols-2 gap-2">
                <InputField
                  label="Width (px)"
                  type="number"
                  min={240}
                  max={3840}
                  step={2}
                  value={customWidth}
                  onChange={(e) => {
                    const nextW = Math.max(240, Math.min(3840, Math.round((Number(e.target.value) || 1280) / 2) * 2));
                    onChangeCustomDims(nextW, customHeight);
                  }}
                />
                <InputField
                  label="Height (px)"
                  type="number"
                  min={240}
                  max={3840}
                  step={2}
                  value={customHeight}
                  onChange={(e) => {
                    const nextH = Math.max(240, Math.min(3840, Math.round((Number(e.target.value) || 720) / 2) * 2));
                    onChangeCustomDims(customWidth, nextH);
                  }}
                />
              </div>
              {onChangeCanvasBgColor && (
                <div className="space-y-1.5">
                  <ColorPickerField
                    label="Canvas Backdrop"
                    value={canvasBgColor}
                    onChange={onChangeCanvasBgColor}
                  />
                  <div className="flex items-center gap-1.5 text-[10px] font-mono">
                    {[
                      { label: "Dark", hex: "#050714" },
                      { label: "Black", hex: "#000000" },
                      { label: "White", hex: "#ffffff" },
                      { label: "Green", hex: "#00b140" },
                    ].map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => onChangeCanvasBgColor(sw.hex)}
                        className="px-2 py-0.5 rounded border border-foreground/15 text-foreground/70 hover:border-quantum cursor-pointer"
                      >
                        {sw.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              label="Resolution"
              value={resScale}
              onChange={(e) => onChangeResScale(e.target.value as typeof resScale)}
            >
              <option value="1080p">Full HD 1080p</option>
              <option value="720p">HD 720p (Recommended)</option>
              <option value="480p">Fast Web 480p</option>
            </SelectField>
            <SelectField
              label="Frame Rate"
              value={String(exportFps)}
              onChange={(e) => onChangeExportFps(Number(e.target.value) as 24 | 30 | 60)}
            >
              <option value="24">24 fps Cinema</option>
              <option value="30">30 fps Standard</option>
              <option value="60">60 fps Smooth</option>
            </SelectField>
          </div>
          <SelectField
            label="Export Format"
            value={exportFmt}
            onChange={(e) => onChangeExportFmt(e.target.value as "fast" | "mp4")}
          >
            <option value="fast">Instant Browser WebM/MP4 (Fastest)</option>
            <option value="mp4">Universal H.264 MP4 (FFmpeg.wasm)</option>
          </SelectField>
          {exportFmt === "mp4" && <FfmpegBadge />}
          <ToggleSwitch
            label="Hear combined audio while exporting"
            checked={monitorWhileExporting}
            onChange={onChangeMonitorExport}
          />
          <ToolbarBtn
            variant="success"
            className="w-full"
            disabled={exporting || !(canExport ?? clips.length > 0)}
            onClick={onExport}
          >
            <Sparkles size={13} /> Export Combined Video
          </ToolbarBtn>
          <ToolbarBtn variant="secondary" className="w-full" onClick={onExportProjectJson}>
            Save Project Blueprint (.json)
          </ToolbarBtn>
        </div>
      )}
    </div>
  );
}
