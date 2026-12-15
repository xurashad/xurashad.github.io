import { G_SI, M_EARTH, R_EARTH, YEAR_S } from "./constants";
import type {
  BiochemistryType,
  CelestialBody,
  EvolutionEra,
  PhysicsSettings,
} from "./types";

const ERA_ORDER: EvolutionEra[] = [
  "prebiotic",
  "abiogenesis",
  "microbial",
  "great_oxidation",
  "complex_aquatic",
  "terrestrial",
  "sapient",
];

/** Compute Earth Similarity Index (ESI) on [0, 1]. */
export function computeESI(body: CelestialBody): number {
  const rRatio = body.radiusM / R_EARTH;
  const density =
    Math.abs(body.massKg) / ((4 / 3) * Math.PI * Math.pow(Math.max(1, body.radiusM), 3));
  const rhoRatio = density / 5514;
  const vEsc = Math.sqrt((2 * G_SI * Math.abs(body.massKg)) / Math.max(1, body.radiusM));
  const vRatio = vEsc / 11186;
  const tRatio = body.climate.meanTempK / 288;

  const term = (x: number, w: number) =>
    Math.pow(1 - Math.abs((x - 1) / (x + 1)), w / 4);

  const interior = term(rRatio, 0.57) * term(rhoRatio, 1.07);
  const surface = term(vRatio, 0.7) * term(tRatio, 5.58);
  return Math.max(0, Math.min(1, Math.sqrt(interior * surface)));
}

/** Determine optimal photosynthetic pigment color from host star peak Wien wavelength. */
export function computeStarAdaptedPigment(stars: CelestialBody[], body: CelestialBody): string {
  let brightest: CelestialBody | null = null;
  let bestFlux = 0;
  for (const s of stars) {
    if (!s.alive || s.luminosityW <= 0) continue;
    const dx = s.pos[0] - body.pos[0];
    const dy = s.pos[1] - body.pos[1];
    const dz = s.pos[2] - body.pos[2];
    const f = s.luminosityW / (dx * dx + dy * dy + dz * dz + 1);
    if (f > bestFlux) {
      bestFlux = f;
      brightest = s;
    }
  }
  const starT = brightest?.temperatureK ?? 5772;
  if (starT < 3600) return "#3d1020"; // M-dwarf: dark crimson/black foliage absorbs IR+red
  if (starT < 4900) return "#8f3d28"; // K-dwarf: russet-amber foliage
  if (starT < 6300) return "#2ca85c"; // G-dwarf: emerald chlorophyll
  if (starT < 8200) return "#1f9ea6"; // F-dwarf: blue-teal leaves
  return "#4b6ef5"; // Hot A/B star: reflective indigo-violet pigment
}

export function evaluateHabitability(body: CelestialBody): number {
  if (
    body.category === "star" ||
    body.category === "compact" ||
    body.category === "exotic" ||
    body.subtype === "gas_giant" ||
    body.subtype === "ice_giant"
  ) {
    return 0;
  }

  const bio = body.biosphere.biochemistry;
  const t = body.climate.meanTempK;
  const p = body.climate.surfacePressurePa;
  let tIdeal = 288;
  let tSpan = 48;
  let needsOcean = true;

  if (bio === "ammonia") {
    tIdeal = 215;
    tSpan = 40;
  } else if (bio === "methane") {
    tIdeal = 95;
    tSpan = 28;
  } else if (bio === "silicon") {
    tIdeal = 620;
    tSpan = 220;
    needsOcean = false;
  }

  const tempScore = Math.exp(-Math.pow((t - tIdeal) / tSpan, 2));
  const pressScore =
    bio === "methane" || body.climate.subsurfaceOceanKm > 10
      ? 0.85
      : Math.min(1, Math.log10(1 + p / 2000) / 1.8);
  const liquidScore =
    !needsOcean
      ? 0.9
      : body.climate.oceanCoverage > 0.04
        ? Math.min(1, 0.4 + body.climate.oceanCoverage)
        : body.climate.subsurfaceOceanKm > 5
          ? 0.6
          : 0.08;
  const shieldScore = body.climate.dynamoActive ? 1.0 : 0.62;

  return Math.max(0, Math.min(1, tempScore * 0.45 + pressScore * 0.2 + liquidScore * 0.25 + shieldScore * 0.1));
}

