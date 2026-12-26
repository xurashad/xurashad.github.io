import {
  AU_M,
  C_SI,
  DAY_S,
  G_SI,
  L_SUN,
  LY_M,
  M_EARTH,
  M_JUPITER,
  M_MARS,
  M_MERCURY,
  M_MOON,
  M_NEPTUNE,
  M_SATURN,
  M_SUN,
  M_URANUS,
  M_VENUS,
  R_EARTH,
  R_JUPITER,
  R_MARS,
  R_MERCURY,
  R_MOON,
  R_NEPTUNE,
  R_SATURN,
  R_SUN,
  R_URANUS,
  R_VENUS,
  createBody,
  kelvinToHex,
} from "./constants";
import { keplerToCartesian, rotateVecByTiltZ } from "./orbitalMath";
import { buildDatasetSystem, spawnDatasetIntoScene } from "./datasets";
import { generateGalaxy, generateStarFormingNebula } from "./stellarCosmology";
import type { CelestialBody, DebrisParticle, ScenarioDefinition } from "./types";

function makeSolarSystem(opts?: {
  includeRingedEarth?: boolean;
  blackHoleJupiter?: boolean;
  dysonSun?: boolean;
  includeAsteroids?: boolean;
}): { bodies: CelestialBody[]; debris: DebrisParticle[]; focusId: string } {
  const sun = createBody({
    id: "sun",
    name: "Sun",
    category: "star",
    subtype: "main_sequence",
    massKg: M_SUN,
    radiusM: R_SUN,
    luminosityW: L_SUN,
    temperatureK: 5772,
    rotPeriodS: 25.38 * DAY_S,
    axialTiltDeg: 7.25,
    megastructure: opts?.dysonSun
      ? { kind: "dyson_swarm", completion: 0.62, structuralStress: 0.1, irLuminosityW: 0.55 * L_SUN }
      : null,
  });

  const bodies: CelestialBody[] = [sun];

  const planetSpecs = [
    {
      id: "mercury",
      name: "Mercury",
      mass: M_MERCURY,
      rad: R_MERCURY,
      sma: 0.387 * AU_M,
      ecc: 0.2056,
      inc: 7.005,
      omegaAsc: 48.33,
      argPeri: 29.12,
      nu: 35,
      temp: 440,
      color: "#9e9a95",
      rotS: 58.646 * DAY_S,
      category: "planet" as const,
      subtype: "terrestrial" as const,
      press: 0,
      ocean: 0,
      albedo: 0.088,
      profile: "mercury",
    },
    {
      id: "venus",
      name: "Venus",
      mass: M_VENUS,
      rad: R_VENUS,
      sma: 0.7233 * AU_M,
      ecc: 0.0068,
      inc: 3.395,
      omegaAsc: 76.68,
      argPeri: 54.88,
      nu: 120,
      temp: 737,
      color: "#e6c78a",
      // 177.36 deg tilt produces true retrograde rotation around the inverted pole
      rotS: 243.02 * DAY_S,
      category: "planet" as const,
      subtype: "terrestrial" as const,
      press: 9.2e6,
      ocean: 0,
      albedo: 0.76,
      profile: "venus",
    },
    {
      id: "earth",
      name: "Earth",
      mass: M_EARTH,
      rad: R_EARTH,
      sma: 1.0 * AU_M,
      ecc: 0.0167,
      inc: 0.0,
      omegaAsc: 0,
      argPeri: 102.94,
      nu: 205,
      temp: 288,
      color: "#2b7fff",
      rotS: 86164,
      category: "planet" as const,
      subtype: "terrestrial" as const,
      press: 101325,
      ocean: 0.71,
      albedo: 0.306,
      profile: "earth",
    },
    {
      id: "mars",
      name: "Mars",
      mass: M_MARS,
      rad: R_MARS,
      sma: 1.5237 * AU_M,
      ecc: 0.0934,
      inc: 1.85,
      omegaAsc: 49.56,
      argPeri: 286.5,
      nu: 285,
      temp: 210,
      color: "#c85b3a",
      rotS: 88642,
      category: "planet" as const,
      subtype: "terrestrial" as const,
      press: 610,
      ocean: 0,
      albedo: 0.25,
      profile: "mars",
    },
    {
      id: "jupiter",
      name: opts?.blackHoleJupiter ? "Jupiter (Black Hole)" : "Jupiter",
      mass: M_JUPITER,
      rad: opts?.blackHoleJupiter ? (2 * G_SI * M_JUPITER) / (C_SI * C_SI) : R_JUPITER,
      sma: 5.2044 * AU_M,
      ecc: 0.0489,
      inc: 1.303,
      omegaAsc: 100.46,
      argPeri: 273.87,
      nu: 65,
      temp: opts?.blackHoleJupiter ? 0.02 : 165,
      color: opts?.blackHoleJupiter ? "#090814" : "#d8a06e",
      rotS: 35730,
      category: "planet" as const,
      subtype: opts?.blackHoleJupiter ? ("black_hole" as const) : ("gas_giant" as const),
      press: 1e8,
      ocean: 0,
      albedo: 0.503,
      profile: "jupiter",
    },
    {
      id: "saturn",
      name: "Saturn",
      mass: M_SATURN,
      rad: R_SATURN,
      sma: 9.5826 * AU_M,
      ecc: 0.0565,
      inc: 2.485,
      omegaAsc: 113.66,
      argPeri: 339.39,
      nu: 155,
      temp: 134,
      color: "#e6c98e",
      rotS: 38362,
      category: "planet" as const,
      subtype: "gas_giant" as const,
      press: 1e8,
      ocean: 0,
      albedo: 0.342,
      profile: "saturn",
    },
    {
      id: "uranus",
      name: "Uranus",
      mass: M_URANUS,
      rad: R_URANUS,
      sma: 19.218 * AU_M,
      ecc: 0.0463,
      inc: 0.773,
      omegaAsc: 74.01,
      argPeri: 96.99,
      nu: 245,
      temp: 76,
      color: "#7dd3fc",
      // 97.77 deg extreme axial tilt gives Uranus retrograde sideways spin & near-vertical rings
      rotS: 62064,
      category: "planet" as const,
      subtype: "ice_giant" as const,
      press: 1e8,
      ocean: 0,
      albedo: 0.3,
      profile: "uranus",
    },
    {
      id: "neptune",
      name: "Neptune",
      mass: M_NEPTUNE,
      rad: R_NEPTUNE,
      sma: 30.11 * AU_M,
      ecc: 0.0095,
      inc: 1.77,
      omegaAsc: 131.78,
      argPeri: 276.34,
      nu: 325,
      temp: 72,
      color: "#3b66f5",
      rotS: 57996,
      category: "planet" as const,
      subtype: "ice_giant" as const,
      press: 1e8,
      ocean: 0,
      albedo: 0.29,
      profile: "neptune",
    },
    {
      id: "pluto",
      name: "Pluto",
      mass: 1.303e22,
      rad: 1.1883e6,
      sma: 39.48 * AU_M,
      ecc: 0.2488,
      inc: 17.16,
      omegaAsc: 110.3,
      argPeri: 113.76,
      nu: 12,
      temp: 44,
      color: "#d4b49c",
      rotS: 6.387 * DAY_S,
      category: "dwarf" as const,
      subtype: "icy_moon" as const,
      press: 1.0,
      ocean: 0,
      albedo: 0.58,
      profile: "pluto",
    },
  ];

  for (const sp of planetSpecs) {
    const kep = keplerToCartesian(M_SUN, sp.mass, sp.sma, sp.ecc, sp.inc, sp.omegaAsc, sp.argPeri, sp.nu);
    const isEarth = sp.id === "earth";
    const isVenus = sp.id === "venus";
    const isSaturn = sp.id === "saturn";
    const isUranus = sp.id === "uranus";
    const isJupiter = sp.id === "jupiter";
    const isNeptune = sp.id === "neptune";
    const isBHJup = isJupiter && Boolean(opts?.blackHoleJupiter);

    const axialTiltByPlanet: Record<string, number> = {
      mercury: 0.03,
      venus: 177.36,
      earth: 23.44,
      mars: 25.19,
      jupiter: 3.13,
      saturn: 26.73,
      uranus: 97.77,
      neptune: 28.32,
      pluto: 122.53,
    };

    const ringSpec = isSaturn
      ? {
          innerRadiusM: 1.24 * R_SATURN,
          outerRadiusM: 2.32 * R_SATURN,
          colorHex: "#e6d2ad",
          opacity: 0.92,
          tiltDeg: 0,
          gaps: [0.59, 0.858],
          particleCount: 1600,
          style: "saturn" as const,
        }
      : isUranus
        ? {
            innerRadiusM: 1.48 * R_URANUS,
            outerRadiusM: 2.02 * R_URANUS,
            colorHex: "#9fb5c8",
            opacity: 0.56,
            tiltDeg: 0,
            gaps: [0.45, 0.72],
            particleCount: 900,
            style: "uranus" as const,
          }
        : isJupiter && !isBHJup
          ? {
              innerRadiusM: 1.28 * R_JUPITER,
              outerRadiusM: 1.81 * R_JUPITER,
              colorHex: "#b89b7a",
              opacity: 0.18,
              tiltDeg: 0,
              gaps: [0.55, 0.82],
              particleCount: 500,
              style: "jupiter" as const,
            }
          : isNeptune
            ? {
                innerRadiusM: 1.66 * R_NEPTUNE,
                outerRadiusM: 2.54 * R_NEPTUNE,
                colorHex: "#7c94b8",
                opacity: 0.24,
                tiltDeg: 0,
                gaps: [0.42, 0.78],
                particleCount: 600,
                style: "neptune" as const,
              }
            : isEarth && opts?.includeRingedEarth
              ? {
                  innerRadiusM: 1.35 * R_EARTH,
                  outerRadiusM: 2.45 * R_EARTH,
                  colorHex: "#cbe7ff",
                  opacity: 0.88,
                  tiltDeg: 0,
                  gaps: [0.55, 0.84],
                  particleCount: 1200,
                  style: "ice" as const,
                }
              : null;

    const body = createBody({
      id: sp.id,
      name: sp.name,
      category: isBHJup ? "compact" : sp.category,
      subtype: isBHJup ? "black_hole" : sp.subtype,
      massKg: sp.mass,
      radiusM: sp.rad,
      pos: kep.pos,
      vel: kep.vel,
      rotPeriodS: sp.rotS,
      rotAngleRad: isEarth ? 1.9 : 0,
      axialTiltDeg: axialTiltByPlanet[sp.id] ?? 3.0,
      temperatureK: sp.temp,
      colorHex: isBHJup ? "#a855f7" : sp.color,
      visualProfile: sp.profile,
      parentId: "sun",
      composition: isVenus
        ? { co2: 0.96, n2: 0.035, iron: 0.3, silicate: 0.68 }
        : isEarth
          ? { iron: 0.32, silicate: 0.65, water: 0.033, n2: 0.78, o2: 0.21, co2: 0.00042, ch4: 0.000002 }
          : sp.id === "mars"
            ? { co2: 0.95, n2: 0.028, iron: 0.25, silicate: 0.72, water: 0.01 }
            : undefined,
      climate: {
        meanTempK: sp.temp,
        surfacePressurePa: sp.press,
        oceanCoverage: sp.ocean,
        iceCoverage: isEarth ? 0.09 : sp.id === "mars" ? 0.02 : 0,
        bondAlbedo: sp.albedo,
        cloudCoverage: isVenus ? 0.98 : isEarth ? 0.48 : sp.subtype === "gas_giant" ? 0.95 : 0.05,
        greenhouseK: isEarth ? 33 : isVenus ? 510 : sp.id === "mars" ? 5 : 0,
        dynamoActive: isEarth || sp.subtype === "gas_giant" || sp.subtype === "ice_giant",
      },
      biosphere: isEarth
        ? {
            active: true,
            habitabilityIndex: 0.98,
            esi: 1.0,
            era: "sapient",
            floraBiomass: 0.86,
            faunaBiomass: 0.64,
            biodiversity: 0.95,
          }
        : undefined,
      civilization: isEarth
        ? {
            active: true,
            kardashev: opts?.dysonSun ? 1.85 : 0.73,
            population: 8.1e9,
            energyW: 1.9e13,
            cityLightIntensity: 0.9,
            radioRadiusM: 120 * LY_M,
            satellites: 9800,
          }
        : undefined,
      rings: ringSpec,
    });
    bodies.push(body);
  }

  // Earth's Moon & JWST at L2
  const earth = bodies.find((b) => b.id === "earth")!;
  const moonKep = keplerToCartesian(M_EARTH, M_MOON, 384400e3, 0.055, 5.14, 125, 318, 40);
  bodies.push(
    createBody({
      id: "moon",
      name: "Moon",
      category: "moon",
      subtype: "terrestrial",
      massKg: M_MOON,
      radiusM: R_MOON,
      pos: [earth.pos[0] + moonKep.pos[0], earth.pos[1] + moonKep.pos[1], earth.pos[2] + moonKep.pos[2]],
      vel: [earth.vel[0] + moonKep.vel[0], earth.vel[1] + moonKep.vel[1], earth.vel[2] + moonKep.vel[2]],
      rotPeriodS: 27.32 * DAY_S,
      axialTiltDeg: 6.68,
      temperatureK: 220,
      colorHex: "#9ca3af",
      visualProfile: "moon",
      parentId: "earth",
      climate: { surfacePressurePa: 0, oceanCoverage: 0, iceCoverage: 0, subsurfaceOceanKm: 0, iceShellKm: 0, dynamoActive: false },
    }),
  );

  // James Webb Space Telescope near Sun-Earth L2 (~1.5M km outward from Earth relative to Sun)
  const earthRelPos: [number, number, number] = [
    earth.pos[0] - sun.pos[0],
    earth.pos[1] - sun.pos[1],
    earth.pos[2] - sun.pos[2],
  ];
  const earthRelVel: [number, number, number] = [
    earth.vel[0] - sun.vel[0],
    earth.vel[1] - sun.vel[1],
    earth.vel[2] - sun.vel[2],
  ];
  bodies.push(
    createBody({
      id: "jwst",
      name: "JWST (L2)",
      category: "spacecraft",
      subtype: "probe",
      massKg: 6200,
      radiusM: 20,
      pos: [
        sun.pos[0] + earthRelPos[0] * 1.01001,
        sun.pos[1] + earthRelPos[1] * 1.01001,
        sun.pos[2] + earthRelPos[2] * 1.01001,
      ],
      vel: [
        sun.vel[0] + earthRelVel[0] * 1.01001,
        sun.vel[1] + earthRelVel[1] * 1.01001,
        sun.vel[2] + earthRelVel[2] * 1.01001,
      ],
      temperatureK: 50,
      colorHex: "#fbbf24",
      parentId: "sun",
      propulsion: {
        kind: "chemical",
        maxThrustN: 500,
        ispS: 310,
        fuelMassKg: 240,
        throttle: 0,
        heading: [1, 0, 0],
      },
    }),
  );

  // Helper to spawn a moon coplanar with its parent planet's tilted equator & ring plane
  const addEquatorialMoon = (
    parent: CelestialBody,
    spec: {
      id: string;
      name: string;
      massKg: number;
      radiusM: number;
      smaM: number;
      ecc: number;
      incDeg: number;
      nuDeg: number;
      subtype: "volcanic_moon" | "icy_moon" | "terrestrial";
      tempK: number;
      rotPeriodS: number;
      colorHex: string;
      profile: string;
      climate?: Partial<CelestialBody["climate"]>;
      composition?: Partial<CelestialBody["composition"]>;
      biosphere?: Partial<CelestialBody["biosphere"]>;
    },
  ) => {
    const kep = keplerToCartesian(parent.massKg, spec.massKg, spec.smaM, spec.ecc, spec.incDeg, 0, 0, spec.nuDeg);
    const relPos = rotateVecByTiltZ(kep.pos, parent.axialTiltDeg);
    const relVel = rotateVecByTiltZ(kep.vel, parent.axialTiltDeg);
    bodies.push(
      createBody({
        id: spec.id,
        name: spec.name,
        category: "moon",
        subtype: spec.subtype,
        massKg: spec.massKg,
        radiusM: spec.radiusM,
        pos: [parent.pos[0] + relPos[0], parent.pos[1] + relPos[1], parent.pos[2] + relPos[2]],
        vel: [parent.vel[0] + relVel[0], parent.vel[1] + relVel[1], parent.vel[2] + relVel[2]],
        rotPeriodS: spec.rotPeriodS,
        axialTiltDeg: parent.axialTiltDeg,
        temperatureK: spec.tempK,
        colorHex: spec.colorHex,
        visualProfile: spec.profile,
        parentId: parent.id,
        climate: spec.climate,
        composition: spec.composition,
        biosphere: spec.biosphere,
      }),
    );
  };

  // Galilean Moons of Jupiter (equatorial)
  const jupiter = bodies.find((b) => b.id === "jupiter")!;
  addEquatorialMoon(jupiter, {
    id: "io",
    name: "Io",
    massKg: 8.9319e22,
    radiusM: 1.8216e6,
    smaM: 4.217e8,
    ecc: 0.004,
    incDeg: 0.05,
    nuDeg: 195,
    subtype: "volcanic_moon",
    tempK: 130,
    rotPeriodS: 1.769 * DAY_S,
    colorHex: "#eab308",
    profile: "io",
    climate: { surfacePressurePa: 1e-4, oceanCoverage: 0, iceCoverage: 0, tidalHeatingW: 1e14, dynamoActive: false },
  });
  addEquatorialMoon(jupiter, {
    id: "europa",
    name: "Europa",
    massKg: 4.7998e22,
    radiusM: 1.5608e6,
    smaM: 6.71e8,
    ecc: 0.009,
    incDeg: 0.47,
    nuDeg: 90,
    subtype: "icy_moon",
    tempK: 102,
    rotPeriodS: 3.551 * DAY_S,
    colorHex: "#bae6fd",
    profile: "europa",
    climate: { subsurfaceOceanKm: 100, iceShellKm: 20, tidalHeatingW: 8e12, iceCoverage: 0.99 },
    biosphere: { active: true, habitabilityIndex: 0.44, era: "microbial", floraBiomass: 0.14 },
  });
  addEquatorialMoon(jupiter, {
    id: "ganymede",
    name: "Ganymede",
    massKg: 1.4819e23,
    radiusM: 2.6341e6,
    smaM: 1.0704e9,
    ecc: 0.0013,
    incDeg: 0.2,
    nuDeg: 280,
    subtype: "icy_moon",
    tempK: 110,
    rotPeriodS: 7.155 * DAY_S,
    colorHex: "#9a8f82",
    profile: "ganymede",
    climate: { surfacePressurePa: 1e-5, oceanCoverage: 0, iceCoverage: 0.55, dynamoActive: true },
  });
  addEquatorialMoon(jupiter, {
    id: "callisto",
    name: "Callisto",
    massKg: 1.0759e23,
    radiusM: 2.4103e6,
    smaM: 1.8827e9,
    ecc: 0.0074,
    incDeg: 0.19,
    nuDeg: 35,
    subtype: "icy_moon",
    tempK: 134,
    rotPeriodS: 16.689 * DAY_S,
    colorHex: "#6b635a",
    profile: "callisto",
    climate: { surfacePressurePa: 1e-6, oceanCoverage: 0, iceCoverage: 0.35, dynamoActive: false },
  });

  // Saturn's Ring-Plane Moons
  const saturn = bodies.find((b) => b.id === "saturn")!;
  addEquatorialMoon(saturn, {
    id: "enceladus",
    name: "Enceladus",
    massKg: 1.08e20,
    radiusM: 2.521e5,
    smaM: 2.38e8,
    ecc: 0.0047,
    incDeg: 0.02,
    nuDeg: 145,
    subtype: "icy_moon",
    tempK: 75,
    rotPeriodS: 1.37 * DAY_S,
    colorHex: "#f1f5f9",
    profile: "enceladus",
    climate: { subsurfaceOceanKm: 40, iceShellKm: 20, tidalHeatingW: 1.6e10, iceCoverage: 1.0 },
  });
  addEquatorialMoon(saturn, {
    id: "titan",
    name: "Titan",
    massKg: 1.3452e23,
    radiusM: 2.5747e6,
    smaM: 1.22187e9,
    ecc: 0.028,
    incDeg: 0.35,
    nuDeg: 20,
    subtype: "icy_moon",
    tempK: 94,
    rotPeriodS: 15.945 * DAY_S,
    colorHex: "#d99b43",
    profile: "titan",
    composition: { water: 0.45, silicate: 0.45, n2: 0.08, ch4: 0.02 },
    climate: { surfacePressurePa: 146700, greenhouseK: 12, bondAlbedo: 0.22, oceanCoverage: 0.18, iceCoverage: 0.72, cloudCoverage: 0.75, precipitationType: "methane" },
  });

  // Uranus's Vertical-Plane Moon Titania (97.77 deg equatorial plane!)
  const uranus = bodies.find((b) => b.id === "uranus")!;
  addEquatorialMoon(uranus, {
    id: "titania",
    name: "Titania",
    massKg: 3.4e21,
    radiusM: 7.884e5,
    smaM: 4.359e8,
    ecc: 0.0011,
    incDeg: 0.34,
    nuDeg: 75,
    subtype: "icy_moon",
    tempK: 70,
    rotPeriodS: 8.706 * DAY_S,
    colorHex: "#cbd5e1",
    profile: "moon",
    climate: { surfacePressurePa: 0, oceanCoverage: 0, iceCoverage: 0.45 },
  });

  // Neptune's Retrograde Captured Moon Triton (inc = 156.8 deg!)
  const neptune = bodies.find((b) => b.id === "neptune")!;
  addEquatorialMoon(neptune, {
    id: "triton",
    name: "Triton",
    massKg: 2.139e22,
    radiusM: 1.3534e6,
    smaM: 3.5476e8,
    ecc: 0.000016,
    incDeg: 156.8,
    nuDeg: 240,
    subtype: "icy_moon",
    tempK: 38,
    rotPeriodS: 5.877 * DAY_S,
    colorHex: "#e2c8c2",
    profile: "triton",
    climate: { surfacePressurePa: 1.4, oceanCoverage: 0, iceCoverage: 0.92 },
  });

  // Zero-Momentum Barycentric Frame so the Solar System stays centered with zero drift!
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
    const vDriftX = momX / totalM;
    const vDriftY = momY / totalM;
    const vDriftZ = momZ / totalM;
    for (const b of bodies) {
      b.vel[0] -= vDriftX;
      b.vel[1] -= vDriftY;
      b.vel[2] -= vDriftZ;
    }
  }

  // 1P/Halley's Comet streaking past perihelion with glowing emerald coma & dual ion/dust tails
  const halleyKep = keplerToCartesian(M_SUN, 2.2e14, 17.83 * AU_M, 0.94, 18, 58.4, 111.3, 42);
  const halley = createBody({
    id: "halley",
    name: "1P/Halley's Comet",
    category: "comet",
    subtype: "comet",
    massKg: 2.2e14,
    radiusM: 5.5e5, // slightly visible nucleus scale; coma/tails scale dynamically with solar flux
    pos: halleyKep.pos,
    vel: halleyKep.vel,
    temperatureK: 260,
    rotPeriodS: 52.8 * 3600,
    colorHex: "#5eead4",
    parentId: "sun",
    composition: { iron: 0.05, silicate: 0.35, water: 0.55, hydrogenHelium: 0, co2: 0.03, n2: 0, o2: 0, ch4: 0.02, nh3: 0 },
  });
  bodies.push(halley);

  // Main Asteroid Belt (1,200 bodies with Kirkwood resonance gaps), 160 Jupiter Trojans & 240 Kuiper Belt icy objects
  const debris: DebrisParticle[] = [];
  if (opts?.includeAsteroids !== false) {
    for (let i = 0; i < 1200; i++) {
      let rAu = 2.12 + Math.random() * 1.18;
      // Authentic Kirkwood 3:1 (2.50 AU) & 5:2 (2.82 AU) resonance gaps
      if (Math.abs(rAu - 2.5) < 0.04 || Math.abs(rAu - 2.82) < 0.035) rAu += 0.07;
      const r = rAu * AU_M;
      const angle = Math.random() * Math.PI * 2;
      const v = Math.sqrt((G_SI * M_SUN) / r);
      debris.push({
        id: `belt-${i}`,
        pos: [Math.cos(angle) * r, (Math.random() - 0.5) * 0.14 * AU_M, -Math.sin(angle) * r],
        vel: [-Math.sin(angle) * v, (Math.random() - 0.5) * 600, -Math.cos(angle) * v],
        colorHex: i % 5 === 0 ? "#cbd5e1" : i % 3 === 0 ? "#94a3b8" : "#64748b",
        tempK: 170,
        radiusM: 5e4,
        massKg: 1e16,
        charge: 0,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1e18,
        kind: "rock",
        visualSize: 0.55 + Math.random() * 0.75,
      });
    }

    // Jupiter L4 & L5 Trojan swarms
    const jupBody = bodies.find((b) => b.id === "jupiter");
    if (jupBody) {
      const jupAng = Math.atan2(-jupBody.pos[2], jupBody.pos[0]);
      const jupR = Math.hypot(jupBody.pos[0], jupBody.pos[2]);
      const vTroj = Math.sqrt((G_SI * M_SUN) / jupR);
      for (let i = 0; i < 160; i++) {
        const lobe = i % 2 === 0 ? Math.PI / 3 : -Math.PI / 3;
        const ang = jupAng + lobe + (Math.random() - 0.5) * 0.38;
        const r = jupR * (0.94 + Math.random() * 0.12);
        debris.push({
          id: `trojan-${i}`,
          pos: [Math.cos(ang) * r, (Math.random() - 0.5) * 0.25 * AU_M, -Math.sin(ang) * r],
          vel: [-Math.sin(ang) * vTroj, 0, -Math.cos(ang) * vTroj],
          colorHex: "#b0a695",
          tempK: 120,
          radiusM: 4e4,
          massKg: 1e15,
          charge: 0,
          hasLifeSpores: false,
          ageS: 0,
          maxAgeS: 1e18,
          kind: "rock",
          visualSize: 0.65,
        });
      }
    }

    // Icy Kuiper Belt tracer ring (31–44 AU)
    for (let i = 0; i < 240; i++) {
      const r = (31 + Math.random() * 13) * AU_M;
      const ang = Math.random() * Math.PI * 2;
      const v = Math.sqrt((G_SI * M_SUN) / r);
      debris.push({
        id: `kuiper-${i}`,
        pos: [Math.cos(ang) * r, (Math.random() - 0.5) * 1.4 * AU_M, -Math.sin(ang) * r],
        vel: [-Math.sin(ang) * v, 0, -Math.cos(ang) * v],
        colorHex: i % 2 === 0 ? "#bae6fd" : "#93c5fd",
        tempK: 48,
        radiusM: 6e4,
        massKg: 1e15,
        charge: 0,
        hasLifeSpores: false,
        ageS: 0,
        maxAgeS: 1e18,
        kind: "ice",
        visualSize: 0.85,
      });
    }
  }

  return { bodies, debris, focusId: "sun" };
}

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: "gargantua-interstellar",
    name: "Gargantua — Relativistic Black Hole",
    category: "Relativity & High-Energy",
    subtitle: "3D Raymarched Geodesic Lensing, Doppler Disk & Miller's World",
    description: "True 3D Schwarzschild geodesic raymarched supermassive Kerr black hole with Doppler-beamed accretion disk bending over and under the event horizon shadow, orbited by ocean world Miller's Planet experiencing extreme gravitational time dilation.",
    defaultTimeScale: 4200,
    recommendedScaleMode: "realistic",
    physicsOverrides: {
      gravityLaw: "gr_pn",
      enableRelativisticDrag: true,
      grStrength: 1.5,
      subStepsMax: 32,
    },
    viewOverrides: {
      showSpacetimeGrid: false,
      showGravitationalWaves: true,
      showLabels: true,
      bloomIntensity: 0.95,
      starfieldBrightness: 1.15,
    },
    build: () => {
      const mBh = 4.2e6 * M_SUN;
      const rBh = (2 * G_SI * mBh) / (C_SI * C_SI);
      const bh = createBody({
        id: "gargantua",
        name: "Gargantua",
        category: "compact",
        subtype: "black_hole",
        massKg: mBh,
        radiusM: rBh,
        pos: [0, 0, 0],
        vel: [0, 0, 0],
        temperatureK: 1e-7,
        luminosityW: 1.2 * L_SUN,
        rotPeriodS: 3600,
        colorHex: "#060610",
        pinned: true,
      });

      const millerDist = rBh * 9.5;
      const vMiller = Math.sqrt((G_SI * mBh) / millerDist);
      const miller = createBody({
        id: "millers-world",
        name: "Miller's World",
        category: "planet",
        subtype: "ocean_world",
        massKg: 1.3 * M_EARTH,
        radiusM: Math.max(R_EARTH * 28, rBh * 0.22), // scaled cleanly for breathtaking close-up silhouette against accretion disk
        pos: [millerDist, rBh * 0.25, millerDist * 0.35],
        vel: [-vMiller * 0.33, 0, vMiller * 0.94],
        temperatureK: 286,
        colorHex: "#2563eb",
        parentId: "gargantua",
        visualProfile: "earth",
        climate: { surfacePressurePa: 120000, oceanCoverage: 0.96, cloudCoverage: 0.55, atmosphereColorHex: "#38bdf8" },
      });

      const mannDist = rBh * 16.5;
      const vMann = Math.sqrt((G_SI * mBh) / mannDist);
      const mann = createBody({
        id: "manns-world",
        name: "Mann's World",
        category: "planet",
        subtype: "terrestrial",
        massKg: 0.85 * M_EARTH,
        radiusM: Math.max(R_EARTH * 24, rBh * 0.18),
        pos: [-mannDist * 0.8, rBh * 1.4, -mannDist * 0.6],
        vel: [vMann * 0.6, -vMann * 0.08, -vMann * 0.8],
        temperatureK: 195,
        colorHex: "#cbd5e1",
        parentId: "gargantua",
        visualProfile: "enceladus",
        climate: { surfacePressurePa: 85000, oceanCoverage: 0.1, iceCoverage: 0.88, cloudCoverage: 0.48, atmosphereColorHex: "#bae6fd" },
      });

      const companionStar = createBody({
        id: "pantagruel",
        name: "Pantagruel (Neutron Beacon)",
        category: "star",
        subtype: "main_sequence",
        massKg: 0.9 * M_SUN,
        radiusM: Math.max(R_SUN, rBh * 0.45),
        pos: [rBh * 22, rBh * 4.5, -rBh * 14],
        vel: [0, 0, 0],
        luminosityW: 2.2 * L_SUN,
        temperatureK: 7200,
        colorHex: kelvinToHex(7200),
      });
      const vStar = Math.sqrt((G_SI * mBh) / Math.hypot(companionStar.pos[0], companionStar.pos[1], companionStar.pos[2]));
      companionStar.vel = [vStar * 0.54, 0, vStar * 0.84];

      return { bodies: [bh, miller, mann, companionStar], focusId: "gargantua" };
    },
  },
  {
    id: "saturn-majesty",
    name: "Saturn — Cassini Ring Close-Up",
    category: "Real Systems",
    subtitle: "Multi-Band Ice Rings, 3D Boulder Swarm, Enceladus & Titan",
    description: "Hero Cassini-era close-up centered on Saturn with backlit Rayleigh/Mie atmosphere, north polar hexagon, soft oblate planetary shadow across Cassini & Encke gaps, GPU-animated 3D ice boulders, Titan, and icy Enceladus.",
    defaultTimeScale: 1800,
    recommendedScaleMode: "realistic",
    viewOverrides: {
      showEclipseShadows: true,
      showAuroras: true,
      showTrails: true,
      bloomIntensity: 0.78,
      ambientLight: 0.08,
    },
    build: () => {
      const solar = makeSolarSystem({ includeAsteroids: false });
      return { bodies: solar.bodies, debris: [], focusId: "saturn" };
    },
  },
  {
    id: "solar-system",
    name: "Solar System (Full Ephemeris)",
    category: "Real Systems",
    subtitle: "8 Planets, Pluto, Halley's Comet, Major Moons, 4 Ring Systems & 1,600 Belt Bodies",
    description: "Complete J2000 N-body Solar System with true prograde/retrograde spins, 1P/Halley's Comet with dual ion/dust tails, equatorial rings, Kirkwood-gapped Main Belt, Jupiter Trojans, and Kuiper Belt.",
    defaultTimeScale: 7 * DAY_S,
    recommendedScaleMode: "observatory",
    build: () => makeSolarSystem(),
  },
  {
    id: "trappist-1",
    name: "TRAPPIST-1 Resonant System",
    category: "Real Systems",
    subtitle: "Ultra-Cool M8V Star + 7 Earth-Sized Worlds",
    description: "Compact resonant chain of 7 terrestrial exoplanets around an M-dwarf star — complete with deep red/crimson star-spectrum adapted foliage on habitable worlds e, f, and g.",
    defaultTimeScale: 0.4 * DAY_S,
    recommendedScaleMode: "observatory",
    build: () => {
      const mStar = 0.0898 * M_SUN;
      const star = createBody({
        id: "trap-star",
        name: "TRAPPIST-1",
        category: "star",
        subtype: "main_sequence",
        massKg: mStar,
        radiusM: 0.1192 * R_SUN,
        luminosityW: 0.000553 * L_SUN,
        temperatureK: 2566,
      });
      const specs = [
        { name: "TRAPPIST-1b", sma: 0.01154 * AU_M, m: 1.374 * M_EARTH, r: 1.116 * R_EARTH, t: 400, col: "#d96b43", hab: false },
        { name: "TRAPPIST-1c", sma: 0.0158 * AU_M, m: 1.308 * M_EARTH, r: 1.097 * R_EARTH, t: 342, col: "#e09f67", hab: false },
        { name: "TRAPPIST-1d", sma: 0.02227 * AU_M, m: 0.388 * M_EARTH, r: 0.788 * R_EARTH, t: 288, col: "#38bdf8", hab: true },
        { name: "TRAPPIST-1e", sma: 0.02925 * AU_M, m: 0.692 * M_EARTH, r: 0.92 * R_EARTH, t: 274, col: "#2563eb", hab: true },
        { name: "TRAPPIST-1f", sma: 0.03849 * AU_M, m: 1.039 * M_EARTH, r: 1.045 * R_EARTH, t: 245, col: "#7dd3fc", hab: true },
        { name: "TRAPPIST-1g", sma: 0.04683 * AU_M, m: 1.321 * M_EARTH, r: 1.129 * R_EARTH, t: 222, col: "#a5f3fc", hab: false },
        { name: "TRAPPIST-1h", sma: 0.06189 * AU_M, m: 0.326 * M_EARTH, r: 0.755 * R_EARTH, t: 173, col: "#cbd5e1", hab: false },
      ];
      const bodies = [star];
      specs.forEach((s, idx) => {
        const kep = keplerToCartesian(mStar, s.m, s.sma, 0.006, 0.3, 0, 0, idx * 51);
        bodies.push(
          createBody({
            name: s.name,
            category: "planet",
            subtype: s.hab ? "ocean_world" : "terrestrial",
            massKg: s.m,
            radiusM: s.r,
            pos: kep.pos,
            vel: kep.vel,
            temperatureK: s.t,
            colorHex: s.col,
            parentId: star.id,
            climate: { meanTempK: s.t, oceanCoverage: s.hab ? 0.72 : 0.05 },
            biosphere: s.hab
              ? { active: true, habitabilityIndex: 0.85, era: "terrestrial", pigmentHex: "#3d1020", floraBiomass: 0.7 }
              : undefined,
          }),
        );
      });
      return { bodies, focusId: star.id };
    },
  },
  {
    id: "binary-bh-gr",
    name: "Binary Black Hole Inspiral (GR + LIGO)",
    category: "Relativity & High-Energy",
    subtitle: "Post-Newtonian 1PN/2.5PN Chirp & Spacetime Waves",
    description: "Two stellar-mass Black Holes spiraling together under 2.5PN gravitational radiation damping, emitting propagating 3D spacetime strain ripples and LIGO waveforms.",
    defaultTimeScale: 0.008,
    recommendedScaleMode: "observatory",
    physicsOverrides: { gravityLaw: "gr_pn", grStrength: 2.2, cMultiplier: 0.35 },
    viewOverrides: { showSpacetimeGrid: true, showGravitationalWaves: true },
    build: () => {
      const m1 = 18 * M_SUN;
      const m2 = 14 * M_SUN;
      const sep = 1.6e6;
      const mu = G_SI * (m1 + m2);
      const vRel = Math.sqrt(mu / sep);
      const bh1 = createBody({
        id: "bh1",
        name: "BH Primary (18 M☉)",
        category: "compact",
        subtype: "black_hole",
        massKg: m1,
        radiusM: (2 * G_SI * m1) / (C_SI * C_SI),
        pos: [-(m2 / (m1 + m2)) * sep, 0, 0],
        vel: [0, 0, (m2 / (m1 + m2)) * vRel * 0.94],
        luminosityW: 0.25 * L_SUN,
        temperatureK: 1e-8,
      });
      const bh2 = createBody({
        id: "bh2",
        name: "BH Secondary (14 M☉)",
        category: "compact",
        subtype: "black_hole",
        massKg: m2,
        radiusM: (2 * G_SI * m2) / (C_SI * C_SI),
        pos: [(m1 / (m1 + m2)) * sep, 0, 0],
        vel: [0, 0, -(m1 / (m1 + m2)) * vRel * 0.94],
        luminosityW: 0.2 * L_SUN,
        temperatureK: 1e-8,
      });
      return { bodies: [bh1, bh2], focusId: bh1.id };
    },
  },
  {
    id: "neutron-kilonova",
    name: "Neutron Star Merger & Kilonova",
    category: "Relativity & High-Energy",
    subtitle: "Dual Pulsars → Kilonova & Gamma-Ray Burst",
    description: "Watch two magnetized millisecond pulsars inspiral via gravitational waves until impact triggers a relativistic Kilonova, forging gold/platinum and firing twin GRB beams.",
    defaultTimeScale: 0.005,
    recommendedScaleMode: "observatory",
    physicsOverrides: { gravityLaw: "gr_pn", grStrength: 2.8, cMultiplier: 0.4 },
    viewOverrides: { showGravitationalWaves: true, showMagneticFields: true },
    build: () => {
      const m = 1.5 * M_SUN;
      const sep = 6.5e5;
      const v = Math.sqrt((G_SI * (2 * m)) / sep) * 0.44;
      const ns1 = createBody({
        name: "PSR Alpha (1.5 M☉)",
        category: "compact",
        subtype: "pulsar",
        massKg: m,
        radiusM: 12000,
        pos: [-sep / 2, 0, 0],
        vel: [0, 0, v],
        rotPeriodS: 0.02,
        luminosityW: 0.6 * L_SUN,
        temperatureK: 750000,
        climate: { magneticFieldT: 1e9, dynamoActive: true },
      });
      const ns2 = createBody({
        name: "PSR Beta (1.5 M☉)",
        category: "compact",
        subtype: "pulsar",
        massKg: m,
        radiusM: 12000,
        pos: [sep / 2, 0, 0],
        vel: [0, 0, -v],
        rotPeriodS: 0.025,
        luminosityW: 0.6 * L_SUN,
        temperatureK: 750000,
        climate: { magneticFieldT: 1e9, dynamoActive: true },
      });
      return { bodies: [ns1, ns2], focusId: ns1.id };
    },
  },
  {
    id: "roche-binary-nova",
    name: "Binary Roche-Lobe Mass Transfer",
    category: "Relativity & High-Energy",
    subtitle: "Accreting White Dwarf Approaching Chandrasekhar Limit",
    description: "A bloated red giant overflows its Roche lobe, pouring hydrogen plasma along a Lagrangian stream onto a White Dwarf until it detonates as a Type Ia Supernova.",
    defaultTimeScale: 12000,
    recommendedScaleMode: "observatory",
    build: () => {
      const wd = createBody({
        id: "wd-chandra",
        name: "Accreting White Dwarf",
        category: "compact",
        subtype: "white_dwarf",
        massKg: 1.432 * M_SUN,
        radiusM: 6.4e6,
        pos: [-2.2e9, 0, 0],
        vel: [0, 0, 1.35e5],
        luminosityW: 0.25 * L_SUN,
        temperatureK: 34000,
      });
      const donor = createBody({
        id: "donor-rg",
        name: "Donor Subgiant",
        category: "star",
        subtype: "red_giant",
        massKg: 1.15 * M_SUN,
        radiusM: 3.1e9,
        pos: [2.7e9, 0, 0],
        vel: [0, 0, -1.65e5],
        luminosityW: 18 * L_SUN,
        temperatureK: 3800,
      });
      return { bodies: [wd, donor], focusId: wd.id };
    },
  },
  {
    id: "galaxy-collision",
    name: "Milky Way × Andromeda Merger",
    category: "Relativity & High-Energy",
    subtitle: "7,400-Star NFW Dark Halo Merger & Tidal Starbursts",
    description: "Barred-spiral Milky Way and grand-design Andromeda (M31) collide inside overlapping NFW dark matter halos—igniting pink/blue H-II starbursts, sweeping tidal tails, and dynamical-friction inspiral into Milkomeda.",
    defaultTimeScale: 45000,
    recommendedScaleMode: "observatory",
    physicsOverrides: { integrator: "barnes_hut", enableCollisions: true },
    viewOverrides: { showLabels: false, showTrails: true, bloomIntensity: 0.95 },
    build: () => {
      // At ~76 AU separation and ~3.185e7 M_sun total enclosed mass, circular orbital speed is ~19,300 km/s.
      // Give an oblique grazing infall velocity (~13,600 km/s relative) for dramatic tidal tails & Milkomeda merger!
      const g1 = generateGalaxy({
        name: "Milky Way",
        center: [-36 * AU_M, -2 * AU_M, 8 * AU_M],
        vel: [6.4e6, 4.5e5, -4.4e6],
        style: "barred_spiral",
        arms: 4,
        starCount: 16,
        tracerCount: 3600,
        radiusM: 28 * AU_M,
        coreMassKg: 1.0e6 * M_SUN,
        tiltDeg: 18,
        rollDeg: -14,
        palette: "milky_way",
      });
      const g2 = generateGalaxy({
        name: "Andromeda (M31)",
        center: [36 * AU_M, 4 * AU_M, -10 * AU_M],
        vel: [-4.4e6, -3.1e5, 3.0e6],
        style: "spiral",
        arms: 2,
        starCount: 18,
        tracerCount: 3800,
        radiusM: 34 * AU_M,
        coreMassKg: 1.45e6 * M_SUN,
        tiltDeg: -46,
        rollDeg: 28,
        palette: "andromeda",
      });

      const bodies = [g1.core, ...g1.stars, g2.core, ...g2.stars];
      const debris = [...g1.debris, ...g2.debris];

      // Zero-momentum barycentric centering (including NFW dark halo weights)
      let totM = 0;
      let comX = 0;
      let comY = 0;
      let comZ = 0;
      let momX = 0;
      let momY = 0;
      let momZ = 0;
      for (const b of bodies) {
        const w = b.massKg + (b.haloNfw?.massKg ?? 0);
        totM += w;
        comX += w * b.pos[0];
        comY += w * b.pos[1];
        comZ += w * b.pos[2];
        momX += w * b.vel[0];
        momY += w * b.vel[1];
        momZ += w * b.vel[2];
      }
      if (totM > 0) {
        const dx = comX / totM;
        const dy = comY / totM;
        const dz = comZ / totM;
        const vx = momX / totM;
        const vy = momY / totM;
        const vz = momZ / totM;
        for (const b of bodies) {
          b.pos[0] -= dx;
          b.pos[1] -= dy;
          b.pos[2] -= dz;
          b.vel[0] -= vx;
          b.vel[1] -= vy;
          b.vel[2] -= vz;
        }
        for (const p of debris) {
          p.pos[0] -= dx;
          p.pos[1] -= dy;
          p.pos[2] -= dz;
          p.vel[0] -= vx;
          p.vel[1] -= vy;
          p.vel[2] -= vz;
        }
      }

      return {
        bodies,
        debris,
        focusId: "__barycenter__",
      };
    },
  },
  {
    id: "quasar-agn",
    name: "Quasar & Relativistic AGN",
    category: "Relativity & High-Energy",
    subtitle: "Supermassive Black Hole with Twin Jets",
    description: "A 10⁶ M☉ supermassive black hole feeding on an ultra-luminous accretion disk, blasting collimated relativistic jets across deep space.",
    defaultTimeScale: 3600,
    recommendedScaleMode: "observatory",
    viewOverrides: { spectralBand: "visible", showSpacetimeGrid: true },
    build: () => {
      const q = createBody({
        id: "quasar",
        name: "3C 273 Quasar",
        category: "exotic",
        subtype: "quasar",
        massKg: 1e6 * M_SUN,
        radiusM: (2 * G_SI * 1e6 * M_SUN) / (C_SI * C_SI),
        luminosityW: 2500 * L_SUN,
        temperatureK: 32000,
        rotPeriodS: 45,
      });
      const b1 = createBody({
        name: "S-Star Alpha",
        category: "star",
        subtype: "main_sequence",
        massKg: 3 * M_SUN,
        radiusM: 2.2 * R_SUN,
        luminosityW: 65 * L_SUN,
        temperatureK: 14000,
        ...keplerToCartesian(1e6 * M_SUN, 3 * M_SUN, 18 * AU_M, 0.55, 22, 0, 0, 40),
      });
      const b2 = createBody({
        name: "S-Star Beta",
        category: "star",
        subtype: "main_sequence",
        massKg: 1.5 * M_SUN,
        radiusM: 1.4 * R_SUN,
        luminosityW: 4 * L_SUN,
        temperatureK: 7200,
        ...keplerToCartesian(1e6 * M_SUN, 1.5 * M_SUN, 28 * AU_M, 0.25, -18, 80, 0, 190),
      });
      return { bodies: [q, b1, b2], focusId: q.id };
    },
  },
  {
    id: "theia-impact",
    name: "Theia Giant Impact (SPH Moon Formation)",
    category: "What-If & Sci-Fi",
    subtitle: "Protoplanet Collision → Magma Ocean & Lunar Ring",
    description: "Recreates the giant impact 4.5 billion years ago where Mars-sized Theia struck proto-Earth, launching an incandescent SPH debris cloud that coalesces outside the Roche limit.",
    defaultTimeScale: 1200,
    recommendedScaleMode: "realistic",
    physicsOverrides: { enableSphImpacts: true },
    build: () => {
      const protoEarth = createBody({
        id: "proto-earth",
        name: "Proto-Earth",
        category: "planet",
        subtype: "terrestrial",
        massKg: 0.9 * M_EARTH,
        radiusM: 0.96 * R_EARTH,
        temperatureK: 1150,
        colorHex: "#d95f2b",
        impactGlow: 0.3,
        climate: { oceanCoverage: 0, surfacePressurePa: 5e6 },
      });
      const theia = createBody({
        id: "theia",
        name: "Theia",
        category: "planet",
        subtype: "terrestrial",
        massKg: 0.11 * M_EARTH,
        radiusM: 0.53 * R_EARTH,
        pos: [4.2 * R_EARTH, 0.4 * R_EARTH, -2.5 * R_EARTH],
        vel: [-9200, -400, 3200],
        temperatureK: 1400,
        colorHex: "#f97316",
      });
      return { bodies: [protoEarth, theia], focusId: protoEarth.id };
    },
  },
  {
    id: "ringed-earth",
    name: "Earth With Saturn's Rings",
    category: "What-If & Sci-Fi",
    subtitle: "Ice Ring Shadowing, Albedo Feedback & Moon",
    description: "Places a dazzling multi-band ice ring system around Earth inside its Roche limit, showing ring shadows, high albedo reflection, and lunar shepherd dynamics.",
    defaultTimeScale: 1800,
    recommendedScaleMode: "realistic",
    build: () => {
      const earth = createBody({
        id: "earth-ringed",
        name: "Ringed Earth",
        category: "planet",
        subtype: "terrestrial",
        massKg: M_EARTH,
        radiusM: R_EARTH,
        temperatureK: 284,
        rotPeriodS: 86164,
        axialTiltDeg: 23.44,
        biosphere: { active: true, habitabilityIndex: 0.95, era: "sapient", floraBiomass: 0.8 },
        civilization: { active: true, kardashev: 0.74, cityLightIntensity: 0.9, population: 8.1e9 },
        rings: {
          innerRadiusM: 1.35 * R_EARTH,
          outerRadiusM: 2.55 * R_EARTH,
          colorHex: "#d8edff",
          opacity: 0.9,
          tiltDeg: 0,
          gaps: [0.52, 0.82],
          particleCount: 1500,
          style: "ice",
        },
      });
      const sun = createBody({
        id: "sun-far",
        name: "Sun",
        category: "star",
        subtype: "main_sequence",
        massKg: M_SUN,
        radiusM: R_SUN,
        luminosityW: L_SUN,
        temperatureK: 5772,
        pos: [AU_M, 0, 0],
        vel: [0, 0, -29780],
        pinned: true,
      });
      const moonKep = keplerToCartesian(M_EARTH, M_MOON, 384400e3, 0.05, 5, 0, 0, 20);
      const moon = createBody({
        name: "Moon",
        category: "moon",
        subtype: "icy_moon",
        massKg: M_MOON,
        radiusM: R_MOON,
        pos: moonKep.pos,
        vel: moonKep.vel,
        parentId: earth.id,
      });
      return { bodies: [earth, moon, sun], focusId: earth.id };
    },
  },
  {
    id: "wormhole-gateway",
    name: "Traversable Wormhole Gateway",
    category: "What-If & Sci-Fi",
    subtitle: "Paired Ellis / Morris-Thorne Spacetime Portals",
    description: "Two linked traversable wormhole mouths bridging opposite sides of a star system — fly ships, planets, or asteroids into Mouth A and watch them emerge from Mouth B!",
    defaultTimeScale: 4 * DAY_S,
    recommendedScaleMode: "observatory",
    build: () => {
      const sun = createBody({
        id: "wh-sun",
        name: "Vega",
        category: "star",
        subtype: "main_sequence",
        massKg: 2.1 * M_SUN,
        radiusM: 2.36 * R_SUN,
        luminosityW: 40 * L_SUN,
        temperatureK: 9602,
      });
      const mA = createBody({
        id: "wh-a",
        name: "Wormhole Mouth Alpha",
        category: "exotic",
        subtype: "wormhole",
        massKg: 0.05 * M_EARTH,
        radiusM: 0.09 * AU_M,
        pos: [1.1 * AU_M, 0, 0],
        vel: [0, 0, 0],
        pinned: true,
        wormholePairId: "wh-b",
      });
      const mB = createBody({
        id: "wh-b",
        name: "Wormhole Mouth Beta",
        category: "exotic",
        subtype: "wormhole",
        massKg: 0.05 * M_EARTH,
        radiusM: 0.09 * AU_M,
        pos: [-1.4 * AU_M, 0.25 * AU_M, 0.8 * AU_M],
        vel: [0, 0, 0],
        pinned: true,
        wormholePairId: "wh-a",
      });
      const explorer = createBody({
        id: "wh-ship",
        name: "Hyperion Torch",
        category: "spacecraft",
        subtype: "warp_ship",
        massKg: 1.5e6,
        radiusM: 0.025 * AU_M,
        pos: [1.65 * AU_M, 0, 0],
        vel: [-28000, 0, 1200],
        colorHex: "#00c3f5",
        propulsion: {
          kind: "fusion_torch",
          maxThrustN: 2.5e8,
          ispS: 120000,
          fuelMassKg: 8e5,
          throttle: 0,
          heading: [-1, 0, 0],
        },
      });
      const planetKep = keplerToCartesian(2.1 * M_SUN, M_EARTH, 2.2 * AU_M, 0.08, 4, 0, 0, 95);
      const planet = createBody({
        name: "Vega Prime",
        category: "planet",
        subtype: "ocean_world",
        massKg: 1.6 * M_EARTH,
        radiusM: 1.2 * R_EARTH,
        pos: planetKep.pos,
        vel: planetKep.vel,
        temperatureK: 295,
        biosphere: { active: true, habitabilityIndex: 0.9, era: "terrestrial", pigmentHex: "#4b6ef5", floraBiomass: 0.7 },
      });
      return { bodies: [sun, mA, mB, explorer, planet], focusId: mA.id };
    },
  },
  {
    id: "dyson-type-2",
    name: "Kardashev Type II Dyson System",
    category: "What-If & Sci-Fi",
    subtitle: "Dyson Swarm · Visible Dimming & Infrared Waste Heat",
    description: "A Type II civilization encasing its star in a Dyson Swarm. Switch the Multi-Spectral Viewport between Visible and Infrared to see the star dim and the swarm glow!",
    defaultTimeScale: 5 * DAY_S,
    recommendedScaleMode: "observatory",
    viewOverrides: { showRadioSpheres: true, showCityLights: true },
    build: () => makeSolarSystem({ dysonSun: true }),
  },
  {
    id: "protoplanetary-disk",
    name: "Protoplanetary Disk & Planet Formation",
    category: "What-If & Sci-Fi",
    subtitle: "Young T-Tauri Star + Accretion Disk & Migrating Gas Giants",
    description: "A nascent star surrounded by a hot circumstellar disk of 360 planetesimals and two migrating gas giants clearing orbital gaps.",
    defaultTimeScale: 8 * DAY_S,
    recommendedScaleMode: "observatory",
    build: () => {
      const star = createBody({
        id: "ttauri",
        name: "T-Tauri Protostar",
        category: "star",
        subtype: "main_sequence",
        massKg: 1.1 * M_SUN,
        radiusM: 2.1 * R_SUN,
        luminosityW: 2.8 * L_SUN,
        temperatureK: 4400,
      });
      const j1 = createBody({
        name: "Proto-Jupiter",
        category: "planet",
        subtype: "gas_giant",
        massKg: 1.4 * M_JUPITER,
        radiusM: 1.3 * R_JUPITER,
        ...keplerToCartesian(1.1 * M_SUN, 1.4 * M_JUPITER, 3.2 * AU_M, 0.05, 1.2, 0, 0, 45),
        temperatureK: 850,
        colorHex: "#ea580c",
      });
      const j2 = createBody({
        name: "Proto-Saturn",
        category: "planet",
        subtype: "gas_giant",
        massKg: 0.45 * M_JUPITER,
        radiusM: 1.05 * R_JUPITER,
        ...keplerToCartesian(1.1 * M_SUN, 0.45 * M_JUPITER, 6.1 * AU_M, 0.08, 2.1, 0, 0, 210),
        temperatureK: 520,
        colorHex: "#f59e0b",
      });
      const debris: DebrisParticle[] = [];
      for (let i = 0; i < 360; i++) {
        const r = (0.35 + Math.random() * 8.5) * AU_M;
        const ang = Math.random() * Math.PI * 2;
        const v = Math.sqrt((G_SI * 1.1 * M_SUN) / r);
        const temp = Math.max(120, 1400 / Math.sqrt(r / (0.4 * AU_M)));
        debris.push({
          id: `disk-${i}`,
          pos: [Math.cos(ang) * r, (Math.random() - 0.5) * 0.06 * r, Math.sin(ang) * r],
          vel: [-Math.sin(ang) * v, 0, Math.cos(ang) * v],
          colorHex: kelvinToHex(Math.max(1000, temp + 800)),
          tempK: temp,
          radiusM: 6e4,
          massKg: 1e16,
          charge: 0,
          hasLifeSpores: false,
          ageS: 0,
          maxAgeS: 1e18,
          kind: temp > 700 ? "magma" : "rock",
        });
      }
      return { bodies: [star, j1, j2], debris, focusId: star.id };
    },
  },
  // Campaign Missions
  {
    id: "mission-terraform-mars",
    name: "Mission: Terraform Mars",
    category: "Missions",
    subtitle: "Raise Mean Temp ≥ 10°C & Pressure ≥ 0.5 atm",
    description: "Use the Precision Terraforming Suite (Orbital Mirrors, GHG Factories, Comet Beacons, Magnetic Shield) to turn Mars into a living blue world!",
    defaultTimeScale: 60 * DAY_S,
    recommendedScaleMode: "observatory",
    missionGoal: {
      id: "terraform-mars-goal",
      title: "Make Mars Habitable",
      brief: "Raise Mars mean temperature to ≥ 283 K (10°C) and surface pressure to ≥ 50,662 Pa (0.5 atm) while keeping it intact.",
      targetBodyId: "mars-target",
      metricLabel: "Temp & Pressure Progress",
      checkStatus: (bodies) => {
        const mars = bodies.find((b) => b.id === "mars-target");
        if (!mars || !mars.alive) {
          return { progress: 0, status: "failed", summary: "Mars was destroyed!" };
        }
        const tProg = Math.min(1, Math.max(0, (mars.climate.meanTempK - 210) / (283 - 210)));
        const pProg = Math.min(1, Math.max(0, mars.climate.surfacePressurePa / 50662));
        const progress = (tProg + pProg) / 2;
        const won = mars.climate.meanTempK >= 283 && mars.climate.surfacePressurePa >= 50662;
        return {
          progress,
          status: won ? "won" : "active",
          summary: `${(mars.climate.meanTempK - 273.15).toFixed(1)}°C · ${(mars.climate.surfacePressurePa / 101325).toFixed(2)} atm`,
        };
      },
    },
    build: () => {
      const sun = createBody({
        id: "sun-m",
        name: "Sun",
        category: "star",
        subtype: "main_sequence",
        massKg: M_SUN,
        radiusM: R_SUN,
        luminosityW: L_SUN,
        temperatureK: 5772,
      });
      const kep = keplerToCartesian(M_SUN, M_MARS, 1.524 * AU_M, 0.093, 1.85, 0, 0, 45);
      const mars = createBody({
        id: "mars-target",
        name: "Mars",
        category: "planet",
        subtype: "terrestrial",
        massKg: M_MARS,
        radiusM: R_MARS,
        pos: kep.pos,
        vel: kep.vel,
        temperatureK: 210,
        colorHex: "#c85b3a",
        parentId: "sun-m",
        composition: { water: 0.03, co2: 0.015 },
        climate: { meanTempK: 210, surfacePressurePa: 610, oceanCoverage: 0, dynamoActive: false },
      });
      return { bodies: [sun, mars], focusId: mars.id };
    },
  },
  {
    id: "mission-doomsday-defender",
    name: "Mission: Doomsday Defender",
    category: "Missions",
    subtitle: "Deflect a 50 km Comet Before Earth Impact!",
    description: "An incoming long-period comet is on a direct collision trajectory with Earth. Select the comet and use the Planetary Defense Toolkit (DART, Gravity Tractor, Laser Ablation, or Standoff Nuke) to save Earth!",
    defaultTimeScale: 1.5 * DAY_S,
    recommendedScaleMode: "observatory",
    missionGoal: {
      id: "defender-goal",
      title: "Protect Earth from Impact",
      brief: "Keep Earth alive and deflect Apophis-X past closest approach (> 180 days without impact).",
      targetBodyId: "earth-def",
      metricLabel: "Survival Countdown",
      checkStatus: (bodies, simTimeS) => {
        const earth = bodies.find((b) => b.id === "earth-def");
        if (!earth || !earth.alive || earth.impactGlow > 0.45) {
          return { progress: 0, status: "failed", summary: "Earth suffered a catastrophic impact!" };
        }
        const days = simTimeS / DAY_S;
        const progress = Math.min(1, days / 180);
        return {
          progress,
          status: days >= 180 ? "won" : "active",
          summary: `Day ${days.toFixed(1)} / 180 · Earth Safe`,
        };
      },
    },
    build: () => {
      const sun = createBody({
        id: "sun-def",
        name: "Sun",
        category: "star",
        subtype: "main_sequence",
        massKg: M_SUN,
        radiusM: R_SUN,
        luminosityW: L_SUN,
        temperatureK: 5772,
      });
      const eKep = keplerToCartesian(M_SUN, M_EARTH, AU_M, 0.016, 0, 0, 0, 0);
      const earth = createBody({
        id: "earth-def",
        name: "Earth",
        category: "planet",
        subtype: "terrestrial",
        massKg: M_EARTH,
        radiusM: R_EARTH,
        pos: eKep.pos,
        vel: eKep.vel,
        parentId: "sun-def",
        biosphere: { active: true, habitabilityIndex: 0.98, era: "sapient", floraBiomass: 0.85 },
        civilization: { active: true, kardashev: 0.73, cityLightIntensity: 0.9 },
      });
      // Place incoming comet aimed toward future Earth position
      const comet = createBody({
        id: "apophis-x",
        name: "Apophis-X Impactor",
        category: "comet",
        subtype: "comet",
        massKg: 4e16,
        radiusM: 25000,
        pos: [AU_M * 0.92, 0, 0.28 * AU_M],
        vel: [1400, 0, -1400],
        colorHex: "#fb7185",
        parentId: "sun-def",
      });
      return { bodies: [sun, earth, comet], focusId: comet.id };
    },
  },
  // Classroom Labs
  {
    id: "lab-gr-precession",
    name: "Lab: General Relativistic Precession",
    category: "Classroom Labs",
    subtitle: "Measure Mercury's Perihelion Advance (1PN)",
    description: "Guided physics lab comparing pure Newtonian closed ellipses against General Relativity 1PN perihelion precession near a compact solar mass.",
    defaultTimeScale: 4 * DAY_S,
    recommendedScaleMode: "observatory",
    physicsOverrides: { gravityLaw: "gr_pn", grStrength: 6.0, cMultiplier: 0.22 },
    labGuide: {
      title: "Relativistic Perihelion Precession Lab",
      objective: "Observe how General Relativity curves spacetime near a massive star, causing an eccentric orbit's periapsis to precess forward each revolution.",
      steps: [
        "1. Enable 'Orbital Trails' in the Overlays drawer and watch the eccentric planet trace a rosette pattern.",
        "2. Open Physics Laws and toggle Gravity Law between 'Newtonian' and 'GR 1PN/2.5PN'.",
        "3. Open Telemetry Graphs to export orbital eccentricity and semi-major axis as CSV or NumPy.",
      ],
      checkpointQuestion: "Why does Newtonian 1/r² gravity produce a closed ellipse while GR causes precession?",
      checkpointAnswer: "GR adds an effective 1/r³ correction proportional to (GM)/(c²r), breaking the Bertrand closed-orbit symmetry of 1/r potentials.",
    },
    build: () => {
      const sun = createBody({
        id: "gr-star",
        name: "Compact Sun",
        category: "star",
        subtype: "main_sequence",
        massKg: 2.2 * M_SUN,
        radiusM: 1.5 * R_SUN,
        luminosityW: 12 * L_SUN,
        temperatureK: 7200,
      });
      const kep = keplerToCartesian(2.2 * M_SUN, M_MERCURY, 0.35 * AU_M, 0.52, 0, 0, 0, 0);
      const merc = createBody({
        id: "gr-merc",
        name: "Hot Mercury",
        category: "planet",
        subtype: "terrestrial",
        massKg: M_MERCURY,
        radiusM: R_MERCURY,
        pos: kep.pos,
        vel: kep.vel,
        temperatureK: 680,
        colorHex: "#fb923c",
        parentId: sun.id,
      });
      return { bodies: [sun, merc], focusId: merc.id };
    },
  },
  {
    id: "lab-roche-limit",
    name: "Lab: Roche Limit & Ring Formation",
    category: "Classroom Labs",
    subtitle: "Tidal Shear Exceeding Self-Gravity",
    description: "An icy moon spirals just inside Saturn's fluid Roche limit (~140,000 km). Watch tidal shear shatter it into a gleaming planetary ring system!",
    defaultTimeScale: 1200,
    recommendedScaleMode: "realistic",
    viewOverrides: { showRocheLimits: true },
    labGuide: {
      title: "Roche Limit Tidal Disruption Lab",
      objective: "Determine the critical orbital radius where a planet's tidal gradient tears apart a self-gravitating moon.",
      steps: [
        "1. Turn on 'Roche Limits' in Overlays to see the translucent magenta critical sphere around Saturn.",
        "2. Observe the moon's Tidal Stress meter in the Inspector as it approaches periapsis.",
        "3. Notice how fragments settle into an equatorial ring inside the Roche limit.",
      ],
      checkpointQuestion: "Does a denser iron moon survive closer to a planet than an icy moon?",
      checkpointAnswer: "Yes! Because d_Roche = 2.44 R_p (ρ_p / ρ_s)^(1/3), higher satellite density ρ_s shrinks the Roche limit.",
    },
    build: () => {
      const saturn = createBody({
        id: "saturn-roche",
        name: "Saturn",
        category: "planet",
        subtype: "gas_giant",
        massKg: M_SATURN,
        radiusM: R_SATURN,
        temperatureK: 134,
        rotPeriodS: 38362,
        colorHex: "#e8ca94",
      });
      const rOrb = 1.9 * R_SATURN;
      const vOrb = Math.sqrt((G_SI * M_SATURN) / rOrb) * 0.92;
      const icyMoon = createBody({
        id: "roche-moon",
        name: "Doomed Icy Moon",
        category: "moon",
        subtype: "icy_moon",
        massKg: 1.5e20,
        radiusM: 4.5e5,
        pos: [rOrb, 0, 0],
        vel: [0, 0, -vOrb],
        temperatureK: 95,
        colorHex: "#bae6fd",
        parentId: saturn.id,
      });
      return { bodies: [saturn, icyMoon], focusId: saturn.id };
    },
  },
  {
    id: "crab-supernova-nebula",
    name: "Supernova & Crab Nebula Forge",
    category: "Relativity & High-Energy",
    subtitle: "Armed Type II Core-Collapse, Kicked Pulsar & 3D Raymarched SNR",
    description: "An 18 M☉ blue supergiant primed to detonate in ~2.5 seconds into a multi-stage Type II Supernova, unleashing Rayleigh-Taylor plasma filaments, an SN 1987A equatorial ring, a kicked millisecond Pulsar, and a persistent 3D volumetric Crab Nebula.",
    defaultTimeScale: 86400 * 1.8,
    recommendedScaleMode: "observatory",
    viewOverrides: {
      bloomIntensity: 0.78,
      ambientLight: 0.04,
      showTrails: true,
    },
    build: () => {
      const supergiant = createBody({
        id: "rigel-x",
        name: "Rigel-X (18 M☉)",
        category: "star",
        subtype: "main_sequence",
        massKg: 18 * M_SUN,
        radiusM: 7.2 * R_SUN,
        pos: [0, 0, 0],
        vel: [0, 0, 0],
        luminosityW: 2400 * L_SUN,
        temperatureK: 14500,
        colorHex: kelvinToHex(14500),
      });
      const innerOrb = keplerToCartesian(supergiant.massKg, M_EARTH, 1.9 * AU_M, 0.04, 2, 0, 0, 35);
      const innerWorld = createBody({
        id: "sn-planet-a",
        name: "Ashfall World",
        category: "planet",
        subtype: "terrestrial",
        massKg: 1.1 * M_EARTH,
        radiusM: R_EARTH,
        pos: innerOrb.pos,
        vel: innerOrb.vel,
        temperatureK: 420,
        colorHex: "#60a5fa",
        parentId: supergiant.id,
        visualProfile: "earth",
      });
      const outerOrb = keplerToCartesian(supergiant.massKg, M_JUPITER, 4.6 * AU_M, 0.06, -3, 0, 0, 200);
      const outerGiant = createBody({
        id: "sn-planet-b",
        name: "Cinder Giant",
        category: "planet",
        subtype: "gas_giant",
        massKg: 2.2 * M_JUPITER,
        radiusM: R_JUPITER,
        pos: outerOrb.pos,
        vel: outerOrb.vel,
        temperatureK: 260,
        colorHex: "#fbbf24",
        parentId: supergiant.id,
        visualProfile: "saturn",
      });
      return {
        bodies: [supergiant, innerWorld, outerGiant],
        timeline: [
          {
            id: "auto-sn-trigger",
            label: "Core-Collapse Detonation",
            enabled: true,
            fired: false,
            triggerType: "time",
            triggerValue: 86400 * 4.5,
            targetId: supergiant.id,
            action: "supernova",
          },
        ],
        focusId: supergiant.id,
      };
    },
  },
  {
    id: "stellar-nursery-nebula",
    name: "Orion Stellar Nursery — Nebula Forge",
    category: "Real Systems",
    subtitle: "3D Volumetric Molecular Clouds, O/B Trapezium & T-Tauri Protostars",
    description: "Colossal H-alpha magenta and O-III teal star-forming nebula raymarched in real-time 3D with 2,200 sculpted gas wisps and embedded newborn O/B stars sculpting glowing Pillars-of-Creation cavities.",
    defaultTimeScale: 86400 * 14,
    recommendedScaleMode: "observatory",
    viewOverrides: {
      bloomIntensity: 0.72,
      starfieldBrightness: 1.1,
      showTrails: true,
    },
    build: () => generateStarFormingNebula({ name: "Orion Molecular Nursery", radiusM: 7.5 * AU_M, cloudCount: 2200 }),
  },
  {
    id: "theia-giant-impact",
    name: "Theia Giant Impact (Moon Origin)",
    category: "Relativity & High-Energy",
    subtitle: "Oblique Proto-Earth Collision, 45° Curtain Cone & Lunar Disk",
    description: "4.5 billion years ago, Mars-sized protoplanet Theia struck Proto-Earth obliquely at ~10 km/s, blasting a 45° Maxwell excavation curtain, sweeping spiral magma arm, glowing silicate-vapor nebula, and antipodal shock eruption!",
    defaultTimeScale: 180,
    recommendedScaleMode: "realistic",
    physicsOverrides: {
      collisionMode: "realistic",
      enableSphImpacts: true,
      enableTides: true,
      autoSlowOnImpact: true,
      subStepsMax: 24,
    },
    build: () => {
      const protoEarth = createBody({
        id: "proto-earth",
        name: "Proto-Earth",
        category: "planet",
        subtype: "terrestrial",
        massKg: 0.9 * M_EARTH,
        radiusM: 0.96 * R_EARTH,
        pos: [0, 0, 0],
        vel: [0, 0, 0],
        temperatureK: 1450,
        rotPeriodS: 18000,
        colorHex: "#d97706",
      });
      const sep = 3.5 * R_EARTH;
      const theia = createBody({
        id: "theia-impactor",
        name: "Theia (Protoplanet)",
        category: "planet",
        subtype: "terrestrial",
        massKg: M_MARS * 1.15,
        radiusM: R_MARS * 1.05,
        pos: [sep, 0.22 * R_EARTH, -sep * 0.42],
        vel: [-9600, -160, 2900],
        temperatureK: 1200,
        rotPeriodS: 32000,
        colorHex: "#b45309",
      });
      return { bodies: [protoEarth, theia], focusId: protoEarth.id };
    },
  },
  {
    id: "betelgeuse-supernova",
    name: "Betelgeuse Supernova Crisis",
    category: "Relativity & High-Energy",
    subtitle: "Core-Collapse Red Supergiant & Pulsar Kick",
    description: "Alpha Orionis (Betelgeuse) at late carbon/oxygen burning. Select the supergiant in the Inspector and trigger a Type II or Hypernova detonation!",
    defaultTimeScale: 120000,
    recommendedScaleMode: "observatory",
    physicsOverrides: {
      enableCollisions: true,
      enableTides: true,
      enableClimate: true,
    },
    build: () => buildDatasetSystem("star-betelgeuse") ?? { bodies: [], focusId: "" },
  },
  {
    id: "gw170817-kilonova",
    name: "GW170817 Neutron Star Kilonova",
    category: "Relativity & High-Energy",
    subtitle: "GR Inspiral, Gravitational Waves & r-Process Merger",
    description: "LIGO/Virgo binary neutron stars spiraling together via 2.5PN gravitational radiation. Watch spacetime strain chirps peak into an r-process kilonova and short GRB.",
    defaultTimeScale: 0.002,
    recommendedScaleMode: "realistic",
    physicsOverrides: {
      gravityLaw: "gr_pn",
      enableRelativisticDrag: true,
      enableCollisions: true,
      grStrength: 2,
    },
    viewOverrides: {
      showGravitationalWaves: true,
      showSpacetimeGrid: true,
    },
    build: () => buildDatasetSystem("ligo-gw170817") ?? { bodies: [], focusId: "" },
  },
  {
    id: "sgr-a-star-s2",
    name: "Sagittarius A* & Star S2",
    category: "Relativity & High-Energy",
    subtitle: "4.15 Million Solar-Mass Galactic Center Black Hole",
    description: "Star S2 sweeps past the Milky Way's supermassive black hole at ~7,650 km/s (2.55% c), exhibiting unmistakable General Relativistic Schwarzschild precession.",
    defaultTimeScale: 86400 * 12,
    recommendedScaleMode: "observatory",
    physicsOverrides: {
      gravityLaw: "gr_pn",
      enableRelativisticDrag: true,
      subStepsMax: 32,
    },
    viewOverrides: {
      showSpacetimeGrid: true,
      showPredictiveOrbits: true,
    },
    build: () => buildDatasetSystem("ligo-sgr-a") ?? { bodies: [], focusId: "" },
  },
  {
    id: "kepler-90-system",
    name: "Kepler-90 (8-Planet Exoplanet System)",
    category: "Real Systems",
    subtitle: "NASA Kepler Archive — Resonant Compact Architecture",
    description: "All 8 confirmed worlds of Kepler-90 (b through i) packed inside 1.01 AU around a G0V host star, with giant Kepler-90 h in the inner Optimistic Habitable Zone (0.985–2.295 AU).",
    defaultTimeScale: 86400 * 2,
    recommendedScaleMode: "observatory",
    viewOverrides: { showHabitableZone: true, showTrails: true },
    build: () => buildDatasetSystem("exo-kepler-90") ?? { bodies: [], focusId: "" },
  },
  {
    id: "kepler-186-system",
    name: "Kepler-186 (Habitable Zone M-Dwarf System)",
    category: "Real Systems",
    subtitle: "NASA Kepler Archive — Earth-Sized Kepler-186 f in HZ",
    description: "All 5 confirmed worlds around M1V red dwarf Kepler-186, spotlighting rocky Kepler-186 f (1.17 R⊕ at 0.41 AU) inside the star's Conservative Habitable Zone (0.228–0.436 AU).",
    defaultTimeScale: 86400 * 1.5,
    recommendedScaleMode: "observatory",
    viewOverrides: { showHabitableZone: true, showTrails: true },
    build: () => buildDatasetSystem("exo-kepler-186") ?? { bodies: [], focusId: "" },
  },
  {
    id: "oumuamua-flyby",
    name: "1I/'Oumuamua Interstellar Flyby",
    category: "Real Systems",
    subtitle: "Hyperbolic Visitor Plunging Through the Inner Solar System",
    description: "Discovered in 2017 on an unbound hyperbolic trajectory (e = 1.20), 1I/'Oumuamua whips around the Sun past Earth and escapes back into interstellar space.",
    defaultTimeScale: 86400 * 3,
    recommendedScaleMode: "observatory",
    viewOverrides: { showPredictiveOrbits: true, showTrails: true },
    build: () => {
      const solar = makeSolarSystem();
      const injected = spawnDatasetIntoScene("mb-oumuamua", solar.bodies, 1);
      const bodies = [...solar.bodies, ...injected];
      const visitor = injected[0] ?? bodies[bodies.length - 1];
      return { bodies, debris: solar.debris, focusId: visitor.id };
    },
  },
];

