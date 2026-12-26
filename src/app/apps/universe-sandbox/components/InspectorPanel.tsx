"use client";

import { memo, useState } from "react";
import {
  Activity,
  Compass,
  Copy,
  Eye,
  Flame,
  Globe,
  Layers,
  Orbit,
  Rocket,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  AU_M,
  G_SI,
  L_SUN,
  M_EARTH,
  M_SUN,
  R_EARTH,
  formatDistanceSI,
  formatMassSI,
  formatTimeDuration,
} from "../lib/constants";
import {
  cartesianToKepler,
  classifyPlanetHabitableZone,
  computeHabitableZone,
  computeHillSphere,
  computeLagrangePoints,
  computeRocheLimit,
  findDominantParent,
  keplerToCartesian,
  vecAdd,
  vecLen,
  vecNorm,
  vecScale,
  vecSub,
} from "../lib/orbitalMath";
import { seedLifeOnBody } from "../lib/astrobiology";
import { createSurfaceGrid } from "../lib/climateGeology";
import { updateStellarPropertiesFromMass } from "../lib/stellarCosmology";
import type {
  BiochemistryType,
  CelestialBody,
  PropulsionKind,
  SupernovaType,
  WeaponKind,
} from "../lib/types";

interface InspectorPanelProps {
  body: CelestialBody | null;
  allBodies: CelestialBody[];
  gMultiplier: number;
  onClose: () => void;
  onFocusBody: (id: string) => void;
  onEnterSurfaceView: (id: string) => void;
  onEnterCockpitView: (id: string) => void;
  onDuplicateBody: (id: string) => void;
  onDeleteBody: (id: string) => void;
  onTriggerWeapon: (id: string, kind: WeaponKind) => void;
  onTriggerSupernova: (id: string, kind: SupernovaType) => void;
  onSnapToLagrange: (bodyId: string, lIndex: 1 | 2 | 3 | 4 | 5) => void;
  onMutateBody: (bodyId: string, updater: (target: CelestialBody) => void) => void;
}

type InspectorTab = "overview" | "orbit" | "interior" | "climate" | "life" | "civ" | "motion";

