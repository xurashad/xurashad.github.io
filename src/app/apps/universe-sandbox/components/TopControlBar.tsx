"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Bot,
  Camera,
  ChevronDown,
  Clock,
  Compass,
  Database,
  Download,
  Eye,
  Film,
  Flame,
  FolderOpen,
  GitBranch,
  HelpCircle,
  Maximize2,
  Minimize2,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { DAY_S, LIGHTING_PRESETS, YEAR_S, formatTimeDuration } from "../lib/constants";
import type { SimulationSnapshot, SpectralBand, ViewSettings } from "../lib/types";

interface TopControlBarProps {
  scenarioName: string;
  simTimeS: number;
  timeScale: number;
  paused: boolean;
  view: ViewSettings;
  audioEnabled: boolean;
  isFullscreen: boolean;
  recordingVideo: boolean;
  recordingPaused: boolean;
  recordingElapsedS: number;
  snapshots: SimulationSnapshot[];
  missionBanner: { title: string; summary: string; status: "active" | "won" | "failed" } | null;
  onOpenScenarios: () => void;
  onOpenDatasets: () => void;
  onTogglePause: () => void;
  onChangeTimeScale: (scale: number) => void;
  onRewindStep: () => void;
  onScrubSnapshot: (snapId: string) => void;
  onForkTimeline: () => void;
  onResetScenario: () => void;
  onUpdateView: (patch: Partial<ViewSettings>) => void;
  onToggleOverlaysDrawer: () => void;
  onOpenGraphs: () => void;
  onOpenHR: () => void;
  onOpenAstrodynamics: () => void;
  onOpenCoPilot: () => void;
  onOpenDirector: () => void;
  onOpenSequencer: () => void;
  onQuickToggleRecord: () => void;
  onTogglePauseRecord: () => void;
  onToggleAudio: () => void;
  onToggleFullscreen: () => void;
  onOpenHelp: () => void;
  onExportScenarioJson: () => void;
  onImportScenarioJson: (raw: string, filename: string) => void;
}

const BANDS: { id: SpectralBand; label: string }[] = [
  { id: "visible", label: "Visible Optical" },
  { id: "infrared", label: "Infrared (Thermal)" },
  { id: "ultraviolet", label: "Ultraviolet (UV)" },
  { id: "xray", label: "X-Ray (Accretion)" },
  { id: "gamma", label: "Gamma-Ray (GRBs)" },
  { id: "radio", label: "Radio (21cm / SETI)" },
  { id: "gw", label: "Gravitational Wave" },
];

const SPEED_PRESETS: { label: string; value: number }[] = [
  { label: "1 sec/s", value: 1 },
  { label: "1 min/s", value: 60 },
  { label: "1 hr/s", value: 3600 },
  { label: "1 day/s", value: DAY_S },
  { label: "1 wk/s", value: DAY_S * 7 },
  { label: "1 mo/s", value: DAY_S * 30 },
  { label: "1 yr/s", value: YEAR_S },
  { label: "100 yr/s", value: YEAR_S * 100 },
];

function formatRecClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export const TopControlBar = memo(function TopControlBar(props: TopControlBarProps) {
  const {
    scenarioName,
    simTimeS,
    timeScale,
    paused,
    view,
    audioEnabled,
    isFullscreen,
    recordingVideo,
    recordingPaused,
    recordingElapsedS,
    snapshots,
    missionBanner,
    onOpenScenarios,
    onOpenDatasets,
    onTogglePause,
    onChangeTimeScale,
    onRewindStep,
    onScrubSnapshot,
    onForkTimeline,
    onResetScenario,
    onUpdateView,
    onToggleOverlaysDrawer,
    onOpenGraphs,
    onOpenHR,
    onOpenAstrodynamics,
    onOpenCoPilot,
    onOpenDirector,
    onOpenSequencer,
    onQuickToggleRecord,
    onTogglePauseRecord,
    onToggleAudio,
    onToggleFullscreen,
    onOpenHelp,
    onExportScenarioJson,
    onImportScenarioJson,
  } = props;

  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [labsMenuOpen, setLabsMenuOpen] = useState(false);
  const [lightMenuOpen, setLightMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSpeedMenuOpen(false);
        setLabsMenuOpen(false);
        setLightMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const sign = timeScale < 0 ? -1 : 1;
  const logScale = Math.log10(Math.max(1e-4, Math.abs(timeScale)));
  const sliderVal = Math.max(-4, Math.min(14, logScale));

  return (
    <header
      ref={headerRef}
      className="us-toolbar h-12 px-1.5 sm:px-3 flex items-center justify-between gap-1 sm:gap-2 z-30 shrink-0 whitespace-nowrap"
    >
      {/* Left: Apps Home + Brand + Scenarios + Datasets */}
      <div className="flex items-center gap-1.5 min-w-0 shrink">
        <Link
          href="/apps"
          className="inline-flex items-center justify-center gap-1 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 px-2 py-1 rounded-lg text-[11px] font-mono border border-slate-400/20 bg-white/[0.04] text-slate-300 hover:text-cyan-300 hover:border-cyan-400/40 transition-colors shrink-0 whitespace-nowrap"
          title="Back to Apps"
        >
          <ArrowLeft size={14} />
          <span className="hidden sm:inline">Apps</span>
        </Link>

        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-cyan-400/25 to-violet-500/30 border border-cyan-400/40 flex items-center justify-center shrink-0">
            <Orbit size={14} className="text-cyan-300" />
          </div>
          <span className="text-xs font-semibold tracking-tight text-slate-100 hidden 2xl:inline">
            Universe Sandbox
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenScenarios}
          className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium border border-cyan-400/35 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22 transition-colors cursor-pointer shrink-0 max-w-[96px] sm:max-w-[165px]"
          title="Scenarios, Missions & Classroom Labs"
        >
          <FolderOpen size={13} className="shrink-0" />
          <span className="truncate">{scenarioName}</span>
        </button>

        <button
          type="button"
          onClick={onOpenDatasets}
          className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-violet-400/30 bg-violet-500/12 text-violet-200 hover:bg-violet-500/22 transition-colors cursor-pointer shrink-0"
          title="Import NASA, Gaia, LIGO & JPL Astronomical Datasets"
        >
          <Database size={12} className="shrink-0" />
          <span>Datasets</span>
        </button>

        {missionBanner && (
          <div
            className={`hidden 2xl:flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-mono border shrink-0 ${
              missionBanner.status === "won"
                ? "bg-emerald-500/15 border-emerald-400/45 text-emerald-200"
                : missionBanner.status === "failed"
                  ? "bg-rose-500/15 border-rose-400/45 text-rose-200"
                  : "bg-amber-500/12 border-amber-400/35 text-amber-200"
            }`}
          >
            <span>{missionBanner.status === "won" ? "✓" : missionBanner.status === "failed" ? "✕" : "◎"}</span>
            <span className="truncate max-w-[160px]">{missionBanner.summary}</span>
          </div>
        )}
      </div>

      {/* Center: Compact Time Transport */}
      <div className="relative flex items-center gap-1 bg-white/[0.03] border border-slate-400/15 rounded-xl px-1 sm:px-1.5 py-1 shrink-0">
        <button
          type="button"
          onClick={onRewindStep}
          disabled={snapshots.length < 2}
          className="hidden sm:inline-flex p-1 rounded-md text-slate-300 hover:text-cyan-300 hover:bg-white/10 disabled:opacity-30 cursor-pointer shrink-0"
          title="Step Backward in Snapshot History"
        >
          <RotateCcw size={13} />
        </button>

        <button
          type="button"
          onClick={onTogglePause}
          className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
            paused
              ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
              : "bg-cyan-500/20 border-cyan-400/45 text-cyan-200"
          }`}
          title={paused ? "Resume Simulation (Space)" : "Pause Simulation (Space)"}
        >
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>

        <button
          type="button"
          onClick={() => onChangeTimeScale(-timeScale)}
          className={`hidden sm:inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer shrink-0 ${
            sign < 0
              ? "border-violet-400/50 bg-violet-500/20 text-violet-200"
              : "border-slate-500/25 text-slate-400 hover:text-slate-200"
          }`}
          title="Reverse Time Direction"
        >
          {sign < 0 ? "REV" : "FWD"}
        </button>

        <div className="hidden md:flex items-center w-20 lg:w-28 px-1">
          <input
            type="range"
            min={-4}
            max={14}
            step={0.15}
            value={sliderVal}
            onChange={(e) => {
              const mag = Math.pow(10, parseFloat(e.target.value));
              onChangeTimeScale(sign * mag);
            }}
            className="us-range"
            title="Logarithmic Time Scale (10^-4 s/s to Billions of Years/s)"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setSpeedMenuOpen((v) => !v);
            setLabsMenuOpen(false);
            setLightMenuOpen(false);
          }}
          className="px-1.5 py-0.5 min-h-[40px] sm:min-h-0 rounded-md hover:bg-white/10 text-[10px] sm:text-[11px] font-mono text-cyan-200 whitespace-nowrap min-w-[56px] sm:min-w-[68px] text-right inline-flex items-center justify-end gap-0.5 cursor-pointer shrink-0"
          title="Click for Time Presets, Snapshots & Timeline Branching"
        >
          <span>{paused ? "PAUSED" : `${formatTimeDuration(timeScale)}/s`}</span>
          <ChevronDown size={11} className="text-slate-400" />
        </button>

        <div className="hidden xl:flex items-center gap-1 pl-1.5 border-l border-slate-500/25 text-[10px] font-mono text-slate-400 whitespace-nowrap shrink-0">
          <Clock size={11} className="text-violet-300" />
          <span>t = {formatTimeDuration(simTimeS)}</span>
        </div>

        <button
          type="button"
          onClick={onResetScenario}
          className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-white/10 cursor-pointer text-[10px] font-mono shrink-0"
          title="Reload Current Scenario"
        >
          Reset
        </button>

        {speedMenuOpen && (
          <div className="fixed inset-x-2 top-13 max-h-[calc(100dvh-4.75rem)] overflow-y-auto us-scroll sm:absolute sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:top-full sm:mt-1.5 z-50 sm:w-64 us-glass rounded-xl p-2.5 space-y-2 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-mono uppercase text-cyan-300">Simulation Time Presets</div>
              <span className="text-[10px] font-mono text-slate-400">t={formatTimeDuration(simTimeS)}</span>
            </div>
            <div className="grid grid-cols-3 gap-1 sm:hidden">
              <button
                type="button"
                onClick={onRewindStep}
                disabled={snapshots.length < 2}
                className="py-1 rounded border border-slate-500/25 bg-white/[0.04] text-[10px] font-mono text-slate-200 disabled:opacity-35 inline-flex items-center justify-center gap-1"
              >
                <RotateCcw size={11} /> Undo
              </button>
              <button
                type="button"
                onClick={() => onChangeTimeScale(-timeScale)}
                className={`py-1 rounded border text-[10px] font-mono ${
                  sign < 0 ? "border-violet-400/50 bg-violet-500/20 text-violet-200" : "border-slate-500/25 bg-white/[0.04] text-slate-200"
                }`}
              >
                {sign < 0 ? "REV Time" : "FWD Time"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetScenario();
                  setSpeedMenuOpen(false);
                }}
                className="py-1 rounded border border-rose-400/35 bg-rose-500/12 text-[10px] font-mono text-rose-200"
              >
                Reset
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {SPEED_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    onChangeTimeScale(sign * p.value);
                    setSpeedMenuOpen(false);
                  }}
                  className={`py-1 px-1 rounded text-[10px] font-mono border cursor-pointer ${
                    Math.abs(Math.abs(timeScale) - p.value) / p.value < 0.08
                      ? "bg-cyan-500/25 border-cyan-400/55 text-cyan-100"
                      : "bg-white/[0.03] border-slate-500/25 text-slate-300 hover:border-cyan-400/40"
                  }`}
                >
                  {p.label.replace("/s", "")}
                </button>
              ))}
            </div>

            {snapshots.length > 1 && (
              <label className="block space-y-1 pt-1 border-t border-slate-500/20">
                <span className="text-[10px] font-mono text-slate-400">Jump to Recorded Snapshot</span>
                <select
                  aria-label="Timeline Snapshot Scrub"
                  value={snapshots[snapshots.length - 1]?.id ?? ""}
                  onChange={(e) => {
                    onScrubSnapshot(e.target.value);
                    setSpeedMenuOpen(false);
                  }}
                  className="w-full bg-slate-900 border border-slate-500/30 rounded text-[11px] font-mono text-slate-200 px-2 py-1"
                >
                  {snapshots.slice(-15).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({formatTimeDuration(s.simTimeS)})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => {
                onForkTimeline();
                setSpeedMenuOpen(false);
              }}
              className="w-full py-1.5 rounded-lg border border-violet-400/35 bg-violet-500/15 text-violet-200 font-mono text-[10px] inline-flex items-center justify-center gap-1.5 hover:bg-violet-500/25 cursor-pointer"
            >
              <GitBranch size={12} /> Fork Multiverse Branch
            </button>
          </div>
        )}
      </div>

      {/* Right: Scale Switcher, Quick Video Rec, View & Laws, Labs Menu, Audio, Fullscreen */}
      <div className="flex items-center gap-1 shrink-0">
        {/* Quick Scale Mode Switcher */}
        <div
          className="hidden sm:flex items-center bg-white/[0.04] border border-slate-400/20 rounded-lg p-0.5 text-[10px] font-mono shrink-0"
          title="Visual Scale Mode: 1:1 True physical sizes, Smart proportional auto-shrink, or Observatory enlarged"
        >
          {(
            [
              ["realistic", "1:1", "True 1:1 physical proportions (realistic distance-to-size ratios)"],
              ["hybrid", "Smart", "Proportional radii that auto-shrink to 1:1 as you zoom close"],
              ["observatory", "Obs", "Enlarged visibility with parent/moon anti-clipping"],
            ] as const
          ).map(([mode, lbl, tip]) => (
            <button
              key={mode}
              type="button"
              onClick={() =>
                onUpdateView({
                  visualScaleMode: mode,
                  ...(mode === "realistic" ? { showPinpointBeacons: true } : {}),
                })
              }
              title={tip}
              className={`px-1.5 py-0.5 rounded-md cursor-pointer transition-colors ${
                view.visualScaleMode === mode
                  ? "bg-cyan-500/25 text-cyan-100 border border-cyan-400/45"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* One-click Video Recording Button / Live Timer */}
        {recordingVideo ? (
          <div className="inline-flex items-center gap-1 bg-rose-500/20 border border-rose-400/55 rounded-lg px-1.5 py-0.5 shrink-0">
            <button
              type="button"
              onClick={onTogglePauseRecord}
              className="p-0.5 rounded text-rose-100 hover:bg-rose-500/30 cursor-pointer"
              title={recordingPaused ? "Resume Recording" : "Pause Recording"}
            >
              {recordingPaused ? <Play size={11} /> : <Pause size={11} />}
            </button>
            <button
              type="button"
              onClick={onQuickToggleRecord}
              className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-100 cursor-pointer"
              title="Stop & Save Video"
            >
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
              <span>{formatRecClock(recordingElapsedS)}</span>
              <Square size={10} className="fill-current" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onQuickToggleRecord}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-mono border border-rose-400/35 bg-rose-500/12 text-rose-200 hover:bg-rose-500/25 cursor-pointer shrink-0"
            title="Start Recording Simulation Video (MP4 / WebM)"
          >
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            <span className="hidden md:inline">Rec</span>
          </button>
        )}

        {/* Quick Brightness & Lighting Popover */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setLightMenuOpen((v) => !v);
              setSpeedMenuOpen(false);
              setLabsMenuOpen(false);
            }}
            className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
              lightMenuOpen
                ? "border-amber-400/55 bg-amber-500/20 text-amber-100"
                : "border-slate-400/20 bg-white/[0.04] text-amber-200 hover:border-amber-400/40"
            }`}
            title="Brightness, Lighting & Visual Presets"
          >
            <Sun size={14} />
          </button>

          {lightMenuOpen && (
            <div className="fixed inset-x-2 top-13 max-h-[calc(100dvh-4.75rem)] overflow-y-auto us-scroll sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 z-50 sm:w-72 us-glass rounded-xl p-2.5 space-y-2 shadow-2xl text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase text-amber-300">Brightness & Lighting</span>
                <span className="text-[9px] font-mono text-slate-400">Live HDR</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {LIGHTING_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateView(p.patch)}
                    className="py-1 px-1.5 rounded text-[10px] font-mono border border-slate-500/25 bg-white/[0.03] text-slate-200 hover:border-amber-400/45 hover:bg-amber-500/10 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {(
                [
                  ["sceneBrightness", "Scene Brightness", 0.35, 2.2, 0.05],
                  ["ambientLight", "Night-Side Fill Light", 0.0, 0.4, 0.01],
                  ["starBrightness", "Star & Sun Glow", 0.3, 2.0, 0.05],
                  ["starfieldBrightness", "Background Sky & Milky Way", 0.15, 2.2, 0.05],
                  ["bloomIntensity", "HDR Bloom Glow", 0.0, 2.0, 0.05],
                ] as const
              ).map(([key, label, min, max, step]) => (
                <label key={key} className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>{label}</span>
                    <span className="text-amber-200">{Math.round(view[key] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={view[key]}
                    onChange={(e) => onUpdateView({ [key]: parseFloat(e.target.value) })}
                    className="us-range"
                  />
                </label>
              ))}
              <label className="block space-y-0.5 pt-1 border-t border-slate-500/20">
                <span className="text-[10px] font-mono text-slate-400">Graphics & LOD Quality</span>
                <select
                  aria-label="Graphics Quality and LOD"
                  value={view.lodLevel}
                  onChange={(e) => onUpdateView({ lodLevel: e.target.value as ViewSettings["lodLevel"] })}
                  className="w-full bg-slate-900 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-200"
                >
                  <option value="auto">Auto (60fps Adaptive)</option>
                  <option value="high">Ultra (Full Shaders)</option>
                  <option value="balanced">Balanced (1.5× DPR)</option>
                  <option value="lite">Performance (Lite)</option>
                </select>
              </label>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleOverlaysDrawer}
          className="inline-flex items-center justify-center gap-1 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 px-2 py-1.5 rounded-lg text-[11px] font-medium border border-slate-400/20 bg-white/[0.04] text-slate-200 hover:border-cyan-400/40 hover:text-cyan-200 cursor-pointer shrink-0"
          title="Overlays, Heatmaps, Camera & Physics Laws"
        >
          <Sliders size={14} />
          <span className="hidden xl:inline">View</span>
        </button>

        {/* Unified Labs & Studio Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setLabsMenuOpen((v) => !v);
              setSpeedMenuOpen(false);
              setLightMenuOpen(false);
            }}
            className={`inline-flex items-center justify-center gap-1 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer shrink-0 ${
              labsMenuOpen
                ? "border-cyan-400/55 bg-cyan-500/20 text-cyan-100"
                : "border-violet-400/35 bg-violet-500/14 text-violet-100 hover:bg-violet-500/25"
            }`}
            title="Graphs, Datasets, H-R Diagram, Video Studio & AI Co-Pilot"
          >
            <Sparkles size={14} />
            <span className="hidden sm:inline">Labs</span>
            <ChevronDown size={11} className="hidden sm:inline" />
          </button>

          {labsMenuOpen && (
            <div className="fixed inset-x-2 top-13 max-h-[calc(100dvh-4.75rem)] overflow-y-auto us-scroll sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 z-50 sm:w-64 us-glass rounded-xl p-2 space-y-1.5 shadow-2xl text-xs">
              <div className="grid grid-cols-2 gap-1.5 pb-1.5 border-b border-slate-500/20">
                <button
                  type="button"
                  onClick={() => {
                    onExportScenarioJson();
                    setLabsMenuOpen(false);
                  }}
                  className="min-h-[40px] sm:min-h-0 px-2 py-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/12 text-cyan-100 hover:bg-cyan-500/22 inline-flex items-center justify-center gap-1 text-[10px] font-mono cursor-pointer"
                  title="Download shareable JSON scenario with bodies & physics laws"
                >
                  <Download size={12} /> Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="min-h-[40px] sm:min-h-0 px-2 py-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 text-emerald-100 hover:bg-emerald-500/22 inline-flex items-center justify-center gap-1 text-[10px] font-mono cursor-pointer"
                  title="Import a saved JSON scenario file"
                >
                  <Upload size={12} /> Import JSON
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    const raw = await file.text();
                    onImportScenarioJson(raw, file.name);
                    setLabsMenuOpen(false);
                  }}
                />
              </div>
              <label className="block space-y-1 pb-1.5 border-b border-slate-500/20">
                <span className="text-[10px] font-mono text-slate-400 inline-flex items-center gap-1">
                  <Eye size={11} className="text-violet-300" /> Multi-Spectral Filter
                </span>
                <select
                  aria-label="Multi-Spectral Telescope Band"
                  value={view.spectralBand}
                  onChange={(e) => onUpdateView({ spectralBand: e.target.value as SpectralBand })}
                  className="w-full bg-slate-900 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-200"
                >
                  {BANDS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>

              {[
                { label: "Video & Director Studio", icon: Film, color: "text-rose-300", action: onOpenDirector },
                { label: "Datasets & CSV Importer", icon: Database, color: "text-violet-300", action: onOpenDatasets },
                { label: "Telemetry Graphs & LIGO", icon: Activity, color: "text-cyan-300", action: onOpenGraphs },
                { label: "Hertzsprung–Russell (H-R)", icon: Flame, color: "text-amber-300", action: onOpenHR },
                { label: "Astrodynamics & Hohmann", icon: Compass, color: "text-emerald-300", action: onOpenAstrodynamics },
                { label: "Timeline & Modding SDK", icon: Sparkles, color: "text-indigo-300", action: onOpenSequencer },
                { label: "AI Science Co-Pilot", icon: Bot, color: "text-violet-300", action: onOpenCoPilot },
                { label: "Controls & Profiler", icon: HelpCircle, color: "text-slate-300", action: onOpenHelp },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      item.action();
                      setLabsMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 text-left text-slate-200 cursor-pointer transition-colors"
                  >
                    <Icon size={13} className={item.color} />
                    <span className="truncate text-[11px]">{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  if (view.cameraMode !== "cinematic") {
                    onUpdateView({ cameraMode: "cinematic" });
                  } else {
                    onUpdateView({ cameraMode: "orbit" });
                  }
                  setLabsMenuOpen(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 hover:bg-amber-500/20 flex items-center gap-2 text-left text-amber-200 cursor-pointer text-[11px]"
              >
                <Camera size={13} />
                <span>{view.cameraMode === "cinematic" ? "Exit Cinematic Camera" : "Cinematic Auto-Orbit"}</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleAudio}
          className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
            audioEnabled
              ? "border-cyan-400/45 bg-cyan-500/18 text-cyan-200"
              : "border-slate-400/20 bg-white/[0.04] text-slate-400 hover:text-slate-200"
          }`}
          title={audioEnabled ? "Mute Space Sonification & Surface Audio" : "Enable Space Sonification & Surface Audio"}
        >
          {audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="hidden sm:inline-flex p-1.5 rounded-lg border border-slate-400/20 bg-white/[0.04] text-slate-300 hover:text-cyan-200 cursor-pointer shrink-0"
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
        >
          {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </div>
    </header>
  );
});
