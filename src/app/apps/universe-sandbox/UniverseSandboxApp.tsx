"use client";

import React, { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  AU_M,
  DEFAULT_PHYSICS_SETTINGS,
  DEFAULT_TOOL_OPTIONS,
  DEFAULT_VIEW_SETTINGS,
  G_SI,
  OBJECT_CATALOG,
  createBody,
  formatTimeDuration,
} from "./lib/constants";
import { UniverseEngine } from "./lib/physicsEngine";
import { UniverseRenderer3D } from "./lib/renderer3d";
import { UniverseAudioEngine } from "./lib/audioEngine";
import { SnapshotHistoryManager } from "./lib/snapshotHistory";
import { SCENARIOS } from "./lib/scenarios";
import {
  DATASET_CATALOG,
  buildDatasetSystem,
  parseCustomCatalogCsvOrJson,
  spawnDatasetIntoScene,
} from "./lib/datasets";
import {
  DEFAULT_VIDEO_OPTIONS,
  SimulationVideoRecorder,
  type RecordedClip,
  type VideoRecordingOptions,
} from "./lib/videoRecorder";
import { applyPlanetBrush } from "./lib/climateGeology";
import { applyWeaponAction } from "./lib/collisions";
import { applyPlanetaryDefense, buildMegastructureAround } from "./lib/civilizations";
import { triggerSupernova } from "./lib/stellarCosmology";
import {
  computeLagrangePoints,
  computeTransferPlan,
  findDominantParent,
  predictStateOrbit,
  vecAdd,
  vecLen,
  vecNorm,
  vecScale,
  vecSub,
} from "./lib/orbitalMath";
import { processCoPilotPrompt } from "./lib/aiCopilot";
import { TopControlBar } from "./components/TopControlBar";
import { ToolDock } from "./components/ToolDock";
import { InspectorPanel } from "./components/InspectorPanel";
import { OverlayAndLawsDrawer } from "./components/OverlayAndLawsDrawer";
import { BodyOutliner } from "./components/BodyOutliner";
import { ScienceLabModals, type ActiveModalKind } from "./components/ScienceLabModals";
import type {
  CelestialBody,
  CoPilotMessage,
  PhysicsSettings,
  SimulationSnapshot,
  ToolId,
  ToolOptions,
  Vec3,
  ViewSettings,
} from "./lib/types";
import "./universe-sandbox.css";

class WebGLErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#03030c] text-slate-200 p-6 text-center">
          <div className="text-lg font-semibold mb-2">WebGL2 Context Unavailable</div>
          <p className="text-xs text-slate-400 max-w-md">
            Universe Sandbox requires a WebGL-enabled browser. Please enable hardware acceleration and reload.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

const TOOL_DESCRIPTIONS: Record<ToolId, string> = {
  select: "Click any body or label to inspect",
  spawn: "Hover for live 3D orbital preview · Click space to place",
  laser: "Hold & drag on a body to heat or push",
  sculpt: "Hold & drag on a planet to paint terrain, water, ice or craters",
  terraform: "Use the Terraform panel to deploy mirrors, sunshades & shields",
  gravity_brush: "Hold & drag in space to push, pull or swirl bodies",
  time_bubble: "Click space to place a local time-dilation sphere",
  mass_siphon: "Click a recipient planet to siphon atmosphere & oceans",
  weapon: "Select target and trigger payload in Destruction panel",
  defense: "Select threat and launch deflection maneuver in Defense panel",
  megastructure: "Select host star/planet and construct in Megastructures panel",
  freeze_edit: "Physics paused safely — edit properties in Inspector",
};

