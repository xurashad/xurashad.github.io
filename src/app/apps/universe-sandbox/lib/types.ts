// Core data structures for Universe Sandbox (all physical units in IEEE-754 float64 SI)

export type Vec3 = [number, number, number];

export type BodyCategory =
  | "star"
  | "compact"
  | "planet"
  | "dwarf"
  | "moon"
  | "asteroid"
  | "comet"
  | "spacecraft"
  | "megastructure"
  | "exotic";

export type BodySubtype =
  | "main_sequence"
  | "red_giant"
  | "white_dwarf"
  | "neutron_star"
  | "pulsar"
  | "magnetar"
  | "black_hole"
  | "micro_bh"
  | "white_hole"
  | "wormhole"
  | "quasar"
  | "thorne_zytkow"
  | "brown_dwarf"
  | "terrestrial"
  | "ocean_world"
  | "gas_giant"
  | "ice_giant"
  | "rogue"
  | "icy_moon"
  | "volcanic_moon"
  | "irregular_asteroid"
  | "comet"
  | "dyson_swarm"
  | "ringworld"
  | "oneill_cylinder"
  | "space_elevator"
  | "shkadov_thruster"
  | "alderson_disk"
  | "probe"
  | "warp_ship";

export interface Composition {
  iron: number;
  silicate: number;
  water: number;
  hydrogenHelium: number;
  co2: number;
  n2: number;
  o2: number;
  ch4: number;
  nh3: number;
}

export interface SurfaceGrid {
  width: number;
  height: number;
  elevation: Float32Array;
  temperature: Float32Array;
  albedo: Float32Array;
  waterDepth: Float32Array;
  iceThickness: Float32Array;
  vegetation: Float32Array;
  volcanism: Float32Array;
  cityLights: Float32Array;
  craters: Float32Array;
  tectonicPlate: Float32Array;
  windU: Float32Array;
  windV: Float32Array;
}

export type PrecipitationType = "none" | "water" | "methane" | "acid" | "iron";

export interface ClimateState {
  meanTempK: number;
  minTempK: number;
  maxTempK: number;
  surfacePressurePa: number;
  greenhouseK: number;
  bondAlbedo: number;
  oceanCoverage: number;
  iceCoverage: number;
  cloudCoverage: number;
  axialTiltDeg: number;
  magneticFieldT: number;
  dynamoActive: boolean;
  escapeRateKgS: number;
  subsurfaceOceanKm: number;
  iceShellKm: number;
  hazeOpacity: number;
  precipitationType: PrecipitationType;
  volcanicAerosols: number;
  tidalHeatingW: number;
  internalHeatWm2: number;
  atmosphereColorHex?: string;
}

export type EvolutionEra =
  | "prebiotic"
  | "abiogenesis"
  | "microbial"
  | "great_oxidation"
  | "complex_aquatic"
  | "terrestrial"
  | "sapient";

export type BiochemistryType = "carbon_water" | "ammonia" | "methane" | "silicon";

export interface ExtinctionEvent {
  timeS: number;
  cause: string;
  severity: number;
}

export interface BiosphereState {
  active: boolean;
  habitabilityIndex: number;
  esi: number;
  era: EvolutionEra;
  biochemistry: BiochemistryType;
  pigmentHex: string;
  floraBiomass: number;
  faunaBiomass: number;
  biodiversity: number;
  evolutionSpeed: number;
  extinctionLog: ExtinctionEvent[];
}

export interface TerraformingDevices {
  orbitalMirrors: number;
  l1Sunshade: number;
  magneticShield: boolean;
  ghgFactories: number;
  scrubberFactories: number;
  cometBeacons: number;
}

export interface CivilizationState {
  active: boolean;
  kardashev: number;
  population: number;
  energyW: number;
  cityLightIntensity: number;
  radioRadiusM: number;
  satellites: number;
  kesslerRisk: number;
  terraformingActive: boolean;
  terraforming: TerraformingDevices;
  defenseActive: boolean;
  colonies: string[];
  emissionsFactor: number;
}

export interface RingSystem {
  innerRadiusM: number;
  outerRadiusM: number;
  colorHex: string;
  opacity: number;
  tiltDeg: number;
  gaps: number[];
  particleCount: number;
  style?: "saturn" | "uranus" | "jupiter" | "neptune" | "ice" | "rock";
}

export interface CraterRecord {
  latRad: number;
  lonRad: number;
  radiusNorm: number;
  depthNorm: number;
  ageS: number;
}

export interface SeismicWave {
  originLatRad: number;
  originLonRad: number;
  startTimeS: number;
  speedRadPerS: number;
  amplitude: number;
}

