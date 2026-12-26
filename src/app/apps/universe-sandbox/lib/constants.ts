import type {
  BodyCategory,
  BodySubtype,
  CelestialBody,
  ClimateState,
  Composition,
  ConstellationCulture,
  PhysicsSettings,
  ToolOptions,
  Vec3,
  ViewSettings,
} from "./types";

// Exact SI Physical Constants
export const G_SI = 6.6743e-11;
export const C_SI = 2.99792458e8;
export const SIGMA_SB = 5.670374419e-8;
export const HBAR_SI = 1.054571817e-34;
export const KB_SI = 1.380649e-23;
export const AU_M = 1.495978707e11;
export const LY_M = 9.4607304725808e15;
export const PC_M = 3.085677581491367e16;
export const DAY_S = 86400;
export const YEAR_S = 31557600; // Julian year
export const GYR_S = 1e9 * YEAR_S;

export const M_SUN = 1.98847e30;
export const R_SUN = 6.957e8;
export const L_SUN = 3.828e26;
export const T_SUN = 5772;

export const M_EARTH = 5.9722e24;
export const R_EARTH = 6.371e6;
export const M_MOON = 7.342e22;
export const R_MOON = 1.7374e6;
export const M_JUPITER = 1.8982e27;
export const R_JUPITER = 6.9911e7;
export const M_MARS = 6.4171e23;
export const R_MARS = 3.3895e6;
export const M_VENUS = 4.8675e24;
export const R_VENUS = 6.0518e6;
export const M_MERCURY = 3.3011e23;
export const R_MERCURY = 2.4397e6;
export const M_SATURN = 5.6834e26;
export const R_SATURN = 5.8232e7;
export const M_URANUS = 8.681e25;
export const R_URANUS = 2.5362e7;
export const M_NEPTUNE = 1.02413e26;
export const R_NEPTUNE = 2.4622e7;

export const DEFAULT_PHYSICS_SETTINGS: PhysicsSettings = {
  integrator: "yoshida4",
  gravityLaw: "newton",
  collisionMode: "realistic",
  collisionRestitution: 0.75,
  autoSlowOnImpact: false,
  gMultiplier: 1,
  cMultiplier: 1,
  gravityExponent: 2,
  mondA0: 1.2e-10,
  grStrength: 1,
  hubbleH0: 0,
  darkEnergyLambda: 0,
  enableTides: true,
  enableJ2: true,
  enableRoche: true,
  enableCollisions: true,
  enableSphImpacts: true,
  enableClimate: true,
  enableTectonics: true,
  enableAstrobiology: true,
  enableCivilizations: true,
  enableRelativisticDrag: false,
  enableYarkovsky: false,
  enableLorentz: true,
  enableHawking: true,
  deterministic: false,
  seed: 421337,
  customForceScript: "// Optional additive acceleration (ax, ay, az) in m/s^2\n// Available: body, bodies, G, t\nreturn [0, 0, 0];",
  softeningM: 1e4,
  subStepsMax: 64,
};

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
  visualScaleMode: "hybrid",
  visualSizeScale: 16,
  autoScaleNearCamera: true,
  showPinpointBeacons: true,
  showScaleBar: true,
  showEclipseShadows: true,
  trailLength: 180,
  starfieldBrightness: 1.0,
  sceneBrightness: 1.08,
  ambientLight: 0.032,
  starBrightness: 1.0,
  surfaceDetail: 1.0,
  showAuroras: true,
  spectralBand: "visible",
  heatmapMode: "realistic",
  exposureMode: "log_hdr",
  cameraMode: "orbit",
  constellationCulture: "iau",
  showTrails: true,
  showPredictiveOrbits: true,
  showLagrangePoints: false,
  showBarycenters: false,
  showHabitableZone: false,
  showFrostLine: false,
  showHillSpheres: false,
  showRocheLimits: false,
  showMagneticFields: false,
  showVelocityVectors: false,
  showSpacetimeGrid: false,
  showGravitationalWaves: true,
  showCityLights: true,
  showRadioSpheres: false,
  showLabels: true,
  showEventFeed: true,
  relativisticOptics: false,
  bloomIntensity: 0.62,
  starfieldDensity: 1,
  lodLevel: "auto",
};

export interface LightingPreset {
  id: string;
  label: string;
  patch: Partial<ViewSettings>;
}

export const LIGHTING_PRESETS: LightingPreset[] = [
  {
    id: "realistic",
    label: "Realistic",
    patch: {
      sceneBrightness: 1.0,
      ambientLight: 0.02,
      starBrightness: 1.0,
      starfieldBrightness: 0.9,
      bloomIntensity: 0.68,
      exposureMode: "human",
    },
  },
  {
    id: "observatory",
    label: "Observatory",
    patch: {
      sceneBrightness: 1.25,
      ambientLight: 0.16,
      starBrightness: 1.05,
      starfieldBrightness: 1.15,
      bloomIntensity: 0.75,
      exposureMode: "log_hdr",
    },
  },
  {
    id: "cinematic",
    label: "Cinematic",
    patch: {
      sceneBrightness: 1.12,
      ambientLight: 0.05,
      starBrightness: 1.25,
      starfieldBrightness: 1.1,
      bloomIntensity: 1.05,
      exposureMode: "auto",
    },
  },
  {
    id: "inspect",
    label: "Inspect Dark",
    patch: {
      sceneBrightness: 1.38,
      ambientLight: 0.28,
      starBrightness: 0.85,
      starfieldBrightness: 1.2,
      bloomIntensity: 0.45,
      exposureMode: "log_hdr",
    },
  },
];

export const DEFAULT_TOOL_OPTIONS: ToolOptions = {
  spawnTemplateId: "earth",
  spawnOrbitMode: "circular",
  spawnEccentricity: 0.15,
  spawnLagrangeIndex: 4,
  spawnMassScale: 1,
  spawnRadiusScale: 1,
  spawnSpeedScale: 1,
  placeOnce: true,
  laserPowerW: 5e26,
  laserRadiusScale: 1,
  laserColorHex: "#00e5ff",
  laserPushMode: false,
  sculptMode: "raise",
  sculptStrength: 0.65,
  sculptRadius: 0.14,
  gravityMode: "well",
  gravityStrength: 1,
  weaponKind: "explode",
  weaponYieldScale: 1,
  defenseMethod: "dart_impactor",
  megastructureKind: "dyson_swarm",
  timeBubbleFactor: 1000,
};

