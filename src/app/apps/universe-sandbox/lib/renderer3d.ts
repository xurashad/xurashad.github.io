import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { AU_M, CULTURAL_CONSTELLATIONS, G_SI, LY_M, formatDistanceSI, kelvinToRgb } from "./constants";
import {
  cartesianToKepler,
  computeBarycenter,
  computeHabitableZone,
  computeHillSphere,
  computeLagrangePoints,
  computeRocheLimit,
  findDominantParent,
  keplerToCartesian,
  predictTrajectory,
  vecLen,
  vecSub,
} from "./orbitalMath";
import { GRID_HEIGHT, GRID_WIDTH, rasterizeSurfaceTexture } from "./climateGeology";
import {
  getOrCreateHeroTextures,
  hasHeroTextureProfile,
  prioritizeHeroTexture,
  pumpHeroTextureQueue,
} from "./planetaryTextures";
import {
  ATMO_SHELL_FRAG,
  ATMO_SHELL_VERT,
  BLACK_HOLE_RAYMARCH_FRAG,
  BLACK_HOLE_RAYMARCH_VERT,
  CINEMATIC_POST_SHADER,
  COMET_COMA_FRAG,
  COMET_TAIL_FRAG,
  COMET_TAIL_VERT,
  DEBRIS_FRAG,
  DEBRIS_VERT,
  GRB_JET_FRAG,
  GRB_JET_VERT,
  GW_RIPPLE_FRAG,
  MASS_STREAM_FRAG,
  MASS_STREAM_VERT,
  PLANET_CLOUD_FRAG,
  PLANET_FRAG,
  PLANET_RING_FRAG,
  PLANET_VERT,
  RING_BOULDERS_FRAG,
  RING_BOULDERS_VERT,
  SHADED_DEBRIS_FRAG,
  SHADED_DEBRIS_VERT,
  SHOCKWAVE_SHELL_FRAG,
  SHOCKWAVE_SHELL_VERT,
  SKY_DOME_FRAG,
  SKY_DOME_VERT,
  STARFIELD_FRAG,
  STARFIELD_VERT,
  STAR_CORONA_FRAG,
  STAR_CORONA_VERT,
  STAR_FRAG,
  STAR_HALO_FRAG,
  STAR_VERT,
  VOLUMETRIC_JET_FRAG,
  VOLUMETRIC_JET_VERT,
  VOLUMETRIC_NEBULA_FRAG,
  VOLUMETRIC_NEBULA_VERT,
  WORMHOLE_FRAG,
} from "./shaders";
import type { UniverseEngine } from "./physicsEngine";
import type { CelestialBody, Vec3, ViewSettings } from "./types";

const SIMPLE_QUAD_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

const RING_VERT = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vLocalPos;
  varying vec3 vPosWorld;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

const MAX_TRAIL_PTS = 420;
const MAX_PRED_PTS = 128;
const MAX_DEBRIS = 16000;
const MAX_STREAKS = 2000;
const NEBULA_POOL_SIZE = 12;
const SHOCKWAVE_POOL_SIZE = 16;
const GRB_POOL_SIZE = 8;
const TIME_BUBBLE_POOL_SIZE = 12;
const MASS_STREAM_POOL_SIZE = 8;
const DYSON_PANEL_COUNT = 320;
const RING_BOULDER_COUNT = 1400;
const ORBIT_GUIDE_POOL_SIZE = 32;
const ORBIT_GUIDE_SEGS = 96;

export interface ScreenMarker {
  id: string;
  name: string;
  x: number;
  y: number;
  pixelRadius: number;
  colorHex: string;
  category: CelestialBody["category"];
  tempK: number;
  distFromCamM: number;
  selected: boolean;
  isSubPixel: boolean;
}

export interface ScreenOverlaySnapshot {
  markers: ScreenMarker[];
  metersPerPixel: number;
}

interface BodyRenderRecord {
  group: THREE.Group;
  spinGroup: THREE.Group;
  mesh: THREE.Mesh;
  clouds?: THREE.Mesh;
  atmosphere?: THREE.Mesh;
  coronaQuad?: THREE.Mesh;
  coronaShell?: THREE.Mesh;
  galaxyBulge?: THREE.Sprite;
  bhField?: THREE.Mesh;
  rings?: THREE.Mesh;
  jets?: THREE.Group;
  cometComa?: THREE.Mesh;
  ionTail?: THREE.Mesh;
  dustTail?: THREE.Mesh;
  dysonSwarm?: THREE.InstancedMesh;
  megaMesh?: THREE.Mesh;
  radioSphere?: THREE.Mesh;
  magneticLines?: THREE.LineSegments;
  hillSphere?: THREE.Mesh;
  rocheSphere?: THREE.Mesh;
  surfaceTex?: THREE.DataTexture;
  surfaceRgba?: Uint8Array;
  dataTex?: THREE.DataTexture;
  dataRgba?: Uint8Array;
  lastTextureTick: number;
  lastHeatmapKey: string;
  lastSeed: number;
  lastRingSig: string;
  lastVisR: number;
  lastVisualArchetype: string;
  lastHeroKey?: string;
  lastHeroVersion?: number;
  lastDysonCompletion?: number;
  occVecs?: THREE.Vector4[];
  starFluxes?: number[];
}

interface TrailRecord {
  line: THREE.Line;
  posArr: Float32Array;
  colArr: Float32Array;
}

interface ShockwavePoolSlot {
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  ring: THREE.Mesh;
  outerMat: THREE.ShaderMaterial;
  innerMat: THREE.ShaderMaterial;
  ringMat: THREE.MeshBasicMaterial;
}

interface GrbPoolSlot {
  top: THREE.Mesh;
  bot: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

export class UniverseRenderer3D {
  public renderer: THREE.WebGLRenderer;
  public composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private cinematicPass: ShaderPass;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public controls: OrbitControls;

  private container: HTMLElement;
  private skyDomeMesh: THREE.Mesh;
  private starfieldPoints: THREE.Points;
  private constellationLines: THREE.LineSegments | null = null;
  private lastConstellationCulture = "";

  private bodyRecords = new Map<string, BodyRenderRecord>();
  private trailRecords = new Map<string, TrailRecord>();
  private predLine: THREE.Line;
  private predPosArr: Float32Array;
  private lastPredTargetId = "";
  private lastPredTick = -10;
  private velocityArrows = new Map<string, THREE.ArrowHelper>();

  private lagrangeGroup = new THREE.Group();
  private lagrangeMeshes: THREE.Mesh[] = [];
  private barycenterMarker: THREE.Group;
  private hzGroup = new THREE.Group();
  private lastHzSignature = "";
  private hzStarGroups: { starId: string; group: THREE.Group }[] = [];

  private spacetimeGridMesh: THREE.Mesh;
  private gwPlane: THREE.Mesh;
  private debrisPoints: THREE.Points;
  private debrisPositions: Float32Array;
  private debrisColors: Float32Array;
  private debrisSizes: Float32Array;
  private debrisKinds: Float32Array;
  // Separate non-additive sunlit rocky/icy particle buffer (Asteroid/Trojan/Kuiper belts)
  private shadedDebrisPoints: THREE.Points;
  private shadedDebrisPositions: Float32Array;
  private shadedDebrisColors: Float32Array;
  private shadedDebrisSizes: Float32Array;
  // Pre-allocated velocity-aligned incandescent ejecta motion streaks
  private debrisStreakLines: THREE.LineSegments;
  private streakPositions: Float32Array;
  private streakColors: Float32Array;
  // Pre-allocated pool of 3D volumetric raymarched nebulae
  private nebulaGroup = new THREE.Group();
  private nebulaPool: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }[] = [];
  // Pre-allocated analytical Keplerian orbit guide pool (NASA Eyes-style crisp ellipses)
  private orbitGuidesGroup = new THREE.Group();
  private orbitGuidePool: { line: THREE.LineLoop; posArr: Float32Array }[] = [];
  private lastOrbitGuideTick = -10;
  private isMobileDevice = false;

  private shockwaveGroup = new THREE.Group();
  private shockwavePool: ShockwavePoolSlot[] = [];
  private grbPool: GrbPoolSlot[] = [];

  private laserBeamMesh: THREE.Mesh;
  private timeBubbleGroup = new THREE.Group();
  private timeBubblePool: THREE.Mesh[] = [];
  private massStreamGroup = new THREE.Group();
  private massStreamPool: THREE.Mesh[] = [];

  private selectionRing: THREE.Mesh;
  private spawnGhostMesh: THREE.Mesh;
  private spawnPreviewLine: THREE.Line;
  private spawnLaunchArrow: THREE.ArrowHelper;
  private surfaceSkyMesh: THREE.Mesh;

  // Close-up GPU-animated ring ice-boulder field attached dynamically to nearest ringed planet
  private ringBouldersPoints: THREE.Points;
  private ringBoulderAttachedId: string | null = null;
  private ringBoulderSig = "";

  // Shared geometries
  private sharedHighSphereGeo: THREE.SphereGeometry;
  private sharedMedSphereGeo: THREE.SphereGeometry;
  private sharedLowSphereGeo: THREE.SphereGeometry;
  private sharedCloudGeo: THREE.SphereGeometry;
  private sharedAtmoGeo: THREE.SphereGeometry;
  private sharedAsteroidGeo: THREE.BufferGeometry;
  private sharedRingGeo: THREE.RingGeometry;
  private sharedQuadGeo: THREE.PlaneGeometry;
  private sharedTailGeo: THREE.CylinderGeometry;
  private sharedJetGeo: THREE.CylinderGeometry;
  private sharedDysonHexGeo: THREE.CylinderGeometry;
  private sharedShockRingGeo: THREE.RingGeometry;
  private sharedGrbConeGeo: THREE.CylinderGeometry;
  private sharedStreamGeo: THREE.PlaneGeometry;
  private coronaTextures = new Map<string, THREE.CanvasTexture>();

  // Scratch vectors/colors (zero-allocation per-frame updates)
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _v4 = new THREE.Vector3();
  private _q1 = new THREE.Quaternion();
  private _c1 = new THREE.Color();
  private _negY = new THREE.Vector3(0, -1, 0);
  private _upY = new THREE.Vector3(0, 1, 0);
  private _starPosVecs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private _starColVecs = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
  private _starRadii = [1, 1, 1, 1];
  private _visRMap = new Map<string, number>();
  private _scenePosMap = new Map<string, THREE.Vector3>();
  private _posPool: THREE.Vector3[] = [];
  private _dummyObj = new THREE.Object3D();
  private _shakeOffset = new THREE.Vector3();

  private worldScale = 1 / 1e9;
  private floatingOrigin64: Vec3 = [0, 0, 0];
  private focusBodyId: string | null = null;
  private raycaster = new THREE.Raycaster();

  // Smooth camera transition + impact shake/flash
  private cameraAnimTargetPos: THREE.Vector3 | null = null;
  private cameraAnimLookAt: THREE.Vector3 | null = null;
  private shakeIntensity = 0;
  private impactFlash = 0;

  // Adaptive LOD governor
  private emaFrameMs = 16.6;
  private effectiveLod: "high" | "balanced" | "lite" = "high";
  private lastAppliedDpr = 1;
  private lastLodSwitchSec = -10;
  private activeWidth = 1280;
  private activeHeight = 720;
  private lastRenderUsedComposer = true;

