import { C_SI, G_SI, M_EARTH, M_SUN, R_EARTH, createBody, kelvinToHex } from "./constants";
import { computeRocheLimit, vecAdd, vecCross, vecDot, vecLen, vecNorm, vecScale, vecSub } from "./orbitalMath";
import { ensureSurfaceGrid } from "./climateGeology";
import { seedLifeOnBody } from "./astrobiology";
import { triggerSupernova, updateStellarPropertiesFromMass } from "./stellarCosmology";
import type {
  CelestialBody,
  DebrisParticle,
  NebulaCloud,
  PhysicsSettings,
  ShockwaveEvent,
  Vec3,
  WeaponKind,
} from "./types";

export interface CollisionOutcome {
  debris: DebrisParticle[];
  shockwaves: ShockwaveEvent[];
  nebulae: NebulaCloud[];
  spawnedBodies: CelestialBody[];
  logs: string[];
}

/** Build an exact orthonormal impact coordinate frame (normal, tangent plane, downrange shear & binormal). */
function buildImpactBasis(hitDir: Vec3, relVel: Vec3): {
  n: Vec3;
  t1: Vec3;
  t2: Vec3;
  downrange: Vec3;
  binormal: Vec3;
} {
  const n = vecNorm(hitDir);
  const upRef: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const t1 = vecNorm(vecCross(upRef, n));
  const t2 = vecNorm(vecCross(n, t1));
  const vTan = vecSub(relVel, vecScale(n, vecDot(relVel, n)));
  const vTanLen = vecLen(vTan);
  const downrange = vTanLen > 1e-4 ? vecScale(vTan, 1 / vTanLen) : t1;
  const binormal = vecNorm(vecCross(n, downrange));
  return { n, t1, t2, downrange, binormal };
}

/** Rotate a world-space direction vector into a body's local body-fixed reference frame. */
function worldDirToBodyLocal(dir: Vec3, body: CelestialBody): Vec3 {
  const tilt = -(body.axialTiltDeg * Math.PI) / 180;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const x1 = dir[0] * ct - dir[1] * st;
  const y1 = dir[0] * st + dir[1] * ct;
  const z1 = dir[2];

  const spin = -body.rotAngleRad;
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const x2 = x1 * cs + z1 * ss;
  const z2 = -x1 * ss + z1 * cs;
  return vecNorm([x2, y1, z2]);
}

/** Composition-aware post-merger radius accounting for gravitational self-compression and H/He degeneracy. */
function computeMergedRadiusM(primary: CelestialBody, secondary: CelestialBody, totalMassKg: number): number {
  const isGas = primary.subtype === "gas_giant" || primary.subtype === "ice_giant";
  if (isGas) {
    // Hydrogen/helium giant radii flatten above ~1 Jupiter mass due to electron degeneracy
    const massRatio = Math.max(0.1, totalMassKg / Math.max(1, primary.massKg));
    return primary.radiusM * Math.pow(massRatio, 0.06);
  }
  const c = primary.composition;
  const totalSolid = Math.max(0.01, c.iron + c.silicate + c.water + c.co2);
  const avgRho =
    (c.iron * 7870 + c.silicate * 3300 + (c.water + c.co2) * 1050) / totalSolid;
  const compFactor = 1 + Math.pow(totalMassKg / (12 * M_EARTH), 0.25) * 0.35;
  const rhoEff = Math.max(850, avgRho * compFactor);
  const rPhys = Math.cbrt((3 * totalMassKg) / (4 * Math.PI * rhoEff));
  const rVol = Math.cbrt(Math.pow(primary.radiusM, 3) + Math.pow(secondary.radiusM, 3));
  return primary.category === "asteroid" || primary.category === "comet" ? rVol : rPhys * 0.55 + rVol * 0.45;
}

/** Transfer orbital angular momentum from an oblique impact into target spin rate & axial tilt. */
function transferImpactAngularMomentum(
  target: CelestialBody,
  impactorMassKg: number,
  relPosM: Vec3,
  relVelMs: Vec3,
): void {
  const m1 = Math.max(1, Math.abs(target.massKg));
  const m2 = Math.max(1, Math.abs(impactorMassKg));
  const mu = (m1 * m2) / (m1 + m2);
  const dL = vecScale(vecCross(relPosM, relVelMs), mu * 0.65);

  const momentI = 0.33 * m1 * Math.max(1, target.radiusM * target.radiusM);
  const oldOmegaMag = target.rotPeriodS !== 0 ? (2 * Math.PI) / target.rotPeriodS : 0;
  const tilt = (target.axialTiltDeg * Math.PI) / 180;
  const oldOmegaVec: Vec3 = [-Math.sin(tilt) * oldOmegaMag, Math.cos(tilt) * oldOmegaMag, 0];

  const newOmegaVec: Vec3 = [
    oldOmegaVec[0] + dL[0] / momentI,
    oldOmegaVec[1] + dL[1] / momentI,
    oldOmegaVec[2] + dL[2] / momentI,
  ];
  const breakOmega = Math.sqrt((G_SI * m1) / Math.pow(Math.max(1, target.radiusM), 3)) * 0.92;
  const newMag = Math.min(breakOmega, vecLen(newOmegaVec));
  if (newMag > 1e-8) {
    const signY = newOmegaVec[1] >= 0 ? 1 : -1;
    target.rotPeriodS = (signY * 2 * Math.PI) / newMag;
    const cosTilt = Math.max(-1, Math.min(1, newOmegaVec[1] / Math.max(1e-12, vecLen(newOmegaVec))));
    target.axialTiltDeg = (Math.acos(cosTilt) * 180) / Math.PI;
  }
}

/** Stamp a crater directly into target body's SurfaceGrid based on impact energy & gravity. */
function stampCraterOnSurface(
  target: CelestialBody,
  worldImpactDir: Vec3,
  craterRadiusNorm: number,
  depthNorm: number,
  simTimeS: number,
): void {
  const grid = ensureSurfaceGrid(target);
  if (!grid) return;

  const impactDirLocal = worldDirToBodyLocal(worldImpactDir, target);
  target.lastImpactLocalDir = impactDirLocal;
  const lat = Math.asin(Math.max(-1, Math.min(1, impactDirLocal[1])));
  const lon = Math.atan2(impactDirLocal[2], impactDirLocal[0]);
  const u = ((lon / (Math.PI * 2)) + 1.5) % 1;
  const v = 0.5 - lat / Math.PI;

  target.craters.push({
    latRad: lat,
    lonRad: lon,
    radiusNorm: craterRadiusNorm,
    depthNorm,
    ageS: 0,
  });
  if (target.craters.length > 48) target.craters.shift();

  // Seismic P/S wave + antipodal volcanism trigger for major impacts (using live simTimeS!)
  if (craterRadiusNorm > 0.045) {
    target.seismicWaves.push({
      originLatRad: lat,
      originLonRad: lon,
      startTimeS: simTimeS,
      speedRadPerS: 0.0025,
      amplitude: Math.min(1, craterRadiusNorm * 2.8),
    });
  }

  const cx = u * grid.width;
  const cy = v * grid.height;
  const radX = Math.max(1.5, craterRadiusNorm * grid.width);
  const radY = Math.max(1.5, craterRadiusNorm * grid.height);

  // Antipodal coordinates
  const antiCx = ((u + 0.5) % 1) * grid.width;
  const antiCy = (1 - v) * grid.height;

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      let dx = Math.abs(x + 0.5 - cx);
      if (dx > grid.width * 0.5) dx = grid.width - dx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx / radX, dy / radY);
      const idx = y * grid.width + x;

      if (d <= 1.25) {
        if (d < 0.72) {
          // Complex crater central peak for large basins
          const centralPeak = craterRadiusNorm > 0.14 && d < 0.2 ? 0.16 * (1 - d / 0.2) : 0;
          grid.elevation[idx] = Math.max(0, grid.elevation[idx] - depthNorm * (1 - d / 0.72) + centralPeak);
          grid.volcanism[idx] = Math.min(1, grid.volcanism[idx] + depthNorm * 1.4);
          grid.temperature[idx] = Math.max(grid.temperature[idx], 1600 * Math.min(1, depthNorm * 2));
          grid.waterDepth[idx] = Math.max(0, grid.waterDepth[idx] - depthNorm * 2);
          grid.iceThickness[idx] = 0;
        } else {
          // Raised crater rim + bright radial ejecta rays
          grid.elevation[idx] = Math.min(1, grid.elevation[idx] + depthNorm * 0.45);
          grid.craters[idx] = Math.min(1, grid.craters[idx] + 0.75);
        }
      }

      // Antipodal flood basalt volcanism on giant impacts
      if (craterRadiusNorm > 0.14) {
        let adx = Math.abs(x + 0.5 - antiCx);
        if (adx > grid.width * 0.5) adx = grid.width - adx;
        const ady = y + 0.5 - antiCy;
        const ad = Math.hypot(adx / (radX * 0.65), ady / (radY * 0.65));
        if (ad < 1) {
          grid.volcanism[idx] = Math.min(1, grid.volcanism[idx] + (1 - ad) * 0.55);
        }
      }
    }
  }
}

