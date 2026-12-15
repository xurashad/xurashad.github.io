import { C_SI, L_SUN, LY_M, YEAR_S, createBody } from "./constants";
import { vecAdd, vecLen, vecNorm, vecScale, vecSub } from "./orbitalMath";
import type {
  CelestialBody,
  DefenseMethod,
  MegastructureSpec,
  PhysicsSettings,
} from "./types";

/** Step Kardashev civilizations, city lights, radio bubbles, Kessler risk, and megastructures. */
export function stepCivilizations(
  body: CelestialBody,
  allBodies: CelestialBody[],
  dtSimS: number,
  settings: PhysicsSettings,
  onLog?: (msg: string) => void,
): void {
  if (!body.alive || !settings.enableCivilizations) return;

  // Megastructure physics (Dyson swarms, Ringworlds, Space Elevators, Shkadov Thrusters)
  if (body.megastructure) {
    const ms = body.megastructure;
    if (ms.kind === "dyson_swarm") {
      // Find nearest star and absorb luminosity into IR waste heat
      let nearestStar: CelestialBody | null = null;
      let bestD = Infinity;
      for (const other of allBodies) {
        if (!other.alive || other.category !== "star") continue;
        const d = vecLen(vecSub(other.pos, body.pos));
        if (d < bestD) {
          bestD = d;
          nearestStar = other;
        }
      }
      if (nearestStar) {
        ms.irLuminosityW = nearestStar.luminosityW * ms.completion * 0.78;
        body.luminosityW = ms.irLuminosityW;
        body.temperatureK = 360 + ms.completion * 120;
      }
    } else if (ms.kind === "shkadov_thruster" && ms.thrustN) {
      // Accelerate nearest star (or system) gently
      const star = allBodies.find((b) => b.alive && b.category === "star");
      if (star) {
        const dir = vecNorm(vecSub(star.pos, body.pos));
        const a = ms.thrustN / Math.max(1, star.massKg);
        star.vel[0] += dir[0] * a * dtSimS;
        star.vel[1] += dir[1] * a * dtSimS;
        star.vel[2] += dir[2] * a * dtSimS;
      }
    } else if (ms.kind === "ringworld" || ms.kind === "space_elevator") {
      const spinSpeed = Math.abs((2 * Math.PI * body.radiusM) / Math.max(1, body.rotPeriodS));
      ms.structuralStress = Math.min(1.5, spinSpeed / 1.2e6);
      if (ms.structuralStress > 1.0 && body.megastructure.completion > 0.1) {
        body.megastructure.completion = Math.max(0.05, body.megastructure.completion - 0.15);
        onLog?.(`${body.name} exceeded tensile limits — structural whip-fracture!`);
      }
    }
  }

  // Spacecraft propulsion burns
  if (body.propulsion && body.propulsion.throttle > 0 && body.propulsion.fuelMassKg > 0) {
    const p = body.propulsion;
    const thrust = p.maxThrustN * p.throttle;
    const massFlow = thrust / Math.max(100, p.ispS * 9.80665);
    const burnMass = Math.min(p.fuelMassKg, massFlow * dtSimS);
    p.fuelMassKg -= burnMass;
    body.massKg = Math.max(100, body.massKg - burnMass);
    const dir = vecNorm(p.heading);
    const accel = thrust / Math.max(1, body.massKg);
    const dv = Math.min(C_SI * 0.1, accel * dtSimS);
    body.vel[0] += dir[0] * dv;
    body.vel[1] += dir[1] * dv;
    body.vel[2] += dir[2] * dv;
    if (p.fuelMassKg <= 0) p.throttle = 0;
  }

  const civ = body.civilization;
  if (!civ.active) return;

  const dtYears = dtSimS / YEAR_S;
  if (dtYears > 0) {
    // Expand radio sphere at speed of light
    civ.radioRadiusM = Math.min(100000 * LY_M, civ.radioRadiusM + C_SI * dtSimS);

    // Advance Kardashev level gradually if world remains habitable
    const growth = Math.min(0.02, dtYears * 0.0004 * (body.biosphere.habitabilityIndex > 0.3 ? 1 : -0.3));
    civ.kardashev = Math.max(0.1, Math.min(3.0, civ.kardashev + growth));
    civ.energyW = Math.pow(10, 6 + civ.kardashev * 10);

    // City lights track population & habitat
    if (body.biosphere.habitabilityIndex > 0.25) {
      civ.cityLightIntensity = Math.min(1, 0.2 + civ.kardashev * 0.7);
      civ.population = Math.max(1e5, civ.population * (1 + Math.min(0.05, growth * 0.8)));
    } else {
      civ.cityLightIntensity = Math.max(0.05, civ.cityLightIntensity * 0.98);
    }

    // Kessler syndrome risk grows with satellite density
    civ.kesslerRisk = Math.min(1, civ.satellites / 65000);
    if (civ.emissionsFactor > 0) {
      body.composition.co2 = Math.min(0.1, body.composition.co2 + civ.emissionsFactor * 1e-5 * Math.min(10, dtYears));
    }
  }

  // Paint city lights onto surfaceGrid
  if (body.surfaceGrid) {
    const grid = body.surfaceGrid;
    for (let i = 0; i < grid.cityLights.length; i++) {
      if (grid.waterDepth[i] > 0.05 || grid.iceThickness[i] > 0.45) {
        grid.cityLights[i] = 0;
      } else if (grid.cityLights[i] > 0) {
        grid.cityLights[i] = Math.min(1, grid.cityLights[i] * (0.99 + civ.cityLightIntensity * 0.015));
      }
    }
  }
}