export interface LiveExoplanetEntry {
  pl_name: string;
  hostname: string;
  pl_rade: number;
  pl_bmasse: number;
  pl_orbsmax: number;
  pl_eqt: number;
  st_teff: number;
  st_rad: number;
  st_mass: number;
}

const BUILTIN_EXOPLANETS_FALLBACK: LiveExoplanetEntry[] = [
  { pl_name: "Kepler-186 f", hostname: "Kepler-186", pl_rade: 1.17, pl_bmasse: 1.71, pl_orbsmax: 0.41, pl_eqt: 188, st_teff: 3755, st_rad: 0.523, st_mass: 0.544 },
  { pl_name: "Proxima Cen b", hostname: "Proxima Centauri", pl_rade: 1.07, pl_bmasse: 1.07, pl_orbsmax: 0.0485, pl_eqt: 234, st_teff: 3042, st_rad: 0.15, st_mass: 0.12 },
  { pl_name: "K2-18 b", hostname: "K2-18", pl_rade: 2.61, pl_bmasse: 8.63, pl_orbsmax: 0.1429, pl_eqt: 255, st_teff: 3457, st_rad: 0.44, st_mass: 0.5 },
  { pl_name: "55 Cnc e", hostname: "55 Cancri", pl_rade: 1.88, pl_bmasse: 7.99, pl_orbsmax: 0.0154, pl_eqt: 1958, st_teff: 5172, st_rad: 0.94, st_mass: 0.91 },
  { pl_name: "HD 189733 b", hostname: "HD 189733", pl_rade: 12.6, pl_bmasse: 365.0, pl_orbsmax: 0.031, pl_eqt: 1201, st_teff: 5052, st_rad: 0.78, st_mass: 0.82 },
];