export function stepAstrobiology(
  body: CelestialBody,
  stars: CelestialBody[],
  dtSimS: number,
  simTimeS: number,
  settings: PhysicsSettings,
): void {
  if (!body.alive || !settings.enableAstrobiology) return;
  if (body.category === "star" || body.category === "compact" || body.category === "exotic") return;

  body.biosphere.esi = computeESI(body);
  const hab = evaluateHabitability(body);
  body.biosphere.habitabilityIndex = hab;
  body.biosphere.pigmentHex = computeStarAdaptedPigment(stars, body);

  // Spontaneous abiogenesis if world remains habitable over geological scales
  if (!body.biosphere.active && hab > 0.65 && dtSimS > 1e5 && Math.random() < 0.03 * body.biosphere.evolutionSpeed) {
    body.biosphere.active = true;
    body.biosphere.era = "abiogenesis";
    body.biosphere.floraBiomass = 0.08;
    body.biosphere.biodiversity = 0.05;
  }

  if (!body.biosphere.active) return;

  // Mass extinction triggers (impact glow, runaway temperature, snowball freeze)
  if (hab < 0.18 && (body.biosphere.floraBiomass > 0.2 || body.biosphere.faunaBiomass > 0.1)) {
    const severity = Math.min(1, (0.25 - hab) * 3.2);
    const prev = body.biosphere.extinctionLog[body.biosphere.extinctionLog.length - 1];
    if (!prev || simTimeS - prev.timeS > 50 * YEAR_S) {
      const cause =
        body.impactGlow > 0.2
          ? "Hypervelocity Impact Winter"
          : body.climate.meanTempK > 380
            ? "Thermal Runaway Boiling"
            : body.climate.meanTempK < 220
              ? "Global Snowball Glaciation"
              : "Atmospheric Loss";
      body.biosphere.extinctionLog = [
        ...body.biosphere.extinctionLog.slice(-14),
        { timeS: simTimeS, cause, severity },
      ];
    }
    body.biosphere.floraBiomass = Math.max(0.01, body.biosphere.floraBiomass * (1 - 0.15 * severity));
    body.biosphere.faunaBiomass = Math.max(0, body.biosphere.faunaBiomass * (1 - 0.25 * severity));
    body.biosphere.biodiversity = Math.max(0.02, body.biosphere.biodiversity * (1 - 0.2 * severity));
    return;
  }

  // Healthy growth & evolutionary progression
  const timeYears = dtSimS / YEAR_S;
  const growthRate = Math.min(0.25, 0.004 * body.biosphere.evolutionSpeed * Math.max(0.1, timeYears));

  if (hab > 0.35) {
    body.biosphere.floraBiomass = Math.min(1, body.biosphere.floraBiomass + (hab - body.biosphere.floraBiomass) * growthRate);
    body.biosphere.faunaBiomass = Math.min(
      body.biosphere.floraBiomass * 0.85,
      body.biosphere.faunaBiomass + (hab * 0.72 - body.biosphere.faunaBiomass) * growthRate * 0.75,
    );
    body.biosphere.biodiversity = Math.min(1, body.biosphere.biodiversity + growthRate * 0.35);

    // Cycle CO2 -> O2 during Great Oxidation & terrestrial photosynthesis
    if (ERA_ORDER.indexOf(body.biosphere.era) >= 3 && body.composition.co2 > 0.0004) {
      const delta = Math.min(body.composition.co2 * 0.1, 0.0005 * body.biosphere.floraBiomass * Math.min(5, timeYears));
      body.composition.co2 = Math.max(0.0003, body.composition.co2 - delta);
      body.composition.o2 = Math.min(0.32, body.composition.o2 + delta * 0.95);
    }

    // Advance evolutionary era over deep time
    const curIdx = ERA_ORDER.indexOf(body.biosphere.era);
    if (curIdx < ERA_ORDER.length - 1 && timeYears > 1e4) {
      const prob = Math.min(0.25, 0.012 * body.biosphere.evolutionSpeed * hab * Math.log10(timeYears));
      if (Math.random() < prob) {
        body.biosphere.era = ERA_ORDER[curIdx + 1];
        if (body.biosphere.era === "sapient" && !body.civilization.active) {
          body.civilization.active = true;
          body.civilization.kardashev = 0.45;
          body.civilization.population = 1.2e8;
          body.civilization.cityLightIntensity = 0.35;
        }
      }
    }
  }

  // Propagate vegetation into surface cells
  const grid = body.surfaceGrid;
  if (grid && body.biosphere.floraBiomass > 0.05) {
    for (let i = 0; i < grid.vegetation.length; i++) {
      if (grid.waterDepth[i] <= 0 && grid.iceThickness[i] < 0.2 && grid.temperature[i] > 265 && grid.temperature[i] < 335) {
        grid.vegetation[i] += (body.biosphere.floraBiomass * 0.9 - grid.vegetation[i]) * Math.min(0.5, growthRate * 2);
      } else {
        grid.vegetation[i] *= 0.85;
      }
    }
  }

  void M_EARTH;
}

export function seedLifeOnBody(body: CelestialBody, biochemistry: BiochemistryType = "carbon_water"): void {
  body.biosphere.active = true;
  body.biosphere.biochemistry = biochemistry;
  body.biosphere.era = "microbial";
  body.biosphere.floraBiomass = Math.max(0.25, body.biosphere.floraBiomass);
  body.biosphere.biodiversity = Math.max(0.2, body.biosphere.biodiversity);
}