/** Approximate blackbody Kelvin -> sRGB (Tanner Helland curve, clamped 800..40000 K). */
export function kelvinToRgb(kelvin: number): [number, number, number] {
  const t = Math.max(800, Math.min(40000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(Math.max(1, t)) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }

  return [
    Math.max(0, Math.min(255, Math.round(r))) / 255,
    Math.max(0, Math.min(255, Math.round(g))) / 255,
    Math.max(0, Math.min(255, Math.round(b))) / 255,
  ];
}

export function kelvinToHex(kelvin: number): string {
  const [r, g, b] = kelvinToRgb(kelvin);
  const toHex = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function classifyStar(tempK: number, category: BodyCategory, subtype: BodySubtype): string {
  if (subtype === "black_hole" || subtype === "micro_bh") return "BH";
  if (subtype === "quasar") return "AGN";
  if (subtype === "white_hole") return "WH";
  if (subtype === "wormhole") return "ER-Bridge";
  if (subtype === "neutron_star" || subtype === "pulsar") return "NS";
  if (subtype === "magnetar") return "SGR";
  if (subtype === "white_dwarf") return "DA";
  if (subtype === "red_giant") return "M-III";
  if (subtype === "thorne_zytkow") return "TZO";
  if (subtype === "brown_dwarf") return tempK > 1400 ? "L5" : "T8";
  if (category !== "star") return subtype.replace(/_/g, " ").toUpperCase();
  if (tempK >= 30000) return "O5V";
  if (tempK >= 10000) return "B3V";
  if (tempK >= 7500) return "A1V";
  if (tempK >= 6000) return "F5V";
  if (tempK >= 5200) return "G2V";
  if (tempK >= 3700) return "K4V";
  return "M3V";
}

export function defaultCompositionFor(subtype: BodySubtype): Composition {
  switch (subtype) {
    case "main_sequence":
    case "red_giant":
    case "brown_dwarf":
    case "thorne_zytkow":
      return { iron: 0.002, silicate: 0.003, water: 0.005, hydrogenHelium: 0.985, co2: 0.001, n2: 0.001, o2: 0.002, ch4: 0.001, nh3: 0 };
    case "gas_giant":
      return { iron: 0.02, silicate: 0.04, water: 0.06, hydrogenHelium: 0.85, co2: 0, n2: 0, o2: 0, ch4: 0.02, nh3: 0.01 };
    case "ice_giant":
      return { iron: 0.05, silicate: 0.14, water: 0.56, hydrogenHelium: 0.16, co2: 0.01, n2: 0.01, o2: 0, ch4: 0.05, nh3: 0.02 };
    case "ocean_world":
    case "icy_moon":
    case "comet":
      return { iron: 0.12, silicate: 0.34, water: 0.5, hydrogenHelium: 0, co2: 0.02, n2: 0.01, o2: 0, ch4: 0.01, nh3: 0 };
    case "iron" as never:
      return { iron: 0.85, silicate: 0.15, water: 0, hydrogenHelium: 0, co2: 0, n2: 0, o2: 0, ch4: 0, nh3: 0 };
    default:
      return { iron: 0.32, silicate: 0.65, water: 0.02, hydrogenHelium: 0, co2: 0.002, n2: 0.006, o2: 0.002, ch4: 0, nh3: 0 };
  }
}

export function defaultClimateFor(subtype: BodySubtype, tempK: number): ClimateState {
  const isGas = subtype === "gas_giant" || subtype === "ice_giant";
  const isOcean = subtype === "ocean_world";
  const isIcy = subtype === "icy_moon" || subtype === "comet";
  const isTerrestrial = subtype === "terrestrial";
  return {
    meanTempK: tempK,
    minTempK: tempK - 18,
    maxTempK: tempK + 18,
    surfacePressurePa: isGas ? 1e8 : isTerrestrial ? 101325 : isOcean ? 2.5e5 : isIcy ? 1e-4 : 0,
    greenhouseK: isTerrestrial ? 33 : isOcean ? 45 : 0,
    bondAlbedo: isGas ? 0.34 : isIcy ? 0.68 : isOcean ? 0.24 : 0.29,
    oceanCoverage: isOcean ? 0.98 : isTerrestrial ? 0.68 : 0,
    iceCoverage: isIcy ? 0.96 : isTerrestrial ? 0.08 : 0,
    cloudCoverage: isTerrestrial ? 0.5 : isOcean ? 0.65 : isGas ? 0.95 : 0,
    axialTiltDeg: isTerrestrial ? 23.4 : 3.1,
    magneticFieldT: isGas ? 4.2e-4 : isTerrestrial ? 4.5e-5 : 1e-7,
    dynamoActive: isGas || isTerrestrial || isOcean,
    escapeRateKgS: 1.5,
    subsurfaceOceanKm: isIcy ? 80 : 0,
    iceShellKm: isIcy ? 18 : 0,
    hazeOpacity: isGas ? 0.25 : 0.05,
    precipitationType: isTerrestrial || isOcean ? "water" : tempK < 120 && isIcy ? "methane" : "none",
    volcanicAerosols: 0,
    tidalHeatingW: 0,
    internalHeatWm2: subtype === "gas_giant" ? 13.5 : subtype === "ice_giant" ? 2.4 : 0.08,
  };
}

let bodyUidCounter = 1;
export function nextBodyId(prefix = "body"): string {
  bodyUidCounter += 1;
  return `${prefix}-${bodyUidCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface CreateBodyParams {
  id?: string;
  name: string;
  category: BodyCategory;
  subtype: BodySubtype;
  massKg: number;
  radiusM: number;
  pos?: Vec3;
  vel?: Vec3;
  rotPeriodS?: number;
  rotAngleRad?: number;
  axialTiltDeg?: number;
  luminosityW?: number;
  temperatureK?: number;
  colorHex?: string;
  customLightEmitter?: boolean;
  composition?: Partial<Composition>;
  climate?: Partial<ClimateState>;
  rings?: CelestialBody["rings"];
  biosphere?: Partial<CelestialBody["biosphere"]>;
  civilization?: Partial<CelestialBody["civilization"]>;
  megastructure?: CelestialBody["megastructure"];
  propulsion?: CelestialBody["propulsion"];
  haloNfw?: CelestialBody["haloNfw"];
  wormholePairId?: string | null;
  isStrangeMatter?: boolean;
  textureSeed?: number;
  pinned?: boolean;
  isGalaxyCore?: boolean;
  parentId?: string | null;
  impactGlow?: number;
  visualProfile?: string;
  ageGyr?: number;
}

export function createBody(p: CreateBodyParams): CelestialBody {
  const tempK = p.temperatureK ?? (p.category === "star" ? 5772 : 288);
  const defaultAgeGyr =
    p.category === "star"
      ? Math.min(4.6, 10 * Math.pow(Math.max(0.08, p.massKg / M_SUN), -2.5) * 0.28)
      : 4.6;
  const comp: Composition = {
    ...defaultCompositionFor(p.subtype),
    ...(p.composition ?? {}),
  };
  const climate: ClimateState = {
    ...defaultClimateFor(p.subtype, tempK),
    ...(p.climate ?? {}),
  };
  const rotPeriodS = p.rotPeriodS ?? (p.category === "star" ? 25 * DAY_S : DAY_S);
  const colorHex =
    p.colorHex ??
    (p.category === "star"
      ? kelvinToHex(tempK)
      : p.subtype === "black_hole" || p.subtype === "micro_bh"
        ? "#080814"
        : p.subtype === "gas_giant"
          ? "#d6a46c"
          : p.subtype === "ice_giant"
            ? "#5cb8ff"
            : p.subtype === "ocean_world"
              ? "#1b6fe8"
              : "#4d8bf5");

  return {
    id: p.id ?? nextBodyId(p.category),
    name: p.name,
    category: p.category,
    subtype: p.subtype,
    massKg: p.massKg,
    radiusM: p.radiusM,
    pos: p.pos ? [...p.pos] : [0, 0, 0],
    vel: p.vel ? [...p.vel] : [0, 0, 0],
    acc: [0, 0, 0],
    rotPeriodS,
    rotAngleRad: p.rotAngleRad ?? 0,
    axialTiltDeg: p.axialTiltDeg ?? climate.axialTiltDeg,
    oblateness: 0.003,
    j2: p.subtype === "gas_giant" ? 0.0147 : 0.00108,
    luminosityW: p.luminosityW ?? 0,
    temperatureK: tempK,
    metallicity: 0.02,
    ageGyr: p.ageGyr ?? defaultAgeGyr,
    spectralClass: classifyStar(tempK, p.category, p.subtype),
    colorHex,
    customLightEmitter: Boolean(p.customLightEmitter),
    composition: comp,
    climate,
    biosphere: {
      active: false,
      habitabilityIndex: 0,
      esi: 0,
      era: "prebiotic",
      biochemistry: "carbon_water",
      pigmentHex: "#2ca85c",
      floraBiomass: 0,
      faunaBiomass: 0,
      biodiversity: 0,
      evolutionSpeed: 1,
      extinctionLog: [],
      ...(p.biosphere ?? {}),
    },
    civilization: {
      active: false,
      kardashev: 0,
      population: 0,
      energyW: 0,
      cityLightIntensity: 0,
      radioRadiusM: 0,
      satellites: 0,
      kesslerRisk: 0,
      terraformingActive: false,
      terraforming: {
        orbitalMirrors: 0,
        l1Sunshade: 0,
        magneticShield: false,
        ghgFactories: 0,
        scrubberFactories: 0,
        cometBeacons: 0,
      },
      defenseActive: false,
      colonies: [],
      emissionsFactor: 0,
      ...(p.civilization ?? {}),
    },
    rings: p.rings ?? null,
    surfaceGrid: null,
    parentId: p.parentId ?? null,
    trail: [],
    craters: [],
    seismicWaves: [],
    megastructure: p.megastructure ?? null,
    propulsion: p.propulsion ?? null,
    wormholePairId: p.wormholePairId ?? null,
    wormholeCooldownS: 0,
    haloNfw: p.haloNfw ?? null,
    isStrangeMatter: Boolean(p.isStrangeMatter),
    pinned: Boolean(p.pinned),
    alive: true,
    destroyedAtS: null,
    textureSeed: p.textureSeed ?? Math.floor(Math.random() * 1e6),
    customTextureUrl: null,
    proceduralParams: {
      octaves: 5,
      roughness: 0.52,
      seaLevelOffset: 0,
      craterDensity: p.subtype === "icy_moon" || p.subtype === "irregular_asteroid" ? 0.65 : 0.18,
      continentScale: 2.4,
    },
    cutaway: {
      enabled: false,
      sliceAngleDeg: 110,
    },
    impactGlow: p.impactGlow ?? 0,
    tidalStress: 0,
    timeDilationFactor: 1,
    isGalaxyCore: p.isGalaxyCore,
    flareTimerS: 0,
    visualProfile: p.visualProfile,
  };
}

export interface ObjectTemplate {
  id: string;
  name: string;
  group: "Stars" | "Compact & Exotic" | "Planets & Moons" | "Small Bodies" | "Spacecraft" | "Megastructures";
  subtitle: string;
  accentHex: string;
  create: (pos?: Vec3, vel?: Vec3) => CelestialBody;
}

export const OBJECT_CATALOG: ObjectTemplate[] = [
  // Stars
  {
    id: "sun",
    name: "G-Type Star (Sun)",
    group: "Stars",
    subtitle: "1.0 M☉ · 5,772 K · Main Sequence",
    accentHex: "#ffd27d",
    create: (pos, vel) =>
      createBody({
        name: "Sol Analog",
        category: "star",
        subtype: "main_sequence",
        massKg: M_SUN,
        radiusM: R_SUN,
        luminosityW: L_SUN,
        temperatureK: 5772,
        rotPeriodS: 25.4 * DAY_S,
        pos,
        vel,
      }),
  },
  {
    id: "red_dwarf",
    name: "M-Dwarf (TRAPPIST-1)",
    group: "Stars",
    subtitle: "0.09 M☉ · 2,566 K · Cool Red Star",
    accentHex: "#ff6b4a",
    create: (pos, vel) =>
      createBody({
        name: "Red Dwarf",
        category: "star",
        subtype: "main_sequence",
        massKg: 0.0898 * M_SUN,
        radiusM: 0.1192 * R_SUN,
        luminosityW: 0.000553 * L_SUN,
        temperatureK: 2566,
        rotPeriodS: 3.3 * DAY_S,
        pos,
        vel,
      }),
  },
  {
    id: "blue_supergiant",
    name: "O-Type Blue Giant (Rigel)",
    group: "Stars",
    subtitle: "21 M☉ · 28,000 K · Luminous UV Star",
    accentHex: "#7cc4ff",
    create: (pos, vel) =>
      createBody({
        name: "Blue Supergiant",
        category: "star",
        subtype: "main_sequence",
        massKg: 21 * M_SUN,
        radiusM: 12 * R_SUN,
        luminosityW: 65000 * L_SUN,
        temperatureK: 28000,
        rotPeriodS: 6 * DAY_S,
        pos,
        vel,
      }),
  },
  {
    id: "red_giant",
    name: "Red Giant (Aldebaran)",
    group: "Stars",
    subtitle: "1.2 M☉ · 3,900 K · 44 R☉",
    accentHex: "#ff7f50",
    create: (pos, vel) =>
      createBody({
        name: "Red Giant",
        category: "star",
        subtype: "red_giant",
        massKg: 1.16 * M_SUN,
        radiusM: 44 * R_SUN,
        luminosityW: 439 * L_SUN,
        temperatureK: 3910,
        rotPeriodS: 180 * DAY_S,
        pos,
        vel,
      }),
  },
  {
    id: "brown_dwarf",
    name: "Brown Dwarf (T-Type)",
    group: "Stars",
    subtitle: "45 M_J · 1,100 K · Sub-Stellar",
    accentHex: "#a84b6a",
    create: (pos, vel) =>
      createBody({
        name: "Brown Dwarf",
        category: "star",
        subtype: "brown_dwarf",
        massKg: 45 * M_JUPITER,
        radiusM: 0.95 * R_JUPITER,
        luminosityW: 2e-5 * L_SUN,
        temperatureK: 1100,
        rotPeriodS: 8 * 3600,
        pos,
        vel,
      }),
  },
  // Compact & Exotic
  {
    id: "white_dwarf",
    name: "White Dwarf (Sirius B)",
    group: "Compact & Exotic",
    subtitle: "1.02 M☉ · 5,800 km · 25,000 K",
    accentHex: "#cfe9ff",
    create: (pos, vel) =>
      createBody({
        name: "White Dwarf",
        category: "compact",
        subtype: "white_dwarf",
        massKg: 1.02 * M_SUN,
        radiusM: 5.84e6,
        luminosityW: 0.056 * L_SUN,
        temperatureK: 25200,
        rotPeriodS: 1200,
        pos,
        vel,
      }),
  },
  {
    id: "pulsar",
    name: "Millisecond Pulsar",
    group: "Compact & Exotic",
    subtitle: "1.45 M☉ · 12 km · Relativistic Jets",
    accentHex: "#00e5ff",
    create: (pos, vel) =>
      createBody({
        name: "Pulsar PSR",
        category: "compact",
        subtype: "pulsar",
        massKg: 1.45 * M_SUN,
        radiusM: 12000,
        luminosityW: 0.35 * L_SUN,
        temperatureK: 650000,
        rotPeriodS: 0.033,
        climate: { magneticFieldT: 1e8, dynamoActive: true },
        pos,
        vel,
      }),
  },
  {
    id: "magnetar",
    name: "Magnetar (SGR 1806)",
    group: "Compact & Exotic",
    subtitle: "1.8 M☉ · 10¹¹ Tesla · Starquakes",
    accentHex: "#c084fc",
    create: (pos, vel) =>
      createBody({
        name: "Magnetar",
        category: "compact",
        subtype: "magnetar",
        massKg: 1.8 * M_SUN,
        radiusM: 12000,
        luminosityW: 1.2 * L_SUN,
        temperatureK: 900000,
        rotPeriodS: 2.1,
        climate: { magneticFieldT: 1e11, dynamoActive: true },
        pos,
        vel,
      }),
  },
  {
    id: "black_hole",
    name: "Stellar Black Hole",
    group: "Compact & Exotic",
    subtitle: "10 M☉ · Accretion & Gravitational Lensing",
    accentHex: "#7b2ff7",
    create: (pos, vel) =>
      createBody({
        name: "Black Hole",
        category: "compact",
        subtype: "black_hole",
        massKg: 10 * M_SUN,
        radiusM: (2 * G_SI * 10 * M_SUN) / (C_SI * C_SI),
        luminosityW: 0.05 * L_SUN,
        temperatureK: 6e-9,
        rotPeriodS: 0.005,
        pos,
        vel,
      }),
  },
  {
    id: "smbh_quasar",
    name: "Quasar (AGN Core)",
    group: "Compact & Exotic",
    subtitle: "10⁶ M☉ · Relativistic Twin Jets",
    accentHex: "#a855f7",
    create: (pos, vel) =>
      createBody({
        name: "Quasar Core",
        category: "exotic",
        subtype: "quasar",
        massKg: 1e6 * M_SUN,
        radiusM: (2 * G_SI * 1e6 * M_SUN) / (C_SI * C_SI),
        luminosityW: 2500 * L_SUN,
        temperatureK: 32000,
        rotPeriodS: 45,
        pos,
        vel,
      }),
  },
  {
    id: "white_hole",
    name: "White Hole (Repulsor)",
    group: "Compact & Exotic",
    subtitle: "Negative-Pressure Outflow Singularity",
    accentHex: "#f8fafc",
    create: (pos, vel) =>
      createBody({
        name: "White Hole",
        category: "exotic",
        subtype: "white_hole",
        massKg: -5 * M_SUN,
        radiusM: 2.5e4,
        luminosityW: 12 * L_SUN,
        temperatureK: 22000,
        colorHex: "#e0f2fe",
        pos,
        vel,
      }),
  },
  {
    id: "wormhole",
    name: "Morris-Thorne Wormhole",
    group: "Compact & Exotic",
    subtitle: "Traversable Spacetime Portal",
    accentHex: "#38bdf8",
    create: (pos, vel) =>
      createBody({
        name: "Wormhole Mouth",
        category: "exotic",
        subtype: "wormhole",
        massKg: 0.1 * M_EARTH,
        radiusM: 5 * R_EARTH,
        luminosityW: 0.001 * L_SUN,
        temperatureK: 9500,
        colorHex: "#00c3f5",
        pos,
        vel,
      }),
  },
  // Planets & Moons
  {
    id: "earth",
    name: "Earth (Living World)",
    group: "Planets & Moons",
    subtitle: "1.0 M⊕ · Oceans, Atmosphere & Biosphere",
    accentHex: "#38bdf8",
    create: (pos, vel) =>
      createBody({
        name: "Earth",
        category: "planet",
        subtype: "terrestrial",
        massKg: M_EARTH,
        radiusM: R_EARTH,
        temperatureK: 288,
        rotPeriodS: 86164,
        axialTiltDeg: 23.44,
        colorHex: "#2d7ff9",
        biosphere: {
          active: true,
          habitabilityIndex: 0.98,
          esi: 1.0,
          era: "sapient",
          floraBiomass: 0.85,
          faunaBiomass: 0.62,
          biodiversity: 0.94,
        },
        civilization: {
          active: true,
          kardashev: 0.73,
          population: 8.1e9,
          energyW: 1.9e13,
          cityLightIntensity: 0.85,
          radioRadiusM: 120 * LY_M,
          satellites: 9500,
          kesslerRisk: 0.14,
        },
        pos,
        vel,
      }),
  },
  {
    id: "mars",
    name: "Mars (Desert World)",
    group: "Planets & Moons",
    subtitle: "0.107 M⊕ · Iron Oxide & Polar Caps",
    accentHex: "#e06c47",
    create: (pos, vel) =>
      createBody({
        name: "Mars",
        category: "planet",
        subtype: "terrestrial",
        massKg: M_MARS,
        radiusM: R_MARS,
        temperatureK: 210,
        rotPeriodS: 88642,
        axialTiltDeg: 25.19,
        colorHex: "#c95b38",
        composition: { iron: 0.25, silicate: 0.72, water: 0.02, co2: 0.01 },
        climate: {
          meanTempK: 210,
          surfacePressurePa: 610,
          greenhouseK: 5,
          bondAlbedo: 0.25,
          oceanCoverage: 0,
          iceCoverage: 0.06,
          cloudCoverage: 0.05,
          magneticFieldT: 1e-8,
          dynamoActive: false,
        },
        pos,
        vel,
      }),
  },
  {
    id: "super_earth",
    name: "Carbon Super-Earth",
    group: "Planets & Moons",
    subtitle: "1.8 M⊕ · High-Gravity Ocean Exoplanet",
    accentHex: "#22d3ee",
    create: (pos, vel) =>
      createBody({
        name: "Super-Earth",
        category: "planet",
        subtype: "ocean_world",
        massKg: 1.8 * M_EARTH,
        radiusM: 1.24 * R_EARTH,
        temperatureK: 294,
        rotPeriodS: 68000,
        colorHex: "#1498d5",
        biosphere: { active: true, habitabilityIndex: 0.89, esi: 0.88, era: "complex_aquatic", floraBiomass: 0.6 },
        pos,
        vel,
      }),
  },
  {
    id: "jupiter",
    name: "Jupiter (Gas Giant)",
    group: "Planets & Moons",
    subtitle: "317.8 M⊕ · Banded Anticyclones",
    accentHex: "#e2a970",
    create: (pos, vel) =>
      createBody({
        name: "Jupiter",
        category: "planet",
        subtype: "gas_giant",
        massKg: M_JUPITER,
        radiusM: R_JUPITER,
        temperatureK: 165,
        rotPeriodS: 35730,
        axialTiltDeg: 3.13,
        colorHex: "#d49a6a",
        pos,
        vel,
      }),
  },
  {
    id: "saturn",
    name: "Saturn (Ringed Giant)",
    group: "Planets & Moons",
    subtitle: "95.2 M⊕ · Multi-Band Ice Rings",
    accentHex: "#f3d19c",
    create: (pos, vel) =>
      createBody({
        name: "Saturn",
        category: "planet",
        subtype: "gas_giant",
        massKg: M_SATURN,
        radiusM: R_SATURN,
        temperatureK: 134,
        rotPeriodS: 38362,
        axialTiltDeg: 26.73,
        colorHex: "#e8ca94",
        rings: {
          innerRadiusM: 1.24 * R_SATURN,
          outerRadiusM: 2.32 * R_SATURN,
          colorHex: "#e6d2ad",
          opacity: 0.92,
          tiltDeg: 0,
          gaps: [0.59, 0.858],
          particleCount: 1600,
          style: "saturn",
        },
        pos,
        vel,
      }),
  },
  {
    id: "neptune",
    name: "Neptune (Ice Giant)",
    group: "Planets & Moons",
    subtitle: "17.1 M⊕ · Supersonic Methane Winds",
    accentHex: "#4f7cff",
    create: (pos, vel) =>
      createBody({
        name: "Neptune",
        category: "planet",
        subtype: "ice_giant",
        massKg: M_NEPTUNE,
        radiusM: R_NEPTUNE,
        temperatureK: 72,
        rotPeriodS: 57996,
        colorHex: "#3e66f9",
        pos,
        vel,
      }),
  },
  {
    id: "moon",
    name: "Luna (Moon)",
    group: "Planets & Moons",
    subtitle: "0.0123 M⊕ · Cratered Silicate Satellite",
    accentHex: "#cbd5e1",
    create: (pos, vel) =>
      createBody({
        name: "Moon",
        category: "moon",
        subtype: "icy_moon",
        massKg: M_MOON,
        radiusM: R_MOON,
        temperatureK: 220,
        rotPeriodS: 27.32 * DAY_S,
        colorHex: "#a7b0bd",
        climate: { surfacePressurePa: 0, oceanCoverage: 0, iceCoverage: 0.02, cloudCoverage: 0, subsurfaceOceanKm: 0, iceShellKm: 0, dynamoActive: false },
        pos,
        vel,
      }),
  },
  {
    id: "europa",
    name: "Europa (Subsurface Ocean)",
    group: "Planets & Moons",
    subtitle: "Cryovolcanic Ice Shell & Warm Ocean",
    accentHex: "#bae6fd",
    create: (pos, vel) =>
      createBody({
        name: "Europa",
        category: "moon",
        subtype: "icy_moon",
        massKg: 4.7998e22,
        radiusM: 1.5608e6,
        temperatureK: 102,
        rotPeriodS: 3.55 * DAY_S,
        colorHex: "#cfe2ee",
        visualProfile: "europa",
        climate: { subsurfaceOceanKm: 100, iceShellKm: 20, tidalHeatingW: 8e12, iceCoverage: 0.99 },
        biosphere: { active: true, habitabilityIndex: 0.44, esi: 0.35, era: "microbial", floraBiomass: 0.12 },
        pos,
        vel,
      }),
  },
  {
    id: "io",
    name: "Io (Volcanic Moon)",
    group: "Planets & Moons",
    subtitle: "Tidally Heated Sulfur Volcanoes",
    accentHex: "#facc15",
    create: (pos, vel) =>
      createBody({
        name: "Io",
        category: "moon",
        subtype: "volcanic_moon",
        massKg: 8.9319e22,
        radiusM: 1.8216e6,
        temperatureK: 130,
        rotPeriodS: 1.77 * DAY_S,
        colorHex: "#eab308",
        visualProfile: "io",
        climate: { surfacePressurePa: 1e-4, oceanCoverage: 0, iceCoverage: 0, tidalHeatingW: 1e14, dynamoActive: false },
        pos,
        vel,
      }),
  },
  {
    id: "titan",
    name: "Titan (Methane World)",
    group: "Planets & Moons",
    subtitle: "Dense N₂/CH₄ Tholin Atmosphere",
    accentHex: "#f59e0b",
    create: (pos, vel) =>
      createBody({
        name: "Titan",
        category: "moon",
        subtype: "icy_moon",
        massKg: 1.3452e23,
        radiusM: 2.5747e6,
        temperatureK: 94,
        rotPeriodS: 15.95 * DAY_S,
        colorHex: "#d99b43",
        visualProfile: "titan",
        composition: { water: 0.45, silicate: 0.45, n2: 0.08, ch4: 0.02 },
        climate: { surfacePressurePa: 146700, greenhouseK: 12, bondAlbedo: 0.22, oceanCoverage: 0.18, iceCoverage: 0.72, cloudCoverage: 0.75, hazeOpacity: 0.75, precipitationType: "methane" },
        pos,
        vel,
      }),
  },
  // Small Bodies
  {
    id: "asteroid",
    name: "Chondrite Asteroid (100 km)",
    group: "Small Bodies",
    subtitle: "Irregular Silicate-Iron Impactor",
    accentHex: "#94a3b8",
    create: (pos, vel) =>
      createBody({
        name: "Impactor Asteroid",
        category: "asteroid",
        subtype: "irregular_asteroid",
        massKg: 2.5e18,
        radiusM: 50000,
        temperatureK: 180,
        rotPeriodS: 16200,
        colorHex: "#7b7874",
        climate: { surfacePressurePa: 0, oceanCoverage: 0, iceCoverage: 0, cloudCoverage: 0, dynamoActive: false },
        pos,
        vel,
      }),
  },
  {
    id: "theia",
    name: "Theia Protoplanet (Mars-size)",
    group: "Small Bodies",
    subtitle: "0.11 M⊕ · Giant Impact Body",
    accentHex: "#fb923c",
    create: (pos, vel) =>
      createBody({
        name: "Theia",
        category: "planet",
        subtype: "terrestrial",
        massKg: 0.11 * M_EARTH,
        radiusM: 0.53 * R_EARTH,
        temperatureK: 1450,
        rotPeriodS: 28000,
        colorHex: "#d96f32",
        impactGlow: 0.4,
        pos,
        vel,
      }),
  },
  {
    id: "comet",
    name: "Halley-Class Comet",
    group: "Small Bodies",
    subtitle: "Volatile Ice Nucleus & Ion Tail",
    accentHex: "#67e8f9",
    create: (pos, vel) =>
      createBody({
        name: "Comet",
        category: "comet",
        subtype: "comet",
        massKg: 2.2e14,
        radiusM: 5500,
        temperatureK: 90,
        rotPeriodS: 19000,
        colorHex: "#9ad8ec",
        pos,
        vel,
      }),
  },
  // Spacecraft
  {
    id: "probe",
    name: "Deep Space Probe (Voyager/JWST)",
    group: "Spacecraft",
    subtitle: "Ion-Hall Thruster · Maneuverable",
    accentHex: "#facc15",
    create: (pos, vel) =>
      createBody({
        name: "Observatory Probe",
        category: "spacecraft",
        subtype: "probe",
        massKg: 4200,
        radiusM: 12,
        temperatureK: 260,
        colorHex: "#f5d061",
        propulsion: {
          kind: "ion_hall",
          maxThrustN: 2.5e4,
          ispS: 4500,
          fuelMassKg: 1800,
          throttle: 0,
          heading: [1, 0, 0],
        },
        climate: { surfacePressurePa: 0, oceanCoverage: 0, iceCoverage: 0, cloudCoverage: 0, dynamoActive: false },
        pos,
        vel,
      }),
  },
  {
    id: "warp_ship",
    name: "Fusion / Alcubierre Vessel",
    group: "Spacecraft",
    subtitle: "Pilotable Interstellar Torch Ship",
    accentHex: "#00c3f5",
    create: (pos, vel) =>
      createBody({
        name: "Hyperion Torch",
        category: "spacecraft",
        subtype: "warp_ship",
        massKg: 1.5e6,
        radiusM: 45,
        temperatureK: 310,
        colorHex: "#00c3f5",
        propulsion: {
          kind: "fusion_torch",
          maxThrustN: 2.5e8,
          ispS: 120000,
          fuelMassKg: 8e5,
          throttle: 0,
          heading: [1, 0, 0],
        },
        climate: { surfacePressurePa: 0, oceanCoverage: 0, iceCoverage: 0, cloudCoverage: 0, dynamoActive: false },
        pos,
        vel,
      }),
  },
  // Megastructures
  {
    id: "dyson_swarm",
    name: "Dyson Swarm Collectors",
    group: "Megastructures",
    subtitle: "Captures Starlight · Radiates Infrared",
    accentHex: "#fbbf24",
    create: (pos, vel) =>
      createBody({
        name: "Dyson Swarm",
        category: "megastructure",
        subtype: "dyson_swarm",
        massKg: 1e22,
        radiusM: 1.2 * R_SUN,
        temperatureK: 380,
        colorHex: "#f59e0b",
        megastructure: {
          kind: "dyson_swarm",
          completion: 0.55,
          structuralStress: 0.12,
          irLuminosityW: 0.45 * L_SUN,
        },
        pos,
        vel,
      }),
  },
  {
    id: "ringworld",
    name: "Niven Ringworld Segment",
    group: "Megastructures",
    subtitle: "Spin-Gravity Mega-Ring Habitat",
    accentHex: "#34d399",
    create: (pos, vel) =>
      createBody({
        name: "Niven Ringworld",
        category: "megastructure",
        subtype: "ringworld",
        massKg: 5e23,
        radiusM: 2.5 * R_EARTH,
        temperatureK: 292,
        rotPeriodS: 4200,
        colorHex: "#34d399",
        megastructure: { kind: "ringworld", completion: 1, structuralStress: 0.25 },
        biosphere: { active: true, habitabilityIndex: 0.92, esi: 0.9, era: "sapient", floraBiomass: 0.8 },
        pos,
        vel,
      }),
  },
  {
    id: "oneill_cylinder",
    name: "O'Neill Cylinder Habitat",
    group: "Megastructures",
    subtitle: "Rotating Space Colony (1g Spin)",
    accentHex: "#60a5fa",
    create: (pos, vel) =>
      createBody({
        name: "O'Neill Habitat",
        category: "megastructure",
        subtype: "oneill_cylinder",
        massKg: 8e12,
        radiusM: 4000,
        temperatureK: 293,
        rotPeriodS: 114,
        colorHex: "#93c5fd",
        megastructure: { kind: "oneill_cylinder", completion: 1, structuralStress: 0.1 },
        pos,
        vel,
      }),
  },
  {
    id: "shkadov_thruster",
    name: "Shkadov Stellar Engine",
    group: "Megastructures",
    subtitle: "Accelerates Entire Star Systems",
    accentHex: "#f472b6",
    create: (pos, vel) =>
      createBody({
        name: "Shkadov Thruster",
        category: "megastructure",
        subtype: "shkadov_thruster",
        massKg: 2e21,
        radiusM: 2 * R_SUN,
        temperatureK: 600,
        colorHex: "#f472b6",
        megastructure: { kind: "shkadov_thruster", completion: 1, structuralStress: 0.18, thrustN: 1e20 },
        pos,
        vel,
      }),
  },
];

export interface ConstellationLineSet {
  culture: ConstellationCulture;
  label: string;
  constellations: {
    name: string;
    segments: Array<[[number, number], [number, number]]>; // [[raDeg, decDeg], [raDeg, decDeg]]
  }[];
}

export const CULTURAL_CONSTELLATIONS: Record<
  Exclude<ConstellationCulture, "none">,
  ConstellationLineSet
> = {
  iau: {
    culture: "iau",
    label: "IAU Western",
    constellations: [
      {
        name: "Orion",
        segments: [
          [[88.79, 7.41], [81.28, 6.35]],
          [[81.28, 6.35], [78.63, -8.2]],
          [[78.63, -8.2], [86.94, -9.67]],
          [[86.94, -9.67], [88.79, 7.41]],
          [[83.0, -0.3], [84.05, -1.2]],
          [[84.05, -1.2], [85.19, -1.94]],
        ],
      },
      {
        name: "Ursa Major",
        segments: [
          [[165.93, 61.75], [165.46, 56.38]],
          [[165.46, 56.38], [178.46, 53.69]],
          [[178.46, 53.69], [183.86, 57.03]],
          [[183.86, 57.03], [193.51, 55.96]],
          [[193.51, 55.96], [200.98, 54.93]],
          [[200.98, 54.93], [206.89, 49.31]],
        ],
      },
      {
        name: "Scorpius",
        segments: [
          [[241.36, -19.8], [247.35, -26.43]],
          [[247.35, -26.43], [253.08, -34.29]],
          [[253.08, -34.29], [263.4, -37.1]],
          [[263.4, -37.1], [264.33, -42.99]],
        ],
      },
      {
        name: "Cygnus",
        segments: [
          [[310.36, 45.28], [305.56, 40.26]],
          [[305.56, 40.26], [292.68, 27.96]],
          [[296.24, 45.13], [305.56, 40.26]],
          [[305.56, 40.26], [311.55, 33.97]],
        ],
      },
    ],
  },
  arabic: {
    culture: "arabic",
    label: "Arabic / Al-Sufi",
    constellations: [
      {
        name: "Al-Jawza (الجوزاء)",
        segments: [
          [[88.79, 7.41], [83.0, -0.3]],
          [[83.0, -0.3], [84.05, -1.2]],
          [[84.05, -1.2], [85.19, -1.94]],
          [[83.0, -0.3], [78.63, -8.2]],
          [[85.19, -1.94], [86.94, -9.67]],
        ],
      },
      {
        name: "Banat Na'sh (بنات نعش)",
        segments: [
          [[165.93, 61.75], [165.46, 56.38]],
          [[165.46, 56.38], [178.46, 53.69]],
          [[178.46, 53.69], [183.86, 57.03]],
          [[183.86, 57.03], [165.93, 61.75]],
          [[183.86, 57.03], [193.51, 55.96]],
          [[193.51, 55.96], [200.98, 54.93]],
          [[200.98, 54.93], [206.89, 49.31]],
        ],
      },
      {
        name: "Al-Thurayya & Al-Dabaran",
        segments: [
          [[56.87, 24.11], [68.98, 16.51]],
          [[68.98, 16.51], [81.57, 28.61]],
        ],
      },
    ],
  },
  chinese: {
    culture: "chinese",
    label: "Chinese Three Enclosures",
    constellations: [
      {
        name: "Beidou (北斗)",
        segments: [
          [[165.93, 61.75], [165.46, 56.38]],
          [[165.46, 56.38], [178.46, 53.69]],
          [[178.46, 53.69], [183.86, 57.03]],
          [[183.86, 57.03], [193.51, 55.96]],
          [[193.51, 55.96], [200.98, 54.93]],
          [[200.98, 54.93], [206.89, 49.31]],
        ],
      },
      {
        name: "Azure Dragon (青龍)",
        segments: [
          [[201.3, -11.16], [213.92, 19.18]],
          [[247.35, -26.43], [253.08, -34.29]],
          [[253.08, -34.29], [263.4, -37.1]],
        ],
      },
    ],
  },
  greek: {
    culture: "greek",
    label: "Classical Greek (Ptolemy)",
    constellations: [
      {
        name: "Winter Hexagon",
        segments: [
          [[101.29, -16.72], [78.63, -8.2]],
          [[78.63, -8.2], [68.98, 16.51]],
          [[68.98, 16.51], [79.17, 45.99]],
          [[79.17, 45.99], [116.33, 28.03]],
          [[116.33, 28.03], [114.83, 5.22]],
          [[114.83, 5.22], [101.29, -16.72]],
        ],
      },
    ],
  },
  norse: {
    culture: "norse",
    label: "Norse / Eddic",
    constellations: [
      {
        name: "Karlsvagn (Wagon)",
        segments: [
          [[165.93, 61.75], [165.46, 56.38]],
          [[165.46, 56.38], [178.46, 53.69]],
          [[178.46, 53.69], [183.86, 57.03]],
          [[183.86, 57.03], [193.51, 55.96]],
          [[193.51, 55.96], [206.89, 49.31]],
        ],
      },
      {
        name: "Fiskikarlar",
        segments: [
          [[83.0, -0.3], [84.05, -1.2]],
          [[84.05, -1.2], [85.19, -1.94]],
        ],
      },
    ],
  },
  egyptian: {
    culture: "egyptian",
    label: "Ancient Egyptian (Dendera)",
    constellations: [
      {
        name: "Sah (Osiris) & Sopdet",
        segments: [
          [[88.79, 7.41], [83.0, -0.3]],
          [[83.0, -0.3], [85.19, -1.94]],
          [[85.19, -1.94], [101.29, -16.72]],
        ],
      },
      {
        name: "Meskhetyu (Foreleg)",
        segments: [
          [[165.93, 61.75], [165.46, 56.38]],
          [[165.46, 56.38], [178.46, 53.69]],
          [[178.46, 53.69], [183.86, 57.03]],
          [[183.86, 57.03], [193.51, 55.96]],
        ],
      },
    ],
  },
  mayan: {
    culture: "mayan",
    label: "Mayan Celestial",
    constellations: [
      {
        name: "Three Hearthstones (Alnitak–Saiph–Rigel)",
        segments: [
          [[85.19, -1.94], [86.94, -9.67]],
          [[86.94, -9.67], [78.63, -8.2]],
          [[78.63, -8.2], [85.19, -1.94]],
        ],
      },
    ],
  },
  hindu: {
    culture: "hindu",
    label: "Hindu Nakshatras",
    constellations: [
      {
        name: "Saptarishi (Seven Sages)",
        segments: [
          [[165.93, 61.75], [165.46, 56.38]],
          [[165.46, 56.38], [178.46, 53.69]],
          [[178.46, 53.69], [183.86, 57.03]],
          [[183.86, 57.03], [193.51, 55.96]],
          [[193.51, 55.96], [200.98, 54.93]],
          [[200.98, 54.93], [206.89, 49.31]],
        ],
      },
      {
        name: "Rohini & Mrigashira",
        segments: [
          [[68.98, 16.51], [83.0, -0.3]],
          [[83.0, -0.3], [88.79, 7.41]],
        ],
      },
    ],
  },
};

export function formatDistanceSI(meters: number): string {
  const abs = Math.abs(meters);
  if (!Number.isFinite(abs)) return "—";
  if (abs >= 0.1 * LY_M) return `${(meters / LY_M).toFixed(2)} ly`;
  if (abs >= 0.05 * AU_M) return `${(meters / AU_M).toFixed(3)} AU`;
  if (abs >= 1e6) return `${(meters / 1e3).toExponential(2)} km`;
  if (abs >= 1e3) return `${(meters / 1e3).toFixed(1)} km`;
  return `${meters.toFixed(1)} m`;
}

export function formatMassSI(kg: number): string {
  const abs = Math.abs(kg);
  if (!Number.isFinite(abs)) return "—";
  if (abs >= 0.01 * M_SUN) return `${(kg / M_SUN).toFixed(3)} M☉`;
  if (abs >= 0.1 * M_JUPITER) return `${(kg / M_JUPITER).toFixed(2)} M_J`;
  if (abs >= 0.01 * M_EARTH) return `${(kg / M_EARTH).toFixed(3)} M⊕`;
  if (abs >= 0.01 * M_MOON) return `${(kg / M_MOON).toFixed(2)} M☾`;
  return `${kg.toExponential(2)} kg`;
}

export function formatTimeDuration(seconds: number): string {
  const abs = Math.abs(seconds);
  const sign = seconds < 0 ? "-" : "";
  if (abs < 1e-2) return `${sign}${(abs * 1000).toFixed(2)} ms`;
  if (abs < 60) return `${sign}${abs.toFixed(2)} s`;
  if (abs < 3600) return `${sign}${(abs / 60).toFixed(2)} min`;
  if (abs < DAY_S) return `${sign}${(abs / 3600).toFixed(2)} hr`;
  if (abs < YEAR_S) return `${sign}${(abs / DAY_S).toFixed(2)} d`;
  if (abs < 1e3 * YEAR_S) return `${sign}${(abs / YEAR_S).toFixed(2)} yr`;
  if (abs < 1e6 * YEAR_S) return `${sign}${(abs / (1e3 * YEAR_S)).toFixed(2)} kyr`;
  if (abs < 1e9 * YEAR_S) return `${sign}${(abs / (1e6 * YEAR_S)).toFixed(2)} Myr`;
  return `${sign}${(abs / (1e9 * YEAR_S)).toFixed(3)} Gyr`;
}
