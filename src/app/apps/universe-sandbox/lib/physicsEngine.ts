import { C_SI, DEFAULT_PHYSICS_SETTINGS, G_SI, L_SUN, LY_M, YEAR_S, kelvinToHex } from "./constants";
import {
  cartesianToKepler,
  computeRelativisticDilation,
  computeRocheLimit,
  findDominantParent,
  vecAdd,
  vecCross,
  vecDot,
  vecLen,
  vecLenSq,
  vecNorm,
  vecScale,
  vecSub,
} from "./orbitalMath";
import { stepClimateAndGeology } from "./climateGeology";
import { stepAstrobiology } from "./astrobiology";
import { stepCivilizations } from "./civilizations";
import { stepStellarAndCompactPhysics, triggerSupernova } from "./stellarCosmology";
import { applyWeaponAction, checkPanspermiaCapture, resolveCollisionPair, shatterByTidalOrSpin } from "./collisions";
import type {
  CelestialBody,
  DebrisParticle,
  MassTransferStream,
  PerformanceStats,
  PhysicsSettings,
  ShockwaveEvent,
  TelemetrySample,
  TimeBubble,
  TimelineEvent,
  Vec3,
} from "./types";

// 3D Barnes-Hut Octree Node for O(N log N) large-N simulation
interface OctreeNode {
  cx: number;
  cy: number;
  cz: number;
  halfSize: number;
  mass: number;
  comX: number;
  comY: number;
  comZ: number;
  bodyIndex: number; // -1 if internal or empty
  children: (OctreeNode | null)[] | null;
}

function createOctreeNode(cx: number, cy: number, cz: number, halfSize: number): OctreeNode {
  return {
    cx,
    cy,
    cz,
    halfSize,
    mass: 0,
    comX: 0,
    comY: 0,
    comZ: 0,
    bodyIndex: -1,
    children: null,
  };
}

function octantIndex(node: OctreeNode, x: number, y: number, z: number): number {
  let idx = 0;
  if (x >= node.cx) idx |= 1;
  if (y >= node.cy) idx |= 2;
  if (z >= node.cz) idx |= 4;
  return idx;
}

function insertIntoOctree(
  node: OctreeNode,
  bodyIdx: number,
  bodies: CelestialBody[],
  positions: Vec3[],
  depth = 0,
): void {
  const b = bodies[bodyIdx];
  const p = positions[bodyIdx];
  const m = Math.abs(b.massKg);
  if (m <= 0) return;

  if (node.mass === 0 && node.children === null) {
    node.mass = m;
    node.comX = p[0];
    node.comY = p[1];
    node.comZ = p[2];
    node.bodyIndex = bodyIdx;
    return;
  }

  // Update center of mass
  const totalM = node.mass + m;
  node.comX = (node.comX * node.mass + p[0] * m) / totalM;
  node.comY = (node.comY * node.mass + p[1] * m) / totalM;
  node.comZ = (node.comZ * node.mass + p[2] * m) / totalM;
  node.mass = totalM;

  if (depth >= 18) return;

  if (node.children === null) {
    node.children = [null, null, null, null, null, null, null, null];
    const prevIdx = node.bodyIndex;
    node.bodyIndex = -1;
    if (prevIdx >= 0) {
      const prevPos = positions[prevIdx];
      const o = octantIndex(node, prevPos[0], prevPos[1], prevPos[2]);
      const hs = node.halfSize * 0.5;
      const child = createOctreeNode(
        node.cx + (o & 1 ? hs : -hs),
        node.cy + (o & 2 ? hs : -hs),
        node.cz + (o & 4 ? hs : -hs),
        hs,
      );
      node.children[o] = child;
      insertIntoOctree(child, prevIdx, bodies, positions, depth + 1);
    }
  }

  const o = octantIndex(node, p[0], p[1], p[2]);
  if (!node.children[o]) {
    const hs = node.halfSize * 0.5;
    node.children[o] = createOctreeNode(
      node.cx + (o & 1 ? hs : -hs),
      node.cy + (o & 2 ? hs : -hs),
      node.cz + (o & 4 ? hs : -hs),
      hs,
    );
  }
  insertIntoOctree(node.children[o]!, bodyIdx, bodies, positions, depth + 1);
}

function accumulateOctreeAcc(
  node: OctreeNode,
  bodyIdx: number,
  pos: Vec3,
  G: number,
  soft2: number,
  theta: number,
  outAcc: Vec3,
): void {
  if (node.mass <= 0) return;
  if (node.bodyIndex === bodyIdx && node.children === null) return;

  const dx = node.comX - pos[0];
  const dy = node.comY - pos[1];
  const dz = node.comZ - pos[2];
  const d2 = dx * dx + dy * dy + dz * dz + soft2;
  const d = Math.sqrt(d2);

  if (node.children === null || (2 * node.halfSize) / d < theta) {
    const f = (G * node.mass) / (d2 * d);
    outAcc[0] += f * dx;
    outAcc[1] += f * dy;
    outAcc[2] += f * dz;
    return;
  }

  for (let i = 0; i < 8; i++) {
    const ch = node.children[i];
    if (ch) accumulateOctreeAcc(ch, bodyIdx, pos, G, soft2, theta, outAcc);
  }
}

export class UniverseEngine {
  public bodies: CelestialBody[] = [];
  public debris: DebrisParticle[] = [];
  public timeBubbles: TimeBubble[] = [];
  public massStreams: MassTransferStream[] = [];
  public shockwaves: ShockwaveEvent[] = [];
  public timeline: TimelineEvent[] = [];
  public telemetryHistory: TelemetrySample[] = [];
  public logs: string[] = [];

  public simTimeS = 0;
  public timeScale = 86400 * 7; // default 1 week/sec
  public paused = false;
  public settings: PhysicsSettings = { ...DEFAULT_PHYSICS_SETTINGS };

  public gwStrainPlus = 0;
  public gwStrainCross = 0;
  public initialEnergyJ: number | null = null;
  public lastEnergyJ = 0;
  public maxTrailPoints = 180;

  private rngState = 421337;
  private trailAccumS = 0;
  private climateAccumS = 0;
  private telemetryAccumS = 0;
  private compiledCustomForce:
    | ((body: CelestialBody, bodies: CelestialBody[], G: number, t: number) => Vec3)
    | null = null;
  private lastCustomForceSource = "";

  public stats: PerformanceStats = {
    fps: 60,
    physicsMs: 0,
    renderMs: 0,
    bodyCount: 0,
    debrisCount: 0,
    subStepsLast: 1,
    activeSolver: "Yoshida-4",
    energyDriftPct: 0,
  };

  public pushLog(msg: string): void {
    const ts = this.simTimeS;
    this.logs = [`[${(ts / YEAR_S).toFixed(2)} yr] ${msg}`, ...this.logs].slice(0, 60);
  }

