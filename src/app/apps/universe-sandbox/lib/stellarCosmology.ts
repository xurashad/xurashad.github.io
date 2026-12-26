import {
  AU_M,
  C_SI,
  DAY_S,
  G_SI,
  HBAR_SI,
  KB_SI,
  L_SUN,
  M_EARTH,
  M_SUN,
  R_EARTH,
  R_JUPITER,
  R_SUN,
  SIGMA_SB,
  YEAR_S,
  classifyStar,
  createBody,
  kelvinToHex,
} from "./constants";
import type { CelestialBody, DebrisParticle, NebulaCloud, PhysicsSettings, ShockwaveEvent, SupernovaType, Vec3 } from "./types";

/** Recompute realistic stellar radius, luminosity, temperature, and spectral class from mass & age. */
export function updateStellarPropertiesFromMass(star: CelestialBody): void {
  if (star.category !== "star") return;
  const mRatio = Math.max(0.01, star.massKg / M_SUN);

  if (star.subtype === "brown_dwarf" || mRatio < 0.08) {
    star.subtype = "brown_dwarf";
    star.radiusM = 0.95 * R_JUPITER;
    star.temperatureK = Math.max(500, Math.min(2300, 1200 * Math.pow(mRatio / 0.04, 0.6)));
    star.luminosityW =
      4 * Math.PI * star.radiusM * star.radiusM * SIGMA_SB * Math.pow(star.temperatureK, 4);
  } else {
    // Mass-Luminosity & Mass-Radius main-sequence relations
    const lumRatio =
      mRatio < 0.43
        ? 0.23 * Math.pow(mRatio, 2.3)
        : mRatio < 2
          ? Math.pow(mRatio, 4.0)
          : 1.4 * Math.pow(mRatio, 3.5);
    let radRatio =
      mRatio < 1
        ? Math.pow(mRatio, 0.8)
        : Math.pow(mRatio, 0.57);

    // Late-stage giant expansion when age approaches main-sequence lifetime
    const msLifetimeGyr = 10 * Math.pow(mRatio, -2.5);
    if (star.ageGyr > msLifetimeGyr * 0.92 && star.subtype !== "red_giant") {
      star.subtype = "red_giant";
    }
    if (star.subtype === "red_giant") {
      radRatio *= 18;
      star.luminosityW = lumRatio * 120 * L_SUN;
    } else {
      star.luminosityW = lumRatio * L_SUN;
    }

    star.radiusM = radRatio * R_SUN;
    star.temperatureK = Math.pow(
      star.luminosityW / (4 * Math.PI * star.radiusM * star.radiusM * SIGMA_SB),
      0.25,
    );
  }

  star.colorHex = kelvinToHex(star.temperatureK);
  star.spectralClass = classifyStar(star.temperatureK, star.category, star.subtype);
}

/** Mutate a star directly from an interactive H-R diagram drag (Temperature K, Luminosity in L_sun). */
export function applyHRDiagramEdit(star: CelestialBody, newTempK: number, newLumSolar: number): void {
  const T = Math.max(1800, Math.min(45000, newTempK));
  const L = Math.max(1e-5, Math.min(1e6, newLumSolar)) * L_SUN;
  star.temperatureK = T;
  star.luminosityW = L;
  // Stefan-Boltzmann law: R = sqrt(L / (4 * pi * sigma * T^4))
  star.radiusM = Math.sqrt(L / (4 * Math.PI * SIGMA_SB * Math.pow(T, 4)));
  star.colorHex = kelvinToHex(T);

  if (star.radiusM < 2.5e7 && T > 7500) {
    star.category = "compact";
    star.subtype = "white_dwarf";
  } else if (star.radiusM > 10 * R_SUN && T < 5000) {
    star.category = "star";
    star.subtype = "red_giant";
  } else {
    star.category = "star";
    star.subtype = "main_sequence";
  }
  star.spectralClass = classifyStar(T, star.category, star.subtype);
}

