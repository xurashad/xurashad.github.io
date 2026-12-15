import {
  AU_M,
  C_SI,
  DAY_S,
  G_SI,
  L_SUN,
  M_EARTH,
  M_JUPITER,
  M_SUN,
  R_EARTH,
  R_JUPITER,
  R_SUN,
  SIGMA_SB,
  YEAR_S,
  createBody,
  kelvinToHex,
} from "./constants";
import { findDominantParent, keplerToCartesian, vecAdd, vecLen, vecSub } from "./orbitalMath";
import type { CelestialBody, DebrisParticle, PhysicsSettings } from "./types";

export type DatasetCategory =
  | "Exoplanets"
  | "Solar Minor Bodies"
  | "Gaia Stars"
  | "LIGO Mergers"
  | "NASA Missions";

export interface DatasetEntry {
  id: string;
  name: string;
  category: DatasetCategory;
  source: string;
  subtitle: string;
  summary: string;
  accentHex: string;
  defaultTimeScale?: number;
  physicsOverrides?: Partial<PhysicsSettings>;
  buildSystem: () => { bodies: CelestialBody[]; debris?: DebrisParticle[]; focusId: string };
  spawnSingleInto?: (existing: CelestialBody[], gMul: number) => CelestialBody[];
}

interface ExoPlanetRow {
  name: string;
  mEarth: number;
  rEarth: number;
  aAu: number;
  ecc: number;
  incDeg: number;
  tempK: number;
  color: string;
}

function makeExoSystem(opts: {
  id: string;
  starName: string;
  starMassSun: number;
  starRadSun: number;
  starTempK: number;
  starSubtype?: "main_sequence" | "pulsar";
  planets: ExoPlanetRow[];
}): { bodies: CelestialBody[]; focusId: string } {
  const mS = opts.starMassSun * M_SUN;
  const rS = opts.starRadSun * R_SUN;
  const tS = opts.starTempK;
  const lum =
    opts.starSubtype === "pulsar"
      ? 0.45 * L_SUN
      : 4 * Math.PI * rS * rS * SIGMA_SB * Math.pow(tS, 4);

  const star = createBody({
    id: `${opts.id}-star`,
    name: opts.starName,
    category: opts.starSubtype === "pulsar" ? "compact" : "star",
    subtype: opts.starSubtype ?? "main_sequence",
    massKg: mS,
    radiusM: opts.starSubtype === "pulsar" ? 12000 : rS,
    luminosityW: lum,
    temperatureK: tS,
    rotPeriodS: opts.starSubtype === "pulsar" ? 0.0062 : 18 * DAY_S,
  });

  const bodies: CelestialBody[] = [star];
  opts.planets.forEach((p, idx) => {
    const pM = p.mEarth * M_EARTH;
    const pR = p.rEarth * R_EARTH;
    const kep = keplerToCartesian(mS, pM, p.aAu * AU_M, p.ecc, p.incDeg, 0, idx * 41, (idx * 137.5) % 360);
    const isGas = p.rEarth > 3.6;
    const isSubNeptune = p.rEarth > 1.9 && p.rEarth <= 3.6;
    const isHab = !isGas && !isSubNeptune && p.tempK >= 185 && p.tempK <= 325;
    bodies.push(
      createBody({
        id: `${opts.id}-p${idx}`,
        name: p.name,
        category: "planet",
        subtype: isGas ? "gas_giant" : isSubNeptune ? "ice_giant" : isHab ? "ocean_world" : "terrestrial",
        massKg: pM,
        radiusM: pR,
        pos: kep.pos,
        vel: kep.vel,
        temperatureK: p.tempK,
        colorHex: p.color,
        visualProfile: isGas
          ? "jupiter"
          : isSubNeptune
            ? p.tempK < 260
              ? "uranus"
              : "neptune"
            : isHab
              ? undefined
              : p.tempK > 700
                ? "io"
                : "mars",
        parentId: star.id,
        composition: isHab
          ? {
              iron: 0.32,
              silicate: 0.65,
              water: 0.032,
              n2: 0.76,
              o2: 0.18,
              co2: p.tempK < 240 ? 0.04 : 0.001,
              ch4: 0.0001,
              nh3: 0,
              hydrogenHelium: 0,
            }
          : undefined,
        climate: {
          meanTempK: p.tempK,
          surfacePressurePa: isGas || isSubNeptune ? 1e8 : isHab ? 1.2e5 : 2e4,
          oceanCoverage: isHab ? 0.68 : 0,
          cloudCoverage: isHab ? 0.45 : isGas || isSubNeptune ? 0.92 : 0.08,
          greenhouseK: isHab ? (p.tempK < 240 ? 38 : 26) : 0,
        },
        biosphere: isHab
          ? { active: true, habitabilityIndex: 0.84, era: "terrestrial", floraBiomass: 0.62 }
          : undefined,
      }),
    );
  });

  // Zero-momentum barycentric centering so massive multi-planet systems (Kepler-90, HR 8799, 55 Cnc) stay stationary
  let totalM = 0;
  let momX = 0;
  let momY = 0;
  let momZ = 0;
  for (const b of bodies) {
    totalM += b.massKg;
    momX += b.massKg * b.vel[0];
    momY += b.massKg * b.vel[1];
    momZ += b.massKg * b.vel[2];
  }
  if (totalM > 0) {
    const dvx = momX / totalM;
    const dvy = momY / totalM;
    const dvz = momZ / totalM;
    for (const b of bodies) {
      b.vel[0] -= dvx;
      b.vel[1] -= dvy;
      b.vel[2] -= dvz;
    }
  }

  return { bodies, focusId: star.id };
}

