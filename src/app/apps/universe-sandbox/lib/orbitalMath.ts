import { AU_M, C_SI, G_SI, L_SUN } from "./constants";
import type {
  CelestialBody,
  LagrangePointInfo,
  OrbitalElements,
  PhysicsSettings,
  PredictedTrajectory,
  Vec3,
} from "./types";

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vecScale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vecLenSq(a: Vec3): number {
  return a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
}

export function vecLen(a: Vec3): number {
  return Math.sqrt(vecLenSq(a));
}

export function vecNorm(a: Vec3): Vec3 {
  const l = vecLen(a);
  if (l < 1e-30) return [1, 0, 0];
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Find the dominant gravitational parent (strongest g = M / r^2 among larger bodies). */
export function findDominantParent(
  body: CelestialBody,
  bodies: CelestialBody[],
): CelestialBody | null {
  if (body.parentId) {
    const explicit = bodies.find((b) => b.alive && b.id === body.parentId && b.id !== body.id);
    if (explicit && Math.abs(explicit.massKg) > Math.abs(body.massKg) * 0.1) {
      return explicit;
    }
  }
  let best: CelestialBody | null = null;
  let bestScore = 0;
  for (const other of bodies) {
    if (!other.alive || other.id === body.id) continue;
    if (Math.abs(other.massKg) <= Math.abs(body.massKg) * 1.05) continue;
    const dx = other.pos[0] - body.pos[0];
    const dy = other.pos[1] - body.pos[1];
    const dz = other.pos[2] - body.pos[2];
    const r2 = dx * dx + dy * dy + dz * dz + 1;
    const score = Math.abs(other.massKg) / r2;
    if (score > bestScore) {
      bestScore = score;
      best = other;
    }
  }
  return best;
}

/** Convert Keplerian elements around a parent body into Cartesian state vectors (y = orbital normal). */
export function keplerToCartesian(
  parentMassKg: number,
  bodyMassKg: number,
  semiMajorAxisM: number,
  eccentricity: number,
  inclinationDeg = 0,
  lonAscNodeDeg = 0,
  argPeriapsisDeg = 0,
  trueAnomalyDeg = 0,
  gMul = 1,
): { pos: Vec3; vel: Vec3 } {
  const mu = G_SI * gMul * Math.max(1e-12, Math.abs(parentMassKg) + Math.abs(bodyMassKg));
  const e = Math.max(0, Math.min(0.99, eccentricity));
  const p = semiMajorAxisM * (1 - e * e);
  const nu = (trueAnomalyDeg * Math.PI) / 180;
  const r = p / (1 + e * Math.cos(nu));

  // Rotate in XZ orbital plane (right-handed CCW prograde when viewed from North +Y: +X = 0 deg, -Z = +90 deg)
  const rxOrb = r * Math.cos(nu);
  const rzOrb = -r * Math.sin(nu);

  const vFac = Math.sqrt(mu / Math.max(1, p));
  const vxOrb = -vFac * Math.sin(nu);
  const vzOrb = -vFac * (e + Math.cos(nu));

  const inc = (inclinationDeg * Math.PI) / 180;
  const omega = (argPeriapsisDeg * Math.PI) / 180;
  const Omega = (lonAscNodeDeg * Math.PI) / 180;

  const cO = Math.cos(Omega);
  const sO = Math.sin(Omega);
  const ci = Math.cos(inc);
  const si = Math.sin(inc);
  const co = Math.cos(omega);
  const so = Math.sin(omega);

  const rotate = (x: number, z: number): Vec3 => {
    const x1 = x * co + z * so;
    const z1 = -x * so + z * co;
    const y2 = -z1 * si;
    const z2 = z1 * ci;
    const x3 = x1 * cO + z2 * sO;
    const z3 = -x1 * sO + z2 * cO;
    return [x3, y2, z3];
  };

  return {
    pos: rotate(rxOrb, rzOrb),
    vel: rotate(vxOrb, vzOrb),
  };
}

/** Rotate a Cartesian vector around +Z by axial tilt (matches Three.js group.rotation.z). */
export function rotateVecByTiltZ(v: Vec3, tiltDeg: number): Vec3 {
  const rad = (tiltDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

/** Compute osculating Keplerian elements for a body relative to its dominant parent. */
export function cartesianToKepler(
  body: CelestialBody,
  parent: CelestialBody | null,
  gMul = 1,
): OrbitalElements {
  if (!parent) {
    const speed = vecLen(body.vel);
    return {
      parentId: null,
      parentName: "System Origin",
      semiMajorAxisM: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeAscNodeDeg: 0,
      argPeriapsisDeg: 0,
      trueAnomalyDeg: 0,
      periodS: 0,
      periapsisM: 0,
      apoapsisM: 0,
      distanceM: vecLen(body.pos),
      speedMs: speed,
      circularSpeedMs: 0,
      escapeSpeedMs: 0,
      bound: false,
    };
  }

  const mu = G_SI * gMul * Math.max(1e-12, Math.abs(parent.massKg) + Math.abs(body.massKg));
  const rVec = vecSub(body.pos, parent.pos);
  const vVec = vecSub(body.vel, parent.vel);
  const r = Math.max(1, vecLen(rVec));
  const v2 = vecLenSq(vVec);
  const v = Math.sqrt(v2);

  const hVec = vecCross(rVec, vVec);
  const h = vecLen(hVec);

  const rvDot = vecDot(rVec, vVec);
  const eVec: Vec3 = [
    ((v2 - mu / r) * rVec[0] - rvDot * vVec[0]) / mu,
    ((v2 - mu / r) * rVec[1] - rvDot * vVec[1]) / mu,
    ((v2 - mu / r) * rVec[2] - rvDot * vVec[2]) / mu,
  ];
  const e = vecLen(eVec);

  const energy = v2 / 2 - mu / r;
  const bound = energy < 0;
  const a = Math.abs(energy) > 1e-12 ? -mu / (2 * energy) : r;

  // Inclination relative to XZ ecliptic (Y up)
  const incRad = h > 1e-12 ? Math.acos(Math.max(-1, Math.min(1, hVec[1] / h))) : 0;

  // Node vector n = (0,1,0) x h = (hz, 0, -hx)
  const nVec: Vec3 = [hVec[2], 0, -hVec[0]];
  const nLen = vecLen(nVec);
  let omegaAsc = 0;
  if (nLen > 1e-12) {
    omegaAsc = Math.acos(Math.max(-1, Math.min(1, nVec[0] / nLen)));
    if (nVec[2] > 0) omegaAsc = 2 * Math.PI - omegaAsc;
  }

  let argPeri = 0;
  if (nLen > 1e-12 && e > 1e-7) {
    argPeri = Math.acos(Math.max(-1, Math.min(1, vecDot(nVec, eVec) / (nLen * e))));
    if (eVec[1] < 0) argPeri = 2 * Math.PI - argPeri;
  } else if (e > 1e-7) {
    // Equatorial orbit fallback: longitude of periapsis in right-handed (X, -Z) CCW plane
    argPeri = Math.atan2(-eVec[2], eVec[0]);
    if (argPeri < 0) argPeri += 2 * Math.PI;
  }

  let nu = 0;
  if (e > 1e-7) {
    nu = Math.acos(Math.max(-1, Math.min(1, vecDot(eVec, rVec) / (e * r))));
    if (rvDot < 0) nu = 2 * Math.PI - nu;
  }

  const periodS = bound && a > 0 ? 2 * Math.PI * Math.sqrt((a * a * a) / mu) : 0;
  const periapsisM = bound ? a * (1 - e) : (h * h) / (mu * (1 + e));
  const apoapsisM = bound ? a * (1 + e) : Infinity;

  return {
    parentId: parent.id,
    parentName: parent.name,
    semiMajorAxisM: a,
    eccentricity: e,
    inclinationDeg: (incRad * 180) / Math.PI,
    longitudeAscNodeDeg: (omegaAsc * 180) / Math.PI,
    argPeriapsisDeg: (argPeri * 180) / Math.PI,
    trueAnomalyDeg: (nu * 180) / Math.PI,
    periodS,
    periapsisM,
    apoapsisM,
    distanceM: r,
    speedMs: v,
    circularSpeedMs: Math.sqrt(mu / r),
    escapeSpeedMs: Math.sqrt((2 * mu) / r),
    bound,
  };
}

/** Compute barycenter of a collection of bodies. */
export function computeBarycenter(bodies: CelestialBody[]): { pos: Vec3; vel: Vec3; totalMass: number } {
  let totalMass = 0;
  let px = 0;
  let py = 0;
  let pz = 0;
  let vx = 0;
  let vy = 0;
  let vz = 0;

  for (const b of bodies) {
    if (!b.alive) continue;
    const m = Math.abs(b.massKg);
    totalMass += m;
    px += m * b.pos[0];
    py += m * b.pos[1];
    pz += m * b.pos[2];
    vx += m * b.vel[0];
    vy += m * b.vel[1];
    vz += m * b.vel[2];
  }

  if (totalMass <= 0) {
    return { pos: [0, 0, 0], vel: [0, 0, 0], totalMass: 0 };
  }

  return {
    pos: [px / totalMass, py / totalMass, pz / totalMass],
    vel: [vx / totalMass, vy / totalMass, vz / totalMass],
    totalMass,
  };
}

/** Exact numerical L1..L5 Lagrange points for any two-body pair (primary > secondary). */
export function computeLagrangePoints(
  primary: CelestialBody,
  secondary: CelestialBody,
): LagrangePointInfo[] {
  const m1 = Math.max(1, Math.abs(primary.massKg));
  const m2 = Math.max(1e-6, Math.abs(secondary.massKg));
  const mu = m2 / (m1 + m2);
  const rVec = vecSub(secondary.pos, primary.pos);
  const R = Math.max(1, vecLen(rVec));
  const vRel = vecSub(secondary.vel, primary.vel);
  const bary = vecAdd(primary.pos, vecScale(rVec, mu));

  const uHat = vecNorm(rVec);
  let normal = vecCross(rVec, vRel);
  if (vecLenSq(normal) < 1e-12) normal = [0, 1, 0];
  else normal = vecNorm(normal);
  const tHat = vecNorm(vecCross(normal, uHat)); // prograde tangential unit vector

  const omegaVec = vecScale(normal, vecLen(vecCross(rVec, vRel)) / (R * R));

  // Solve quintic collinear equation via Newton-Raphson in dimensionless barycentric x
  const solveCollinear = (initialX: number): number => {
    let x = initialX;
    for (let iter = 0; iter < 28; iter++) {
      const x1 = x + mu;
      const x2 = x - (1 - mu);
      const s1 = x1 >= 0 ? 1 : -1;
      const s2 = x2 >= 0 ? 1 : -1;
      const f =
        x -
        ((1 - mu) * s1) / (x1 * x1) -
        (mu * s2) / (x2 * x2);
      const df =
        1 +
        (2 * (1 - mu) * s1) / (x1 * x1 * x1) +
        (2 * mu * s2) / (x2 * x2 * x2);
      if (Math.abs(df) < 1e-12) break;
      const step = f / df;
      x -= step;
      if (Math.abs(step) < 1e-11) break;
    }
    return x;
  };

  const hill = Math.cbrt(mu / 3);
  const xL1 = solveCollinear(1 - mu - hill);
  const xL2 = solveCollinear(1 - mu + hill);
  const xL3 = solveCollinear(-1 - (5 * mu) / 12);

  const makePoint = (
    label: LagrangePointInfo["label"],
    uCoeff: number,
    tCoeff: number,
  ): LagrangePointInfo => {
    const offset = vecAdd(vecScale(uHat, uCoeff * R), vecScale(tHat, tCoeff * R));
    const pos = vecAdd(bary, offset);
    const velOffset = vecCross(omegaVec, offset);
    const baryVel = vecAdd(primary.vel, vecScale(vRel, mu));
    return {
      label,
      pos,
      vel: vecAdd(baryVel, velOffset),
    };
  };

  const sqrt3Over2 = Math.sqrt(3) / 2;
  return [
    makePoint("L1", xL1, 0),
    makePoint("L2", xL2, 0),
    makePoint("L3", xL3, 0),
    makePoint("L4", 0.5 - mu, sqrt3Over2),
    makePoint("L5", 0.5 - mu, -sqrt3Over2),
  ];
}

/** Fluid-body Roche limit: d = 2.44 * R_primary * (rho_primary / rho_secondary)^(1/3). */
export function computeRocheLimit(primary: CelestialBody, secondary: CelestialBody): number {
  const rho1 = Math.max(100, Math.abs(primary.massKg) / ((4 / 3) * Math.PI * Math.pow(primary.radiusM, 3)));
  const rho2 = Math.max(100, Math.abs(secondary.massKg) / ((4 / 3) * Math.PI * Math.pow(secondary.radiusM, 3)));
  return 2.44 * primary.radiusM * Math.cbrt(rho1 / rho2);
}

/** Hill Sphere radius of secondary orbiting primary. */
export function computeHillSphere(primary: CelestialBody, secondary: CelestialBody): number {
  const r = vecLen(vecSub(secondary.pos, primary.pos));
  return r * Math.cbrt(Math.abs(secondary.massKg) / (3 * Math.max(1, Math.abs(primary.massKg))));
}

/** Hohmann & Bi-Elliptic astrodynamics transfer calculator. */
export function computeTransferPlan(
  parentMassKg: number,
  r1M: number,
  r2M: number,
  gMul = 1,
): {
  hohmannDv1: number;
  hohmannDv2: number;
  hohmannTotalDv: number;
  hohmannTimeS: number;
  phaseAngleDeg: number;
  biEllipticTotalDv: number;
  biEllipticTimeS: number;
  recommendBiElliptic: boolean;
} {
  const mu = G_SI * gMul * Math.max(1, Math.abs(parentMassKg));
  const r1 = Math.max(1e3, r1M);
  const r2 = Math.max(1e3, r2M);

  const aH = (r1 + r2) / 2;
  const v1 = Math.sqrt(mu / r1);
  const v2 = Math.sqrt(mu / r2);
  const vTrans1 = Math.sqrt(mu * (2 / r1 - 1 / aH));
  const vTrans2 = Math.sqrt(mu * (2 / r2 - 1 / aH));

  const dv1 = Math.abs(vTrans1 - v1);
  const dv2 = Math.abs(v2 - vTrans2);
  const tH = Math.PI * Math.sqrt((aH * aH * aH) / mu);
  const n2 = Math.sqrt(mu / (r2 * r2 * r2));
  const phaseRad = Math.PI - n2 * tH;

  // Bi-elliptic with apoapsis rb = 4 * max(r1, r2)
  const rb = 4 * Math.max(r1, r2);
  const a1 = (r1 + rb) / 2;
  const a2 = (rb + r2) / 2;
  const bDv1 = Math.abs(Math.sqrt(mu * (2 / r1 - 1 / a1)) - v1);
  const bDv2 = Math.abs(
    Math.sqrt(mu * (2 / rb - 1 / a2)) - Math.sqrt(mu * (2 / rb - 1 / a1)),
  );
  const bDv3 = Math.abs(v2 - Math.sqrt(mu * (2 / r2 - 1 / a2)));
  const bTime = Math.PI * (Math.sqrt((a1 * a1 * a1) / mu) + Math.sqrt((a2 * a2 * a2) / mu));

  return {
    hohmannDv1: dv1,
    hohmannDv2: dv2,
    hohmannTotalDv: dv1 + dv2,
    hohmannTimeS: tH,
    phaseAngleDeg: (((phaseRad * 180) / Math.PI) % 360 + 360) % 360,
    biEllipticTotalDv: bDv1 + bDv2 + bDv3,
    biEllipticTimeS: bTime,
    recommendBiElliptic: bDv1 + bDv2 + bDv3 < dv1 + dv2,
  };
}

/** Relativistic gravitational + kinematic time dilation factor dt_local / dt_inf. */
export function computeRelativisticDilation(
  body: CelestialBody,
  bodies: CelestialBody[],
  cMul = 1,
  gMul = 1,
): number {
  const c = C_SI * Math.max(0.05, cMul);
  const c2 = c * c;
  let phiTerm = 0;
  for (const other of bodies) {
    if (!other.alive || other.id === body.id) continue;
    const r = Math.max(other.radiusM, vecLen(vecSub(body.pos, other.pos)));
    phiTerm += (2 * G_SI * gMul * Math.max(0, other.massKg)) / (r * c2);
  }
  const v2 = vecLenSq(body.vel);
  const inside = Math.max(0.0001, 1 - phiTerm - v2 / c2);
  return Math.sqrt(inside);
}

/** Predict future orbital spline in a chosen reference frame (system or parent body). */
export function predictTrajectory(
  target: CelestialBody,
  bodies: CelestialBody[],
  settings: PhysicsSettings,
  steps = 96,
  dtStep = 86400,
  frameBodyId: string | null = null,
): PredictedTrajectory {
  const points: Vec3[] = [];
  const parent =
    (frameBodyId ? bodies.find((b) => b.id === frameBodyId && b.alive) : null) ??
    findDominantParent(target, bodies);

  let pos: Vec3 = [...target.pos];
  let vel: Vec3 = [...target.vel];
  let parentPos: Vec3 = parent ? [...parent.pos] : [0, 0, 0];
  const parentVel: Vec3 = parent ? [...parent.vel] : [0, 0, 0];

  const kep = cartesianToKepler(target, parent, settings.gMultiplier);
  const adaptiveDt =
    kep.bound && kep.periodS > 0
      ? Math.max(60, Math.min(dtStep * 365, kep.periodS / steps))
      : dtStep;

  let minDist = Infinity;
  let maxDist = 0;
  let periapsisPoint: Vec3 | null = null;
  let apoapsisPoint: Vec3 | null = null;
  let impactPoint: Vec3 | null = null;
  let impactBodyId: string | null = null;
  let impactBodyName: string | null = null;
  let impactTimeS: number | null = null;

  const G = G_SI * settings.gMultiplier;
  const soft2 = settings.softeningM * settings.softeningM;

  const computeAccAt = (p: Vec3, simT: number): Vec3 => {
    let ax = 0;
    let ay = 0;
    let az = 0;
    for (const other of bodies) {
      if (!other.alive || other.id === target.id) continue;
      // Linearly extrapolate major body position for cleaner relative path
      const ox = other.pos[0] + other.vel[0] * simT;
      const oy = other.pos[1] + other.vel[1] * simT;
      const oz = other.pos[2] + other.vel[2] * simT;
      const dx = ox - p[0];
      const dy = oy - p[1];
      const dz = oz - p[2];
      const r2 = dx * dx + dy * dy + dz * dz + soft2;
      const r = Math.sqrt(r2);
      const aMag =
        settings.gravityLaw === "custom"
          ? (G * other.massKg) / Math.pow(r, settings.gravityExponent)
          : (G * other.massKg) / r2;
      ax += (aMag * dx) / r;
      ay += (aMag * dy) / r;
      az += (aMag * dz) / r;
    }
    return [ax, ay, az];
  };

  for (let i = 0; i < steps; i++) {
    const simT = i * adaptiveDt;
    const relOffset = parent
      ? vecSub(pos, vecAdd(parent.pos, vecScale(parentVel, simT)))
      : pos;
    const dParent = vecLen(relOffset);
    if (parent && dParent < minDist) {
      minDist = dParent;
      periapsisPoint = [...pos];
    }
    if (parent && dParent > maxDist) {
      maxDist = dParent;
      apoapsisPoint = [...pos];
    }

    points.push([...pos]);

    // Check close impact against all bodies
    for (const other of bodies) {
      if (!other.alive || other.id === target.id) continue;
      const ox = other.pos[0] + other.vel[0] * simT;
      const oy = other.pos[1] + other.vel[1] * simT;
      const oz = other.pos[2] + other.vel[2] * simT;
      const dist = Math.hypot(pos[0] - ox, pos[1] - oy, pos[2] - oz);
      if (dist <= target.radiusM + other.radiusM) {
        impactPoint = [...pos];
        impactBodyId = other.id;
        impactBodyName = other.name;
        impactTimeS = simT;
        break;
      }
    }
    if (impactPoint) break;

    const a1 = computeAccAt(pos, simT);
    const halfV: Vec3 = [
      vel[0] + 0.5 * adaptiveDt * a1[0],
      vel[1] + 0.5 * adaptiveDt * a1[1],
      vel[2] + 0.5 * adaptiveDt * a1[2],
    ];
    pos = [
      pos[0] + adaptiveDt * halfV[0],
      pos[1] + adaptiveDt * halfV[1],
      pos[2] + adaptiveDt * halfV[2],
    ];
    const a2 = computeAccAt(pos, simT + adaptiveDt);
    vel = [
      halfV[0] + 0.5 * adaptiveDt * a2[0],
      halfV[1] + 0.5 * adaptiveDt * a2[1],
      halfV[2] + 0.5 * adaptiveDt * a2[2],
    ];
    parentPos = vecAdd(parentPos, vecScale(parentVel, adaptiveDt));
  }

  return {
    points,
    impactPoint,
    impactBodyId,
    impactBodyName,
    impactTimeS,
    periapsisPoint,
    apoapsisPoint,
    escaped: Boolean(parent && !kep.bound && kep.speedMs > kep.escapeSpeedMs),
  };
}

/** Predict an orbital preview spline for an arbitrary candidate spawn state (pos, vel) before creating a body. */
export function predictStateOrbit(
  pos0: Vec3,
  vel0: Vec3,
  massKg: number,
  radiusM: number,
  bodies: CelestialBody[],
  settings: PhysicsSettings,
  steps = 72,
): { points: Vec3[]; collision: boolean; escaped: boolean } {
  let parent: CelestialBody | null = null;
  let bestScore = 0;
  for (const b of bodies) {
    if (!b.alive) continue;
    const d2 = vecLenSq(vecSub(b.pos, pos0)) + 1;
    const sc = Math.abs(b.massKg) / d2;
    if (sc > bestScore) {
      bestScore = sc;
      parent = b;
    }
  }
  if (!parent) return { points: [pos0], collision: false, escaped: false };

  const mu = G_SI * settings.gMultiplier * Math.max(1, Math.abs(parent.massKg) + Math.abs(massKg));
  const r0 = Math.max(1, vecLen(vecSub(pos0, parent.pos)));
  const vRel0 = vecLen(vecSub(vel0, parent.vel));
  const energy = 0.5 * vRel0 * vRel0 - mu / r0;
  const escaped = energy >= 0;
  const a = !escaped ? -mu / (2 * energy) : r0 * 2.5;
  const estPeriod = 2 * Math.PI * Math.sqrt((a * a * a) / mu);
  const dt = Math.max(60, Math.min(365 * 86400 * 50, estPeriod / steps));

  const points: Vec3[] = [];
  let pos: Vec3 = [...pos0];
  let vel: Vec3 = [...vel0];
  let collision = false;
  const G = G_SI * settings.gMultiplier;
  const soft2 = settings.softeningM * settings.softeningM;

  for (let i = 0; i < steps; i++) {
    points.push([...pos]);
    const simT = i * dt;
    let ax = 0;
    let ay = 0;
    let az = 0;
    for (const other of bodies) {
      if (!other.alive) continue;
      const ox = other.pos[0] + other.vel[0] * simT;
      const oy = other.pos[1] + other.vel[1] * simT;
      const oz = other.pos[2] + other.vel[2] * simT;
      const dx = ox - pos[0];
      const dy = oy - pos[1];
      const dz = oz - pos[2];
      const r2 = dx * dx + dy * dy + dz * dz + soft2;
      const r = Math.sqrt(r2);
      if (r <= radiusM + other.radiusM) {
        collision = true;
      }
      const f = (G * other.massKg) / (r2 * r);
      ax += f * dx;
      ay += f * dy;
      az += f * dz;
    }
    if (collision) break;
    vel = [vel[0] + ax * dt, vel[1] + ay * dt, vel[2] + az * dt];
    pos = [pos[0] + vel[0] * dt, pos[1] + vel[1] * dt, pos[2] + vel[2] * dt];
  }

  return { points, collision, escaped };
}

export interface HabitableZoneBounds {
  optInnerAu: number;
  consInnerAu: number;
  consOuterAu: number;
  optOuterAu: number;
  frostLineAu: number;
  optInnerM: number;
  consInnerM: number;
  consOuterM: number;
  optOuterM: number;
  frostLineM: number;
  luminositySolar: number;
}

export type HabitableZoneStatus =
  | "conservative_hz"
  | "optimistic_warm"
  | "optimistic_cool"
  | "too_hot"
  | "too_cold"
  | "none";

/**
 * Compute empirical Circumstellar Habitable Zone & Frost Line boundaries
 * using Kopparapu et al. (2013, 2014) 1D radiative-convective cloud-free/cloud-adjusted climate limits.
 */
export function computeHabitableZone(star: CelestialBody): HabitableZoneBounds {
  const luminositySolar = Math.max(1e-6, star.luminosityW / L_SUN);
  const tEff = Math.max(2600, Math.min(7200, star.temperatureK || 5772));
  const tS = tEff - 5780;
  const tS2 = tS * tS;
  const tS3 = tS2 * tS;
  const tS4 = tS3 * tS;

  const seff = (s0: number, a: number, b: number, c: number, d: number) =>
    Math.max(0.05, s0 + a * tS + b * tS2 + c * tS3 + d * tS4);

  // Recent Venus (Optimistic Inner)
  const sOptInner = seff(1.7763, 1.4335e-4, 3.3954e-9, -7.6364e-12, -1.1950e-15);
  // Runaway Greenhouse 1 M_Earth (Conservative Inner)
  const sConsInner = seff(1.107, 1.332e-4, 1.580e-8, -8.308e-12, -1.931e-15);
  // Maximum Greenhouse (Conservative Outer)
  const sConsOuter = seff(0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16);
  // Early Mars (Optimistic Outer)
  const sOptOuter = seff(0.320, 5.547e-5, 1.526e-9, -2.874e-12, -5.011e-16);

  const optInnerAu = Math.sqrt(luminositySolar / sOptInner);
  const consInnerAu = Math.sqrt(luminositySolar / sConsInner);
  const consOuterAu = Math.sqrt(luminositySolar / sConsOuter);
  const optOuterAu = Math.sqrt(luminositySolar / sOptOuter);
  const frostLineAu = 2.7 * Math.sqrt(luminositySolar);

  return {
    optInnerAu,
    consInnerAu,
    consOuterAu,
    optOuterAu,
    frostLineAu,
    optInnerM: optInnerAu * AU_M,
    consInnerM: consInnerAu * AU_M,
    consOuterM: consOuterAu * AU_M,
    optOuterM: optOuterAu * AU_M,
    frostLineM: frostLineAu * AU_M,
    luminositySolar,
  };
}

/** Classify any non-stellar body's orbital zone relative to the dominant luminous star in the scene. */
export function classifyPlanetHabitableZone(
  body: CelestialBody,
  allBodies: CelestialBody[],
): {
  status: HabitableZoneStatus;
  label: string;
  fluxEarth: number;
  distAu: number;
  hostStarName: string;
  bounds: HabitableZoneBounds | null;
} {
  if (body.category === "star" || body.category === "compact" || body.category === "exotic") {
    return { status: "none", label: "Self-Luminous", fluxEarth: 0, distAu: 0, hostStarName: body.name, bounds: null };
  }

  let bestStar: CelestialBody | null = null;
  let bestFlux = 0;
  let totalFluxWm2 = 0;
  for (const s of allBodies) {
    if (!s.alive || s.id === body.id || s.luminosityW <= 0) continue;
    const d2 = vecLenSq(vecSub(body.pos, s.pos)) + s.radiusM * s.radiusM;
    const f = s.luminosityW / (4 * Math.PI * d2);
    totalFluxWm2 += f;
    if (f > bestFlux) {
      bestFlux = f;
      bestStar = s;
    }
  }

  if (!bestStar) {
    return { status: "none", label: "Rogue / No Star", fluxEarth: 0, distAu: 0, hostStarName: "None", bounds: null };
  }

  const distAu = vecLen(vecSub(body.pos, bestStar.pos)) / AU_M;
  const fluxEarth = totalFluxWm2 / 1361;
  const bounds = computeHabitableZone(bestStar);

  let status: HabitableZoneStatus;
  let label: string;
  if (distAu >= bounds.consInnerAu && distAu <= bounds.consOuterAu) {
    status = "conservative_hz";
    label = "Conservative HZ";
  } else if (distAu >= bounds.optInnerAu && distAu < bounds.consInnerAu) {
    status = "optimistic_warm";
    label = "Optimistic HZ (Warm)";
  } else if (distAu > bounds.consOuterAu && distAu <= bounds.optOuterAu) {
    status = "optimistic_cool";
    label = "Optimistic HZ (Cool)";
  } else if (distAu < bounds.optInnerAu) {
    status = "too_hot";
    label = "Inner Hot Zone";
  } else {
    status = "too_cold";
    label = "Outer Cold Zone";
  }

  return { status, label, fluxEarth, distAu, hostStarName: bestStar.name, bounds };
}
