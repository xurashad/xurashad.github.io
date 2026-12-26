"use client";

import { memo, useState } from "react";
import {
  Atom,
  Bomb,
  Brush,
  Clock,
  Crosshair,
  Globe,
  Magnet,
  Move,
  PlusCircle,
  Shield,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import { OBJECT_CATALOG, type ObjectTemplate } from "../lib/constants";
import type {
  DefenseMethod,
  GravityBrushMode,
  MegastructureSpec,
  SculptBrushMode,
  SpawnOrbitMode,
  ToolId,
  ToolOptions,
  WeaponKind,
} from "../lib/types";

interface ToolDockProps {
  activeTool: ToolId;
  toolOptions: ToolOptions;
  hasSelectedBody: boolean;
  onSelectTool: (t: ToolId) => void;
  onUpdateOptions: (patch: Partial<ToolOptions>) => void;
  onApplyWeaponNow: () => void;
  onApplyDefenseNow: () => void;
  onBuildMegastructureNow: () => void;
  onDeployTerraformDevice: (kind: "mirrors" | "sunshade" | "shield" | "ghg" | "scrubber" | "comets") => void;
}

const TOOLS: { id: ToolId; label: string; icon: React.ComponentType<{ size?: number }>; hint: string }[] = [
  { id: "select", label: "Select", icon: Crosshair, hint: "Click bodies to inspect & focus" },
  { id: "spawn", label: "Add Body", icon: PlusCircle, hint: "Spawn stars, planets, black holes, ships" },
  { id: "laser", label: "Space Laser", icon: Zap, hint: "Hold click on any body to heat, boil, or push" },
  { id: "sculpt", label: "Planetscape", icon: Brush, hint: "Paint heightmaps, oceans, ice, lava & forests" },
  { id: "terraform", label: "Terraform", icon: Globe, hint: "Deploy mirrors, sunshades, magnetic shields" },
  { id: "gravity_brush", label: "Gravity Brush", icon: Magnet, hint: "Push, pull, or swirl asteroids & rings" },
  { id: "time_bubble", label: "Time Bubble", icon: Clock, hint: "Click space to place local time-dilation sphere" },
  { id: "mass_siphon", label: "Mass Siphon", icon: Sparkles, hint: "Click target to siphon atmosphere/oceans from selected body" },
  { id: "weapon", label: "Destruction", icon: Bomb, hint: "Explode, Vaporize, Antimatter, Micro-BH, Strangelet" },
  { id: "defense", label: "Defense", icon: Shield, hint: "DART, Gravity Tractor, Laser Ablation, Standoff Nuke" },
  { id: "megastructure", label: "Megastructures", icon: Sun, hint: "Dyson Swarm, Ringworld, O'Neill, Space Elevator" },
  { id: "freeze_edit", label: "Sculptor", icon: Move, hint: "Freeze-frame position & velocity editor" },
];

const SPAWN_GROUPS: ("All" | ObjectTemplate["group"])[] = [
  "All",
  "Stars",
  "Planets & Moons",
  "Compact & Exotic",
  "Small Bodies",
  "Spacecraft",
  "Megastructures",
];

export const ToolDock = memo(function ToolDock(props: ToolDockProps) {
  const {
    activeTool,
    toolOptions,
    hasSelectedBody,
    onSelectTool,
    onUpdateOptions,
    onApplyWeaponNow,
    onApplyDefenseNow,
    onBuildMegastructureNow,
    onDeployTerraformDevice,
  } = props;

  const [spawnGroup, setSpawnGroup] = useState<"All" | ObjectTemplate["group"]>("All");

  return (
    <div
      className="pointer-events-none"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      {/* Responsive Tool Rail: horizontal bottom dock on <md with safe-area & scroll-edge fade cue, vertical left rail on md+ */}
      <div className="fixed inset-x-2 us-mobile-dock md:absolute md:bottom-auto md:inset-x-auto md:left-3 md:top-3 z-20 us-glass rounded-2xl pointer-events-auto overflow-hidden">
        <div className="p-1.5 flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-x-visible md:overflow-y-auto md:max-h-[calc(100dvh-4.5rem)] us-no-scrollbar">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTool(active && t.id !== "select" ? "select" : t.id)}
                title={`${t.label} — ${t.hint}`}
                className={`w-11 h-11 md:w-10 md:h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer shrink-0 ${
                  active
                    ? "bg-gradient-to-br from-cyan-500/30 to-violet-500/30 border border-cyan-400/60 text-cyan-200 shadow-[0_0_16px_rgba(0,195,245,0.22)]"
                    : "border border-transparent text-slate-300/80 hover:text-cyan-200 hover:bg-white/[0.06]"
                }`}
              >
                <Icon size={15} />
                <span className="text-[8px] font-mono tracking-tight leading-none">{t.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
        {/* Subtle horizontal scroll-edge fade cues on mobile */}
        <div
          aria-hidden="true"
          className="md:hidden pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#060916]/90 to-transparent"
        />
        <div
          aria-hidden="true"
          className="md:hidden pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#060916]/95 to-transparent"
        />
      </div>

      {/* Contextual Tool Options Drawer: bottom sheet above dock on <md, docked left panel on md+ */}
      {activeTool !== "select" && (
        <div className="fixed inset-x-2 us-mobile-sheet max-h-[46dvh] md:absolute md:inset-x-auto md:bottom-auto md:left-16 md:top-3 z-20 us-glass rounded-2xl p-3 md:w-72 pointer-events-auto md:max-h-[calc(100dvh-5.5rem)] overflow-y-auto us-scroll text-xs">
          {activeTool === "spawn" && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                  Precision Object Spawner
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTool("select")}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
              <div className="text-[11px] text-slate-400">
                Hover space for a live 3D orbital ghost preview. Click to place{toolOptions.spawnOrbitMode === "launch" ? " (or drag to aim launch)" : ""}.
              </div>

              <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-white/[0.04] border border-slate-500/20 text-[11px] text-slate-200 cursor-pointer">
                <span>Auto-Select after placing (1×)</span>
                <input
                  type="checkbox"
                  checked={toolOptions.placeOnce}
                  onChange={(e) => onUpdateOptions({ placeOnce: e.target.checked })}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Orbit Mode</span>
                <select
                  value={toolOptions.spawnOrbitMode}
                  onChange={(e) => onUpdateOptions({ spawnOrbitMode: e.target.value as SpawnOrbitMode })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="circular">Circular Orbit (Stable)</option>
                  <option value="elliptical">Elliptical Orbit</option>
                  <option value="binary">Equal-Mass Binary Pair</option>
                  <option value="launch">Direct Launch / Drag-Aim Impactor</option>
                  <option value="ring">Circumplanetary Ring (180 particles)</option>
                  <option value="belt">Asteroid Belt (180 rocks)</option>
                  <option value="lagrange">Snap to Lagrange L1–L5</option>
                </select>
              </label>

              {toolOptions.spawnOrbitMode === "lagrange" && (
                <div className="flex items-center gap-1">
                  {([1, 2, 3, 4, 5] as const).map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onUpdateOptions({ spawnLagrangeIndex: idx })}
                      className={`flex-1 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                        toolOptions.spawnLagrangeIndex === idx
                          ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                          : "border-slate-500/25 text-slate-400"
                      }`}
                    >
                      L{idx}
                    </button>
                  ))}
                </div>
              )}

              {toolOptions.spawnOrbitMode === "elliptical" && (
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Eccentricity</span>
                    <span>{toolOptions.spawnEccentricity.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.85}
                    step={0.05}
                    value={toolOptions.spawnEccentricity}
                    onChange={(e) => onUpdateOptions({ spawnEccentricity: parseFloat(e.target.value) })}
                    className="us-range"
                  />
                </label>
              )}

              {toolOptions.spawnOrbitMode === "launch" && (
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Launch Speed Scale</span>
                    <span>{toolOptions.spawnSpeedScale.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={4}
                    step={0.25}
                    value={toolOptions.spawnSpeedScale}
                    onChange={(e) => onUpdateOptions({ spawnSpeedScale: parseFloat(e.target.value) })}
                    className="us-range"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Mass</span>
                    <span>{toolOptions.spawnMassScale.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.1}
                    value={Math.log10(Math.max(0.1, toolOptions.spawnMassScale))}
                    onChange={(e) => onUpdateOptions({ spawnMassScale: Math.pow(10, parseFloat(e.target.value)) })}
                    className="us-range"
                  />
                </label>
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Radius</span>
                    <span>{toolOptions.spawnRadiusScale.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={3}
                    step={0.1}
                    value={toolOptions.spawnRadiusScale}
                    onChange={(e) => onUpdateOptions({ spawnRadiusScale: parseFloat(e.target.value) })}
                    className="us-range"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-1">
                {SPAWN_GROUPS.map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setSpawnGroup(grp)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                      spawnGroup === grp
                        ? "border-cyan-400/55 bg-cyan-500/20 text-cyan-100"
                        : "border-slate-500/20 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {grp.split(" ")[0]}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto us-scroll pr-1">
                {OBJECT_CATALOG.filter((item) => spawnGroup === "All" || item.group === spawnGroup).map((item) => {
                  const selected = toolOptions.spawnTemplateId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateOptions({ spawnTemplateId: item.id })}
                      className={`w-full text-left px-2.5 py-2 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? "border-cyan-400/55 bg-cyan-500/16 text-cyan-100"
                          : "border-slate-500/20 bg-white/[0.02] text-slate-300 hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-xs truncate">{item.name}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.accentHex }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">{item.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTool === "laser" && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                Space Laser Tool
              </div>
              <div className="text-[11px] text-slate-400">
                Click or drag across a planet/star to heat, flash-boil oceans, or push via photon pressure.
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Beam Power</span>
                  <span>{toolOptions.laserPowerW.toExponential(1)} W</span>
                </div>
                <input
                  type="range"
                  min={22}
                  max={30}
                  step={0.25}
                  value={Math.log10(toolOptions.laserPowerW)}
                  onChange={(e) => onUpdateOptions({ laserPowerW: Math.pow(10, parseFloat(e.target.value)) })}
                  className="us-range"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>Photon Radiation Push</span>
                <input
                  type="checkbox"
                  checked={toolOptions.laserPushMode}
                  onChange={(e) => onUpdateOptions({ laserPushMode: e.target.checked })}
                />
              </label>
              <div className="flex gap-1.5">
                {["#00e5ff", "#f43f5e", "#a855f7", "#fde047", "#34d399"].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onUpdateOptions({ laserColorHex: col })}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      toolOptions.laserColorHex === col ? "border-white scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
          )}

          {activeTool === "sculpt" && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                Planetscaping Brush Suite
              </div>
              <div className="text-[11px] text-slate-400">
                Click directly on any planet sphere to sculpt terrain, water, ice, lava, or craters.
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(["raise", "dig", "smooth", "water", "ice", "lava", "forest", "crater"] as SculptBrushMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateOptions({ sculptMode: m })}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-mono capitalize border cursor-pointer ${
                      toolOptions.sculptMode === m
                        ? "border-cyan-400/55 bg-cyan-500/20 text-cyan-100"
                        : "border-slate-500/20 text-slate-300 hover:bg-white/[0.06]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Brush Radius</span>
                  <span>{(toolOptions.sculptRadius * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.35}
                  step={0.01}
                  value={toolOptions.sculptRadius}
                  onChange={(e) => onUpdateOptions({ sculptRadius: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            </div>
          )}

          {activeTool === "terraform" && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                Precision Terraforming Suite
              </div>
              <div className="text-[11px] text-slate-400">
                Deploy instruments onto the currently selected world:
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                <button type="button" onClick={() => onDeployTerraformDevice("mirrors")} disabled={!hasSelectedBody} className="py-1.5 px-2.5 rounded-lg border border-amber-400/35 bg-amber-500/12 text-amber-200 hover:bg-amber-500/22 disabled:opacity-40 text-left cursor-pointer">+ Orbital Fresnel Mirrors (+Solar Heat)</button>
                <button type="button" onClick={() => onDeployTerraformDevice("sunshade")} disabled={!hasSelectedBody} className="py-1.5 px-2.5 rounded-lg border border-cyan-400/35 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22 disabled:opacity-40 text-left cursor-pointer">+ L1 Sunshade (-Solar Flux)</button>
                <button type="button" onClick={() => onDeployTerraformDevice("shield")} disabled={!hasSelectedBody} className="py-1.5 px-2.5 rounded-lg border border-indigo-400/35 bg-indigo-500/12 text-indigo-200 hover:bg-indigo-500/22 disabled:opacity-40 text-left cursor-pointer">Toggle L1 Magnetic Shield (Stop Escape)</button>
                <button type="button" onClick={() => onDeployTerraformDevice("ghg")} disabled={!hasSelectedBody} className="py-1.5 px-2.5 rounded-lg border border-orange-400/35 bg-orange-500/12 text-orange-200 hover:bg-orange-500/22 disabled:opacity-40 text-left cursor-pointer">+ Greenhouse Factories (+Pressure/CO₂)</button>
                <button type="button" onClick={() => onDeployTerraformDevice("scrubber")} disabled={!hasSelectedBody} className="py-1.5 px-2.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22 disabled:opacity-40 text-left cursor-pointer">+ Atmospheric Scrubbers (-CO₂)</button>
                <button type="button" onClick={() => onDeployTerraformDevice("comets")} disabled={!hasSelectedBody} className="py-1.5 px-2.5 rounded-lg border border-sky-400/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/22 disabled:opacity-40 text-left cursor-pointer">+ Ice-Comet Water Beacons (+Oceans)</button>
              </div>
            </div>
          )}

          {activeTool === "gravity_brush" && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-violet-300">
                Spacetime & Gravity Brush
              </div>
              <div className="text-[11px] text-slate-400">
                Click & drag in space to herd nearby asteroids, rings, and spacecraft.
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(["well", "repulsor", "swirl"] as GravityBrushMode[]).map((gm) => (
                  <button
                    key={gm}
                    type="button"
                    onClick={() => onUpdateOptions({ gravityMode: gm })}
                    className={`py-1.5 rounded-lg text-[11px] font-mono capitalize border cursor-pointer ${
                      toolOptions.gravityMode === gm
                        ? "border-violet-400/60 bg-violet-500/20 text-violet-100"
                        : "border-slate-500/25 text-slate-300"
                    }`}
                  >
                    {gm}
                  </button>
                ))}
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Brush Force Strength</span>
                  <span>{toolOptions.gravityStrength.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={5}
                  step={0.2}
                  value={toolOptions.gravityStrength}
                  onChange={(e) => onUpdateOptions({ gravityStrength: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            </div>
          )}

          {activeTool === "time_bubble" && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                Local Time-Bubble Field
              </div>
              <div className="text-[11px] text-slate-400">
                Click space to paint a spherical time-dilation bubble where physics run faster or frozen.
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[0, 0.1, 1000].map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => onUpdateOptions({ timeBubbleFactor: tf })}
                    className={`py-1.5 rounded-lg text-[11px] font-mono border cursor-pointer ${
                      toolOptions.timeBubbleFactor === tf
                        ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-100"
                        : "border-slate-500/25 text-slate-300"
                    }`}
                  >
                    {tf === 0 ? "Frozen" : `${tf}×`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === "mass_siphon" && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                Mass-Siphon Transfer Beam
              </div>
              <div className="text-[11px] text-slate-400">
                Select a donor planet first, then click a recipient planet in 3D space to siphon 25% of its atmosphere and oceans onto the target!
              </div>
            </div>
          )}

          {activeTool === "weapon" && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-rose-300">
                Destruction & Exotic Payloads
              </div>
              <select
                value={toolOptions.weaponKind}
                onChange={(e) => onUpdateOptions({ weaponKind: e.target.value as WeaponKind })}
                className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="explode">Radial Blast (Explode)</option>
                <option value="vaporize">Flash Vaporize (Gas Cloud)</option>
                <option value="force_spin">Force Spin Breakup</option>
                <option value="antimatter">Antimatter Annihilation</option>
                <option value="micro_bh">Inject Micro-Black Hole</option>
                <option value="strangelet">Strangelet Seed Conversion</option>
                <option value="nuke_salvo">Thermonuclear Salvo</option>
              </select>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Payload Yield Scale</span>
                  <span>{toolOptions.weaponYieldScale.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={5}
                  step={0.25}
                  value={toolOptions.weaponYieldScale}
                  onChange={(e) => onUpdateOptions({ weaponYieldScale: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
              <button
                type="button"
                onClick={onApplyWeaponNow}
                disabled={!hasSelectedBody}
                className="w-full py-2 rounded-xl bg-rose-500/25 border border-rose-400/50 text-rose-100 font-medium hover:bg-rose-500/35 disabled:opacity-40 cursor-pointer"
              >
                Detonate on Selected Body
              </button>
            </div>
          )}

          {activeTool === "defense" && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                Planetary Defense Toolkit
              </div>
              <select
                value={toolOptions.defenseMethod}
                onChange={(e) => onUpdateOptions({ defenseMethod: e.target.value as DefenseMethod })}
                className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="dart_impactor">DART Kinetic Impactor</option>
                <option value="gravity_tractor">Gravity Tractor Spacecraft</option>
                <option value="laser_ablation">Laser Ablation Deflector</option>
                <option value="albedo_nudge">Yarkovsky Paint-Albedo Nudger</option>
                <option value="standoff_nuke">Standoff Nuclear Burst</option>
              </select>
              <button
                type="button"
                onClick={onApplyDefenseNow}
                disabled={!hasSelectedBody}
                className="w-full py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 font-medium hover:bg-emerald-500/35 disabled:opacity-40 cursor-pointer"
              >
                Intercept Selected Target
              </button>
            </div>
          )}

          {activeTool === "megastructure" && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                Megastructure Constructor
              </div>
              <select
                value={toolOptions.megastructureKind}
                onChange={(e) => onUpdateOptions({ megastructureKind: e.target.value as MegastructureSpec["kind"] })}
                className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="dyson_swarm">Dyson Swarm (IR Waste Heat)</option>
                <option value="ringworld">Niven Ringworld</option>
                <option value="oneill_cylinder">O&apos;Neill Cylinder Habitat</option>
                <option value="space_elevator">Orbital Space Elevator</option>
                <option value="shkadov_thruster">Shkadov Stellar Thruster</option>
                <option value="alderson_disk">Alderson Disk</option>
              </select>
              <button
                type="button"
                onClick={onBuildMegastructureNow}
                disabled={!hasSelectedBody}
                className="w-full py-2 rounded-xl bg-amber-500/25 border border-amber-400/50 text-amber-100 font-medium hover:bg-amber-500/35 disabled:opacity-40 cursor-pointer"
              >
                Construct Around Selected
              </button>
            </div>
          )}

          {activeTool === "freeze_edit" && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                Freeze-Frame Sculptor
              </div>
              <div className="text-[11px] text-slate-400">
                Physics paused automatically while Sculptor is active. Use the Motion & Orbit tabs in the Inspector to adjust position, velocity, mass, and radius cleanly without collisions.
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-200">
                <Atom size={12} /> Safe Freeze Mode Ready
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