function makeMinorBodySpawner(spec: {
  id: string;
  name: string;
  category: "dwarf" | "asteroid" | "comet";
  subtype: "terrestrial" | "icy_moon" | "irregular_asteroid" | "comet";
  massKg: number;
  radiusM: number;
  aAu: number;
  ecc: number;
  incDeg: number;
  tempK: number;
  color: string;
  rings?: boolean;
}) {
  return (existing: CelestialBody[], gMul: number): CelestialBody[] => {
    const sun =
      existing.find((b) => b.alive && (b.category === "star" || b.id === "sun")) ??
      existing.find((b) => b.alive);
    const mHost = sun ? Math.abs(sun.massKg) : M_SUN;
    const pPos = sun ? sun.pos : ([0, 0, 0] as [number, number, number]);
    const pVel = sun ? sun.vel : ([0, 0, 0] as [number, number, number]);

    // Hyperbolic interstellar visitors use e > 1 vis-viva launch near perihelion
    let relPos: [number, number, number];
    let relVel: [number, number, number];
    if (spec.ecc >= 1) {
      const rp = spec.aAu * AU_M;
      const vInf = 26300; // ~26 km/s hyperbolic excess
      const vPeri = Math.sqrt((2 * G_SI * gMul * mHost) / rp + vInf * vInf);
      const inc = (spec.incDeg * Math.PI) / 180;
      relPos = [rp, 0.08 * AU_M, -0.45 * AU_M];
      relVel = [-vPeri * 0.28, vPeri * Math.sin(inc) * 0.65, vPeri * 0.85];
    } else {
      const kep = keplerToCartesian(mHost, spec.massKg, spec.aAu * AU_M, spec.ecc, spec.incDeg, 15, 25, 45, gMul);
      relPos = kep.pos;
      relVel = kep.vel;
    }

    const body = createBody({
      name: spec.name,
      category: spec.category,
      subtype: spec.subtype,
      massKg: spec.massKg,
      radiusM: spec.radiusM,
      pos: vecAdd(pPos, relPos),
      vel: vecAdd(pVel, relVel),
      temperatureK: spec.tempK,
      colorHex: spec.color,
      visualProfile: spec.subtype === "icy_moon" ? "moon" : "mercury",
      parentId: sun?.id ?? null,
      rings: spec.rings
        ? {
            innerRadiusM: spec.radiusM * 2.1,
            outerRadiusM: spec.radiusM * 2.7,
            colorHex: "#cbd5e1",
            opacity: 0.65,
            tiltDeg: 0,
            gaps: [0.5],
            particleCount: 400,
          }
        : null,
    });
    return [body];
  };
}

