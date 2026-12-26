import type {
  CelestialBody,
  DebrisParticle,
  NebulaCloud,
  PhysicsSettings,
  SimulationSnapshot,
  TelemetrySample,
  TimeBubble,
} from "./types";

function cloneBody(b: CelestialBody): CelestialBody {
  return {
    ...b,
    pos: [...b.pos],
    vel: [...b.vel],
    acc: [...b.acc],
    composition: { ...b.composition },
    climate: { ...b.climate },
    biosphere: { ...b.biosphere, extinctionLog: b.biosphere.extinctionLog.map((e) => ({ ...e })) },
    civilization: {
      ...b.civilization,
      terraforming: { ...b.civilization.terraforming },
      colonies: [...b.civilization.colonies],
    },
    rings: b.rings ? { ...b.rings, gaps: [...b.rings.gaps] } : null,
    surfaceGrid: null, // lazily regenerated on demand to keep snapshot memory lean!
    trail: b.trail.slice(-40).map((t) => [...t] as [number, number, number]),
    craters: b.craters.map((c) => ({ ...c })),
    seismicWaves: [],
    megastructure: b.megastructure ? { ...b.megastructure } : null,
    propulsion: b.propulsion ? { ...b.propulsion, heading: [...b.propulsion.heading] } : null,
    haloNfw: b.haloNfw ? { ...b.haloNfw } : null,
    proceduralParams: { ...b.proceduralParams },
    cutaway: { ...b.cutaway },
  };
}

function cloneDebris(d: DebrisParticle): DebrisParticle {
  return {
    ...d,
    pos: [...d.pos],
    vel: [...d.vel],
  };
}

export class SnapshotHistoryManager {
  public ring: SimulationSnapshot[] = [];
  public branches: SimulationSnapshot[] = [];
  private maxSnapshots = 90;

  public clear(): void {
    this.ring = [];
  }

  public capture(
    label: string,
    simTimeS: number,
    bodies: CelestialBody[],
    debris: DebrisParticle[],
    timeBubbles: TimeBubble[],
    physics: PhysicsSettings,
    nebulae?: NebulaCloud[],
  ): SimulationSnapshot {
    const snap: SimulationSnapshot = {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      simTimeS,
      bodies: bodies.map(cloneBody),
      debris: debris.slice(0, 400).map(cloneDebris),
      nebulae: nebulae?.map((n) => ({ ...n, pos: [...n.pos], vel: [...n.vel], axis: [...n.axis] })),
      timeBubbles: timeBubbles.map((tb) => ({ ...tb, pos: [...tb.pos] })),
      physics: { ...physics },
    };
    this.ring.push(snap);
    if (this.ring.length > this.maxSnapshots) {
      this.ring.shift();
    }
    return snap;
  }

  public forkBranch(snap: SimulationSnapshot, branchName: string): void {
    this.branches = [
      { ...snap, id: `branch-${Date.now()}`, label: branchName },
      ...this.branches,
    ].slice(0, 12);
  }

  public cloneSnapshotForRestore(snap: SimulationSnapshot): {
    bodies: CelestialBody[];
    debris: DebrisParticle[];
    nebulae: NebulaCloud[];
    timeBubbles: TimeBubble[];
    physics: PhysicsSettings;
    simTimeS: number;
  } {
    return {
      bodies: snap.bodies.map(cloneBody),
      debris: snap.debris.map(cloneDebris),
      nebulae: (snap.nebulae ?? []).map((n) => ({ ...n, pos: [...n.pos], vel: [...n.vel], axis: [...n.axis] })),
      timeBubbles: snap.timeBubbles.map((tb) => ({ ...tb, pos: [...tb.pos] })),
      physics: { ...snap.physics },
      simTimeS: snap.simTimeS,
    };
  }
}

export function exportSimulationJson(
  simTimeS: number,
  bodies: CelestialBody[],
  physics: PhysicsSettings,
): string {
  const cleanBodies = bodies.map((b) => ({
    ...b,
    surfaceGrid: null,
    trail: b.trail.slice(-30),
  }));
  return JSON.stringify(
    {
      format: "universe-sandbox-web-v1",
      exportedAt: new Date().toISOString(),
      simTimeS,
      physics,
      bodies: cleanBodies,
    },
    null,
    2,
  );
}

export function exportTelemetryCsv(samples: TelemetrySample[]): string {
  const rows = ["time_s,total_energy_J,gw_h_plus,gw_h_cross,body_name,mass_kg,temp_K,sma_m,speed_ms,habitability,kardashev"];
  for (const s of samples) {
    for (const b of Object.values(s.bodies)) {
      rows.push(
        [
          s.timeS.toExponential(6),
          s.totalEnergyJ.toExponential(6),
          s.gwStrainPlus.toExponential(4),
          s.gwStrainCross.toExponential(4),
          `"${b.name.replace(/"/g, '""')}"`,
          b.massKg.toExponential(6),
          b.tempK.toFixed(2),
          b.semiMajorAxisM.toExponential(6),
          b.speedMs.toFixed(2),
          b.habitability.toFixed(4),
          b.kardashev.toFixed(3),
        ].join(","),
      );
    }
  }
  return rows.join("\n");
}

export function exportTelemetryNumPyScript(samples: TelemetrySample[]): string {
  const first = samples[0];
  const names = first ? Object.values(first.bodies).map((b) => b.name) : [];
  return `import numpy as np

# Universe Sandbox Telemetry Export (${samples.length} samples)
times_s = np.array([${samples.map((s) => s.timeS.toExponential(5)).join(", ")}], dtype=np.float64)
gw_h_plus = np.array([${samples.map((s) => s.gwStrainPlus.toExponential(5)).join(", ")}], dtype=np.float64)
bodies = ${JSON.stringify(names)}
print("Loaded", len(times_s), "samples across", len(bodies), "bodies.")
`;
}