const mobileMediaSub = (cb: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(max-width: 767px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

function UniverseSandboxCore() {
  const isMobile = useSyncExternalStore(
    mobileMediaSub,
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false,
  );
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const engineRef = useRef<UniverseEngine | null>(null);
  const rendererRef = useRef<UniverseRenderer3D | null>(null);
  const audioRef = useRef<UniverseAudioEngine | null>(null);
  const historyRef = useRef<SnapshotHistoryManager | null>(null);
  const videoRecorderRef = useRef<SimulationVideoRecorder | null>(null);
  const coopChannelRef = useRef<BroadcastChannel | null>(null);

  const [scenarioId, setScenarioId] = useState<string>("solar-system");
  const [customSystemName, setCustomSystemName] = useState<string | null>(null);
  const [selectedBodyId, setSelectedBodyId] = useState<string | null>("earth");
  const [activeTool, setActiveTool] = useState<ToolId>("select");
  const [toolOptions, setToolOptions] = useState<ToolOptions>(DEFAULT_TOOL_OPTIONS);
  const [view, setView] = useState<ViewSettings>(DEFAULT_VIEW_SETTINGS);
  const [physicsState, setPhysicsState] = useState<PhysicsSettings>(DEFAULT_PHYSICS_SETTINGS);
  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState(SCENARIOS[0].defaultTimeScale);
  const [simTimeS, setSimTimeS] = useState(0);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [overlaysOpen, setOverlaysOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModalKind>(null);
  const [recordingVideo, setRecordingVideo] = useState(false);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [recordingElapsedS, setRecordingElapsedS] = useState(0);
  const [videoOptions, setVideoOptions] = useState<VideoRecordingOptions>(DEFAULT_VIDEO_OPTIONS);
  const [lastRecordedClip, setLastRecordedClip] = useState<RecordedClip | null>(null);
  const [outlinerOpen, setOutlinerOpen] = useState<boolean | null>(null);
  const [eventFeedState, setEventFeedState] = useState<boolean | null>(null);
  const effectiveOutlinerExpanded = outlinerOpen ?? !isMobile;
  const effectiveEventFeedCollapsed = eventFeedState ?? isMobile;
  const [snapshots, setSnapshots] = useState<SimulationSnapshot[]>([]);
  const [hudVersion, setHudVersion] = useState(0);
  const [hoveringBody, setHoveringBody] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copilotMessages, setCopilotMessages] = useState<CoPilotMessage[]>([
    {
      id: "cp-welcome",
      role: "assistant",
      content:
        "Welcome to **Universe Sandbox**. Ask me to explain any world's climate/orbit, or issue scene-graph commands like *\"Create a carbon super-Earth with rings\"*, *\"Build a Dyson swarm\"*, or *\"Enable General Relativity\"*.",
      timestamp: 0,
    },
  ]);

  const activeToolRef = useRef(activeTool);
  const toolOptionsRef = useRef(toolOptions);
  const viewRef = useRef(view);
  const selectedBodyIdRef = useRef(selectedBodyId);
  const scenarioTitleRef = useRef(SCENARIOS[0].name);
  const stopVideoCaptureRef = useRef<(() => void) | null>(null);
  const hoveredBodyIdRef = useRef<string | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingToolRef = useRef(false);
  const spawnDragStart64Ref = useRef<Vec3 | null>(null);

  useEffect(() => {
    activeToolRef.current = activeTool;
    if (activeTool !== "spawn") {
      rendererRef.current?.clearSpawnPreview();
      spawnDragStart64Ref.current = null;
    }
    if (activeTool !== "laser") {
      rendererRef.current?.hideLaserBeam();
    }
    draggingToolRef.current = false;
    pointerDownPosRef.current = null;
  }, [activeTool]);

  useEffect(() => {
    toolOptionsRef.current = toolOptions;
  }, [toolOptions]);

  useEffect(() => {
    viewRef.current = view;
    if (engineRef.current) {
      engineRef.current.maxTrailPoints = view.trailLength;
    }
  }, [view]);

  useEffect(() => {
    selectedBodyIdRef.current = selectedBodyId;
  }, [selectedBodyId]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 4200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const selectToolSafely = useCallback((t: ToolId) => {
    draggingToolRef.current = false;
    pointerDownPosRef.current = null;
    spawnDragStart64Ref.current = null;
    rendererRef.current?.clearSpawnPreview();
    rendererRef.current?.hideLaserBeam();
    if (rendererRef.current) rendererRef.current.controls.enabled = true;
    setActiveTool(t);
    if (t !== "select" && window.matchMedia("(max-width: 767px)").matches) {
      setOverlaysOpen(false);
      setOutlinerOpen(false);
      setSelectedBodyId(null);
    }
    if (t === "freeze_edit" && engineRef.current) {
      engineRef.current.paused = true;
      setPaused(true);
      showToast("Freeze-Frame Sculptor active — physics paused cleanly.");
    }
  }, [showToast]);

  const loadScenario = useCallback(
    (id: string) => {
      const sc = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
      const engine = engineRef.current;
      const renderer = rendererRef.current;
      const hist = historyRef.current;
      if (!engine || !renderer) return;

      const built = sc.build();
      engine.settings = {
        ...DEFAULT_PHYSICS_SETTINGS,
        ...(sc.physicsOverrides ?? {}),
      };
      engine.timeScale = sc.defaultTimeScale;
      engine.paused = false;
      engine.loadState({
        bodies: built.bodies,
        debris: built.debris,
        timeBubbles: built.timeBubbles,
        timeline: built.timeline,
        simTimeS: 0,
      });

      const nextView: ViewSettings = {
        ...DEFAULT_VIEW_SETTINGS,
        visualScaleMode: sc.recommendedScaleMode ?? "observatory",
        ...(sc.viewOverrides ?? {}),
      };
      setView(nextView);
      setPhysicsState({ ...engine.settings });
      setTimeScale(sc.defaultTimeScale);
      setPaused(false);
      setSimTimeS(0);
      setScenarioId(sc.id);
      setCustomSystemName(null);
      scenarioTitleRef.current = sc.name;
      selectToolSafely("select");

      const nextFocus = built.focusId ?? built.bodies[0]?.id ?? null;
      setSelectedBodyId(nextFocus);
      renderer.resetCameraForScenario(built.bodies, nextFocus);

      if (hist) {
        hist.clear();
        hist.capture("Initial State", 0, engine.bodies, engine.debris, engine.timeBubbles, engine.settings);
        setSnapshots([...hist.ring]);
      }
      setHudVersion((v) => v + 1);
      showToast(`Loaded: ${sc.name}`);
    },
    [selectToolSafely, showToast],
  );

  // Initialize Engine, Three.js Renderer, Audio, and 60fps RAF Loop
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const engine = new UniverseEngine();
    const renderer = new UniverseRenderer3D(container);
    const audio = new UniverseAudioEngine();
    const history = new SnapshotHistoryManager();

    engineRef.current = engine;
    rendererRef.current = renderer;
    audioRef.current = audio;
    historyRef.current = history;

    const initialSc = SCENARIOS[0];
    const built = initialSc.build();
    engine.timeScale = initialSc.defaultTimeScale;
    engine.loadState({ bodies: built.bodies, debris: built.debris, simTimeS: 0 });
    renderer.resetCameraForScenario(built.bodies, "sun");
    history.capture("Initial State", 0, engine.bodies, engine.debris, engine.timeBubbles, engine.settings);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("universe-sandbox-coop");
      coopChannelRef.current = channel;
      channel.onmessage = (ev) => {
        if (ev.data?.type === "sync-snapshot" && ev.data.payload) {
          const snap = ev.data.payload as SimulationSnapshot;
          const restored = history.cloneSnapshotForRestore(snap);
          engine.settings = restored.physics;
          engine.loadState(restored);
          setHudVersion((v) => v + 1);
          showToast("Synced simulation state from Co-Op room!");
        }
      };
    }

    const onResize = () => renderer.resize();
    window.addEventListener("resize", onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      renderer.keysPressed.add(e.code);
      if (e.code === "Escape") {
        setActiveModal(null);
        setOverlaysOpen(false);
        setActiveTool("select");
        renderer.clearSpawnPreview();
        renderer.hideLaserBeam();
        renderer.controls.enabled = true;
        setView((v) => (v.cameraMode !== "orbit" ? { ...v, cameraMode: "orbit" } : v));
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        engine.paused = !engine.paused;
        setPaused(engine.paused);
      } else if (e.code === "KeyF" && selectedBodyIdRef.current) {
        const b = engine.bodies.find((x) => x.id === selectedBodyIdRef.current && x.alive);
        if (b) renderer.focusOnBodySmooth(b, engine.bodies, viewRef.current);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      renderer.keysPressed.delete(e.code);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let snapTimer = 0;
    let fpsFrames = 0;
    let fpsAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const stepEvents = engine.step(dt);
      renderer.renderFrame(engine, viewRef.current, selectedBodyIdRef.current, now / 1000);

      // Zero-rerender 60fps 2D HUD Canvas: 1:1 Pinpoint Locator Beacons, De-overlapped Labels & Physical Scale Bar
      const hudCanvas = hudCanvasRef.current;
      if (hudCanvas) {
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (hudCanvas.width !== Math.round(w * dpr) || hudCanvas.height !== Math.round(h * dpr)) {
          hudCanvas.width = Math.round(w * dpr);
          hudCanvas.height = Math.round(h * dpr);
        }
        const ctx = hudCanvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          const vNow = viewRef.current;
          const overlay = renderer.getScreenOverlaySnapshot(engine.bodies, selectedBodyIdRef.current);

          // Draw pinpoint beacons for sub-pixel 1:1 bodies + selected/hovered brackets
          if (vNow.showPinpointBeacons || selectedBodyIdRef.current) {
            for (const m of overlay.markers) {
              const isHovered = m.id === hoveredBodyIdRef.current;
              if (vNow.showPinpointBeacons && m.isSubPixel) {
                ctx.beginPath();
                ctx.arc(m.x, m.y, m.selected || isHovered ? 5 : 3.2, 0, Math.PI * 2);
                ctx.fillStyle = m.colorHex;
                ctx.globalAlpha = m.selected || isHovered ? 0.95 : 0.78;
                ctx.fill();

                ctx.beginPath();
                ctx.arc(m.x, m.y, m.selected || isHovered ? 10 : 7, 0, Math.PI * 2);
                ctx.strokeStyle = m.selected ? "#22d3ee" : m.colorHex;
                ctx.lineWidth = m.selected ? 1.5 : 0.9;
                ctx.globalAlpha = m.selected ? 0.9 : 0.42;
                ctx.stroke();
              } else if (m.selected || isHovered) {
                const rad = Math.max(10, Math.min(48, m.pixelRadius + 6));
                ctx.beginPath();
                ctx.arc(m.x, m.y, rad, 0, Math.PI * 2);
                ctx.strokeStyle = m.selected ? "rgba(34,211,238,0.65)" : "rgba(255,255,255,0.4)";
                ctx.lineWidth = 1.2;
                ctx.setLineDash([4, 4]);
                ctx.globalAlpha = 0.85;
                ctx.stroke();
                ctx.setLineDash([]);
              }
            }
          }

          // Greedy de-overlapped crisp body labels
          if (vNow.showLabels) {
            ctx.globalAlpha = 1;
            ctx.font = "500 10.5px ui-monospace, SFMono-Regular, Menlo, monospace";
            const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
            const sorted = [...overlay.markers].sort((a, b) => {
              if (a.selected !== b.selected) return a.selected ? -1 : 1;
              if (a.id === hoveredBodyIdRef.current) return -1;
              if (b.id === hoveredBodyIdRef.current) return 1;
              const rank = (c: string) => (c === "star" || c === "compact" ? 0 : c === "planet" ? 1 : c === "moon" ? 2 : 3);
              return rank(a.category) - rank(b.category);
            });

            for (const m of sorted) {
              if (m.x < 18 || m.x > w - 18 || m.y < 18 || m.y > h - 18) continue;
              const labelText = m.selected
                ? `${m.name} (${m.tempK > 900 ? `${Math.round(m.tempK)}K` : `${Math.round(m.tempK - 273.15)}°C`})`
                : m.name;
              const tw = ctx.measureText(labelText).width + 14;
              const th = 16;
              const offsetUp = Math.min(36, Math.max(11, m.pixelRadius + 7));
              const lx = Math.max(8, Math.min(w - tw - 8, m.x - tw * 0.5));
              const ly = Math.max(8, m.y - offsetUp - th);

              const overlaps = placedBoxes.some(
                (b) => lx < b.x2 + 4 && lx + tw > b.x1 - 4 && ly < b.y2 + 3 && ly + th > b.y1 - 3,
              );
              if (overlaps && !m.selected && m.id !== hoveredBodyIdRef.current) continue;
              placedBoxes.push({ x1: lx, y1: ly, x2: lx + tw, y2: ly + th });

              ctx.fillStyle = m.selected ? "rgba(8, 51, 68, 0.82)" : "rgba(6, 10, 24, 0.64)";
              ctx.strokeStyle = m.selected ? "rgba(34, 211, 238, 0.72)" : "rgba(148, 163, 184, 0.24)";
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(lx, ly, tw, th, 4);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = m.colorHex;
              ctx.beginPath();
              ctx.arc(lx + 6, ly + th * 0.5, 2.3, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = m.selected ? "#cffafe" : "#e2e8f0";
              ctx.fillText(labelText, lx + 11, ly + 11.5);
            }
          }

          // Dynamic physical scale bar (bottom center-right)
          if (vNow.showScaleBar) {
            const rawM = overlay.metersPerPixel * 96;
            const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(1, rawM))));
            const norm = rawM / pow10;
            const nice = norm >= 5 ? 5 : norm >= 2 ? 2 : 1;
            const barM = nice * pow10;
            const barPx = Math.max(36, Math.min(160, barM / Math.max(1, overlay.metersPerPixel)));
            const bx = w - 16 - barPx;
            const by = w < 768 ? h - 72 : h - 18;

            ctx.globalAlpha = 0.88;
            ctx.strokeStyle = "#67e8f9";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(bx, by - 5);
            ctx.lineTo(bx, by);
            ctx.lineTo(bx + barPx, by);
            ctx.lineTo(bx + barPx, by - 5);
            ctx.stroke();

            ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
            ctx.fillStyle = "#cbd5e1";
            const label = `${renderer.formatScaleBarLabel(barM)} · ${vNow.visualScaleMode === "realistic" ? "1:1 TRUE" : vNow.visualScaleMode.toUpperCase()}`;
            ctx.fillText(label, bx + barPx - ctx.measureText(label).width, by - 8);
          }
          ctx.globalAlpha = 1;
        }
      }

      if (stepEvents.impactSlowed) {
        setTimeScale(engine.timeScale);
        showToast("Auto-slowed simulation speed for major collision!");
      }
      if (stepEvents.hadCollision) {
        const sel = engine.bodies.find((b) => b.id === selectedBodyIdRef.current);
        audio.playImpact(1.4, sel?.climate.surfacePressurePa ?? 1);
      }
      if (stepEvents.hadSupernova) {
        const hasKn = engine.shockwaves.some((sw) => sw.kind === "kilonova" && (sw.realAgeS ?? 0) < 0.15);
        audio.playSupernova(hasKn);
      }
      if (stepEvents.hadWormhole) {
        audio.playWormholeChime();
      }

      // Composite recorded frame onto Video Studio stream if actively recording
      const rec = videoRecorderRef.current;
      if (rec && rec.isRecording()) {
        const scLabel = `${scenarioTitleRef.current} · t=${formatTimeDuration(engine.simTimeS)} · ${viewRef.current.visualScaleMode === "realistic" ? "1:1" : viewRef.current.visualScaleMode}`;
        const hitLimit = rec.compositeFrame(renderer.renderer.domElement, hudCanvasRef.current, scLabel);
        if (hitLimit) {
          stopVideoCaptureRef.current?.();
        }
      }

      fpsFrames += 1;
      fpsAccum += dt;
      if (fpsAccum >= 0.5) {
        engine.stats.fps = fpsFrames / fpsAccum;
        fpsFrames = 0;
        fpsAccum = 0;
      }

      hudTimer += dt;
      if (hudTimer >= 0.14) {
        hudTimer = 0;
        setSimTimeS(engine.simTimeS);
        if (rec && rec.isRecording()) {
          setRecordingElapsedS(rec.getElapsedS());
        }
        setHudVersion((v) => v + 1);

        const sel = engine.bodies.find((b) => b.id === selectedBodyIdRef.current && b.alive);
        audio.updateTelemetry({
          gwStrain: engine.gwStrainPlus,
          orbitalHarmonyHz: 110 + (engine.bodies.filter((b) => b.alive).length % 8) * 22,
          surfacePressurePa: sel?.climate.surfacePressurePa ?? 0,
          inSurfaceCamera: viewRef.current.cameraMode === "surface",
          hasPulsar: engine.bodies.some((b) => b.alive && (b.subtype === "pulsar" || b.subtype === "magnetar")),
        });
      }

      snapTimer += dt;
      if (!engine.paused && snapTimer >= 2.2) {
        snapTimer = 0;
        history.capture(
          `t=${(engine.simTimeS / 86400).toFixed(1)}d`,
          engine.simTimeS,
          engine.bodies,
          engine.debris,
          engine.timeBubbles,
          engine.settings,
        );
        setSnapshots([...history.ring]);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      channel?.close();
      void videoRecorderRef.current?.stop();
      audio.dispose();
      renderer.dispose();
    };
  }, [showToast]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  /** Compute spawn candidate state (pos, vel) from pointer world coordinate & active orbit mode. */
  const computeCandidateSpawn = useCallback((point64: Vec3, launchTip64?: Vec3) => {
    const engine = engineRef.current;
    const opts = toolOptionsRef.current;
    const tpl = OBJECT_CATALOG.find((t) => t.id === opts.spawnTemplateId) ?? OBJECT_CATALOG[0];
    if (!engine) return null;

    const parent =
      (selectedBodyIdRef.current
        ? engine.bodies.find((b) => b.id === selectedBodyIdRef.current && b.alive)
        : null) ?? engine.bodies.find((b) => b.alive && b.category === "star") ?? engine.bodies[0];

    const probeBody = tpl.create(point64, [0, 0, 0]);
    probeBody.massKg *= Math.max(0.05, opts.spawnMassScale);
    probeBody.radiusM *= Math.max(0.2, opts.spawnRadiusScale);
    let spawnPos: Vec3 = [point64[0], point64[1], point64[2]];
    let spawnVel: Vec3 = [0, 0, 0];

    if (opts.spawnOrbitMode === "lagrange" && parent) {
      const gp = findDominantParent(parent, engine.bodies);
      if (gp) {
        const lps = computeLagrangePoints(gp, parent);
        const lp = lps[opts.spawnLagrangeIndex - 1];
        spawnPos = lp.pos;
        spawnVel = lp.vel;
      }
    } else if (opts.spawnOrbitMode === "launch" && launchTip64) {
      const pull = vecSub(launchTip64, point64);
      const pullDist = vecLen(pull);
      const speed = Math.min(250000, Math.max(4000, (pullDist / AU_M) * 42000)) * Math.max(0.1, opts.spawnSpeedScale);
      const dir = pullDist > 1e3 ? vecNorm(pull) : [1, 0, 0] as Vec3;
      spawnVel = vecAdd(parent ? parent.vel : [0, 0, 0], vecScale(dir, speed));
    } else if (parent && opts.spawnOrbitMode !== "launch") {
      const rVec = vecSub(spawnPos, parent.pos);
      const r = Math.max(parent.radiusM * 2.2, vecLen(rVec));
      const vCirc = Math.sqrt((G_SI * engine.settings.gMultiplier * Math.max(1, Math.abs(parent.massKg) + Math.abs(probeBody.massKg))) / r);
      const tangent = vecNorm([rVec[2], 0, -rVec[0]]);
      const speedScale =
        opts.spawnOrbitMode === "elliptical"
          ? Math.sqrt(Math.max(0.1, 1 - Math.min(0.9, opts.spawnEccentricity)))
          : 1.0;
      spawnVel = vecAdd(parent.vel, vecScale(tangent, vCirc * speedScale));
    } else if (parent && opts.spawnOrbitMode === "launch") {
      const dir = vecNorm(vecSub(parent.pos, spawnPos));
      spawnVel = vecAdd(parent.vel, vecScale(dir, 28000 * Math.max(0.1, opts.spawnSpeedScale)));
    }

    return { tpl, parent, probeBody, spawnPos, spawnVel };
  }, []);

  const handleCanvasInteraction = useCallback(
    (clientX: number, clientY: number, isDrag: boolean, launchTip64?: Vec3) => {
      const container = viewportRef.current;
      const renderer = rendererRef.current;
      const engine = engineRef.current;
      if (!container || !renderer || !engine) return;

      const hit =
        activeToolRef.current === "select"
          ? renderer.pickBodyAtScreenPos(clientX, clientY, engine.bodies)
          : renderer.raycastScene(
              ((clientX - container.getBoundingClientRect().left) / Math.max(1, container.getBoundingClientRect().width)) * 2 - 1,
              -((clientY - container.getBoundingClientRect().top) / Math.max(1, container.getBoundingClientRect().height)) * 2 + 1,
            );
      const tool = activeToolRef.current;
      const opts = toolOptionsRef.current;

      if (tool === "select" && !isDrag) {
        if (hit.bodyId) {
          setSelectedBodyId(hit.bodyId);
          renderer.setFocusBody(hit.bodyId, engine.bodies);
          if (container.clientWidth < 768) {
            setOverlaysOpen(false);
            setOutlinerOpen(false);
          }
        }
        return;
      }

      if (tool === "laser") {
        if (hit.bodyId) {
          const target = engine.bodies.find((b) => b.id === hit.bodyId && b.alive);
          if (target) {
            const cam64 = renderer.toWorld64FromScene(renderer.camera.position);
            renderer.showLaserBeam(cam64, target.pos, opts.laserColorHex);
            const heatBoost = (opts.laserPowerW / 1e25) * 18;
            target.climate.meanTempK += heatBoost;
            target.temperatureK += heatBoost;
            target.impactGlow = Math.min(1, target.impactGlow + 0.14);
            if (opts.laserPushMode) {
              const dir = vecNorm(vecSub(target.pos, cam64));
              const dv = Math.min(8000, opts.laserPowerW / Math.max(1e18, target.massKg * 3e6));
              target.vel = vecAdd(target.vel, vecScale(dir, dv));
            }
            audioRef.current?.playLaserPulse();
          }
        }
        return;
      }

      if (tool === "sculpt" && hit.bodyId && hit.uv) {
        const target = engine.bodies.find((b) => b.id === hit.bodyId && b.alive);
        if (target) {
          applyPlanetBrush(target, hit.uv[0], hit.uv[1], opts.sculptMode, opts.sculptStrength, opts.sculptRadius);
          setHudVersion((v) => v + 1);
        }
        return;
      }

      if (tool === "gravity_brush") {
        const radiusM = 0.6 * AU_M;
        for (const b of engine.bodies) {
          if (!b.alive || b.pinned) continue;
          const diff = vecSub(hit.point64, b.pos);
          const d = vecLen(diff);
          if (d < radiusM) {
            const dir = vecNorm(diff);
            const strength = 2200 * opts.gravityStrength;
            if (opts.gravityMode === "well") {
              b.vel = vecAdd(b.vel, vecScale(dir, strength));
            } else if (opts.gravityMode === "repulsor") {
              b.vel = vecSub(b.vel, vecScale(dir, strength));
            } else {
              b.vel = vecAdd(b.vel, vecScale([-dir[2], 0, dir[0]], strength));
            }
          }
        }
        return;
      }

      if (isDrag) return;

      if (tool === "spawn") {
        const cand = computeCandidateSpawn(spawnDragStart64Ref.current ?? hit.point64, launchTip64);
        if (!cand) return;
        const { tpl, parent, spawnPos, spawnVel } = cand;

        if (opts.spawnOrbitMode === "binary") {
          const sample = tpl.create(spawnPos, [0, 0, 0]);
          const mScaled = sample.massKg * Math.max(0.05, opts.spawnMassScale);
          const rScaled = sample.radiusM * Math.max(0.2, opts.spawnRadiusScale);
          const sep = Math.max(rScaled * 6, 0.28 * AU_M);
          const vOrb = Math.sqrt((G_SI * engine.settings.gMultiplier * (2 * Math.abs(mScaled))) / sep) * 0.5;
          const b1 = tpl.create([spawnPos[0] - sep * 0.5, spawnPos[1], spawnPos[2]], [spawnVel[0], spawnVel[1], spawnVel[2] + vOrb]);
          const b2 = tpl.create([spawnPos[0] + sep * 0.5, spawnPos[1], spawnPos[2]], [spawnVel[0], spawnVel[1], spawnVel[2] - vOrb]);
          b1.massKg = mScaled;
          b2.massKg = mScaled;
          b1.radiusM = rScaled;
          b2.radiusM = rScaled;
          b1.name = `${b1.name} A`;
          b2.name = `${b2.name} B`;
          engine.bodies.push(b1, b2);
          setSelectedBodyId(b1.id);
          showToast(`Spawned Binary Pair: ${b1.name} & ${b2.name}`);
          if (opts.placeOnce) selectToolSafely("select");
          return;
        }

        if (opts.spawnOrbitMode === "ring" || opts.spawnOrbitMode === "belt") {
          const center = parent ?? engine.bodies[0];
          const baseR = center ? Math.max(center.radiusM * 2.2, vecLen(vecSub(spawnPos, center.pos))) : 2 * AU_M;
          for (let i = 0; i < 180; i++) {
            const r = baseR * (0.85 + Math.random() * 0.35);
            const ang = Math.random() * Math.PI * 2;
            const v = center ? Math.sqrt((G_SI * Math.max(1, Math.abs(center.massKg))) / r) : 15000;
            engine.debris.push({
              id: `spawn-ring-${Date.now()}-${i}`,
              pos: [
                (center?.pos[0] ?? 0) + Math.cos(ang) * r,
                (center?.pos[1] ?? 0) + (Math.random() - 0.5) * baseR * 0.03,
                (center?.pos[2] ?? 0) + Math.sin(ang) * r,
              ],
              vel: [
                (center?.vel[0] ?? 0) + Math.sin(ang) * v,
                center?.vel[1] ?? 0,
                (center?.vel[2] ?? 0) - Math.cos(ang) * v,
              ],
              colorHex: opts.spawnOrbitMode === "ring" ? "#bae6fd" : "#94a3b8",
              tempK: 160,
              radiusM: 4e4,
              massKg: 1e15,
              charge: 0,
              hasLifeSpores: false,
              ageS: 0,
              maxAgeS: 1e18,
              kind: opts.spawnOrbitMode === "ring" ? "ice" : "rock",
            });
          }
          showToast(`Spawned 180-particle ${opts.spawnOrbitMode} around ${center?.name ?? "Origin"}`);
          if (opts.placeOnce) selectToolSafely("select");
          return;
        }

        const newBody = tpl.create(spawnPos, spawnVel);
        newBody.massKg *= Math.max(0.05, opts.spawnMassScale);
        newBody.radiusM *= Math.max(0.2, opts.spawnRadiusScale);
        if (parent) newBody.parentId = parent.id;
        engine.bodies.push(newBody);
        setSelectedBodyId(newBody.id);
        showToast(`Spawned ${newBody.name}`);
        if (opts.placeOnce) selectToolSafely("select");
      } else if (tool === "time_bubble") {
        engine.timeBubbles.push({
          id: `tb-${Date.now()}`,
          label: `${opts.timeBubbleFactor}× Time Bubble`,
          pos: hit.point64,
          radiusM: 0.45 * AU_M,
          timeFactor: opts.timeBubbleFactor,
        });
        showToast(`Placed ${opts.timeBubbleFactor === 0 ? "Frozen" : `${opts.timeBubbleFactor}×`} Time Bubble`);
        selectToolSafely("select");
      } else if (tool === "mass_siphon" && hit.bodyId) {
        const donor = selectedBodyIdRef.current
          ? engine.bodies.find((b) => b.id === selectedBodyIdRef.current && b.alive)
          : null;
        const recipient = engine.bodies.find((b) => b.id === hit.bodyId && b.alive);
        if (donor && recipient && donor.id !== recipient.id) {
          const pTake = donor.climate.surfacePressurePa * 0.25;
          const wTake = donor.composition.water * 0.25;
          donor.climate.surfacePressurePa -= pTake;
          recipient.climate.surfacePressurePa += pTake;
          donor.composition.water -= wTake;
          recipient.composition.water = Math.min(0.6, recipient.composition.water + wTake);
          recipient.climate.oceanCoverage = Math.min(0.95, recipient.climate.oceanCoverage + 0.15);
          showToast(`Siphoned atmosphere & oceans from ${donor.name} → ${recipient.name}!`);
        }
      }
    },
    [computeCandidateSpawn, selectToolSafely, showToast],
  );

  const updateLiveSpawnGhost = useCallback(
    (clientX: number, clientY: number) => {
      const container = viewportRef.current;
      const renderer = rendererRef.current;
      const engine = engineRef.current;
      if (!container || !renderer || !engine || activeToolRef.current !== "spawn") return;

      const rect = container.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      const hit = renderer.raycastScene(ndcX, ndcY);

      const basePos = spawnDragStart64Ref.current ?? hit.point64;
      const tipPos = spawnDragStart64Ref.current ? hit.point64 : undefined;
      const cand = computeCandidateSpawn(basePos, tipPos);
      if (!cand) return;

      const pred = predictStateOrbit(
        cand.spawnPos,
        cand.spawnVel,
        cand.probeBody.massKg,
        cand.probeBody.radiusM,
        engine.bodies,
        engine.settings,
        64,
      );

      renderer.updateSpawnPreview({
        pos64: cand.spawnPos,
        radiusUnits: renderer.computeVisualRadius(cand.probeBody, engine.bodies, viewRef.current),
        colorHex: cand.probeBody.colorHex,
        orbitPoints: pred.points,
        collision: pred.collision,
        escaped: pred.escaped,
        launchVelTip64: tipPos,
      });
    },
    [computeCandidateSpawn],
  );

  const stopVideoCapture = useCallback(() => {
    const rec = videoRecorderRef.current;
    if (!rec || !rec.isRecording()) return;
    void rec.stop().then((clip) => {
      setRecordingVideo(false);
      setRecordingPaused(false);
      setRecordingElapsedS(0);
      if (clip) {
        setLastRecordedClip((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return clip;
        });
        const a = document.createElement("a");
        a.href = clip.url;
        a.download = clip.filename;
        a.click();
        showToast(`Saved ${clip.mimeType.includes("mp4") ? "MP4" : "WebM"} recording (${clip.durationS.toFixed(1)}s)! Open Video Studio to preview.`);
      }
    });
  }, [showToast]);

  useEffect(() => {
    stopVideoCaptureRef.current = stopVideoCapture;
  }, [stopVideoCapture]);

  const toggleVideoRecord = useCallback(() => {
    const canvas = rendererRef.current?.renderer.domElement;
    if (!canvas) return;
    if (!videoRecorderRef.current) {
      videoRecorderRef.current = new SimulationVideoRecorder();
    }
    const rec = videoRecorderRef.current;
    if (rec.isRecording()) {
      stopVideoCapture();
      return;
    }
    const audioStream = videoOptions.includeAudio ? audioRef.current?.getAudioStream() : null;
    const ok = rec.start(canvas, videoOptions, audioStream);
    if (!ok) {
      showToast("MediaRecorder video capture is unavailable in this browser.");
      return;
    }
    setRecordingVideo(true);
    setRecordingPaused(false);
    setRecordingElapsedS(0);
    showToast(`Recording ${videoOptions.resolution} ${videoOptions.fps}fps video...`);
  }, [showToast, stopVideoCapture, videoOptions]);

  const togglePauseVideoRecord = useCallback(() => {
    const rec = videoRecorderRef.current;
    if (!rec || !rec.isRecording()) return;
    if (rec.isPaused()) {
      rec.resume();
      setRecordingPaused(false);
      showToast("Video recording resumed");
    } else {
      rec.pause();
      setRecordingPaused(true);
      showToast("Video recording paused");
    }
  }, [showToast]);

  const handleLoadDatasetSystem = useCallback(
    (datasetId: string) => {
      const engine = engineRef.current;
      const renderer = rendererRef.current;
      const hist = historyRef.current;
      if (!engine || !renderer) return;
      const res = buildDatasetSystem(datasetId);
      if (!res || !res.bodies.length) return;
      const entry = DATASET_CATALOG.find((d) => d.id === datasetId);
      const label = entry?.name ?? datasetId;
      const ts = res.defaultTimeScale ?? 86400 * 2;
      engine.settings = {
        ...DEFAULT_PHYSICS_SETTINGS,
        ...(res.physicsOverrides ?? {}),
      };
      engine.timeScale = ts;
      engine.paused = false;
      engine.loadState({ bodies: res.bodies, debris: res.debris, simTimeS: 0 });
      setPhysicsState({ ...engine.settings });
      setTimeScale(ts);
      setPaused(false);
      setSimTimeS(0);
      setCustomSystemName(label);
      scenarioTitleRef.current = label;
      selectToolSafely("select");
      setSelectedBodyId(res.focusId);
      renderer.resetCameraForScenario(res.bodies, res.focusId);
      if (hist) {
        hist.clear();
        hist.capture("Dataset Init", 0, engine.bodies, engine.debris, engine.timeBubbles, engine.settings);
        setSnapshots([...hist.ring]);
      }
      setHudVersion((v) => v + 1);
      showToast(`Loaded dataset: ${label}`);
    },
    [selectToolSafely, showToast],
  );

  const handleAddDatasetToScene = useCallback(
    (datasetId: string) => {
      const engine = engineRef.current;
      if (!engine) return;
      const injected = spawnDatasetIntoScene(datasetId, engine.bodies, engine.settings.gMultiplier);
      if (injected.length > 0) {
        engine.bodies.push(...injected);
        setSelectedBodyId(injected[0].id);
        setHudVersion((v) => v + 1);
        showToast(
          `Injected ${injected[0].name}${injected.length > 1 ? ` (+${injected.length - 1})` : ""} into current scene!`,
        );
      }
    },
    [showToast],
  );

  const handleImportCatalogFile = useCallback(
    (raw: string, filename: string) => {
      const engine = engineRef.current;
      if (!engine) return;
      const parsed = parseCustomCatalogCsvOrJson(raw, filename, engine.bodies, engine.settings.gMultiplier);
      if (parsed.count === 0) {
        showToast(`No valid astronomical bodies found in ${filename}.`);
        return;
      }
      engine.bodies.push(...parsed.bodies);
      setSelectedBodyId(parsed.bodies[0].id);
      setHudVersion((v) => v + 1);
      showToast(`Imported ${parsed.count} astronomical ${parsed.count === 1 ? "body" : "bodies"} from ${filename}!`);
    },
    [showToast],
  );

  const engine = engineRef.current;
  const bodies = engine?.bodies ?? [];
  const selectedBody = useMemo(
    () => (selectedBodyId ? bodies.find((b) => b.id === selectedBodyId && b.alive) ?? null : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedBodyId, hudVersion],
  );
  const currentScenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const missionBanner = currentScenario.missionGoal
    ? {
        title: currentScenario.missionGoal.title,
        ...currentScenario.missionGoal.checkStatus(bodies, simTimeS),
      }
    : null;

  return (
    <div
      ref={rootRef}
      className={`us-root ${isFullscreen ? "us-fullscreen" : ""} ${
        view.relativisticOptics ? "us-relativity-optics" : ""
      }`}
    >
      <TopControlBar
        scenarioName={customSystemName ?? currentScenario.name}
        simTimeS={simTimeS}
        timeScale={timeScale}
        paused={paused}
        view={view}
        audioEnabled={audioEnabled}
        isFullscreen={isFullscreen}
        recordingVideo={recordingVideo}
        recordingPaused={recordingPaused}
        recordingElapsedS={recordingElapsedS}
        snapshots={snapshots}
        missionBanner={missionBanner}
        onOpenScenarios={() => setActiveModal("scenarios")}
        onOpenDatasets={() => setActiveModal("datasets")}
        onTogglePause={() => {
          if (!engine) return;
          engine.paused = !engine.paused;
          setPaused(engine.paused);
        }}
        onChangeTimeScale={(s) => {
          if (!engine) return;
          engine.timeScale = s;
          setTimeScale(s);
        }}
        onRewindStep={() => {
          const hist = historyRef.current;
          if (!engine || !hist || hist.ring.length < 2) return;
          hist.ring.pop();
          const prev = hist.ring[hist.ring.length - 1];
          const restored = hist.cloneSnapshotForRestore(prev);
          engine.settings = restored.physics;
          engine.loadState(restored);
          setSimTimeS(restored.simTimeS);
          setSnapshots([...hist.ring]);
          setHudVersion((v) => v + 1);
          showToast(`Rewound to ${prev.label}`);
        }}
        onScrubSnapshot={(snapId) => {
          const hist = historyRef.current;
          if (!engine || !hist) return;
          const snap = hist.ring.find((s) => s.id === snapId);
          if (!snap) return;
          const restored = hist.cloneSnapshotForRestore(snap);
          engine.settings = restored.physics;
          engine.loadState(restored);
          setSimTimeS(restored.simTimeS);
          setHudVersion((v) => v + 1);
          showToast(`Jumped to ${snap.label}`);
        }}
        onForkTimeline={() => {
          const hist = historyRef.current;
          if (!engine || !hist) return;
          const snap = hist.capture(
            `Fork ${hist.branches.length + 1}`,
            engine.simTimeS,
            engine.bodies,
            engine.debris,
            engine.timeBubbles,
            engine.settings,
          );
          hist.forkBranch(snap, `Timeline Branch #${hist.branches.length + 1}`);
          setSnapshots([...hist.ring]);
          showToast(`Forked Multiverse Branch #${hist.branches.length}`);
        }}
        onResetScenario={() => loadScenario(scenarioId)}
        onUpdateView={(patch) => setView((prev) => ({ ...prev, ...patch }))}
        onToggleOverlaysDrawer={() => {
          setOverlaysOpen((o) => {
            const next = !o;
            if (next && isMobile) {
              setOutlinerOpen(false);
              setSelectedBodyId(null);
              if (activeTool !== "select") selectToolSafely("select");
            }
            return next;
          });
        }}
        onOpenGraphs={() => setActiveModal("graphs")}
        onOpenHR={() => setActiveModal("hr")}
        onOpenAstrodynamics={() => setActiveModal("astrodynamics")}
        onOpenCoPilot={() => setActiveModal("copilot")}
        onOpenDirector={() => setActiveModal("director")}
        onOpenSequencer={() => setActiveModal("sequencer")}
        onQuickToggleRecord={toggleVideoRecord}
        onTogglePauseRecord={togglePauseVideoRecord}
        onToggleAudio={() => {
          const next = !audioEnabled;
          setAudioEnabled(next);
          audioRef.current?.setEnabled(next, true);
          showToast(next ? "Space Sonification & Surface Audio Enabled" : "Audio Muted");
        }}
        onToggleFullscreen={() => {
          if (!document.fullscreenElement) {
            void rootRef.current?.requestFullscreen?.().catch(() => {});
          } else {
            void document.exitFullscreen?.().catch(() => {});
          }
        }}
        onOpenHelp={() => setActiveModal("help")}
      />

      {/* Main Workspace (UI panels are SIBLINGS of viewportRef — clicking UI NEVER hits canvas handlers!) */}
      <div className={`relative flex-1 min-h-0 w-full overflow-hidden us-band-${view.spectralBand}`}>
        {/* 3D WebGL2 Canvas Host (Exclusive owner of pointer tool interaction) */}
        <div
          ref={viewportRef}
          className={`w-full h-full us-viewport ${
            activeTool === "select"
              ? hoveringBody
                ? "cursor-pointer"
                : "cursor-grab active:cursor-grabbing"
              : "cursor-crosshair"
          }`}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            if (e.target !== rendererRef.current?.renderer.domElement) return;
            pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

            if (activeToolRef.current === "spawn" && toolOptionsRef.current.spawnOrbitMode === "launch") {
              const container = viewportRef.current;
              const renderer = rendererRef.current;
              if (container && renderer) {
                const rect = container.getBoundingClientRect();
                const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
                spawnDragStart64Ref.current = renderer.raycastScene(ndcX, ndcY).point64;
                renderer.controls.enabled = false;
              }
              return;
            }

            if (activeToolRef.current === "laser" || activeToolRef.current === "sculpt" || activeToolRef.current === "gravity_brush") {
              draggingToolRef.current = true;
              if (rendererRef.current) rendererRef.current.controls.enabled = false;
              handleCanvasInteraction(e.clientX, e.clientY, false);
            }
          }}
          onPointerMove={(e) => {
            if (activeToolRef.current === "spawn") {
              updateLiveSpawnGhost(e.clientX, e.clientY);
              return;
            }
            if (draggingToolRef.current) {
              handleCanvasInteraction(e.clientX, e.clientY, true);
              return;
            }
            if (activeToolRef.current === "select" && rendererRef.current && engineRef.current) {
              const pick = rendererRef.current.pickBodyAtScreenPos(e.clientX, e.clientY, engineRef.current.bodies);
              hoveredBodyIdRef.current = pick.bodyId;
              const isHover = Boolean(pick.bodyId);
              if (isHover !== hoveringBody) setHoveringBody(isHover);
            }
          }}
          onDoubleClick={(e) => {
            if (activeToolRef.current !== "select" || !rendererRef.current || !engineRef.current) return;
            const pick = rendererRef.current.pickBodyAtScreenPos(e.clientX, e.clientY, engineRef.current.bodies);
            if (pick.bodyId) {
              const b = engineRef.current.bodies.find((x) => x.id === pick.bodyId && x.alive);
              if (b) {
                setSelectedBodyId(b.id);
                rendererRef.current.focusOnBodySmooth(b, engineRef.current.bodies, viewRef.current);
              }
            }
          }}
          onPointerLeave={() => {
            hoveredBodyIdRef.current = null;
            if (hoveringBody) setHoveringBody(false);
            if (activeToolRef.current === "spawn" && !spawnDragStart64Ref.current) {
              rendererRef.current?.clearSpawnPreview();
            }
          }}
          onPointerUp={(e) => {
            if (e.button !== 0) return;

            if (spawnDragStart64Ref.current) {
              const container = viewportRef.current;
              const renderer = rendererRef.current;
              let tip64: Vec3 | undefined;
              if (container && renderer) {
                const rect = container.getBoundingClientRect();
                const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
                tip64 = renderer.raycastScene(ndcX, ndcY).point64;
                renderer.controls.enabled = true;
              }
              handleCanvasInteraction(e.clientX, e.clientY, false, tip64);
              spawnDragStart64Ref.current = null;
              pointerDownPosRef.current = null;
              rendererRef.current?.clearSpawnPreview();
              return;
            }

            if (draggingToolRef.current) {
              draggingToolRef.current = false;
              rendererRef.current?.hideLaserBeam();
              if (rendererRef.current) rendererRef.current.controls.enabled = true;
              pointerDownPosRef.current = null;
              return;
            }

            const down = pointerDownPosRef.current;
            pointerDownPosRef.current = null;
            if (e.target !== rendererRef.current?.renderer.domElement) return;
            if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
              handleCanvasInteraction(e.clientX, e.clientY, false);
            }
          }}
          onPointerCancel={() => {
            draggingToolRef.current = false;
            pointerDownPosRef.current = null;
            spawnDragStart64Ref.current = null;
            rendererRef.current?.hideLaserBeam();
            rendererRef.current?.clearSpawnPreview();
            if (rendererRef.current) rendererRef.current.controls.enabled = true;
          }}
        />

        {/* Zero-Rerender 60fps 2D Canvas HUD (1:1 Pinpoint Beacons, Labels & Scale Bar) */}
        <canvas
          ref={hudCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
        />

        {/* Active Tool / Camera Mode Pill Banner */}
        {(activeTool !== "select" || view.cameraMode !== "orbit") && (
          <div
            className="absolute top-11 md:top-3 left-1/2 -translate-x-1/2 z-20 us-glass rounded-full px-3 py-1 flex items-center gap-2 text-[11px] font-mono border border-cyan-400/40 whitespace-nowrap"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
          >
            <span className="text-cyan-300 uppercase">{view.cameraMode !== "orbit" ? `${view.cameraMode} camera` : activeTool.replace("_", " ")}</span>
            <span className="text-slate-300 hidden md:inline">· {TOOL_DESCRIPTIONS[activeTool]}</span>
            <button
              type="button"
              onClick={() => {
                selectToolSafely("select");
                if (view.cameraMode !== "orbit") setView((v) => ({ ...v, cameraMode: "orbit" }));
              }}
              className="px-2 py-0.5 rounded-full bg-cyan-500/25 text-cyan-100 hover:bg-cyan-500/40 cursor-pointer"
            >
              Esc / Done
            </button>
          </div>
        )}

        {/* Left Tool Dock */}
        <ToolDock
          activeTool={activeTool}
          toolOptions={toolOptions}
          hasSelectedBody={Boolean(selectedBody)}
          onSelectTool={selectToolSafely}
          onUpdateOptions={(patch) => setToolOptions((prev) => ({ ...prev, ...patch }))}
          onApplyWeaponNow={() => {
            if (!engine || !selectedBody) return;
            const res = applyWeaponAction(selectedBody, toolOptions.weaponKind, toolOptions.weaponYieldScale, engine.simTimeS);
            engine.debris.push(...res.debris);
            engine.shockwaves.push(...res.shockwaves);
            if (res.spawned) engine.bodies.push(res.spawned);
            audioRef.current?.playImpact(2.0, selectedBody.climate.surfacePressurePa);
            showToast(res.log);
            setHudVersion((v) => v + 1);
          }}
          onApplyDefenseNow={() => {
            if (!engine || !selectedBody) return;
            const earth = engine.bodies.find((b) => b.alive && b.name.includes("Earth")) ?? null;
            const res = applyPlanetaryDefense(selectedBody, earth, toolOptions.defenseMethod);
            if (res.spawnedProbe) engine.bodies.push(res.spawnedProbe);
            showToast(res.summary);
            setHudVersion((v) => v + 1);
          }}
          onBuildMegastructureNow={() => {
            if (!engine || !selectedBody) return;
            const ms = buildMegastructureAround(selectedBody, toolOptions.megastructureKind);
            engine.bodies.push(ms);
            setSelectedBodyId(ms.id);
            showToast(`Constructed ${ms.name}!`);
            setHudVersion((v) => v + 1);
          }}
          onDeployTerraformDevice={(kind) => {
            if (!selectedBody) return;
            const tf = selectedBody.civilization.terraforming;
            if (kind === "mirrors") tf.orbitalMirrors += 1;
            if (kind === "sunshade") tf.l1Sunshade += 1;
            if (kind === "shield") tf.magneticShield = !tf.magneticShield;
            if (kind === "ghg") tf.ghgFactories += 1;
            if (kind === "scrubber") tf.scrubberFactories += 1;
            if (kind === "comets") tf.cometBeacons += 1;
            showToast(`Terraforming updated on ${selectedBody.name}`);
            setHudVersion((v) => v + 1);
          }}
        />

        {/* Bottom-Left System Outliner */}
        <BodyOutliner
          bodies={bodies}
          selectedBodyId={selectedBodyId}
          expanded={effectiveOutlinerExpanded}
          onToggleExpanded={() => {
            const next = !effectiveOutlinerExpanded;
            setOutlinerOpen(next);
            if (next && isMobile) {
              setOverlaysOpen(false);
              setSelectedBodyId(null);
              if (activeTool !== "select") selectToolSafely("select");
            }
          }}
          onSelectBody={(id) => {
            setSelectedBodyId(id);
            if (isMobile) {
              setOutlinerOpen(false);
              setOverlaysOpen(false);
            }
            if (engine) rendererRef.current?.setFocusBody(id, engine.bodies);
          }}
          onFocusBody={(id) => {
            const b = engine?.bodies.find((x) => x.id === id && x.alive);
            if (b && engine && rendererRef.current) rendererRef.current.focusOnBodySmooth(b, engine.bodies, view);
          }}
        />

        {/* Right Body Inspector */}
        {!overlaysOpen && (!isMobile || activeTool === "select" || activeTool === "freeze_edit") && (
          <InspectorPanel
            body={selectedBody}
            allBodies={bodies}
            gMultiplier={physicsState.gMultiplier}
            onClose={() => setSelectedBodyId(null)}
            onFocusBody={(id) => {
              const b = engine?.bodies.find((x) => x.id === id && x.alive);
              if (b && engine && rendererRef.current) rendererRef.current.focusOnBodySmooth(b, engine.bodies, view);
            }}
            onEnterSurfaceView={(id) => {
              setSelectedBodyId(id);
              setView((v) => ({ ...v, cameraMode: "surface" }));
              showToast("First-Person Surface Mode — use WASD to walk along latitude/longitude!");
            }}
            onEnterCockpitView={(id) => {
              setSelectedBodyId(id);
              setView((v) => ({ ...v, cameraMode: "cockpit" }));
              showToast("Spacecraft Pilot Cockpit — W thrusts forward, A/D/Q/E steer!");
            }}
            onDuplicateBody={(id) => {
              if (!engine) return;
              const src = engine.bodies.find((x) => x.id === id && x.alive);
              if (!src) return;
              const clone = createBody({
                name: `${src.name} (Clone)`,
                category: src.category,
                subtype: src.subtype,
                massKg: src.massKg,
                radiusM: src.radiusM,
                pos: [src.pos[0] + Math.max(src.radiusM * 4.5, 1e6), src.pos[1], src.pos[2]],
                vel: [...src.vel],
                rotPeriodS: src.rotPeriodS,
                axialTiltDeg: src.axialTiltDeg,
                temperatureK: src.temperatureK,
                luminosityW: src.luminosityW,
                colorHex: src.colorHex,
                visualProfile: src.visualProfile,
                parentId: src.parentId,
                composition: { ...src.composition },
                climate: { ...src.climate },
                biosphere: { ...src.biosphere },
                rings: src.rings ? { ...src.rings, gaps: [...src.rings.gaps] } : null,
              });
              clone.proceduralParams = { ...src.proceduralParams };
              engine.bodies.push(clone);
              setSelectedBodyId(clone.id);
              showToast(`Duplicated ${src.name}`);
            }}
            onDeleteBody={(id) => {
              if (!engine) return;
              const b = engine.bodies.find((x) => x.id === id);
              if (b) b.alive = false;
              setSelectedBodyId(null);
            }}
            onTriggerWeapon={(id, kind) => {
              if (!engine) return;
              const b = engine.bodies.find((x) => x.id === id && x.alive);
              if (!b) return;
              const res = applyWeaponAction(b, kind, 1, engine.simTimeS);
              engine.debris.push(...res.debris);
              engine.shockwaves.push(...res.shockwaves);
              audioRef.current?.playImpact(2, b.climate.surfacePressurePa);
              showToast(res.log);
              setHudVersion((v) => v + 1);
            }}
            onTriggerSupernova={(id, kind) => {
              if (!engine) return;
              const b = engine.bodies.find((x) => x.id === id && x.alive);
              if (!b) return;
              const sn = triggerSupernova(b, engine.bodies, engine.simTimeS, kind === "kilonova", kind);
              engine.shockwaves.push(...sn.shockwaves);
              engine.debris.push(...sn.debris);
              audioRef.current?.playSupernova(kind === "kilonova");
              showToast(sn.summary);
              setHudVersion((v) => v + 1);
            }}
            onSnapToLagrange={(bodyId, lIdx) => {
              if (!engine) return;
              const b = engine.bodies.find((x) => x.id === bodyId && x.alive);
              if (!b) return;
              const p = findDominantParent(b, engine.bodies);
              const gp = p ? findDominantParent(p, engine.bodies) : null;
              if (!p || !gp) return;
              const lps = computeLagrangePoints(gp, p);
              const pt = lps[lIdx - 1];
              b.pos = [...pt.pos];
              b.vel = [...pt.vel];
              b.trail = [];
              showToast(`Snapped ${b.name} to ${pt.label}!`);
            }}
            onMutateBody={(id, updater) => {
              if (!engine) return;
              const target = engine.bodies.find((x) => x.id === id && x.alive);
              if (!target) return;
              updater(target);
              setHudVersion((v) => v + 1);
            }}
          />
        )}

        {/* Overlays & Physics Laws Drawer */}
        <OverlayAndLawsDrawer
          open={overlaysOpen}
          view={view}
          physics={physicsState}
          stats={engine?.stats ?? { fps: 60, physicsMs: 0, renderMs: 0, bodyCount: 0, debrisCount: 0, subStepsLast: 1, activeSolver: "Yoshida-4", energyDriftPct: 0 }}
          onClose={() => setOverlaysOpen(false)}
          onUpdateView={(patch) => setView((v) => ({ ...v, ...patch }))}
          onUpdatePhysics={(patch) => {
            if (!engine) return;
            engine.settings = { ...engine.settings, ...patch };
            setPhysicsState({ ...engine.settings });
          }}
        />

        {/* Classroom Lab Guide Banner (if active) */}
        {currentScenario.labGuide && (
          <div
            className="hidden md:block absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-md us-glass rounded-xl p-3 text-[11px] space-y-1"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
          >
            <div className="font-mono text-[10px] uppercase text-cyan-300">{currentScenario.labGuide.title}</div>
            <div className="text-slate-200">{currentScenario.labGuide.objective}</div>
            <div className="text-slate-400 space-y-0.5">
              {currentScenario.labGuide.steps.map((st, idx) => (
                <div key={idx}>{st}</div>
              ))}
            </div>
          </div>
        )}

        {/* Live Astrophysics Event Feed (top-right on mobile chip, bottom-right on desktop) */}
        {view.showEventFeed && (engine?.logs.length ?? 0) > 0 && (
          <div
            className={`absolute right-2 top-2 md:top-auto md:bottom-12 md:right-3 z-20 us-glass rounded-xl overflow-hidden text-[10px] font-mono border border-slate-500/25 ${
              effectiveEventFeedCollapsed ? "w-auto" : "w-64 sm:w-72 max-w-[calc(100vw-1rem)]"
            }`}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setEventFeedState(!effectiveEventFeedCollapsed)}
              className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 bg-white/[0.03] border-b border-slate-500/15 text-cyan-200 hover:bg-white/[0.06] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span className="md:hidden">Log ({engine?.logs.length ?? 0})</span>
                <span className="hidden md:inline">Live Astrophysics Log ({engine?.logs.length ?? 0})</span>
              </span>
              <span className="text-slate-400">{effectiveEventFeedCollapsed ? "Show" : "Hide"}</span>
            </button>
            {!effectiveEventFeedCollapsed && (
              <div className="px-2.5 py-1.5 space-y-1 max-h-28 overflow-y-auto us-scroll text-slate-300">
                {(engine?.logs ?? []).slice(0, 4).map((msg, i) => (
                  <div key={i} className="leading-snug border-l-2 border-cyan-500/40 pl-1.5">
                    {msg}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Toast Notification */}
        {toastMsg && (
          <div className="absolute bottom-20 md:bottom-4 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 md:px-4 md:py-2 rounded-full us-glass border border-cyan-400/45 text-[11px] md:text-xs font-mono text-cyan-100 shadow-lg pointer-events-none max-w-[90vw] truncate">
            {toastMsg}
          </div>
        )}
      </div>

      {/* Modals */}
      <ScienceLabModals
        modal={activeModal}
        bodies={bodies}
        selectedBody={selectedBody}
        telemetry={engine?.telemetryHistory ?? []}
        timeline={engine?.timeline ?? []}
        physics={physicsState}
        simTimeS={simTimeS}
        stats={engine?.stats ?? { fps: 60, physicsMs: 0, renderMs: 0, bodyCount: 0, debrisCount: 0, subStepsLast: 1, activeSolver: "Yoshida-4", energyDriftPct: 0 }}
        copilotMessages={copilotMessages}
        recordingVideo={recordingVideo}
        recordingPaused={recordingPaused}
        recordingElapsedS={recordingElapsedS}
        videoOptions={videoOptions}
        lastRecordedClip={lastRecordedClip}
        onClose={() => setActiveModal(null)}
        onSelectScenario={loadScenario}
        onLoadBodies={(newBodies, focusId) => {
          if (!engine || !rendererRef.current) return;
          engine.loadState({ bodies: newBodies, simTimeS: 0 });
          rendererRef.current.resetCameraForScenario(newBodies, focusId);
          setSelectedBodyId(focusId ?? newBodies[0]?.id ?? null);
          setHudVersion((v) => v + 1);
        }}
        onLoadDatasetSystem={handleLoadDatasetSystem}
        onAddDatasetToScene={handleAddDatasetToScene}
        onImportCatalogFile={handleImportCatalogFile}
        onBodyMutated={() => setHudVersion((v) => v + 1)}
        onLaunchTransferProbe={(oId, tId) => {
          if (!engine) return;
          const origin = engine.bodies.find((b) => b.id === oId);
          const target = engine.bodies.find((b) => b.id === tId);
          const star = engine.bodies.find((b) => b.alive && b.category === "star") ?? engine.bodies[0];
          if (!origin || !target || !star) return;
          const rVec = vecSub(origin.pos, star.pos);
          const r1 = vecLen(rVec);
          const r2 = vecLen(vecSub(target.pos, star.pos));
          const plan = computeTransferPlan(star.massKg, r1, r2, engine.settings.gMultiplier);
          const prograde = vecNorm(vecSub(origin.vel, star.vel));
          const dvSign = r2 >= r1 ? 1 : -1;
          const probe = createBody({
            name: `Transfer Vessel (${origin.name}→${target.name})`,
            category: "spacecraft",
            subtype: "warp_ship",
            massKg: 1.5e6,
            radiusM: 40,
            pos: vecAdd(origin.pos, vecScale(vecNorm(rVec), origin.radiusM * 3)),
            vel: vecAdd(origin.vel, vecScale(prograde, plan.hohmannDv1 * dvSign)),
            parentId: star.id,
            propulsion: {
              kind: "fusion_torch",
              maxThrustN: 2.5e8,
              ispS: 120000,
              fuelMassKg: 8e5,
              throttle: 0,
              heading: prograde,
            },
          });
          engine.bodies.push(probe);
          setSelectedBodyId(probe.id);
          showToast(`Launched Hohmann Transfer Probe (Δv₁ = ${(plan.hohmannDv1 / 1000).toFixed(2)} km/s)!`);
        }}
        onAddTimelineEvent={(ev) => {
          engine?.timeline.push(ev);
          setHudVersion((v) => v + 1);
        }}
        onDeleteTimelineEvent={(id) => {
          if (!engine) return;
          engine.timeline = engine.timeline.filter((e) => e.id !== id);
          setHudVersion((v) => v + 1);
        }}
        onUpdatePhysics={(patch) => {
          if (!engine) return;
          engine.settings = { ...engine.settings, ...patch };
          setPhysicsState({ ...engine.settings });
        }}
        onSendCoPilot={(prompt) => {
          if (!engine) return;
          const userMsg: CoPilotMessage = {
            id: `u-${Date.now()}`,
            role: "user",
            content: prompt,
            timestamp: Date.now(),
          };
          const res = processCoPilotPrompt(prompt, {
            engine,
            selectedBody,
            viewSettings: view,
            onUpdateView: (patch) => setView((v) => ({ ...v, ...patch })),
            onSelectBody: (id) => setSelectedBodyId(id),
          });
          const aiMsg: CoPilotMessage = {
            id: `a-${Date.now() + 1}`,
            role: "assistant",
            content: res.reply,
            actionsTaken: res.actionsTaken,
            timestamp: Date.now(),
          };
          setCopilotMessages((prev) => [...prev, userMsg, aiMsg]);
          setHudVersion((v) => v + 1);
        }}
        onCaptureScreenshot={() => {
          const canvas = rendererRef.current?.renderer.domElement;
          if (!canvas) return;
          const url = canvas.toDataURL("image/png");
          const a = document.createElement("a");
          a.href = url;
          a.download = `universe-sandbox-${Date.now()}.png`;
          a.click();
          showToast("Saved lossless PNG screenshot!");
        }}
        onToggleVideoRecord={toggleVideoRecord}
        onTogglePauseRecord={togglePauseVideoRecord}
        onUpdateVideoOptions={(patch) => setVideoOptions((prev) => ({ ...prev, ...patch }))}
        onToggleCinematicMode={() => {
          setView((v) => ({ ...v, cameraMode: v.cameraMode === "cinematic" ? "orbit" : "cinematic" }));
        }}
        onImportJson={(raw) => {
          if (!engine || !rendererRef.current) return;
          try {
            const parsed = JSON.parse(raw) as {
              simTimeS?: number;
              physics?: PhysicsSettings;
              bodies?: CelestialBody[];
            };
            if (!Array.isArray(parsed.bodies)) throw new Error("Invalid save file");
            if (parsed.physics) {
              engine.settings = { ...DEFAULT_PHYSICS_SETTINGS, ...parsed.physics };
              setPhysicsState({ ...engine.settings });
            }
            engine.loadState({ bodies: parsed.bodies, simTimeS: parsed.simTimeS ?? 0 });
            rendererRef.current.resetCameraForScenario(parsed.bodies, parsed.bodies[0]?.id);
            setSelectedBodyId(parsed.bodies[0]?.id ?? null);
            setHudVersion((v) => v + 1);
            showToast("Imported simulation JSON!");
          } catch {
            showToast("Failed to parse simulation JSON file.");
          }
        }}
        onBroadcastCoOpSync={() => {
          const hist = historyRef.current;
          if (!engine || !hist || !coopChannelRef.current) {
            showToast("Open a second tab to /apps/universe-sandbox to sync live!");
            return;
          }
          const snap = hist.capture("Co-Op Sync", engine.simTimeS, engine.bodies, engine.debris, engine.timeBubbles, engine.settings);
          coopChannelRef.current.postMessage({ type: "sync-snapshot", payload: snap });
          showToast("Broadcasted state to open Co-Op tabs!");
        }}
      />
    </div>
  );
}

export function UniverseSandboxApp() {
  return (
    <WebGLErrorBoundary>
      <UniverseSandboxCore />
    </WebGLErrorBoundary>
  );
}