export interface MegastructureSpec {
  kind:
    | "dyson_swarm"
    | "ringworld"
    | "oneill_cylinder"
    | "space_elevator"
    | "shkadov_thruster"
    | "alderson_disk";
  completion: number; // 0..1
  structuralStress: number; // 0..1 (>1 = collapse)
  targetBodyId?: string;
  thrustN?: number;
  irLuminosityW?: number;
}

export type PropulsionKind =
  | "none"
  | "chemical"
  | "nuclear_thermal"
  | "ion_hall"
  | "solar_sail"
  | "orion_pulse"
  | "fusion_torch"
  | "antimatter"
  | "alcubierre_warp";

export interface PropulsionSpec {
  kind: PropulsionKind;
  maxThrustN: number;
  ispS: number;
  fuelMassKg: number;
  throttle: number; // 0..1
  heading: Vec3;
}

export interface NfwHaloSpec {
  massKg: number;
  scaleRadiusM: number;
}

export interface CutawaySettings {
  enabled: boolean;
  sliceAngleDeg: number;
}

export interface ProceduralPlanetParams {
  octaves: number;
  roughness: number;
  seaLevelOffset: number;
  craterDensity: number;
  continentScale: number;
}

export interface CelestialBody {
  id: string;
  name: string;
  category: BodyCategory;
  subtype: BodySubtype;
  massKg: number;
  radiusM: number;
  pos: Vec3;
  vel: Vec3;
  acc: Vec3;
  rotPeriodS: number;
  rotAngleRad: number;
  axialTiltDeg: number;
  oblateness: number;
  j2: number;
  luminosityW: number;
  temperatureK: number;
  metallicity: number;
  ageGyr: number;
  spectralClass: string;
  colorHex: string;
  customLightEmitter: boolean;
  composition: Composition;
  climate: ClimateState;
  biosphere: BiosphereState;
  civilization: CivilizationState;
  rings: RingSystem | null;
  surfaceGrid: SurfaceGrid | null;
  parentId: string | null;
  trail: Vec3[];
  craters: CraterRecord[];
  seismicWaves: SeismicWave[];
  lastImpactLocalDir?: Vec3;
  megastructure: MegastructureSpec | null;
  propulsion: PropulsionSpec | null;
  wormholePairId: string | null;
  wormholeCooldownS: number;
  haloNfw: NfwHaloSpec | null;
  isStrangeMatter: boolean;
  pinned: boolean;
  alive: boolean;
  destroyedAtS: number | null;
  textureSeed: number;
  customTextureUrl: string | null;
  proceduralParams: ProceduralPlanetParams;
  cutaway: CutawaySettings;
  impactGlow: number; // 0..1 decaying after hypervelocity impact
  tidalStress: number; // 0..1 ratio to Roche limit
  timeDilationFactor: number; // local dt/dt_inf
  isGalaxyCore?: boolean;
  flareTimerS?: number;
  visualProfile?: string;
  surfaceSculpted?: boolean;
}

export type DebrisKind = "rock" | "magma" | "ice" | "plasma" | "gas" | "star" | "nebula";

export interface DebrisParticle {
  id: string;
  pos: Vec3;
  vel: Vec3;
  colorHex: string;
  tempK: number;
  radiusM: number;
  massKg: number;
  charge: number;
  hasLifeSpores: boolean;
  ageS: number;
  maxAgeS: number;
  kind: DebrisKind;
  parentStarId?: string;
  visualSize?: number;
  starburst?: number;
  streakScale?: number;
}

export type NebulaStyle =
  | "crab_snr"
  | "planetary_ring"
  | "bipolar_hourglass"
  | "kilonova_torus"
  | "star_nursery"
  | "impact_vapor";

export interface NebulaCloud {
  id: string;
  name: string;
  pos: Vec3;
  vel: Vec3;
  radiusM: number;
  maxRadiusM: number;
  expansionSpeedMs: number;
  ageS: number;
  realAgeS: number;
  style: NebulaStyle;
  primaryHex: string;
  secondaryHex: string;
  tertiaryHex: string;
  axis: Vec3;
  density: number; // 0.1..1.5
  seed: number;
  hostBodyId?: string;
}

export interface TimeBubble {
  id: string;
  label: string;
  pos: Vec3;
  radiusM: number;
  timeFactor: number;
}

export interface MassTransferStream {
  id: string;
  donorId: string;
  accretorId: string;
  rateKgS: number;
  colorHex: string;
  active: boolean;
}

export type SupernovaType =
  | "auto"
  | "type_ii"
  | "type_ia"
  | "hypernova"
  | "kilonova"
  | "planetary_nebula";

export interface ShockwaveEvent {
  id: string;
  pos: Vec3;
  startTimeS: number;
  maxRadiusM: number;
  durationS: number;
  realAgeS?: number;
  realDurationS?: number;
  colorHex: string;
  secondaryColorHex?: string;
  hasRing?: boolean;
  kind: "impact" | "supernova" | "kilonova" | "airburst" | "grb" | "nebula" | "tde" | "cme";
  direction?: Vec3;
}