/** Deploy a Planetary Defense interception maneuver against a target hazardous asteroid/comet. */
export function applyPlanetaryDefense(
  threat: CelestialBody,
  protectedWorld: CelestialBody | null,
  method: DefenseMethod,
): { summary: string; spawnedProbe?: CelestialBody } {
  const awayDir = protectedWorld
    ? vecNorm(vecSub(threat.pos, protectedWorld.pos))
    : vecNorm([threat.vel[1], -threat.vel[0], threat.vel[2]]);
  const prograde = vecNorm(threat.vel);

  switch (method) {
    case "dart_impactor": {
      const dv = Math.min(2400, 1.8e16 / Math.max(1e11, threat.massKg));
      threat.vel[0] += (awayDir[0] * 0.7 + prograde[0] * 0.3) * dv;
      threat.vel[1] += (awayDir[1] * 0.7 + prograde[1] * 0.3) * dv;
      threat.vel[2] += (awayDir[2] * 0.7 + prograde[2] * 0.3) * dv;
      threat.impactGlow = Math.max(threat.impactGlow, 0.55);
      return { summary: `DART Kinetic Impactor struck ${threat.name} (Δv = ${dv.toFixed(1)} m/s).` };
    }
    case "gravity_tractor": {
      const probePos = vecAdd(threat.pos, vecScale(awayDir, Math.max(threat.radiusM * 4, 25000)));
      const probe = createBody({
        name: `Gravity Tractor (${threat.name})`,
        category: "spacecraft",
        subtype: "probe",
        massKg: 2.5e7,
        radiusM: 40,
        pos: probePos,
        vel: [...threat.vel],
        propulsion: {
          kind: "ion_hall",
          maxThrustN: 5e6,
          ispS: 9000,
          fuelMassKg: 1e7,
          throttle: 0.4,
          heading: awayDir,
        },
      });
      // Apply immediate gentle tug for responsive feedback
      const dv = Math.min(450, 2.5e14 / Math.max(1e11, threat.massKg));
      threat.vel = vecAdd(threat.vel, vecScale(awayDir, dv));
      return {
        summary: `Gravity Tractor stationed near ${threat.name} (Δv nudge ${dv.toFixed(2)} m/s).`,
        spawnedProbe: probe,
      };
    }
    case "laser_ablation": {
      const dv = Math.min(1800, 1.2e16 / Math.max(1e11, threat.massKg));
      threat.vel = vecAdd(threat.vel, vecScale(awayDir, dv));
      threat.massKg = Math.max(1e9, threat.massKg * 0.96);
      threat.impactGlow = 0.75;
      return { summary: `Orbital Laser Ablation vaporized 4% of ${threat.name} for Δv = ${dv.toFixed(1)} m/s.` };
    }
    case "albedo_nudge": {
      threat.climate.bondAlbedo = Math.min(0.95, threat.climate.bondAlbedo + 0.35);
      const dv = Math.min(350, 4e14 / Math.max(1e11, threat.massKg));
      threat.vel = vecAdd(threat.vel, vecScale(prograde, dv));
      return { summary: `Yarkovsky Albedo Coating increased ${threat.name} reflectivity (Δv = ${dv.toFixed(2)} m/s).` };
    }
    case "standoff_nuke": {
      const dv = Math.min(5500, 6e16 / Math.max(1e11, threat.massKg));
      threat.vel = vecAdd(threat.vel, vecScale(awayDir, dv));
      threat.massKg = Math.max(1e9, threat.massKg * 0.88);
      threat.impactGlow = 1.0;
      return { summary: `Standoff Thermonuclear Detonation deflected ${threat.name} by Δv = ${dv.toFixed(1)} m/s!` };
    }
  }
}