export const DATASET_CATALOG: DatasetEntry[] = [
  // 1. EXOPLANETS & MULTI-PLANET SYSTEMS (NASA Exoplanet Archive)
  {
    id: "exo-kepler-90",
    name: "Kepler-90 (8-Planet Compact System)",
    category: "Exoplanets",
    source: "NASA Exoplanet Archive",
    subtitle: "G0V Star · 8 Confirmed Planets within 1.01 AU",
    summary: "Real 8-planet solar-system analog packed inside Earth's orbital distance (b–g hot inner zone; giant Kepler-90 h at inner edge of the Optimistic HZ).",
    accentHex: "#38bdf8",
    defaultTimeScale: DAY_S * 3,
    buildSystem: () =>
      makeExoSystem({
        id: "k90",
        starName: "Kepler-90",
        starMassSun: 1.2,
        starRadSun: 1.2,
        starTempK: 6080,
        planets: [
          { name: "Kepler-90 b", mEarth: 2.3, rEarth: 1.31, aAu: 0.0762, ecc: 0.02, incDeg: 0.4, tempK: 1056, color: "#fb923c" },
          { name: "Kepler-90 c", mEarth: 2.0, rEarth: 1.18, aAu: 0.0881, ecc: 0.02, incDeg: 0.5, tempK: 981, color: "#f97316" },
          { name: "Kepler-90 i", mEarth: 2.5, rEarth: 1.32, aAu: 0.1234, ecc: 0.02, incDeg: 0.8, tempK: 825, color: "#ef4444" },
          { name: "Kepler-90 d", mEarth: 9.0, rEarth: 2.88, aAu: 0.3178, ecc: 0.03, incDeg: 0.3, tempK: 518, color: "#a78bfa" },
          { name: "Kepler-90 e", mEarth: 7.5, rEarth: 2.67, aAu: 0.4235, ecc: 0.03, incDeg: 0.4, tempK: 448, color: "#60a5fa" },
          { name: "Kepler-90 f", mEarth: 8.5, rEarth: 2.89, aAu: 0.5198, ecc: 0.03, incDeg: 0.6, tempK: 405, color: "#38bdf8" },
          { name: "Kepler-90 g", mEarth: 15.0, rEarth: 8.13, aAu: 0.736, ecc: 0.04, incDeg: 0.2, tempK: 340, color: "#d6a46c" },
          { name: "Kepler-90 h", mEarth: 203.0, rEarth: 11.32, aAu: 1.005, ecc: 0.04, incDeg: 0.4, tempK: 292, color: "#f59e0b" },
        ],
      }),
  },
  {
    id: "exo-kepler-186",
    name: "Kepler-186 (5-Planet Habitable Zone System)",
    category: "Exoplanets",
    source: "NASA Exoplanet Archive",
    subtitle: "M1V Red Dwarf · Earth-Sized Kepler-186 f in Conservative HZ",
    summary: "Historic discovery (Quintana et al. 2014): first validated Earth-size rocky planet (Kepler-186 f, 1.17 R⊕, 0.41 AU) inside an M-dwarf's Conservative Habitable Zone.",
    accentHex: "#22c55e",
    defaultTimeScale: DAY_S * 1.5,
    buildSystem: () =>
      makeExoSystem({
        id: "k186",
        starName: "Kepler-186",
        starMassSun: 0.544,
        starRadSun: 0.523,
        starTempK: 3755,
        planets: [
          { name: "Kepler-186 b", mEarth: 1.24, rEarth: 1.07, aAu: 0.0394, ecc: 0.01, incDeg: 0.2, tempK: 579, color: "#fb7185" },
          { name: "Kepler-186 c", mEarth: 2.1, rEarth: 1.25, aAu: 0.06, ecc: 0.01, incDeg: 0.3, tempK: 470, color: "#f97316" },
          { name: "Kepler-186 d", mEarth: 2.98, rEarth: 1.4, aAu: 0.0899, ecc: 0.02, incDeg: 0.2, tempK: 384, color: "#eab308" },
          { name: "Kepler-186 e", mEarth: 2.15, rEarth: 1.27, aAu: 0.127, ecc: 0.02, incDeg: 0.3, tempK: 323, color: "#38bdf8" },
          { name: "Kepler-186 f", mEarth: 1.71, rEarth: 1.17, aAu: 0.41, ecc: 0.04, incDeg: 0.1, tempK: 248, color: "#34d399" },
        ],
      }),
  },
  {
    id: "exo-hr-8799",
    name: "HR 8799 (Direct-Imaged Super-Jupiters)",
    category: "Exoplanets",
    source: "Keck / Gemini Observatory",
    subtitle: "A5V Star · 4 Young Giant Planets (14–68 AU)",
    summary: "Famous young 30-Myr star orbited by four massive 5–10 M_Jup super-Jupiters captured in 1:2:4:8 Laplace orbital resonance.",
    accentHex: "#f59e0b",
    defaultTimeScale: YEAR_S * 12,
    buildSystem: () =>
      makeExoSystem({
        id: "hr8799",
        starName: "HR 8799",
        starMassSun: 1.47,
        starRadSun: 1.34,
        starTempK: 7430,
        planets: [
          { name: "HR 8799 e", mEarth: 2860, rEarth: 13.0, aAu: 16.2, ecc: 0.12, incDeg: 2.5, tempK: 1150, color: "#fbbf24" },
          { name: "HR 8799 d", mEarth: 2860, rEarth: 13.2, aAu: 27.0, ecc: 0.11, incDeg: 1.8, tempK: 980, color: "#f97316" },
          { name: "HR 8799 c", mEarth: 2540, rEarth: 12.8, aAu: 41.4, ecc: 0.05, incDeg: 1.2, tempK: 890, color: "#e879f9" },
          { name: "HR 8799 b", mEarth: 1900, rEarth: 12.1, aAu: 68.0, ecc: 0.02, incDeg: 0.9, tempK: 810, color: "#a855f7" },
        ],
      }),
  },
  {
    id: "exo-psr-b1257",
    name: "PSR B1257+12 (Lich Pulsar Planets)",
    category: "Exoplanets",
    source: "Arecibo Pulsar Timing Catalog",
    subtitle: "Millisecond Pulsar · 3 Post-Supernova Worlds",
    summary: "First exoplanets ever confirmed (1992): Draugr, Poltergeist & Phobetor orbiting a 6.2 ms spinning pulsar remnant.",
    accentHex: "#00e5ff",
    defaultTimeScale: DAY_S * 2,
    buildSystem: () =>
      makeExoSystem({
        id: "lich",
        starName: "PSR B1257+12 (Lich)",
        starMassSun: 1.4,
        starRadSun: 0.00002,
        starTempK: 580000,
        starSubtype: "pulsar",
        planets: [
          { name: "Draugr (b)", mEarth: 0.02, rEarth: 0.34, aAu: 0.19, ecc: 0.0, incDeg: 0.1, tempK: 520, color: "#94a3b8" },
          { name: "Poltergeist (c)", mEarth: 4.3, rEarth: 1.55, aAu: 0.36, ecc: 0.018, incDeg: 0.2, tempK: 390, color: "#38bdf8" },
          { name: "Phobetor (d)", mEarth: 3.9, rEarth: 1.5, aAu: 0.46, ecc: 0.025, incDeg: 0.4, tempK: 340, color: "#818cf8" },
        ],
      }),
  },
  {
    id: "exo-toi-700",
    name: "TOI-700 (TESS Habitable Worlds)",
    category: "Exoplanets",
    source: "NASA TESS Mission",
    subtitle: "M2V Red Dwarf · Earth-Sized TOI-700 d & e",
    summary: "Two Earth-sized rocky worlds orbiting inside a quiet M-dwarf habitable zone 101 light-years away.",
    accentHex: "#34d399",
    defaultTimeScale: DAY_S * 2,
    buildSystem: () =>
      makeExoSystem({
        id: "toi700",
        starName: "TOI-700",
        starMassSun: 0.415,
        starRadSun: 0.42,
        starTempK: 3480,
        planets: [
          { name: "TOI-700 b", mEarth: 1.25, rEarth: 0.91, aAu: 0.0677, ecc: 0.02, incDeg: 0.2, tempK: 416, color: "#c85b3a" },
          { name: "TOI-700 c", mEarth: 7.9, rEarth: 2.6, aAu: 0.0929, ecc: 0.02, incDeg: 0.3, tempK: 356, color: "#60a5fa" },
          { name: "TOI-700 e", mEarth: 0.82, rEarth: 0.95, aAu: 0.134, ecc: 0.01, incDeg: 0.1, tempK: 295, color: "#34d399" },
          { name: "TOI-700 d", mEarth: 1.72, rEarth: 1.07, aAu: 0.163, ecc: 0.03, incDeg: 0.2, tempK: 268, color: "#2b7fff" },
        ],
      }),
  },
  {
    id: "exo-55-cancri",
    name: "55 Cancri (Diamond Super-Earth & 5 Planets)",
    category: "Exoplanets",
    source: "NASA Exoplanet Archive",
    subtitle: "Binary G8V System · Lava Carbon Planet 55 Cnc e",
    summary: "Contains ultra-short-period carbon super-Earth Janssen (55 Cnc e, 18 hr orbit) plus four outer gas giants.",
    accentHex: "#fb7185",
    defaultTimeScale: DAY_S * 4,
    buildSystem: () =>
      makeExoSystem({
        id: "55cnc",
        starName: "55 Cancri A",
        starMassSun: 0.905,
        starRadSun: 0.943,
        starTempK: 5172,
        planets: [
          { name: "55 Cnc e (Janssen)", mEarth: 7.99, rEarth: 1.88, aAu: 0.0154, ecc: 0.05, incDeg: 1.0, tempK: 1958, color: "#fb7185" },
          { name: "55 Cnc b (Galileo)", mEarth: 263.9, rEarth: 11.4, aAu: 0.115, ecc: 0.01, incDeg: 0.4, tempK: 700, color: "#f59e0b" },
          { name: "55 Cnc c (Brahe)", mEarth: 54.5, rEarth: 7.2, aAu: 0.241, ecc: 0.05, incDeg: 0.8, tempK: 480, color: "#cbd5e1" },
          { name: "55 Cnc f (Harriot)", mEarth: 45.0, rEarth: 6.8, aAu: 0.788, ecc: 0.08, incDeg: 0.6, tempK: 278, color: "#38bdf8" },
          { name: "55 Cnc d (Lipperhey)", mEarth: 992.0, rEarth: 12.1, aAu: 5.77, ecc: 0.02, incDeg: 0.5, tempK: 105, color: "#d8a06e" },
        ],
      }),
  },

  // 2. SOLAR MINOR BODIES, DWARFS & INTERSTELLAR VISITORS (IAU MPC / JPL)
  {
    id: "mb-pluto-charon",
    name: "Pluto–Charon Binary Dwarf System",
    category: "Solar Minor Bodies",
    source: "IAU / NASA New Horizons",
    subtitle: "Outer Kuiper Belt · Mutual Tidally Locked Binary",
    summary: "Pluto and Charon orbiting their shared external barycenter in 6.387 days, accompanied by Nix & Hydra scale context.",
    accentHex: "#bae6fd",
    defaultTimeScale: DAY_S * 0.5,
    buildSystem: () => {
      const mP = 1.303e22;
      const mC = 1.586e21;
      const sep = 1.9591e7;
      const mu = G_SI * (mP + mC);
      const vOrb = Math.sqrt(mu / sep);
      const pluto = createBody({
        id: "ds-pluto",
        name: "Pluto",
        category: "dwarf",
        subtype: "icy_moon",
        massKg: mP,
        radiusM: 1.1883e6,
        pos: [-(mC / (mP + mC)) * sep, 0, 0],
        vel: [0, 0, (mC / (mP + mC)) * vOrb],
        rotPeriodS: 6.387 * DAY_S,
        axialTiltDeg: 122.5,
        temperatureK: 44,
        colorHex: "#d6c3b3",
        visualProfile: "pluto",
      });
      const charon = createBody({
        id: "ds-charon",
        name: "Charon",
        category: "moon",
        subtype: "icy_moon",
        massKg: mC,
        radiusM: 6.06e5,
        pos: [(mP / (mP + mC)) * sep, 0, 0],
        vel: [0, 0, -(mP / (mP + mC)) * vOrb],
        rotPeriodS: 6.387 * DAY_S,
        temperatureK: 44,
        colorHex: "#9ca3af",
        visualProfile: "moon",
        parentId: pluto.id,
      });
      return { bodies: [pluto, charon], focusId: pluto.id };
    },
    spawnSingleInto: makeMinorBodySpawner({
      id: "pluto",
      name: "134340 Pluto",
      category: "dwarf",
      subtype: "icy_moon",
      massKg: 1.303e22,
      radiusM: 1.1883e6,
      aAu: 39.48,
      ecc: 0.249,
      incDeg: 17.16,
      tempK: 44,
      color: "#d6c3b3",
    }),
  },
  {
    id: "mb-haumea",
    name: "Haumea (Ringed Rapid Dwarf)",
    category: "Solar Minor Bodies",
    source: "IAU Minor Planet Center",
    subtitle: "a = 43.2 AU · 3.9 hr Spin & Known Dust Ring",
    summary: "Fastest-spinning large dwarf planet in the Solar System with confirmed narrow icy ring and triaxial flattening.",
    accentHex: "#e2e8f0",
    defaultTimeScale: YEAR_S,
    buildSystem: () => ({ bodies: makeMinorBodySpawner({ id: "haumea", name: "Haumea", category: "dwarf", subtype: "icy_moon", massKg: 4.006e21, radiusM: 7.8e5, aAu: 43.2, ecc: 0.195, incDeg: 28.2, tempK: 50, color: "#e2e8f0", rings: true })([], 1), focusId: "" }),
    spawnSingleInto: makeMinorBodySpawner({
      id: "haumea",
      name: "136108 Haumea",
      category: "dwarf",
      subtype: "icy_moon",
      massKg: 4.006e21,
      radiusM: 7.8e5,
      aAu: 43.2,
      ecc: 0.195,
      incDeg: 28.2,
      tempK: 50,
      color: "#e2e8f0",
      rings: true,
    }),
  },
  {
    id: "mb-psyche",
    name: "16 Psyche (Exposed Metallic Core)",
    category: "Solar Minor Bodies",
    source: "JPL Small-Body Database",
    subtitle: "Main Belt M-Type Asteroid · r = 111 km",
    summary: "Protoplanetary iron-nickel core stripped of its silicate mantle by early hit-and-run Solar System collisions.",
    accentHex: "#cbd5e1",
    defaultTimeScale: DAY_S * 7,
    buildSystem: () => ({ bodies: makeMinorBodySpawner({ id: "psyche", name: "16 Psyche", category: "asteroid", subtype: "irregular_asteroid", massKg: 2.29e19, radiusM: 1.11e5, aAu: 2.92, ecc: 0.134, incDeg: 3.1, tempK: 165, color: "#cbd5e1" })([], 1), focusId: "" }),
    spawnSingleInto: makeMinorBodySpawner({
      id: "psyche",
      name: "16 Psyche",
      category: "asteroid",
      subtype: "irregular_asteroid",
      massKg: 2.29e19,
      radiusM: 1.11e5,
      aAu: 2.92,
      ecc: 0.134,
      incDeg: 3.1,
      tempK: 165,
      color: "#cbd5e1",
    }),
  },
  {
    id: "mb-apophis",
    name: "99942 Apophis (Potentially Hazardous PHA)",
    category: "Solar Minor Bodies",
    source: "NASA CNEOS Sentry Catalog",
    subtitle: "a = 0.922 AU · e = 0.191 · Earth Crossing",
    summary: "Real 370 m near-Earth asteroid making an ultra-close 31,600 km flyby past Earth on April 13, 2029.",
    accentHex: "#fb7185",
    defaultTimeScale: DAY_S * 3,
    buildSystem: () => ({ bodies: makeMinorBodySpawner({ id: "apophis", name: "99942 Apophis", category: "asteroid", subtype: "irregular_asteroid", massKg: 6.1e10, radiusM: 185, aAu: 0.922, ecc: 0.191, incDeg: 3.33, tempK: 270, color: "#fb7185" })([], 1), focusId: "" }),
    spawnSingleInto: makeMinorBodySpawner({
      id: "apophis",
      name: "99942 Apophis",
      category: "asteroid",
      subtype: "irregular_asteroid",
      massKg: 6.1e10,
      radiusM: 185,
      aAu: 0.922,
      ecc: 0.191,
      incDeg: 3.33,
      tempK: 270,
      color: "#fb7185",
    }),
  },
  {
    id: "mb-halley",
    name: "1P/Halley (Periodic Comet)",
    category: "Solar Minor Bodies",
    source: "JPL Small-Body Database",
    subtitle: "a = 17.8 AU · e = 0.967 · Retrograde i = 162°",
    summary: "Iconic short-period retrograde comet plunging inside Venus's orbit before swinging past Neptune every 75 years.",
    accentHex: "#67e8f9",
    defaultTimeScale: DAY_S * 14,
    buildSystem: () => ({ bodies: makeMinorBodySpawner({ id: "halley", name: "1P/Halley", category: "comet", subtype: "comet", massKg: 2.2e14, radiusM: 5500, aAu: 17.83, ecc: 0.967, incDeg: 162.3, tempK: 200, color: "#67e8f9" })([], 1), focusId: "" }),
    spawnSingleInto: makeMinorBodySpawner({
      id: "halley",
      name: "1P/Halley",
      category: "comet",
      subtype: "comet",
      massKg: 2.2e14,
      radiusM: 5500,
      aAu: 17.83,
      ecc: 0.967,
      incDeg: 162.3,
      tempK: 200,
      color: "#67e8f9",
    }),
  },
  {
    id: "mb-oumuamua",
    name: "1I/'Oumuamua (Interstellar Visitor)",
    category: "Solar Minor Bodies",
    source: "IAU Minor Planet Center",
    subtitle: "e = 1.20 Hyperbolic · v_∞ = 26.3 km/s",
    summary: "First known interstellar object passing through the Solar System on an unbound hyperbolic trajectory.",
    accentHex: "#c084fc",
    defaultTimeScale: DAY_S * 3,
    buildSystem: () => ({ bodies: makeMinorBodySpawner({ id: "oumuamua", name: "1I/'Oumuamua", category: "comet", subtype: "comet", massKg: 4e9, radiusM: 200, aAu: 0.255, ecc: 1.2, incDeg: 122.7, tempK: 310, color: "#c084fc" })([], 1), focusId: "" }),
    spawnSingleInto: makeMinorBodySpawner({
      id: "oumuamua",
      name: "1I/'Oumuamua",
      category: "comet",
      subtype: "comet",
      massKg: 4e9,
      radiusM: 200,
      aAu: 0.255,
      ecc: 1.2,
      incDeg: 122.7,
      tempK: 310,
      color: "#c084fc",
    }),
  },

  // 3. GAIA & HIPPARCOS EXTREME STARS / REMNANTS
  {
    id: "star-sirius-ab",
    name: "Sirius A & Sirius B Binary",
    category: "Gaia Stars",
    source: "ESA Gaia DR3",
    subtitle: "A1V (2.06 M☉) + White Dwarf DA2 (1.02 M☉)",
    summary: "Brightest star in Earth's night sky paired with its dense Earth-sized White Dwarf companion in a 50.1-year eccentric orbit.",
    accentHex: "#93c5fd",
    defaultTimeScale: YEAR_S,
    buildSystem: () => {
      const mA = 2.063 * M_SUN;
      const mB = 1.018 * M_SUN;
      const a = 19.8 * AU_M;
      const kep = keplerToCartesian(mA, mB, a, 0.591, 20, 0, 0, 15);
      const fracB = mB / (mA + mB);
      const sirA = createBody({
        id: "sirius-a",
        name: "Sirius A",
        category: "star",
        subtype: "main_sequence",
        massKg: mA,
        radiusM: 1.711 * R_SUN,
        luminosityW: 25.4 * L_SUN,
        temperatureK: 9940,
        pos: [-kep.pos[0] * fracB, -kep.pos[1] * fracB, -kep.pos[2] * fracB],
        vel: [-kep.vel[0] * fracB, -kep.vel[1] * fracB, -kep.vel[2] * fracB],
      });
      const sirB = createBody({
        id: "sirius-b",
        name: "Sirius B (White Dwarf)",
        category: "compact",
        subtype: "white_dwarf",
        massKg: mB,
        radiusM: 0.92 * R_EARTH,
        luminosityW: 0.056 * L_SUN,
        temperatureK: 25200,
        colorHex: "#bae6fd",
        pos: [kep.pos[0] * (1 - fracB), kep.pos[1] * (1 - fracB), kep.pos[2] * (1 - fracB)],
        vel: [kep.vel[0] * (1 - fracB), kep.vel[1] * (1 - fracB), kep.vel[2] * (1 - fracB)],
        parentId: sirA.id,
      });
      return { bodies: [sirA, sirB], focusId: sirA.id };
    },
  },
  {
    id: "star-betelgeuse",
    name: "Betelgeuse (Alpha Orionis Supergiant)",
    category: "Gaia Stars",
    source: "ESA Gaia DR3 / ESO VLTI",
    subtitle: "M1-M2 Red Supergiant · 18 M☉ · R ≈ 764 R☉",
    summary: "Colossal late-stage red supergiant spanning past Mars's orbit radius, primed to collapse into a Type II Supernova & Pulsar.",
    accentHex: "#f97316",
    defaultTimeScale: YEAR_S * 0.5,
    buildSystem: () => {
      const mS = 18 * M_SUN;
      const bet = createBody({
        id: "gaia-betelgeuse",
        name: "Betelgeuse",
        category: "star",
        subtype: "red_giant",
        massKg: mS,
        radiusM: 764 * R_SUN,
        luminosityW: 126000 * L_SUN,
        temperatureK: 3600,
        ageGyr: 0.0085,
      });
      const kep = keplerToCartesian(mS, 5 * M_JUPITER, 18 * AU_M, 0.04, 2, 0, 0, 45);
      const giant = createBody({
        id: "bet-b",
        name: "Orionis Exo-Giant",
        category: "planet",
        subtype: "gas_giant",
        massKg: 5 * M_JUPITER,
        radiusM: R_JUPITER * 1.15,
        pos: kep.pos,
        vel: kep.vel,
        temperatureK: 1450,
        visualProfile: "jupiter",
        parentId: bet.id,
      });
      return { bodies: [bet, giant], focusId: bet.id };
    },
  },
  {
    id: "star-crab-pulsar",
    name: "Crab Pulsar (SN 1054 Remnant)",
    category: "Gaia Stars",
    source: "NASA Chandra / ATNF Pulsar Catalog",
    subtitle: "PSR B0531+21 · 33 ms Spin · 1.4 M☉",
    summary: "Rapidly rotating magnetized neutron star forged in the 1054 AD supernova explosion, blasting twin synchrotron jets.",
    accentHex: "#00e5ff",
    defaultTimeScale: 0.05,
    buildSystem: () => {
      const psr = createBody({
        id: "crab-psr",
        name: "Crab Pulsar (PSR B0531+21)",
        category: "compact",
        subtype: "pulsar",
        massKg: 1.4 * M_SUN,
        radiusM: 10500,
        rotPeriodS: 0.0334,
        axialTiltDeg: 28,
        temperatureK: 1.6e6,
        luminosityW: 12 * L_SUN,
        colorHex: "#00e5ff",
      });
      return { bodies: [psr], focusId: psr.id };
    },
  },

  // 4. LIGO/VIRGO GRAVITATIONAL-WAVE MERGERS & SMBHS
  {
    id: "ligo-gw150914",
    name: "GW150914 Binary Black Hole (36 + 29 M☉)",
    category: "LIGO Mergers",
    source: "LIGO–Virgo GWTC-1 Catalog",
    subtitle: "First Historic GW Detection · Radiates ~3.0 M☉c²",
    summary: "Exact LIGO parameters (36 + 29 M☉) locked in a tight 2.5PN relativistic inspiral emitting strong LIGO GW strain ripples.",
    accentHex: "#a855f7",
    defaultTimeScale: 2,
    physicsOverrides: { gravityLaw: "gr_pn", grStrength: 2.0 },
    buildSystem: () => {
      const m1 = 36 * M_SUN;
      const m2 = 29 * M_SUN;
      const rs1 = (2 * G_SI * m1) / (C_SI * C_SI);
      const rs2 = (2 * G_SI * m2) / (C_SI * C_SI);
      const sep = 1.6e7;
      const vOrb = Math.sqrt((G_SI * (m1 + m2)) / sep);
      const bh1 = createBody({
        id: "gw150914-bh1",
        name: "GW150914 Primary (36 M☉)",
        category: "compact",
        subtype: "black_hole",
        massKg: m1,
        radiusM: rs1,
        pos: [-(m2 / (m1 + m2)) * sep, 0, 0],
        vel: [0, 0, (m2 / (m1 + m2)) * vOrb * 0.88],
        luminosityW: 0.1 * L_SUN,
      });
      const bh2 = createBody({
        id: "gw150914-bh2",
        name: "GW150914 Secondary (29 M☉)",
        category: "compact",
        subtype: "black_hole",
        massKg: m2,
        radiusM: rs2,
        pos: [(m1 / (m1 + m2)) * sep, 0, 0],
        vel: [0, 0, -(m1 / (m1 + m2)) * vOrb * 0.88],
        luminosityW: 0.1 * L_SUN,
      });
      return { bodies: [bh1, bh2], focusId: bh1.id };
    },
  },
  {
    id: "ligo-gw170817",
    name: "GW170817 Binary Neutron Star Kilonova",
    category: "LIGO Mergers",
    source: "LIGO–Virgo + Fermi GBM Catalog",
    subtitle: "1.46 + 1.27 M☉ Neutron Stars → r-Process Kilonova",
    summary: "Real multi-messenger merger: inspiraling neutron stars colliding to ignite a Kilonova & short Gamma-Ray Burst!",
    accentHex: "#e879f9",
    defaultTimeScale: 0.5,
    physicsOverrides: { gravityLaw: "gr_pn", grStrength: 2.5 },
    buildSystem: () => {
      const m1 = 1.46 * M_SUN;
      const m2 = 1.27 * M_SUN;
      const sep = 2.8e5;
      const vOrb = Math.sqrt((G_SI * (m1 + m2)) / sep);
      const ns1 = createBody({
        id: "gw170817-ns1",
        name: "NS Primary (1.46 M☉)",
        category: "compact",
        subtype: "neutron_star",
        massKg: m1,
        radiusM: 12000,
        pos: [-(m2 / (m1 + m2)) * sep, 0, 0],
        vel: [0, 0, (m2 / (m1 + m2)) * vOrb * 0.72],
        temperatureK: 420000,
        luminosityW: 0.3 * L_SUN,
      });
      const ns2 = createBody({
        id: "gw170817-ns2",
        name: "NS Companion (1.27 M☉)",
        category: "compact",
        subtype: "pulsar",
        massKg: m2,
        radiusM: 11500,
        pos: [(m1 / (m1 + m2)) * sep, 0, 0],
        vel: [0, 0, -(m1 / (m1 + m2)) * vOrb * 0.72],
        temperatureK: 520000,
        luminosityW: 0.4 * L_SUN,
      });
      return { bodies: [ns1, ns2], focusId: ns1.id };
    },
  },
  {
    id: "ligo-sgr-a",
    name: "Sagittarius A* & Star S2 (e = 0.884)",
    category: "LIGO Mergers",
    source: "EHT & ESO GRAVITY Collaboration",
    subtitle: "4.3 × 10⁶ M☉ SMBH · Relativistic Periapse 120 AU",
    summary: "Milky Way's central Supermassive Black Hole orbited by B-type star S2 sweeping 120 AU periapse at ~7,650 km/s (2.5% c) with real Schwarzschild precession.",
    accentHex: "#fbbf24",
    defaultTimeScale: DAY_S * 35,
    physicsOverrides: { gravityLaw: "gr_pn", grStrength: 4.0 },
    buildSystem: () => {
      const mBH = 4.3e6 * M_SUN;
      const rSch = (2 * G_SI * mBH) / (C_SI * C_SI);
      const sgr = createBody({
        id: "sgr-a",
        name: "Sagittarius A*",
        category: "compact",
        subtype: "black_hole",
        massKg: mBH,
        radiusM: rSch,
        luminosityW: 25 * L_SUN,
      });
      const kep = keplerToCartesian(mBH, 14 * M_SUN, 1020 * AU_M, 0.884, 15, 0, 0, 155);
      const s2 = createBody({
        id: "star-s2",
        name: "Star S2",
        category: "star",
        subtype: "main_sequence",
        massKg: 14 * M_SUN,
        radiusM: 5 * R_SUN,
        pos: kep.pos,
        vel: kep.vel,
        luminosityW: 25000 * L_SUN,
        temperatureK: 28500,
        colorHex: kelvinToHex(28500),
        parentId: sgr.id,
      });
      return { bodies: [sgr, s2], focusId: sgr.id };
    },
  },

  // 5. NASA / ESA SPACECRAFT MISSIONS (JPL Horizons)
  {
    id: "mission-jwst",
    name: "James Webb Space Telescope (JWST)",
    category: "NASA Missions",
    source: "NASA / ESA / CSA Horizons",
    subtitle: "Sun–Earth L2 Halo Orbit (1.5M km)",
    summary: "Spawns JWST directly at Earth's Sun–Earth L2 Lagrange point with halo orbital velocity matching Earth's angular rate.",
    accentHex: "#fde047",
    buildSystem: () => {
      const sun = createBody({ id: "jwst-sun", name: "Sun", category: "star", subtype: "main_sequence", massKg: M_SUN, radiusM: R_SUN, luminosityW: L_SUN, temperatureK: 5772 });
      const kepE = keplerToCartesian(M_SUN, M_EARTH, AU_M, 0.0167, 0, 0, 0, 0);
      const earth = createBody({ id: "jwst-earth", name: "Earth", category: "planet", subtype: "terrestrial", massKg: M_EARTH, radiusM: R_EARTH, pos: kepE.pos, vel: kepE.vel, temperatureK: 288, parentId: sun.id });
      const l2Dist = AU_M + 1.5e9;
      const scaleVel = l2Dist / AU_M;
      const jwst = createBody({
        id: "jwst-craft",
        name: "JWST (Sun-Earth L2)",
        category: "spacecraft",
        subtype: "probe",
        massKg: 6161,
        radiusM: 25,
        pos: [kepE.pos[0] * scaleVel, kepE.pos[1] * scaleVel, kepE.pos[2] * scaleVel],
        vel: [kepE.vel[0] * scaleVel, kepE.vel[1] * scaleVel, kepE.vel[2] * scaleVel],
        colorHex: "#fde047",
        parentId: earth.id,
        propulsion: { kind: "ion_hall", maxThrustN: 2e4, ispS: 3200, fuelMassKg: 400, throttle: 0, heading: [1, 0, 0] },
      });
      return { bodies: [sun, earth, jwst], focusId: jwst.id };
    },
    spawnSingleInto: (existing, gMul) => {
      const earth = existing.find((b) => b.alive && b.name.includes("Earth"));
      const sun = existing.find((b) => b.alive && b.category === "star") ?? existing[0];
      const host = earth ?? sun;
      if (!host) return [];
      const parent = earth ? findDominantParent(earth, existing) ?? sun : null;
      const rVec = parent ? vecSub(host.pos, parent.pos) : ([AU_M, 0, 0] as [number, number, number]);
      const rLen = Math.max(1e6, vecLen(rVec));
      const l2Off = 1.5e9; // 1.5 million km
      const dir = [rVec[0] / rLen, rVec[1] / rLen, rVec[2] / rLen] as [number, number, number];
      const pos: [number, number, number] = [host.pos[0] + dir[0] * l2Off, host.pos[1] + dir[1] * l2Off, host.pos[2] + dir[2] * l2Off];
      const scaleVel = (rLen + l2Off) / rLen;
      const baseVel = parent ? parent.vel : ([0, 0, 0] as [number, number, number]);
      const relVel = vecSub(host.vel, baseVel);
      const vel: [number, number, number] = [
        baseVel[0] + relVel[0] * scaleVel,
        baseVel[1] + relVel[1] * scaleVel,
        baseVel[2] + relVel[2] * scaleVel,
      ];
      void gMul;
      return [
        createBody({
          name: "JWST (Sun-Earth L2)",
          category: "spacecraft",
          subtype: "probe",
          massKg: 6161,
          radiusM: 25,
          pos,
          vel,
          colorHex: "#fde047",
          parentId: host.id,
          propulsion: {
            kind: "ion_hall",
            maxThrustN: 2e4,
            ispS: 3200,
            fuelMassKg: 400,
            throttle: 0,
            heading: [1, 0, 0],
          },
        }),
      ];
    },
  },
  {
    id: "mission-parker",
    name: "Parker Solar Probe",
    category: "NASA Missions",
    source: "NASA / JHUAPL Horizons",
    subtitle: "Eccentric Solar Corona Skimmer (0.046 AU perihelion)",
    summary: "Fastest human-made spacecraft, diving through the Sun's outer corona at up to 192 km/s.",
    accentHex: "#fb923c",
    buildSystem: () => {
      const sun = createBody({ id: "parker-sun", name: "Sun", category: "star", subtype: "main_sequence", massKg: M_SUN, radiusM: R_SUN, luminosityW: L_SUN, temperatureK: 5772 });
      const kep = keplerToCartesian(M_SUN, 685, 0.388 * AU_M, 0.88, 3.4, 0, 0, 15);
      const parker = createBody({ id: "parker-craft", name: "Parker Solar Probe", category: "spacecraft", subtype: "probe", massKg: 685, radiusM: 12, pos: kep.pos, vel: kep.vel, colorHex: "#fb923c", parentId: sun.id });
      return { bodies: [sun, parker], focusId: parker.id };
    },
    spawnSingleInto: (existing, gMul) => {
      const sun = existing.find((b) => b.alive && b.category === "star") ?? existing[0];
      const mS = sun ? Math.abs(sun.massKg) : M_SUN;
      const kep = keplerToCartesian(mS, 685, 0.388 * AU_M, 0.88, 3.4, 0, 0, 15, gMul);
      return [
        createBody({
          name: "Parker Solar Probe",
          category: "spacecraft",
          subtype: "probe",
          massKg: 685,
          radiusM: 12,
          pos: vecAdd(sun?.pos ?? [0, 0, 0], kep.pos),
          vel: vecAdd(sun?.vel ?? [0, 0, 0], kep.vel),
          colorHex: "#fb923c",
          parentId: sun?.id ?? null,
        }),
      ];
    },
  },
  {
    id: "mission-voyager1",
    name: "Voyager 1 (Interstellar Escape)",
    category: "NASA Missions",
    source: "NASA JPL Horizons",
    subtitle: "Heliopause Escape Trajectory · v ≈ 17 km/s",
    summary: "Humanity's farthest spacecraft, cruising past 165 AU into interstellar space at 17 km/s.",
    accentHex: "#38bdf8",
    buildSystem: () => {
      const sun = createBody({ id: "vgr-sun", name: "Sun", category: "star", subtype: "main_sequence", massKg: M_SUN, radiusM: R_SUN, luminosityW: L_SUN, temperatureK: 5772 });
      const vgr1 = createBody({ id: "vgr1-craft", name: "Voyager 1", category: "spacecraft", subtype: "probe", massKg: 721, radiusM: 10, pos: [12 * AU_M, 6 * AU_M, 18 * AU_M], vel: [9500, 4800, 13200], colorHex: "#38bdf8", parentId: sun.id });
      return { bodies: [sun, vgr1], focusId: vgr1.id };
    },
    spawnSingleInto: (existing) => {
      const sun = existing.find((b) => b.alive && b.category === "star") ?? existing[0];
      return [
        createBody({
          name: "Voyager 1",
          category: "spacecraft",
          subtype: "probe",
          massKg: 721,
          radiusM: 10,
          pos: vecAdd(sun?.pos ?? [0, 0, 0], [12 * AU_M, 6 * AU_M, 18 * AU_M]),
          vel: vecAdd(sun?.vel ?? [0, 0, 0], [9500, 4800, 13200]),
          colorHex: "#38bdf8",
          parentId: sun?.id ?? null,
        }),
      ];
    },
  },
];