export type TimelineTriggerType =
  | "time"
  | "temp_below"
  | "temp_above"
  | "distance_below";

export type TimelineActionType =
  | "laser"
  | "explode"
  | "supernova"
  | "vaporize"
  | "deploy_mirrors"
  | "deploy_sunshade"
  | "pause"
  | "spawn_impactor";

export interface TimelineEvent {
  id: string;
  label: string;
  enabled: boolean;
  fired: boolean;
  triggerType: TimelineTriggerType;
  triggerValue: number;
  targetId: string;
  secondaryId?: string;
  action: TimelineActionType;
}

export type IntegratorMode = "yoshida4" | "verlet" | "rk4_adaptive" | "barnes_hut";
export type GravityLaw = "newton" | "gr_pn" | "mond" | "custom";
export type CollisionMode = "realistic" | "merge" | "bounce" | "fragment";

export interface PhysicsSettings {
  integrator: IntegratorMode;
  gravityLaw: GravityLaw;
  collisionMode: CollisionMode;
  collisionRestitution: number;
  autoSlowOnImpact: boolean;
  gMultiplier: number;
  cMultiplier: number;
  gravityExponent: number;
  mondA0: number;
  grStrength: number;
  hubbleH0: number; // km/s/Mpc scaled
  darkEnergyLambda: number;
  enableTides: boolean;
  enableJ2: boolean;
  enableRoche: boolean;
  enableCollisions: boolean;
  enableSphImpacts: boolean;
  enableClimate: boolean;
  enableTectonics: boolean;
  enableAstrobiology: boolean;
  enableCivilizations: boolean;
  enableRelativisticDrag: boolean;
  enableYarkovsky: boolean;
  enableLorentz: boolean;
  enableHawking: boolean;
  deterministic: boolean;
  seed: number;
  customForceScript: string;
  softeningM: number;
  subStepsMax: number;
}

export type SpectralBand =
  | "visible"
  | "infrared"
  | "ultraviolet"
  | "xray"
  | "gamma"
  | "radio"
  | "gw";

export type HeatmapMode =
  | "realistic"
  | "temperature"
  | "elevation"
  | "gravity"
  | "pressure"
  | "habitability"
  | "tectonics"
  | "radiation"
  | "magnetic";

export type CameraMode = "orbit" | "follow" | "surface" | "cockpit" | "cinematic";

export type ExposureMode = "human" | "log_hdr" | "auto";

export type ConstellationCulture =
  | "none"
  | "iau"
  | "arabic"
  | "chinese"
  | "greek"
  | "norse"
  | "egyptian"
  | "mayan"
  | "hindu";

export type ToolId =
  | "select"
  | "spawn"
  | "laser"
  | "sculpt"
  | "terraform"
  | "gravity_brush"
  | "time_bubble"
  | "mass_siphon"
  | "weapon"
  | "defense"
  | "megastructure"
  | "freeze_edit";

export type SpawnOrbitMode =
  | "circular"
  | "elliptical"
  | "binary"
  | "launch"
  | "ring"
  | "belt"
  | "lagrange";

export type SculptBrushMode =
  | "raise"
  | "dig"
  | "smooth"
  | "water"
  | "ice"
  | "lava"
  | "forest"
  | "crater";

export type GravityBrushMode = "well" | "repulsor" | "swirl";

export type WeaponKind =
  | "explode"
  | "vaporize"
  | "force_spin"
  | "antimatter"
  | "micro_bh"
  | "strangelet"
  | "nuke_salvo";

export type DefenseMethod =
  | "dart_impactor"
  | "gravity_tractor"
  | "laser_ablation"
  | "albedo_nudge"
  | "standoff_nuke";

export interface ViewSettings {
  visualScaleMode: "observatory" | "realistic" | "hybrid";
  visualSizeScale: number;
  autoScaleNearCamera: boolean;
  showPinpointBeacons: boolean;
  showScaleBar: boolean;
  showEclipseShadows: boolean;
  trailLength: number;
  starfieldBrightness: number;
  sceneBrightness: number;
  ambientLight: number;
  starBrightness: number;
  surfaceDetail: number;
  showAuroras: boolean;
  spectralBand: SpectralBand;
  heatmapMode: HeatmapMode;
  exposureMode: ExposureMode;
  cameraMode: CameraMode;
  constellationCulture: ConstellationCulture;
  showTrails: boolean;
  showPredictiveOrbits: boolean;
  showLagrangePoints: boolean;
  showBarycenters: boolean;
  showHabitableZone: boolean;
  showFrostLine: boolean;
  showHillSpheres: boolean;
  showRocheLimits: boolean;
  showMagneticFields: boolean;
  showVelocityVectors: boolean;
  showSpacetimeGrid: boolean;
  showGravitationalWaves: boolean;
  showCityLights: boolean;
  showRadioSpheres: boolean;
  showLabels: boolean;
  showEventFeed: boolean;
  relativisticOptics: boolean;
  bloomIntensity: number;
  starfieldDensity: number;
  lodLevel: "auto" | "high" | "balanced" | "lite";
}