/** Fetch real exoplanet ephemerides from NASA Exoplanet Archive TAP API (with instant fallback). */
export async function fetchNasaExoplanets(): Promise<{ source: string; entries: LiveExoplanetEntry[] }> {
  try {
    const query = encodeURIComponent(
      "select top 10 pl_name,hostname,pl_rade,pl_bmasse,pl_orbsmax,pl_eqt,st_teff,st_rad,st_mass from pscomppars where pl_bmasse is not null and pl_orbsmax is not null and st_mass is not null order by pl_pubdate desc",
    );
    const res = await fetch(
      `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${query}&format=json`,
      { signal: AbortSignal.timeout(4500) },
    );
    if (!res.ok) throw new Error("TAP request failed");
    const data = (await res.json()) as LiveExoplanetEntry[];
    if (Array.isArray(data) && data.length > 0) {
      return { source: "NASA Exoplanet Archive (Live TAP)", entries: data };
    }
  } catch {
    // Fallback cleanly in browser environments where TAP CORS is restricted
  }
  return { source: "NASA Exoplanet Catalog (Verified Local Sync)", entries: BUILTIN_EXOPLANETS_FALLBACK };
}

export function spawnExoplanetSystem(entry: LiveExoplanetEntry): { bodies: CelestialBody[]; focusId: string } {
  const mStar = Math.max(0.08, entry.st_mass || 1) * M_SUN;
  const rStar = Math.max(0.1, entry.st_rad || 1) * R_SUN;
  const tStar = Math.max(2300, entry.st_teff || 5772);
  const star = createBody({
    id: `exo-host-${entry.hostname}`,
    name: entry.hostname,
    category: "star",
    subtype: "main_sequence",
    massKg: mStar,
    radiusM: rStar,
    luminosityW: 4 * Math.PI * rStar * rStar * 5.670374e-8 * Math.pow(tStar, 4),
    temperatureK: tStar,
  });

  const sma = Math.max(0.01, entry.pl_orbsmax || 0.2) * AU_M;
  const pMass = Math.max(0.1, entry.pl_bmasse || 1) * M_EARTH;
  const pRad = Math.max(0.4, entry.pl_rade || 1) * R_EARTH;
  const kep = keplerToCartesian(mStar, pMass, sma, 0.03, 0, 0, 0, 35);
  const temp = entry.pl_eqt || 280;
  const isGas = (entry.pl_rade || 1) > 3.5;

  const planet = createBody({
    id: `exo-pl-${entry.pl_name}`,
    name: entry.pl_name,
    category: "planet",
    subtype: isGas ? "gas_giant" : temp > 260 && temp < 340 ? "ocean_world" : "terrestrial",
    massKg: pMass,
    radiusM: pRad,
    pos: kep.pos,
    vel: kep.vel,
    temperatureK: temp,
    colorHex: isGas ? "#38bdf8" : temp > 800 ? "#f97316" : "#2563eb",
    parentId: star.id,
    biosphere: !isGas && temp > 250 && temp < 340 ? { active: true, habitabilityIndex: 0.78, era: "microbial" } : undefined,
  });

  return { bodies: [star, planet], focusId: planet.id };
}