/** Step Hawking radiation evaporation, stellar aging, magnetar starquakes, and supernovae. */
export function stepStellarAndCompactPhysics(
  body: CelestialBody,
  dtSimS: number,
  simTimeS: number,
  settings: PhysicsSettings,
  onTriggerSupernova: (star: CelestialBody, forcedType?: SupernovaType) => void,
): void {
  if (!body.alive || dtSimS <= 0) return;

  // Black Hole Hawking Radiation: T_H = hbar*c^3/(8*pi*G*M*kB), P = hbar*c^6/(15360*pi*G^2*M^2)
  if (
    settings.enableHawking &&
    (body.subtype === "black_hole" || body.subtype === "micro_bh") &&
    body.massKg > 0
  ) {
    const c = C_SI * settings.cMultiplier;
    const G = G_SI * settings.gMultiplier;
    const hawkingT = (HBAR_SI * Math.pow(c, 3)) / (8 * Math.PI * G * body.massKg * KB_SI);
    body.temperatureK = hawkingT;
    const hawkingPowerW =
      (HBAR_SI * Math.pow(c, 6)) / (15360 * Math.PI * G * G * body.massKg * body.massKg);
    const massLossKg = (hawkingPowerW / (c * c)) * dtSimS;
    body.massKg = Math.max(0, body.massKg - massLossKg);
    body.radiusM = Math.max(1e-12, (2 * G * body.massKg) / (c * c));
    if (body.massKg < 1e8) {
      onTriggerSupernova(body, "type_ia");
      return;
    }
  }

  // Stellar evolution & Chandrasekhar limit check
  if (body.category === "star") {
    body.ageGyr += dtSimS / (1e9 * YEAR_S);
    const mRatio = body.massKg / M_SUN;
    const lifetimeGyr = 10 * Math.pow(Math.max(0.08, mRatio), -2.5);

    if (body.subtype === "main_sequence" && body.ageGyr > lifetimeGyr) {
      if (mRatio >= 8) {
        onTriggerSupernova(body, mRatio >= 22 ? "hypernova" : "type_ii");
        return;
      } else {
        body.subtype = "red_giant";
        updateStellarPropertiesFromMass(body);
      }
    } else if (body.subtype === "red_giant" && body.ageGyr > lifetimeGyr * 1.15) {
      if (mRatio >= 8) {
        onTriggerSupernova(body, mRatio >= 22 ? "hypernova" : "type_ii");
        return;
      }
      onTriggerSupernova(body, "planetary_nebula");
      return;
    }
  }

  // Chandrasekhar Limit on accreting White Dwarfs -> Type Ia Supernova
  if (body.subtype === "white_dwarf" && body.massKg >= 1.44 * M_SUN) {
    onTriggerSupernova(body, "type_ia");
  }
}