export const InspectorPanel = memo(function InspectorPanel(props: InspectorPanelProps) {
  const {
    body,
    allBodies,
    gMultiplier,
    onClose,
    onFocusBody,
    onEnterSurfaceView,
    onEnterCockpitView,
    onDuplicateBody,
    onDeleteBody,
    onTriggerWeapon,
    onTriggerSupernova,
    onSnapToLagrange,
    onMutateBody,
  } = props;

  const [tab, setTab] = useState<InspectorTab>("overview");
  const [lockDensity, setLockDensity] = useState<boolean>(true);
  const [snType, setSnType] = useState<SupernovaType>("auto");
  const [mobileMinimized, setMobileMinimized] = useState<boolean>(false);

  if (!body || !body.alive) return null;

  const parent = findDominantParent(body, allBodies);
  const kep = cartesianToKepler(body, parent, gMultiplier);
  const vEsc = Math.sqrt((2 * G_SI * Math.abs(body.massKg)) / Math.max(1, body.radiusM));
  const gSurf = (G_SI * Math.abs(body.massKg)) / Math.max(1, body.radiusM * body.radiusM);
  const density = Math.abs(body.massKg) / ((4 / 3) * Math.PI * Math.pow(Math.max(1, body.radiusM), 3));
  const roche = parent ? computeRocheLimit(parent, body) : 0;
  const hill = parent ? computeHillSphere(parent, body) : 0;
  const lagrangePts = parent ? computeLagrangePoints(parent, body) : [];
  const starHz = body.category === "star" && body.luminosityW > 0 ? computeHabitableZone(body) : null;
  const planetHz = body.category !== "star" ? classifyPlanetHabitableZone(body, allBodies) : null;

  const tabs: { id: InspectorTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: "overview", label: "Info", icon: Activity },
    { id: "orbit", label: "Orbit", icon: Orbit },
    { id: "interior", label: "Core", icon: Layers },
    { id: "climate", label: "Climate", icon: Globe },
    { id: "life", label: "Life", icon: Sparkles },
    { id: "civ", label: "Civ", icon: UserCheck },
    { id: "motion", label: "Drive", icon: Rocket },
  ];

  return (
    <aside
      className={`fixed inset-x-2 us-mobile-sheet md:absolute md:inset-x-auto md:bottom-auto md:right-3 md:top-3 z-20 md:w-[340px] md:max-h-[calc(100dvh-4.5rem)] us-glass rounded-2xl flex flex-col overflow-hidden text-xs ${
        mobileMinimized ? "max-h-14 md:max-h-[calc(100dvh-4.5rem)]" : "max-h-[48dvh]"
      }`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      {/* Mobile sheet handle — tap to minimize/expand inspector without closing selection */}
      <button
        type="button"
        onClick={() => setMobileMinimized((v) => !v)}
        className="md:hidden w-full flex items-center justify-center pt-1.5 pb-1 bg-white/[0.03] cursor-pointer"
        aria-label={mobileMinimized ? "Expand Inspector" : "Minimize Inspector"}
      >
        <span className="w-10 h-1 rounded-full bg-slate-400/45" />
      </button>
      {/* Header */}
      <div className="px-3.5 py-2 border-b border-slate-500/20 flex items-center justify-between gap-2 bg-white/[0.03]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white/20"
            style={{ backgroundColor: body.colorHex }}
          />
          <div className="min-w-0">
            <input
              type="text"
              value={body.name}
              onChange={(e) => {
                const name = e.target.value;
                onMutateBody(body.id, (b) => {
                  b.name = name;
                });
              }}
              aria-label="Body Name"
              className="font-semibold text-sm text-slate-100 bg-transparent border-b border-transparent hover:border-slate-500/40 focus:border-cyan-400 focus:outline-none w-full truncate"
            />
            <div className="text-[10px] font-mono text-cyan-300/80 uppercase">
              {body.category} · {body.spectralClass}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onFocusBody(body.id)}
            className="md:hidden min-h-[40px] px-2.5 py-1.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px] font-mono cursor-pointer"
          >
            Focus
          </button>
          <button
            type="button"
            onClick={() => setMobileMinimized((v) => !v)}
            className="md:hidden min-h-[40px] px-2.5 py-1.5 rounded-md bg-white/[0.06] text-slate-300 text-[11px] font-mono cursor-pointer"
          >
            {mobileMinimized ? "Expand" : "Hide"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/10 cursor-pointer"
            aria-label="Close Inspector"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className={`${mobileMinimized ? "hidden md:flex" : "flex"} flex-col flex-1 min-h-0`}>
      {/* Quick Action Bar */}
      <div className="px-3 py-2 border-b border-slate-500/15 flex flex-wrap gap-1.5">
        <button type="button" onClick={() => onFocusBody(body.id)} className="min-h-[40px] md:min-h-0 px-2.5 md:px-2 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/25 text-[11px] md:text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer">
          <Eye size={12} /> Focus
        </button>
        <button type="button" onClick={() => onEnterSurfaceView(body.id)} className="min-h-[40px] md:min-h-0 px-2.5 md:px-2 py-1 rounded-lg bg-indigo-500/15 border border-indigo-400/35 text-indigo-200 hover:bg-indigo-500/25 text-[11px] md:text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer">
          <Compass size={12} /> Surface
        </button>
        <button type="button" onClick={() => onEnterCockpitView(body.id)} className="min-h-[40px] md:min-h-0 px-2.5 md:px-2 py-1 rounded-lg bg-violet-500/15 border border-violet-400/35 text-violet-200 hover:bg-violet-500/25 text-[11px] md:text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer">
          <Rocket size={12} /> Pilot
        </button>
        <button type="button" onClick={() => onDuplicateBody(body.id)} className="min-h-[40px] md:min-h-0 px-2.5 md:px-2 py-1 rounded-lg bg-white/[0.05] border border-slate-500/25 text-slate-200 hover:bg-white/10 text-[11px] md:text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer">
          <Copy size={12} /> Clone
        </button>
        {(body.category === "star" || body.subtype === "white_dwarf" || body.subtype === "neutron_star" || body.subtype === "pulsar") && (
          <div className="inline-flex items-center min-h-[40px] md:min-h-0 rounded-lg border border-amber-400/35 bg-amber-500/15 overflow-hidden">
            <select
              value={snType}
              onChange={(e) => setSnType(e.target.value as SupernovaType)}
              className="bg-transparent text-amber-100 text-[10px] md:text-[9px] font-mono px-1.5 md:px-1 py-1 outline-none cursor-pointer min-h-[40px] md:min-h-0"
              title="Supernova Detonation Regime"
            >
              <option value="auto" className="bg-slate-900">Auto SN</option>
              <option value="type_ii" className="bg-slate-900">Type II</option>
              <option value="type_ia" className="bg-slate-900">Type Ia</option>
              <option value="hypernova" className="bg-slate-900">Hypernova</option>
              <option value="kilonova" className="bg-slate-900">Kilonova</option>
              <option value="planetary_nebula" className="bg-slate-900">Nebula</option>
            </select>
            <button
              type="button"
              onClick={() => onTriggerSupernova(body.id, snType)}
              className="min-h-[40px] md:min-h-0 px-2.5 md:px-2 py-1 border-l border-amber-400/30 text-amber-200 hover:bg-amber-500/25 text-[11px] md:text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer"
            >
              <Flame size={12} /> Detonate
            </button>
          </div>
        )}
        <button type="button" onClick={() => onTriggerWeapon(body.id, "explode")} className="min-h-[40px] md:min-h-0 px-2.5 md:px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 hover:bg-rose-500/25 text-[11px] md:text-[10px] font-mono cursor-pointer">
          Explode
        </button>
        <button type="button" onClick={() => onDeleteBody(body.id)} className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 hover:bg-rose-500/25 cursor-pointer" title="Delete Body">
          <Trash2 size={13} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-500/20 bg-black/20 overflow-x-auto us-no-scrollbar">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 min-w-[48px] min-h-[44px] md:min-w-[44px] md:min-h-0 py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono border-b-2 transition-colors cursor-pointer ${
                active
                  ? "border-cyan-400 text-cyan-200 bg-cyan-500/10"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon size={12} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-3.5 overflow-y-auto us-scroll space-y-3 flex-1">
        {tab === "overview" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Mass</div>
                <div className="font-mono text-slate-100 mt-0.5">{formatMassSI(body.massKg)}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Radius</div>
                <div className="font-mono text-slate-100 mt-0.5">{formatDistanceSI(body.radiusM)}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Surface Gravity</div>
                <div className="font-mono text-slate-100 mt-0.5">{gSurf.toFixed(2)} m/s²</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Escape Velocity</div>
                <div className="font-mono text-slate-100 mt-0.5">{(vEsc / 1000).toFixed(2)} km/s</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Density</div>
                <div className="font-mono text-slate-100 mt-0.5">{density.toFixed(0)} kg/m³</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">GR Clock Rate</div>
                <div className="font-mono text-cyan-200 mt-0.5">{(body.timeDilationFactor * 100).toFixed(6)}%</div>
              </div>
            </div>

            {starHz && (
              <div className="p-2.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-400/25 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-emerald-300">
                  <span>Habitable Zone (Kopparapu)</span>
                  <span>{starHz.luminositySolar.toFixed(3)} L☉</span>
                </div>
                <div className="grid grid-cols-3 gap-1 text-[10px] font-mono">
                  <div>
                    <div className="text-slate-400 text-[9px]">Conservative</div>
                    <div className="text-emerald-200">
                      {starHz.consInnerAu.toFixed(2)}–{starHz.consOuterAu.toFixed(2)} AU
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[9px]">Optimistic</div>
                    <div className="text-amber-200">
                      {starHz.optInnerAu.toFixed(2)}–{starHz.optOuterAu.toFixed(2)} AU
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[9px]">Frost Line</div>
                    <div className="text-cyan-200">{starHz.frostLineAu.toFixed(2)} AU</div>
                  </div>
                </div>
              </div>
            )}

            {planetHz && planetHz.bounds && (
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/20 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono text-slate-400">Circumstellar Zone</div>
                  <div
                    className={`font-mono text-[11px] font-semibold mt-0.5 ${
                      planetHz.status === "conservative_hz"
                        ? "text-emerald-300"
                        : planetHz.status === "optimistic_warm" || planetHz.status === "optimistic_cool"
                          ? "text-amber-300"
                          : planetHz.status === "too_hot"
                            ? "text-rose-300"
                            : "text-sky-300"
                    }`}
                  >
                    {planetHz.label}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-[9px] text-slate-400">Insolation</div>
                  <div className="text-[11px] text-cyan-200">{planetHz.fluxEarth.toFixed(2)} S⊕</div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                <span>Mass & Radius Scaling</span>
                <label className="inline-flex items-center gap-1 text-cyan-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lockDensity}
                    onChange={(e) => setLockDensity(e.target.checked)}
                  />
                  <span>Lock ρ</span>
                </label>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[0.5, 2, 10].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      onMutateBody(body.id, (b) => {
                        b.massKg *= f;
                        if (lockDensity && b.category !== "star" && b.subtype !== "black_hole") {
                          b.radiusM *= Math.cbrt(f);
                        }
                        if (b.category === "star") updateStellarPropertiesFromMass(b);
                      });
                    }}
                    className="py-1 rounded-lg bg-white/[0.05] border border-slate-500/25 text-slate-200 hover:border-cyan-400/50 font-mono text-[10px] cursor-pointer"
                  >
                    {f}×M
                  </button>
                ))}
                {[0.5, 1.5].map((rf) => (
                  <button
                    key={rf}
                    type="button"
                    onClick={() => {
                      onMutateBody(body.id, (b) => {
                        b.radiusM *= rf;
                        if (lockDensity && b.category !== "star" && b.subtype !== "black_hole") {
                          b.massKg *= Math.pow(rf, 3);
                        }
                      });
                    }}
                    className="py-1 rounded-lg bg-white/[0.05] border border-slate-500/25 text-slate-200 hover:border-violet-400/50 font-mono text-[10px] cursor-pointer"
                  >
                    {rf}×R
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                defaultValue={0}
                onMouseUp={(e) => {
                  const input = e.currentTarget;
                  const factor = Math.pow(10, parseFloat(input.value));
                  input.value = "0";
                  onMutateBody(body.id, (b) => {
                    b.massKg *= factor;
                    if (lockDensity && b.category !== "star" && b.subtype !== "black_hole") {
                      b.radiusM *= Math.cbrt(factor);
                    }
                    if (b.category === "star") updateStellarPropertiesFromMass(b);
                  });
                }}
                className="us-range"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Temp (K)</span>
                  <span>{Math.round(body.climate.meanTempK || body.temperatureK)}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={body.category === "star" ? 35000 : 3500}
                  step={body.category === "star" ? 100 : 10}
                  value={Math.min(body.category === "star" ? 35000 : 3500, Math.max(10, body.climate.meanTempK || body.temperatureK))}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onMutateBody(body.id, (b) => {
                      b.temperatureK = val;
                      b.climate.meanTempK = val;
                    });
                  }}
                  className="us-range"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-slate-300">Surface Profile</span>
                <select
                  value={body.visualProfile ?? "generic"}
                  onChange={(e) => {
                    const vp = e.target.value;
                    onMutateBody(body.id, (b) => {
                      b.visualProfile = vp;
                      b.surfaceGrid = createSurfaceGrid(b);
                    });
                  }}
                  className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1 text-[11px] text-slate-100"
                >
                  <option value="generic">Auto / Generic</option>
                  <option value="earth">Earth</option>
                  <option value="mars">Mars</option>
                  <option value="venus">Venus</option>
                  <option value="mercury">Mercury</option>
                  <option value="moon">Moon</option>
                  <option value="jupiter">Jupiter</option>
                  <option value="saturn">Saturn</option>
                  <option value="uranus">Uranus</option>
                  <option value="neptune">Neptune</option>
                  <option value="io">Io (Volcanic)</option>
                  <option value="europa">Europa (Icy)</option>
                  <option value="titan">Titan (Haze)</option>
                  <option value="ocean">Ocean World</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-300">
                <span>Rotation Period</span>
                <span>{formatTimeDuration(body.rotPeriodS)}</span>
              </div>
              <input
                type="range"
                min={300}
                max={5e6}
                step={600}
                value={Math.min(5e6, Math.max(300, Math.abs(body.rotPeriodS)))}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onMutateBody(body.id, (b) => {
                    b.rotPeriodS = val;
                  });
                }}
                className="us-range"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-300">
                <span>Rotational Oblateness</span>
                <span>{body.oblateness.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.42}
                step={0.005}
                value={body.oblateness}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onMutateBody(body.id, (b) => {
                    b.oblateness = val;
                    b.j2 = val * 0.38;
                  });
                }}
                className="us-range"
              />
            </label>

            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-300">Custom Light Emitter</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={body.colorHex}
                  onChange={(e) => {
                    const col = e.target.value;
                    onMutateBody(body.id, (b) => {
                      b.colorHex = col;
                    });
                  }}
                  className="w-6 h-6 rounded bg-transparent cursor-pointer"
                />
                <input
                  type="checkbox"
                  checked={body.customLightEmitter}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onMutateBody(body.id, (b) => {
                      b.customLightEmitter = checked;
                      if (checked && b.luminosityW <= 0) b.luminosityW = L_SUN * 0.25;
                    });
                  }}
                />
              </div>
            </div>

            <label className="flex items-center justify-between text-slate-300 cursor-pointer">
              <span>Pin Body Position (Fixed)</span>
              <input
                type="checkbox"
                checked={body.pinned}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onMutateBody(body.id, (b) => {
                    b.pinned = checked;
                  });
                }}
              />
            </label>
          </>
        )}

        {tab === "orbit" && (
          <>
            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/15 space-y-1.5">
              <div className="text-[10px] font-mono uppercase text-cyan-300">
                Parent: {kep.parentName}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                <div>a: {formatDistanceSI(kep.semiMajorAxisM)}</div>
                <div>e: {kep.eccentricity.toFixed(4)}</div>
                <div>i: {kep.inclinationDeg.toFixed(2)}°</div>
                <div>T: {formatTimeDuration(kep.periodS)}</div>
                <div>Peri: {formatDistanceSI(kep.periapsisM)}</div>
                <div>Apo: {Number.isFinite(kep.apoapsisM) ? formatDistanceSI(kep.apoapsisM) : "∞"}</div>
              </div>
            </div>

            {parent && kep.semiMajorAxisM > 0 && (
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/15 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-cyan-300">Live Orbit Editor</span>
                  <button
                    type="button"
                    onClick={() => {
                      onMutateBody(body.id, (b) => {
                        const rVec = vecSub(b.pos, parent.pos);
                        const d = Math.max(parent.radiusM * 1.4, vecLen(rVec));
                        const vCirc = Math.sqrt((G_SI * gMultiplier * (Math.abs(parent.massKg) + Math.abs(b.massKg))) / d);
                        const tan = vecNorm([-rVec[2], 0, rVec[0]]);
                        b.vel = vecAdd(parent.vel, vecScale(tan, vCirc));
                        b.trail = [];
                      });
                    }}
                    className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono text-[10px] hover:bg-cyan-500/30 cursor-pointer"
                  >
                    Circularize (e=0)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onMutateBody(body.id, (b) => {
                        const res = keplerToCartesian(
                          parent.massKg,
                          b.massKg,
                          Math.max(parent.radiusM * 1.6, Math.abs(kep.semiMajorAxisM) * 0.75),
                          Math.min(0.92, kep.eccentricity),
                          kep.inclinationDeg,
                          kep.longitudeAscNodeDeg,
                          kep.argPeriapsisDeg,
                          kep.trueAnomalyDeg,
                          gMultiplier,
                        );
                        b.pos = vecAdd(parent.pos, res.pos);
                        b.vel = vecAdd(parent.vel, res.vel);
                        b.trail = [];
                      });
                    }}
                    className="py-1 rounded-lg bg-white/[0.05] border border-slate-500/25 text-slate-200 hover:border-cyan-400/45 font-mono text-[10px] cursor-pointer"
                  >
                    0.75× Semi-Major a
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onMutateBody(body.id, (b) => {
                        const res = keplerToCartesian(
                          parent.massKg,
                          b.massKg,
                          Math.abs(kep.semiMajorAxisM) * 1.35,
                          Math.min(0.92, kep.eccentricity),
                          kep.inclinationDeg,
                          kep.longitudeAscNodeDeg,
                          kep.argPeriapsisDeg,
                          kep.trueAnomalyDeg,
                          gMultiplier,
                        );
                        b.pos = vecAdd(parent.pos, res.pos);
                        b.vel = vecAdd(parent.vel, res.vel);
                        b.trail = [];
                      });
                    }}
                    className="py-1 rounded-lg bg-white/[0.05] border border-slate-500/25 text-slate-200 hover:border-cyan-400/45 font-mono text-[10px] cursor-pointer"
                  >
                    1.35× Semi-Major a
                  </button>
                </div>

                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Eccentricity (e)</span>
                    <span>{Math.min(0.92, kep.eccentricity).toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.9}
                    step={0.02}
                    value={Math.min(0.9, kep.eccentricity)}
                    onChange={(e) => {
                      const newEcc = parseFloat(e.target.value);
                      onMutateBody(body.id, (b) => {
                        const res = keplerToCartesian(
                          parent.massKg,
                          b.massKg,
                          Math.max(parent.radiusM * 1.6, Math.abs(kep.semiMajorAxisM)),
                          newEcc,
                          kep.inclinationDeg,
                          kep.longitudeAscNodeDeg,
                          kep.argPeriapsisDeg,
                          kep.trueAnomalyDeg,
                          gMultiplier,
                        );
                        b.pos = vecAdd(parent.pos, res.pos);
                        b.vel = vecAdd(parent.vel, res.vel);
                        b.trail = [];
                      });
                    }}
                    className="us-range"
                  />
                </label>

                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Inclination (i)</span>
                    <span>{kep.inclinationDeg.toFixed(1)}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    step={1}
                    value={Math.min(180, Math.max(0, kep.inclinationDeg))}
                    onChange={(e) => {
                      const newInc = parseFloat(e.target.value);
                      onMutateBody(body.id, (b) => {
                        const res = keplerToCartesian(
                          parent.massKg,
                          b.massKg,
                          Math.max(parent.radiusM * 1.6, Math.abs(kep.semiMajorAxisM)),
                          Math.min(0.9, kep.eccentricity),
                          newInc,
                          kep.longitudeAscNodeDeg,
                          kep.argPeriapsisDeg,
                          kep.trueAnomalyDeg,
                          gMultiplier,
                        );
                        b.pos = vecAdd(parent.pos, res.pos);
                        b.vel = vecAdd(parent.vel, res.vel);
                        b.trail = [];
                      });
                    }}
                    className="us-range"
                  />
                </label>
              </div>
            )}

            {parent && (
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/15 space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Hill Sphere</span>
                  <span className="font-mono text-emerald-300">{formatDistanceSI(hill)}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Roche Limit</span>
                  <span className="font-mono text-rose-300">{formatDistanceSI(roche)}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Tidal Stress</span>
                  <span className="font-mono text-amber-300">{(body.tidalStress * 100).toFixed(1)}%</span>
                </div>
              </div>
            )}

            {lagrangePts.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-slate-400">
                  Magnetic Lagrange Point Snap (wrt {parent?.name})
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {([1, 2, 3, 4, 5] as const).map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onSnapToLagrange(body.id, idx)}
                      className="py-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/25 font-mono text-[11px] cursor-pointer"
                    >
                      L{idx}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-mono uppercase text-slate-400">NFW Dark Matter Halo</div>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Attach NFW Dark Halo</span>
                <input
                  type="checkbox"
                  checked={Boolean(body.haloNfw)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onMutateBody(body.id, (b) => {
                      b.haloNfw = checked
                        ? { massKg: Math.max(M_SUN * 10, Math.abs(b.massKg) * 8), scaleRadiusM: 12 * AU_M }
                        : null;
                    });
                  }}
                />
              </label>
            </div>
          </>
        )}

        {tab === "interior" && (
          <>
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/35 cursor-pointer">
              <span className="font-medium text-cyan-200">3D Interior Cutaway Slice</span>
              <input
                type="checkbox"
                checked={body.cutaway.enabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onMutateBody(body.id, (b) => {
                    b.cutaway.enabled = checked;
                  });
                }}
              />
            </label>

            {body.cutaway.enabled && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Cutaway Wedge Angle</span>
                  <span>{body.cutaway.sliceAngleDeg.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={body.cutaway.sliceAngleDeg}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onMutateBody(body.id, (b) => {
                      b.cutaway.sliceAngleDeg = val;
                    });
                  }}
                  className="us-range"
                />
              </label>
            )}

            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase text-slate-400">Multi-Material Composition</div>
              {(
                [
                  { key: "iron", label: "Metallic Iron Core" },
                  { key: "silicate", label: "Silicate Mantle" },
                  { key: "water", label: "Water / Ice Hydrosphere" },
                  { key: "hydrogenHelium", label: "Hydrogen / Helium" },
                  { key: "co2", label: "Carbon Dioxide (CO₂)" },
                  { key: "ch4", label: "Methane (CH₄)" },
                ] as const
              ).map(({ key, label }) => (
                <label key={key} className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>{label}</span>
                    <span>{(body.composition[key] * 100).toFixed(1)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={body.composition[key]}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onMutateBody(body.id, (b) => {
                        b.composition[key] = val;
                      });
                    }}
                    className="us-range"
                  />
                </label>
              ))}
            </div>
          </>
        )}

        {tab === "climate" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Mean Temp</div>
                <div className="font-mono text-amber-200">
                  {body.climate.meanTempK.toFixed(1)} K ({(body.climate.meanTempK - 273.15).toFixed(1)}°C)
                </div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Pressure</div>
                <div className="font-mono text-cyan-200">{(body.climate.surfacePressurePa / 101325).toFixed(3)} atm</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Oceans / Ice</div>
                <div className="font-mono text-slate-100">
                  {(body.climate.oceanCoverage * 100).toFixed(0)}% / {(body.climate.iceCoverage * 100).toFixed(0)}%
                </div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Greenhouse</div>
                <div className="font-mono text-orange-200">+{body.climate.greenhouseK.toFixed(1)} K</div>
              </div>
            </div>

            <label className="flex items-center justify-between cursor-pointer">
              <span>Core Magnetic Dynamo</span>
              <input
                type="checkbox"
                checked={body.climate.dynamoActive}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onMutateBody(body.id, (b) => {
                    b.climate.dynamoActive = checked;
                  });
                }}
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-300">
                <span>Axial Tilt (Seasons)</span>
                <span>{body.axialTiltDeg.toFixed(1)}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={0.5}
                value={body.axialTiltDeg}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onMutateBody(body.id, (b) => {
                    b.axialTiltDeg = val;
                    b.climate.axialTiltDeg = val;
                  });
                }}
                className="us-range"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Pressure</span>
                  <span>{(body.climate.surfacePressurePa / 101325).toFixed(2)} atm</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={Math.min(2, Math.log10(1 + body.climate.surfacePressurePa / 101325))}
                  onChange={(e) => {
                    const val = Math.max(0, (Math.pow(10, parseFloat(e.target.value)) - 1) * 101325);
                    onMutateBody(body.id, (b) => {
                      b.climate.surfacePressurePa = val;
                    });
                  }}
                  className="us-range"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Clouds</span>
                  <span>{(body.climate.cloudCoverage * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={body.climate.cloudCoverage}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onMutateBody(body.id, (b) => {
                      b.climate.cloudCoverage = val;
                    });
                  }}
                  className="us-range"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Ocean Cover</span>
                  <span>{(body.climate.oceanCoverage * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={body.climate.oceanCoverage}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onMutateBody(body.id, (b) => {
                      b.climate.oceanCoverage = val;
                      b.surfaceGrid = createSurfaceGrid(b);
                    });
                  }}
                  className="us-range"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Bond Albedo</span>
                  <span>{body.climate.bondAlbedo.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.9}
                  step={0.01}
                  value={body.climate.bondAlbedo}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onMutateBody(body.id, (b) => {
                      b.climate.bondAlbedo = val;
                    });
                  }}
                  className="us-range"
                />
              </label>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-300">Atmosphere Scatter Tint</span>
              <input
                type="color"
                value={body.climate.atmosphereColorHex ?? "#38bdf8"}
                onChange={(e) => {
                  const col = e.target.value;
                  onMutateBody(body.id, (b) => {
                    b.climate.atmosphereColorHex = col;
                  });
                }}
                className="w-7 h-5 rounded bg-transparent cursor-pointer"
              />
            </div>

            {/* Procedural Planet & Ring Studio */}
            <div className="pt-2 border-t border-slate-500/20 space-y-2">
              <div className="text-[10px] font-mono uppercase text-violet-300">
                Procedural Planet & Ring Studio
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-slate-300">
                  <span>Sea Level Offset</span>
                  <span>{body.proceduralParams.seaLevelOffset.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-0.3}
                  max={0.3}
                  step={0.02}
                  value={body.proceduralParams.seaLevelOffset}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    onMutateBody(body.id, (b) => {
                      b.proceduralParams.seaLevelOffset = val;
                      b.surfaceGrid = createSurfaceGrid(b);
                    });
                  }}
                  className="us-range"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Continents</span>
                    <span>{body.proceduralParams.continentScale.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={5}
                    step={0.2}
                    value={body.proceduralParams.continentScale}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onMutateBody(body.id, (b) => {
                        b.proceduralParams.continentScale = val;
                        b.surfaceGrid = createSurfaceGrid(b);
                      });
                    }}
                    className="us-range"
                  />
                </label>
                <label className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Craters</span>
                    <span>{(body.proceduralParams.craterDensity * 100).toFixed(0)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={body.proceduralParams.craterDensity}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onMutateBody(body.id, (b) => {
                        b.proceduralParams.craterDensity = val;
                        b.surfaceGrid = createSurfaceGrid(b);
                      });
                    }}
                    className="us-range"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onMutateBody(body.id, (b) => {
                      b.textureSeed = Math.floor(Math.random() * 1e6);
                      b.surfaceGrid = createSurfaceGrid(b);
                    });
                  }}
                  className="flex-1 py-1.5 rounded-lg border border-violet-400/40 bg-violet-500/15 text-violet-200 font-mono text-[11px] cursor-pointer"
                >
                  New Terrain Seed
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onMutateBody(body.id, (b) => {
                      b.rings = b.rings
                        ? null
                        : {
                            innerRadiusM: 1.35 * b.radiusM,
                            outerRadiusM: 2.45 * b.radiusM,
                            colorHex: "#d8edff",
                            opacity: 0.85,
                            tiltDeg: 0,
                            gaps: [0.58, 0.85],
                            particleCount: 1200,
                            style: "ice",
                          };
                    });
                  }}
                  className="flex-1 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 font-mono text-[11px] cursor-pointer"
                >
                  {body.rings ? "Remove Rings" : "Add Rings"}
                </button>
              </div>

              {body.rings && (
                <div className="p-2 rounded-xl bg-white/[0.03] border border-cyan-400/25 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-cyan-200">
                    <span>Ring Customizer</span>
                    <input
                      type="color"
                      value={body.rings.colorHex}
                      onChange={(e) => {
                        const col = e.target.value;
                        onMutateBody(body.id, (b) => {
                          if (b.rings) b.rings.colorHex = col;
                        });
                      }}
                      className="w-5 h-4 rounded bg-transparent cursor-pointer"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block">
                      <span className="text-[9px] font-mono text-slate-400">
                        Inner ({(body.rings.innerRadiusM / Math.max(1, body.radiusM)).toFixed(2)}R)
                      </span>
                      <input
                        type="range"
                        min={1.15}
                        max={3.0}
                        step={0.05}
                        value={Math.min(3, body.rings.innerRadiusM / Math.max(1, body.radiusM))}
                        onChange={(e) => {
                          const mul = parseFloat(e.target.value);
                          onMutateBody(body.id, (b) => {
                            if (b.rings) {
                              b.rings.innerRadiusM = mul * b.radiusM;
                              if (b.rings.outerRadiusM <= b.rings.innerRadiusM * 1.15) {
                                b.rings.outerRadiusM = b.rings.innerRadiusM * 1.3;
                              }
                            }
                          });
                        }}
                        className="us-range"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9px] font-mono text-slate-400">
                        Outer ({(body.rings.outerRadiusM / Math.max(1, body.radiusM)).toFixed(2)}R)
                      </span>
                      <input
                        type="range"
                        min={1.45}
                        max={6.0}
                        step={0.05}
                        value={Math.min(6, body.rings.outerRadiusM / Math.max(1, body.radiusM))}
                        onChange={(e) => {
                          const mul = parseFloat(e.target.value);
                          onMutateBody(body.id, (b) => {
                            if (b.rings) b.rings.outerRadiusM = Math.max(b.rings.innerRadiusM * 1.15, mul * b.radiusM);
                          });
                        }}
                        className="us-range"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9px] font-mono text-slate-400">Opacity ({(body.rings.opacity * 100).toFixed(0)}%)</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={body.rings.opacity}
                        onChange={(e) => {
                          const op = parseFloat(e.target.value);
                          onMutateBody(body.id, (b) => {
                            if (b.rings) b.rings.opacity = op;
                          });
                        }}
                        className="us-range"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9px] font-mono text-slate-400">Ring Equator Offset ({body.rings.tiltDeg.toFixed(0)}°)</span>
                      <input
                        type="range"
                        min={-45}
                        max={45}
                        step={1}
                        value={body.rings.tiltDeg}
                        onChange={(e) => {
                          const tDeg = parseFloat(e.target.value);
                          onMutateBody(body.id, (b) => {
                            if (b.rings) b.rings.tiltDeg = tDeg;
                          });
                        }}
                        className="us-range"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {tab === "life" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">Habitability</div>
                <div className="font-mono text-emerald-300">{(body.biosphere.habitabilityIndex * 100).toFixed(0)}%</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-slate-500/15">
                <div className="text-[10px] font-mono text-slate-400">ESI Score</div>
                <div className="font-mono text-cyan-200">{body.biosphere.esi.toFixed(3)}</div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/15 space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Evolutionary Era</span>
                <span className="font-mono text-emerald-200 uppercase">{body.biosphere.era.replace("_", " ")}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Flora / Fauna</span>
                <span className="font-mono text-slate-100">
                  {(body.biosphere.floraBiomass * 100).toFixed(0)}% / {(body.biosphere.faunaBiomass * 100).toFixed(0)}%
                </span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-slate-400">Star-Adapted Pigment</span>
                <span className="w-5 h-3 rounded border border-white/25" style={{ backgroundColor: body.biosphere.pigmentHex }} />
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[10px] font-mono text-slate-400">Biochemistry Solvent</span>
              <select
                value={body.biosphere.biochemistry}
                onChange={(e) => {
                  const val = e.target.value as BiochemistryType;
                  onMutateBody(body.id, (b) => {
                    b.biosphere.biochemistry = val;
                  });
                }}
                className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="carbon_water">Carbon – Liquid Water</option>
                <option value="ammonia">Ammonia Solvent (Cold)</option>
                <option value="methane">Liquid Methane (Titan-type)</option>
                <option value="silicon">Silicon High-Temp</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => {
                onMutateBody(body.id, (b) => {
                  seedLifeOnBody(b, b.biosphere.biochemistry);
                });
              }}
              className="w-full py-2 rounded-xl border border-emerald-400/45 bg-emerald-500/18 text-emerald-100 font-medium hover:bg-emerald-500/28 cursor-pointer"
            >
              Seed Abiogenesis / Biosphere
            </button>

            {body.biosphere.extinctionLog.length > 0 && (
              <div className="space-y-1 pt-1">
                <div className="text-[10px] font-mono uppercase text-rose-300">Mass Extinction Log</div>
                {body.biosphere.extinctionLog.slice(-4).map((ex, i) => (
                  <div key={i} className="text-[10px] font-mono text-rose-200/80 bg-rose-500/10 border border-rose-500/20 rounded px-2 py-1">
                    {ex.cause} ({(ex.severity * 100).toFixed(0)}% die-off)
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "civ" && (
          <>
            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/15 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Kardashev Scale</span>
                <span className="font-mono text-cyan-200">Type {body.civilization.kardashev.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Population</span>
                <span className="font-mono text-slate-100">{body.civilization.population.toExponential(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Kessler Risk</span>
                <span className="font-mono text-amber-300">{(body.civilization.kesslerRisk * 100).toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Terraforming</span>
                <span className="font-mono text-emerald-300">
                  {body.civilization.terraforming.orbitalMirrors} Mirrors · {body.civilization.terraforming.ghgFactories} GHG
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onMutateBody(body.id, (b) => {
                  b.civilization.active = !b.civilization.active;
                  if (b.civilization.active && b.civilization.kardashev === 0) {
                    b.civilization.kardashev = 0.7;
                    b.civilization.population = 5e9;
                    b.civilization.cityLightIntensity = 0.85;
                  }
                });
              }}
              className="w-full py-2 rounded-xl border border-cyan-400/45 bg-cyan-500/18 text-cyan-100 font-medium cursor-pointer"
            >
              {body.civilization.active ? "Disable Civilization" : "Ignite Spacefaring Civilization"}
            </button>
          </>
        )}

        {tab === "motion" && (
          <>
            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-slate-500/15 space-y-1.5 font-mono text-[11px]">
              <div className="text-[10px] uppercase text-slate-400">Velocity Components (km/s)</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([0, 1, 2] as const).map((axis) => (
                  <label key={axis} className="block space-y-0.5">
                    <span className="text-[9px] text-slate-400">{axis === 0 ? "vx" : axis === 1 ? "vy" : "vz"}</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number((body.vel[axis] / 1000).toFixed(2))}
                      onChange={(e) => {
                        const kmS = parseFloat(e.target.value);
                        if (!Number.isFinite(kmS)) return;
                        onMutateBody(body.id, (b) => {
                          const next: [number, number, number] = [...b.vel];
                          next[axis] = kmS * 1000;
                          b.vel = next;
                        });
                      }}
                      className="w-full bg-slate-900/90 border border-slate-500/30 rounded px-1.5 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                ))}
              </div>
              <div className="text-cyan-300">|v|: {(kep.speedMs / 1000).toFixed(3)} km/s</div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onMutateBody(body.id, (b) => {
                    b.vel = [b.vel[0] * 1.1, b.vel[1] * 1.1, b.vel[2] * 1.1];
                  });
                }}
                className="py-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-200 font-mono text-[11px] cursor-pointer"
              >
                +10% Speed
              </button>
              <button
                type="button"
                onClick={() => {
                  onMutateBody(body.id, (b) => {
                    b.vel = [b.vel[0] * 0.9, b.vel[1] * 0.9, b.vel[2] * 0.9];
                  });
                }}
                className="py-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-200 font-mono text-[11px] cursor-pointer"
              >
                -10% Speed
              </button>
              <button
                type="button"
                onClick={() => {
                  onMutateBody(body.id, (b) => {
                    b.vel = [-b.vel[0], -b.vel[1], -b.vel[2]];
                  });
                }}
                className="py-1.5 rounded-lg border border-violet-400/35 bg-violet-500/15 text-violet-200 font-mono text-[11px] cursor-pointer"
              >
                Retrograde
              </button>
              <button
                type="button"
                onClick={() => {
                  onMutateBody(body.id, (b) => {
                    b.vel = [0, 0, 0];
                  });
                }}
                className="py-1.5 rounded-lg border border-rose-400/35 bg-rose-500/15 text-rose-200 font-mono text-[11px] cursor-pointer"
              >
                Zero Vel
              </button>
            </div>

            <label className="block space-y-1 pt-2 border-t border-slate-500/20">
              <span className="text-[10px] font-mono text-slate-400">Propulsion Drive</span>
              <select
                value={body.propulsion?.kind ?? "none"}
                onChange={(e) => {
                  const k = e.target.value as PropulsionKind;
                  onMutateBody(body.id, (b) => {
                    b.propulsion =
                      k === "none"
                        ? null
                        : {
                            kind: k,
                            maxThrustN: k === "alcubierre_warp" ? 1e12 : k === "antimatter" ? 1e10 : 5e7,
                            ispS: k === "antimatter" ? 1e6 : 50000,
                            fuelMassKg: Math.max(1e6, b.massKg * 0.1),
                            throttle: 0,
                            heading: [1, 0, 0],
                          };
                  });
                }}
                className="w-full bg-slate-900/90 border border-slate-500/30 rounded-lg px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="none">None (Ballistic)</option>
                <option value="chemical">Chemical Rocket</option>
                <option value="nuclear_thermal">Nuclear Thermal</option>
                <option value="ion_hall">Hall-Effect Ion Drive</option>
                <option value="solar_sail">Laser Solar Sail</option>
                <option value="orion_pulse">Project Orion Nuclear Pulse</option>
                <option value="fusion_torch">Fusion Torch</option>
                <option value="antimatter">Antimatter Pion Drive</option>
                <option value="alcubierre_warp">Alcubierre Warp Metric</option>
              </select>
            </label>
          </>
        )}
      </div>
      </div>
    </aside>
  );
});

void M_EARTH;
void M_SUN;
void R_EARTH;