/** Construct a megastructure anchored to or orbiting a selected body. */
export function buildMegastructureAround(
  target: CelestialBody,
  kind: MegastructureSpec["kind"],
): CelestialBody {
  const orbitR =
    kind === "dyson_swarm" || kind === "shkadov_thruster"
      ? Math.max(target.radiusM * 2.4, 0.12 * 1.496e11)
      : kind === "space_elevator"
        ? target.radiusM * 6.6
        : target.radiusM * 2.2;

  const vCirc = Math.sqrt((6.6743e-11 * Math.max(1, Math.abs(target.massKg))) / orbitR);
  const pos: [number, number, number] = [target.pos[0] + orbitR, target.pos[1], target.pos[2]];
  const vel: [number, number, number] = [target.vel[0], target.vel[1], target.vel[2] - vCirc];

  const labelMap: Record<MegastructureSpec["kind"], string> = {
    dyson_swarm: `${target.name} Dyson Swarm`,
    ringworld: `${target.name} Niven Ringworld`,
    oneill_cylinder: `${target.name} O'Neill Cylinder`,
    space_elevator: `${target.name} Orbital Elevator`,
    shkadov_thruster: `${target.name} Shkadov Engine`,
    alderson_disk: `${target.name} Alderson Disk`,
  };

  if (kind === "dyson_swarm" && target.category === "star") {
    target.megastructure = {
      kind: "dyson_swarm",
      completion: 0.48,
      structuralStress: 0.1,
      irLuminosityW: target.luminosityW * 0.48,
    };
  }

  return createBody({
    name: labelMap[kind],
    category: "megastructure",
    subtype: kind,
    massKg: kind === "alderson_disk" ? 2e26 : kind === "ringworld" ? 4e23 : 5e19,
    radiusM: kind === "oneill_cylinder" ? 8000 : Math.max(target.radiusM * 0.18, 2e6),
    pos,
    vel,
    parentId: target.id,
    luminosityW: kind === "dyson_swarm" ? 0.3 * L_SUN : 0,
    temperatureK: kind === "dyson_swarm" ? 390 : 293,
    megastructure: {
      kind,
      completion: 0.85,
      structuralStress: 0.14,
      targetBodyId: target.id,
      thrustN: kind === "shkadov_thruster" ? 2e20 : undefined,
    },
  });
}