/** Execute a progenitor-accurate Supernova, Hypernova, Kilonova, Type Ia, or Planetary Nebula. */
export function triggerSupernova(
  body: CelestialBody,
  allBodies: CelestialBody[],
  simTimeS: number,
  isKilonova = false,
  forcedType: SupernovaType = "auto",
): {
  shockwaves: ShockwaveEvent[];
  debris: DebrisParticle[];
  nebulae: NebulaCloud[];
  summary: string;
} {
  const mRatio = Math.max(0.2, body.massKg / M_SUN);
  const mode: Exclude<SupernovaType, "auto"> =
    forcedType !== "auto"
      ? forcedType
      : isKilonova
        ? "kilonova"
        : body.subtype === "white_dwarf"
          ? "type_ia"
          : mRatio >= 22
            ? "hypernova"
            : mRatio < 2.2
              ? "planetary_nebula"
              : "type_ii";

  const debris: DebrisParticle[] = [];
  const shockwaves: ShockwaveEvent[] = [];
  const nebulae: NebulaCloud[] = [];

  if (mode === "planetary_nebula") {
    shockwaves.push({
      id: `neb-${body.id}-${Math.random().toString(36).slice(2, 6)}`,
      pos: [...body.pos],
      startTimeS: simTimeS,
      maxRadiusM: 6 * AU_M,
      durationS: 8,
      realAgeS: 0,
      realDurationS: 8.5,
      colorHex: "#2dd4bf",
      secondaryColorHex: "#f472b6",
      hasRing: true,
      kind: "nebula",
    });

    // Persistent 3D Volumetric Ring/Helix Planetary Nebula anchored to the White Dwarf core
    nebulae.push({
      id: `pneb-${body.id}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${body.name} Planetary Nebula`,
      pos: [...body.pos],
      vel: [...body.vel],
      radiusM: Math.max(0.22 * AU_M, body.radiusM * 6),
      maxRadiusM: 4.5 * AU_M,
      expansionSpeedMs: 55000,
      ageS: 0,
      realAgeS: 0,
      style: "planetary_ring",
      primaryHex: "#2dd4bf",
      secondaryHex: "#fbbf24",
      tertiaryHex: "#f43f5e",
      axis: [0, 1, 0],
      density: 0.95,
      seed: Math.random() * 100,
      hostBodyId: body.id,
    });

    // 480 sculpted barrel ring + radial cometary knots + billowing gas wisps
    for (let i = 0; i < 480; i++) {
      const isRing = i < 240;
      const isWisp = i >= 340;
      const phi = Math.random() * Math.PI * 2;
      const theta = isRing
        ? Math.PI * 0.5 + (Math.random() - 0.5) * 0.58
        : Math.acos(2 * Math.random() - 1);
      const knot = 0.78 + 0.28 * Math.sin(phi * 11.0 + theta * 5.0);
      const speed = (isRing ? 48000 : isWisp ? 38000 : 62000) * knot * (0.75 + Math.random() * 0.55);
      const dir: Vec3 = [Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)];
      const col = isRing
        ? i % 3 === 0 ? "#2dd4bf" : i % 3 === 1 ? "#38bdf8" : "#f472b6"
        : isWisp
          ? i % 2 === 0 ? "#14b8a6" : "#ec4899"
          : "#fde68a";
      debris.push({
        id: `neb-ej-${i}-${Math.random().toString(36).slice(2, 6)}`,
        pos: [
          body.pos[0] + dir[0] * Math.max(body.radiusM, 4e7),
          body.pos[1] + dir[1] * Math.max(body.radiusM, 4e7),
          body.pos[2] + dir[2] * Math.max(body.radiusM, 4e7),
        ],
        vel: [body.vel[0] + dir[0] * speed, body.vel[1] + dir[1] * speed, body.vel[2] + dir[2] * speed],
        colorHex: col,
        tempK: 14000,
        radiusM: Math.max(1e6, body.radiusM * 0.08),
        massKg: (body.massKg * 0.001) / 480,
        charge: 1,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1e12,
        kind: isWisp ? "nebula" : "plasma",
        visualSize: isWisp ? 3.2 : 1.0,
        streakScale: isWisp ? 0 : 1.3,
      });
    }

    body.category = "compact";
    body.subtype = "white_dwarf";
    body.massKg = Math.min(1.4 * M_SUN, body.massKg * 0.52);
    body.radiusM = 6.4e6;
    body.temperatureK = 28000;
    body.luminosityW = 0.08 * L_SUN;
    body.colorHex = kelvinToHex(28000);
    body.spectralClass = "DA";

    return {
      shockwaves,
      debris,
      nebulae,
      summary: `${body.name} shed a sculpted 3D Planetary Ring Nebula, exposing a 28,000 K White Dwarf core!`,
    };
  }

  // Primary expanding shockwave
  const primaryHex =
    mode === "kilonova"
      ? "#c084fc"
      : mode === "hypernova"
        ? "#60a5fa"
        : mode === "type_ia"
          ? "#e0f2fe"
          : "#38bdf8";
  const secondaryHex =
    mode === "kilonova"
      ? "#f59e0b"
      : mode === "hypernova"
        ? "#e879f9"
        : mode === "type_ia"
          ? "#fde047"
          : "#f43f5e";

  shockwaves.push({
    id: `sn-${body.id}-${Math.random().toString(36).slice(2, 6)}`,
    pos: [...body.pos],
    startTimeS: simTimeS,
    maxRadiusM: mode === "kilonova" ? 5 * AU_M : mode === "hypernova" ? 22 * AU_M : 14 * AU_M,
    durationS: 8,
    realAgeS: 0,
    realDurationS: 7.5,
    colorHex: primaryHex,
    secondaryColorHex: secondaryHex,
    hasRing: mode === "type_ii" || mode === "hypernova",
    kind: mode === "kilonova" ? "kilonova" : "supernova",
  });

  if (mode === "kilonova" || mode === "hypernova") {
    shockwaves.push({
      id: `grb-${body.id}-${Math.random().toString(36).slice(2, 6)}`,
      pos: [...body.pos],
      startTimeS: simTimeS,
      maxRadiusM: mode === "hypernova" ? 55 * AU_M : 45 * AU_M,
      durationS: 9,
      realAgeS: 0,
      realDurationS: 6.5,
      colorHex: mode === "hypernova" ? "#67e8f9" : "#e879f9",
      secondaryColorHex: "#ffffff",
      kind: "grb",
      direction: [0, 1, 0],
    });
  }

  // Persistent 3D Volumetric Remnant Nebula matching the exact explosion physics
  nebulae.push({
    id: `snr-neb-${body.id}-${Math.random().toString(36).slice(2, 6)}`,
    name:
      mode === "kilonova"
        ? `${body.name} Kilonova Remnant`
        : mode === "hypernova"
          ? `${body.name} Bipolar Hourglass`
          : mode === "type_ia"
            ? `${body.name} Type Ia Remnant`
            : `${body.name} Crab SNR Nebula`,
    pos: [...body.pos],
    vel: [...body.vel],
    radiusM: Math.max(0.18 * AU_M, body.radiusM * 4.5),
    maxRadiusM: mode === "kilonova" ? 3.2 * AU_M : mode === "hypernova" ? 12 * AU_M : 8.5 * AU_M,
    expansionSpeedMs: mode === "kilonova" ? 0.04 * C_SI : mode === "hypernova" ? 5.2e6 : 3.2e6,
    ageS: 0,
    realAgeS: 0,
    style:
      mode === "kilonova"
        ? "kilonova_torus"
        : mode === "hypernova"
          ? "bipolar_hourglass"
          : "crab_snr",
    primaryHex: mode === "kilonova" ? "#f59e0b" : mode === "hypernova" ? "#38bdf8" : mode === "type_ia" ? "#60a5fa" : "#06b6d4",
    secondaryHex: mode === "kilonova" ? "#a855f7" : mode === "hypernova" ? "#f472b6" : mode === "type_ia" ? "#fbbf24" : "#f43f5e",
    tertiaryHex: mode === "kilonova" ? "#fef08a" : mode === "hypernova" ? "#fef08a" : mode === "type_ia" ? "#e0f2fe" : "#2dd4bf",
    axis: [0, 1, 0],
    density: mode === "kilonova" ? 1.1 : 1.0,
    seed: Math.random() * 100,
    hostBodyId: mode === "type_ia" ? undefined : body.id,
  });

  // Multi-population Rayleigh-Taylor filamentary ejecta shell (640-780 particles!)
  const count = mode === "hypernova" || mode === "kilonova" ? 720 : 680;
  for (let i = 0; i < count; i++) {
    const isEqRing = (mode === "type_ii" || mode === "hypernova") && i < 90;
    const isNebWisp = i >= count - 200;
    const theta = isEqRing
      ? Math.PI * 0.5 + (Math.random() - 0.5) * 0.12
      : Math.acos(2 * Math.random() - 1);
    const phi = isEqRing ? (i / 90) * Math.PI * 2 + (Math.random() - 0.5) * 0.08 : Math.random() * Math.PI * 2;
    const isInnerLayer = !isEqRing && !isNebWisp && i % 3 === 0;

    // Cellular Rayleigh-Taylor filament clustering for authentic Crab / Tycho / SN 1987A structure
    const rtClump =
      mode === "kilonova"
        ? 0.85 + 0.25 * Math.sin(theta * 4.0) * Math.cos(phi * 5.0)
        : 0.72 + 0.34 * Math.sin(3 * theta) * Math.cos(5 * phi) + 0.22 * Math.sin(7 * theta) * Math.sin(4 * phi);

    let baseSpeed =
      mode === "kilonova"
        ? isInnerLayer ? 0.07 * C_SI : 0.15 * C_SI
        : mode === "hypernova"
          ? isInnerLayer ? 8.5e6 : 1.85e7
          : mode === "type_ia"
            ? 1.25e7
            : isInnerLayer ? 4.4e6 : 9.8e6;

    // Hourglass bipolar lobe acceleration on Hypernova & Type II polar outflows
    if ((mode === "hypernova" || mode === "type_ii") && !isEqRing) {
      baseSpeed *= 0.72 + 0.56 * Math.pow(Math.abs(Math.cos(theta)), 1.6);
    }
    if (isEqRing) baseSpeed *= 0.68;

    const speed = baseSpeed * rtClump * (0.72 + Math.random() * 0.58);
    const dir: Vec3 = [
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta),
      Math.sin(theta) * Math.sin(phi),
    ];

    let ejColor = "#38bdf8";
    if (mode === "kilonova") {
      ejColor = Math.abs(dir[1]) < 0.38 ? (i % 2 === 0 ? "#f59e0b" : "#fb7185") : "#a855f7";
    } else if (mode === "type_ia") {
      ejColor = isNebWisp ? (i % 2 === 0 ? "#38bdf8" : "#fbbf24") : i % 2 === 0 ? "#e0f2fe" : "#fde047";
    } else if (mode === "hypernova") {
      ejColor = i % 4 === 0 ? "#c084fc" : i % 2 === 0 ? "#38bdf8" : "#f472b6";
    } else if (isEqRing) {
      ejColor = i % 2 === 0 ? "#f43f5e" : "#fbbf24";
    } else {
      ejColor = isInnerLayer ? (i % 2 === 0 ? "#2dd4bf" : "#fde047") : isNebWisp ? (i % 2 === 0 ? "#f43f5e" : "#38bdf8") : "#38bdf8";
    }

    debris.push({
      id: `sn-ej-${i}-${Math.random().toString(36).slice(2, 6)}`,
      pos: [
        body.pos[0] + dir[0] * Math.max(body.radiusM, 5e7),
        body.pos[1] + dir[1] * Math.max(body.radiusM, 5e7),
        body.pos[2] + dir[2] * Math.max(body.radiusM, 5e7),
      ],
      vel: [
        body.vel[0] + dir[0] * speed,
        body.vel[1] + dir[1] * speed,
        body.vel[2] + dir[2] * speed,
      ],
      colorHex: ejColor,
      tempK: mode === "kilonova" ? 35000 : isInnerLayer ? 12000 : 22000,
      radiusM: Math.max(1e6, body.radiusM * 0.08),
      massKg: (body.massKg * 0.002) / count,
      charge: 1,
      hasLifeSpores: false,
      ageS: 0,
      maxAgeS: 1e11,
      kind: isNebWisp ? "nebula" : "plasma",
      visualSize: isNebWisp ? 2.8 + Math.random() * 2.2 : isEqRing ? 1.35 : 0.95 + Math.random() * 0.45,
      streakScale: isNebWisp ? 0 : isInnerLayer ? 1.2 : 1.95,
    });
  }

  // Blast impulse, inverse-square bolometric flash heating, atmospheric stripping & extinction on planets
  const powerScale = mode === "hypernova" ? 2.8 : mode === "kilonova" ? 2.2 : 1.0;
  for (const other of allBodies) {
    if (!other.alive || other.id === body.id) continue;
    const dx = other.pos[0] - body.pos[0];
    const dy = other.pos[1] - body.pos[1];
    const dz = other.pos[2] - body.pos[2];
    const d = Math.max(1e6, Math.hypot(dx, dy, dz));
    const blastImpulse = ((1.2e44 * powerScale) * 1e-12) / (d * d);
    const dv = Math.min(2.5e5, blastImpulse / Math.max(1e15, other.massKg));
    other.vel[0] += (dx / d) * dv;
    other.vel[1] += (dy / d) * dv;
    other.vel[2] += (dz / d) * dv;

    const heatBoost = Math.min(9000, (1.5e26 * powerScale / (d * d)) * 120);
    if (heatBoost > 25) {
      other.climate.meanTempK += heatBoost;
      other.temperatureK += heatBoost;
      other.impactGlow = Math.min(1, other.impactGlow + heatBoost / 1000);
      if (other.climate.surfacePressurePa > 100) {
        const stripFrac = Math.min(0.85, heatBoost / 3200);
        other.climate.surfacePressurePa *= 1 - stripFrac;
      }
      if (other.biosphere.active && heatBoost > 120) {
        other.biosphere.extinctionLog.push({
          timeS: simTimeS,
          cause: mode === "kilonova" ? "Kilonova Gamma-Ray Burst" : "Nearby Supernova Radiation",
          severity: 0.95,
        });
        other.biosphere.floraBiomass *= 0.08;
        other.biosphere.faunaBiomass *= 0.02;
      }
    }
  }

  // Remnant transformation
  if (mode === "type_ia") {
    body.alive = false;
    body.destroyedAtS = simTimeS;
    return {
      shockwaves,
      debris,
      nebulae,
      summary: `${body.name} detonated in a thermonuclear Type Ia Supernova (complete disruption)!`,
    };
  }

  if (mode === "kilonova" || mode === "hypernova") {
    body.category = "compact";
    body.subtype = "black_hole";
    body.massKg = Math.max(2.6 * M_SUN, body.massKg * 0.42);
    body.radiusM = (2 * G_SI * body.massKg) / (C_SI * C_SI);
    body.luminosityW = mode === "hypernova" ? 0.6 * L_SUN : 0.25 * L_SUN;
    body.temperatureK = 1e-7;
    body.colorHex = "#080814";
    body.spectralClass = "BH";
  } else {
    // Type II Core-Collapse -> Spinning Pulsar with realistic Natal Kick (~220 km/s)
    const ka = (simTimeS * 1.73 + body.textureSeed) % (Math.PI * 2);
    const kickSpeed = 2.2e5;
    body.vel[0] += Math.cos(ka) * kickSpeed;
    body.vel[1] += (Math.sin(ka * 2.1) * 0.35) * kickSpeed;
    body.vel[2] += Math.sin(ka) * kickSpeed;

    body.category = "compact";
    body.subtype = "pulsar";
    body.massKg = 1.45 * M_SUN;
    body.radiusM = 12000;
    body.rotPeriodS = 0.033;
    body.luminosityW = 0.45 * L_SUN;
    body.temperatureK = 580000;
    body.colorHex = "#00e5ff";
    body.spectralClass = "PSR";
    body.climate.magneticFieldT = 1e8;
  }

  return {
    shockwaves,
    debris,
    nebulae,
    summary:
      mode === "kilonova"
        ? `Kilonova & Short GRB forged heavy r-process torus nebula and collapsed into a Black Hole!`
        : mode === "hypernova"
          ? `Hypernova! ${body.name} collapsed into a spinning Kerr Black Hole inside a Bipolar Hourglass Nebula!`
          : `${body.name} detonated in a Type II Supernova, forging a glowing Crab SNR Nebula & kicked Pulsar!`,
  };
}

