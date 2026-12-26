"use client";

import { memo, useState } from "react";
import { X } from "lucide-react";
import { LIGHTING_PRESETS } from "../lib/constants";
import type {
  CameraMode,
  CollisionMode,
  ConstellationCulture,
  ExposureMode,
  GravityLaw,
  HeatmapMode,
  IntegratorMode,
  PerformanceStats,
  PhysicsSettings,
  ViewSettings,
} from "../lib/types";

interface OverlayAndLawsDrawerProps {
  open: boolean;
  view: ViewSettings;
  physics: PhysicsSettings;
  stats: PerformanceStats;
  onClose: () => void;
  onUpdateView: (patch: Partial<ViewSettings>) => void;
  onUpdatePhysics: (patch: Partial<PhysicsSettings>) => void;
}

export const OverlayAndLawsDrawer = memo(function OverlayAndLawsDrawer(props: OverlayAndLawsDrawerProps) {
  const { open, view, physics, stats, onClose, onUpdateView, onUpdatePhysics } = props;
  const [tab, setTab] = useState<"overlays" | "laws">("overlays");

  if (!open) return null;

  return (
    <div
      className="fixed inset-x-2 us-mobile-sheet max-h-[52dvh] md:absolute md:inset-x-auto md:bottom-auto md:right-3 md:top-3 z-30 md:w-96 md:max-h-[calc(100dvh-4.5rem)] us-glass rounded-2xl flex flex-col overflow-hidden text-xs"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div className="px-3.5 py-2.5 border-b border-slate-500/20 flex items-center justify-between bg-white/[0.03]">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("overlays")}
            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] cursor-pointer ${
              tab === "overlays" ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40" : "text-slate-400"
            }`}
          >
            Overlays & Optics
          </button>
          <button
            type="button"
            onClick={() => setTab("laws")}
            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] cursor-pointer ${
              tab === "laws" ? "bg-violet-500/20 text-violet-200 border border-violet-400/40" : "text-slate-400"
            }`}
          >
            Physics Laws
          </button>
        </div>
        <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer">
          <X size={14} />
        </button>
      </div>

      <div className="p-3.5 overflow-y-auto us-scroll space-y-3">
        {tab === "overlays" ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Visual Scale</span>
                <select
                  value={view.visualScaleMode}
                  onChange={(e) => onUpdateView({ visualScaleMode: e.target.value as ViewSettings["visualScaleMode"] })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="realistic">True 1:1 Physical Scale</option>
                  <option value="hybrid">Smart Auto-Shrink</option>
                  <option value="observatory">Observatory (Enlarged)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Camera Mode</span>
                <select
                  value={view.cameraMode}
                  onChange={(e) => onUpdateView({ cameraMode: e.target.value as CameraMode })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="orbit">Free Orbit</option>
                  <option value="follow">Follow Target</option>
                  <option value="surface">First-Person Surface (WASD)</option>
                  <option value="cockpit">Spacecraft Cockpit (WASD+QE)</option>
                  <option value="cinematic">Cinematic Auto-Director</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Graphics & LOD Quality</span>
                <select
                  value={view.lodLevel}
                  onChange={(e) => onUpdateView({ lodLevel: e.target.value as ViewSettings["lodLevel"] })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="auto">Auto (60fps Adaptive)</option>
                  <option value="high">Ultra (Full Shaders & DPR)</option>
                  <option value="balanced">Balanced (1.5× DPR)</option>
                  <option value="lite">Performance (Lite / Mobile)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Surface Heatmap</span>
                <select
                  value={view.heatmapMode}
                  onChange={(e) => onUpdateView({ heatmapMode: e.target.value as HeatmapMode })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="realistic">Realistic True-Color</option>
                  <option value="temperature">Thermal Temperature</option>
                  <option value="elevation">Topographic Elevation</option>
                  <option value="gravity">Surface Gravity</option>
                  <option value="pressure">Atmospheric Pressure</option>
                  <option value="habitability">Habitability Index</option>
                  <option value="tectonics">Tectonic Plates</option>
                  <option value="magnetic">Magnetosphere Intensity</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Space Goggles / Exposure</span>
                <select
                  value={view.exposureMode}
                  onChange={(e) => onUpdateView({ exposureMode: e.target.value as ExposureMode })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="log_hdr">Logarithmic HDR</option>
                  <option value="human">Human Eye Range</option>
                  <option value="auto">Auto-Exposure Photo</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Collision Physics</span>
                <select
                  value={physics.collisionMode}
                  onChange={(e) => onUpdatePhysics({ collisionMode: e.target.value as CollisionMode })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="realistic">Realistic (Leinhardt–Stewart)</option>
                  <option value="merge">Always Accrete / Merge</option>
                  <option value="bounce">Elastic / Billiard Bounce</option>
                  <option value="fragment">High-Shatter Fragmentation</option>
                </select>
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>Max Sub-Steps</span>
                  <span className="text-slate-200">{physics.subStepsMax}</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={256}
                  step={4}
                  value={physics.subStepsMax}
                  onChange={(e) => onUpdatePhysics({ subStepsMax: parseInt(e.target.value, 10) })}
                  className="us-range"
                />
              </label>
            </div>

            {physics.collisionMode === "bounce" && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-cyan-200">
                  <span>Elastic Restitution (e)</span>
                  <span>{physics.collisionRestitution.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1.0}
                  step={0.05}
                  value={physics.collisionRestitution}
                  onChange={(e) => onUpdatePhysics({ collisionRestitution: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            )}

            {physics.gravityLaw === "gr_pn" && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-violet-200">
                  <span>Relativity Post-Newtonian Strength</span>
                  <span>{physics.grStrength.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={25}
                  step={0.5}
                  value={physics.grStrength}
                  onChange={(e) => onUpdatePhysics({ grStrength: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-[10px] font-mono text-slate-400">Cultural Sky Map Constellations</span>
              <select
                value={view.constellationCulture}
                onChange={(e) => onUpdateView({ constellationCulture: e.target.value as ConstellationCulture })}
                className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
              >
                <option value="iau">IAU Western</option>
                <option value="arabic">Arabic / Al-Sufi</option>
                <option value="chinese">Chinese Three Enclosures</option>
                <option value="greek">Classical Greek</option>
                <option value="norse">Norse / Eddic</option>
                <option value="egyptian">Ancient Egyptian</option>
                <option value="mayan">Mayan Celestial</option>
                <option value="hindu">Hindu Nakshatras</option>
                <option value="none">Off</option>
              </select>
            </label>

            {view.visualScaleMode !== "realistic" && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Planet Size Exaggeration</span>
                  <span>{view.visualSizeScale.toFixed(0)}×</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={120}
                  step={1}
                  value={view.visualSizeScale}
                  onChange={(e) => onUpdateView({ visualSizeScale: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            )}

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-300">
                <span>Trail Length</span>
                <span>{view.trailLength}</span>
              </div>
              <input
                type="range"
                min={40}
                max={400}
                step={20}
                value={view.trailLength}
                onChange={(e) => onUpdateView({ trailLength: parseInt(e.target.value, 10) })}
                className="us-range"
              />
            </label>

            <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.04] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                  Lighting, Brightness & Surface Realism
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {LIGHTING_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateView(p.patch)}
                    className="py-1 px-1 rounded text-[10px] font-mono border border-slate-500/30 bg-white/[0.04] text-slate-200 hover:border-amber-400/45 hover:bg-amber-500/12 cursor-pointer truncate"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["sceneBrightness", "Scene Brightness", 0.35, 2.2, 0.05],
                    ["ambientLight", "Night-Side Ambient", 0.0, 0.4, 0.01],
                    ["starBrightness", "Star & Sun Glow", 0.3, 2.0, 0.05],
                    ["starfieldBrightness", "Background Sky", 0.15, 2.2, 0.05],
                    ["bloomIntensity", "HDR Bloom Glow", 0.0, 2.0, 0.05],
                    ["surfaceDetail", "Surface Micro-Relief", 0.0, 2.0, 0.05],
                  ] as const
                ).map(([key, label, min, max, step]) => (
                  <label key={key} className="block space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-slate-300">
                      <span className="truncate">{label}</span>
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
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1">
              {(
                [
                  ["showLabels", "3D Body Labels"],
                  ["showPinpointBeacons", "1:1 Pinpoint Beacons"],
                  ["autoScaleNearCamera", "Auto-1:1 Up Close"],
                  ["showEclipseShadows", "Eclipse Shadows"],
                  ["showAuroras", "Polar Auroras"],
                  ["showScaleBar", "Physical Scale Bar"],
                  ["showTrails", "Orbital Trails"],
                  ["showPredictiveOrbits", "Predictive Splines"],
                  ["showLagrangePoints", "Lagrange L1–L5"],
                  ["showBarycenters", "System Barycenter"],
                  ["showHabitableZone", "Habitable Zone"],
                  ["showFrostLine", "Frost / Snow Line"],
                  ["showHillSpheres", "Hill Spheres"],
                  ["showRocheLimits", "Roche Limits"],
                  ["showMagneticFields", "Magnetospheres"],
                  ["showVelocityVectors", "Velocity Vectors"],
                  ["showSpacetimeGrid", "Spacetime Curvature"],
                  ["showGravitationalWaves", "GW Strain Ripples"],
                  ["showCityLights", "Night City Lights"],
                  ["showRadioSpheres", "Radio Signal Spheres"],
                  ["showEventFeed", "Live Event Feed"],
                  ["relativisticOptics", "Relativistic Optics"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-1 text-[11px] text-slate-200 cursor-pointer">
                  <span className="truncate">{label}</span>
                  <input
                    type="checkbox"
                    checked={view[key]}
                    onChange={(e) => onUpdateView({ [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Solver Integrator</span>
                <select
                  value={physics.integrator}
                  onChange={(e) => onUpdatePhysics({ integrator: e.target.value as IntegratorMode })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="yoshida4">Yoshida 4th-Order</option>
                  <option value="verlet">Velocity Verlet</option>
                  <option value="rk4_adaptive">Adaptive RK4</option>
                  <option value="barnes_hut">Barnes-Hut O(N log N)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Gravity Law</span>
                <select
                  value={physics.gravityLaw}
                  onChange={(e) => onUpdatePhysics({ gravityLaw: e.target.value as GravityLaw })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="newton">Newtonian (1/r²)</option>
                  <option value="gr_pn">General Relativity (1PN/2.5PN)</option>
                  <option value="mond">MOND (Modified Dynamics)</option>
                  <option value="custom">Custom Power Law (1/rⁿ)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-400">Collision Physics</span>
                <select
                  value={physics.collisionMode}
                  onChange={(e) => onUpdatePhysics({ collisionMode: e.target.value as CollisionMode })}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="realistic">Realistic (Leinhardt–Stewart)</option>
                  <option value="merge">Always Accrete / Merge</option>
                  <option value="bounce">Elastic / Billiard Bounce</option>
                  <option value="fragment">High-Shatter Fragmentation</option>
                </select>
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>Max Sub-Steps</span>
                  <span className="text-slate-200">{physics.subStepsMax}</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={256}
                  step={4}
                  value={physics.subStepsMax}
                  onChange={(e) => onUpdatePhysics({ subStepsMax: parseInt(e.target.value, 10) })}
                  className="us-range"
                />
              </label>
            </div>

            {physics.collisionMode === "bounce" && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-cyan-200">
                  <span>Elastic Restitution (e)</span>
                  <span>{physics.collisionRestitution.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1.0}
                  step={0.05}
                  value={physics.collisionRestitution}
                  onChange={(e) => onUpdatePhysics({ collisionRestitution: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            )}

            {physics.gravityLaw === "gr_pn" && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-violet-200">
                  <span>Relativity Post-Newtonian Strength</span>
                  <span>{physics.grStrength.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={25}
                  step={0.5}
                  value={physics.grStrength}
                  onChange={(e) => onUpdatePhysics({ grStrength: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            )}

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-300">
                <span>Gravitational Constant (G)</span>
                <span>{physics.gMultiplier.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={5}
                step={0.05}
                value={physics.gMultiplier}
                onChange={(e) => onUpdatePhysics({ gMultiplier: parseFloat(e.target.value) })}
                className="us-range"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-300">
                <span>Speed of Light (c)</span>
                <span>{physics.cMultiplier.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={3}
                step={0.05}
                value={physics.cMultiplier}
                onChange={(e) => onUpdatePhysics({ cMultiplier: parseFloat(e.target.value) })}
                className="us-range"
              />
            </label>

            {physics.gravityLaw === "custom" && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-amber-200">
                  <span>Force Exponent (r⁻ⁿ)</span>
                  <span>n = {physics.gravityExponent.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={3.5}
                  step={0.05}
                  value={physics.gravityExponent}
                  onChange={(e) => onUpdatePhysics({ gravityExponent: parseFloat(e.target.value) })}
                  className="us-range"
                />
              </label>
            )}

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-300">
                <span>Cosmological Expansion (H₀)</span>
                <span>{physics.hubbleH0.toFixed(0)} km/s/Mpc</span>
              </div>
              <input
                type="range"
                min={0}
                max={300}
                step={5}
                value={physics.hubbleH0}
                onChange={(e) => onUpdatePhysics({ hubbleH0: parseFloat(e.target.value) })}
                className="us-range"
              />
            </label>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1">
              {(
                [
                  ["enableCollisions", "Collisions & Craters"],
                  ["enableSphImpacts", "SPH Giant Impacts"],
                  ["autoSlowOnImpact", "Auto-Slow on Impact"],
                  ["enableRoche", "Roche Fragmentation"],
                  ["enableTides", "Tidal Locking/Heat"],
                  ["enableJ2", "J2 Oblateness"],
                  ["enableRelativisticDrag", "Poynting-Robertson Drag"],
                  ["enableYarkovsky", "Yarkovsky Thermal Push"],
                  ["enableClimate", "Climate & Oceans"],
                  ["enableTectonics", "Plate Tectonics"],
                  ["enableAstrobiology", "Evolution & Biospheres"],
                  ["enableCivilizations", "Kardashev & Dyson"],
                  ["enableHawking", "Hawking Evaporation"],
                  ["enableLorentz", "Lorentz Plasma"],
                  ["deterministic", "Deterministic Seed"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-1 text-[11px] text-slate-200 cursor-pointer">
                  <span className="truncate">{label}</span>
                  <input
                    type="checkbox"
                    checked={physics[key]}
                    onChange={(e) => onUpdatePhysics({ [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>

            <div className="p-2 rounded-xl bg-black/35 border border-slate-500/20 font-mono text-[10px] text-slate-300 grid grid-cols-2 gap-1">
              <div>FPS: {stats.fps.toFixed(0)}</div>
              <div>Solver: {stats.activeSolver.split(" ")[0]}</div>
              <div>Physics: {stats.physicsMs.toFixed(2)} ms</div>
              <div>Render: {stats.renderMs.toFixed(2)} ms</div>
              <div>Sub-steps: {stats.subStepsLast}</div>
              <div>ΔE Drift: {stats.energyDriftPct.toFixed(4)}%</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
});