  public keysPressed = new Set<string>();
  public surfaceLatRad = 0.25;
  public surfaceLonRad = 0.6;
  private cinematicAngle = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.activeWidth = width;
    this.activeHeight = height;
    this.isMobileDevice =
      typeof window !== "undefined" &&
      (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobileDevice,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
      logarithmicDepthBuffer: true,
    });
    const maxDpr = this.isMobileDevice ? 1.5 : 2.0;
    const initDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.lastAppliedDpr = initDpr;
    this.renderer.setPixelRatio(initDpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#020209");

    this.camera = new THREE.PerspectiveCamera(48, width / height, 1e-6, 1e8);
    this.camera.position.set(0, 140, 290);

    // Cinema Post-Processing Pipeline: RenderPass -> Half-Res Bloom -> Scientific/Cinematic ShaderPass -> OutputPass
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(initDpr);
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
      0.34,
      0.62,
      0.74,
    );
    this.composer.addPass(this.bloomPass);
    this.cinematicPass = new ShaderPass(CINEMATIC_POST_SHADER);
    this.composer.addPass(this.cinematicPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 1e-5;
    this.controls.maxDistance = 5e6;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.rotateSpeed = this.isMobileDevice ? 0.78 : 1.0;
    this.controls.zoomSpeed = this.isMobileDevice ? 1.15 : 1.0;
    // Immediately cancel focus fly-to when user grabs the camera
    this.controls.addEventListener("start", () => {
      this.cameraAnimTargetPos = null;
      this.cameraAnimLookAt = null;
    });

    // Shared Multi-Tier Geometries
    this.sharedHighSphereGeo = new THREE.SphereGeometry(1, 96, 64);
    this.sharedMedSphereGeo = new THREE.SphereGeometry(1, 48, 32);
    this.sharedLowSphereGeo = new THREE.SphereGeometry(1, 24, 16);
    this.sharedCloudGeo = new THREE.SphereGeometry(1.0085, 48, 32);
    this.sharedAtmoGeo = new THREE.SphereGeometry(1.042, 48, 32);
    this.sharedRingGeo = new THREE.RingGeometry(0.22, 1, 96, 1);
    this.sharedQuadGeo = new THREE.PlaneGeometry(1, 1);

    // Comet tail cylinder: narrow top at y=0 (vUv.y=1 -> along=0), flared tip at y=-1 (vUv.y=0 -> along=1)
    this.sharedTailGeo = new THREE.CylinderGeometry(0.12, 0.72, 1, 16, 1, true);
    this.sharedTailGeo.translate(0, -0.5, 0);

    // Relativistic volumetric jet cylinder: narrow base at y=0, flared faded tip at y=1
    this.sharedJetGeo = new THREE.CylinderGeometry(0.85, 0.16, 1, 18, 1, true);
    this.sharedJetGeo.translate(0, 0.5, 0);

    // Procedurally cratered lumpy asteroid/comet nucleus geometry
    this.sharedAsteroidGeo = this.createIrregularAsteroidGeometry();

    // Dyson collector hex plate
    this.sharedDysonHexGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.008, 6);
    this.sharedDysonHexGeo.rotateX(Math.PI / 2);

    this.sharedShockRingGeo = new THREE.RingGeometry(0.76, 0.96, 64, 1);
    this.sharedShockRingGeo.rotateX(-Math.PI / 2 + 0.35);
    this.sharedGrbConeGeo = new THREE.CylinderGeometry(0.02, 0.12, 1, 18, 1, true);
    this.sharedStreamGeo = new THREE.PlaneGeometry(1, 0.08, 24, 1);

    // Sky dome + 12,000-star true-color Milky Way
    this.skyDomeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.5e6, 36, 24),
      new THREE.ShaderMaterial({
        vertexShader: SKY_DOME_VERT,
        fragmentShader: SKY_DOME_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: { uBrightness: { value: 1.0 } },
      }),
    );
    this.skyDomeMesh.renderOrder = -100;
    this.skyDomeMesh.frustumCulled = false;
    this.scene.add(this.skyDomeMesh);

    this.starfieldPoints = this.createStarfield();
    this.starfieldPoints.renderOrder = -90;
    this.starfieldPoints.frustumCulled = false;
    this.scene.add(this.starfieldPoints);

    // Spacetime curvature grid
    const gridGeo = new THREE.PlaneGeometry(24, 24, 72, 72);
    gridGeo.rotateX(-Math.PI / 2);
    this.spacetimeGridMesh = new THREE.Mesh(
      gridGeo,
      new THREE.MeshBasicMaterial({ color: "#38bdf8", wireframe: true, transparent: true, opacity: 0.2 }),
    );
    this.spacetimeGridMesh.visible = false;
    this.scene.add(this.spacetimeGridMesh);

    // Gravitational Wave Quadrupole Plane
    const gwGeo = new THREE.PlaneGeometry(18, 18, 1, 1);
    gwGeo.rotateX(-Math.PI / 2);
    this.gwPlane = new THREE.Mesh(
      gwGeo,
      new THREE.ShaderMaterial({
        vertexShader: SIMPLE_QUAD_VERT,
        fragmentShader: GW_RIPPLE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uStrain: { value: 0 },
          uColor: { value: new THREE.Color("#a855f7") },
        },
      }),
    );
    this.gwPlane.visible = false;
    this.scene.add(this.gwPlane);

    // Debris / Galaxy Stars / Belt / Comet Tail GPU Points
    this.debrisPositions = new Float32Array(MAX_DEBRIS * 3);
    this.debrisColors = new Float32Array(MAX_DEBRIS * 3);
    this.debrisSizes = new Float32Array(MAX_DEBRIS);
    this.debrisKinds = new Float32Array(MAX_DEBRIS);
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute("position", new THREE.BufferAttribute(this.debrisPositions, 3));
    dGeo.setAttribute("color", new THREE.BufferAttribute(this.debrisColors, 3));
    dGeo.setAttribute("aSize", new THREE.BufferAttribute(this.debrisSizes, 1));
    dGeo.setAttribute("aKind", new THREE.BufferAttribute(this.debrisKinds, 1));
    dGeo.setDrawRange(0, 0);
    this.debrisPoints = new THREE.Points(
      dGeo,
      new THREE.ShaderMaterial({
        vertexShader: DEBRIS_VERT,
        fragmentShader: DEBRIS_FRAG,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPointSize: { value: 180.0 } },
      }),
    );
    this.debrisPoints.frustumCulled = false;
    this.scene.add(this.debrisPoints);

    // Sunlit Rocky/Icy Debris Buffer (NormalBlending — crisp Asteroid/Trojan/Kuiper belts, zero neon glow!)
    this.shadedDebrisPositions = new Float32Array(MAX_DEBRIS * 3);
    this.shadedDebrisColors = new Float32Array(MAX_DEBRIS * 3);
    this.shadedDebrisSizes = new Float32Array(MAX_DEBRIS);
    const sdGeo = new THREE.BufferGeometry();
    sdGeo.setAttribute("position", new THREE.BufferAttribute(this.shadedDebrisPositions, 3));
    sdGeo.setAttribute("color", new THREE.BufferAttribute(this.shadedDebrisColors, 3));
    sdGeo.setAttribute("aSize", new THREE.BufferAttribute(this.shadedDebrisSizes, 1));
    sdGeo.setDrawRange(0, 0);
    this.shadedDebrisPoints = new THREE.Points(
      sdGeo,
      new THREE.ShaderMaterial({
        vertexShader: SHADED_DEBRIS_VERT,
        fragmentShader: SHADED_DEBRIS_FRAG,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uPointSize: { value: 180.0 },
          uPixelRatio: { value: initDpr },
          uStarPos: { value: new THREE.Vector3() },
        },
      }),
    );
    this.shadedDebrisPoints.frustumCulled = false;
    this.scene.add(this.shadedDebrisPoints);

    // Pre-allocated velocity-aligned glowing ejecta motion streaks
    this.streakPositions = new Float32Array(MAX_STREAKS * 6);
    this.streakColors = new Float32Array(MAX_STREAKS * 6);
    const stGeo = new THREE.BufferGeometry();
    stGeo.setAttribute("position", new THREE.BufferAttribute(this.streakPositions, 3));
    stGeo.setAttribute("color", new THREE.BufferAttribute(this.streakColors, 3));
    stGeo.setDrawRange(0, 0);
    this.debrisStreakLines = new THREE.LineSegments(
      stGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.debrisStreakLines.frustumCulled = false;
    this.scene.add(this.debrisStreakLines);

    // Pooled 3D Volumetric Raymarched Nebula Spheres
    for (let i = 0; i < NEBULA_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VOLUMETRIC_NEBULA_VERT,
        fragmentShader: VOLUMETRIC_NEBULA_FRAG,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uCamLocal: { value: new THREE.Vector3(0, 0, 2) },
          uTime: { value: 0 },
          uAge: { value: 0 },
          uStyle: { value: 0 },
          uPrimaryColor: { value: new THREE.Color("#06b6d4") },
          uSecondaryColor: { value: new THREE.Color("#f43f5e") },
          uTertiaryColor: { value: new THREE.Color("#2dd4bf") },
          uDensity: { value: 0.9 },
          uSeed: { value: i * 11.7 },
          uSteps: { value: 22 },
        },
      });
      const mesh = new THREE.Mesh(this.sharedMedSphereGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.nebulaGroup.add(mesh);
      this.nebulaPool.push({ mesh, mat });
    }
    this.scene.add(this.nebulaGroup);

    // Pooled Analytical Keplerian Orbit Ellipses
    for (let i = 0; i < ORBIT_GUIDE_POOL_SIZE; i++) {
      const posArr = new Float32Array(ORBIT_GUIDE_SEGS * 3);
      const oGeo = new THREE.BufferGeometry();
      oGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
      const line = new THREE.LineLoop(
        oGeo,
        new THREE.LineBasicMaterial({
          color: "#64748b",
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        }),
      );
      line.visible = false;
      line.frustumCulled = false;
      this.orbitGuidesGroup.add(line);
      this.orbitGuidePool.push({ line, posArr });
    }
    this.scene.add(this.orbitGuidesGroup);

    // Pre-allocated Predictive Orbit Line
    this.predPosArr = new Float32Array(MAX_PRED_PTS * 3);
    const predGeo = new THREE.BufferGeometry();
    predGeo.setAttribute("position", new THREE.BufferAttribute(this.predPosArr, 3));
    predGeo.setDrawRange(0, 0);
    this.predLine = new THREE.Line(
      predGeo,
      new THREE.LineBasicMaterial({ color: "#34d399", transparent: true, opacity: 0.78 }),
    );
    this.predLine.frustumCulled = false;
    this.predLine.visible = false;
    this.scene.add(this.predLine);

    // Close-Up GPU Ring Ice-Boulder Swarm (zero CPU loop)
    this.ringBouldersPoints = this.createRingBouldersPool();
    this.ringBouldersPoints.visible = false;
    this.scene.add(this.ringBouldersPoints);

    // Pooled Lagrange L1-L5 Markers
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(
        this.sharedLowSphereGeo,
        new THREE.MeshBasicMaterial({ color: i >= 3 ? "#34d399" : "#fbbf24" }),
      );
      m.visible = false;
      this.lagrangeGroup.add(m);
      this.lagrangeMeshes.push(m);
    }
    this.scene.add(this.lagrangeGroup);

    // Barycenter Marker
    this.barycenterMarker = new THREE.Group();
    const baryGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.14, 0, 0),
      new THREE.Vector3(0.14, 0, 0),
      new THREE.Vector3(0, -0.14, 0),
      new THREE.Vector3(0, 0.14, 0),
      new THREE.Vector3(0, 0, -0.14),
      new THREE.Vector3(0, 0, 0.14),
    ]);
    this.barycenterMarker.add(
      new THREE.LineSegments(baryGeo, new THREE.LineBasicMaterial({ color: "#fbbf24", transparent: true, opacity: 0.9 })),
    );
    this.barycenterMarker.visible = false;
    this.scene.add(this.barycenterMarker);

    // Selection Reticle Ring
    const selRingGeo = new THREE.RingGeometry(1.26, 1.38, 48);
    selRingGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      selRingGeo,
      new THREE.MeshBasicMaterial({ color: "#00e5ff", transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // Live Spawn Ghost + Predicted Orbit + Launch Velocity Arrow
    this.spawnGhostMesh = new THREE.Mesh(
      this.sharedLowSphereGeo,
      new THREE.MeshBasicMaterial({ color: "#00e5ff", transparent: true, opacity: 0.45, wireframe: true }),
    );
    this.spawnGhostMesh.visible = false;
    this.scene.add(this.spawnGhostMesh);

    this.spawnPreviewLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: "#34d399", transparent: true, opacity: 0.82 }),
    );
    this.spawnPreviewLine.visible = false;
    this.scene.add(this.spawnPreviewLine);

    this.spawnLaunchArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(),
      1,
      0x38bdf8,
      0.16,
      0.09,
    );
    this.spawnLaunchArrow.visible = false;
    this.scene.add(this.spawnLaunchArrow);

    this.scene.add(this.hzGroup);
    this.initShockwavePool();
    this.scene.add(this.shockwaveGroup);
    this.initTimeBubblePool();
    this.scene.add(this.timeBubbleGroup);
    this.initMassStreamPool();
    this.scene.add(this.massStreamGroup);

    // Space Laser Beam
    const beamGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 12, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    this.laserBeamMesh = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: "#00e5ff",
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.laserBeamMesh.visible = false;
    this.scene.add(this.laserBeamMesh);

    this.surfaceSkyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(40, 24, 16),
      new THREE.MeshBasicMaterial({ color: "#2b6cb0", side: THREE.BackSide, transparent: true, opacity: 0.45 }),
    );
    this.surfaceSkyMesh.visible = false;
    this.scene.add(this.surfaceSkyMesh);
  }

  private createIrregularAsteroidGeometry(): THREE.BufferGeometry {
    const geo = new THREE.IcosahedronGeometry(1, 3);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n =
        Math.sin(v.x * 3.1 + 0.7) * Math.cos(v.y * 2.7 - 0.4) * 0.14 +
        Math.sin(v.z * 5.2 + v.x * 2.1) * 0.07 +
        Math.cos(v.y * 7.4 + v.z * 4.3) * 0.035;
      const scale = Math.max(0.72, 1.0 + n);
      v.multiplyScalar(scale);
      v.y *= 0.88;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  private createRingBouldersPool(): THREE.Points {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(RING_BOULDER_COUNT * 3);
    const orbits = new Float32Array(RING_BOULDER_COUNT * 4);
    for (let i = 0; i < RING_BOULDER_COUNT; i++) {
      orbits[i * 4] = 1.4 + Math.random() * 1.1;
      orbits[i * 4 + 1] = Math.random() * Math.PI * 2;
      orbits[i * 4 + 2] = (Math.random() - 0.5) * 0.025;
      orbits[i * 4 + 3] = 0.55 + Math.pow(Math.random(), 2.4) * 1.75;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aOrbit", new THREE.BufferAttribute(orbits, 4));
    const mat = new THREE.ShaderMaterial({
      vertexShader: RING_BOULDERS_VERT,
      fragmentShader: RING_BOULDERS_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uStarDirLocal: { value: new THREE.Vector3(1, 0, 0) },
        uColor: { value: new THREE.Color("#e8dec8") },
      },
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  private syncRingBouldersForBody(body: CelestialBody, visR: number, starDirLocal: THREE.Vector3, timeSec: number): void {
    const rSpec = body.rings;
    if (!rSpec) return;
    const sig = `${body.id}:${this.getRingSignature(body)}`;
    if (this.ringBoulderSig !== sig) {
      this.ringBoulderSig = sig;
      const innerNorm = Math.max(1.14, rSpec.innerRadiusM / Math.max(1, body.radiusM));
      const outerNorm = Math.max(innerNorm + 0.3, rSpec.outerRadiusM / Math.max(1, body.radiusM));
      const span = outerNorm - innerNorm;
      const gap1 = rSpec.gaps?.[0] ?? 0.59;
      const orbAttr = this.ringBouldersPoints.geometry.getAttribute("aOrbit") as THREE.BufferAttribute;
      for (let i = 0; i < RING_BOULDER_COUNT; i++) {
        let t = Math.random();
        // Avoid Cassini gap for Saturn-style rings
        if ((rSpec.style ?? "saturn") === "saturn" && Math.abs(t - gap1) < 0.032) {
          t = (t + 0.08) % 1;
        }
        const r = innerNorm + t * span;
        orbAttr.setXYZW(
          i,
          r,
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 0.018,
          0.45 + Math.pow(Math.random(), 2.3) * 1.65,
        );
      }
      orbAttr.needsUpdate = true;
    }
    const rec = this.bodyRecords.get(body.id);
    if (!rec) return;
    if (this.ringBoulderAttachedId !== body.id) {
      rec.spinGroup.add(this.ringBouldersPoints);
      this.ringBoulderAttachedId = body.id;
    }
    this.ringBouldersPoints.scale.setScalar(visR);
    this.ringBouldersPoints.rotation.z = (rSpec.tiltDeg * Math.PI) / 180;
    const mat = this.ringBouldersPoints.material as THREE.ShaderMaterial;
    mat.uniforms.uTime.value = timeSec;
    mat.uniforms.uPixelRatio.value = this.lastAppliedDpr;
    mat.uniforms.uStarDirLocal.value.copy(starDirLocal);
    mat.uniforms.uColor.value.set(rSpec.colorHex);
    this.ringBouldersPoints.visible = true;
  }

  private initShockwavePool(): void {
    for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i++) {
      const outerMat = new THREE.ShaderMaterial({
        vertexShader: SHOCKWAVE_SHELL_VERT,
        fragmentShader: SHOCKWAVE_SHELL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColorPrimary: { value: new THREE.Color("#38bdf8") },
          uColorSecondary: { value: new THREE.Color("#f43f5e") },
          uProgress: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const innerMat = outerMat.clone();
      const ringMat = new THREE.MeshBasicMaterial({
        color: "#38bdf8",
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outer = new THREE.Mesh(this.sharedMedSphereGeo, outerMat);
      const inner = new THREE.Mesh(this.sharedLowSphereGeo, innerMat);
      const ring = new THREE.Mesh(this.sharedShockRingGeo, ringMat);
      outer.visible = false;
      inner.visible = false;
      ring.visible = false;
      this.shockwaveGroup.add(outer, inner, ring);
      this.shockwavePool.push({ outer, inner, ring, outerMat, innerMat, ringMat });
    }

    for (let i = 0; i < GRB_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: GRB_JET_VERT,
        fragmentShader: GRB_JET_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color("#c084fc") },
          uProgress: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const top = new THREE.Mesh(this.sharedGrbConeGeo, mat);
      const bot = new THREE.Mesh(this.sharedGrbConeGeo, mat);
      bot.rotation.x = Math.PI;
      top.visible = false;
      bot.visible = false;
      this.shockwaveGroup.add(top, bot);
      this.grbPool.push({ top, bot, mat });
    }
  }

  private initTimeBubblePool(): void {
    for (let i = 0; i < TIME_BUBBLE_POOL_SIZE; i++) {
      const m = new THREE.Mesh(
        this.sharedLowSphereGeo,
        new THREE.MeshBasicMaterial({ color: "#00e5ff", wireframe: true, transparent: true, opacity: 0.28 }),
      );
      m.visible = false;
      this.timeBubbleGroup.add(m);
      this.timeBubblePool.push(m);
    }
  }

  private initMassStreamPool(): void {
    for (let i = 0; i < MASS_STREAM_POOL_SIZE; i++) {
      const m = new THREE.Mesh(
        this.sharedStreamGeo,
        new THREE.ShaderMaterial({
          vertexShader: MASS_STREAM_VERT,
          fragmentShader: MASS_STREAM_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color("#38bdf8") },
          },
        }),
      );
      m.visible = false;
      this.massStreamGroup.add(m);
      this.massStreamPool.push(m);
    }
  }

  private clearGroupSafely(group: THREE.Group): void {
    for (const child of group.children) {
      if ((child as THREE.Mesh).geometry) {
        const g = (child as THREE.Mesh).geometry;
        if (
          g !== this.sharedLowSphereGeo &&
          g !== this.sharedMedSphereGeo &&
          g !== this.sharedHighSphereGeo &&
          g !== this.sharedCloudGeo &&
          g !== this.sharedAtmoGeo &&
          g !== this.sharedRingGeo &&
          g !== this.sharedAsteroidGeo &&
          g !== this.sharedQuadGeo
        ) {
          g.dispose();
        }
      }
      const mat = (child as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    }
    group.clear();
  }

  /** True-color Harvard O/B/A/F/G/K/M starfield with Milky Way galactic band (7.5k mobile / 13k desktop). */
  private createStarfield(): THREE.Points {
    const count = this.isMobileDevice ? 7500 : 13000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const c = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const inMilkyWay = i < Math.floor(count * 0.42);
      const theta = Math.random() * Math.PI * 2;
      const phi = inMilkyWay
        ? Math.PI * 0.5 + (Math.random() - 0.5) * 0.34
        : Math.acos(2 * Math.random() - 1);
      const r = 1.6e6 + Math.random() * 1.4e6;
      const px = r * Math.sin(phi) * Math.cos(theta);
      const py = r * Math.cos(phi);
      const pz = r * Math.sin(phi) * Math.sin(theta);

      const tilt = 0.48;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py * Math.cos(tilt) - pz * Math.sin(tilt);
      positions[i * 3 + 2] = py * Math.sin(tilt) + pz * Math.cos(tilt);

      // Authentic Harvard spectral temperature distribution
      const p = Math.random();
      const tempK =
        p < 0.04 ? 26000 : p < 0.14 ? 11500 : p < 0.30 ? 8200 : p < 0.52 ? 6400 : p < 0.72 ? 5300 : p < 0.88 ? 4200 : 3200;
      const [kr, kg, kb] = kelvinToRgb(tempK);
      c.setRGB(kr, kg, kb);

      const magRoll = Math.pow(Math.random(), 2.6);
      const bright = (inMilkyWay ? 0.32 : 0.38) + magRoll * 0.68;
      colors[i * 3] = c.r * bright;
      colors[i * 3 + 1] = c.g * bright;
      colors[i * 3 + 2] = c.b * bright;
      sizes[i] = 1.4 + magRoll * 4.4;
      phases[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    return new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: STARFIELD_VERT,
        fragmentShader: STARFIELD_FRAG,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uBrightness: { value: 1.0 },
          uTime: { value: 0.0 },
        },
      }),
    );
  }

  public triggerImpactFeedback(intensity: number): void {
    const k = Math.max(0.05, Math.min(1.0, intensity));
    this.shakeIntensity = Math.min(1.0, Math.max(this.shakeIntensity, k));
    this.impactFlash = Math.min(1.0, Math.max(this.impactFlash, k * 0.85));
  }

  public getEffectiveLod(): "high" | "balanced" | "lite" {
    return this.effectiveLod;
  }

  public resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.activeWidth = w;
    this.activeHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
  }

  private applyAdaptiveLod(view: ViewSettings, frameMs: number, realTimeSec: number): void {
    this.emaFrameMs = this.emaFrameMs * 0.92 + Math.min(120, Math.max(4, frameMs)) * 0.08;
    let nextLod: "high" | "balanced" | "lite";
    if (view.lodLevel !== "auto") {
      nextLod = view.lodLevel;
    } else if (realTimeSec - this.lastLodSwitchSec > 2.2) {
      if (this.effectiveLod === "high" && this.emaFrameMs > 29) nextLod = "balanced";
      else if (this.effectiveLod === "balanced" && this.emaFrameMs > 42) nextLod = "lite";
      else if (this.effectiveLod === "lite" && this.emaFrameMs < 20) nextLod = "balanced";
      else if (this.effectiveLod === "balanced" && this.emaFrameMs < 15.5) nextLod = "high";
      else nextLod = this.effectiveLod;
    } else {
      nextLod = this.effectiveLod;
    }

    if (nextLod !== this.effectiveLod) {
      this.effectiveLod = nextLod;
      this.lastLodSwitchSec = realTimeSec;
    }

    const baseDpr = Math.min(window.devicePixelRatio || 1, this.isMobileDevice ? 1.5 : 2.0);
    const targetDpr =
      this.effectiveLod === "high"
        ? baseDpr
        : this.effectiveLod === "balanced"
          ? Math.min(baseDpr, 1.5)
          : 1.0;
    if (Math.abs(targetDpr - this.lastAppliedDpr) > 0.05) {
      this.lastAppliedDpr = targetDpr;
      this.renderer.setPixelRatio(targetDpr);
      this.composer.setPixelRatio(targetDpr);
      this.renderer.setSize(this.activeWidth, this.activeHeight);
      this.composer.setSize(this.activeWidth, this.activeHeight);
      this.bloomPass.setSize(Math.max(1, Math.floor(this.activeWidth * 0.5)), Math.max(1, Math.floor(this.activeHeight * 0.5)));
    }
  }

  public setFocusBody(bodyId: string | null, _bodies: CelestialBody[]): void {
    void _bodies;
    this.focusBodyId = bodyId;
  }

  public resetCameraForScenario(bodies: CelestialBody[], focusId?: string | null): void {
    const alive = bodies.filter((b) => b.alive);
    if (alive.length === 0) return;

    const galaxyCores = alive.filter((b) => b.isGalaxyCore);
    const isGalaxyScene = focusId === "__barycenter__" || galaxyCores.length >= 2;
    const bary = computeBarycenter(alive);

    const dists = alive
      .map((b) => vecLen(vecSub(b.pos, bary.pos)) + (b.haloNfw?.scaleRadiusM ?? 0) * 1.4)
      .filter((d) => d > 0)
      .sort((a, b) => a - b);
    const medianDist = dists.length > 0 ? dists[Math.floor(dists.length * 0.45)] : AU_M;
    const maxExtent = dists.length > 0 ? dists[dists.length - 1] : AU_M;

    if (isGalaxyScene) {
      const span = Math.max(1e4, maxExtent * 2.2);
      this.worldScale = 190 / span;
    } else if (medianDist >= 1e7 && medianDist <= 80 * AU_M) {
      this.worldScale = 1 / 1e9;
    } else {
      const span = Math.max(1e4, medianDist * 2.5);
      this.worldScale = 220 / span;
    }

    if (isGalaxyScene) {
      this.focusBodyId = "__barycenter__";
      this.floatingOrigin64 = [...bary.pos];
      this.cameraAnimTargetPos = null;
      this.cameraAnimLookAt = null;
      const camSpan = Math.max(40, maxExtent * this.worldScale * 1.45);
      this.controls.target.set(0, 0, 0);
      this.camera.position.set(0, camSpan * 0.68, camSpan * 1.05);
      this.controls.update();
      return;
    }

    const focus = (focusId ? alive.find((b) => b.id === focusId) : null) ?? alive[0];
    this.focusBodyId = focus.id;
    this.floatingOrigin64 = [...focus.pos];
    this.cameraAnimTargetPos = null;
    this.cameraAnimLookAt = null;

    // Dedicated close-up hero framing for single-planet/black-hole showcases
    if (focus.subtype === "black_hole" || focus.subtype === "quasar") {
      const bhUnits = Math.max(1e-5, focus.radiusM * this.worldScale);
      const dist = bhUnits * 11.5;
      this.controls.target.set(0, 0, 0);
      this.camera.position.set(dist * 0.35, dist * 0.24, dist * 0.92);
      this.controls.update();
      return;
    }
    if (focus.id === "saturn" || focus.name === "Saturn") {
      const rUnits = Math.max(1e-4, focus.radiusM * this.worldScale);
      this.controls.target.set(0, 0, 0);
      this.camera.position.set(rUnits * 3.8, rUnits * 1.9, rUnits * 4.6);
      this.controls.update();
      return;
    }

    // Heroic 3/4 oblique composition showcasing Sun, inner worlds, comet, Jupiter & ringed Saturn
    const spanBase =
      maxExtent < 6 * AU_M && dists.length >= 2
        ? Math.max(medianDist * 2.1, maxExtent * 1.95)
        : medianDist * 1.9;
    const camDist = Math.max(0.08, Math.min(2200, spanBase * this.worldScale));
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(camDist * 0.32, camDist * 0.42, camDist * 0.88);
    this.controls.update();
  }

  public focusOnBodySmooth(body: CelestialBody, bodies: CelestialBody[], viewSettings: ViewSettings): void {
    this.focusBodyId = body.id;
    this.floatingOrigin64 = [...body.pos];
    const trueR = Math.max(1e-7, body.radiusM * this.worldScale);
    const visR =
      viewSettings.autoScaleNearCamera || viewSettings.visualScaleMode === "realistic"
        ? trueR
        : this.computeVisualRadius(body, bodies, viewSettings);
    const dist =
      body.subtype === "black_hole" || body.subtype === "quasar"
        ? Math.max(1e-5, visR * 10.5)
        : Math.max(1e-5, visR * 4.1);
    this.cameraAnimLookAt = new THREE.Vector3(0, 0, 0);
    this.cameraAnimTargetPos = new THREE.Vector3(dist * 0.62, dist * 0.34, dist * 0.86);
  }

  public computeVisualRadius(body: CelestialBody, bodies: CelestialBody[], view: ViewSettings): number {
    const trueR = Math.max(1e-7, body.radiusM * this.worldScale);
    if (view.visualScaleMode === "realistic") return trueR;

    const mul = Math.max(1, view.visualSizeScale) * (view.visualScaleMode === "observatory" ? 2.4 : 1.0);
    const exp =
      body.category === "star" || body.subtype === "quasar"
        ? 0.48
        : body.category === "moon"
          ? 0.68
          : body.category === "asteroid" || body.category === "comet" || body.category === "spacecraft"
            ? 0.58
            : 0.88;

    let visR = trueR * Math.pow(mul, exp);
    if (body.category === "star" || body.subtype === "quasar") {
      visR = Math.min(visR, trueR * 12);
    }
    if (body.category === "spacecraft") {
      visR = Math.max(visR, 0.0025);
    }

    if (view.autoScaleNearCamera) {
      this.toSceneVecInto(body.pos, this._v4);
      const camDist = this.camera.position.distanceTo(this._v4);
      const outerThresh = visR * 28;
      const innerThresh = trueR * 14;
      if (camDist < outerThresh) {
        const t = Math.max(0, Math.min(1, (camDist - innerThresh) / Math.max(1e-6, outerThresh - innerThresh)));
        visR = trueR + (visR - trueR) * t;
      }
    }

    let minDistUnits = Infinity;
    let nearestTrueSum = trueR;
    for (let i = 0; i < bodies.length; i++) {
      const other = bodies[i];
      if (!other.alive || other.id === body.id) continue;
      const dx = body.pos[0] - other.pos[0];
      const dy = body.pos[1] - other.pos[1];
      const dz = body.pos[2] - other.pos[2];
      const d = Math.hypot(dx, dy, dz) * this.worldScale;
      if (d < minDistUnits) {
        minDistUnits = d;
        nearestTrueSum = trueR + Math.max(1e-7, other.radiusM * this.worldScale);
      }
    }
    if (Number.isFinite(minDistUnits)) {
      const collisionBlend = Math.max(
        0,
        Math.min(1, (minDistUnits - nearestTrueSum * 1.15) / Math.max(1e-5, nearestTrueSum * 4)),
      );
      const clearanceCap = minDistUnits * 0.42;
      visR = trueR + (Math.min(visR, Math.max(trueR, clearanceCap)) - trueR) * collisionBlend;
    }

    return Math.max(trueR, visR);
  }

  public toSceneVec(pos64: Vec3): THREE.Vector3 {
    return new THREE.Vector3(
      (pos64[0] - this.floatingOrigin64[0]) * this.worldScale,
      (pos64[1] - this.floatingOrigin64[1]) * this.worldScale,
      (pos64[2] - this.floatingOrigin64[2]) * this.worldScale,
    );
  }

  private toSceneVecInto(pos64: Vec3, out: THREE.Vector3): THREE.Vector3 {
    return out.set(
      (pos64[0] - this.floatingOrigin64[0]) * this.worldScale,
      (pos64[1] - this.floatingOrigin64[1]) * this.worldScale,
      (pos64[2] - this.floatingOrigin64[2]) * this.worldScale,
    );
  }

  public toWorld64FromScene(v: THREE.Vector3): Vec3 {
    return [
      v.x / this.worldScale + this.floatingOrigin64[0],
      v.y / this.worldScale + this.floatingOrigin64[1],
      v.z / this.worldScale + this.floatingOrigin64[2],
    ];
  }

  public raycastScene(
    ndcX: number,
    ndcY: number,
  ): { bodyId: string | null; uv: [number, number] | null; point64: Vec3 } {
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const meshes: THREE.Object3D[] = [];
    for (const [id, rec] of this.bodyRecords.entries()) {
      rec.mesh.userData.bodyId = id;
      meshes.push(rec.mesh);
    }
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const h = hits[0];
      return {
        bodyId: (h.object.userData.bodyId as string) ?? null,
        uv: h.uv ? [h.uv.x, 1 - h.uv.y] : null,
        point64: this.toWorld64FromScene(h.point),
      };
    }

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = new THREE.Vector3();
    const ok = this.raycaster.ray.intersectPlane(plane, hitPt);
    return {
      bodyId: null,
      uv: null,
      point64: ok ? this.toWorld64FromScene(hitPt) : [...this.floatingOrigin64],
    };
  }

  public updateSpawnPreview(opts: {
    pos64: Vec3;
    radiusUnits: number;
    colorHex: string;
    orbitPoints: Vec3[];
    collision: boolean;
    escaped: boolean;
    launchVelTip64?: Vec3;
  }): void {
    const sp = this.toSceneVec(opts.pos64);
    this.spawnGhostMesh.position.copy(sp);
    const camDist = Math.max(0.01, this.camera.position.distanceTo(sp));
    this.spawnGhostMesh.scale.setScalar(Math.max(camDist * 0.012, opts.radiusUnits));
    (this.spawnGhostMesh.material as THREE.MeshBasicMaterial).color.set(opts.colorHex);
    this.spawnGhostMesh.visible = true;

    if (opts.orbitPoints.length > 2) {
      const pts = opts.orbitPoints.map((p) => this.toSceneVec(p));
      this.spawnPreviewLine.geometry.dispose();
      this.spawnPreviewLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
      (this.spawnPreviewLine.material as THREE.LineBasicMaterial).color.set(
        opts.collision ? "#f43f5e" : opts.escaped ? "#38bdf8" : "#34d399",
      );
      this.spawnPreviewLine.visible = true;
    } else {
      this.spawnPreviewLine.visible = false;
    }

    if (opts.launchVelTip64) {
      const tip = this.toSceneVec(opts.launchVelTip64);
      const dir = tip.clone().sub(sp);
      const len = dir.length();
      if (len > camDist * 0.005) {
        this.spawnLaunchArrow.position.copy(sp);
        this.spawnLaunchArrow.setDirection(dir.normalize());
        this.spawnLaunchArrow.setLength(len, Math.min(len * 0.25, camDist * 0.08), Math.min(len * 0.14, camDist * 0.045));
        this.spawnLaunchArrow.visible = true;
      } else {
        this.spawnLaunchArrow.visible = false;
      }
    } else {
      this.spawnLaunchArrow.visible = false;
    }
  }

  public clearSpawnPreview(): void {
    this.spawnGhostMesh.visible = false;
    this.spawnPreviewLine.visible = false;
    this.spawnLaunchArrow.visible = false;
  }

  public getScreenOverlaySnapshot(
    bodies: CelestialBody[],
    selectedId: string | null,
  ): ScreenOverlaySnapshot {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return { markers: [], metersPerPixel: 1e6 };

    const markers: ScreenMarker[] = [];
    const v = this._v4;
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const targetDist = Math.max(1e-6, this.camera.position.distanceTo(this.controls.target));
    const unitsPerPixelAtTarget = (2 * targetDist * Math.tan(fovRad * 0.5)) / h;
    const metersPerPixel = unitsPerPixelAtTarget / this.worldScale;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      if (b.name.includes("Star-") && bodies.length > 40) continue;
      const rec = this.bodyRecords.get(b.id);
      if (!rec) continue;
      const distUnits = this.camera.position.distanceTo(rec.group.position);
      v.copy(rec.group.position);
      v.project(this.camera);
      if (v.z > 1 || v.z < -1) continue;
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

      const worldUnitsPerPx = (2 * Math.max(1e-6, distUnits) * Math.tan(fovRad * 0.5)) / h;
      const pixelRadius = rec.lastVisR / Math.max(1e-10, worldUnitsPerPx);

      markers.push({
        id: b.id,
        name: b.name,
        x: sx,
        y: sy,
        pixelRadius,
        colorHex: b.colorHex,
        category: b.category,
        tempK: b.climate.meanTempK || b.temperatureK,
        distFromCamM: distUnits / this.worldScale,
        selected: b.id === selectedId,
        isSubPixel: pixelRadius < 6,
      });
    }
    return { markers, metersPerPixel };
  }

  public pickBodyAtScreenPos(
    clientX: number,
    clientY: number,
    bodies: CelestialBody[],
  ): { bodyId: string | null; uv: [number, number] | null; point64: Vec3 } {
    const rect = this.container.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const ndcX = (localX / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -(localY / Math.max(1, rect.height)) * 2 + 1;
    const ray = this.raycastScene(ndcX, ndcY);
    if (ray.bodyId) return ray;

    const snap = this.getScreenOverlaySnapshot(bodies, null);
    let bestId: string | null = null;
    let bestDist = this.isMobileDevice ? 30 : 18;
    for (const m of snap.markers) {
      const d = Math.hypot(m.x - localX, m.y - localY);
      if (d < bestDist) {
        bestDist = d;
        bestId = m.id;
      }
    }
    return { bodyId: bestId, uv: ray.uv, point64: ray.point64 };
  }

  public showLaserBeam(from64: Vec3, to64: Vec3, colorHex: string): void {
    const a = this.toSceneVecInto(from64, this._v1);
    const b = this.toSceneVecInto(to64, this._v2);
    const dist = a.distanceTo(b);
    const camDist = Math.max(0.01, this.camera.position.distanceTo(b));
    const widthScale = Math.max(0.08, camDist * 0.14);
    this.laserBeamMesh.position.copy(a).lerp(b, 0.5);
    this.laserBeamMesh.scale.set(widthScale, widthScale, Math.max(0.001, dist));
    this.laserBeamMesh.lookAt(b);
    (this.laserBeamMesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
    this.laserBeamMesh.visible = true;
  }

  public formatScaleBarLabel(meters: number): string {
    if (meters >= 0.05 * AU_M) return `${(meters / AU_M).toFixed(2)} AU`;
    return formatDistanceSI(meters);
  }

  public hideLaserBeam(): void {
    this.laserBeamMesh.visible = false;
  }

  private getRadialGlowTexture(colorHex: string): THREE.CanvasTexture {
    let tex = this.coronaTextures.get(colorHex);
    if (tex) return tex;
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 192;
    const ctx = canvas.getContext("2d")!;
    const cx = 96;
    const cy = 96;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 94);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.14, `${colorHex}ee`);
    grad.addColorStop(0.36, `${colorHex}66`);
    grad.addColorStop(0.68, `${colorHex}1c`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 192, 192);
    tex = new THREE.CanvasTexture(canvas);
    this.coronaTextures.set(colorHex, tex);
    return tex;
  }

  private getDefaultAtmoColor(body: CelestialBody): string {
    if (body.climate.atmosphereColorHex) return body.climate.atmosphereColorHex;
    if (body.visualProfile === "mars") return "#e08b63";
    if (body.visualProfile === "titan" || body.visualProfile === "venus") return "#f59e0b";
    if (body.visualProfile === "neptune") return "#60a5fa";
    if (body.visualProfile === "uranus") return "#67e8f9";
    if (body.visualProfile === "jupiter" || body.visualProfile === "saturn") return "#fcd34d";
    if (body.subtype === "terrestrial" || body.subtype === "ocean_world") return "#4ea8ff";
    return body.colorHex;
  }

  private getRingSignature(body: CelestialBody): string {
    if (!body.rings) return "";
    const r = body.rings;
    const g1 = r.gaps?.[0] ?? 0.59;
    const g2 = r.gaps?.[1] ?? 0.85;
    const st = r.style ?? "saturn";
    return `${r.innerRadiusM.toFixed(0)}:${r.outerRadiusM.toFixed(0)}:${r.colorHex}:${r.opacity.toFixed(2)}:${r.tiltDeg.toFixed(1)}:${g1.toFixed(2)}:${g2.toFixed(2)}:${st}`;
  }

  private createCloudMesh(body: CelestialBody): THREE.Mesh {
    return new THREE.Mesh(
      this.sharedCloudGeo,
      new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: PLANET_CLOUD_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uStarPositions: { value: this._starPosVecs },
          uStarColors: { value: this._starColVecs },
          uStarCount: { value: 0 },
          uCloudColor: { value: new THREE.Color(body.visualProfile === "venus" ? "#f5deb3" : "#ffffff") },
          uCloudOpacity: { value: body.climate.cloudCoverage * 0.72 },
          uTime: { value: 0 },
          uAmbientLight: { value: 0.07 },
          uExposureBoost: { value: 1 },
        },
      }),
    );
  }

  private createAtmoMesh(body: CelestialBody): THREE.Mesh {
    const isGas = body.subtype === "gas_giant" || body.subtype === "ice_giant";
    return new THREE.Mesh(
      this.sharedAtmoGeo,
      new THREE.ShaderMaterial({
        vertexShader: ATMO_SHELL_VERT,
        fragmentShader: ATMO_SHELL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uStarPositions: { value: this._starPosVecs },
          uStarColors: { value: this._starColVecs },
          uStarCount: { value: 0 },
          uAtmColor: { value: new THREE.Color(this.getDefaultAtmoColor(body)) },
          uAtmDensity: { value: isGas ? 0.85 : Math.min(1.1, Math.log10(1 + body.climate.surfacePressurePa / 4000) * 0.45) },
          uOblateness: { value: body.oblateness },
          uExposureBoost: { value: 1 },
        },
      }),
    );
  }

  private createVolumetricPolarJets(colorHex: string, length: number, width: number, intensity = 0.72): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      vertexShader: VOLUMETRIC_JET_VERT,
      fragmentShader: VOLUMETRIC_JET_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uTime: { value: 0 },
        uIntensity: { value: intensity },
      },
    });
    const top = new THREE.Mesh(this.sharedJetGeo, mat);
    top.scale.set(width, length, width);
    const bot = new THREE.Mesh(this.sharedJetGeo, mat);
    bot.scale.set(width, length, width);
    bot.rotation.x = Math.PI;
    g.add(top, bot);
    return g;
  }

  private createDysonSwarmMesh(): THREE.InstancedMesh {
    const mat = new THREE.MeshBasicMaterial({
      color: "#fbbf24",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const inst = new THREE.InstancedMesh(this.sharedDysonHexGeo, mat, DYSON_PANEL_COUNT);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const dummy = this._dummyObj;
    const rings = 6;
    for (let i = 0; i < DYSON_PANEL_COUNT; i++) {
      const ringIdx = i % rings;
      const inRingIdx = Math.floor(i / rings);
      const countInRing = Math.ceil(DYSON_PANEL_COUNT / rings);
      const ang = (inRingIdx / countInRing) * Math.PI * 2 + ringIdx * 0.45;
      const inc = (ringIdx - 2.5) * 0.34;
      const r = 1.48 + (ringIdx % 3) * 0.14;
      const x = Math.cos(ang) * r;
      const y0 = Math.sin(ang) * r * Math.sin(inc);
      const z = Math.sin(ang) * r * Math.cos(inc);
      dummy.position.set(x, y0, z);
      dummy.lookAt(0, 0, 0);
      dummy.scale.setScalar(0.85 + (i % 4) * 0.12);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    return inst;
  }

  private createBodyRecord(body: CelestialBody): BodyRenderRecord {
    const group = new THREE.Group();
    const spinGroup = new THREE.Group();
    group.add(spinGroup);
    const isStar = body.category === "star" || body.subtype === "thorne_zytkow";
    const isBlackHole = body.subtype === "black_hole" || body.subtype === "micro_bh" || body.subtype === "quasar";
    const isWormhole = body.subtype === "wormhole";
    const isComet = body.subtype === "comet";
    const isIrregAsteroid = body.subtype === "irregular_asteroid";

    let mesh: THREE.Mesh;
    let clouds: THREE.Mesh | undefined;
    let atmosphere: THREE.Mesh | undefined;
    let surfaceTex: THREE.DataTexture | undefined;
    let surfaceRgba: Uint8Array | undefined;
    let dataTex: THREE.DataTexture | undefined;
    let dataRgba: Uint8Array | undefined;
    let coronaQuad: THREE.Mesh | undefined;
    let coronaShell: THREE.Mesh | undefined;
    let galaxyBulge: THREE.Sprite | undefined;
    let bhField: THREE.Mesh | undefined;
    let jets: THREE.Group | undefined;
    let cometComa: THREE.Mesh | undefined;
    let ionTail: THREE.Mesh | undefined;
    let dustTail: THREE.Mesh | undefined;

    if (isBlackHole) {
      // Invisible raycast hit proxy (radius ~1.4x visual horizon) so clicking works accurately without huge sphere capture
      mesh = new THREE.Mesh(
        this.sharedLowSphereGeo,
        new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      );
      const bhScale = body.subtype === "quasar" ? 7.2 : 5.6;
      bhField = new THREE.Mesh(
        this.sharedMedSphereGeo,
        new THREE.ShaderMaterial({
          vertexShader: BLACK_HOLE_RAYMARCH_VERT,
          fragmentShader: BLACK_HOLE_RAYMARCH_FRAG,
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uCamLocal: { value: new THREE.Vector3(0, 0, 2) },
            uTime: { value: 0 },
            uInnerColor: {
              value: new THREE.Color(body.isGalaxyCore ? "#fef3c7" : body.subtype === "quasar" ? "#e0f2fe" : "#ffe8b6"),
            },
            uOuterColor: {
              value: new THREE.Color(body.subtype === "quasar" ? "#a855f7" : body.isGalaxyCore ? "#f59e0b" : "#f97316"),
            },
            uIntensity: { value: body.subtype === "quasar" ? 1.38 : body.isGalaxyCore ? 1.16 : 1.08 },
            uDiskTilt: { value: body.isGalaxyCore ? 0.24 : 0.14 },
            uSteps: { value: 52 },
          },
        }),
      );
      bhField.scale.setScalar(bhScale);
      bhField.renderOrder = 5;
      group.add(bhField);

      if (body.isGalaxyCore) {
        galaxyBulge = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.getRadialGlowTexture(body.colorHex || "#fde68a"),
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        galaxyBulge.scale.setScalar(18);
        group.add(galaxyBulge);
      }

      if (body.subtype === "quasar") {
        jets = this.createVolumetricPolarJets("#c084fc", 15, 0.9, 0.85);
        group.add(jets);
      }
    } else if (isWormhole) {
      mesh = new THREE.Mesh(
        this.sharedMedSphereGeo,
        new THREE.ShaderMaterial({
          vertexShader: PLANET_VERT,
          fragmentShader: WORMHOLE_FRAG,
          transparent: true,
          uniforms: {
            uTime: { value: 0 },
            uOblateness: { value: 0 },
            uColorA: { value: new THREE.Color("#00c3f5") },
            uColorB: { value: new THREE.Color("#9333ea") },
          },
        }),
      );
    } else if (isStar || body.subtype === "pulsar" || body.subtype === "magnetar" || body.subtype === "white_dwarf") {
      mesh = new THREE.Mesh(
        this.sharedHighSphereGeo,
        new THREE.ShaderMaterial({
          vertexShader: STAR_VERT,
          fragmentShader: STAR_FRAG,
          uniforms: {
            uStarColor: { value: new THREE.Color(body.colorHex) },
            uStarTempK: { value: body.temperatureK },
            uStarBrightness: { value: 1.0 },
            uSurfaceDetail: { value: 1.0 },
            uTime: { value: 0 },
            uDysonDim: { value: 1 },
            uSpectralMode: { value: 0 },
          },
        }),
      );
      coronaShell = new THREE.Mesh(
        this.sharedAtmoGeo,
        new THREE.ShaderMaterial({
          vertexShader: STAR_CORONA_VERT,
          fragmentShader: STAR_CORONA_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uStarColor: { value: new THREE.Color(body.colorHex) },
            uStarTempK: { value: body.temperatureK },
            uStarBrightness: { value: 1.0 },
            uTime: { value: 0 },
            uDysonDim: { value: 1.0 },
          },
        }),
      );
      coronaShell.scale.setScalar(1.13);
      spinGroup.add(coronaShell);

      // Procedural animated coronal helmet streamers + subtle flare billboard
      coronaQuad = new THREE.Mesh(
        this.sharedQuadGeo,
        new THREE.ShaderMaterial({
          vertexShader: SIMPLE_QUAD_VERT,
          fragmentShader: STAR_HALO_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uColor: { value: new THREE.Color(body.colorHex) },
            uTime: { value: 0 },
            uOpacity: { value: 0.62 },
          },
        }),
      );
      coronaQuad.scale.setScalar(5.0);
      group.add(coronaQuad);

      if (body.subtype === "pulsar" || body.subtype === "magnetar") {
        jets = this.createVolumetricPolarJets("#00e5ff", 10, 0.55, 0.8);
        jets.rotation.z = 0.45;
        group.add(jets);
      }
    } else {
      surfaceRgba = new Uint8Array(GRID_WIDTH * GRID_HEIGHT * 4);
      surfaceTex = new THREE.DataTexture(surfaceRgba, GRID_WIDTH, GRID_HEIGHT, THREE.RGBAFormat);
      surfaceTex.flipY = true;
      surfaceTex.wrapS = THREE.RepeatWrapping;
      surfaceTex.magFilter = THREE.LinearFilter;
      surfaceTex.minFilter = THREE.LinearFilter;
      surfaceTex.needsUpdate = true;

      dataRgba = new Uint8Array(GRID_WIDTH * GRID_HEIGHT * 4);
      dataTex = new THREE.DataTexture(dataRgba, GRID_WIDTH, GRID_HEIGHT, THREE.RGBAFormat);
      dataTex.flipY = true;
      dataTex.wrapS = THREE.RepeatWrapping;
      dataTex.magFilter = THREE.LinearFilter;
      dataTex.minFilter = THREE.LinearFilter;
      dataTex.needsUpdate = true;

      const pMat = new THREE.ShaderMaterial({
        vertexShader: PLANET_VERT,
        fragmentShader: PLANET_FRAG,
        uniforms: {
          uSurfaceMap: { value: surfaceTex },
          uDataMap: { value: dataTex },
          uHeroMap: { value: surfaceTex },
          uHeroDataMap: { value: dataTex },
          uUseHero: { value: 0 },
          uStarPositions: { value: this._starPosVecs },
          uStarColors: { value: this._starColVecs },
          uStarRadii: { value: this._starRadii },
          uStarFluxes: { value: [1, 0, 0, 0] },
          uStarCount: { value: 0 },
          uOccluders: { value: [new THREE.Vector4(), new THREE.Vector4()] },
          uOccluderCount: { value: 0 },
          uEclipseEnabled: { value: 1 },
          uRingParams: { value: new THREE.Vector4(0, 0, 0.59, 0) },
          uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
          uPlanetPosWorld: { value: new THREE.Vector3() },
          uRingStyle: { value: 0 },
          uAtmColor: { value: new THREE.Color(this.getDefaultAtmoColor(body)) },
          uAtmDensity: { value: Math.min(1.1, Math.log10(1 + body.climate.surfacePressurePa / 4000) * 0.45) },
          uImpactGlow: { value: body.impactGlow },
          uCityIntensity: { value: body.civilization.cityLightIntensity },
          uShowCityLights: { value: 1 },
          uCutawayEnabled: { value: 0 },
          uCutawayAngle: { value: 1.9 },
          uIronFrac: { value: body.composition.iron },
          uWaterFrac: { value: body.composition.water },
          uTempMeanK: { value: body.climate.meanTempK },
          uWaterPresence: { value: Math.max(body.climate.oceanCoverage, body.composition.water) },
          uTime: { value: 0 },
          uSpectralMode: { value: 0 },
          uExposureBoost: { value: 1 },
          uAmbientLight: { value: 0.07 },
          uSurfaceDetail: { value: 1.0 },
          uRoughness: { value: 0.72 },
          uIsGasGiant: { value: body.subtype === "gas_giant" || body.subtype === "ice_giant" ? 1 : 0 },
          uCloudCoverage: { value: body.climate.cloudCoverage },
          uCloudAngle: { value: 0 },
          uHasDynamo: { value: body.climate.dynamoActive ? 1 : 0 },
          uShowAuroras: { value: 1 },
          uBumpStrength: { value: body.subtype === "gas_giant" || body.subtype === "ice_giant" ? 0.0 : 3.2 },
          uSeismicPhase: { value: 0 },
          uImpactLocalDir: { value: new THREE.Vector3(1, 0, 0) },
          uSeismicOrigin: { value: new THREE.Vector3(1, 0, 0) },
          uBouncePos: { value: new THREE.Vector3() },
          uBounceColor: { value: new THREE.Color("#60a5fa") },
          uBounceIntensity: { value: 0 },
          uQuality: { value: 1.0 },
          uOblateness: { value: body.oblateness },
        },
      });
      const baseGeo = isComet || isIrregAsteroid ? this.sharedAsteroidGeo : this.sharedMedSphereGeo;
      mesh = new THREE.Mesh(baseGeo, pMat);

      if (isComet) {
        cometComa = new THREE.Mesh(
          this.sharedQuadGeo,
          new THREE.ShaderMaterial({
            vertexShader: SIMPLE_QUAD_VERT,
            fragmentShader: COMET_COMA_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: {
              uTime: { value: 0 },
              uActivity: { value: 0.85 },
              uColor: { value: new THREE.Color("#5eead4") },
            },
          }),
        );
        group.add(cometComa);

        ionTail = new THREE.Mesh(
          this.sharedTailGeo,
          new THREE.ShaderMaterial({
            vertexShader: COMET_TAIL_VERT,
            fragmentShader: COMET_TAIL_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            uniforms: {
              uTime: { value: 0 },
              uActivity: { value: 0.9 },
              uMode: { value: 0.0 },
            },
          }),
        );
        group.add(ionTail);

        dustTail = new THREE.Mesh(
          this.sharedTailGeo,
          new THREE.ShaderMaterial({
            vertexShader: COMET_TAIL_VERT,
            fragmentShader: COMET_TAIL_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            uniforms: {
              uTime: { value: 0 },
              uActivity: { value: 0.9 },
              uMode: { value: 1.0 },
            },
          }),
        );
        group.add(dustTail);
      }

      if (!isComet && !isIrregAsteroid && body.climate.cloudCoverage > 0.08 && body.subtype !== "gas_giant" && body.subtype !== "ice_giant") {
        clouds = this.createCloudMesh(body);
        spinGroup.add(clouds);
      }

      if (!isComet && !isIrregAsteroid && (body.climate.surfacePressurePa > 200 || body.subtype === "gas_giant" || body.subtype === "ice_giant")) {
        atmosphere = this.createAtmoMesh(body);
        spinGroup.add(atmosphere);
      }
    }

    spinGroup.add(mesh);

    let rings: THREE.Mesh | undefined;
    if (body.rings) {
      rings = this.createRingMesh(body);
      spinGroup.add(rings);
    }

    this.scene.add(group);
    return {
      group,
      spinGroup,
      mesh,
      clouds,
      atmosphere,
      coronaQuad,
      coronaShell,
      galaxyBulge,
      bhField,
      rings,
      jets,
      cometComa,
      ionTail,
      dustTail,
      surfaceTex,
      surfaceRgba,
      dataTex,
      dataRgba,
      lastTextureTick: -10,
      lastHeatmapKey: "",
      lastSeed: -1,
      lastRingSig: this.getRingSignature(body),
      lastVisR: Math.max(1e-7, body.radiusM * this.worldScale),
      lastVisualArchetype: this.getVisualArchetype(body),
      occVecs: [new THREE.Vector4(), new THREE.Vector4()],
      starFluxes: [1, 0, 0, 0],
    };
  }

  private getVisualArchetype(body: CelestialBody): string {
    if (body.subtype === "black_hole" || body.subtype === "micro_bh" || body.subtype === "quasar") {
      return `bh:${body.subtype === "quasar" ? "q" : "b"}`;
    }
    if (body.subtype === "wormhole") return "wormhole";
    if (body.subtype === "comet") return "comet";
    if (body.subtype === "irregular_asteroid") return "asteroid";
    if (
      body.category === "star" ||
      body.subtype === "thorne_zytkow" ||
      body.subtype === "pulsar" ||
      body.subtype === "magnetar" ||
      body.subtype === "white_dwarf"
    ) {
      return `star:${body.subtype === "pulsar" || body.subtype === "magnetar" ? "psr" : "std"}`;
    }
    return "planet";
  }

  private getRingStyleCode(style: NonNullable<CelestialBody["rings"]>["style"]): number {
    if (style === "uranus") return 1;
    if (style === "jupiter") return 2;
    if (style === "neptune") return 3;
    return 0;
  }

  private createRingMesh(body: CelestialBody): THREE.Mesh {
    const rSpec = body.rings!;
    const innerNorm = Math.max(1.12, rSpec.innerRadiusM / Math.max(1, body.radiusM));
    const outerNorm = Math.max(innerNorm + 0.3, rSpec.outerRadiusM / Math.max(1, body.radiusM));
    const geo = new THREE.RingGeometry(innerNorm, outerNorm, 128, 1);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: PLANET_RING_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uRingColor: { value: new THREE.Color(rSpec.colorHex) },
        uOpacity: { value: rSpec.opacity },
        uInnerNorm: { value: innerNorm },
        uOuterNorm: { value: outerNorm },
        uGap1: { value: rSpec.gaps?.[0] ?? 0.59 },
        uGap2: { value: rSpec.gaps?.[1] ?? 0.85 },
        uTime: { value: 0 },
        uRingStyle: { value: this.getRingStyleCode(rSpec.style) },
        uPlanetOblateness: { value: body.oblateness },
        uPlanetAxis: { value: new THREE.Vector3(0, 1, 0) },
        uPlanetPosWorld: { value: new THREE.Vector3() },
        uPlanetRadiusWorld: { value: 1 },
        uStarPosWorld: { value: new THREE.Vector3() },
        uStarRadiusWorld: { value: 0.7 },
      },
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.z = (rSpec.tiltDeg * Math.PI) / 180;
    return m;
  }

  private updateConstellations(view: ViewSettings): void {
    if (view.constellationCulture === this.lastConstellationCulture) return;
    this.lastConstellationCulture = view.constellationCulture;
    if (this.constellationLines) {
      this.scene.remove(this.constellationLines);
      this.constellationLines.geometry.dispose();
      this.constellationLines = null;
    }
    if (view.constellationCulture === "none") return;
    const set = CULTURAL_CONSTELLATIONS[view.constellationCulture];
    if (!set) return;

    const pts: number[] = [];
    const R = 1.35e6;
    const raDecToVec = (raDeg: number, decDeg: number): [number, number, number] => {
      const ra = (raDeg * Math.PI) / 180;
      const dec = (decDeg * Math.PI) / 180;
      return [R * Math.cos(dec) * Math.cos(ra), R * Math.sin(dec), R * Math.cos(dec) * Math.sin(ra)];
    };
    for (const c of set.constellations) {
      for (const [a, b] of c.segments) {
        pts.push(...raDecToVec(a[0], a[1]), ...raDecToVec(b[0], b[1]));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    this.constellationLines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: "#6366f1", transparent: true, opacity: 0.34 }),
    );
    this.scene.add(this.constellationLines);
  }

  private getPooledScenePos(idx: number, pos64: Vec3): THREE.Vector3 {
    while (this._posPool.length <= idx) this._posPool.push(new THREE.Vector3());
    return this.toSceneVecInto(pos64, this._posPool[idx]);
  }

  public renderFrame(
    engine: UniverseEngine,
    view: ViewSettings,
    selectedBodyId: string | null,
    realTimeSec: number,
    realDtSec = 0.016,
  ): void {
    const t0 = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, realDtSec));
    const bodies = engine.bodies;

    this.applyAdaptiveLod(view, dt * 1000, realTimeSec);
    const lodQuality = this.effectiveLod === "high" ? 1.5 : this.effectiveLod === "balanced" ? 1.0 : 0.5;
    const bhSteps = this.effectiveLod === "high" ? 64 : this.effectiveLod === "balanced" ? 52 : 40;

    // Pump progressive 1024x512 hero texture upgrades (non-blocking 4.5ms slice per frame)
    const prioBody = selectedBodyId ? bodies.find((b) => b.id === selectedBodyId && b.alive) : null;
    if (prioBody?.visualProfile && hasHeroTextureProfile(prioBody.visualProfile)) {
      prioritizeHeroTexture(prioBody.visualProfile, prioBody.textureSeed);
    }
    pumpHeroTextureQueue(this.effectiveLod === "lite" ? 2.5 : 4.5);

    const focusBody =
      this.focusBodyId === "__barycenter__"
        ? null
        : (this.focusBodyId ? bodies.find((b) => b.id === this.focusBodyId && b.alive) : null) ??
          bodies.find((b) => b.alive);

    if (this.focusBodyId === "__barycenter__" && view.cameraMode !== "surface" && view.cameraMode !== "cockpit") {
      const bary = computeBarycenter(bodies);
      this.floatingOrigin64 = [...bary.pos];
    } else if (focusBody && view.cameraMode !== "surface" && view.cameraMode !== "cockpit") {
      this.floatingOrigin64 = [...focusBody.pos];
    }

    const targetBody =
      (selectedBodyId ? bodies.find((b) => b.id === selectedBodyId && b.alive) : null) ?? focusBody;

    const focusVisR = focusBody ? this.computeVisualRadius(focusBody, bodies, view) : 0.01;
    this.controls.minDistance = Math.max(1e-6, focusVisR * 1.32);

    // Frame-rate-independent smooth camera focus transition
    if (this.cameraAnimTargetPos && this.cameraAnimLookAt) {
      const k = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(this.cameraAnimTargetPos, k);
      this.controls.target.lerp(this.cameraAnimLookAt, k);
      if (this.camera.position.distanceTo(this.cameraAnimTargetPos) < Math.max(1e-5, focusVisR * 0.08)) {
        this.cameraAnimTargetPos = null;
        this.cameraAnimLookAt = null;
      }
    }

    this.skyDomeMesh.position.copy(this.camera.position);
    const skyMat = this.skyDomeMesh.material as THREE.ShaderMaterial;
    if (skyMat.uniforms?.uBrightness) skyMat.uniforms.uBrightness.value = view.starfieldBrightness ?? 1.0;

    this.starfieldPoints.position.copy(this.camera.position);
    const starfieldMat = this.starfieldPoints.material as THREE.ShaderMaterial;
    if (starfieldMat.uniforms?.uBrightness) starfieldMat.uniforms.uBrightness.value = view.starfieldBrightness ?? 1.0;
    if (starfieldMat.uniforms?.uTime) starfieldMat.uniforms.uTime.value = realTimeSec;

    const debrisMat = this.debrisPoints.material as THREE.ShaderMaterial;
    if (debrisMat.uniforms?.uPointSize) {
      const camSpan = Math.max(0.05, this.camera.position.distanceTo(this.controls.target));
      debrisMat.uniforms.uPointSize.value = Math.max(8, Math.min(720, camSpan * 1.35));
    }

    this.surfaceSkyMesh.visible = false;
    if (view.cameraMode === "surface" && targetBody) {
      this.controls.enabled = false;
      this.floatingOrigin64 = [...targetBody.pos];
      const visR = this.computeVisualRadius(targetBody, bodies, view);
      if (this.keysPressed.has("KeyW") || this.keysPressed.has("ArrowUp")) this.surfaceLatRad = Math.min(1.45, this.surfaceLatRad + 0.015);
      if (this.keysPressed.has("KeyS") || this.keysPressed.has("ArrowDown")) this.surfaceLatRad = Math.max(-1.45, this.surfaceLatRad - 0.015);
      if (this.keysPressed.has("KeyA") || this.keysPressed.has("ArrowLeft")) this.surfaceLonRad -= 0.02;
      if (this.keysPressed.has("KeyD") || this.keysPressed.has("ArrowRight")) this.surfaceLonRad += 0.02;

      const normal = this._v1.set(
        Math.cos(this.surfaceLatRad) * Math.cos(this.surfaceLonRad),
        Math.sin(this.surfaceLatRad),
        Math.cos(this.surfaceLatRad) * Math.sin(this.surfaceLonRad),
      ).normalize();
      this.camera.position.copy(normal).multiplyScalar(visR * 1.08);
      const tangent = this._v2.set(-Math.sin(this.surfaceLonRad), 0.14, Math.cos(this.surfaceLonRad)).normalize();
      this.camera.up.copy(normal);
      this.camera.lookAt(this._v3.copy(this.camera.position).add(tangent));

      if (targetBody.climate.surfacePressurePa > 1000) {
        this.surfaceSkyMesh.visible = true;
        this.surfaceSkyMesh.position.copy(this.camera.position);
        const sm = this.surfaceSkyMesh.material as THREE.MeshBasicMaterial;
        sm.color.set(targetBody.composition.co2 > 0.3 ? "#d97746" : "#2b6cb0");
        sm.opacity = Math.min(0.6, Math.log10(1 + targetBody.climate.surfacePressurePa / 5000) * 0.25);
      }
    } else if (view.cameraMode === "cockpit" && targetBody) {
      this.controls.enabled = false;
      this.floatingOrigin64 = [...targetBody.pos];
      const visR = this.computeVisualRadius(targetBody, bodies, view);
      const speed = 0.04;
      const forward = this._v1.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      if (this.keysPressed.has("KeyW")) {
        if (targetBody.propulsion) {
          targetBody.propulsion.throttle = 0.85;
          targetBody.propulsion.heading = [forward.x, forward.y, forward.z];
        } else {
          targetBody.vel[0] += forward.x * 2500;
          targetBody.vel[1] += forward.y * 2500;
          targetBody.vel[2] += forward.z * 2500;
        }
      } else if (targetBody.propulsion) {
        targetBody.propulsion.throttle = 0;
      }
      if (this.keysPressed.has("KeyA")) this.camera.rotateY(speed * 0.6);
      if (this.keysPressed.has("KeyD")) this.camera.rotateY(-speed * 0.6);
      if (this.keysPressed.has("KeyQ")) this.camera.rotateX(speed * 0.4);
      if (this.keysPressed.has("KeyE")) this.camera.rotateX(-speed * 0.4);
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(forward).multiplyScalar(-visR * 3.5).add(this._v2.set(0, visR * 1.1, 0));
    } else {
      this.controls.enabled = true;
      this.camera.up.set(0, 1, 0);
      if (view.cameraMode === "cinematic" && targetBody) {
        this.cinematicAngle += dt * 0.26;
        const targetR = this.computeVisualRadius(targetBody, bodies, view);
        const orbitDist =
          targetBody.subtype === "black_hole" || targetBody.subtype === "quasar"
            ? Math.max(0.08, targetR * 11.2)
            : Math.max(0.06, targetR * 4.8) * (1.0 + 0.16 * Math.sin(this.cinematicAngle * 0.65));
        this.controls.target.set(0, 0, 0);
        this.camera.position.set(
          Math.cos(this.cinematicAngle) * orbitDist,
          orbitDist * (0.28 + 0.18 * Math.sin(this.cinematicAngle * 0.5)),
          Math.sin(this.cinematicAngle) * orbitDist,
        );
      }
      this.controls.update();
    }

    // Apply decaying camera micro-shake on impacts/supernovae
    let didShake = false;
    if (this.shakeIntensity > 0.004) {
      const span = Math.max(0.02, this.camera.position.distanceTo(this.controls.target));
      const amp = span * 0.022 * this.shakeIntensity;
      this._shakeOffset.set(
        (Math.random() - 0.5) * amp,
        (Math.random() - 0.5) * amp,
        (Math.random() - 0.5) * amp,
      );
      this.camera.position.add(this._shakeOffset);
      this.shakeIntensity *= Math.exp(-5.2 * dt);
      didShake = true;
    } else {
      this.shakeIntensity = 0;
    }

    // Collect top 4 luminous stars (zero allocation)
    const stars = bodies
      .filter((b) => b.alive && (b.luminosityW > 0 || b.customLightEmitter))
      .sort((a, b) => b.luminosityW - a.luminosityW)
      .slice(0, 4);

    for (let i = 0; i < stars.length; i++) {
      this.toSceneVecInto(stars[i].pos, this._starPosVecs[i]);
      this._starRadii[i] = this.computeVisualRadius(stars[i], bodies, view);
      if (stars[i].customLightEmitter) {
        this._starColVecs[i].set(stars[i].colorHex);
      } else {
        const [r, g, b] = kelvinToRgb(stars[i].temperatureK || 5772);
        this._starColVecs[i].setRGB(r, g, b);
      }
    }

    this._visRMap.clear();
    this._scenePosMap.clear();
    let poolIdx = 0;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      this._visRMap.set(b.id, this.computeVisualRadius(b, bodies, view));
      this._scenePosMap.set(b.id, this.getPooledScenePos(poolIdx++, b.pos));
    }

    const spectralCode =
      view.spectralBand === "visible"
        ? 0
        : view.spectralBand === "infrared"
          ? 1
          : view.spectralBand === "ultraviolet"
            ? 2
            : view.spectralBand === "xray"
              ? 3
              : view.spectralBand === "gamma"
                ? 4
                : view.spectralBand === "radio"
                  ? 5
                  : 6;

    const sceneBrightness = view.sceneBrightness ?? 1.08;
    const ambientLight = view.ambientLight ?? 0.07;
    const starBrightness = view.starBrightness ?? 1.0;
    const surfaceDetail = view.surfaceDetail ?? 1.0;
    const exposureModeMult = view.exposureMode === "human" ? 0.9 : view.exposureMode === "auto" ? 1.15 : 1.04;
    this.renderer.toneMappingExposure = Math.max(0.3, Math.min(2.6, sceneBrightness * exposureModeMult));
    const exposureBoost =
      Math.max(0.45, Math.min(2.2, 0.95 + (sceneBrightness - 1.0) * 0.45)) *
      (view.exposureMode === "human" ? 0.94 : view.exposureMode === "auto" ? 1.1 : 1.02);

    const heatmapKey = `${view.heatmapMode}:${view.spectralBand}`;
    const aliveIds = new Set<string>();
    this.selectionRing.visible = false;

    const fovRad = (this.camera.fov * Math.PI) / 180;
    const viewH = Math.max(1, this.activeHeight);

    let closestRingBody: CelestialBody | null = null;
    let closestRingRatio = Infinity;
    let closestRingVisR = 1;

    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (!body.alive) continue;
      aliveIds.add(body.id);

      const archetype = this.getVisualArchetype(body);
      let rec = this.bodyRecords.get(body.id);
      if (rec && rec.lastVisualArchetype !== archetype) {
        this.disposeBodyRecord(rec);
        this.bodyRecords.delete(body.id);
        rec = undefined;
      }
      if (!rec) {
        rec = this.createBodyRecord(body);
        this.bodyRecords.set(body.id, rec);
      }

      const scenePos = this._scenePosMap.get(body.id)!;
      const visR = this._visRMap.get(body.id)!;
      rec.lastVisR = visR;
      rec.group.position.copy(scenePos);
      rec.mesh.rotation.y = body.rotAngleRad;
      // Rotate ONLY axial-tilt children via spinGroup so comet tails, BH lensing & star flares stay unrotated in world space!
      rec.spinGroup.rotation.z = (body.axialTiltDeg * Math.PI) / 180;

      const isNonPlanet =
        body.category === "star" ||
        body.subtype === "black_hole" ||
        body.subtype === "micro_bh" ||
        body.subtype === "quasar" ||
        body.subtype === "wormhole" ||
        body.subtype === "pulsar" ||
        body.subtype === "magnetar" ||
        body.subtype === "white_dwarf";
      const isGas = body.subtype === "gas_giant" || body.subtype === "ice_giant";
      const isComet = body.subtype === "comet";
      const isIrregAsteroid = body.subtype === "irregular_asteroid";

      // Distance-based geometry LOD switching for planets/stars
      const camDist = this.camera.position.distanceTo(scenePos);
      const pxRadius = (visR / Math.max(1e-6, (2 * Math.max(1e-6, camDist) * Math.tan(fovRad * 0.5)) / viewH));
      if (!isComet && !isIrregAsteroid && body.subtype !== "black_hole" && body.subtype !== "micro_bh" && body.subtype !== "quasar") {
        const wantGeo =
          pxRadius > 65 && this.effectiveLod !== "lite"
            ? this.sharedHighSphereGeo
            : pxRadius > 14
              ? this.sharedMedSphereGeo
              : this.sharedLowSphereGeo;
        if (rec.mesh.geometry !== wantGeo) rec.mesh.geometry = wantGeo;
      }

      // Roche-Limit Tidal Elongation Stretch!
      const parent = findDominantParent(body, bodies);
      if (!isNonPlanet && body.tidalStress > 0.35 && parent) {
        const stretch = 1 + Math.min(0.42, (body.tidalStress - 0.35) * 0.65);
        const squeeze = 1 / Math.sqrt(stretch);
        const pPos = this._scenePosMap.get(parent.id);
        if (pPos) {
          this._v1.subVectors(pPos, scenePos).normalize();
          rec.mesh.scale.set(
            visR * (squeeze + (stretch - squeeze) * Math.abs(this._v1.x)),
            visR * (squeeze + (stretch - squeeze) * Math.abs(this._v1.y)),
            visR * (squeeze + (stretch - squeeze) * Math.abs(this._v1.z)),
          );
        } else {
          rec.mesh.scale.setScalar(visR);
        }
      } else if (body.subtype === "black_hole" || body.subtype === "micro_bh" || body.subtype === "quasar") {
        rec.mesh.scale.setScalar(visR * 1.45);
      } else {
        rec.mesh.scale.setScalar(visR);
      }

      if (body.id === selectedBodyId) {
        this.selectionRing.visible = true;
        this.selectionRing.position.copy(scenePos);
        this.selectionRing.scale.setScalar(visR * 1.15);
      }

      // Raymarched 3D Black Hole Update (always updateMatrixWorld so uCamLocal is never 1 frame stale!)
      if (rec.bhField) {
        const bhScale = body.subtype === "quasar" ? 7.2 : 5.6;
        rec.bhField.scale.setScalar(visR * bhScale);
        rec.group.updateMatrixWorld(true);
        this._v1.copy(this.camera.position);
        rec.bhField.worldToLocal(this._v1);
        const bMat = rec.bhField.material as THREE.ShaderMaterial;
        bMat.uniforms.uCamLocal.value.copy(this._v1);
        bMat.uniforms.uTime.value = realTimeSec;
        bMat.uniforms.uSteps.value = bhSteps;
      }

      // Dynamic Comet Coma + Anti-Solar Ion Tail + Curved Dust Tail (AU-aware visibility from overview AND close-up)
      if (isComet && rec.cometComa && rec.ionTail && rec.dustTail) {
        const star = stars[0];
        let activity = 0.78;
        this._v1.set(1, 0, 0);
        if (star) {
          const dStar = Math.hypot(body.pos[0] - star.pos[0], body.pos[1] - star.pos[1], body.pos[2] - star.pos[2]);
          activity = Math.max(0.12, Math.min(1.45, Math.pow((2.8 * AU_M) / Math.max(dStar, 0.1 * AU_M), 1.25)));
          this._v1.set(body.pos[0] - star.pos[0], body.pos[1] - star.pos[1], body.pos[2] - star.pos[2]).normalize();
        }
        const camSpanNow = Math.max(0.05, this.camera.position.distanceTo(this.controls.target));
        const comaSz = Math.max(visR * (3.8 + activity * 4.2), Math.min(camSpanNow * 0.032, visR * 20));
        rec.cometComa.quaternion.copy(this.camera.quaternion);
        rec.cometComa.scale.setScalar(comaSz);
        const comaMat = rec.cometComa.material as THREE.ShaderMaterial;
        comaMat.uniforms.uTime.value = realTimeSec;
        comaMat.uniforms.uActivity.value = activity;

        // Ion tail strictly anti-solar
        const tailWorldBase =
          Math.max(visR * 22, Math.min(0.28 * AU_M * this.worldScale, camSpanNow * 0.14)) * (0.45 + 0.55 * activity);
        const ionWidth = Math.max(visR * (2.8 + activity * 1.4), tailWorldBase * 0.085);
        rec.ionTail.quaternion.setFromUnitVectors(this._negY, this._v1);
        rec.ionTail.scale.set(ionWidth, tailWorldBase, ionWidth);
        const ionMat = rec.ionTail.material as THREE.ShaderMaterial;
        ionMat.uniforms.uTime.value = realTimeSec;
        ionMat.uniforms.uActivity.value = activity;

        // Dust tail curves between anti-solar vector and negative velocity vector
        const vMag = Math.hypot(body.vel[0], body.vel[1], body.vel[2]);
        if (vMag > 1) {
          this._v2.set(-body.vel[0] / vMag, -body.vel[1] / vMag, -body.vel[2] / vMag);
          this._v3.copy(this._v1).multiplyScalar(0.64).addScaledVector(this._v2, 0.36).normalize();
        } else {
          this._v3.copy(this._v1);
        }
        const dustLen = tailWorldBase * 0.76;
        const dustWidth = ionWidth * 1.65;
        rec.dustTail.quaternion.setFromUnitVectors(this._negY, this._v3);
        rec.dustTail.scale.set(dustWidth, dustLen, dustWidth);
        const dustMat = rec.dustTail.material as THREE.ShaderMaterial;
        dustMat.uniforms.uTime.value = realTimeSec;
        dustMat.uniforms.uActivity.value = activity;
      }

      // Dynamic 3D cloud deck sync
      const wantsClouds = !isNonPlanet && !isGas && !isComet && !isIrregAsteroid && body.climate.cloudCoverage > 0.08;
      if (wantsClouds && !rec.clouds) {
        rec.clouds = this.createCloudMesh(body);
        rec.spinGroup.add(rec.clouds);
      } else if (!wantsClouds && rec.clouds) {
        rec.spinGroup.remove(rec.clouds);
        (rec.clouds.material as THREE.Material).dispose();
        rec.clouds = undefined;
      }
      if (rec.clouds) {
        rec.clouds.scale.setScalar(visR);
        rec.clouds.rotation.y =
          body.visualProfile === "venus" ? body.rotAngleRad * 1.35 + realTimeSec * 0.03 : body.rotAngleRad * 1.04;
        const cMat = rec.clouds.material as THREE.ShaderMaterial;
        cMat.uniforms.uStarCount.value = stars.length;
        cMat.uniforms.uCloudOpacity.value =
          body.visualProfile === "earth"
            ? Math.min(0.88, body.climate.cloudCoverage * 1.45)
            : body.climate.cloudCoverage * 0.78;
        cMat.uniforms.uTime.value = realTimeSec;
        if (cMat.uniforms.uAmbientLight) cMat.uniforms.uAmbientLight.value = ambientLight;
        if (cMat.uniforms.uExposureBoost) cMat.uniforms.uExposureBoost.value = exposureBoost;
      }

      // Dynamic 3D Rayleigh + Mie atmospheric scattering shell sync
      const wantsAtmo = !isNonPlanet && !isComet && !isIrregAsteroid && (body.climate.surfacePressurePa > 200 || isGas);
      if (wantsAtmo && !rec.atmosphere) {
        rec.atmosphere = this.createAtmoMesh(body);
        rec.spinGroup.add(rec.atmosphere);
      } else if (!wantsAtmo && rec.atmosphere) {
        rec.spinGroup.remove(rec.atmosphere);
        (rec.atmosphere.material as THREE.Material).dispose();
        rec.atmosphere = undefined;
      }
      if (rec.atmosphere) {
        rec.atmosphere.scale.setScalar(visR);
        const aMat = rec.atmosphere.material as THREE.ShaderMaterial;
        aMat.uniforms.uStarCount.value = stars.length;
        aMat.uniforms.uAtmColor.value.set(this.getDefaultAtmoColor(body));
        aMat.uniforms.uAtmDensity.value = isGas ? 0.85 : Math.min(1.1, Math.log10(1 + body.climate.surfacePressurePa / 4000) * 0.45);
        aMat.uniforms.uOblateness.value = body.oblateness;
        if (aMat.uniforms.uExposureBoost) aMat.uniforms.uExposureBoost.value = exposureBoost;
      }

      // Sync planetary rings dynamically
      const ringSig = this.getRingSignature(body);
      if (body.rings && (!rec.rings || rec.lastRingSig !== ringSig)) {
        if (rec.rings) {
          rec.spinGroup.remove(rec.rings);
          rec.rings.geometry.dispose();
          (rec.rings.material as THREE.Material).dispose();
        }
        rec.rings = this.createRingMesh(body);
        rec.lastRingSig = ringSig;
        rec.spinGroup.add(rec.rings);
      } else if (!body.rings && rec.rings) {
        rec.spinGroup.remove(rec.rings);
        rec.rings.geometry.dispose();
        (rec.rings.material as THREE.Material).dispose();
        rec.rings = undefined;
        rec.lastRingSig = "";
      }
      if (rec.rings && body.rings) {
        rec.rings.scale.setScalar(visR);
        const rMat = rec.rings.material as THREE.ShaderMaterial;
        rMat.uniforms.uTime.value = realTimeSec;
        rMat.uniforms.uRingStyle.value = this.getRingStyleCode(body.rings.style);
        rMat.uniforms.uPlanetOblateness.value = body.oblateness;
        const tiltRad = (body.axialTiltDeg * Math.PI) / 180;
        rMat.uniforms.uPlanetAxis.value.set(-Math.sin(tiltRad), Math.cos(tiltRad), 0);
        rMat.uniforms.uPlanetPosWorld.value.copy(scenePos);
        rMat.uniforms.uPlanetRadiusWorld.value = visR;
        if (stars.length > 0) {
          rMat.uniforms.uStarPosWorld.value.copy(this._starPosVecs[0]);
          rMat.uniforms.uStarRadiusWorld.value = this._starRadii[0];
        }
        const outerNorm = Math.max(1.4, body.rings.outerRadiusM / Math.max(1, body.radiusM));
        const ratio = camDist / Math.max(1e-6, visR * outerNorm);
        if (ratio < 12 && ratio < closestRingRatio) {
          closestRingRatio = ratio;
          closestRingBody = body;
          closestRingVisR = visR;
        }
      }

      // Instanced 3D Dyson Swarm (320 gold hexagonal collectors in 6 inclined harmonic rings)
      if (body.megastructure?.kind === "dyson_swarm") {
        if (!rec.dysonSwarm) {
          rec.dysonSwarm = this.createDysonSwarmMesh();
          rec.spinGroup.add(rec.dysonSwarm);
        }
        rec.dysonSwarm.scale.setScalar(visR);
        rec.dysonSwarm.rotation.y = realTimeSec * 0.22;
        rec.dysonSwarm.count = Math.max(24, Math.floor(DYSON_PANEL_COUNT * Math.min(1, Math.max(0.15, body.megastructure.completion))));
      } else if (rec.dysonSwarm) {
        rec.spinGroup.remove(rec.dysonSwarm);
        (rec.dysonSwarm.material as THREE.Material).dispose();
        rec.dysonSwarm = undefined;
      }

      // Ringworld / O'Neill Cylinder megastructure visuals
      if ((body.subtype === "ringworld" || body.subtype === "oneill_cylinder") && !rec.megaMesh) {
        const g =
          body.subtype === "ringworld"
            ? new THREE.TorusGeometry(2.6, 0.14, 12, 72)
            : new THREE.CylinderGeometry(0.42, 0.42, 2.2, 20);
        const m = new THREE.Mesh(
          g,
          new THREE.MeshStandardMaterial({
            color: body.subtype === "ringworld" ? "#67e8f9" : "#cbd5e1",
            emissive: body.subtype === "ringworld" ? "#0e7490" : "#1e293b",
            emissiveIntensity: 0.7,
            metalness: 0.7,
            roughness: 0.35,
          }),
        );
        if (body.subtype === "ringworld") m.rotation.x = Math.PI / 2;
        rec.megaMesh = m;
        rec.spinGroup.add(m);
      }
      if (rec.megaMesh) {
        rec.megaMesh.scale.setScalar(visR);
        rec.megaMesh.rotation.y = realTimeSec * 0.5;
      }

      if (view.showRadioSpheres && body.civilization.active && body.civilization.radioRadiusM > 0) {
        if (!rec.radioSphere) {
          rec.radioSphere = new THREE.Mesh(
            this.sharedLowSphereGeo,
            new THREE.MeshBasicMaterial({ color: "#00e5ff", wireframe: true, transparent: true, opacity: 0.16 }),
          );
          rec.group.add(rec.radioSphere);
        }
        rec.radioSphere.visible = true;
        const rVis = Math.max(visR * 2.4, Math.min(8, (body.civilization.radioRadiusM / LY_M) * 0.04));
        rec.radioSphere.scale.setScalar(rVis);
      } else if (rec.radioSphere) {
        rec.radioSphere.visible = false;
      }

      if (view.showMagneticFields && body.climate.dynamoActive) {
        if (!rec.magneticLines) {
          rec.magneticLines = this.createDipoleLines(body.category === "compact" ? "#c084fc" : "#38bdf8");
          rec.spinGroup.add(rec.magneticLines);
        }
        rec.magneticLines.visible = true;
        rec.magneticLines.scale.setScalar(visR);
      } else if (rec.magneticLines) {
        rec.magneticLines.visible = false;
      }

      if (view.showHillSpheres && parent) {
        if (!rec.hillSphere) {
          rec.hillSphere = new THREE.Mesh(
            this.sharedLowSphereGeo,
            new THREE.MeshBasicMaterial({ color: "#34d399", wireframe: true, transparent: true, opacity: 0.16 }),
          );
          rec.group.add(rec.hillSphere);
        }
        const hR = computeHillSphere(parent, body) * this.worldScale;
        rec.hillSphere.visible = true;
        rec.hillSphere.scale.setScalar(Math.max(visR * 1.3, hR));
      } else if (rec.hillSphere) {
        rec.hillSphere.visible = false;
      }

      if (view.showRocheLimits && (body.category === "planet" || body.category === "star")) {
        if (!rec.rocheSphere) {
          rec.rocheSphere = new THREE.Mesh(
            this.sharedLowSphereGeo,
            new THREE.MeshBasicMaterial({ color: "#f43f5e", wireframe: true, transparent: true, opacity: 0.2 }),
          );
          rec.group.add(rec.rocheSphere);
        }
        const mockMoon = bodies.find((m) => m.alive && m.parentId === body.id) ?? body;
        const rocheVis = computeRocheLimit(body, mockMoon) * this.worldScale;
        rec.rocheSphere.visible = true;
        rec.rocheSphere.scale.setScalar(Math.max(visR * 1.4, rocheVis));
      } else if (rec.rocheSphere) {
        rec.rocheSphere.visible = false;
      }

      // Shaders & dynamic surface textures
      const dysonDim =
        body.megastructure?.kind === "dyson_swarm"
          ? Math.max(0.18, 1 - body.megastructure.completion * 0.72)
          : 1.0;
      const mat = rec.mesh.material;
      if (mat instanceof THREE.ShaderMaterial) {
        if (mat.uniforms.uTime) mat.uniforms.uTime.value = realTimeSec;
        if (mat.uniforms.uSpectralMode) mat.uniforms.uSpectralMode.value = spectralCode;
        if (mat.uniforms.uStarColor) mat.uniforms.uStarColor.value.set(body.colorHex);
        if (mat.uniforms.uStarTempK) mat.uniforms.uStarTempK.value = body.temperatureK;
        if (mat.uniforms.uStarBrightness) mat.uniforms.uStarBrightness.value = starBrightness;
        if (mat.uniforms.uSurfaceDetail) mat.uniforms.uSurfaceDetail.value = surfaceDetail;
        if (mat.uniforms.uDysonDim) mat.uniforms.uDysonDim.value = dysonDim;

        if (mat.uniforms.uSurfaceMap && rec.surfaceTex && rec.surfaceRgba && rec.dataTex && rec.dataRgba) {
          mat.uniforms.uStarCount.value = stars.length;
          mat.uniforms.uEclipseEnabled.value = view.showEclipseShadows ? 1 : 0;
          if (mat.uniforms.uQuality) mat.uniforms.uQuality.value = pxRadius > 26 ? lodQuality : 0.5;

          // Physical inverse-square relative flux weights per star (realistic binary/multi-star lighting!)
          const fluxes = rec.starFluxes!;
          let maxFlux = 1e-12;
          for (let si = 0; si < stars.length; si++) {
            const st = stars[si];
            const d2 =
              Math.pow(body.pos[0] - st.pos[0], 2) +
              Math.pow(body.pos[1] - st.pos[1], 2) +
              Math.pow(body.pos[2] - st.pos[2], 2) +
              st.radiusM * st.radiusM;
            const fl = Math.max(1e-6, st.luminosityW) / Math.max(1, d2);
            fluxes[si] = fl;
            if (fl > maxFlux) maxFlux = fl;
          }
          for (let si = 0; si < 4; si++) {
            fluxes[si] = si < stars.length ? Math.max(0.03, fluxes[si] / maxFlux) : 0;
          }
          mat.uniforms.uStarFluxes.value = fluxes;

          // Collect up to 2 nearest eclipse occluders without allocating
          const occVecs = rec.occVecs!;
          let occCount = 0;
          if (view.showEclipseShadows && stars.length > 0 && pxRadius > 8) {
            let bestD1 = Infinity;
            let bestIdx1 = -1;
            let bestD2 = Infinity;
            let bestIdx2 = -1;
            for (let oi = 0; oi < bodies.length; oi++) {
              const o = bodies[oi];
              if (!o.alive || o.id === body.id || o.category === "star" || o.category === "asteroid" || o.category === "comet") continue;
              const sp = this._scenePosMap.get(o.id);
              if (!sp) continue;
              const d = scenePos.distanceTo(sp);
              if (d < bestD1) {
                bestD2 = bestD1;
                bestIdx2 = bestIdx1;
                bestD1 = d;
                bestIdx1 = oi;
              } else if (d < bestD2) {
                bestD2 = d;
                bestIdx2 = oi;
              }
            }
            if (bestIdx1 >= 0) {
              const o1 = bodies[bestIdx1];
              const sp1 = this._scenePosMap.get(o1.id)!;
              occVecs[0].set(sp1.x, sp1.y, sp1.z, this._visRMap.get(o1.id) ?? 0);
              occCount = 1;
            }
            if (bestIdx2 >= 0) {
              const o2 = bodies[bestIdx2];
              const sp2 = this._scenePosMap.get(o2.id)!;
              occVecs[1].set(sp2.x, sp2.y, sp2.z, this._visRMap.get(o2.id) ?? 0);
              occCount = 2;
            }
          }
          mat.uniforms.uOccluders.value = occVecs;
          mat.uniforms.uOccluderCount.value = occCount;

          // Indirect Planetshine / Earthshine bounce light onto moons
          if (body.category === "moon" && parent && parent.category === "planet" && stars.length > 0) {
            const pScene = this._scenePosMap.get(parent.id);
            const pVisR = this._visRMap.get(parent.id) ?? 0;
            if (pScene && pVisR > 0) {
              const dPM = Math.max(pVisR * 1.1, scenePos.distanceTo(pScene));
              const bounce = Math.min(0.32, (parent.climate.bondAlbedo * 0.9 * (pVisR * pVisR)) / (dPM * dPM * 0.35));
              mat.uniforms.uBouncePos.value.copy(pScene);
              mat.uniforms.uBounceColor.value.set(this.getDefaultAtmoColor(parent));
              mat.uniforms.uBounceIntensity.value = bounce;
            } else {
              mat.uniforms.uBounceIntensity.value = 0;
            }
          } else {
            mat.uniforms.uBounceIntensity.value = 0;
          }

          mat.uniforms.uAtmColor.value.set(this.getDefaultAtmoColor(body));
          mat.uniforms.uAtmDensity.value = Math.min(1.1, Math.log10(1 + body.climate.surfacePressurePa / 4000) * 0.45);
          mat.uniforms.uImpactGlow.value = body.impactGlow;
          mat.uniforms.uCityIntensity.value = body.civilization.cityLightIntensity;
          mat.uniforms.uShowCityLights.value = view.showCityLights ? 1 : 0;
          mat.uniforms.uCutawayEnabled.value = body.cutaway.enabled ? 1 : 0;
          mat.uniforms.uCutawayAngle.value = (body.cutaway.sliceAngleDeg * Math.PI) / 180;
          mat.uniforms.uIronFrac.value = body.composition.iron;
          mat.uniforms.uWaterFrac.value = body.composition.water;
          mat.uniforms.uExposureBoost.value = exposureBoost;
          mat.uniforms.uAmbientLight.value = ambientLight;
          mat.uniforms.uSurfaceDetail.value = surfaceDetail;
          mat.uniforms.uIsGasGiant.value = isGas ? 1 : 0;
          const isRockyDusty =
            body.visualProfile === "moon" ||
            body.visualProfile === "mercury" ||
            body.visualProfile === "mars" ||
            body.visualProfile === "callisto" ||
            body.category === "asteroid" ||
            body.category === "comet";
          const isIcySmooth = body.visualProfile === "europa" || body.visualProfile === "enceladus";
          mat.uniforms.uRoughness.value = isGas ? 0.22 : isRockyDusty ? 0.92 : isIcySmooth ? 0.58 : 0.72;
          mat.uniforms.uCloudCoverage.value = wantsClouds ? body.climate.cloudCoverage : 0.0;
          mat.uniforms.uCloudAngle.value = rec.clouds ? rec.clouds.rotation.y - rec.mesh.rotation.y : 0.0;
          mat.uniforms.uHasDynamo.value = body.climate.dynamoActive ? 1 : 0;
          mat.uniforms.uShowAuroras.value = view.showAuroras ? 1 : 0;
          mat.uniforms.uOblateness.value = body.oblateness;
          mat.uniforms.uBumpStrength.value = isGas ? 0.0 : 3.2 * (0.35 + surfaceDetail * 0.65);
          mat.uniforms.uSeismicPhase.value =
            body.seismicWaves.length > 0
              ? ((engine.simTimeS - body.seismicWaves[body.seismicWaves.length - 1].startTimeS) * 0.0005) % 1
              : 0;
          if (body.lastImpactLocalDir) {
            mat.uniforms.uImpactLocalDir.value.set(
              body.lastImpactLocalDir[0],
              body.lastImpactLocalDir[1],
              body.lastImpactLocalDir[2],
            );
          }
          if (body.seismicWaves.length > 0) {
            const w = body.seismicWaves[body.seismicWaves.length - 1];
            mat.uniforms.uSeismicOrigin.value.set(
              Math.cos(w.originLatRad) * Math.cos(w.originLonRad),
              Math.sin(w.originLatRad),
              Math.cos(w.originLatRad) * Math.sin(w.originLonRad),
            );
          }
          mat.uniforms.uTempMeanK.value = body.climate.meanTempK;
          mat.uniforms.uWaterPresence.value = Math.max(body.climate.oceanCoverage, body.composition.water);

          if (body.rings) {
            const innerRW = Math.max(1.12, body.rings.innerRadiusM / Math.max(1, body.radiusM)) * visR;
            const outerRW = Math.max(innerRW + 0.3 * visR, (body.rings.outerRadiusM / Math.max(1, body.radiusM)) * visR);
            const totalTiltRad = ((body.axialTiltDeg + body.rings.tiltDeg) * Math.PI) / 180;
            mat.uniforms.uRingParams.value.set(innerRW, outerRW, body.rings.gaps?.[0] ?? 0.59, body.rings.opacity);
            mat.uniforms.uRingNormal.value.set(-Math.sin(totalTiltRad), Math.cos(totalTiltRad), 0).normalize();
            mat.uniforms.uPlanetPosWorld.value.copy(scenePos);
            mat.uniforms.uRingStyle.value = this.getRingStyleCode(body.rings.style);
          } else {
            mat.uniforms.uRingParams.value.set(0, 0, 0.59, 0);
          }

          const profile = body.visualProfile;
          const useHero =
            view.heatmapMode === "realistic" &&
            view.spectralBand === "visible" &&
            !body.surfaceSculpted &&
            hasHeroTextureProfile(profile);
          mat.uniforms.uUseHero.value = useHero ? 1 : 0;
          if (useHero && profile) {
            const heroKey = `${profile}:${body.textureSeed}`;
            const pair = getOrCreateHeroTextures(profile, body.textureSeed);
            if (rec.lastHeroKey !== heroKey || rec.lastHeroVersion !== pair.version) {
              mat.uniforms.uHeroMap.value = pair.colorTex;
              mat.uniforms.uHeroDataMap.value = pair.dataTex;
              rec.lastHeroKey = heroKey;
              rec.lastHeroVersion = pair.version;
            }
          }

          const needsImmediate =
            rec.lastHeatmapKey !== heatmapKey ||
            rec.lastSeed !== body.textureSeed ||
            Boolean(body.surfaceSculpted && realTimeSec - rec.lastTextureTick > 0.2);
          if (
            (!useHero && realTimeSec - rec.lastTextureTick > 0.75) ||
            needsImmediate ||
            (body.impactGlow > 0.05 && realTimeSec - rec.lastTextureTick > 0.85)
          ) {
            rec.lastTextureTick = realTimeSec;
            rec.lastHeatmapKey = heatmapKey;
            rec.lastSeed = body.textureSeed;
            rasterizeSurfaceTexture(body, view.heatmapMode, view.spectralBand, rec.surfaceRgba, rec.dataRgba);
            rec.surfaceTex.needsUpdate = true;
            rec.dataTex.needsUpdate = true;
          }
        }
      }

      if (rec.coronaShell) {
        rec.coronaShell.scale.setScalar(visR * 1.13);
        const csMat = rec.coronaShell.material as THREE.ShaderMaterial;
        csMat.uniforms.uStarColor.value.set(body.colorHex);
        csMat.uniforms.uStarTempK.value = body.temperatureK;
        csMat.uniforms.uStarBrightness.value = starBrightness;
        csMat.uniforms.uTime.value = realTimeSec;
        csMat.uniforms.uDysonDim.value = dysonDim;
      }
      if (rec.coronaQuad) {
        rec.coronaQuad.quaternion.copy(this.camera.quaternion);
        rec.coronaQuad.scale.setScalar(visR * (body.category === "star" ? 4.4 + starBrightness * 1.0 : 3.2));
        const qMat = rec.coronaQuad.material as THREE.ShaderMaterial;
        qMat.uniforms.uColor.value.set(body.colorHex);
        qMat.uniforms.uTime.value = realTimeSec;
        qMat.uniforms.uOpacity.value = Math.min(1.0, 0.62 * starBrightness * dysonDim);
      }
      if (rec.galaxyBulge) {
        const bulgeUnits = Math.max(visR * 6, (body.haloNfw?.scaleRadiusM ?? 5e11) * this.worldScale * 0.95);
        rec.galaxyBulge.scale.setScalar(bulgeUnits);
      }
      if (rec.jets) {
        rec.jets.scale.setScalar(visR);
        rec.jets.rotation.y = body.rotAngleRad;
        const jMat = (rec.jets.children[0] as THREE.Mesh).material as THREE.ShaderMaterial;
        if (jMat.uniforms?.uTime) jMat.uniforms.uTime.value = realTimeSec;
      }

      this.syncTrailLine(body, view.showTrails);
      this.syncVelocityArrow(body, scenePos, visR, view.showVelocityVectors);
    }

    // Attach GPU-animated 3D ice-boulder swarm to nearest ringed planet when zoomed close
    if (closestRingBody && stars.length > 0 && this.effectiveLod !== "lite") {
      const pScene = this._scenePosMap.get(closestRingBody.id)!;
      this._v1.subVectors(this._starPosVecs[0], pScene).normalize();
      this.syncRingBouldersForBody(closestRingBody, closestRingVisR, this._v1, realTimeSec);
    } else {
      this.ringBouldersPoints.visible = false;
    }

    // Prune dead bodies cleanly
    for (const [id, rec] of this.bodyRecords.entries()) {
      if (!aliveIds.has(id)) {
        this.disposeBodyRecord(rec);
        this.bodyRecords.delete(id);
        const tr = this.trailRecords.get(id);
        if (tr) {
          this.scene.remove(tr.line);
          tr.line.geometry.dispose();
          (tr.line.material as THREE.Material).dispose();
          this.trailRecords.delete(id);
        }
        const arr = this.velocityArrows.get(id);
        if (arr) {
          this.scene.remove(arr);
          this.velocityArrows.delete(id);
        }
      }
    }

    // Throttled Pre-Allocated Predictive Orbit Spline
    if (view.showPredictiveOrbits && targetBody && !targetBody.pinned) {
      if (this.lastPredTargetId !== targetBody.id || realTimeSec - this.lastPredTick > 0.12) {
        this.lastPredTargetId = targetBody.id;
        this.lastPredTick = realTimeSec;
        const pred = predictTrajectory(targetBody, bodies, engine.settings, 88, 86400);
        const count = Math.min(MAX_PRED_PTS, pred.points.length);
        if (count > 2) {
          for (let i = 0; i < count; i++) {
            this.toSceneVecInto(pred.points[i], this._v1);
            this.predPosArr[i * 3] = this._v1.x;
            this.predPosArr[i * 3 + 1] = this._v1.y;
            this.predPosArr[i * 3 + 2] = this._v1.z;
          }
          const attr = this.predLine.geometry.getAttribute("position") as THREE.BufferAttribute;
          attr.needsUpdate = true;
          this.predLine.geometry.setDrawRange(0, count);
          const color = pred.impactPoint ? "#f43f5e" : pred.escaped ? "#38bdf8" : "#34d399";
          (this.predLine.material as THREE.LineBasicMaterial).color.set(color);
          this.predLine.visible = true;
        } else {
          this.predLine.visible = false;
        }
      }
    } else {
      this.predLine.visible = false;
    }

    const camSpan = Math.max(0.05, this.camera.position.distanceTo(this.controls.target));

    // Pooled Lagrange L1-L5 Markers
    for (let i = 0; i < 5; i++) this.lagrangeMeshes[i].visible = false;
    if (view.showLagrangePoints && targetBody) {
      const parent = findDominantParent(targetBody, bodies);
      if (parent) {
        const lps = computeLagrangePoints(parent, targetBody);
        const sz = Math.max(0.015, camSpan * 0.008);
        for (let i = 0; i < Math.min(5, lps.length); i++) {
          this.toSceneVecInto(lps[i].pos, this._v1);
          this.lagrangeMeshes[i].position.copy(this._v1);
          this.lagrangeMeshes[i].scale.setScalar(sz);
          this.lagrangeMeshes[i].visible = true;
        }
      }
    }

    if (view.showBarycenters) {
      const bary = computeBarycenter(bodies);
      this.toSceneVecInto(bary.pos, this._v1);
      this.barycenterMarker.position.copy(this._v1);
      this.barycenterMarker.scale.setScalar(Math.max(0.2, camSpan * 0.08));
      this.barycenterMarker.visible = true;
    } else {
      this.barycenterMarker.visible = false;
    }

    // Cached Habitable Zone / Frost Line Rings (only rebuilt when luminosities or toggles change!)
    this.syncHabitableZoneRings(stars, view);

    // Spacetime curvature grid
    this.spacetimeGridMesh.visible = view.showSpacetimeGrid;
    if (view.showSpacetimeGrid) {
      const gridScale = Math.max(0.1, camSpan / 22);
      this.spacetimeGridMesh.scale.setScalar(gridScale);
      const posAttr = this.spacetimeGridMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const gx = posAttr.getX(i) * gridScale;
        const gz = posAttr.getZ(i) * gridScale;
        let well = 0;
        for (let bi = 0; bi < bodies.length; bi++) {
          const b = bodies[bi];
          if (!b.alive) continue;
          const sp = this._scenePosMap.get(b.id);
          if (!sp) continue;
          const d = Math.hypot(gx - sp.x, gz - sp.z) + gridScale * 0.4;
          const massWeight = Math.log10(1 + Math.abs(b.massKg) / 1e24) * 0.12 * gridScale;
          well -= (b.massKg < 0 ? -massWeight : massWeight) / d;
        }
        posAttr.setY(i, Math.max(-3.0, Math.min(2.2, well / gridScale)));
      }
      posAttr.needsUpdate = true;
    }

    const hasStrain = Math.abs(engine.gwStrainPlus) > 1e-26 || view.spectralBand === "gw";
    this.gwPlane.visible = view.showGravitationalWaves && hasStrain;
    if (this.gwPlane.visible) {
      this.gwPlane.scale.setScalar(Math.max(0.1, camSpan / 16));
      const gwMat = this.gwPlane.material as THREE.ShaderMaterial;
      gwMat.uniforms.uTime.value = realTimeSec;
      gwMat.uniforms.uStrain.value = Math.min(0.9, Math.abs(engine.gwStrainPlus) * 1e21 + (view.spectralBand === "gw" ? 0.45 : 0.2));
    }

    // Split Debris into Glowing Additive Pool vs Sunlit Shaded Rocky/Icy Pool + Velocity-Aligned Streaks!
    let emissiveCount = 0;
    let shadedCount = 0;
    let streakCount = 0;
    const debTotal = engine.debris.length;
    for (let i = 0; i < debTotal; i++) {
      const d = engine.debris[i];
      this.toSceneVecInto(d.pos, this._v1);
      this._c1.set(d.colorHex);
      if (d.kind === "rock" || d.kind === "ice") {
        if (shadedCount >= MAX_DEBRIS) continue;
        this.shadedDebrisPositions[shadedCount * 3] = this._v1.x;
        this.shadedDebrisPositions[shadedCount * 3 + 1] = this._v1.y;
        this.shadedDebrisPositions[shadedCount * 3 + 2] = this._v1.z;
        this.shadedDebrisColors[shadedCount * 3] = this._c1.r;
        this.shadedDebrisColors[shadedCount * 3 + 1] = this._c1.g;
        this.shadedDebrisColors[shadedCount * 3 + 2] = this._c1.b;
        this.shadedDebrisSizes[shadedCount] = d.visualSize ?? 0.8;
        shadedCount++;
      } else {
        if (emissiveCount < MAX_DEBRIS) {
          this.debrisPositions[emissiveCount * 3] = this._v1.x;
          this.debrisPositions[emissiveCount * 3 + 1] = this._v1.y;
          this.debrisPositions[emissiveCount * 3 + 2] = this._v1.z;
          this.debrisColors[emissiveCount * 3] = this._c1.r;
          this.debrisColors[emissiveCount * 3 + 1] = this._c1.g;
          this.debrisColors[emissiveCount * 3 + 2] = this._c1.b;
          const sb = d.starburst ?? 0;
          this.debrisSizes[emissiveCount] = (d.visualSize ?? 1.0) * (1 + sb * 0.9);
          this.debrisKinds[emissiveCount] = d.kind === "nebula" ? 1 : sb > 0.35 ? 2 : 0;
          emissiveCount++;
        }

        // Velocity-aligned incandescent ejecta motion streaks
        if ((d.kind === "magma" || d.kind === "plasma") && streakCount < MAX_STREAKS) {
          const vx = d.vel[0] * this.worldScale;
          const vy = d.vel[1] * this.worldScale;
          const vz = d.vel[2] * this.worldScale;
          const spd = Math.hypot(vx, vy, vz);
          if (spd > 1e-7) {
            const sScale = d.streakScale ?? 1.0;
            if (sScale > 0.05) {
              const streakLen = Math.min(camSpan * 0.048, Math.max(camSpan * 0.004, spd * 0.055)) * sScale;
              const invS = streakLen / spd;
              const off = streakCount * 6;
              this.streakPositions[off] = this._v1.x;
              this.streakPositions[off + 1] = this._v1.y;
              this.streakPositions[off + 2] = this._v1.z;
              this.streakPositions[off + 3] = this._v1.x - vx * invS;
              this.streakPositions[off + 4] = this._v1.y - vy * invS;
              this.streakPositions[off + 5] = this._v1.z - vz * invS;
              this.streakColors[off] = Math.min(1, this._c1.r * 1.18 + 0.14);
              this.streakColors[off + 1] = Math.min(1, this._c1.g * 1.18 + 0.12);
              this.streakColors[off + 2] = Math.min(1, this._c1.b * 1.18 + 0.08);
              this.streakColors[off + 3] = this._c1.r * 0.08;
              this.streakColors[off + 4] = this._c1.g * 0.08;
              this.streakColors[off + 5] = this._c1.b * 0.08;
              streakCount++;
            }
          }
        }
      }
    }
    this.debrisPoints.geometry.attributes.position.needsUpdate = true;
    this.debrisPoints.geometry.attributes.color.needsUpdate = true;
    this.debrisPoints.geometry.attributes.aSize.needsUpdate = true;
    this.debrisPoints.geometry.attributes.aKind.needsUpdate = true;
    this.debrisPoints.geometry.setDrawRange(0, emissiveCount);

    this.shadedDebrisPoints.geometry.attributes.position.needsUpdate = true;
    this.shadedDebrisPoints.geometry.attributes.color.needsUpdate = true;
    this.shadedDebrisPoints.geometry.attributes.aSize.needsUpdate = true;
    this.shadedDebrisPoints.geometry.setDrawRange(0, shadedCount);
    const sdMat = this.shadedDebrisPoints.material as THREE.ShaderMaterial;
    sdMat.uniforms.uPointSize.value = Math.max(8, Math.min(480, camSpan * 1.15));
    sdMat.uniforms.uPixelRatio.value = this.lastAppliedDpr;
    if (stars.length > 0) sdMat.uniforms.uStarPos.value.copy(this._starPosVecs[0]);

    this.debrisStreakLines.geometry.attributes.position.needsUpdate = true;
    this.debrisStreakLines.geometry.attributes.color.needsUpdate = true;
    this.debrisStreakLines.geometry.setDrawRange(0, streakCount * 2);

    // Pooled 3D Volumetric Raymarched Nebulae
    const nebSteps = this.effectiveLod === "high" ? 28 : this.effectiveLod === "balanced" ? 22 : 16;
    for (let i = 0; i < NEBULA_POOL_SIZE; i++) this.nebulaPool[i].mesh.visible = false;
    for (let i = 0; i < Math.min(NEBULA_POOL_SIZE, engine.nebulae.length); i++) {
      const neb = engine.nebulae[i];
      const slot = this.nebulaPool[i];
      this.toSceneVecInto(neb.pos, this._v1);
      slot.mesh.position.copy(this._v1);
      const rUnits = Math.max(0.08, neb.radiusM * this.worldScale);
      slot.mesh.scale.setScalar(rUnits);
      const axLen = Math.hypot(neb.axis[0], neb.axis[1], neb.axis[2]);
      if (axLen > 0.1) {
        this._v2.set(neb.axis[0] / axLen, neb.axis[1] / axLen, neb.axis[2] / axLen);
        slot.mesh.quaternion.setFromUnitVectors(this._upY, this._v2);
      }
      slot.mesh.updateMatrixWorld(true);
      this._v3.copy(this.camera.position);
      slot.mesh.worldToLocal(this._v3);
      slot.mat.uniforms.uCamLocal.value.copy(this._v3);
      slot.mat.uniforms.uTime.value = realTimeSec;
      slot.mat.uniforms.uAge.value = neb.realAgeS;
      slot.mat.uniforms.uStyle.value =
        neb.style === "crab_snr"
          ? 0
          : neb.style === "planetary_ring"
            ? 1
            : neb.style === "bipolar_hourglass"
              ? 2
              : neb.style === "kilonova_torus"
                ? 3
                : neb.style === "star_nursery"
                  ? 4
                  : 5;
      slot.mat.uniforms.uPrimaryColor.value.set(neb.primaryHex);
      slot.mat.uniforms.uSecondaryColor.value.set(neb.secondaryHex);
      slot.mat.uniforms.uTertiaryColor.value.set(neb.tertiaryHex);
      slot.mat.uniforms.uDensity.value = neb.density;
      slot.mat.uniforms.uSeed.value = neb.seed;
      slot.mat.uniforms.uSteps.value = nebSteps;
      slot.mesh.visible = true;
    }

    // Analytical Keplerian Orbit Ellipses (throttled cleanly at 10Hz for NASA Eyes crispness)
    this.syncOrbitGuides(bodies, view, engine.settings.gMultiplier, realTimeSec);

    // Pooled Shockwaves & GRB Jets (zero per-frame allocations!)
    for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i++) {
      this.shockwavePool[i].outer.visible = false;
      this.shockwavePool[i].inner.visible = false;
      this.shockwavePool[i].ring.visible = false;
    }
    for (let i = 0; i < GRB_POOL_SIZE; i++) {
      this.grbPool[i].top.visible = false;
      this.grbPool[i].bot.visible = false;
    }
    let swIdx = 0;
    let grbIdx = 0;
    for (let i = 0; i < engine.shockwaves.length; i++) {
      const sw = engine.shockwaves[i];
      const realAge = sw.realAgeS ?? 0;
      const realDur = Math.max(0.5, sw.realDurationS ?? 5);
      const frac = Math.min(1, realAge / realDur);
      const isSedov = sw.kind === "supernova" || sw.kind === "kilonova" || sw.kind === "nebula";
      // Authentic Sedov-Taylor blast scaling R ~ t^(2/5) for stellar explosions
      const ease = isSedov ? Math.pow(frac, 0.42) : 1 - Math.pow(1 - frac, 2.2);
      const baseR = Math.max(0.06, sw.maxRadiusM * this.worldScale);
      const rVis = Math.max(0.03, baseR * ease);
      this.toSceneVecInto(sw.pos, this._v1);

      if (sw.kind === "grb") {
        if (grbIdx >= GRB_POOL_SIZE) continue;
        const slot = this.grbPool[grbIdx++];
        const beamH = rVis * 1.9;
        slot.mat.uniforms.uColor.value.set(sw.colorHex);
        slot.mat.uniforms.uProgress.value = frac;
        slot.mat.uniforms.uTime.value = realTimeSec;
        slot.top.position.copy(this._v1).add(this._v2.set(0, beamH * 0.5, 0));
        slot.top.scale.set(baseR * 0.75, beamH, baseR * 0.75);
        slot.bot.position.copy(this._v1).add(this._v2.set(0, -beamH * 0.5, 0));
        slot.bot.scale.set(baseR * 0.75, beamH, baseR * 0.75);
        slot.top.visible = true;
        slot.bot.visible = true;
        continue;
      }

      if (swIdx >= SHOCKWAVE_POOL_SIZE) continue;
      const slot = this.shockwavePool[swIdx++];
      slot.outerMat.uniforms.uColorPrimary.value.set(sw.colorHex);
      slot.outerMat.uniforms.uColorSecondary.value.set(sw.secondaryColorHex ?? sw.colorHex);
      slot.outerMat.uniforms.uProgress.value = frac;
      slot.outerMat.uniforms.uTime.value = realTimeSec;
      slot.outer.position.copy(this._v1);
      slot.outer.scale.setScalar(rVis);
      slot.outer.visible = true;

      if (sw.kind === "supernova" || sw.kind === "kilonova" || sw.kind === "nebula") {
        slot.innerMat.uniforms.uColorPrimary.value.set(sw.secondaryColorHex ?? "#fde047");
        slot.innerMat.uniforms.uColorSecondary.value.set("#ffffff");
        slot.innerMat.uniforms.uProgress.value = Math.min(1, frac * 1.15);
        slot.innerMat.uniforms.uTime.value = realTimeSec;
        slot.inner.position.copy(this._v1);
        slot.inner.scale.setScalar(rVis * 0.62);
        slot.inner.visible = true;
      }
      if (sw.hasRing) {
        slot.ringMat.color.set(sw.secondaryColorHex ?? "#38bdf8");
        slot.ringMat.opacity = (1 - frac) * 0.55;
        slot.ring.position.copy(this._v1);
        slot.ring.scale.setScalar(rVis * 1.18);
        slot.ring.visible = true;
      }
    }

    // Pooled Time Bubbles
    for (let i = 0; i < TIME_BUBBLE_POOL_SIZE; i++) this.timeBubblePool[i].visible = false;
    for (let i = 0; i < Math.min(TIME_BUBBLE_POOL_SIZE, engine.timeBubbles.length); i++) {
      const tb = engine.timeBubbles[i];
      const m = this.timeBubblePool[i];
      (m.material as THREE.MeshBasicMaterial).color.set(tb.timeFactor > 1 ? "#00e5ff" : "#a855f7");
      this.toSceneVecInto(tb.pos, this._v1);
      m.position.copy(this._v1);
      m.scale.setScalar(Math.max(0.25, tb.radiusM * this.worldScale));
      m.visible = true;
    }

    // Pooled Animated Volumetric Mass-Transfer Streams
    for (let i = 0; i < MASS_STREAM_POOL_SIZE; i++) this.massStreamPool[i].visible = false;
    let msIdx = 0;
    for (let i = 0; i < engine.massStreams.length && msIdx < MASS_STREAM_POOL_SIZE; i++) {
      const ms = engine.massStreams[i];
      const pA = this._scenePosMap.get(ms.donorId);
      const pB = this._scenePosMap.get(ms.accretorId);
      if (!pA || !pB) continue;
      const m = this.massStreamPool[msIdx++];
      const dist = pA.distanceTo(pB);
      m.position.copy(pA).lerp(pB, 0.5);
      this._v1.subVectors(pB, pA).normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), this._v1);
      m.scale.set(Math.max(0.01, dist), Math.max(0.15, dist * 0.45), 1);
      const sMat = m.material as THREE.ShaderMaterial;
      sMat.uniforms.uTime.value = realTimeSec;
      sMat.uniforms.uColor.value.set(ms.colorHex);
      m.visible = true;
    }

    this.updateConstellations(view);

    // Update Cinema & Scientific Multi-Spectral Post-Processing ShaderPass
    const cpUniforms = this.cinematicPass.uniforms;
    cpUniforms.uSpectralMode.value = spectralCode;
    cpUniforms.uRelativistic.value = view.relativisticOptics ? 1.0 : 0.0;
    cpUniforms.uTime.value = realTimeSec;
    cpUniforms.uImpactFlash.value = this.impactFlash;
    cpUniforms.uVignette.value = 0.12;
    this.impactFlash *= Math.exp(-3.8 * dt);
    if (this.impactFlash < 0.002) this.impactFlash = 0;

    const bloom = view.bloomIntensity ?? 0.62;
    this.bloomPass.threshold = 0.86;
    if (bloom > 0.02 && this.effectiveLod !== "lite") {
      this.bloomPass.strength = bloom * 0.34;
      this.composer.render();
      this.lastRenderUsedComposer = true;
    } else if (spectralCode > 0.5 || view.relativisticOptics || this.impactFlash > 0.01) {
      this.bloomPass.strength = 0;
      this.composer.render();
      this.lastRenderUsedComposer = true;
    } else {
      this.renderer.render(this.scene, this.camera);
      this.lastRenderUsedComposer = false;
    }

    // Remove temporary camera shake offset so OrbitControls state stays pure
    if (didShake) {
      this.camera.position.sub(this._shakeOffset);
    }

    engine.stats.renderMs = performance.now() - t0;
  }

  /** Synchronously flush the active WebGL frame immediately before snapshot/video capture. */
  public renderImmediate(): void {
    if (this.lastRenderUsedComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private syncOrbitGuides(
    bodies: CelestialBody[],
    view: ViewSettings,
    gMultiplier: number,
    realTimeSec: number,
  ): void {
    if (!view.showTrails) {
      for (let i = 0; i < ORBIT_GUIDE_POOL_SIZE; i++) this.orbitGuidePool[i].line.visible = false;
      return;
    }
    if (realTimeSec - this.lastOrbitGuideTick < 0.1) return;
    this.lastOrbitGuideTick = realTimeSec;

    for (let i = 0; i < ORBIT_GUIDE_POOL_SIZE; i++) this.orbitGuidePool[i].line.visible = false;
    let slotIdx = 0;

    for (let i = 0; i < bodies.length && slotIdx < ORBIT_GUIDE_POOL_SIZE; i++) {
      const b = bodies[i];
      if (!b.alive || b.pinned || b.isGalaxyCore || b.category === "star" || b.category === "spacecraft") continue;
      if (b.category === "asteroid" && bodies.length > 30) continue;
      const parent = findDominantParent(b, bodies);
      if (!parent || parent.isGalaxyCore) continue;
      const kep = cartesianToKepler(b, parent, gMultiplier);
      if (!kep.bound || !Number.isFinite(kep.semiMajorAxisM) || kep.eccentricity >= 0.99 || kep.semiMajorAxisM <= parent.radiusM) {
        continue;
      }

      const slot = this.orbitGuidePool[slotIdx++];
      for (let k = 0; k < ORBIT_GUIDE_SEGS; k++) {
        const nuDeg = (k / ORBIT_GUIDE_SEGS) * 360;
        const st = keplerToCartesian(
          parent.massKg,
          b.massKg,
          kep.semiMajorAxisM,
          kep.eccentricity,
          kep.inclinationDeg,
          kep.longitudeAscNodeDeg,
          kep.argPeriapsisDeg,
          nuDeg,
          gMultiplier,
        );
        this._v1.set(
          (parent.pos[0] + st.pos[0] - this.floatingOrigin64[0]) * this.worldScale,
          (parent.pos[1] + st.pos[1] - this.floatingOrigin64[1]) * this.worldScale,
          (parent.pos[2] + st.pos[2] - this.floatingOrigin64[2]) * this.worldScale,
        );
        slot.posArr[k * 3] = this._v1.x;
        slot.posArr[k * 3 + 1] = this._v1.y;
        slot.posArr[k * 3 + 2] = this._v1.z;
      }
      (slot.line.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      (slot.line.material as THREE.LineBasicMaterial).color.set(b.colorHex);
      slot.line.visible = true;
    }
  }

  private syncHabitableZoneRings(stars: CelestialBody[], view: ViewSettings): void {
    const luminous = view.showHabitableZone || view.showFrostLine
      ? stars.filter((s) => s.luminosityW > 1e-5 * 3.828e26).slice(0, 2)
      : [];
    const sig = luminous
      .map((s) => `${s.id}:${(Math.log10(s.luminosityW) * 100).toFixed(0)}:${this.worldScale.toExponential(1)}`)
      .join("|") + `:${view.showHabitableZone ? 1 : 0}:${view.showFrostLine ? 1 : 0}`;

    if (sig !== this.lastHzSignature) {
      this.lastHzSignature = sig;
      for (const item of this.hzStarGroups) {
        this.clearGroupSafely(item.group);
        this.hzGroup.remove(item.group);
      }
      this.hzStarGroups = [];

      for (const st of luminous) {
        const g = new THREE.Group();
        const hz = computeHabitableZone(st);
        const addBand = (rInM: number, rOutM: number, color: string, opacity: number, order = -5) => {
          const rIn = rInM * this.worldScale;
          const rOut = rOutM * this.worldScale;
          if (rOut <= rIn || rOut <= 1e-5) return;
          const geo = new THREE.RingGeometry(rIn, rOut, 112, 1);
          geo.rotateX(-Math.PI / 2);
          const m = new THREE.Mesh(
            geo,
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }),
          );
          m.renderOrder = order;
          g.add(m);
        };
        if (view.showHabitableZone) {
          addBand(hz.optInnerM, hz.consInnerM, "#f59e0b", 0.1, -6);
          addBand(hz.consInnerM, hz.consOuterM, "#22c55e", 0.17, -5);
          addBand(hz.consInnerM * 0.992, hz.consInnerM * 1.008, "#4ade80", 0.42, -4);
          addBand(hz.consOuterM * 0.994, hz.consOuterM * 1.006, "#4ade80", 0.42, -4);
          addBand(hz.consOuterM, hz.optOuterM, "#14b8a6", 0.1, -6);
        }
        if (view.showFrostLine) {
          const rFrost = hz.frostLineM * this.worldScale;
          addBand(rFrost * 0.985, rFrost * 1.015, "#38bdf8", 0.38, -4);
        }
        this.hzGroup.add(g);
        this.hzStarGroups.push({ starId: st.id, group: g });
      }
    }

    for (let i = 0; i < this.hzStarGroups.length; i++) {
      const entry = this.hzStarGroups[i];
      const sp = this._scenePosMap.get(entry.starId);
      if (sp) entry.group.position.copy(sp);
    }
  }

  private syncTrailLine(body: CelestialBody, show: boolean): void {
    let rec = this.trailRecords.get(body.id);
    if (!show || body.trail.length < 2) {
      if (rec) rec.line.visible = false;
      return;
    }
    if (!rec) {
      const posArr = new Float32Array(MAX_TRAIL_PTS * 3);
      const colArr = new Float32Array(MAX_TRAIL_PTS * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
      const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72 });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.scene.add(line);
      rec = { line, posArr, colArr };
      this.trailRecords.set(body.id, rec);
    }

    const total = body.trail.length;
    const start = Math.max(0, total - MAX_TRAIL_PTS);
    const count = total - start;
    const denom = Math.max(1, count - 1);
    this._c1.set(body.colorHex);
    const r = this._c1.r;
    const g = this._c1.g;
    const b = this._c1.b;

    for (let i = 0; i < count; i++) {
      this.toSceneVecInto(body.trail[start + i], this._v1);
      rec.posArr[i * 3] = this._v1.x;
      rec.posArr[i * 3 + 1] = this._v1.y;
      rec.posArr[i * 3 + 2] = this._v1.z;
      const fade = 0.08 + 0.92 * Math.pow(i / denom, 1.4);
      rec.colArr[i * 3] = r * fade;
      rec.colArr[i * 3 + 1] = g * fade;
      rec.colArr[i * 3 + 2] = b * fade;
    }
    const geo = rec.line.geometry;
    (geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    geo.setDrawRange(0, count);
    rec.line.visible = true;
  }

  private syncVelocityArrow(body: CelestialBody, scenePos: THREE.Vector3, visR: number, show: boolean): void {
    let arr = this.velocityArrows.get(body.id);
    if (!show) {
      if (arr) arr.visible = false;
      return;
    }
    const spd = Math.hypot(body.vel[0], body.vel[1], body.vel[2]);
    if (spd < 1) return;
    this._v1.set(body.vel[0] / spd, body.vel[1] / spd, body.vel[2] / spd);
    const camDist = Math.max(0.01, this.camera.position.distanceTo(scenePos));
    const len = Math.max(
      visR * 2.4,
      Math.min(camDist * 0.25, Math.max(camDist * 0.04, Math.log10(1 + spd / 1000) * camDist * 0.03)),
    );
    if (!arr) {
      arr = new THREE.ArrowHelper(this._v1, scenePos, len, 0x00e5ff, len * 0.25, len * 0.14);
      this.scene.add(arr);
      this.velocityArrows.set(body.id, arr);
    } else {
      arr.position.copy(scenePos);
      arr.setDirection(this._v1);
      arr.setLength(len, len * 0.25, len * 0.14);
      arr.visible = true;
    }
  }

  private createDipoleLines(colorHex: string): THREE.LineSegments {
    const pts: number[] = [];
    for (let phiIdx = 0; phiIdx < 8; phiIdx++) {
      const phi = (phiIdx / 8) * Math.PI * 2;
      for (let i = 0; i < 24; i++) {
        const t1 = (i / 24) * Math.PI;
        const t2 = ((i + 1) / 24) * Math.PI;
        const r1 = 2.6 * Math.pow(Math.sin(t1), 2);
        const r2 = 2.6 * Math.pow(Math.sin(t2), 2);
        pts.push(
          r1 * Math.sin(t1) * Math.cos(phi),
          r1 * Math.cos(t1),
          r1 * Math.sin(t1) * Math.sin(phi),
          r2 * Math.sin(t2) * Math.cos(phi),
          r2 * Math.cos(t2),
          r2 * Math.sin(t2) * Math.sin(phi),
        );
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.42 }));
  }

  private disposeMaterial(mat: THREE.Material | THREE.Material[] | null | undefined): void {
    if (!mat) return;
    if (Array.isArray(mat)) {
      for (const m of mat) m?.dispose();
    } else {
      mat.dispose();
    }
  }

  private isSharedGeometry(geo: THREE.BufferGeometry | null | undefined): boolean {
    if (!geo) return true;
    return (
      geo === this.sharedHighSphereGeo ||
      geo === this.sharedMedSphereGeo ||
      geo === this.sharedLowSphereGeo ||
      geo === this.sharedCloudGeo ||
      geo === this.sharedAtmoGeo ||
      geo === this.sharedAsteroidGeo ||
      geo === this.sharedRingGeo ||
      geo === this.sharedQuadGeo ||
      geo === this.sharedTailGeo ||
      geo === this.sharedJetGeo ||
      geo === this.sharedDysonHexGeo ||
      geo === this.sharedShockRingGeo ||
      geo === this.sharedGrbConeGeo ||
      geo === this.sharedStreamGeo
    );
  }

  private disposeBodyRecord(rec: BodyRenderRecord): void {
    if (this.ringBouldersPoints.parent === rec.spinGroup || this.ringBouldersPoints.parent === rec.group) {
      this.ringBouldersPoints.parent.remove(this.ringBouldersPoints);
      this.scene.add(this.ringBouldersPoints);
      this.ringBoulderAttachedId = null;
    }
    this.scene.remove(rec.group);
    rec.surfaceTex?.dispose();
    rec.dataTex?.dispose();
    // Dispose primary body mesh material (note: shared cached hero textures are owned by planetaryTextures.ts)
    if (rec.mesh) {
      if (!this.isSharedGeometry(rec.mesh.geometry)) rec.mesh.geometry.dispose();
      this.disposeMaterial(rec.mesh.material);
    }
    if (rec.coronaShell) this.disposeMaterial(rec.coronaShell.material);
    if (rec.coronaQuad) this.disposeMaterial(rec.coronaQuad.material);
    if (rec.galaxyBulge) {
      rec.galaxyBulge.material?.dispose();
    }
    if (rec.bhField) {
      if (!this.isSharedGeometry(rec.bhField.geometry)) rec.bhField.geometry.dispose();
      this.disposeMaterial(rec.bhField.material);
    }
    if (rec.cometComa) this.disposeMaterial(rec.cometComa.material);
    if (rec.ionTail) this.disposeMaterial(rec.ionTail.material);
    if (rec.dustTail) this.disposeMaterial(rec.dustTail.material);
    if (rec.dysonSwarm) this.disposeMaterial(rec.dysonSwarm.material);
    if (rec.radioSphere) this.disposeMaterial(rec.radioSphere.material);
    if (rec.hillSphere) this.disposeMaterial(rec.hillSphere.material);
    if (rec.rocheSphere) this.disposeMaterial(rec.rocheSphere.material);
    if (rec.magneticLines) {
      rec.magneticLines.geometry?.dispose();
      this.disposeMaterial(rec.magneticLines.material);
    }
    if (rec.megaMesh) {
      if (!this.isSharedGeometry(rec.megaMesh.geometry)) rec.megaMesh.geometry?.dispose();
      this.disposeMaterial(rec.megaMesh.material);
    }
    if (rec.rings) {
      if (!this.isSharedGeometry(rec.rings.geometry)) rec.rings.geometry?.dispose();
      this.disposeMaterial(rec.rings.material);
    }
    if (rec.clouds) this.disposeMaterial(rec.clouds.material);
    if (rec.atmosphere) this.disposeMaterial(rec.atmosphere.material);
    if (rec.jets) {
      for (const child of rec.jets.children) {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry && !this.isSharedGeometry(mesh.geometry)) mesh.geometry.dispose();
        this.disposeMaterial(mesh.material);
      }
    }
  }

  public dispose(): void {
    for (const rec of this.bodyRecords.values()) this.disposeBodyRecord(rec);
    this.bodyRecords.clear();
    for (const tr of this.trailRecords.values()) {
      this.scene.remove(tr.line);
      tr.line.geometry?.dispose();
      this.disposeMaterial(tr.line.material);
    }
    this.trailRecords.clear();
    for (const arr of this.velocityArrows.values()) {
      this.scene.remove(arr);
      arr.dispose();
    }
    this.velocityArrows.clear();
    for (const item of this.hzStarGroups) this.clearGroupSafely(item.group);
    this.clearGroupSafely(this.hzGroup);
    for (const item of this.orbitGuidePool) {
      item.line.geometry?.dispose();
      this.disposeMaterial(item.line.material);
    }
    this.orbitGuidePool = [];
    for (const slot of this.shockwavePool) {
      slot.outerMat?.dispose();
      slot.innerMat?.dispose();
      slot.ringMat?.dispose();
    }
    this.shockwavePool = [];
    for (const slot of this.grbPool) {
      slot.mat?.dispose();
    }
    this.grbPool = [];
    for (const m of this.timeBubblePool) {
      this.disposeMaterial(m.material);
    }
    this.timeBubblePool = [];
    for (const m of this.massStreamPool) {
      this.disposeMaterial(m.material);
    }
    this.massStreamPool = [];
    for (const m of this.lagrangeMeshes) {
      this.disposeMaterial(m.material);
    }
    this.lagrangeMeshes = [];
    this.clearGroupSafely(this.barycenterMarker);
    if (this.constellationLines) {
      this.scene.remove(this.constellationLines);
      this.constellationLines.geometry?.dispose();
      this.disposeMaterial(this.constellationLines.material);
      this.constellationLines = null;
    }
    this.skyDomeMesh?.geometry?.dispose();
    this.disposeMaterial(this.skyDomeMesh?.material);
    this.starfieldPoints?.geometry?.dispose();
    this.disposeMaterial(this.starfieldPoints?.material);
    this.spacetimeGridMesh?.geometry?.dispose();
    this.disposeMaterial(this.spacetimeGridMesh?.material);
    this.gwPlane?.geometry?.dispose();
    this.disposeMaterial(this.gwPlane?.material);
    this.debrisPoints?.geometry?.dispose();
    this.disposeMaterial(this.debrisPoints?.material);
    this.shadedDebrisPoints?.geometry?.dispose();
    this.disposeMaterial(this.shadedDebrisPoints?.material);
    this.debrisStreakLines?.geometry?.dispose();
    this.disposeMaterial(this.debrisStreakLines?.material);
    this.ringBouldersPoints?.geometry?.dispose();
    this.disposeMaterial(this.ringBouldersPoints?.material);
    this.predLine?.geometry?.dispose();
    this.disposeMaterial(this.predLine?.material);
    this.selectionRing?.geometry?.dispose();
    this.disposeMaterial(this.selectionRing?.material);
    this.disposeMaterial(this.spawnGhostMesh?.material);
    this.spawnPreviewLine?.geometry?.dispose();
    this.disposeMaterial(this.spawnPreviewLine?.material);
    this.spawnLaunchArrow?.dispose();
    this.laserBeamMesh?.geometry?.dispose();
    this.disposeMaterial(this.laserBeamMesh?.material);
    this.surfaceSkyMesh?.geometry?.dispose();
    this.disposeMaterial(this.surfaceSkyMesh?.material);
    for (const slot of this.nebulaPool) slot.mat?.dispose();
    this.nebulaPool = [];
    this.controls.dispose();
    this.sharedHighSphereGeo.dispose();
    this.sharedMedSphereGeo.dispose();
    this.sharedLowSphereGeo.dispose();
    this.sharedCloudGeo.dispose();
    this.sharedAtmoGeo.dispose();
    this.sharedAsteroidGeo.dispose();
    this.sharedRingGeo.dispose();
    this.sharedQuadGeo.dispose();
    this.sharedTailGeo.dispose();
    this.sharedJetGeo.dispose();
    this.sharedDysonHexGeo.dispose();
    this.sharedShockRingGeo.dispose();
    this.sharedGrbConeGeo.dispose();
    this.sharedStreamGeo.dispose();
    for (const tex of this.coronaTextures.values()) tex.dispose();
    this.coronaTextures.clear();
    this.bloomPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { G_SI, vecSub };