/** Generate a towering Orion / Pillars-of-Creation star-forming nebula with embedded O/B knots & T-Tauri protostars. */
export function generateStarFormingNebula(opts?: {
  name?: string;
  radiusM?: number;
  cloudCount?: number;
}): { bodies: CelestialBody[]; debris: DebrisParticle[]; nebulae: NebulaCloud[]; focusId: string } {
  const radiusM = opts?.radiusM ?? 7.5 * AU_M;
  const cloudCount = opts?.cloudCount ?? 2200;

  const nebula: NebulaCloud = {
    id: "orion-nursery",
    name: opts?.name ?? "Orion Molecular Nursery",
    pos: [0, 0, 0],
    vel: [0, 0, 0],
    radiusM,
    maxRadiusM: radiusM * 1.35,
    expansionSpeedMs: 12000,
    ageS: 0,
    realAgeS: 0,
    style: "star_nursery",
    primaryHex: "#ec4899", // H-alpha magenta ionization
    secondaryHex: "#06b6d4", // O-III teal cavity
    tertiaryHex: "#fbbf24", // warm illuminated molecular dust
    axis: [0.18, 0.96, 0.2],
    density: 1.05,
    seed: 17.3,
  };

  // Trapezium cluster: 4 brilliant newborn O/B stars sculpting the cavity + 2 T-Tauri protostars
  const trapStars: CelestialBody[] = [
    createBody({
      id: "trapezium-a",
      name: "Theta¹ Orionis C",
      category: "star",
      subtype: "main_sequence",
      massKg: 14 * M_SUN,
      radiusM: 4.8 * R_SUN,
      pos: [0, 0, 0],
      vel: [0, 0, 0],
      luminosityW: 1800 * L_SUN,
      temperatureK: 28000,
      colorHex: kelvinToHex(28000),
      pinned: true,
    }),
  ];

  const compSpecs = [
    { id: "trapezium-b", name: "Theta¹ Orionis A", m: 8.5, r: 3.6, d: 1.8, t: 19500, ang: 0.4 },
    { id: "trapezium-c", name: "Theta¹ Orionis B", m: 6.2, r: 2.9, d: 2.6, t: 14200, ang: 2.3 },
    { id: "ttauri-alpha", name: "Protostar Alpha", m: 1.4, r: 2.2, d: 3.8, t: 4300, ang: 4.1 },
    { id: "ttauri-beta", name: "Protostar Beta", m: 0.9, r: 1.8, d: 4.6, t: 3650, ang: 5.4 },
  ];
  for (const s of compSpecs) {
    const dist = s.d * AU_M;
    const vOrb = Math.sqrt((G_SI * trapStars[0].massKg) / dist);
    trapStars.push(
      createBody({
        id: s.id,
        name: s.name,
        category: "star",
        subtype: "main_sequence",
        massKg: s.m * M_SUN,
        radiusM: s.r * R_SUN,
        pos: [Math.cos(s.ang) * dist, (Math.random() - 0.5) * 0.45 * AU_M, -Math.sin(s.ang) * dist],
        vel: [-Math.sin(s.ang) * vOrb, 0, -Math.cos(s.ang) * vOrb],
        luminosityW: Math.pow(s.m, 3.0) * L_SUN * 0.25,
        temperatureK: s.t,
        colorHex: kelvinToHex(s.t),
        parentId: trapStars[0].id,
      }),
    );
  }

  const debris: DebrisParticle[] = [];
  for (let i = 0; i < cloudCount; i++) {
    const theta = Math.acos(2 * Math.random() - 1);
    const phi = Math.random() * Math.PI * 2;
    const radial = radiusM * (0.22 + 0.78 * Math.pow(Math.random(), 0.72));
    const isStarKnot = i % 9 === 0;
    const pillarBias = Math.sin(phi * 3.0) * 0.28 + Math.cos(theta * 5.0) * 0.16;
    const rFinal = radial * (1 + pillarBias * 0.22);
    const px = Math.sin(theta) * Math.cos(phi) * rFinal;
    const py = Math.cos(theta) * rFinal * 0.78;
    const pz = Math.sin(theta) * Math.sin(phi) * rFinal;
    const vOrb = Math.sqrt((G_SI * trapStars[0].massKg) / Math.max(1e9, rFinal)) * 0.85;
    const tMag = Math.max(1, Math.hypot(px, pz));
    const palette = ["#ec4899", "#f472b6", "#06b6d4", "#2dd4bf", "#fbbf24", "#c084fc"];
    debris.push({
      id: `nur-${i}`,
      pos: [px, py, pz],
      vel: [(-pz / tMag) * vOrb, (Math.random() - 0.5) * vOrb * 0.18, (px / tMag) * vOrb],
      colorHex: isStarKnot ? (i % 2 === 0 ? "#e0f2fe" : "#fef08a") : palette[i % palette.length],
      tempK: isStarKnot ? 18000 : 8500,
      radiusM: R_SUN,
      massKg: 1e14,
      charge: 0,
      hasLifeSpores: false,
      ageS: 0,
      maxAgeS: 1e18,
      kind: isStarKnot ? "star" : "nebula",
      visualSize: isStarKnot ? 1.45 + Math.random() * 1.1 : 3.0 + Math.random() * 2.8,
      starburst: isStarKnot ? 0.8 : 0,
    });
  }

  return { bodies: trapStars, debris, nebulae: [nebula], focusId: trapStars[0].id };
}