export interface BodyTelemetrySnapshot {
  id: string;
  name: string;
  massKg: number;
  radiusM: number;
  tempK: number;
  semiMajorAxisM: number;
  eccentricity: number;
  speedMs: number;
  habitability: number;
  kardashev: number;
  o2Pct: number;
  co2Pct: number;
  n2Pct: number;
  alive: boolean;
}

export interface TelemetrySample {
  timeS: number;
  totalEnergyJ: number;
  gwStrainPlus: number;
  gwStrainCross: number;
  bodies: Record<string, BodyTelemetrySnapshot>;
}

export interface SimulationSnapshot {
  id: string;
  label: string;
  simTimeS: number;
  bodies: CelestialBody[];
  debris: DebrisParticle[];
  nebulae?: NebulaCloud[];
  timeBubbles: TimeBubble[];
  physics: PhysicsSettings;
}

export interface OrbitalElements {
  parentId: string | null;
  parentName: string;
  semiMajorAxisM: number;
  eccentricity: number;
  inclinationDeg: number;
  longitudeAscNodeDeg: number;
  argPeriapsisDeg: number;
  trueAnomalyDeg: number;
  periodS: number;
  periapsisM: number;
  apoapsisM: number;
  distanceM: number;
  speedMs: number;
  circularSpeedMs: number;
  escapeSpeedMs: number;
  bound: boolean;
}

export interface LagrangePointInfo {
  label: "L1" | "L2" | "L3" | "L4" | "L5";
  pos: Vec3;
  vel: Vec3;
}

export interface PredictedTrajectory {
  points: Vec3[];
  impactPoint: Vec3 | null;
  impactBodyId: string | null;
  impactBodyName: string | null;
  impactTimeS: number | null;
  periapsisPoint: Vec3 | null;
  apoapsisPoint: Vec3 | null;
  escaped: boolean;
}

export interface ScenarioDefinition {
  id: string;
  name: string;
  category: "Real Systems" | "Relativity & High-Energy" | "What-If & Sci-Fi" | "Missions" | "Classroom Labs";
  subtitle: string;
  description: string;
  defaultTimeScale: number;
  recommendedScaleMode?: "observatory" | "realistic" | "hybrid";
  physicsOverrides?: Partial<PhysicsSettings>;
  viewOverrides?: Partial<ViewSettings>;
  missionGoal?: MissionGoal;
  labGuide?: LabGuide;
  build: () => {
    bodies: CelestialBody[];
    debris?: DebrisParticle[];
    nebulae?: NebulaCloud[];
    timeBubbles?: TimeBubble[];
    timeline?: TimelineEvent[];
    focusId?: string;
  };
}

export interface MissionGoal {
  id: string;
  title: string;
  brief: string;
  targetBodyId: string;
  metricLabel: string;
  checkStatus: (bodies: CelestialBody[], simTimeS: number) => {
    progress: number; // 0..1
    status: "active" | "won" | "failed";
    summary: string;
  };
}

export interface LabGuide {
  title: string;
  objective: string;
  steps: string[];
  checkpointQuestion: string;
  checkpointAnswer: string;
}

export interface PerformanceStats {
  fps: number;
  physicsMs: number;
  renderMs: number;
  bodyCount: number;
  debrisCount: number;
  subStepsLast: number;
  activeSolver: string;
  energyDriftPct: number;
}

export interface ToolOptions {
  spawnTemplateId: string;
  spawnOrbitMode: SpawnOrbitMode;
  spawnEccentricity: number;
  spawnLagrangeIndex: 1 | 2 | 3 | 4 | 5;
  spawnMassScale: number;
  spawnRadiusScale: number;
  spawnSpeedScale: number;
  placeOnce: boolean;
  laserPowerW: number;
  laserRadiusScale: number;
  laserColorHex: string;
  laserPushMode: boolean;
  sculptMode: SculptBrushMode;
  sculptStrength: number;
  sculptRadius: number;
  gravityMode: GravityBrushMode;
  gravityStrength: number;
  weaponKind: WeaponKind;
  weaponYieldScale: number;
  defenseMethod: DefenseMethod;
  megastructureKind: MegastructureSpec["kind"];
  timeBubbleFactor: number;
}

export interface CoPilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actionsTaken?: string[];
  timestamp: number;
}
