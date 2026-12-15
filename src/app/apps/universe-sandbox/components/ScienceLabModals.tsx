"use client";

import { useMemo, useRef, useState } from "react";
import {
  Bot,
  Camera,
  Database,
  Download,
  Film,
  Flame,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import {
  AU_M,
  L_SUN,
  YEAR_S,
  formatTimeDuration,
} from "../lib/constants";
import { DATASET_CATALOG, type DatasetCategory } from "../lib/datasets";
import { computeTransferPlan, vecLen, vecSub } from "../lib/orbitalMath";
import { applyHRDiagramEdit } from "../lib/stellarCosmology";
import {
  SCENARIOS,
  fetchNasaExoplanets,
  spawnExoplanetSystem,
  type LiveExoplanetEntry,
} from "../lib/scenarios";
import {
  exportSimulationJson,
  exportTelemetryCsv,
  exportTelemetryNumPyScript,
} from "../lib/snapshotHistory";
import type { RecordedClip, VideoRecordingOptions } from "../lib/videoRecorder";
import type {
  CelestialBody,
  CoPilotMessage,
  PerformanceStats,
  PhysicsSettings,
  TelemetrySample,
  TimelineEvent,
} from "../lib/types";

export type ActiveModalKind =
  | null
  | "scenarios"
  | "datasets"
  | "graphs"
  | "hr"
  | "astrodynamics"
  | "sequencer"
  | "copilot"
  | "director"
  | "help";

interface ScienceLabModalsProps {
  modal: ActiveModalKind;
  bodies: CelestialBody[];
  selectedBody: CelestialBody | null;
  telemetry: TelemetrySample[];
  timeline: TimelineEvent[];
  physics: PhysicsSettings;
  simTimeS: number;
  stats: PerformanceStats;
  copilotMessages: CoPilotMessage[];
  recordingVideo: boolean;
  recordingPaused: boolean;
  recordingElapsedS: number;
  videoOptions: VideoRecordingOptions;
  lastRecordedClip: RecordedClip | null;
  onClose: () => void;
  onSelectScenario: (id: string) => void;
  onLoadBodies: (bodies: CelestialBody[], focusId?: string) => void;
  onLoadDatasetSystem: (datasetId: string) => void;
  onAddDatasetToScene: (datasetId: string) => void;
  onImportCatalogFile: (raw: string, filename: string) => void;
  onBodyMutated: () => void;
  onLaunchTransferProbe: (originId: string, targetId: string) => void;
  onAddTimelineEvent: (ev: TimelineEvent) => void;
  onDeleteTimelineEvent: (id: string) => void;
  onUpdatePhysics: (patch: Partial<PhysicsSettings>) => void;
  onSendCoPilot: (prompt: string) => void;
  onCaptureScreenshot: () => void;
  onToggleVideoRecord: () => void;
  onTogglePauseRecord: () => void;
  onUpdateVideoOptions: (patch: Partial<VideoRecordingOptions>) => void;
  onToggleCinematicMode: () => void;
  onImportJson: (raw: string) => void;
  onBroadcastCoOpSync: () => void;
}

export function ScienceLabModals(props: ScienceLabModalsProps) {
  const {
    modal,
    bodies,
    selectedBody,
    telemetry,
    timeline,
    physics,
    simTimeS,
    stats,
    copilotMessages,
    recordingVideo,
    recordingPaused,
    recordingElapsedS,
    videoOptions,
    lastRecordedClip,
    onClose,
    onSelectScenario,
    onLoadBodies,
    onLoadDatasetSystem,
    onAddDatasetToScene,
    onImportCatalogFile,
    onBodyMutated,
    onLaunchTransferProbe,
    onAddTimelineEvent,
    onDeleteTimelineEvent,
    onUpdatePhysics,
    onSendCoPilot,
    onCaptureScreenshot,
    onToggleVideoRecord,
    onTogglePauseRecord,
    onUpdateVideoOptions,
    onToggleCinematicMode,
    onImportJson,
    onBroadcastCoOpSync,
  } = props;

  // Scenarios / NASA / Datasets state
  const [scenarioCat, setScenarioCat] = useState<string>("All");
  const [datasetCat, setDatasetCat] = useState<"All" | DatasetCategory>("All");
  const [datasetQuery, setDatasetQuery] = useState("");
  const [exoplanets, setExoplanets] = useState<LiveExoplanetEntry[]>([]);
  const [exoSource, setExoSource] = useState<string>("");
  const [loadingExo, setLoadingExo] = useState(false);

  // Graph metric state
  const [graphMetric, setGraphMetric] = useState<"tempK" | "semiMajorAxisM" | "speedMs" | "habitability" | "gw">("tempK");

  // Astrodynamics planner state
  const planetsAndMoons = useMemo(
    () => bodies.filter((b) => b.alive && (b.category === "planet" || b.category === "moon")),
    [bodies],
  );
  const [originId, setOriginId] = useState<string>("");
  const [targetId, setTargetId] = useState<string>("");

  // H-R diagram drag state
  const hrSvgRef = useRef<SVGSVGElement | null>(null);
  const [draggingStarId, setDraggingStarId] = useState<string | null>(null);

  // Co-Pilot input
  const [coPilotInput, setCoPilotInput] = useState("");

  // Timeline event builder state
  const [evTimeYr, setEvTimeYr] = useState("1");
  const [evAction, setEvAction] = useState<TimelineEvent["action"]>("supernova");
  const [evTargetId, setEvTargetId] = useState<string>("");

  // Modding script state
  const [scriptDraft, setScriptDraft] = useState(physics.customForceScript);

  if (!modal) return null;

  const downloadText = (filename: string, text: string, mime = "text/plain") => {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="us-modal-backdrop" onClick={onClose}>
      <div
        className="us-glass rounded-2xl w-full max-w-4xl max-h-[92dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden text-xs text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-500/20 flex items-center justify-between gap-2 bg-white/[0.03]">
          <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm truncate">
            {modal === "scenarios" && "Scenarios, Campaign Missions, Labs & NASA Sync"}
            {modal === "datasets" && "NASA, Gaia, LIGO & JPL Astronomical Datasets"}
            {modal === "graphs" && "Persistent Multi-Axis Telemetry & LIGO Strain"}
            {modal === "hr" && "Interactive Hertzsprung–Russell (H-R) Diagram"}
            {modal === "astrodynamics" && "Astrodynamics & Interplanetary Transfer Planner"}
            {modal === "sequencer" && "Timeline Sequencer, Modding SDK & Open JSON Vault"}
            {modal === "copilot" && "Natural-Language AI Science Co-Pilot"}
            {modal === "director" && "Cinematic Director & 4K PNG / WebM Export Studio"}
            {modal === "help" && "Controls, Keyboard Shortcuts & Engine Profiler"}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto us-scroll flex-1 space-y-4">
          {/* 1. SCENARIOS & NASA SYNC */}
          {modal === "datasets" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(["All", "Exoplanets", "Solar Minor Bodies", "Gaia Stars", "LIGO Mergers", "NASA Missions"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDatasetCat(cat)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono border cursor-pointer ${
                        datasetCat === cat
                          ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                          : "bg-white/[0.03] border-slate-500/20 text-slate-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <label className="px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25 inline-flex items-center gap-1.5 font-mono text-[11px] cursor-pointer">
                  <Upload size={12} /> Import CSV / JSON Catalog
                  <input
                    type="file"
                    accept=".csv,.json,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          onImportCatalogFile(reader.result, file.name);
                          onClose();
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={datasetQuery}
                    onChange={(e) => setDatasetQuery(e.target.value)}
                    placeholder="Filter NASA Kepler, LIGO GW170817, Gaia stars, JPL Voyager, 'Oumuamua..."
                    className="w-full bg-slate-900/90 border border-slate-500/30 rounded-xl pl-8 pr-3 py-1.5 text-[11px]"
                  />
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  CSV headers supported: name, a_au, ecc, mass_earth / mass_sun, radius_earth / radius_km, temp_k
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DATASET_CATALOG.filter((ds) => {
                  if (datasetCat !== "All" && ds.category !== datasetCat) return false;
                  if (!datasetQuery.trim()) return true;
                  const q = datasetQuery.toLowerCase();
                  return (
                    ds.name.toLowerCase().includes(q) ||
                    ds.subtitle.toLowerCase().includes(q) ||
                    ds.source.toLowerCase().includes(q) ||
                    ds.summary.toLowerCase().includes(q)
                  );
                }).map((ds) => (
                  <div
                    key={ds.id}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-slate-500/20 hover:border-emerald-400/40 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: ds.accentHex }}
                          />
                          {ds.name}
                        </span>
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 shrink-0">
                          {ds.category}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-cyan-300 mt-0.5">{ds.source} — {ds.subtitle}</div>
                      <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">{ds.summary}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadDatasetSystem(ds.id);
                          onClose();
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-100 hover:bg-emerald-500/30 font-mono text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Database size={11} /> Load System
                      </button>
                      {ds.spawnSingleInto && (
                        <button
                          type="button"
                          onClick={() => {
                            onAddDatasetToScene(ds.id);
                            onClose();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/25 font-mono text-[10px] inline-flex items-center gap-1 cursor-pointer"
                          title="Inject into the currently running simulation around its primary star/planet"
                        >
                          <Plus size={11} /> Inject into Scene
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {modal === "scenarios" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {["All", "Real Systems", "Relativity & High-Energy", "What-If & Sci-Fi", "Missions", "Classroom Labs"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setScenarioCat(cat)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border cursor-pointer ${
                        scenarioCat === cat
                          ? "border-cyan-400/55 bg-cyan-500/20 text-cyan-100"
                          : "border-slate-500/25 text-slate-300 hover:bg-white/5"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={loadingExo}
                  onClick={async () => {
                    setLoadingExo(true);
                    const res = await fetchNasaExoplanets();
                    setExoplanets(res.entries);
                    setExoSource(res.source);
                    setLoadingExo(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-violet-400/45 bg-violet-500/18 text-violet-100 hover:bg-violet-500/28 font-mono text-[11px] cursor-pointer"
                >
                  <RefreshCw size={12} className={loadingExo ? "animate-spin" : ""} />
                  Sync NASA Exoplanet Archive
                </button>
              </div>

              {exoplanets.length > 0 && (
                <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-400/30 space-y-2">
                  <div className="text-[11px] font-mono text-violet-200">{exoSource}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {exoplanets.slice(0, 6).map((ex) => (
                      <button
                        key={ex.pl_name}
                        type="button"
                        onClick={() => {
                          const sys = spawnExoplanetSystem(ex);
                          onLoadBodies(sys.bodies, sys.focusId);
                          onClose();
                        }}
                        className="p-2 rounded-lg border border-violet-400/30 bg-black/30 hover:bg-violet-500/20 text-left cursor-pointer"
                      >
                        <div className="font-semibold text-violet-100">{ex.pl_name}</div>
                        <div className="text-[10px] font-mono text-slate-300">
                          {ex.pl_bmasse?.toFixed(1) ?? "?"} M⊕ · {ex.pl_orbsmax?.toFixed(3) ?? "?"} AU · {ex.pl_eqt ?? "?"} K
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SCENARIOS.filter((s) => scenarioCat === "All" || s.category === scenarioCat).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      onSelectScenario(sc.id);
                      onClose();
                    }}
                    className="p-3.5 rounded-xl border border-slate-500/25 bg-white/[0.03] hover:border-cyan-400/50 hover:bg-cyan-500/10 text-left transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">{sc.category}</span>
                      <Play size={12} className="text-slate-400 group-hover:text-cyan-300" />
                    </div>
                    <div className="font-semibold text-sm text-slate-100">{sc.name}</div>
                    <div className="text-[11px] font-mono text-violet-200/80 mt-0.5">{sc.subtitle}</div>
                    <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">{sc.description}</p>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* 2. TELEMETRY GRAPHS & LIGO STRAIN */}
          {modal === "graphs" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["tempK", "Surface Temp (K)"],
                      ["semiMajorAxisM", "Semi-Major Axis"],
                      ["speedMs", "Orbital Speed"],
                      ["habitability", "Habitability"],
                      ["gw", "LIGO GW Strain (h+)"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setGraphMetric(id)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border cursor-pointer ${
                        graphMetric === id
                          ? "border-cyan-400/55 bg-cyan-500/20 text-cyan-100"
                          : "border-slate-500/25 text-slate-300"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadText("universe-telemetry.csv", exportTelemetryCsv(telemetry), "text/csv")}
                    className="px-2.5 py-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={11} /> CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadText("universe-analysis.py", exportTelemetryNumPyScript(telemetry), "text/x-python")}
                    className="px-2.5 py-1 rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-200 font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={11} /> NumPy .py
                  </button>
                </div>
              </div>

              <TelemetryChartSVG telemetry={telemetry} metric={graphMetric} focusId={selectedBody?.id ?? null} />
            </>
          )}

          {/* 3. INTERACTIVE HERTZSPRUNG-RUSSELL (H-R) DIAGRAM */}
          {modal === "hr" && (
            <>
              <div className="text-[11px] text-slate-300">
                Live log-log Hertzsprung–Russell diagram of every star/remnant in the simulation.{" "}
                <span className="text-cyan-300">Drag any star dot directly on the diagram</span> to mutate its Temperature, Luminosity, Radius, and Spectral Class in real time!
              </div>
              <svg
                ref={hrSvgRef}
                viewBox="0 0 640 360"
                className="w-full h-80 rounded-xl bg-[#040614] border border-slate-500/25 cursor-crosshair"
                onPointerMove={(e) => {
                  if (!draggingStarId || !hrSvgRef.current) return;
                  const star = bodies.find((b) => b.id === draggingStarId);
                  if (!star) return;
                  const rect = hrSvgRef.current.getBoundingClientRect();
                  const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
                  const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
                  // X: 40,000 K (left) -> 2,000 K (right) log scale
                  const logT = Math.log10(40000) - nx * (Math.log10(40000) - Math.log10(2000));
                  const logL = 6 - ny * 11; // 10^6 (top) -> 10^-5 (bottom)
                  applyHRDiagramEdit(star, Math.pow(10, logT), Math.pow(10, logL));
                  onBodyMutated();
                }}
                onPointerUp={() => setDraggingStarId(null)}
                onPointerLeave={() => setDraggingStarId(null)}
              >
                {/* Main sequence diagonal guide */}
                <path
                  d="M 60 40 C 200 120, 420 220, 580 320"
                  stroke="rgba(56,189,248,0.22)"
                  strokeWidth={22}
                  fill="none"
                  strokeLinecap="round"
                />
                <text x={360} y={70} fill="rgba(251,146,60,0.45)" fontSize={12} fontFamily="monospace">Red Giants</text>
                <text x={120} y={295} fill="rgba(147,197,253,0.45)" fontSize={12} fontFamily="monospace">White Dwarfs</text>
                <text x={245} y={195} fill="rgba(56,189,248,0.45)" fontSize={11} fontFamily="monospace">Main Sequence</text>

                {/* Plot live stars */}
                {bodies
                  .filter((b) => b.alive && (b.category === "star" || b.subtype === "white_dwarf"))
                  .map((s) => {
                    const t = Math.max(2000, Math.min(40000, s.temperatureK || 5772));
                    const l = Math.max(1e-5, Math.min(1e6, (s.luminosityW || L_SUN) / L_SUN));
                    const x = ((Math.log10(40000) - Math.log10(t)) / (Math.log10(40000) - Math.log10(2000))) * 640;
                    const y = ((6 - Math.log10(l)) / 11) * 360;
                    return (
                      <g
                        key={s.id}
                        style={{ cursor: "grab" }}
                        onPointerDown={() => setDraggingStarId(s.id)}
                      >
                        <circle cx={x} cy={y} r={14} fill={s.colorHex} opacity={0.22} />
                        <circle cx={x} cy={y} r={6} fill={s.colorHex} stroke="#ffffff" strokeWidth={1.5} />
                        <text x={x + 10} y={y + 4} fill="#e2e8f0" fontSize={11} fontFamily="monospace">
                          {s.name} ({s.spectralClass})
                        </text>
                      </g>
                    );
                  })}
              </svg>
            </>
          )}

          {/* 4. ASTRODYNAMICS & TRANSFER PLANNER */}
          {modal === "astrodynamics" && (
            <AstrodynamicsPanel
              bodies={bodies}
              planetsAndMoons={planetsAndMoons}
              originId={originId || planetsAndMoons.find((b) => b.name === "Earth")?.id || planetsAndMoons[0]?.id || ""}
              targetId={targetId || planetsAndMoons.find((b) => b.name === "Mars")?.id || planetsAndMoons[1]?.id || ""}
              gMultiplier={physics.gMultiplier}
              onChangeOrigin={setOriginId}
              onChangeTarget={setTargetId}
              onLaunchProbe={(o, t) => {
                onLaunchTransferProbe(o, t);
                onClose();
              }}
            />
          )}

          {/* 5. SEQUENCER, MODDING SDK & JSON VAULT */}
          {modal === "sequencer" && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-white/[0.03] border border-slate-500/20 space-y-2.5">
                <div className="font-mono text-[10px] uppercase text-cyan-300">Timeline Sequencer & Event Triggers</div>
                <div className="flex flex-wrap gap-2 items-center">
                  <select
                    value={evTargetId || bodies.find((b) => b.alive)?.id || ""}
                    onChange={(e) => setEvTargetId(e.target.value)}
                    className="bg-slate-900 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs"
                  >
                    {bodies.filter((b) => b.alive).map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                  <select
                    value={evAction}
                    onChange={(e) => setEvAction(e.target.value as TimelineEvent["action"])}
                    className="bg-slate-900 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs"
                  >
                    <option value="supernova">Trigger Supernova</option>
                    <option value="laser">Fire Orbital Laser</option>
                    <option value="deploy_mirrors">Deploy Orbital Mirrors</option>
                    <option value="deploy_sunshade">Deploy L1 Sunshade</option>
                    <option value="explode">Explode Target</option>
                    <option value="pause">Pause Simulation</option>
                  </select>
                  <input
                    type="number"
                    value={evTimeYr}
                    onChange={(e) => setEvTimeYr(e.target.value)}
                    className="w-20 bg-slate-900 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs font-mono"
                    title="Trigger at year"
                  />
                  <span className="text-slate-400 font-mono">yr</span>
                  <button
                    type="button"
                    onClick={() => {
                      const tId = evTargetId || bodies.find((b) => b.alive)?.id || "";
                      const yr = parseFloat(evTimeYr) || 1;
                      onAddTimelineEvent({
                        id: `ev-${Date.now()}`,
                        label: `${evAction} @ ${yr} yr`,
                        enabled: true,
                        fired: false,
                        triggerType: "time",
                        triggerValue: simTimeS + yr * YEAR_S,
                        targetId: tId,
                        action: evAction,
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/45 text-cyan-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} /> Add Trigger
                  </button>
                </div>

                {timeline.length > 0 && (
                  <div className="space-y-1">
                    {timeline.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-black/30 border border-slate-500/20 font-mono text-[11px]">
                        <span>{ev.label} · {ev.fired ? "✓ FIRED" : "ARMED"}</span>
                        <button type="button" onClick={() => onDeleteTimelineEvent(ev.id)} className="text-rose-300 hover:text-rose-200 cursor-pointer">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Modding Scripting API */}
              <div className="p-3 rounded-xl bg-white/[0.03] border border-slate-500/20 space-y-2">
                <div className="font-mono text-[10px] uppercase text-violet-300">
                  Modding SDK: Custom Force-Law JavaScript Hook
                </div>
                <textarea
                  rows={4}
                  value={scriptDraft}
                  onChange={(e) => setScriptDraft(e.target.value)}
                  className="w-full bg-black/50 border border-slate-500/30 rounded-lg p-2 font-mono text-[11px] text-cyan-100"
                />
                <button
                  type="button"
                  onClick={() => onUpdatePhysics({ customForceScript: scriptDraft })}
                  className="px-3 py-1.5 rounded-lg bg-violet-500/25 border border-violet-400/45 text-violet-100 font-mono text-[11px] cursor-pointer"
                >
                  Compile & Apply Force Law
                </button>
              </div>

              {/* Save / Load JSON + Co-Op BroadcastChannel */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadText("universe-simulation.json", exportSimulationJson(simTimeS, bodies, physics), "application/json")}
                  className="px-3 py-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 text-cyan-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={13} /> Export Open JSON Save
                </button>
                <label className="px-3 py-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 text-emerald-100 inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload size={13} /> Load JSON Save
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const txt = await f.text();
                      onImportJson(txt);
                      onClose();
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={onBroadcastCoOpSync}
                  className="px-3 py-2 rounded-xl border border-indigo-400/45 bg-indigo-500/15 text-indigo-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles size={13} /> Sync Co-Op Room Tabs
                </button>
              </div>
            </div>
          )}

          {/* 6. NATURAL-LANGUAGE AI CO-PILOT */}
          {modal === "copilot" && (
            <div className="flex flex-col h-[58dvh]">
              <div className="flex flex-wrap gap-1.5 mb-3">
                {[
                  "Why is this world at its current temperature?",
                  "Create a carbon super-Earth with rings and 2 shepherd moons",
                  "Build a Dyson swarm around the star",
                  "Enable General Relativity",
                  "Switch to Infrared view",
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onSendCoPilot(chip)}
                    className="px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200 hover:bg-violet-500/25 text-[11px] cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto us-scroll space-y-2.5 p-3 rounded-xl bg-black/35 border border-slate-500/20">
                {copilotMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-xl max-w-[90%] ${
                      m.role === "user"
                        ? "ml-auto bg-cyan-500/20 border border-cyan-400/35 text-cyan-50"
                        : "bg-white/[0.04] border border-slate-500/25 text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-mono opacity-65 mb-1">
                      {m.role === "assistant" && <Bot size={11} className="text-violet-300" />}
                      <span>{m.role === "user" ? "YOU" : "ASTROPHYSICS CO-PILOT"}</span>
                    </div>
                    <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                    {m.actionsTaken && m.actionsTaken.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {m.actionsTaken.map((a, idx) => (
                          <span key={idx} className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/35">
                            ✓ {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <form
                className="flex gap-2 mt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!coPilotInput.trim()) return;
                  onSendCoPilot(coPilotInput);
                  setCoPilotInput("");
                }}
              >
                <input
                  type="text"
                  value={coPilotInput}
                  onChange={(e) => setCoPilotInput(e.target.value)}
                  placeholder="Ask a physics question or issue a scene command..."
                  className="flex-1 bg-slate-900/90 border border-slate-500/35 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500/30 to-violet-500/30 border border-cyan-400/45 text-cyan-100 font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={13} /> Run
                </button>
              </form>
            </div>
          )}

          {/* 7. CINEMATIC DIRECTOR & EXPORT */}
          {modal === "director" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={onCaptureScreenshot}
                  className="p-4 rounded-xl border border-cyan-400/40 bg-cyan-500/12 hover:bg-cyan-500/22 flex flex-col items-center gap-2 cursor-pointer"
                >
                  <Camera size={22} className="text-cyan-300" />
                  <div className="font-semibold">4K PNG Screenshot</div>
                  <div className="text-[11px] text-slate-400 text-center">Capture lossless composite render</div>
                </button>

                <div
                  className={`p-3.5 rounded-xl border flex flex-col items-center justify-between gap-2 ${
                    recordingVideo
                      ? "border-rose-400/60 bg-rose-500/20 text-rose-100"
                      : "border-violet-400/40 bg-violet-500/12"
                  }`}
                >
                  <div className="flex flex-col items-center gap-1">
                    <Video size={22} className={recordingVideo ? "text-rose-300 animate-pulse" : "text-violet-300"} />
                    <div className="font-semibold font-mono text-xs">
                      {recordingVideo
                        ? `REC ${String(Math.floor(recordingElapsedS / 60)).padStart(2, "0")}:${String(Math.floor(recordingElapsedS % 60)).padStart(2, "0")}${recordingPaused ? " (PAUSED)" : ""}`
                        : "Start Video Capture"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={onToggleVideoRecord}
                      className={`flex-1 px-2.5 py-1.5 rounded-lg font-mono text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer border ${
                        recordingVideo
                          ? "bg-rose-500/35 border-rose-400/60 text-white hover:bg-rose-500/50"
                          : "bg-violet-500/25 border-violet-400/50 text-violet-100 hover:bg-violet-500/35"
                      }`}
                    >
                      {recordingVideo ? <Square size={11} /> : <Play size={11} />}
                      {recordingVideo ? "Stop & Finalize" : "Record"}
                    </button>
                    {recordingVideo && (
                      <button
                        type="button"
                        onClick={onTogglePauseRecord}
                        className="px-2 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-100 hover:bg-amber-500/30 font-mono text-[10px] cursor-pointer"
                        title={recordingPaused ? "Resume Recording" : "Pause Recording"}
                      >
                        {recordingPaused ? <Play size={11} /> : <Pause size={11} />}
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onToggleCinematicMode();
                    onClose();
                  }}
                  className="p-4 rounded-xl border border-amber-400/40 bg-amber-500/12 hover:bg-amber-500/22 flex flex-col items-center gap-2 cursor-pointer"
                >
                  <Film size={22} className="text-amber-300" />
                  <div className="font-semibold">Toggle Cinematic Orbit</div>
                  <div className="text-[11px] text-slate-400 text-center">Smooth orbital camera path around target</div>
                </button>
              </div>

              {/* Video Encoding & Compositing Settings */}
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-slate-500/20 space-y-3">
                <div className="font-mono text-[11px] font-semibold text-violet-300 uppercase tracking-wider">
                  Video Recording Studio Settings (MP4 / WebM + WebAudio)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-slate-400">Resolution</span>
                    <select
                      disabled={recordingVideo}
                      value={videoOptions.resolution}
                      onChange={(e) => onUpdateVideoOptions({ resolution: e.target.value as VideoRecordingOptions["resolution"] })}
                      className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px] disabled:opacity-50"
                    >
                      <option value="720p">1280×720 (HD)</option>
                      <option value="1080p">1920×1080 (Full HD)</option>
                      <option value="native">Native Viewport</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-slate-400">Frame Rate</span>
                    <select
                      disabled={recordingVideo}
                      value={videoOptions.fps}
                      onChange={(e) => onUpdateVideoOptions({ fps: parseInt(e.target.value, 10) as 30 | 60 })}
                      className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px] disabled:opacity-50"
                    >
                      <option value={30}>30 FPS</option>
                      <option value={60}>60 FPS (Smooth)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-slate-400">Video Bitrate</span>
                    <select
                      disabled={recordingVideo}
                      value={videoOptions.bitrateMbps}
                      onChange={(e) => onUpdateVideoOptions({ bitrateMbps: parseInt(e.target.value, 10) as 6 | 12 | 20 })}
                      className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px] disabled:opacity-50"
                    >
                      <option value={6}>6 Mbps (Compact)</option>
                      <option value={12}>12 Mbps (High)</option>
                      <option value={20}>20 Mbps (Master)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-slate-400">Auto-Stop Timer</span>
                    <select
                      disabled={recordingVideo}
                      value={videoOptions.maxDurationS}
                      onChange={(e) => onUpdateVideoOptions({ maxDurationS: parseInt(e.target.value, 10) })}
                      className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px] disabled:opacity-50"
                    >
                      <option value={0}>Manual Stop</option>
                      <option value={10}>10 sec clip</option>
                      <option value={20}>20 sec clip</option>
                      <option value={30}>30 sec clip</option>
                      <option value={60}>60 sec clip</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <label className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/50 border border-slate-500/20 cursor-pointer">
                    <span className="text-[11px]">Composite 2D Overlays & Labels</span>
                    <input
                      type="checkbox"
                      disabled={recordingVideo}
                      checked={videoOptions.includeHud}
                      onChange={(e) => onUpdateVideoOptions({ includeHud: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/50 border border-slate-500/20 cursor-pointer">
                    <span className="text-[11px]">Burn-in Telemetry Stamp</span>
                    <input
                      type="checkbox"
                      disabled={recordingVideo}
                      checked={videoOptions.includeWatermark}
                      onChange={(e) => onUpdateVideoOptions({ includeWatermark: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/50 border border-slate-500/20 cursor-pointer">
                    <span className="text-[11px]">Record Simulation Audio</span>
                    <input
                      type="checkbox"
                      disabled={recordingVideo}
                      checked={videoOptions.includeAudio}
                      onChange={(e) => onUpdateVideoOptions({ includeAudio: e.target.checked })}
                    />
                  </label>
                </div>
              </div>

              {/* Last Recorded Clip Preview */}
              {lastRecordedClip && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-[11px] text-emerald-200">
                      Captured Clip: <span className="font-semibold">{lastRecordedClip.filename}</span> ({(lastRecordedClip.sizeBytes / (1024 * 1024)).toFixed(2)} MB · {lastRecordedClip.durationS.toFixed(1)}s)
                    </div>
                    <a
                      href={lastRecordedClip.url}
                      download={lastRecordedClip.filename}
                      className="px-3 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 hover:bg-emerald-500/35 font-mono text-[11px] inline-flex items-center gap-1.5"
                    >
                      <Download size={12} /> Download Video
                    </a>
                  </div>
                  <video
                    src={lastRecordedClip.url}
                    controls
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full max-h-64 rounded-lg bg-black border border-slate-700/60"
                  />
                </div>
              )}
            </div>
          )}

          {/* 8. HELP & PROFILER */}
          {modal === "help" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">FPS: <span className="text-cyan-300">{stats.fps.toFixed(0)}</span></div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">Bodies: <span className="text-cyan-300">{stats.bodyCount}</span></div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">Particles: <span className="text-cyan-300">{stats.debrisCount}</span></div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">Energy Drift: <span className="text-emerald-300">{stats.energyDriftPct.toFixed(4)}%</span></div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.03] border border-slate-500/20 space-y-1.5 text-xs">
                <div><span className="font-mono text-cyan-300">Space</span> — Play / Pause Simulation</div>
                <div><span className="font-mono text-cyan-300">Left Drag</span> — Orbit Camera (or fire active tool in Laser / Sculpt mode)</div>
                <div><span className="font-mono text-cyan-300">Right Drag / Two-Finger</span> — Pan Camera</div>
                <div><span className="font-mono text-cyan-300">Scroll Wheel</span> — Logarithmic Zoom</div>
                <div><span className="font-mono text-cyan-300">W A S D / Q E</span> — Walk in First-Person Surface Mode or Thrust/Steer in Cockpit Mode</div>
                <div><span className="font-mono text-cyan-300">F</span> — Focus on Selected Body</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TelemetryChartSVG({
  telemetry,
  metric,
  focusId,
}: {
  telemetry: TelemetrySample[];
  metric: "tempK" | "semiMajorAxisM" | "speedMs" | "habitability" | "gw";
  focusId: string | null;
}) {
  if (telemetry.length < 2) {
    return (
      <div className="p-8 text-center text-slate-400 font-mono">
        Gathering simulation samples… Unpause to record live trajectories & waveforms.
      </div>
    );
  }

  const values: number[] = telemetry.map((s) => {
    if (metric === "gw") return s.gwStrainPlus * 1e21;
    const bodySnap = (focusId ? s.bodies[focusId] : null) ?? Object.values(s.bodies).find((b) => b.alive && b.semiMajorAxisM > 0) ?? Object.values(s.bodies)[0];
    if (!bodySnap) return 0;
    if (metric === "semiMajorAxisM") return bodySnap.semiMajorAxisM / AU_M;
    return bodySnap[metric];
  });

  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const span = Math.max(1e-9, maxV - minV);

  const pts = values
    .map((v, i) => {
      const x = 30 + (i / (values.length - 1)) * 580;
      const y = 210 - ((v - minV) / span) * 170;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="p-3 rounded-xl bg-[#040614] border border-slate-500/25">
      <div className="flex justify-between text-[11px] font-mono text-slate-300 mb-2">
        <span>Min: {minV.toFixed(3)}</span>
        <span className="text-cyan-300">{metric === "gw" ? "LIGO Strain h+ (×10⁻²¹)" : metric}</span>
        <span>Max: {maxV.toFixed(3)}</span>
      </div>
      <svg viewBox="0 0 640 240" className="w-full h-56">
        <line x1={30} y1={210} x2={610} y2={210} stroke="rgba(148,163,184,0.25)" />
        <line x1={30} y1={40} x2={30} y2={210} stroke="rgba(148,163,184,0.25)" />
        <polyline fill="none" stroke="#00c3f5" strokeWidth={2.2} points={pts} />
      </svg>
    </div>
  );
}

function AstrodynamicsPanel({
  bodies,
  planetsAndMoons,
  originId,
  targetId,
  gMultiplier,
  onChangeOrigin,
  onChangeTarget,
  onLaunchProbe,
}: {
  bodies: CelestialBody[];
  planetsAndMoons: CelestialBody[];
  originId: string;
  targetId: string;
  gMultiplier: number;
  onChangeOrigin: (id: string) => void;
  onChangeTarget: (id: string) => void;
  onLaunchProbe: (o: string, t: string) => void;
}) {
  const star = bodies.find((b) => b.alive && b.category === "star") ?? bodies[0];
  const origin = bodies.find((b) => b.id === originId);
  const target = bodies.find((b) => b.id === targetId);

  const plan = useMemo(() => {
    if (!star || !origin || !target) return null;
    const r1 = vecLen(vecSub(origin.pos, star.pos));
    const r2 = vecLen(vecSub(target.pos, star.pos));
    return computeTransferPlan(star.massKg, r1, r2, gMultiplier);
  }, [star, origin, target, gMultiplier]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-[10px] font-mono text-slate-400">Departure Body</span>
          <select
            value={originId}
            onChange={(e) => onChangeOrigin(e.target.value)}
            className="w-full bg-slate-900 border border-slate-500/30 rounded-lg px-2.5 py-2 text-xs"
          >
            {planetsAndMoons.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[10px] font-mono text-slate-400">Destination Body</span>
          <select
            value={targetId}
            onChange={(e) => onChangeTarget(e.target.value)}
            className="w-full bg-slate-900 border border-slate-500/30 rounded-lg px-2.5 py-2 text-xs"
          >
            {planetsAndMoons.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </label>
      </div>

      {plan && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">
            <div className="text-[10px] font-mono text-slate-400">Hohmann Total Δv</div>
            <div className="font-mono text-cyan-200 mt-0.5">{(plan.hohmannTotalDv / 1000).toFixed(2)} km/s</div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">
            <div className="text-[10px] font-mono text-slate-400">Transfer Time</div>
            <div className="font-mono text-slate-100 mt-0.5">{formatTimeDuration(plan.hohmannTimeS)}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">
            <div className="text-[10px] font-mono text-slate-400">Launch Phase Angle</div>
            <div className="font-mono text-amber-200 mt-0.5">{plan.phaseAngleDeg.toFixed(1)}°</div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20">
            <div className="text-[10px] font-mono text-slate-400">Bi-Elliptic Δv</div>
            <div className="font-mono text-violet-200 mt-0.5">
              {(plan.biEllipticTotalDv / 1000).toFixed(2)} km/s
              {plan.recommendBiElliptic ? " ★" : ""}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={!origin || !target || origin.id === target.id}
        onClick={() => origin && target && onLaunchProbe(origin.id, target.id)}
        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500/25 to-cyan-500/25 border border-emerald-400/50 text-emerald-100 font-medium hover:brightness-110 disabled:opacity-40 cursor-pointer"
      >
        Launch Transfer Spacecraft on Hohmann Trajectory
      </button>
    </div>
  );
}

void Flame;