function orientDiskVec(v: Vec3, tiltDeg: number, rollDeg: number): Vec3 {
  const tx = (tiltDeg * Math.PI) / 180;
  const rz = (rollDeg * Math.PI) / 180;
  const cx = Math.cos(tx);
  const sx = Math.sin(tx);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  // Rotate around X (tilt), then around Z (roll)
  const y1 = v[1] * cx - v[2] * sx;
  const z1 = v[1] * sx + v[2] * cx;
  const x2 = v[0] * cz - y1 * sz;
  const y2 = v[0] * sz + y1 * cz;
  return [x2, y2, z1];
}

function gaussianRand(): number {
  const u1 = Math.max(1e-7, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Generate a procedural Spiral / Barred-Spiral / Elliptical galaxy anchored by a SMBH + NFW Dark Matter Halo. */
export function generateGalaxy(opts: {
  name: string;
  center: Vec3;
  vel: Vec3;
  style: "spiral" | "barred_spiral" | "elliptical";
  arms?: number;
  starCount?: number;
  tracerCount?: number;
  radiusM?: number;
  coreMassKg?: number;
  tiltDeg?: number;
  rollDeg?: number;
  palette?: "milky_way" | "andromeda" | "golden" | "cyan";
}): { core: CelestialBody; stars: CelestialBody[]; debris: DebrisParticle[] } {
  const starCount = opts.starCount ?? 18;
  const tracerCount = opts.tracerCount ?? 2600;
  const maxR = opts.radiusM ?? 30 * AU_M;
  const coreMass = opts.coreMassKg ?? 1.2e6 * M_SUN;
  const tiltDeg = opts.tiltDeg ?? 0;
  const rollDeg = opts.rollDeg ?? 0;
  const palette = opts.palette ?? (opts.style === "barred_spiral" ? "milky_way" : "andromeda");

  const core = createBody({
    name: `${opts.name} Core`,
    category: "compact",
    subtype: "black_hole",
    massKg: coreMass,
    radiusM: Math.max(2e8, (2 * G_SI * coreMass) / (C_SI * C_SI)),
    pos: [...opts.center],
    vel: [...opts.vel],
    luminosityW: 140 * L_SUN,
    temperatureK: 16000,
    colorHex: palette === "cyan" ? "#bae6fd" : "#fde68a",
    axialTiltDeg: tiltDeg,
    haloNfw: {
      massKg: coreMass * 12,
      scaleRadiusM: maxR * 0.42,
    },
    isGalaxyCore: true,
  });

  const haloScale = core.haloNfw!.scaleRadiusM;
  const softR = Math.max(core.radiusM * 1.5, haloScale * 0.08);
  const enclosedMassAt = (rDist: number): number => {
    const x = rDist / Math.max(1e6, haloScale);
    return coreMass + core.haloNfw!.massKg * (Math.log(1 + x) - x / (1 + x));
  };
  const circSpeedAt = (rDist: number): number => {
    const rEff = Math.sqrt(rDist * rDist + softR * softR);
    const mEff = enclosedMassAt(rEff);
    return Math.sqrt((G_SI * mEff * rDist * rDist) / Math.pow(rEff, 3));
  };

  const stars: CelestialBody[] = [];
  const debris: DebrisParticle[] = [];
  const arms = opts.arms ?? (opts.style === "barred_spiral" ? 4 : 2);
  const barAngle = 0.42;

  // Massive representative star clusters (Barnes-Hut gravitating tracers)
  for (let i = 0; i < starCount; i++) {
    const frac = Math.pow((i + 1) / (starCount + 1), 0.76);
    const r = maxR * (0.14 + 0.84 * frac);
    const armIdx = i % arms;
    const baseAngle =
      opts.style === "elliptical"
        ? Math.random() * Math.PI * 2
        : (armIdx / arms) * Math.PI * 2 + Math.log(1 + frac * 5.0) * 2.15 + (Math.random() - 0.5) * 0.35;

    const localPos: Vec3 = [
      Math.cos(baseAngle) * r,
      opts.style === "elliptical" ? gaussianRand() * r * 0.22 : gaussianRand() * maxR * 0.015,
      -Math.sin(baseAngle) * r,
    ];
    const vOrb = circSpeedAt(r);
    const localVel: Vec3 = [-Math.sin(baseAngle) * vOrb, 0, -Math.cos(baseAngle) * vOrb];

    const posW = orientDiskVec(localPos, tiltDeg, rollDeg);
    const velW = orientDiskVec(localVel, tiltDeg, rollDeg);

    const tempK = 3800 + Math.random() * 14000;
    stars.push(
      createBody({
        name: `${opts.name} Cluster-${i + 1}`,
        category: "star",
        subtype: "main_sequence",
        massKg: 0.4 * M_SUN,
        radiusM: 0.75 * R_SUN,
        pos: [opts.center[0] + posW[0], opts.center[1] + posW[1], opts.center[2] + posW[2]],
        vel: [opts.vel[0] + velW[0], opts.vel[1] + velW[1], opts.vel[2] + velW[2]],
        luminosityW: 0.8 * L_SUN,
        temperatureK: tempK,
        colorHex: kelvinToHex(tempK),
        parentId: core.id,
      }),
    );
  }

  // Rich multi-population galactic stars & luminous H-II / dust nebulae
  for (let i = 0; i < tracerCount; i++) {
    const u = Math.random();
    let r = maxR * 0.2;
    let angle = Math.random() * Math.PI * 2;
    let yOff = 0;
    let colorHex = "#fef3c7";
    let tempK = 5600;
    let kind: DebrisParticle["kind"] = "star";
    let visualSize = 1.0 + Math.random() * 1.4;

    if (opts.style === "elliptical" || u < 0.2) {
      // 1. Warm Golden Spheroidal Bulge (or full Elliptical galaxy)
      const bulgeScale = opts.style === "elliptical" ? 0.55 : 0.19;
      r = Math.max(maxR * 0.025, Math.min(maxR * 0.96, -Math.log(1 - Math.random() * 0.92) * maxR * bulgeScale));
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const bx = r * Math.sin(phi) * Math.cos(theta);
      const by = r * Math.cos(phi) * (opts.style === "elliptical" ? 0.65 : 0.55);
      const bz = r * Math.sin(phi) * Math.sin(theta);
      angle = Math.atan2(-bz, bx);
      yOff = by;
      const bulgeColors = ["#fff7ed", "#fef3c7", "#fde68a", "#fed7aa", "#fbbf24"];
      colorHex = bulgeColors[i % bulgeColors.length];
      tempK = 4000 + Math.random() * 2400;
      if (i % 9 === 0) {
        kind = "nebula";
        colorHex = "#fcd34d";
        visualSize = 3.2 + Math.random() * 2.4;
      } else {
        visualSize = 1.1 + Math.random() * 1.5;
      }
      r = Math.max(maxR * 0.025, Math.hypot(bx, bz));
    } else if (opts.style === "barred_spiral" && u < 0.32) {
      // 2. Central Stellar Bar feeding spiral arm roots
      const along = (Math.random() - 0.5) * 2 * maxR * 0.3;
      const perp = gaussianRand() * maxR * 0.042;
      const cosB = Math.cos(barAngle);
      const sinB = Math.sin(barAngle);
      const bx = along * cosB - perp * sinB;
      const bz = -(along * sinB + perp * cosB);
      r = Math.max(maxR * 0.03, Math.hypot(bx, bz));
      angle = Math.atan2(-bz, bx);
      yOff = gaussianRand() * maxR * 0.022;
      colorHex = Math.random() < 0.65 ? "#fef3c7" : "#fde68a";
      tempK = 4600 + Math.random() * 2000;
      if (i % 8 === 0) {
        kind = "nebula";
        colorHex = "#f59e0b";
        visualSize = 2.8 + Math.random() * 1.8;
      }
    } else {
      // 3. Logarithmic Spiral Disk Stars + Luminous Blue Arms + H-II Pink/Cyan Nebulae
      const radialFrac = 0.09 + 0.93 * Math.pow(Math.random(), 0.72);
      r = maxR * radialFrac;
      const armIdx = i % arms;
      const armStart = opts.style === "barred_spiral" ? (armIdx % 2) * Math.PI + (armIdx >= 2 ? 0.52 : 0) : (armIdx / arms) * Math.PI * 2;
      const pitchWrap = (opts.style === "barred_spiral" ? 2.45 : 2.85) * Math.log(1 + radialFrac * 5.2);
      const isNebulaNode = u > 0.82;
      const spread = isNebulaNode
        ? 0.09 + 0.14 * radialFrac
        : u < 0.62
          ? 0.12 + 0.18 * radialFrac // tight bright arm spine
          : 0.45 + 0.35 * radialFrac; // wider old disk component
      angle = armStart + pitchWrap + gaussianRand() * spread;
      yOff = gaussianRand() * maxR * (0.012 + 0.014 * radialFrac);

      if (isNebulaNode) {
        kind = "nebula";
        const isH2 = Math.random() < 0.42;
        if (isH2) {
          colorHex = Math.random() < 0.5 ? "#f472b6" : "#fb7185"; // rosy magenta H-alpha star-forming region
          tempK = 11000;
          visualSize = 2.6 + Math.random() * 2.2;
        } else {
          colorHex = palette === "andromeda" ? "#60a5fa" : "#38bdf8"; // glowing blue-indigo spiral dust/gas cloud
          tempK = 9000;
          visualSize = 3.2 + Math.random() * 2.6;
        }
      } else if (u < 0.64) {
        // Young hot O/B/A spiral arm stars
        const hotColors = ["#ffffff", "#e0f2fe", "#bfdbfe", "#93c5fd", "#ddd6fe"];
        colorHex = hotColors[i % hotColors.length];
        tempK = 8500 + Math.random() * 9000;
        visualSize = 1.0 + Math.random() * 1.7;
      } else {
        // Intermediate / older disk stars
        const diskColors = ["#fef9c3", "#fef3c7", "#fde68a", "#fed7aa", "#f8fafc"];
        colorHex = diskColors[i % diskColors.length];
        tempK = 4200 + Math.random() * 3500;
        visualSize = 0.85 + Math.random() * 1.1;
      }
    }

    const vOrb = circSpeedAt(r);
    const localPos: Vec3 = [Math.cos(angle) * r, yOff, -Math.sin(angle) * r];
    // Slight velocity dispersion for realistic virialized thickness
    const vDisp = vOrb * 0.04;
    const localVel: Vec3 = [
      -Math.sin(angle) * vOrb + gaussianRand() * vDisp,
      gaussianRand() * vDisp * 0.4,
      -Math.cos(angle) * vOrb + gaussianRand() * vDisp,
    ];

    const posW = orientDiskVec(localPos, tiltDeg, rollDeg);
    const velW = orientDiskVec(localVel, tiltDeg, rollDeg);

    debris.push({
      id: `gal-${opts.name.slice(0, 3)}-${i}`,
      pos: [opts.center[0] + posW[0], opts.center[1] + posW[1], opts.center[2] + posW[2]],
      vel: [opts.vel[0] + velW[0], opts.vel[1] + velW[1], opts.vel[2] + velW[2]],
      colorHex,
      tempK,
      radiusM: R_SUN,
      massKg: 1e10,
      charge: 0,
      hasLifeSpores: false,
      ageS: 0,
      maxAgeS: 1e18,
      kind,
      parentStarId: core.id,
      visualSize,
      starburst: 0,
    });
  }

  void DAY_S;
  void M_EARTH;
  void R_EARTH;
  return { core, stars, debris };
}