  public random(): number {
    if (!this.settings.deterministic) return Math.random();
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public loadState(state: {
    bodies: CelestialBody[];
    debris?: DebrisParticle[];
    timeBubbles?: TimeBubble[];
    timeline?: TimelineEvent[];
    simTimeS?: number;
  }): void {
    this.bodies = state.bodies;
    this.debris = state.debris ?? [];
    this.timeBubbles = state.timeBubbles ?? [];
    this.timeline = state.timeline ?? [];
    this.massStreams = [];
    this.shockwaves = [];
    this.telemetryHistory = [];
    this.logs = [];
    this.simTimeS = state.simTimeS ?? 0;
    this.rngState = this.settings.seed;
    this.gwStrainPlus = 0;
    this.gwStrainCross = 0;
    this.initialEnergyJ = null;
    this.trailAccumS = 0;
    this.climateAccumS = 0;
    this.telemetryAccumS = 0;
    this.computeTotalEnergy();
    this.initialEnergyJ = this.lastEnergyJ;
    this.recordTelemetrySample();
  }

  public getTimeBubbleMultiplier(pos: Vec3): number {
    let factor = 1;
    for (const tb of this.timeBubbles) {
      const d = Math.hypot(pos[0] - tb.pos[0], pos[1] - tb.pos[1], pos[2] - tb.pos[2]);
      if (d <= tb.radiusM) {
        factor *= tb.timeFactor;
      }
    }
    return factor;
  }

  private getCustomForceFn() {
    const src = this.settings.customForceScript.trim();
    if (src === this.lastCustomForceSource) return this.compiledCustomForce;
    this.lastCustomForceSource = src;
    if (!src || src === DEFAULT_PHYSICS_SETTINGS.customForceScript.trim()) {
      this.compiledCustomForce = null;
      return null;
    }
    try {
      const fn = new Function("body", "bodies", "G", "t", src) as (
        body: CelestialBody,
        bodies: CelestialBody[],
        G: number,
        t: number,
      ) => Vec3;
      this.compiledCustomForce = fn;
      return fn;
    } catch {
      this.compiledCustomForce = null;
      return null;
    }
  }

  /** Compute gravitational + relativistic + MOND + NFW + J2 + tidal + cosmological accelerations. */
  public computeAccelerations(positions: Vec3[], velocities: Vec3[]): Vec3[] {
    const n = this.bodies.length;
    const accs: Vec3[] = Array.from({ length: n }, () => [0, 0, 0]);
    const G = G_SI * this.settings.gMultiplier;
    const c = C_SI * Math.max(0.05, this.settings.cMultiplier);
    const c2 = c * c;
    const soft2 = this.settings.softeningM * this.settings.softeningM;

    const aliveIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      if (this.bodies[i].alive) aliveIndices.push(i);
    }

    const useBarnesHut =
      this.settings.integrator === "barnes_hut" || aliveIndices.length > 120;

    if (useBarnesHut && aliveIndices.length > 0) {
      let maxCoord = 1e10;
      for (const i of aliveIndices) {
        const p = positions[i];
        maxCoord = Math.max(maxCoord, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
      }
      const root = createOctreeNode(0, 0, 0, maxCoord * 1.25);
      for (const i of aliveIndices) {
        insertIntoOctree(root, i, this.bodies, positions);
      }
      for (const i of aliveIndices) {
        if (this.bodies[i].pinned) continue;
        accumulateOctreeAcc(root, i, positions[i], G, soft2, 0.65, accs[i]);
      }

      // Add NFW dark matter halo gravity & Chandrasekhar dynamical friction for overlapping galactic halos
      const haloIndices = aliveIndices.filter((idx) => Boolean(this.bodies[idx].haloNfw));
      for (const hIdx of haloIndices) {
        const bh = this.bodies[hIdx];
        const halo = bh.haloNfw!;
        const hp = positions[hIdx];
        const hv = velocities[hIdx];

        for (const i of aliveIndices) {
          if (i === hIdx) continue;
          const bi = this.bodies[i];
          if (bi.pinned) continue;

          const dx = hp[0] - positions[i][0];
          const dy = hp[1] - positions[i][1];
          const dz = hp[2] - positions[i][2];
          const isGalCorePair = bi.isGalaxyCore && bh.isGalaxyCore;
          const effScale =
            isGalCorePair && bi.haloNfw
              ? Math.sqrt(halo.scaleRadiusM * bi.haloNfw.scaleRadiusM)
              : halo.scaleRadiusM;
          const galSoft = Math.max(bi.radiusM, bh.radiusM, effScale * 0.08);
          const pairSoft = bh.isGalaxyCore ? galSoft : Math.min(this.settings.softeningM, 0.08 * (bi.radiusM + bh.radiusM));
          const r2 = dx * dx + dy * dy + dz * dz + pairSoft * pairSoft;
          const r = Math.sqrt(r2);

          const x = r / Math.max(1e6, effScale);
          const nfwProfile = Math.log(1 + x) - x / (1 + x);
          const mEnc =
            isGalCorePair && bi.haloNfw
              ? bh.massKg * 0.5 * (halo.massKg / Math.max(1, bh.massKg) + bi.haloNfw.massKg / Math.max(1, bi.massKg)) * nfwProfile
              : halo.massKg * nfwProfile;
          const fHalo = (G * mEnc) / (r2 * r);
          accs[i][0] += fHalo * dx;
          accs[i][1] += fHalo * dy;
          accs[i][2] += fHalo * dz;

          // Chandrasekhar dynamical friction (exact momentum-conserving reduced-mass form)
          if (isGalCorePair && halo.scaleRadiusM > 0) {
            const overlapScale = (halo.scaleRadiusM + (bi.haloNfw?.scaleRadiusM ?? halo.scaleRadiusM)) * 1.4;
            if (r < overlapScale * 2.5) {
              const overlap = 1 / (1 + (r / overlapScale) * (r / overlapScale));
              const totalHaloM = halo.massKg + bh.massKg + (bi.haloNfw?.massKg ?? 0) + bi.massKg;
              const orbRate = Math.sqrt((G * totalHaloM) / Math.pow(overlapScale, 3));
              const massShare = (2 * Math.abs(bh.massKg)) / Math.max(1, Math.abs(bi.massKg) + Math.abs(bh.massKg));
              const fricCoeff = 0.24 * orbRate * overlap * massShare;
              accs[i][0] -= (velocities[i][0] - hv[0]) * fricCoeff;
              accs[i][1] -= (velocities[i][1] - hv[1]) * fricCoeff;
              accs[i][2] -= (velocities[i][2] - hv[2]) * fricCoeff;
            }
          }
        }
      }

      this.stats.activeSolver = "Barnes-Hut O(N log N)";
    } else {
      // Pairwise exact summation with GR 1PN/2.5PN, Lense-Thirring, MOND, conservative J2, NFW
      for (let idxA = 0; idxA < aliveIndices.length; idxA++) {
        const i = aliveIndices[idxA];
        const bi = this.bodies[i];
        const pi = positions[i];
        const vi = velocities[i];

        for (let idxB = idxA + 1; idxB < aliveIndices.length; idxB++) {
          const j = aliveIndices[idxB];
          const bj = this.bodies[j];
          const pj = positions[j];
          const vj = velocities[j];

          const dx = pj[0] - pi[0];
          const dy = pj[1] - pi[1];
          const dz = pj[2] - pi[2];
          const isGalCoreInPair = bi.isGalaxyCore || bj.isGalaxyCore;
          const maxScale = Math.max(bi.haloNfw?.scaleRadiusM ?? 0, bj.haloNfw?.scaleRadiusM ?? 0);
          const pairSoft = isGalCoreInPair
            ? Math.max(bi.radiusM, bj.radiusM, maxScale * 0.08)
            : Math.min(this.settings.softeningM, 0.08 * (bi.radiusM + bj.radiusM));
          const r2 = dx * dx + dy * dy + dz * dz + pairSoft * pairSoft;
          const r = Math.sqrt(r2);
          const invR = 1 / r;
          const ux = dx * invR;
          const uy = dy * invR;
          const uz = dz * invR;

          // Base force law
          let newtonI = (G * bj.massKg) / r2;
          let newtonJ = (G * bi.massKg) / r2;

          if (this.settings.gravityLaw === "custom") {
            const p = Math.pow(r, this.settings.gravityExponent);
            newtonI = (G * bj.massKg) / p;
            newtonJ = (G * bi.massKg) / p;
          } else if (this.settings.gravityLaw === "mond") {
            const a0 = this.settings.mondA0;
            const nuI = Math.sqrt(0.5 + 0.5 * Math.sqrt(1 + Math.pow((2 * a0) / Math.max(1e-18, Math.abs(newtonI)), 2)));
            const nuJ = Math.sqrt(0.5 + 0.5 * Math.sqrt(1 + Math.pow((2 * a0) / Math.max(1e-18, Math.abs(newtonJ)), 2)));
            newtonI *= nuI;
            newtonJ *= nuJ;
          }

          // NFW Dark Matter Halo extra enclosed mass acceleration + galactic dynamical friction
          if (bj.haloNfw) {
            const x = r / Math.max(1e6, bj.haloNfw.scaleRadiusM);
            const mEnc = bj.haloNfw.massKg * (Math.log(1 + x) - x / (1 + x));
            newtonI += (G * mEnc) / r2;
          }
          if (bi.haloNfw) {
            const x = r / Math.max(1e6, bi.haloNfw.scaleRadiusM);
            const mEnc = bi.haloNfw.massKg * (Math.log(1 + x) - x / (1 + x));
            newtonJ += (G * mEnc) / r2;
          }

          if (!bi.pinned) {
            accs[i][0] += newtonI * ux;
            accs[i][1] += newtonI * uy;
            accs[i][2] += newtonI * uz;
          }
          if (!bj.pinned) {
            accs[j][0] -= newtonJ * ux;
            accs[j][1] -= newtonJ * uy;
            accs[j][2] -= newtonJ * uz;
          }

          if (bi.isGalaxyCore && bj.isGalaxyCore && bi.haloNfw && bj.haloNfw) {
            const overlapScale = (bi.haloNfw.scaleRadiusM + bj.haloNfw.scaleRadiusM) * 1.4;
            if (r < overlapScale * 2.5) {
              const overlap = 1 / (1 + (r / overlapScale) * (r / overlapScale));
              const totalHaloM = bi.haloNfw.massKg + bi.massKg + bj.haloNfw.massKg + bj.massKg;
              const orbRate = Math.sqrt((G * totalHaloM) / Math.pow(overlapScale, 3));
              const mSum = Math.max(1, Math.abs(bi.massKg) + Math.abs(bj.massKg));
              const fricBase = 0.24 * orbRate * overlap;
              const dvx = vi[0] - vj[0];
              const dvy = vi[1] - vj[1];
              const dvz = vi[2] - vj[2];
              if (!bi.pinned) {
                const cI = fricBase * ((2 * Math.abs(bj.massKg)) / mSum);
                accs[i][0] -= dvx * cI;
                accs[i][1] -= dvy * cI;
                accs[i][2] -= dvz * cI;
              }
              if (!bj.pinned) {
                const cJ = fricBase * ((2 * Math.abs(bi.massKg)) / mSum);
                accs[j][0] += dvx * cJ;
                accs[j][1] += dvy * cJ;
                accs[j][2] += dvz * cJ;
              }
            }
          }

          // Conservative J2 Oblateness Quadrupole Harmonic with tilted spin axis + exact Newton 3rd Law reaction
          if (this.settings.enableJ2) {
            if (bj.j2 > 0 && bj.massKg > 0) {
              const tiltJ = (bj.axialTiltDeg * Math.PI) / 180;
              const sjx = -Math.sin(tiltJ);
              const sjy = Math.cos(tiltJ);
              // r_hat from j -> i is -u
              const rHatX = -ux;
              const rHatY = -uy;
              const rHatZ = -uz;
              const sinPhi = rHatX * sjx + rHatY * sjy;
              const j2Mag = (1.5 * G * bj.massKg * bj.j2 * bj.radiusM * bj.radiusM) / (r2 * r2);
              const kRad = 1 - 5 * sinPhi * sinPhi;
              const kSpin = 2 * sinPhi;
              const axJ2 = -j2Mag * (kRad * rHatX + kSpin * sjx);
              const ayJ2 = -j2Mag * (kRad * rHatY + kSpin * sjy);
              const azJ2 = -j2Mag * (kRad * rHatZ);
              if (!bi.pinned) {
                accs[i][0] += axJ2;
                accs[i][1] += ayJ2;
                accs[i][2] += azJ2;
              }
              if (!bj.pinned && bj.massKg > 0) {
                const mRatioIJ = bi.massKg / bj.massKg;
                accs[j][0] -= mRatioIJ * axJ2;
                accs[j][1] -= mRatioIJ * ayJ2;
                accs[j][2] -= mRatioIJ * azJ2;
              }
            }
            if (bi.j2 > 0 && bi.massKg > 0) {
              const tiltI = (bi.axialTiltDeg * Math.PI) / 180;
              const six = -Math.sin(tiltI);
              const siy = Math.cos(tiltI);
              // r_hat from i -> j is +u
              const sinPhi = ux * six + uy * siy;
              const j2Mag = (1.5 * G * bi.massKg * bi.j2 * bi.radiusM * bi.radiusM) / (r2 * r2);
              const kRad = 1 - 5 * sinPhi * sinPhi;
              const kSpin = 2 * sinPhi;
              const axJ2 = -j2Mag * (kRad * ux + kSpin * six);
              const ayJ2 = -j2Mag * (kRad * uy + kSpin * siy);
              const azJ2 = -j2Mag * (kRad * uz);
              if (!bj.pinned) {
                accs[j][0] += axJ2;
                accs[j][1] += ayJ2;
                accs[j][2] += azJ2;
              }
              if (!bi.pinned && bi.massKg > 0) {
                const mRatioJI = bj.massKg / bi.massKg;
                accs[i][0] -= mRatioJI * axJ2;
                accs[i][1] -= mRatioJI * ayJ2;
                accs[i][2] -= mRatioJI * azJ2;
              }
            }
          }

          // General Relativity 1PN (Exact Einstein-Infeld-Hoffmann precession) + Lense-Thirring + 2.5PN GW Radiation
          if (this.settings.gravityLaw === "gr_pn" && bi.massKg > 0 && bj.massKg > 0) {
            const grStr = this.settings.grStrength;
            const vi2 = Math.min(0.49 * c2, vi[0] * vi[0] + vi[1] * vi[1] + vi[2] * vi[2]);
            const vj2 = Math.min(0.49 * c2, vj[0] * vj[0] + vj[1] * vj[1] + vj[2] * vj[2]);
            const viDotVj = vi[0] * vj[0] + vi[1] * vj[1] + vi[2] * vj[2];
            const uDotVi = ux * vi[0] + uy * vi[1] + uz * vi[2];
            const uDotVj = ux * vj[0] + uy * vj[1] + uz * vj[2];
            const phiJ = (G * bj.massKg) * invR;
            const phiI = (G * bi.massKg) * invR;

            const vRelX = vi[0] - vj[0];
            const vRelY = vi[1] - vj[1];
            const vRelZ = vi[2] - vj[2];

            // Body i: n_ji = -u
            const radCoefI =
              grStr *
              ((4 * phiJ + 5 * phiI - vi2 - 2 * vj2 + 4 * viDotVj + 1.5 * uDotVj * uDotVj) / c2);
            const velCoefI = grStr * (-(4 * uDotVi - 3 * uDotVj) / c2);
            if (!bi.pinned) {
              accs[i][0] += newtonI * (-radCoefI * ux + velCoefI * vRelX);
              accs[i][1] += newtonI * (-radCoefI * uy + velCoefI * vRelY);
              accs[i][2] += newtonI * (-radCoefI * uz + velCoefI * vRelZ);
            }

            // Body j: swap i <-> j and u <-> -u
            const radCoefJ =
              grStr *
              ((4 * phiI + 5 * phiJ - vj2 - 2 * vi2 + 4 * viDotVj + 1.5 * uDotVi * uDotVi) / c2);
            const velCoefJ = grStr * ((4 * uDotVj - 3 * uDotVi) / c2);
            if (!bj.pinned) {
              accs[j][0] += newtonJ * (radCoefJ * ux - velCoefJ * vRelX);
              accs[j][1] += newtonJ * (radCoefJ * uy - velCoefJ * vRelY);
              accs[j][2] += newtonJ * (radCoefJ * uz - velCoefJ * vRelZ);
            }

            // Lense-Thirring Gravitomagnetic Frame-Dragging around spinning compact objects
            const compactJ =
              bj.subtype === "black_hole" || bj.subtype === "neutron_star" || bj.subtype === "pulsar" || bj.subtype === "magnetar";
            const compactI =
              bi.subtype === "black_hole" || bi.subtype === "neutron_star" || bi.subtype === "pulsar" || bi.subtype === "magnetar";

            if (compactJ && !bi.pinned && r > 1) {
              const omegaJ = bj.rotPeriodS !== 0 ? (2 * Math.PI) / bj.rotPeriodS : 0;
              const jMax = (0.95 * G * bj.massKg * bj.massKg) / c;
              const jSpin = Math.max(-jMax, Math.min(jMax, 0.4 * bj.massKg * bj.radiusM * bj.radiusM * omegaJ));
              const tiltJ = (bj.axialTiltDeg * Math.PI) / 180;
              const jVec: Vec3 = [-Math.sin(tiltJ) * jSpin, Math.cos(tiltJ) * jSpin, 0];
              const rHat: Vec3 = [-ux, -uy, -uz];
              const jDotR = vecDot(jVec, rHat);
              const bPref = (G / (c2 * r2 * r)) * grStr * 2;
              const bVec: Vec3 = [
                bPref * (3 * jDotR * rHat[0] - jVec[0]),
                bPref * (3 * jDotR * rHat[1] - jVec[1]),
                bPref * (3 * jDotR * rHat[2] - jVec[2]),
              ];
              const lt = vecCross([vRelX, vRelY, vRelZ], bVec);
              accs[i][0] += lt[0];
              accs[i][1] += lt[1];
              accs[i][2] += lt[2];
            }
            if (compactI && !bj.pinned && r > 1) {
              const omegaI = bi.rotPeriodS !== 0 ? (2 * Math.PI) / bi.rotPeriodS : 0;
              const jMax = (0.95 * G * bi.massKg * bi.massKg) / c;
              const jSpin = Math.max(-jMax, Math.min(jMax, 0.4 * bi.massKg * bi.radiusM * bi.radiusM * omegaI));
              const tiltI = (bi.axialTiltDeg * Math.PI) / 180;
              const jVec: Vec3 = [-Math.sin(tiltI) * jSpin, Math.cos(tiltI) * jSpin, 0];
              const rHat: Vec3 = [ux, uy, uz];
              const jDotR = vecDot(jVec, rHat);
              const bPref = (G / (c2 * r2 * r)) * grStr * 2;
              const bVec: Vec3 = [
                bPref * (3 * jDotR * rHat[0] - jVec[0]),
                bPref * (3 * jDotR * rHat[1] - jVec[1]),
                bPref * (3 * jDotR * rHat[2] - jVec[2]),
              ];
              const lt = vecCross([-vRelX, -vRelY, -vRelZ], bVec);
              accs[j][0] += lt[0];
              accs[j][1] += lt[1];
              accs[j][2] += lt[2];
            }

            // 2.5PN gravitational-wave radiation damping for compact binaries (causes realistic inspiral!)
            if (compactI || compactJ || phiI + phiJ > 0.002 * c2) {
              const rsSum = (2 * G * (bi.massKg + bj.massKg)) / c2;
              const dampCoeff = grStr * (32 / 5) * Math.pow(rsSum / Math.max(r, rsSum * 1.2), 2.5) * (c * invR);
              const clampDamp = Math.min(0.08, dampCoeff);
              if (!bi.pinned) {
                accs[i][0] -= clampDamp * vRelX;
                accs[i][1] -= clampDamp * vRelY;
                accs[i][2] -= clampDamp * vRelZ;
              }
              if (!bj.pinned) {
                accs[j][0] += clampDamp * vRelX;
                accs[j][1] += clampDamp * vRelY;
                accs[j][2] += clampDamp * vRelZ;
              }
            }
          }
        }
      }
    }

    // Per-body environmental terms: Cosmological expansion, Poynting-Robertson / Yarkovsky, Custom script
    const customFn = this.getCustomForceFn();
    const h0SI = this.settings.hubbleH0 * 3.24078e-20; // km/s/Mpc -> 1/s
    const lambdaAccFactor = this.settings.darkEnergyLambda * 1e-35;
    const radStars =
      this.settings.enableRelativisticDrag || this.settings.enableYarkovsky
        ? this.bodies.filter((b) => b.alive && b.luminosityW > 0)
        : [];

    for (const i of aliveIndices) {
      const b = this.bodies[i];
      if (b.pinned) continue;

      if (h0SI !== 0 || lambdaAccFactor !== 0) {
        const coeff = h0SI * h0SI + lambdaAccFactor;
        accs[i][0] += coeff * positions[i][0];
        accs[i][1] += coeff * positions[i][1];
        accs[i][2] += coeff * positions[i][2];
      }

      if (
        (this.settings.enableYarkovsky || this.settings.enableRelativisticDrag) &&
        (b.category === "asteroid" || b.category === "comet" || b.category === "spacecraft") &&
        b.massKg > 0
      ) {
        for (const star of radStars) {
          if (star.id === b.id) continue;
          const rx = positions[i][0] - star.pos[0];
          const ry = positions[i][1] - star.pos[1];
          const rz = positions[i][2] - star.pos[2];
          const d2 = rx * rx + ry * ry + rz * rz + star.radiusM * star.radiusM;
          const d = Math.sqrt(d2);
          const invD = 1 / d;
          const flux = star.luminosityW / (4 * Math.PI * d2);
          const areaOverMass = (Math.PI * b.radiusM * b.radiusM) / b.massKg;
          const prBase = (flux * areaOverMass) / c;

          if (this.settings.enableRelativisticDrag) {
            // Radial photon pressure + Poynting-Robertson tangential drag
            const vxRel = velocities[i][0] - star.vel[0];
            const vyRel = velocities[i][1] - star.vel[1];
            const vzRel = velocities[i][2] - star.vel[2];
            const rDotV = (rx * vxRel + ry * vyRel + rz * vzRel) * invD;
            accs[i][0] += prBase * (rx * invD * (1 - rDotV / c) - vxRel / c);
            accs[i][1] += prBase * (ry * invD * (1 - rDotV / c) - vyRel / c);
            accs[i][2] += prBase * (rz * invD * (1 - rDotV / c) - vzRel / c);
          } else {
            // Thermal Yarkovsky azimuthal recoil
            const tx = -rz * invD;
            const tz = rx * invD;
            const yarkAcc = prBase * 0.18;
            accs[i][0] += tx * yarkAcc;
            accs[i][2] += tz * yarkAcc;
          }
        }
      }

      if (customFn) {
        try {
          const extra = customFn(b, this.bodies, G, this.simTimeS);
          if (Array.isArray(extra) && extra.length === 3 && extra.every((v) => Number.isFinite(v))) {
            accs[i][0] += extra[0];
            accs[i][1] += extra[1];
            accs[i][2] += extra[2];
          }
        } catch {
          // ignore faulty user script cleanly
        }
      }
    }

    return accs;
  }

  /** Determine adaptive sub-stepping count using surface-to-surface gap & dynamical timescale. */
  private computeSubSteps(dtSimS: number): number {
    let minTau = Infinity;
    const G = G_SI * this.settings.gMultiplier;
    const alive = this.bodies.filter((b) => b.alive);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const dx = b.pos[0] - a.pos[0];
        const dy = b.pos[1] - a.pos[1];
        const dz = b.pos[2] - a.pos[2];
        const dist = Math.hypot(dx, dy, dz);
        const sumR = a.radiusM + b.radiusM;
        const gap = Math.max(sumR * 0.45, dist - sumR);
        const dvx = b.vel[0] - a.vel[0];
        const dvy = b.vel[1] - a.vel[1];
        const dvz = b.vel[2] - a.vel[2];
        const vRel = Math.hypot(dvx, dvy, dvz) + 1;
        const tauApproach = gap / vRel;
        const tauOrb = Math.sqrt(Math.pow(Math.max(dist, sumR), 3) / Math.max(1, G * (Math.abs(a.massKg) + Math.abs(b.massKg))));
        minTau = Math.min(minTau, tauApproach, tauOrb);
      }
    }
    if (!Number.isFinite(minTau) || minTau <= 0) return 1;
    const needed = Math.ceil(Math.abs(dtSimS) / Math.max(1e-3, minTau * 0.035));
    return Math.max(1, Math.min(this.settings.subStepsMax, needed));
  }

  private stepYoshida4(dt: number): void {
    // 4th-order symplectic Yoshida coefficients
    const w0 = -Math.cbrt(2) / (2 - Math.cbrt(2));
    const w1 = 1 / (2 - Math.cbrt(2));
    const c1 = w1 / 2;
    const c2 = (w0 + w1) / 2;
    const c3 = c2;
    const c4 = c1;
    const d1 = w1;
    const d2 = w0;
    const d3 = w1;

    const drift = (coeff: number) => {
      for (const b of this.bodies) {
        if (!b.alive || b.pinned) continue;
        const tbMul = this.getTimeBubbleMultiplier(b.pos);
        const step = dt * coeff * tbMul;
        b.pos[0] += b.vel[0] * step;
        b.pos[1] += b.vel[1] * step;
        b.pos[2] += b.vel[2] * step;
      }
    };

    const kick = (coeff: number) => {
      const pos = this.bodies.map((b) => b.pos);
      const vel = this.bodies.map((b) => b.vel);
      const acc = this.computeAccelerations(pos, vel);
      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i];
        if (!b.alive || b.pinned) continue;
        const tbMul = this.getTimeBubbleMultiplier(b.pos);
        const step = dt * coeff * tbMul;
        b.acc = acc[i];
        b.vel[0] += acc[i][0] * step;
        b.vel[1] += acc[i][1] * step;
        b.vel[2] += acc[i][2] * step;
      }
    };

    drift(c1);
    kick(d1);
    drift(c2);
    kick(d2);
    drift(c3);
    kick(d3);
    drift(c4);
  }

  private stepVerlet(dt: number): void {
    const pos = this.bodies.map((b) => b.pos);
    const vel = this.bodies.map((b) => b.vel);
    const acc1 = this.computeAccelerations(pos, vel);
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!b.alive || b.pinned) continue;
      const step = dt * this.getTimeBubbleMultiplier(b.pos);
      b.vel[0] += 0.5 * step * acc1[i][0];
      b.vel[1] += 0.5 * step * acc1[i][1];
      b.vel[2] += 0.5 * step * acc1[i][2];
      b.pos[0] += step * b.vel[0];
      b.pos[1] += step * b.vel[1];
      b.pos[2] += step * b.vel[2];
    }
    const pos2 = this.bodies.map((b) => b.pos);
    const vel2 = this.bodies.map((b) => b.vel);
    const acc2 = this.computeAccelerations(pos2, vel2);
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!b.alive || b.pinned) continue;
      const step = dt * this.getTimeBubbleMultiplier(b.pos);
      b.acc = acc2[i];
      b.vel[0] += 0.5 * step * acc2[i][0];
      b.vel[1] += 0.5 * step * acc2[i][1];
      b.vel[2] += 0.5 * step * acc2[i][2];
    }
  }

  private stepRK4(dt: number): void {
    const n = this.bodies.length;
    const p0 = this.bodies.map((b) => [...b.pos] as Vec3);
    const v0 = this.bodies.map((b) => [...b.vel] as Vec3);
    const tbMuls = this.bodies.map((b) => (b.alive && !b.pinned ? this.getTimeBubbleMultiplier(b.pos) : 0));

    const k1v = this.computeAccelerations(p0, v0);
    const k1p = v0;

    const p2 = p0.map((p, i) => vecAdd(p, vecScale(k1p[i], 0.5 * dt * tbMuls[i])));
    const v2 = v0.map((v, i) => vecAdd(v, vecScale(k1v[i], 0.5 * dt * tbMuls[i])));
    const k2v = this.computeAccelerations(p2, v2);
    const k2p = v2;

    const p3 = p0.map((p, i) => vecAdd(p, vecScale(k2p[i], 0.5 * dt * tbMuls[i])));
    const v3 = v0.map((v, i) => vecAdd(v, vecScale(k2v[i], 0.5 * dt * tbMuls[i])));
    const k3v = this.computeAccelerations(p3, v3);
    const k3p = v3;

    const p4 = p0.map((p, i) => vecAdd(p, vecScale(k3p[i], dt * tbMuls[i])));
    const v4 = v0.map((v, i) => vecAdd(v, vecScale(k3v[i], dt * tbMuls[i])));
    const k4v = this.computeAccelerations(p4, v4);
    const k4p = v4;

    for (let i = 0; i < n; i++) {
      const b = this.bodies[i];
      if (!b.alive || b.pinned) continue;
      const step = dt * tbMuls[i];
      b.pos[0] = p0[i][0] + (step / 6) * (k1p[i][0] + 2 * k2p[i][0] + 2 * k3p[i][0] + k4p[i][0]);
      b.pos[1] = p0[i][1] + (step / 6) * (k1p[i][1] + 2 * k2p[i][1] + 2 * k3p[i][1] + k4p[i][1]);
      b.pos[2] = p0[i][2] + (step / 6) * (k1p[i][2] + 2 * k2p[i][2] + 2 * k3p[i][2] + k4p[i][2]);
      b.vel[0] = v0[i][0] + (step / 6) * (k1v[i][0] + 2 * k2v[i][0] + 2 * k3v[i][0] + k4v[i][0]);
      b.vel[1] = v0[i][1] + (step / 6) * (k1v[i][1] + 2 * k2v[i][1] + 2 * k3v[i][1] + k4v[i][1]);
      b.vel[2] = v0[i][2] + (step / 6) * (k1v[i][2] + 2 * k2v[i][2] + 2 * k3v[i][2] + k4v[i][2]);
      b.acc = k1v[i];
    }
  }

  /** Advance entire simulation by `realDtS` seconds of wall-clock frame time. */
  public step(realDtS: number): {
    hadCollision: boolean;
    hadSupernova: boolean;
    hadWormhole: boolean;
    impactSlowed: boolean;
  } {
    const t0 = performance.now();
    let hadCollision = false;
    let hadSupernova = false;
    let hadWormhole = false;
    let impactSlowed = false;

    if (this.paused) {
      this.stats.physicsMs = 0;
      return { hadCollision, hadSupernova, hadWormhole, impactSlowed };
    }

    const clampedFrameDt = Math.min(0.05, Math.max(0.001, realDtS));
    const dtSimTotal = clampedFrameDt * this.timeScale;
    const subSteps = this.computeSubSteps(dtSimTotal);
    this.stats.subStepsLast = subSteps;
    const subDt = dtSimTotal / subSteps;

    // Velocity-dependent 1PN/2.5PN GR forces require RK4 rather than position-only symplectic Yoshida-4
    const useRk4ForGr = this.settings.gravityLaw === "gr_pn" && this.settings.integrator === "yoshida4";

    this.stats.activeSolver = useRk4ForGr
      ? "RK4 (GR 1PN/2.5PN)"
      : this.settings.integrator === "yoshida4"
        ? "Yoshida-4 Symplectic"
        : this.settings.integrator === "rk4_adaptive"
          ? "Adaptive RK4"
          : this.settings.integrator === "barnes_hut"
            ? "Barnes-Hut O(N log N)"
            : "Velocity Verlet";

    for (let s = 0; s < subSteps; s++) {
      const prevPosMap = new Map<string, Vec3>();
      if (this.settings.enableCollisions) {
        for (const b of this.bodies) {
          if (b.alive) prevPosMap.set(b.id, [b.pos[0], b.pos[1], b.pos[2]]);
        }
      }

      if (useRk4ForGr || this.settings.integrator === "rk4_adaptive") {
        this.stepRK4(subDt);
      } else if (this.settings.integrator === "verlet" || this.settings.integrator === "barnes_hut") {
        this.stepVerlet(subDt);
      } else {
        this.stepYoshida4(subDt);
      }

      // Swept-Sphere Continuous Collision Detection (prevents high-velocity tunneling)
      if (this.settings.enableCollisions) {
        const alive = this.bodies.filter((b) => b.alive);
        for (let i = 0; i < alive.length; i++) {
          for (let j = i + 1; j < alive.length; j++) {
            const a = alive[i];
            const b = alive[j];
            if (!a.alive || !b.alive) continue;
            if (a.subtype === "wormhole" || b.subtype === "wormhole") continue;

            const pa0 = prevPosMap.get(a.id) ?? a.pos;
            const pb0 = prevPosMap.get(b.id) ?? b.pos;
            const r0 = vecSub(pb0, pa0);
            const r1 = vecSub(b.pos, a.pos);
            const dr = vecSub(r1, r0);
            const dr2 = vecLenSq(dr);
            const tHit = dr2 > 1e-12 ? Math.max(0, Math.min(1, -vecDot(r0, dr) / dr2)) : 1;
            const closestVec = vecAdd(r0, vecScale(dr, tHit));
            const dMin = vecLen(closestVec);
            const hitDist = (a.radiusM + b.radiusM) * 0.985;

            if (dMin <= hitDist) {
              // Interpolate both bodies to exact moment of closest contact
              if (tHit < 1) {
                a.pos = [
                  pa0[0] + (a.pos[0] - pa0[0]) * tHit,
                  pa0[1] + (a.pos[1] - pa0[1]) * tHit,
                  pa0[2] + (a.pos[2] - pa0[2]) * tHit,
                ];
                b.pos = [
                  pb0[0] + (b.pos[0] - pb0[0]) * tHit,
                  pb0[1] + (b.pos[1] - pb0[1]) * tHit,
                  pb0[2] + (b.pos[2] - pb0[2]) * tHit,
                ];
              }

              // Binary neutron star merger -> Kilonova!
              if (
                (a.subtype === "neutron_star" || a.subtype === "pulsar" || a.subtype === "magnetar") &&
                (b.subtype === "neutron_star" || b.subtype === "pulsar" || b.subtype === "magnetar")
              ) {
                a.massKg += b.massKg;
                b.alive = false;
                b.destroyedAtS = this.simTimeS;
                const kn = triggerSupernova(a, this.bodies, this.simTimeS, true);
                this.shockwaves.push(...kn.shockwaves);
                this.debris.push(...kn.debris);
                this.pushLog(kn.summary);
                hadSupernova = true;
              } else {
                const outcome = resolveCollisionPair(a, b, this.simTimeS, this.settings);
                this.debris.push(...outcome.debris);
                this.shockwaves.push(...outcome.shockwaves);
                if (outcome.spawnedBodies.length > 0 && this.bodies.filter((x) => x.alive).length < 85) {
                  this.bodies.push(...outcome.spawnedBodies);
                }
                for (const l of outcome.logs) this.pushLog(l);
                hadCollision = true;
              }
            }
          }
        }
      }
    }

    if (hadCollision && this.settings.autoSlowOnImpact && Math.abs(this.timeScale) > 3600) {
      this.timeScale = Math.sign(this.timeScale) * 3600;
      impactSlowed = true;
    }

    this.simTimeS += dtSimTotal;

    // Wormhole traversable teleportation
    for (const b of this.bodies) {
      if (!b.alive) continue;
      if (b.wormholeCooldownS > 0) b.wormholeCooldownS = Math.max(0, b.wormholeCooldownS - Math.abs(dtSimTotal));
      if (b.subtype !== "wormhole" || !b.wormholePairId) continue;
      const exitMouth = this.bodies.find((m) => m.alive && m.id === b.wormholePairId);
      if (!exitMouth) continue;
      for (const traveler of this.bodies) {
        if (!traveler.alive || traveler.id === b.id || traveler.id === exitMouth.id) continue;
        if (traveler.wormholeCooldownS > 0) continue;
        if (traveler.subtype === "wormhole" || traveler.pinned) continue;
        const d = vecLen(vecSub(traveler.pos, b.pos));
        if (d < b.radiusM * 1.15) {
          const offset = vecScale(vecNorm(traveler.vel), exitMouth.radiusM * 1.65);
          traveler.pos = vecAdd(exitMouth.pos, offset);
          traveler.trail = [];
          traveler.wormholeCooldownS = Math.max(1e4, Math.abs(dtSimTotal) * 8);
          this.pushLog(`${traveler.name} traversed Wormhole ${b.name} → ${exitMouth.name}!`);
          hadWormhole = true;
        }
      }
    }

    // Tidal heating, tidal locking, oblateness, Roche disruption, and Roche-lobe mass transfer
    const stars = this.bodies.filter((b) => b.alive && (b.category === "star" || b.subtype === "quasar"));
    this.massStreams = [];

    for (const b of this.bodies) {
      if (!b.alive) continue;

      // Spin angle & J2 oblateness update
      const omega = b.rotPeriodS !== 0 ? (2 * Math.PI) / b.rotPeriodS : 0;
      b.rotAngleRad = (b.rotAngleRad + omega * dtSimTotal) % (Math.PI * 2);
      const breakOmega = Math.sqrt((G_SI * Math.max(1, Math.abs(b.massKg))) / Math.pow(Math.max(1, b.radiusM), 3));
      b.oblateness = Math.min(0.42, 0.5 * Math.pow(Math.abs(omega) / Math.max(1e-12, breakOmega), 2));
      b.j2 = Math.max(0, b.oblateness * 0.38);

      // Relativistic time dilation readout
      b.timeDilationFactor = computeRelativisticDilation(
        b,
        this.bodies,
        this.settings.cMultiplier,
        this.settings.gMultiplier,
      );

      // Dominant parent interactions: Tides, Roche Limit, Core Siphon
      const parent = findDominantParent(b, this.bodies);
      if (parent) {
        const dist = Math.max(1, vecLen(vecSub(b.pos, parent.pos)));
        const roche = computeRocheLimit(parent, b);
        b.tidalStress = Math.min(1.5, roche / dist);

        if (this.settings.enableTides && b.category !== "star" && b.category !== "compact") {
          const kep = cartesianToKepler(b, parent, this.settings.gMultiplier);
          const ecc = Math.min(0.85, Math.max(0.001, kep.eccentricity));
          const aOrb =
            kep.semiMajorAxisM > parent.radiusM && Number.isFinite(kep.semiMajorAxisM)
              ? kep.semiMajorAxisM
              : dist;
          const orbitalOmega = Math.sqrt((G_SI * Math.abs(parent.massKg)) / Math.pow(aOrb, 3));
          const k2OverQ =
            b.subtype === "gas_giant" || b.subtype === "ice_giant"
              ? 1e-5
              : b.subtype === "volcanic_moon"
                ? 0.015
                : 0.0005;
          // Exact Peale-Cassen-Reynolds tidal power in Watts: (21/2) * (k2/Q) * (G * M_p^2 * R^5 * n * e^2) / a^6
          const tidalW =
            (21 / 2) *
            k2OverQ *
            ((G_SI * Math.pow(Math.abs(parent.massKg), 2) * Math.pow(b.radiusM, 5) * orbitalOmega * (ecc * ecc)) /
              Math.pow(aOrb, 6));
          b.climate.tidalHeatingW = Math.min(1e16, tidalW);

          // Spin-orbit tidal locking convergence in angular frequency omega (3:2 resonance for eccentric orbits, 1:1 otherwise)
          if (dtSimTotal > 0) {
            const resonanceRatio = ecc > 0.16 ? 1.5 : 1.0;
            const targetOmega = (b.rotPeriodS < 0 ? -1 : 1) * orbitalOmega * resonanceRatio;
            const curOmega = b.rotPeriodS !== 0 ? (2 * Math.PI) / b.rotPeriodS : 0;
            const lockStrength = Math.min(0.05, (dtSimTotal / (1e5 * YEAR_S)) * Math.pow(roche / aOrb, 3) * 120);
            if (lockStrength > 1e-9 && Number.isFinite(targetOmega)) {
              const nextOmega = curOmega + (targetOmega - curOmega) * lockStrength;
              if (Math.abs(nextOmega) > 1e-12) {
                b.rotPeriodS = (2 * Math.PI) / nextOmega;
              }
            }
          }
        }

        // Roche-limit shattering
        if (
          this.settings.enableRoche &&
          !b.pinned &&
          b.category !== "star" &&
          b.category !== "compact" &&
          b.category !== "spacecraft" &&
          b.subtype !== "gas_giant" &&
          dist < roche * 0.92
        ) {
          const frag = shatterByTidalOrSpin(b, parent, "roche", this.simTimeS);
          this.debris.push(...frag.debris);
          this.pushLog(frag.log);
          continue;
        }

        // Roche-lobe overflow / Core-siphon mass transfer for close stars or hot Jupiters
        if (
          (b.subtype === "gas_giant" || b.category === "star") &&
          dist < Math.max(parent.radiusM * 5.2, roche * 1.15)
        ) {
          const transferKg = Math.min(b.massKg * 0.0005, Math.abs(b.massKg) * 0.0002 * (Math.abs(dtSimTotal) / YEAR_S));
          if (transferKg > 0) {
            b.massKg = Math.max(1e20, b.massKg - transferKg);
            parent.massKg += transferKg;
            this.massStreams.push({
              id: `stream-${b.id}-${parent.id}`,
              donorId: b.id,
              accretorId: parent.id,
              rateKgS: transferKg / Math.max(1, Math.abs(dtSimTotal)),
              colorHex: b.category === "star" ? "#38bdf8" : "#fb923c",
              active: true,
            });
          }
        }
      } else {
        b.tidalStress = 0;
      }

      // Stellar evolution & Hawking radiation
      stepStellarAndCompactPhysics(b, dtSimTotal, this.simTimeS, this.settings, (star, kind) => {
        const sn = triggerSupernova(star, this.bodies, this.simTimeS, kind === "kilonova", kind ?? "auto");
        this.shockwaves.push(...sn.shockwaves);
        this.debris.push(...sn.debris);
        this.pushLog(sn.summary);
        hadSupernova = true;
      });
    }

    // Climate, Astrobiology, Civilizations (strictly forward-time & uninflated at slow-motion speeds)
    if (dtSimTotal > 0) {
      this.climateAccumS += dtSimTotal;
      if (this.climateAccumS > 0) {
        const cDt = this.climateAccumS;
        for (const b of this.bodies) {
          if (!b.alive) continue;
          stepClimateAndGeology(b, stars, cDt, this.simTimeS, this.settings);
          stepAstrobiology(b, stars, cDt, this.simTimeS, this.settings);
          stepCivilizations(b, this.bodies, cDt, this.settings, (m) => this.pushLog(m));
        }
        this.climateAccumS = 0;
      }
    }

    // Step Debris / SPH Particles (with Lorentz magnetosphere force & Lithopanspermia!)
    this.stepDebris(dtSimTotal);

    // Update orbital trails
    this.trailAccumS += realDtS;
    if (this.trailAccumS >= 0.04) {
      this.trailAccumS = 0;
      for (const b of this.bodies) {
        if (!b.alive) continue;
        const last = b.trail[b.trail.length - 1];
        if (!last || vecLen(vecSub(b.pos, last)) > Math.max(b.radiusM * 0.4, 1e4)) {
          b.trail.push([b.pos[0], b.pos[1], b.pos[2]]);
        }
        while (b.trail.length > this.maxTrailPoints) b.trail.shift();
      }
    }

    // Compute LIGO-style quadrupole Gravitational Wave Strain (h+, hx)
    this.computeGravitationalWaves();

    // Evaluate Timeline Sequencer Triggers
    this.evaluateTimelineTriggers();

    // Advance volumetric shockwave wall-clock progress & prune expired blasts
    for (const sw of this.shockwaves) {
      sw.realAgeS = (sw.realAgeS ?? 0) + clampedFrameDt;
    }
    this.shockwaves = this.shockwaves.filter(
      (sw) => (sw.realAgeS ?? 0) < (sw.realDurationS ?? 5),
    );

    // Record persistent telemetry periodically
    this.telemetryAccumS += realDtS;
    if (this.telemetryAccumS >= 0.35) {
      this.telemetryAccumS = 0;
      this.recordTelemetrySample();
    }

    this.computeTotalEnergy();
    if (this.initialEnergyJ && Math.abs(this.initialEnergyJ) > 1) {
      this.stats.energyDriftPct =
        ((this.lastEnergyJ - this.initialEnergyJ) / Math.abs(this.initialEnergyJ)) * 100;
    }
    this.stats.bodyCount = this.bodies.filter((b) => b.alive).length;
    this.stats.debrisCount = this.debris.length;
    this.stats.physicsMs = performance.now() - t0;

    return { hadCollision, hadSupernova, hadWormhole, impactSlowed };
  }

  private stepDebris(dtSimS: number): void {
    if (this.debris.length === 0) return;
    const G = G_SI * this.settings.gMultiplier;
    const majorBodies = this.bodies.filter(
      (b) => b.alive && (Math.abs(b.massKg) > 1e20 || b.isGalaxyCore || b.climate.magneticFieldT > 1e-3),
    );
    const galaxyCores = majorBodies.filter((b) => b.isGalaxyCore || Math.abs(b.massKg) > 1e33);

    const debrisSubSteps = Math.max(1, Math.min(12, Math.ceil(Math.abs(dtSimS) / 2400)));
    const galacticSubSteps = Math.max(1, Math.min(6, Math.ceil(Math.abs(dtSimS) / 4e4)));
    const nextDebris: DebrisParticle[] = [];

    for (const p of this.debris) {
      p.ageS += Math.abs(dtSimS);
      if (p.ageS > p.maxAgeS) continue;

      const isGalactic = p.kind === "star" || p.kind === "nebula";
      const attractors = isGalactic && galaxyCores.length > 0 ? galaxyCores : majorBodies;
      const nSub = isGalactic && galaxyCores.length > 0 ? galacticSubSteps : debrisSubSteps;
      const tbMul = this.getTimeBubbleMultiplier(p.pos);
      const step = (dtSimS / nSub) * tbMul;
      let absorbed = false;
      let closestHostD = Infinity;
      let closestOtherD = Infinity;
      let closestOtherScale = 1e12;

      for (let s = 0; s < nSub; s++) {
        let ax = 0;
        let ay = 0;
        let az = 0;

        for (const b of attractors) {
          const dx = b.pos[0] - p.pos[0];
          const dy = b.pos[1] - p.pos[1];
          const dz = b.pos[2] - p.pos[2];
          const d2Raw = dx * dx + dy * dy + dz * dz;
          const dRaw = Math.sqrt(d2Raw);

          if (isGalactic && b.isGalaxyCore) {
            if (b.id === p.parentStarId) {
              if (dRaw < closestHostD) closestHostD = dRaw;
            } else if (dRaw < closestOtherD) {
              closestOtherD = dRaw;
              closestOtherScale = b.haloNfw?.scaleRadiusM ?? 1e12;
            }
          }

          // Check physical surface capture / impact onto planet or star
          if (dRaw < b.radiusM * 0.99 && !isGalactic) {
            if (p.hasLifeSpores) {
              checkPanspermiaCapture(p, this.bodies, (world) => {
                this.pushLog(`Lithopanspermia! Microbial spores seeded life on ${world.name}!`);
              });
            }
            b.massKg += Math.max(0, p.massKg);
            b.impactGlow = Math.min(1, b.impactGlow + 0.012);
            absorbed = true;
            break;
          }

          const softR = isGalactic ? Math.max(b.radiusM * 1.5, (b.haloNfw?.scaleRadiusM ?? 1e11) * 0.08) : b.radiusM * 0.2;
          const r2 = d2Raw + softR * softR;
          const r = Math.sqrt(r2);
          let massEff = b.massKg;
          if (b.haloNfw) {
            const x = r / Math.max(1e6, b.haloNfw.scaleRadiusM);
            massEff += b.haloNfw.massKg * (Math.log(1 + x) - x / (1 + x));
          }
          const f = (G * massEff) / (r2 * r);
          ax += f * dx;
          ay += f * dy;
          az += f * dz;

          // Electromagnetic Lorentz force on charged dust / plasma plumes around magnetospheres
          if (!isGalactic && this.settings.enableLorentz && p.charge !== 0 && b.climate.dynamoActive && r < b.radiusM * 18) {
            const bField: Vec3 = [0, b.climate.magneticFieldT * Math.pow(b.radiusM / r, 3), 0];
            const vRel = vecSub(p.vel, b.vel);
            const lorentz = vecCross(vRel, bField);
            const qOverM = p.charge * 0.008;
            ax += lorentz[0] * qOverM;
            ay += lorentz[1] * qOverM;
            az += lorentz[2] * qOverM;
          }
        }

        if (absorbed) break;

        // Symplectic leapfrog kick-drift update
        p.vel[0] += ax * step;
        p.vel[1] += ay * step;
        p.vel[2] += az * step;
        p.pos[0] += p.vel[0] * step;
        p.pos[1] += p.vel[1] * step;
        p.pos[2] += p.vel[2] * step;
      }

      if (absorbed) continue;

      // Dynamic tidal starburst ignition during galactic close passages & merger
      if (isGalactic && galaxyCores.length >= 2) {
        const compressed =
          closestOtherD < closestOtherScale * 2.2 && closestHostD < closestOtherScale * 2.6;
        if (compressed) {
          p.starburst = Math.min(1, (p.starburst ?? 0) + 0.08);
          if (p.starburst > 0.35 && p.kind === "nebula") {
            p.colorHex = p.tempK > 9500 ? "#93c5fd" : "#f472b6";
          }
        } else if ((p.starburst ?? 0) > 0) {
          p.starburst = Math.max(0, (p.starburst ?? 0) - 0.015);
        }
      }

      // Blackbody radiative cooling & equatorial ring plane damping
      if (p.tempK > 300 && !isGalactic) {
        p.tempK = Math.max(220, p.tempK - Math.abs(dtSimS * tbMul) * 0.0025);
        if (p.kind === "magma") {
          p.colorHex = p.tempK > 650 ? kelvinToHex(Math.max(850, p.tempK)) : "#94a3b8";
        }
      }

      if (p.kind === "magma" || p.kind === "rock" || p.kind === "ice") {
        const host = majorBodies.find(
          (b) => b.category === "planet" && vecLen(vecSub(p.pos, b.pos)) < b.radiusM * 12,
        );
        if (host) {
          const damp = Math.min(0.06, (Math.abs(dtSimS) / (30 * 86400)) * 0.02);
          p.vel[1] += (host.vel[1] - p.vel[1]) * damp;
        }
      }

      nextDebris.push(p);
    }

    // Cap debris pool at 12,000 for rich spiral galaxies at 60fps
    this.debris = nextDebris.length > 12000 ? nextDebris.slice(nextDebris.length - 12000) : nextDebris;
  }

  private computeGravitationalWaves(): void {
    const heavy = this.bodies
      .filter((b) => b.alive && Math.abs(b.massKg) > 1e29)
      .sort((a, b) => Math.abs(b.massKg) - Math.abs(a.massKg));
    if (heavy.length < 2) {
      this.gwStrainPlus = 0;
      this.gwStrainCross = 0;
      return;
    }
    const a = heavy[0];
    const b = heavy[1];
    const rVec = vecSub(b.pos, a.pos);
    const vVec = vecSub(b.vel, a.vel);
    const r = Math.max(1e4, vecLen(rVec));
    const v2 = vecLenSq(vVec);
    const G = G_SI * this.settings.gMultiplier;
    const c = C_SI * Math.max(0.05, this.settings.cMultiplier);
    const mu = (a.massKg * b.massKg) / Math.max(1, a.massKg + b.massKg);
    const dObs = 100 * LY_M; // fiducial observer distance
    const amp = (4 * G * mu * v2) / (Math.pow(c, 4) * dObs) + (4 * G * G * a.massKg * b.massKg) / (Math.pow(c, 4) * r * dObs);
    const phase = Math.atan2(rVec[2], rVec[0]) * 2;
    this.gwStrainPlus = amp * Math.cos(phase);
    this.gwStrainCross = amp * Math.sin(phase);
  }

  private computeTotalEnergy(): void {
    const G = G_SI * this.settings.gMultiplier;
    let ke = 0;
    let pe = 0;
    const alive = this.bodies.filter((b) => b.alive);
    for (let i = 0; i < alive.length; i++) {
      const bi = alive[i];
      ke += 0.5 * Math.abs(bi.massKg) * vecLenSq(bi.vel);
      for (let j = i + 1; j < alive.length; j++) {
        const bj = alive[j];
        const isGalCoreInPair = bi.isGalaxyCore || bj.isGalaxyCore;
        const maxScale = Math.max(bi.haloNfw?.scaleRadiusM ?? 0, bj.haloNfw?.scaleRadiusM ?? 0);
        const pairSoft = isGalCoreInPair
          ? Math.max(bi.radiusM, bj.radiusM, maxScale * 0.08)
          : Math.min(this.settings.softeningM, 0.08 * (bi.radiusM + bj.radiusM));
        const rRaw = vecLen(vecSub(bi.pos, bj.pos));
        const d = Math.sqrt(rRaw * rRaw + pairSoft * pairSoft);
        pe -= (G * bi.massKg * bj.massKg) / d;
        if (bj.haloNfw) {
          const rs = Math.max(1e6, bj.haloNfw.scaleRadiusM);
          pe -= ((G * bj.haloNfw.massKg * bi.massKg) / d) * Math.log(1 + d / rs);
        }
        if (bi.haloNfw) {
          const rs = Math.max(1e6, bi.haloNfw.scaleRadiusM);
          pe -= ((G * bi.haloNfw.massKg * bj.massKg) / d) * Math.log(1 + d / rs);
        }
      }
    }
    this.lastEnergyJ = ke + pe;
  }

  private recordTelemetrySample(): void {
    const bodiesMap: TelemetrySample["bodies"] = {};
    for (const b of this.bodies) {
      const parent = findDominantParent(b, this.bodies);
      const dist = parent ? vecLen(vecSub(b.pos, parent.pos)) : vecLen(b.pos);
      const speed = vecLen(b.vel);
      const kep = parent ? cartesianToKepler(b, parent, this.settings.gMultiplier) : null;
      const totalGas = Math.max(1e-6, b.composition.n2 + b.composition.o2 + b.composition.co2);
      bodiesMap[b.id] = {
        id: b.id,
        name: b.name,
        massKg: b.massKg,
        radiusM: b.radiusM,
        tempK: b.climate.meanTempK || b.temperatureK,
        semiMajorAxisM: kep && Number.isFinite(kep.semiMajorAxisM) ? Math.abs(kep.semiMajorAxisM) : dist,
        eccentricity: kep ? Math.min(0.99, Math.max(0, kep.eccentricity)) : 0,
        speedMs: speed,
        habitability: b.biosphere.habitabilityIndex,
        kardashev: b.civilization.kardashev,
        o2Pct: (b.composition.o2 / totalGas) * 100,
        co2Pct: (b.composition.co2 / totalGas) * 100,
        n2Pct: (b.composition.n2 / totalGas) * 100,
        alive: b.alive,
      };
    }

    this.telemetryHistory.push({
      timeS: this.simTimeS,
      totalEnergyJ: this.lastEnergyJ,
      gwStrainPlus: this.gwStrainPlus,
      gwStrainCross: this.gwStrainCross,
      bodies: bodiesMap,
    });
    if (this.telemetryHistory.length > 260) {
      this.telemetryHistory.shift();
    }
  }

  private evaluateTimelineTriggers(): void {
    for (const ev of this.timeline) {
      if (!ev.enabled || ev.fired) continue;
      const target = this.bodies.find((b) => b.id === ev.targetId && b.alive);
      let triggered = false;
      if (ev.triggerType === "time" && this.simTimeS >= ev.triggerValue) triggered = true;
      if (target && ev.triggerType === "temp_below" && target.climate.meanTempK <= ev.triggerValue) triggered = true;
      if (target && ev.triggerType === "temp_above" && target.climate.meanTempK >= ev.triggerValue) triggered = true;
      if (target && ev.secondaryId && ev.triggerType === "distance_below") {
        const sec = this.bodies.find((b) => b.id === ev.secondaryId && b.alive);
        if (sec && vecLen(vecSub(target.pos, sec.pos)) <= ev.triggerValue) triggered = true;
      }

      if (!triggered) continue;
      ev.fired = true;

      if (ev.action === "pause") {
        this.paused = true;
        this.pushLog(`Timeline Event "${ev.label}" paused simulation.`);
      } else if (target) {
        if (ev.action === "supernova") {
          const sn = triggerSupernova(target, this.bodies, this.simTimeS, false);
          this.shockwaves.push(...sn.shockwaves);
          this.debris.push(...sn.debris);
          this.pushLog(`Timeline Event "${ev.label}": ${sn.summary}`);
        } else if (ev.action === "laser") {
          target.climate.meanTempK += 180;
          target.temperatureK += 180;
          target.impactGlow = Math.min(1, target.impactGlow + 0.65);
          this.pushLog(`Timeline Event "${ev.label}": Fired orbital laser at ${target.name}.`);
        } else if (ev.action === "deploy_mirrors") {
          target.civilization.terraforming.orbitalMirrors += 2;
          this.pushLog(`Timeline Event "${ev.label}": Deployed orbital mirrors around ${target.name}.`);
        } else if (ev.action === "deploy_sunshade") {
          target.civilization.terraforming.l1Sunshade += 2;
          this.pushLog(`Timeline Event "${ev.label}": Deployed L1 sunshade for ${target.name}.`);
        } else if (ev.action === "explode") {
          const out = applyWeaponAction(target, "explode", 1, this.simTimeS);
          this.debris.push(...out.debris);
          this.shockwaves.push(...out.shockwaves);
          this.pushLog(`Timeline Event "${ev.label}": ${out.log}`);
        }
      }
    }
  }
}

export { vecDot, vecLen, vecSub, L_SUN };