/** Resolve pairwise collisions via Leinhardt-Stewart regimes, TDEs, hit-and-run, SPH, & fragmentation. */
export function resolveCollisionPair(
  a: CelestialBody,
  b: CelestialBody,
  simTimeS: number,
  settings: PhysicsSettings,
): CollisionOutcome {
  const debris: DebrisParticle[] = [];
  const shockwaves: ShockwaveEvent[] = [];
  const nebulae: NebulaCloud[] = [];
  const spawnedBodies: CelestialBody[] = [];
  const logs: string[] = [];

  if (!a.alive || !b.alive) return { debris, shockwaves, nebulae, spawnedBodies, logs };

  // Ensure primary is heavier body
  const [primary, secondary] = Math.abs(a.massKg) >= Math.abs(b.massKg) ? [a, b] : [b, a];
  const relPos = vecSub(secondary.pos, primary.pos);
  const relVel = vecSub(secondary.vel, primary.vel);
  const rDist = Math.max(1, vecLen(relPos));
  const vRel = vecLen(relVel);
  const hitDir = vecNorm(relPos);
  const impactPoint = vecAdd(primary.pos, vecScale(hitDir, primary.radiusM));

  // Impact parameter b_imp in [0=head-on .. 1=grazing]
  const sinTheta = vRel > 1e-6 ? vecLen(vecCross(relPos, relVel)) / (rDist * vRel) : 0;
  const impactParam = Math.max(0, Math.min(1, sinTheta));

  // Strangelet conversion!
  if (primary.isStrangeMatter || secondary.isStrangeMatter) {
    primary.isStrangeMatter = true;
    primary.colorHex = "#c084fc";
    primary.massKg += secondary.massKg;
    primary.radiusM = Math.max(1e4, Math.cbrt(primary.massKg / 4e17));
    secondary.alive = false;
    secondary.destroyedAtS = simTimeS;
    logs.push(`${secondary.name} converted into Strange Matter upon touching ${primary.name}!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // Micro-Black Hole punching clean tunnel through a planet if moving fast
  if (secondary.subtype === "micro_bh" && vRel > 2e4) {
    const eaten = primary.massKg * 0.02;
    secondary.massKg += eaten;
    primary.massKg = Math.max(1e12, primary.massKg - eaten);
    primary.impactGlow = Math.min(1, primary.impactGlow + 0.6);
    shockwaves.push({
      id: `bh-punch-${Math.random().toString(36).slice(2, 7)}`,
      pos: impactPoint,
      startTimeS: simTimeS,
      maxRadiusM: primary.radiusM * 2.5,
      durationS: 3,
      colorHex: "#a855f7",
      kind: "impact",
    });
    // Push micro-BH slightly past exit side so it doesn't collide every tick
    secondary.pos = vecAdd(primary.pos, vecScale(vecNorm(relVel), primary.radiusM + secondary.radiusM + 1e5));
    logs.push(`Micro Black Hole punched a relativistic tunnel straight through ${primary.name}!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // Black hole + Black hole GW merger (~5% mass-energy radiated!) OR TDE / absorption
  if (primary.subtype === "black_hole" || primary.subtype === "quasar") {
    if (secondary.subtype === "black_hole" || secondary.subtype === "quasar" || secondary.subtype === "micro_bh") {
      const mTotal = primary.massKg + secondary.massKg;
      const gwRadiated = secondary.subtype === "micro_bh" ? mTotal * 0.005 : mTotal * 0.05;
      primary.vel = [
        (primary.massKg * primary.vel[0] + secondary.massKg * secondary.vel[0]) / Math.max(1, mTotal),
        (primary.massKg * primary.vel[1] + secondary.massKg * secondary.vel[1]) / Math.max(1, mTotal),
        (primary.massKg * primary.vel[2] + secondary.massKg * secondary.vel[2]) / Math.max(1, mTotal),
      ];
      primary.massKg = mTotal - gwRadiated;
      primary.radiusM = (2 * G_SI * primary.massKg) / (C_SI * C_SI);
      secondary.alive = false;
      secondary.destroyedAtS = simTimeS;
      shockwaves.push({
        id: `bbh-gw-${Math.random().toString(36).slice(2, 7)}`,
        pos: [...primary.pos],
        startTimeS: simTimeS,
        maxRadiusM: Math.max(primary.radiusM * 30, rDist * 18),
        durationS: 6,
        realAgeS: 0,
        realDurationS: 5.5,
        colorHex: "#a855f7",
        secondaryColorHex: "#38bdf8",
        hasRing: true,
        kind: "kilonova",
      });
      logs.push(
        `Binary Black Hole Merger! ${(gwRadiated / M_SUN).toFixed(2)} M☉ converted directly into Gravitational Waves!`,
      );
      return { debris, shockwaves, nebulae, spawnedBodies, logs };
    }

    const isStarVictim = secondary.category === "star";
    primary.massKg += Math.max(0, secondary.massKg);
    primary.radiusM = (2 * G_SI * primary.massKg) / (C_SI * C_SI);
    primary.luminosityW += Math.max(1e22, secondary.massKg * (isStarVictim ? 5e4 : 1e2));
    secondary.alive = false;
    secondary.destroyedAtS = simTimeS;

    if (isStarVictim) {
      const swirlCount = 220;
      for (let i = 0; i < swirlCount; i++) {
        const ang = (i / swirlCount) * Math.PI * 2;
        const r = Math.max(primary.radiusM * 4, secondary.radiusM * (0.4 + Math.random() * 1.8));
        const vOrb = Math.sqrt((G_SI * primary.massKg) / r);
        debris.push({
          id: `tde-${i}-${Math.random().toString(36).slice(2, 6)}`,
          pos: [primary.pos[0] + Math.cos(ang) * r, primary.pos[1] + (Math.random() - 0.5) * r * 0.2, primary.pos[2] + Math.sin(ang) * r],
          vel: [primary.vel[0] + Math.sin(ang) * vOrb, primary.vel[1], primary.vel[2] - Math.cos(ang) * vOrb],
          colorHex: i % 2 === 0 ? "#e0f2fe" : "#38bdf8",
          tempK: 28000,
          radiusM: secondary.radiusM * 0.08,
          massKg: secondary.massKg * 0.0005,
          charge: 1,
          hasLifeSpores: false,
          ageS: 0,
          maxAgeS: 1e8,
          kind: "plasma",
        });
      }
    }

    shockwaves.push({
      id: `bh-acc-${Math.random().toString(36).slice(2, 7)}`,
      pos: [...primary.pos],
      startTimeS: simTimeS,
      maxRadiusM: Math.max(primary.radiusM * 14, secondary.radiusM * 6),
      durationS: 4.5,
      realAgeS: 0,
      realDurationS: isStarVictim ? 6.0 : 3.5,
      colorHex: isStarVictim ? "#38bdf8" : "#7b2ff7",
      secondaryColorHex: "#c084fc",
      kind: isStarVictim ? "tde" : "impact",
    });
    logs.push(
      isStarVictim
        ? `Tidal Disruption Event! ${primary.name} shredded ${secondary.name} into a relativistic plasma flare!`
        : `${secondary.name} fell past ${primary.name}'s event horizon.`,
    );
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // White Dwarf Chandrasekhar Accretion Merger -> Type Ia Supernova
  if (
    (primary.subtype === "white_dwarf" || secondary.subtype === "white_dwarf") &&
    primary.massKg + secondary.massKg >= 1.44 * M_SUN
  ) {
    const wd = primary.subtype === "white_dwarf" ? primary : secondary;
    const other = wd === primary ? secondary : primary;
    wd.massKg += other.massKg;
    other.alive = false;
    other.destroyedAtS = simTimeS;
    const sn = triggerSupernova(wd, [], simTimeS, false, "type_ia");
    return {
      debris: sn.debris,
      shockwaves: sn.shockwaves,
      nebulae: sn.nebulae,
      spawnedBodies,
      logs: [sn.summary],
    };
  }

  // Star + Planet / Moon plunge -> Solar CME Prominence Flare
  if (primary.category === "star" && secondary.category !== "star") {
    const totalM = primary.massKg + secondary.massKg;
    primary.massKg = totalM;
    primary.impactGlow = Math.min(1, primary.impactGlow + 0.5);
    secondary.alive = false;
    secondary.destroyedAtS = simTimeS;
    for (let i = 0; i < 120; i++) {
      const spread = vecNorm([
        hitDir[0] + (Math.random() - 0.5) * 0.7,
        hitDir[1] + (Math.random() - 0.5) * 0.7,
        hitDir[2] + (Math.random() - 0.5) * 0.7,
      ]);
      debris.push({
        id: `cme-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: vecAdd(impactPoint, vecScale(spread, primary.radiusM * 0.08)),
        vel: vecAdd(primary.vel, vecScale(spread, Math.max(2e5, vRel * 0.5))),
        colorHex: i % 2 === 0 ? "#fde047" : "#fb923c",
        tempK: 14000,
        radiusM: primary.radiusM * 0.04,
        massKg: secondary.massKg * 0.001,
        charge: 1,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1e8,
        kind: "plasma",
      });
    }
    shockwaves.push({
      id: `cme-sw-${Math.random().toString(36).slice(2, 7)}`,
      pos: impactPoint,
      startTimeS: simTimeS,
      maxRadiusM: primary.radiusM * 4.5,
      durationS: 4,
      realAgeS: 0,
      realDurationS: 4.2,
      colorHex: "#fbbf24",
      secondaryColorHex: "#f97316",
      kind: "cme",
    });
    logs.push(`${secondary.name} plunged into ${primary.name}, erupting a massive Coronal Mass Ejection flare!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // Pure Bounce / Billiard mode (user-selectable in Physics Laws)
  if (settings.collisionMode === "bounce") {
    const m1 = Math.max(1, Math.abs(primary.massKg));
    const m2 = Math.max(1, Math.abs(secondary.massKg));
    const mu = (m1 * m2) / (m1 + m2);
    const vNorm = vecDot(relVel, hitDir);
    if (vNorm < 0) {
      const e = Math.max(0.05, Math.min(1.0, settings.collisionRestitution));
      const impulse = -(1 + e) * mu * vNorm;
      if (!primary.pinned) primary.vel = vecSub(primary.vel, vecScale(hitDir, impulse / m1));
      if (!secondary.pinned) secondary.vel = vecAdd(secondary.vel, vecScale(hitDir, impulse / m2));
    }
    const minSep = (primary.radiusM + secondary.radiusM) * 1.03;
    if (!secondary.pinned) {
      secondary.pos = vecAdd(primary.pos, vecScale(hitDir, minSep));
    } else if (!primary.pinned) {
      primary.pos = vecSub(secondary.pos, vecScale(hitDir, minSep));
    }
    transferImpactAngularMomentum(primary, secondary.massKg, relPos, relVel);
    primary.impactGlow = Math.min(1, primary.impactGlow + 0.15);
    secondary.impactGlow = Math.min(1, secondary.impactGlow + 0.15);
    shockwaves.push({
      id: `bnc-${Math.random().toString(36).slice(2, 7)}`,
      pos: impactPoint,
      startTimeS: simTimeS,
      maxRadiusM: (primary.radiusM + secondary.radiusM) * 1.6,
      durationS: 1.5,
      colorHex: "#38bdf8",
      kind: "impact",
    });
    logs.push(`Elastic bounce (e=${settings.collisionRestitution.toFixed(2)}): ${secondary.name} rebounded off ${primary.name}.`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // Stellar + Stellar merger -> hotter Blue Straggler / Mass-Luminosity recalibration
  if (primary.category === "star" && secondary.category === "star") {
    const totalM = primary.massKg + secondary.massKg;
    primary.vel = [
      (primary.massKg * primary.vel[0] + secondary.massKg * secondary.vel[0]) / totalM,
      (primary.massKg * primary.vel[1] + secondary.massKg * secondary.vel[1]) / totalM,
      (primary.massKg * primary.vel[2] + secondary.massKg * secondary.vel[2]) / totalM,
    ];
    primary.massKg = totalM;
    updateStellarPropertiesFromMass(primary);
    secondary.alive = false;
    secondary.destroyedAtS = simTimeS;
    for (let i = 0; i < 160; i++) {
      const ang = (i / 160) * Math.PI * 2;
      const spread = [Math.cos(ang), (Math.random() - 0.5) * 0.5, Math.sin(ang)] as Vec3;
      const dir = vecNorm(spread);
      debris.push({
        id: `star-m-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: vecAdd(primary.pos, vecScale(dir, primary.radiusM * 1.15)),
        vel: vecAdd(primary.vel, vecScale(dir, Math.max(vRel * 0.4, 2e5))),
        colorHex: primary.colorHex,
        tempK: primary.temperatureK,
        radiusM: primary.radiusM * 0.05,
        massKg: totalM * 1e-5,
        charge: 1,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1e8,
        kind: "plasma",
      });
    }
    shockwaves.push({
      id: `star-sw-${Math.random().toString(36).slice(2, 7)}`,
      pos: [...primary.pos],
      startTimeS: simTimeS,
      maxRadiusM: primary.radiusM * 8,
      durationS: 4,
      colorHex: kelvinToHex(primary.temperatureK),
      kind: "supernova",
    });
    logs.push(`Stellar merger! ${secondary.name} + ${primary.name} formed a ${primary.spectralClass} star!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // Atmospheric airburst check for small meteoroids hitting thick atmosphere (sub-5 km)
  const massRatio = Math.abs(secondary.massKg) / Math.max(1, Math.abs(primary.massKg));
  if (
    massRatio < 1e-8 &&
    secondary.radiusM < 5e3 &&
    primary.climate.surfacePressurePa > 4e4 &&
    vRel > 8000
  ) {
    secondary.alive = false;
    secondary.destroyedAtS = simTimeS;
    shockwaves.push({
      id: `airburst-${Math.random().toString(36).slice(2, 7)}`,
      pos: impactPoint,
      startTimeS: simTimeS,
      maxRadiusM: primary.radiusM * 0.45,
      durationS: 2.2,
      colorHex: "#fbbf24",
      kind: "airburst",
    });
    logs.push(`${secondary.name} suffered a Chelyabinsk-style atmospheric airburst over ${primary.name}!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // Gas Giant + Small Impactor (Shoemaker-Levy 9 atmospheric plume)
  if ((primary.subtype === "gas_giant" || primary.subtype === "ice_giant") && massRatio < 0.01) {
    const totalM = primary.massKg + secondary.massKg;
    primary.vel = [
      (primary.massKg * primary.vel[0] + secondary.massKg * secondary.vel[0]) / totalM,
      (primary.massKg * primary.vel[1] + secondary.massKg * secondary.vel[1]) / totalM,
      (primary.massKg * primary.vel[2] + secondary.massKg * secondary.vel[2]) / totalM,
    ];
    primary.massKg = totalM;
    primary.impactGlow = Math.min(1, primary.impactGlow + 0.35);
    stampCraterOnSurface(primary, hitDir, 0.08, 0.25, simTimeS);
    secondary.alive = false;
    secondary.destroyedAtS = simTimeS;
    for (let i = 0; i < 65; i++) {
      const jet = vecNorm([hitDir[0] + (Math.random() - 0.5) * 0.5, hitDir[1] + (Math.random() - 0.5) * 0.5, hitDir[2] + (Math.random() - 0.5) * 0.5]);
      debris.push({
        id: `sl9-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: vecAdd(impactPoint, vecScale(jet, primary.radiusM * 0.06)),
        vel: vecAdd(primary.vel, vecScale(jet, vRel * 0.25)),
        colorHex: "#fb923c",
        tempK: 2800,
        radiusM: primary.radiusM * 0.015,
        massKg: secondary.massKg * 0.002,
        charge: 0,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 4e7,
        kind: "gas",
      });
    }
    shockwaves.push({
      id: `sl9-sw-${Math.random().toString(36).slice(2, 7)}`,
      pos: impactPoint,
      startTimeS: simTimeS,
      maxRadiusM: primary.radiusM * 0.9,
      durationS: 2.5,
      colorHex: "#f59e0b",
      kind: "airburst",
    });
    logs.push(`${secondary.name} exploded in ${primary.name}'s upper cloud deck, leaving a dark atmospheric scar!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // Leinhardt-Stewart impact scaling: specific energy Q vs catastrophic disruption Q_RD*
  const totalM = Math.max(1, primary.massKg + secondary.massKg);
  const mu = (primary.massKg * secondary.massKg) / totalM;
  const qSpec = (0.5 * mu * vRel * vRel) / totalM;
  const sumR = Math.max(1, primary.radiusM + secondary.radiusM);
  const vEscMutual = Math.sqrt((2 * G_SI * totalM) / sumR);
  const isIcy = primary.composition.water > 0.25 || secondary.composition.water > 0.25;
  const qRD = 1.8 * ((3 * G_SI * totalM) / (5 * sumR)) * (1 + impactParam * impactParam) * (isIcy ? 0.68 : 1.0);
  const qRatio = qSpec / Math.max(1, qRD);

  // Kinetic energy in CoM frame
  const keJ = 0.5 * mu * vRel * vRel;
  const mergedVel: Vec3 = [
    (primary.massKg * primary.vel[0] + secondary.massKg * secondary.vel[0]) / totalM,
    (primary.massKg * primary.vel[1] + secondary.massKg * secondary.vel[1]) / totalM,
    (primary.massKg * primary.vel[2] + secondary.massKg * secondary.vel[2]) / totalM,
  ];
  const carriesLife = primary.biosphere.active || secondary.biosphere.active;

  // HIT-AND-RUN GRAZING REGIME (Both worlds survive; outer mantle stripped into glowing debris bridge!)
  if (
    settings.collisionMode === "realistic" &&
    impactParam > 0.58 &&
    vRel > vEscMutual * 1.25 &&
    massRatio > 0.04 &&
    qRatio < 1.6
  ) {
    const strippedMass = secondary.massKg * 0.14;
    secondary.massKg = Math.max(1e12, secondary.massKg - strippedMass);
    primary.massKg += strippedMass * 0.35;
    secondary.composition.iron = Math.min(0.92, secondary.composition.iron + 0.12);
    secondary.composition.silicate = Math.max(0.05, secondary.composition.silicate - 0.12);

    // Partial grazing deflection + spin transfer
    const tangent = vecNorm(vecSub(relVel, vecScale(hitDir, vecDot(relVel, hitDir))));
    const deflect = vecAdd(vecScale(hitDir, 0.22 * vRel), vecScale(tangent, 0.78 * vRel));
    if (!secondary.pinned) secondary.vel = vecAdd(primary.vel, deflect);
    if (!secondary.pinned) secondary.pos = vecAdd(primary.pos, vecScale(hitDir, (primary.radiusM + secondary.radiusM) * 1.07));
    transferImpactAngularMomentum(primary, strippedMass, relPos, relVel);
    transferImpactAngularMomentum(secondary, strippedMass, vecScale(relPos, -1), vecScale(relVel, -1));

    primary.impactGlow = Math.min(1, primary.impactGlow + 0.45);
    secondary.impactGlow = Math.min(1, secondary.impactGlow + 0.65);
    stampCraterOnSurface(primary, hitDir, 0.2, 0.3, simTimeS);

    for (let i = 0; i < 160; i++) {
      const f = i / 160;
      const bridgePos = vecAdd(primary.pos, vecScale(hitDir, primary.radiusM + secondary.radiusM * f));
      const spread: Vec3 = [(Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5];
      debris.push({
        id: `hr-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: bridgePos,
        vel: vecAdd(mergedVel, vecScale(vecAdd(tangent, spread), vRel * (0.35 + f * 0.45))),
        colorHex: i % 2 === 0 ? "#fde047" : "#fb923c",
        tempK: 2400,
        radiusM: Math.max(1e4, secondary.radiusM * 0.06),
        massKg: (strippedMass * 0.65) / 160,
        charge: 0,
        hasLifeSpores: carriesLife && i % 5 === 0,
        ageS: 0,
        maxAgeS: 5e8,
        kind: "magma",
      });
    }
    shockwaves.push({
      id: `hr-sw-${Math.random().toString(36).slice(2, 7)}`,
      pos: impactPoint,
      startTimeS: simTimeS,
      maxRadiusM: sumR * 3,
      durationS: 3.5,
      colorHex: "#fb923c",
      kind: "impact",
    });
    logs.push(`Hit-and-Run grazing collision! ${secondary.name} tore across ${primary.name}, stripping mantle into a hot debris bridge!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // SUPER-CATASTROPHIC FRAGMENTATION REGIME -> Spawns 4-6 real gravitational remnants + magma cloud
  const forceShatter =
    (settings.collisionMode === "fragment" && vRel > 0.75 * vEscMutual) ||
    (settings.collisionMode === "realistic" && qRatio > 1.85);

  if (forceShatter && !primary.pinned && primary.category !== "star") {
    primary.alive = false;
    primary.destroyedAtS = simTimeS;
    secondary.alive = false;
    secondary.destroyedAtS = simTimeS;

    const remCount = 6;
    const remnantMassTotal = totalM * 0.56;
    const debrisMassTotal = totalM * 0.44;
    const basis = buildImpactBasis(hitDir, relVel);

    for (let i = 0; i < remCount; i++) {
      const ang = (i / remCount) * Math.PI * 2 + Math.random() * 0.4;
      const outDir = vecNorm([
        basis.t1[0] * Math.cos(ang) + basis.t2[0] * Math.sin(ang) + basis.n[0] * ((Math.random() - 0.5) * 0.65),
        basis.t1[1] * Math.cos(ang) + basis.t2[1] * Math.sin(ang) + basis.n[1] * ((Math.random() - 0.5) * 0.65),
        basis.t1[2] * Math.cos(ang) + basis.t2[2] * Math.sin(ang) + basis.n[2] * ((Math.random() - 0.5) * 0.65),
      ]);
      const fracM = i === 0 ? remnantMassTotal * 0.40 : (remnantMassTotal * 0.60) / (remCount - 1);
      const fracR = Math.max(2e4, Math.cbrt((3 * fracM) / (4 * Math.PI * (i === 0 ? 7200 : 3200))));
      const dispSpeed = Math.max(vEscMutual * 0.85, vRel * 0.32) * (0.65 + Math.random() * 0.72);
      spawnedBodies.push(
        createBody({
          name: i === 0 ? `${primary.name} Core Remnant` : `${primary.name} Frag-${i}`,
          category: fracM > 5e21 ? "dwarf" : "asteroid",
          subtype: i === 0 ? "terrestrial" : "irregular_asteroid",
          massKg: fracM,
          radiusM: fracR,
          pos: vecAdd(impactPoint, vecScale(outDir, sumR * (0.75 + i * 0.14))),
          vel: vecAdd(mergedVel, vecScale(outDir, dispSpeed)),
          temperatureK: i === 0 ? 2900 : 2100,
          colorHex: i === 0 ? "#fef3c7" : "#fb923c",
          impactGlow: 0.95,
          composition: i === 0 ? { iron: 0.88, silicate: 0.12 } : undefined,
        }),
      );
    }

    // Stratified interior disruption: 90 slow molten iron core chunks + 230 streaking mantle magma + 100 vaporized crust clouds
    for (let i = 0; i < 420; i++) {
      const theta = Math.acos(2 * Math.random() - 1);
      const phi = Math.random() * Math.PI * 2;
      const dir = vecNorm([Math.sin(theta) * Math.cos(phi), Math.cos(theta) * 0.62, Math.sin(theta) * Math.sin(phi)]);
      if (i < 90) {
        const spd = Math.max(vEscMutual * 0.45, vRel * 0.25) * (0.5 + Math.random() * 0.7);
        debris.push({
          id: `cat-core-${i}-${Math.random().toString(36).slice(2, 6)}`,
          pos: vecAdd(impactPoint, vecScale(dir, sumR * (0.18 + Math.random() * 0.45))),
          vel: vecAdd(mergedVel, vecScale(dir, spd)),
          colorHex: "#fef08a",
          tempK: 3400,
          radiusM: Math.max(1e4, primary.radiusM * 0.08),
          massKg: (debrisMassTotal * 0.35) / 90,
          charge: 0,
          hasLifeSpores: false,
          ageS: 0,
          maxAgeS: 9e8,
          kind: "magma",
          visualSize: 1.5,
          streakScale: 1.1,
        });
      } else if (i < 320) {
        const spd = Math.max(vEscMutual * 0.95, vRel * 0.58) * (0.65 + Math.random() * 1.1);
        debris.push({
          id: `cat-man-${i}-${Math.random().toString(36).slice(2, 6)}`,
          pos: vecAdd(impactPoint, vecScale(dir, sumR * (0.35 + Math.random() * 0.8))),
          vel: vecAdd(mergedVel, vecScale(dir, spd)),
          colorHex: i % 3 === 0 ? "#fde047" : i % 3 === 1 ? "#fb923c" : "#ea580c",
          tempK: 2600,
          radiusM: Math.max(1e4, primary.radiusM * 0.055),
          massKg: (debrisMassTotal * 0.5) / 230,
          charge: 0,
          hasLifeSpores: carriesLife && i % 5 === 0,
          ageS: 0,
          maxAgeS: 8e8,
          kind: "magma",
          visualSize: 1.05,
          streakScale: 1.7,
        });
      } else {
        const spd = Math.max(vEscMutual * 1.25, vRel * 0.72) * (0.7 + Math.random() * 0.9);
        debris.push({
          id: `cat-vap-${i}-${Math.random().toString(36).slice(2, 6)}`,
          pos: vecAdd(impactPoint, vecScale(dir, sumR * (0.55 + Math.random() * 1.0))),
          vel: vecAdd(mergedVel, vecScale(dir, spd)),
          colorHex: i % 2 === 0 ? "#fb923c" : "#fca5a5",
          tempK: 1900,
          radiusM: Math.max(2e4, primary.radiusM * 0.14),
          massKg: (debrisMassTotal * 0.15) / 100,
          charge: 0.5,
          hasLifeSpores: false,
          ageS: 0,
          maxAgeS: 3e8,
          kind: "nebula",
          visualSize: 2.6 + Math.random() * 1.6,
        });
      }
    }

    nebulae.push({
      id: `imp-vap-${Math.random().toString(36).slice(2, 7)}`,
      name: `${primary.name} Vapor Cloud`,
      pos: [...impactPoint],
      vel: [...mergedVel],
      radiusM: sumR * 1.4,
      maxRadiusM: sumR * 9.5,
      expansionSpeedMs: Math.max(vEscMutual * 0.9, vRel * 0.45),
      ageS: 0,
      realAgeS: 0,
      style: "impact_vapor",
      primaryHex: "#fef08a",
      secondaryHex: "#fb923c",
      tertiaryHex: "#dc2626",
      axis: basis.n,
      density: 0.85,
      seed: Math.random() * 100,
    });

    shockwaves.push({
      id: `cat-sw-${Math.random().toString(36).slice(2, 7)}`,
      pos: impactPoint,
      startTimeS: simTimeS,
      maxRadiusM: sumR * 7.5,
      durationS: 5,
      realAgeS: 0,
      realDurationS: 5.5,
      colorHex: "#f43f5e",
      secondaryColorHex: "#fde047",
      hasRing: true,
      kind: "impact",
    });
    logs.push(`Catastrophic disruption! ${secondary.name} shattered ${primary.name} into ${remCount} gravitational remnants, stratified magma streamers & a silicate-vapor cloud!`);
    return { debris, shockwaves, nebulae, spawnedBodies, logs };
  }

  // MERGER / GIANT SPH IMPACT REGIMES
  const specificHeat = 1100;
  const deltaT = Math.min(9000, (keJ * 0.35) / (totalM * specificHeat));
  primary.climate.meanTempK += deltaT;
  primary.temperatureK = primary.climate.meanTempK;
  primary.impactGlow = Math.min(1, primary.impactGlow + Math.min(1, qRatio * 1.6 + 0.25));

  if (primary.climate.oceanCoverage > 0.05 && deltaT > 35) {
    primary.climate.cloudCoverage = Math.min(0.99, primary.climate.cloudCoverage + 0.35);
    logs.push(`Hypervelocity impact triggered megatsunamis & flash-boiled ${primary.name}'s oceans!`);
  }

  // Stamp body-fixed procedural crater
  const craterNorm = Math.max(0.05, Math.min(0.45, Math.cbrt(massRatio) * 1.4));
  stampCraterOnSurface(primary, hitDir, craterNorm, Math.min(0.6, craterNorm * 1.5), simTimeS);

  // Mantle stripping on energetic collisions
  if (massRatio > 0.04 && qRatio > 0.2) {
    primary.composition.iron = Math.min(0.9, primary.composition.iron + 0.14);
    primary.composition.silicate = Math.max(0.08, primary.composition.silicate - 0.12);
    logs.push(`Mantle-stripping collision enriched ${primary.name}'s metallic core fraction.`);
  }

  // Physically-Based Orthonormal Impact Frame + Multi-Population Ejecta Curtain
  const isSphGiant = settings.enableSphImpacts && massRatio > 0.015;
  const roche = computeRocheLimit(primary, secondary);
  const basis = buildImpactBasis(hitDir, relVel);
  const vEscPrim = Math.sqrt((2 * G_SI * primary.massKg) / Math.max(1, primary.radiusM));
  const orbTangent = basis.downrange;

  // Population 1: Exact 45° Maxwell Z-Model Excavation Curtain Cone
  const coneCount = isSphGiant ? 240 : Math.min(180, Math.max(80, Math.floor(80 + qRatio * 180)));
  for (let i = 0; i < coneCount; i++) {
    const phi = Math.random() * Math.PI * 2;
    const coneAngleRad = ((42 + (Math.random() - 0.5) * 8) * Math.PI) / 180;
    const radialNorm = Math.pow(Math.random(), 0.75); // 0=inner blazing jet, 1=outer slower rocky rim
    const ca = Math.cos(coneAngleRad);
    const sa = Math.sin(coneAngleRad);
    const ejDir = vecNorm([
      basis.n[0] * ca + (basis.t1[0] * Math.cos(phi) + basis.t2[0] * Math.sin(phi)) * sa,
      basis.n[1] * ca + (basis.t1[1] * Math.cos(phi) + basis.t2[1] * Math.sin(phi)) * sa,
      basis.n[2] * ca + (basis.t1[2] * Math.cos(phi) + basis.t2[2] * Math.sin(phi)) * sa,
    ]);
    const launchSpeed = vEscPrim * (1.28 - radialNorm * 0.85) * (isSphGiant ? 1.0 : 0.9);
    const tempK = Math.round(3800 - radialNorm * 2400);
    const colorHex = radialNorm < 0.25 ? "#fef9c3" : radialNorm < 0.62 ? "#fb923c" : "#c2410c";
    const startOffset = vecAdd(
      vecScale(ejDir, primary.radiusM * (0.12 + radialNorm * 0.28)),
      vecScale(vecAdd(vecScale(basis.t1, Math.cos(phi)), vecScale(basis.t2, Math.sin(phi))), primary.radiusM * 0.08 * radialNorm),
    );
    debris.push({
      id: `cone-${i}-${Math.random().toString(36).slice(2, 6)}`,
      pos: vecAdd(impactPoint, startOffset),
      vel: vecAdd(mergedVel, vecScale(ejDir, launchSpeed)),
      colorHex,
      tempK,
      radiusM: Math.max(1e4, secondary.radiusM * 0.06),
      massKg: Math.max(1e12, (secondary.massKg * 0.06) / coneCount),
      charge: 0,
      hasLifeSpores: carriesLife && i % 6 === 0,
      ageS: 0,
      maxAgeS: isSphGiant ? 1.2e9 : 8e7,
      kind: "magma",
      visualSize: radialNorm < 0.3 ? 1.15 : 0.85,
      streakScale: radialNorm < 0.35 ? 1.9 : 1.0,
    });
  }

  // Population 2: Oblique Downrange Shear Plume & Sweeping Spiral Tidal Arm (Theia-style)
  if (impactParam > 0.14 && massRatio > 0.004) {
    const armCount = isSphGiant ? 210 : 120;
    for (let i = 0; i < armCount; i++) {
      const f = i / armCount;
      const spreadB = (Math.random() - 0.5) * 0.38;
      const spreadN = 0.08 + Math.random() * 0.34;
      const dir = vecNorm([
        basis.downrange[0] * 0.88 + basis.n[0] * spreadN + basis.binormal[0] * spreadB,
        basis.downrange[1] * 0.88 + basis.n[1] * spreadN + basis.binormal[1] * spreadB,
        basis.downrange[2] * 0.88 + basis.n[2] * spreadN + basis.binormal[2] * spreadB,
      ]);
      const armSpeed = vEscPrim * (0.58 + f * 0.52);
      debris.push({
        id: `arm-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: vecAdd(impactPoint, vecScale(dir, primary.radiusM * (0.25 + f * 0.85))),
        vel: vecAdd(mergedVel, vecScale(dir, armSpeed)),
        colorHex: i % 3 === 0 ? "#fde047" : i % 3 === 1 ? "#fb923c" : "#f97316",
        tempK: Math.round(2800 - f * 850),
        radiusM: Math.max(1e4, secondary.radiusM * 0.08),
        massKg: Math.max(1e12, (secondary.massKg * 0.08) / armCount),
        charge: 0,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1.5e9,
        kind: "magma",
        visualSize: 1.0 + (1 - f) * 0.45,
        streakScale: 1.65,
      });
    }
  }

  // Population 3: Billowing Silicate-Vapor Plume + Persistent 3D impact_vapor Nebula
  const vapCount = isSphGiant ? 110 : 60;
  for (let i = 0; i < vapCount; i++) {
    const theta = Math.random() * Math.PI * 0.65;
    const phi = Math.random() * Math.PI * 2;
    const dir = vecNorm([
      basis.n[0] * Math.cos(theta) + (basis.t1[0] * Math.cos(phi) + basis.t2[0] * Math.sin(phi)) * Math.sin(theta),
      basis.n[1] * Math.cos(theta) + (basis.t1[1] * Math.cos(phi) + basis.t2[1] * Math.sin(phi)) * Math.sin(theta),
      basis.n[2] * Math.cos(theta) + (basis.t1[2] * Math.cos(phi) + basis.t2[2] * Math.sin(phi)) * Math.sin(theta),
    ]);
    debris.push({
      id: `vap-${i}-${Math.random().toString(36).slice(2, 6)}`,
      pos: vecAdd(impactPoint, vecScale(dir, primary.radiusM * (0.15 + Math.random() * 0.65))),
      vel: vecAdd(mergedVel, vecScale(dir, vEscPrim * (0.28 + Math.random() * 0.42))),
      colorHex: i % 2 === 0 ? "#fed7aa" : "#fb923c",
      tempK: 1750,
      radiusM: Math.max(2e4, primary.radiusM * 0.16),
      massKg: Math.max(1e10, (secondary.massKg * 0.004) / vapCount),
      charge: 0,
      hasLifeSpores: false,
      ageS: 0,
      maxAgeS: 4e8,
      kind: "nebula",
      visualSize: 2.2 + Math.random() * 2.0,
    });
  }
  if (massRatio > 0.012) {
    nebulae.push({
      id: `imp-neb-${Math.random().toString(36).slice(2, 7)}`,
      name: `${primary.name} Silicate Vapor Plume`,
      pos: [...impactPoint],
      vel: [...mergedVel],
      radiusM: sumR * 1.15,
      maxRadiusM: sumR * 6.8,
      expansionSpeedMs: vEscPrim * 0.55,
      ageS: 0,
      realAgeS: 0,
      style: "impact_vapor",
      primaryHex: "#fef08a",
      secondaryHex: "#fb923c",
      tertiaryHex: "#b91c1c",
      axis: basis.n,
      density: 0.78,
      seed: Math.random() * 100,
    });
  }

  // Population 4: Antipodal Shock-Convergence Eruption on energetic impacts
  if (qRatio > 0.12) {
    const antiPos = vecSub(primary.pos, vecScale(basis.n, primary.radiusM));
    shockwaves.push({
      id: `anti-sw-${Math.random().toString(36).slice(2, 7)}`,
      pos: antiPos,
      startTimeS: simTimeS,
      maxRadiusM: primary.radiusM * 2.2,
      durationS: 3.0,
      realAgeS: 0,
      realDurationS: 3.4,
      colorHex: "#f97316",
      secondaryColorHex: "#fef08a",
      kind: "impact",
    });
    for (let i = 0; i < 40; i++) {
      const sp = vecNorm([
        -basis.n[0] + (Math.random() - 0.5) * 0.65,
        -basis.n[1] + (Math.random() - 0.5) * 0.65,
        -basis.n[2] + (Math.random() - 0.5) * 0.65,
      ]);
      debris.push({
        id: `anti-ej-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: antiPos,
        vel: vecAdd(mergedVel, vecScale(sp, vEscPrim * (0.4 + Math.random() * 0.45))),
        colorHex: "#fde047",
        tempK: 2200,
        radiusM: primary.radiusM * 0.04,
        massKg: Math.max(1e12, (secondary.massKg * 0.005) / 40),
        charge: 0,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1e8,
        kind: "magma",
        streakScale: 1.4,
      });
    }
  }

  // Ring-to-Moon coalescence for oblique SPH giant impacts (Theia-style)
  if (isSphGiant && impactParam >= 0.22 && impactParam <= 0.72 && qRatio < 1.35 && secondary.massKg > 1e21) {
    const moonDist = Math.max(roche * 1.35, primary.radiusM * 3.8);
    const moonM = secondary.massKg * 0.22;
    const moonR = Math.max(2e5, secondary.radiusM * 0.55);
    const vOrb = Math.sqrt((G_SI * primary.massKg) / moonDist);
    spawnedBodies.push(
      createBody({
        name: `${primary.name} Coalesced Moon`,
        category: "moon",
        subtype: "terrestrial",
        massKg: moonM,
        radiusM: moonR,
        pos: vecAdd(primary.pos, vecScale(hitDir, moonDist)),
        vel: vecAdd(mergedVel, vecScale(orbTangent, vOrb)),
        temperatureK: 1750,
        colorHex: "#d97746",
        impactGlow: 0.85,
        parentId: primary.id,
      }),
    );
    primary.rings = {
      innerRadiusM: primary.radiusM * 1.35,
      outerRadiusM: Math.min(roche * 1.25, primary.radiusM * 2.9),
      colorHex: "#fb923c",
      opacity: 0.65,
      tiltDeg: 0,
      gaps: [0.55],
      particleCount: 900,
    };
    logs.push(`SPH Giant Impact formed a glowing debris ring & coalesced a new moon outside the Roche limit!`);
  }

  shockwaves.push({
    id: `imp-${Math.random().toString(36).slice(2, 7)}`,
    pos: impactPoint,
    startTimeS: simTimeS,
    maxRadiusM: Math.max(primary.radiusM * 3.8, secondary.radiusM * 9),
    durationS: 3.8,
    realAgeS: 0,
    realDurationS: 4.5,
    colorHex: "#fb923c",
    secondaryColorHex: "#fde047",
    hasRing: true,
    kind: "impact",
  });

  // Composition-aware merged body + angular momentum spin transfer
  primary.radiusM = computeMergedRadiusM(primary, secondary, totalM);
  primary.massKg = totalM;
  primary.vel = mergedVel;
  transferImpactAngularMomentum(primary, secondary.massKg, relPos, relVel);
  secondary.alive = false;
  secondary.destroyedAtS = simTimeS;
  logs.push(`${secondary.name} merged with ${primary.name} (${(keJ / 1e24).toFixed(2)} YJ impact energy).`);

  return { debris, shockwaves, nebulae, spawnedBodies, logs };
}

/** Peel glowing rock/ice/magma tidal streams from L1/L2 Lagrange bulges before Roche disruption. */
export function emitPreImpactTidalStream(
  body: CelestialBody,
  primary: CelestialBody,
  simTimeS: number,
): DebrisParticle[] {
  const dirToParent = vecNorm(vecSub(primary.pos, body.pos));
  const vOrb = vecLen(vecSub(body.vel, primary.vel));
  const pullSpeed = Math.max(600, vOrb * 0.14);
  const out: DebrisParticle[] = [];
  const isIcy = body.composition.water > 0.2 || body.subtype === "icy_moon";
  for (let side = -1; side <= 1; side += 2) {
    const start = vecAdd(body.pos, vecScale(dirToParent, side * body.radiusM * 1.05));
    const spread: Vec3 = [(Math.random() - 0.5) * 0.28, (Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.28];
    const dir = vecNorm(vecAdd(vecScale(dirToParent, side), spread));
    out.push({
      id: `tidal-${simTimeS.toFixed(0)}-${Math.random().toString(36).slice(2, 6)}`,
      pos: start,
      vel: vecAdd(body.vel, vecScale(dir, pullSpeed * (0.8 + Math.random() * 0.5))),
      colorHex: isIcy ? "#bae6fd" : side > 0 ? "#fb923c" : "#cbd5e1",
      tempK: isIcy ? 140 : 1200,
      radiusM: Math.max(1e4, body.radiusM * 0.05),
      massKg: Math.max(1e12, body.massKg * 1e-6),
      charge: isIcy ? 0.2 : 0,
      hasLifeSpores: false,
      ageS: 0,
      maxAgeS: 6e7,
      kind: isIcy ? "ice" : side > 0 ? "magma" : "rock",
      visualSize: 0.9,
      streakScale: isIcy ? 0 : 1.1,
    });
  }
  return out;
}

/** Check tidal disruption when a secondary crosses inside primary's Roche limit. */
export function shatterByTidalOrSpin(
  body: CelestialBody,
  primary: CelestialBody | null,
  reason: "roche" | "spin",
  simTimeS: number,
): { debris: DebrisParticle[]; log: string } {
  const debris: DebrisParticle[] = [];
  const count = 90;
  const vEsc = Math.sqrt((2 * G_SI * Math.abs(body.massKg)) / Math.max(1, body.radiusM));

  for (let i = 0; i < count; i++) {
    const theta = Math.acos(2 * Math.random() - 1);
    const phi = Math.random() * Math.PI * 2;
    const dir: [number, number, number] = [
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta) * 0.25,
      Math.sin(theta) * Math.sin(phi),
    ];
    const unit = vecNorm(dir);
    const offset = vecScale(unit, body.radiusM * (0.4 + Math.random() * 1.4));
    const speed = reason === "spin" ? vEsc * 1.25 : vEsc * 0.45;
    debris.push({
      id: `frag-${i}-${Math.random().toString(36).slice(2, 6)}`,
      pos: vecAdd(body.pos, offset),
      vel: vecAdd(body.vel, vecScale(unit, speed)),
      colorHex: body.subtype === "icy_moon" || body.subtype === "comet" ? "#bae6fd" : body.colorHex,
      tempK: body.temperatureK,
      radiusM: body.radiusM * 0.11,
      massKg: body.massKg / count,
      charge: body.subtype === "icy_moon" ? 0.5 : 0,
      hasLifeSpores: body.biosphere.active && i % 5 === 0,
      ageS: 0,
      maxAgeS: 2e8,
      kind: body.subtype === "icy_moon" || body.subtype === "comet" ? "ice" : "rock",
    });
  }

  if (primary && reason === "roche") {
    const d = vecLen(vecSub(body.pos, primary.pos));
    primary.rings = {
      innerRadiusM: Math.max(primary.radiusM * 1.2, d * 0.78),
      outerRadiusM: d * 1.22,
      colorHex: body.subtype === "icy_moon" ? "#bae6fd" : "#cbd5e1",
      opacity: 0.72,
      tiltDeg: 0,
      gaps: [0.48],
      particleCount: 1100,
    };
  }

  body.alive = false;
  body.destroyedAtS = simTimeS;
  const log =
    reason === "roche"
      ? `${body.name} crossed ${primary?.name ?? "parent"}'s Roche limit and disintegrated into a ring!`
      : `${body.name} spun past its breakup limit and fragmented into debris!`;
  return { debris, log };
}

/** Check lithopanspermia: if spore-bearing debris passes near a habitable world, seed life! */
export function checkPanspermiaCapture(
  particle: DebrisParticle,
  bodies: CelestialBody[],
  onSeeded: (world: CelestialBody) => void,
): boolean {
  if (!particle.hasLifeSpores) return false;
  for (const world of bodies) {
    if (!world.alive || world.biosphere.active) continue;
    if (world.category !== "planet" && world.category !== "moon") continue;
    const dist = vecLen(vecSub(particle.pos, world.pos));
    if (dist < world.radiusM * 1.35 && world.biosphere.habitabilityIndex > 0.38) {
      seedLifeOnBody(world, "carbon_water");
      onSeeded(world);
      return true;
    }
  }
  return false;
}

/** Execute one of the Destruction & Exotic Weapon tools on a target body. */
export function applyWeaponAction(
  target: CelestialBody,
  kind: WeaponKind,
  yieldScale: number,
  simTimeS: number,
): { debris: DebrisParticle[]; shockwaves: ShockwaveEvent[]; nebulae: NebulaCloud[]; spawned?: CelestialBody; log: string } {
  const debris: DebrisParticle[] = [];
  const shockwaves: ShockwaveEvent[] = [];
  const nebulae: NebulaCloud[] = [];

  if (kind === "force_spin") {
    target.rotPeriodS = Math.max(120, Math.abs(target.rotPeriodS) * 0.15);
    target.oblateness = Math.min(0.45, target.oblateness + 0.15);
    const breakPeriod = 2 * Math.PI * Math.sqrt(Math.pow(target.radiusM, 3) / Math.max(1, G_SI * Math.abs(target.massKg)));
    if (Math.abs(target.rotPeriodS) < breakPeriod * 1.05) {
      const frag = shatterByTidalOrSpin(target, null, "spin", simTimeS);
      return { debris: frag.debris, shockwaves, nebulae, log: frag.log };
    }
    return { debris, shockwaves, nebulae, log: `Accelerated ${target.name}'s spin to ${(target.rotPeriodS / 3600).toFixed(2)} hr.` };
  }

  if (kind === "strangelet") {
    target.isStrangeMatter = true;
    target.colorHex = "#c084fc";
    target.radiusM = Math.max(1e4, target.radiusM * 0.08);
    target.impactGlow = 1;
    shockwaves.push({
      id: `strange-${Math.random().toString(36).slice(2, 7)}`,
      pos: [...target.pos],
      startTimeS: simTimeS,
      maxRadiusM: target.radiusM * 18,
      durationS: 3.5,
      colorHex: "#c084fc",
      kind: "impact",
    });
    return { debris, shockwaves, nebulae, log: `Strangelet seed converted ${target.name} into ultra-dense Strange Matter!` };
  }

  if (kind === "micro_bh") {
    const bh = createBody({
      name: `Micro-BH (${target.name})`,
      category: "compact",
      subtype: "micro_bh",
      massKg: Math.max(1e15, M_EARTH * 0.02 * yieldScale),
      radiusM: Math.max(2e4, R_EARTH * 0.05),
      pos: [...target.pos],
      vel: [...target.vel],
      temperatureK: 1.5e8,
      luminosityW: 1e24,
    });
    target.impactGlow = 1;
    return { debris, shockwaves, nebulae, spawned: bh, log: `Injected a Micro Black Hole into ${target.name}!` };
  }

  if (kind === "vaporize") {
    for (let i = 0; i < 180; i++) {
      const theta = Math.acos(2 * Math.random() - 1);
      const phi = Math.random() * Math.PI * 2;
      const dir: [number, number, number] = [
        Math.sin(theta) * Math.cos(phi),
        Math.cos(theta),
        Math.sin(theta) * Math.sin(phi),
      ];
      const isNeb = i >= 110;
      debris.push({
        id: `vap-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: vecAdd(target.pos, vecScale(dir, target.radiusM * 0.8)),
        vel: vecAdd(target.vel, vecScale(dir, (isNeb ? 6500 : 12000) * yieldScale)),
        colorHex: isNeb ? "#38bdf8" : "#a5f3fc",
        tempK: 6500,
        radiusM: target.radiusM * 0.16,
        massKg: target.massKg / 180,
        charge: 1,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1e8,
        kind: isNeb ? "nebula" : "plasma",
        visualSize: isNeb ? 3.2 : 1.0,
        streakScale: isNeb ? 0 : 1.5,
      });
    }
    nebulae.push({
      id: `vap-neb-${Math.random().toString(36).slice(2, 7)}`,
      name: `${target.name} Plasma Cloud`,
      pos: [...target.pos],
      vel: [...target.vel],
      radiusM: target.radiusM * 1.4,
      maxRadiusM: target.radiusM * 14,
      expansionSpeedMs: 8000 * yieldScale,
      ageS: 0,
      realAgeS: 0,
      style: "impact_vapor",
      primaryHex: "#e0f2fe",
      secondaryHex: "#38bdf8",
      tertiaryHex: "#6366f1",
      axis: [0, 1, 0],
      density: 0.9,
      seed: Math.random() * 100,
    });
    target.alive = false;
    target.destroyedAtS = simTimeS;
    shockwaves.push({
      id: `vap-sw-${Math.random().toString(36).slice(2, 7)}`,
      pos: [...target.pos],
      startTimeS: simTimeS,
      maxRadiusM: target.radiusM * 6,
      durationS: 3.5,
      realAgeS: 0,
      realDurationS: 4.5,
      colorHex: "#38bdf8",
      secondaryColorHex: "#e0f2fe",
      kind: "airburst",
    });
    return { debris, shockwaves, nebulae, log: `${target.name} was flash-vaporized into an expanding plasma nebula.` };
  }

  if (kind === "nuke_salvo") {
    target.climate.meanTempK += 120 * yieldScale;
    target.temperatureK = target.climate.meanTempK;
    target.impactGlow = Math.min(1, target.impactGlow + 0.75);
    target.climate.volcanicAerosols = Math.min(1, target.climate.volcanicAerosols + 0.6);
    stampCraterOnSurface(target, [1, 0.2, 0.1], 0.14, 0.32, simTimeS);
    shockwaves.push({
      id: `nuke-${Math.random().toString(36).slice(2, 7)}`,
      pos: [...target.pos],
      startTimeS: simTimeS,
      maxRadiusM: target.radiusM * 2.8,
      durationS: 3,
      realAgeS: 0,
      realDurationS: 3.5,
      colorHex: "#fbbf24",
      kind: "airburst",
    });
    return { debris, shockwaves, nebulae, log: `Thermonuclear salvo detonated across ${target.name} (+${(120 * yieldScale).toFixed(0)} K, nuclear winter aerosols).` };
  }

  // "explode" or "antimatter" — multi-layer streaks + expanding vapor/plasma nebula
  const isAnti = kind === "antimatter";
  const blastSpeed = (isAnti ? 42000 : 15500) * yieldScale;
  for (let i = 0; i < 260; i++) {
    const theta = Math.acos(2 * Math.random() - 1);
    const phi = Math.random() * Math.PI * 2;
    const dir: [number, number, number] = [
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta),
      Math.sin(theta) * Math.sin(phi),
    ];
    const isVapor = i >= 190;
    debris.push({
      id: `exp-${i}-${Math.random().toString(36).slice(2, 6)}`,
      pos: vecAdd(target.pos, vecScale(dir, target.radiusM * (0.4 + Math.random() * 0.4))),
      vel: vecAdd(target.vel, vecScale(dir, blastSpeed * (isVapor ? 0.55 : 0.45 + Math.random() * 1.0))),
      colorHex: isAnti ? (isVapor ? "#c084fc" : "#f0abfc") : isVapor ? "#fb923c" : i % 2 === 0 ? "#fde047" : "#fb923c",
      tempK: isAnti ? 18000 : 4200,
      radiusM: target.radiusM * 0.12,
      massKg: target.massKg / 260,
      charge: isAnti ? 1 : 0,
      hasLifeSpores: target.biosphere.active && i % 5 === 0,
      ageS: 0,
      maxAgeS: 2e8,
      kind: isVapor ? "nebula" : isAnti ? "plasma" : "magma",
      visualSize: isVapor ? 2.8 : 1.05,
      streakScale: isVapor ? 0 : 1.85,
    });
  }
  nebulae.push({
    id: `exp-neb-${Math.random().toString(36).slice(2, 7)}`,
    name: `${target.name} ${isAnti ? "Gamma Remnant" : "Debris Cloud"}`,
    pos: [...target.pos],
    vel: [...target.vel],
    radiusM: target.radiusM * 1.3,
    maxRadiusM: target.radiusM * (isAnti ? 16 : 11),
    expansionSpeedMs: blastSpeed * 0.42,
    ageS: 0,
    realAgeS: 0,
    style: isAnti ? "kilonova_torus" : "impact_vapor",
    primaryHex: isAnti ? "#e879f9" : "#fef08a",
    secondaryHex: isAnti ? "#38bdf8" : "#fb923c",
    tertiaryHex: isAnti ? "#ffffff" : "#b91c1c",
    axis: [0, 1, 0],
    density: 0.92,
    seed: Math.random() * 100,
  });
  target.alive = false;
  target.destroyedAtS = simTimeS;
  shockwaves.push({
    id: `exp-sw-${Math.random().toString(36).slice(2, 7)}`,
    pos: [...target.pos],
    startTimeS: simTimeS,
    maxRadiusM: target.radiusM * (isAnti ? 9 : 6),
    durationS: 4,
    realAgeS: 0,
    realDurationS: 4.8,
    colorHex: isAnti ? "#e879f9" : "#fb923c",
    secondaryColorHex: isAnti ? "#67e8f9" : "#fde047",
    hasRing: true,
    kind: "impact",
  });
  return {
    debris,
    shockwaves,
    nebulae,
    log: isAnti
      ? `Antimatter annihilation obliterated ${target.name} in a gamma-plasma nebula blast!`
      : `${target.name} exploded into 260 incandescent streaks & an expanding vapor nebula!`,
  };
}