export function buildDatasetSystem(datasetId: string): {
  bodies: CelestialBody[];
  debris?: DebrisParticle[];
  focusId: string;
  defaultTimeScale?: number;
  physicsOverrides?: Partial<PhysicsSettings>;
} | null {
  const entry = DATASET_CATALOG.find((d) => d.id === datasetId);
  if (!entry) return null;
  const built = entry.buildSystem();
  if (built.bodies.length === 0) return null;
  return {
    ...built,
    defaultTimeScale: entry.defaultTimeScale,
    physicsOverrides: entry.physicsOverrides,
  };
}

export function spawnDatasetIntoScene(
  datasetId: string,
  existing: CelestialBody[],
  gMul = 1,
): CelestialBody[] {
  const entry = DATASET_CATALOG.find((d) => d.id === datasetId);
  if (!entry) return [];
  if (entry.spawnSingleInto) {
    return entry.spawnSingleInto(existing, gMul);
  }
  const built = entry.buildSystem();
  if (built.bodies.length <= 1) return built.bodies;

  // Offset imported multi-body system cleanly when adding into an existing world
  const offsetDist = 45 * AU_M;
  return built.bodies.map((b) => ({
    ...b,
    id: `${b.id}-imp-${Math.random().toString(36).slice(2, 5)}`,
    pos: [b.pos[0] + offsetDist, b.pos[1], b.pos[2]],
  }));
}

/**
 * Parse custom CSV or JSON astronomy catalog into simulated bodies.
 * Supported CSV columns (case-insensitive): name, mass_earth / mass_kg / mass_sun,
 * radius_earth / radius_km / radius_m, distance_au / sma_au, eccentricity, inclination_deg, temp_k, category, color.
 */
export function parseCustomCatalogCsvOrJson(
  raw: string,
  filename: string,
  existingBodies: CelestialBody[],
  gMul = 1,
): { bodies: CelestialBody[]; count: number } {
  const trimmed = raw.trim();
  if (!trimmed) return { bodies: [], count: 0 };

  const star = existingBodies.find((b) => b.alive && b.category === "star") ?? existingBodies[0];
  const mHost = star ? Math.abs(star.massKg) : M_SUN;
  const hostPos = star ? star.pos : ([0, 0, 0] as [number, number, number]);
  const hostVel = star ? star.vel : ([0, 0, 0] as [number, number, number]);

  let rows: Record<string, string | number | undefined>[] = [];
  if (filename.toLowerCase().endsWith(".json") || trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : (parsed as { bodies?: unknown[]; data?: unknown[] }).bodies ??
          (parsed as { data?: unknown[] }).data ??
          [];
      if (Array.isArray(arr)) {
        rows = arr.filter((x): x is Record<string, string | number | undefined> => Boolean(x && typeof x === "object"));
      }
    } catch {
      return { bodies: [], count: 0 };
    }
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0 && !l.trim().startsWith("#"));
    if (lines.length < 2) return { bodies: [], count: 0 };
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? "";
      });
      rows.push(obj);
    }
  }

  const out: CelestialBody[] = [];
  rows.slice(0, 60).forEach((r, idx) => {
    const getNum = (keys: string[], fallback: number): number => {
      for (const k of keys) {
        const val = r[k];
        if (val !== undefined && val !== "") {
          const n = Number(val);
          if (Number.isFinite(n)) return n;
        }
      }
      return fallback;
    };

    const name = String(r.name ?? r.pl_name ?? r.designation ?? `Imported Body #${idx + 1}`).trim();
    const massKg = r.mass_kg
      ? getNum(["mass_kg"], M_EARTH)
      : r.mass_sun
        ? getNum(["mass_sun"], 1) * M_SUN
        : getNum(["mass_earth", "pl_bmasse", "mass_mearth"], 1) * M_EARTH;

    const radiusM = r.radius_m
      ? getNum(["radius_m"], R_EARTH)
      : r.radius_km
        ? getNum(["radius_km"], 6371) * 1000
        : getNum(["radius_earth", "pl_rade"], Math.cbrt(Math.max(0.01, massKg / M_EARTH))) * R_EARTH;

    const smaAu = Math.max(0.02, getNum(["distance_au", "sma_au", "a_au", "pl_orbsmax", "a"], 1 + idx * 0.45));
    const ecc = Math.max(0, Math.min(0.95, getNum(["eccentricity", "ecc", "e"], 0.04)));
    const incDeg = getNum(["inclination_deg", "inc", "i"], 0);
    const tempK = Math.max(20, getNum(["temp_k", "pl_eqt", "temperature"], 288));
    const rawCat = String(r.category ?? "").toLowerCase();
    const category =
      rawCat === "star" || rawCat === "asteroid" || rawCat === "comet" || rawCat === "dwarf" || rawCat === "planet"
        ? rawCat
        : massKg > 0.08 * M_SUN
          ? "star"
          : radiusM < 5e5
            ? "asteroid"
            : "planet";

    const kep = keplerToCartesian(mHost, massKg, smaAu * AU_M, ecc, incDeg, 0, idx * 25, idx * 45, gMul);
    const isGas = category === "planet" && radiusM > 3 * R_EARTH;
    out.push(
      createBody({
        name,
        category,
        subtype:
          category === "star"
            ? "main_sequence"
            : category === "asteroid"
              ? "irregular_asteroid"
              : category === "comet"
                ? "comet"
                : isGas
                  ? "gas_giant"
                  : "terrestrial",
        massKg,
        radiusM,
        pos: vecAdd(hostPos, kep.pos),
        vel: vecAdd(hostVel, kep.vel),
        temperatureK: tempK,
        colorHex: typeof r.color === "string" && r.color.startsWith("#") ? r.color : undefined,
        parentId: star?.id ?? null,
      }),
    );
  });

  return { bodies: out, count: out.length };
}
