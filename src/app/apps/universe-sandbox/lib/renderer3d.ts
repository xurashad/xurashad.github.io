import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { AU_M, CULTURAL_CONSTELLATIONS, G_SI, LY_M, formatDistanceSI, kelvinToRgb } from "./constants";
import {
  computeBarycenter,
  computeHabitableZone,
  computeHillSphere,
  computeLagrangePoints,
  computeRocheLimit,
  findDominantParent,
  predictTrajectory,
  vecLen,
  vecSub,
} from "./orbitalMath";
import { GRID_HEIGHT, GRID_WIDTH, rasterizeSurfaceTexture } from "./climateGeology";
import { getOrCreateHeroTextures, hasHeroTextureProfile } from "./planetaryTextures";
import {
  ACCRETION_DISK_FRAG,
  ATMO_SHELL_FRAG,
  ATMO_SHELL_VERT,
  DEBRIS_FRAG,
  DEBRIS_VERT,
  GRB_JET_FRAG,
  GRB_JET_VERT,
  GW_RIPPLE_FRAG,
  LENSED_HALO_FRAG,
  PLANET_CLOUD_FRAG,
  PLANET_FRAG,
  PLANET_RING_FRAG,
  PLANET_VERT,
  SHOCKWAVE_SHELL_FRAG,
  SHOCKWAVE_SHELL_VERT,
  SKY_DOME_FRAG,
  SKY_DOME_VERT,
  STARFIELD_FRAG,
  STARFIELD_VERT,
  STAR_CORONA_FRAG,
  STAR_CORONA_VERT,
  STAR_FRAG,
  STAR_VERT,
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
  mesh: THREE.Mesh;
  clouds?: THREE.Mesh;
  atmosphere?: THREE.Mesh;
  corona?: THREE.Sprite;
  coronaShell?: THREE.Mesh;
  galaxyBulge?: THREE.Sprite;
  disk?: THREE.Mesh;
  lensedHalo?: THREE.Sprite;
  lensingRing?: THREE.Mesh;
  rings?: THREE.Mesh;
  jets?: THREE.Group;
  dysonShell?: THREE.Mesh;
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
}

export class UniverseRenderer3D {
  public renderer: THREE.WebGLRenderer;
  public composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public controls: OrbitControls;

  private container: HTMLElement;
  private skyDomeMesh: THREE.Mesh;
  private starfieldPoints: THREE.Points;
  private constellationLines: THREE.LineSegments | null = null;
  private lastConstellationCulture = "";

  private bodyRecords = new Map<string, BodyRenderRecord>();
  private trailLines = new Map<string, THREE.Line>();
  private predLines = new Map<string, THREE.Line>();
  private velocityArrows = new Map<string, THREE.ArrowHelper>();
  private lagrangeGroup = new THREE.Group();
  private barycenterMarker: THREE.Group;
  private hzGroup = new THREE.Group();
  private spacetimeGridMesh: THREE.Mesh;
  private gwPlane: THREE.Mesh;
  private debrisPoints: THREE.Points;
  private debrisPositions: Float32Array;
  private debrisColors: Float32Array;
  private debrisSizes: Float32Array;
  private debrisKinds: Float32Array;
  private tmpColor = new THREE.Color();
  private shockwaveGroup = new THREE.Group();
  private laserBeamMesh: THREE.Mesh;
  private timeBubbleGroup = new THREE.Group();
  private massStreamGroup = new THREE.Group();
  private selectionRing: THREE.Mesh;

  // Live 3D Spawn Ghost + Preview Orbit + Launch Arrow
  private spawnGhostMesh: THREE.Mesh;
  private spawnPreviewLine: THREE.Line;
  private spawnLaunchArrow: THREE.ArrowHelper;

  private surfaceSkyMesh: THREE.Mesh;
  private sharedSphereGeo: THREE.SphereGeometry;
  private sharedCloudGeo: THREE.SphereGeometry;
  private sharedAtmoGeo: THREE.SphereGeometry;
  private sharedLowSphereGeo: THREE.SphereGeometry;
  private sharedRingGeo: THREE.RingGeometry;
  private coronaTextures = new Map<string, THREE.CanvasTexture>();

  private worldScale = 1 / 1e9; // 1 scene unit = 1,000,000 km (Sun = 0.696, Earth = 0.00637, 1 AU = 149.6)
  private floatingOrigin64: Vec3 = [0, 0, 0];
  private focusBodyId: string | null = null;
  private prevFocusPos: Vec3 | null = null;
  private raycaster = new THREE.Raycaster();

  // Smooth camera transition state
  private cameraAnimTargetPos: THREE.Vector3 | null = null;
  private cameraAnimLookAt: THREE.Vector3 | null = null;

  public keysPressed = new Set<string>();
  public surfaceLatRad = 0.25;
  public surfaceLonRad = 0.6;
  private cinematicAngle = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
      logarithmicDepthBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#020209");

    this.camera = new THREE.PerspectiveCamera(48, width / height, 1e-6, 1e8);
    this.camera.position.set(0, 140, 290);

    // Cinematic HDR Post-Processing Pipeline (RenderPass -> UnrealBloomPass -> OutputPass)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.65, 0.68);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 1e-5;
    this.controls.maxDistance = 5e6;

    this.sharedSphereGeo = new THREE.SphereGeometry(1, 96, 64);
    this.sharedCloudGeo = new THREE.SphereGeometry(1.0085, 64, 48);
    this.sharedAtmoGeo = new THREE.SphereGeometry(1.038, 64, 48);
    this.sharedLowSphereGeo = new THREE.SphereGeometry(1, 24, 16);
    this.sharedRingGeo = new THREE.RingGeometry(0.22, 1, 96, 1);

    this.skyDomeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.5e6, 36, 24),
      new THREE.ShaderMaterial({
        vertexShader: SKY_DOME_VERT,
        fragmentShader: SKY_DOME_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uBrightness: { value: 1.0 },
        },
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

    // Debris / Galaxy Stars / Nebula Clouds GPU Points (12,000 multi-population particles)
    const maxDebris = 12000;
    this.debrisPositions = new Float32Array(maxDebris * 3);
    this.debrisColors = new Float32Array(maxDebris * 3);
    this.debrisSizes = new Float32Array(maxDebris);
    this.debrisKinds = new Float32Array(maxDebris);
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
        uniforms: {
          uPointSize: { value: 180.0 },
        },
      }),
    );
    this.debrisPoints.frustumCulled = false;
    this.scene.add(this.debrisPoints);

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
      new THREE.LineSegments(
        baryGeo,
        new THREE.LineBasicMaterial({ color: "#fbbf24", transparent: true, opacity: 0.9 }),
      ),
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

    this.scene.add(this.lagrangeGroup);
    this.scene.add(this.hzGroup);
    this.scene.add(this.shockwaveGroup);
    this.scene.add(this.timeBubbleGroup);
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

  private clearGroupSafely(group: THREE.Group): void {
    for (const child of group.children) {
      if ((child as THREE.Mesh).geometry) {
        const g = (child as THREE.Mesh).geometry;
        if (
          g !== this.sharedLowSphereGeo &&
          g !== this.sharedSphereGeo &&
          g !== this.sharedCloudGeo &&
          g !== this.sharedAtmoGeo &&
          g !== this.sharedRingGeo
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

  private createStarfield(): THREE.Points {
    const count = 7500;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const inMilkyWay = i < 2800;
      const theta = Math.random() * Math.PI * 2;
      const phi = inMilkyWay
        ? Math.PI * 0.5 + (Math.random() - 0.5) * 0.36
        : Math.acos(2 * Math.random() - 1);
      const r = 1.6e6 + Math.random() * 1.4e6;
      const px = r * Math.sin(phi) * Math.cos(theta);
      const py = r * Math.cos(phi);
      const pz = r * Math.sin(phi) * Math.sin(theta);

      // Tilt Milky Way galactic band ~28 deg for authentic night-sky sweep
      const tilt = 0.48;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py * Math.cos(tilt) - pz * Math.sin(tilt);
      positions[i * 3 + 2] = py * Math.sin(tilt) + pz * Math.cos(tilt);

      const tint = Math.random();
      const col = new THREE.Color(
        tint < 0.22
          ? "#93c5fd"
          : tint < 0.4
            ? "#ddd6fe"
            : tint < 0.65
              ? "#fef3c7"
              : tint < 0.78
                ? "#fdba74"
                : "#f8fafc",
      );
      const bright = inMilkyWay ? 0.38 + Math.random() * 0.5 : 0.45 + Math.random() * 0.55;
      colors[i * 3] = col.r * bright;
      colors[i * 3 + 1] = col.g * bright;
      colors[i * 3 + 2] = col.b * bright;
      sizes[i] = inMilkyWay ? 1.8 + Math.random() * 2.6 : 2.0 + Math.random() * 4.2;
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

  public resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  public setFocusBody(bodyId: string | null, bodies: CelestialBody[]): void {
    this.focusBodyId = bodyId;
    const b = bodyId ? bodies.find((x) => x.id === bodyId && x.alive) : null;
    if (b) {
      this.prevFocusPos = [...b.pos];
    }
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
      // Exact SI-locked planetary scale: 1 unit = 1,000,000 km (Sun = 0.6957, Earth = 0.006371, 1 AU = 149.6)
      this.worldScale = 1 / 1e9;
    } else {
      const span = Math.max(1e4, medianDist * 2.5);
      this.worldScale = 220 / span;
    }

    if (isGalaxyScene) {
      this.focusBodyId = "__barycenter__";
      this.floatingOrigin64 = [...bary.pos];
      this.prevFocusPos = [...bary.pos];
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
    this.prevFocusPos = [...focus.pos];
    this.cameraAnimTargetPos = null;
    this.cameraAnimLookAt = null;

    const spanBase =
      maxExtent < 6 * AU_M && dists.length >= 2
        ? Math.max(medianDist * 2.2, maxExtent * 2.05)
        : medianDist * 2.2;
    const camDist = Math.max(0.08, Math.min(2600, spanBase * this.worldScale));
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(0, camDist * 0.48, camDist * 0.92);
    this.controls.update();
  }

  public focusOnBodySmooth(body: CelestialBody, bodies: CelestialBody[], viewSettings: ViewSettings): void {
    this.focusBodyId = body.id;
    this.prevFocusPos = [...body.pos];
    this.floatingOrigin64 = [...body.pos];
    const trueR = Math.max(1e-7, body.radiusM * this.worldScale);
    const visR =
      viewSettings.autoScaleNearCamera || viewSettings.visualScaleMode === "realistic"
        ? trueR
        : this.computeVisualRadius(body, bodies, viewSettings);
    const dist = Math.max(1e-5, visR * 4.2);
    this.cameraAnimLookAt = new THREE.Vector3(0, 0, 0);
    this.cameraAnimTargetPos = new THREE.Vector3(dist * 0.65, dist * 0.36, dist * 0.85);
  }

  /** Compute Realistic 1:1, Smart Hybrid, or Observatory visual radius with auto-shrink & zero clipping. */
  public computeVisualRadius(body: CelestialBody, bodies: CelestialBody[], view: ViewSettings): number {
    const trueR = Math.max(1e-7, body.radiusM * this.worldScale);
    if (view.visualScaleMode === "realistic") {
      return trueR;
    }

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

    // Smooth auto-shrink toward true 1:1 radius when zoomed close to this body
    if (view.autoScaleNearCamera) {
      const camDist = this.camera.position.distanceTo(this.toSceneVec(body.pos));
      const outerThresh = visR * 28;
      const innerThresh = trueR * 14;
      if (camDist < outerThresh) {
        const t = Math.max(0, Math.min(1, (camDist - innerThresh) / Math.max(1e-6, outerThresh - innerThresh)));
        visR = trueR + (visR - trueR) * t;
      }
    }

    // Strict nearest-neighbor clearance (prevents moons & inner planets clipping AND converges to 1:1 before collision!)
    let minDistUnits = Infinity;
    let nearestTrueSum = trueR;
    for (const other of bodies) {
      if (!other.alive || other.id === body.id) continue;
      const d = vecLen(vecSub(body.pos, other.pos)) * this.worldScale;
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

  /** Update live 3D Spawn Ghost Sphere + Predicted Orbit + Optional Launch Vector Arrow. */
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

  /** Project alive bodies to 2D screen coordinates + pixel radius + physical scale bar calibration. */
  public getScreenOverlaySnapshot(
    bodies: CelestialBody[],
    selectedId: string | null,
  ): ScreenOverlaySnapshot {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return { markers: [], metersPerPixel: 1e6 };

    const markers: ScreenMarker[] = [];
    const v = new THREE.Vector3();
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const targetDist = Math.max(1e-6, this.camera.position.distanceTo(this.controls.target));
    const unitsPerPixelAtTarget = (2 * targetDist * Math.tan(fovRad * 0.5)) / h;
    const metersPerPixel = unitsPerPixelAtTarget / this.worldScale;

    for (const b of bodies) {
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

  /** Hit-test both 3D planet meshes AND screen-space 1:1 pinpoint locator beacons. */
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

    // Fallback to screen-space pinpoint beacon picking so True 1:1 sub-pixel planets click effortlessly
    const snap = this.getScreenOverlaySnapshot(bodies, null);
    let bestId: string | null = null;
    let bestDist = 18;
    for (const m of snap.markers) {
      const d = Math.hypot(m.x - localX, m.y - localY);
      if (d < bestDist) {
        bestDist = d;
        bestId = m.id;
      }
    }
    return {
      bodyId: bestId,
      uv: ray.uv,
      point64: ray.point64,
    };
  }

  public showLaserBeam(from64: Vec3, to64: Vec3, colorHex: string): void {
    const a = this.toSceneVec(from64);
    const b = this.toSceneVec(to64);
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

    // Subtle Hubble-style horizontal & vertical diffraction flare on luminous stars/nuclei
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const hGrad = ctx.createLinearGradient(8, cy, 184, cy);
    hGrad.addColorStop(0, "rgba(0,0,0,0)");
    hGrad.addColorStop(0.5, `${colorHex}55`);
    hGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = hGrad;
    ctx.fillRect(8, cy - 1.5, 176, 3);
    const vGrad = ctx.createLinearGradient(cx, 8, cx, 184);
    vGrad.addColorStop(0, "rgba(0,0,0,0)");
    vGrad.addColorStop(0.5, `${colorHex}44`);
    vGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = vGrad;
    ctx.fillRect(cx - 1.5, 8, 3, 176);
    ctx.restore();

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
          uStarPositions: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
          uStarColors: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] },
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
          uStarPositions: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
          uStarColors: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] },
          uStarCount: { value: 0 },
          uAtmColor: { value: new THREE.Color(this.getDefaultAtmoColor(body)) },
          uAtmDensity: { value: isGas ? 0.85 : Math.min(1.1, Math.log10(1 + body.climate.surfacePressurePa / 4000) * 0.45) },
          uOblateness: { value: body.oblateness },
          uExposureBoost: { value: 1 },
        },
      }),
    );
  }

  private createBodyRecord(body: CelestialBody): BodyRenderRecord {
    const group = new THREE.Group();
    const isStar = body.category === "star" || body.subtype === "thorne_zytkow";
    const isBlackHole = body.subtype === "black_hole" || body.subtype === "micro_bh" || body.subtype === "quasar";
    const isWormhole = body.subtype === "wormhole";

    let mesh: THREE.Mesh;
    let clouds: THREE.Mesh | undefined;
    let atmosphere: THREE.Mesh | undefined;
    let surfaceTex: THREE.DataTexture | undefined;
    let surfaceRgba: Uint8Array | undefined;
    let dataTex: THREE.DataTexture | undefined;
    let dataRgba: Uint8Array | undefined;
    let corona: THREE.Sprite | undefined;
    let coronaShell: THREE.Mesh | undefined;
    let galaxyBulge: THREE.Sprite | undefined;
    let disk: THREE.Mesh | undefined;
    let lensedHalo: THREE.Sprite | undefined;
    let lensingRing: THREE.Mesh | undefined;
    let jets: THREE.Group | undefined;

    if (isBlackHole) {
      mesh = new THREE.Mesh(this.sharedLowSphereGeo, new THREE.MeshBasicMaterial({ color: "#000000" }));
      const dMat = new THREE.ShaderMaterial({
        vertexShader: SIMPLE_QUAD_VERT,
        fragmentShader: ACCRETION_DISK_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uInnerColor: { value: new THREE.Color(body.isGalaxyCore ? "#fef3c7" : "#e0f2fe") },
          uOuterColor: { value: new THREE.Color(body.subtype === "quasar" ? "#a855f7" : body.isGalaxyCore ? "#f59e0b" : "#38bdf8") },
          uIntensity: { value: body.subtype === "quasar" ? 1.45 : body.isGalaxyCore ? 1.15 : 1.05 },
        },
      });
      disk = new THREE.Mesh(this.sharedRingGeo, dMat);
      disk.rotation.x = Math.PI / 2 - 0.16;
      disk.scale.setScalar(3.8);
      group.add(disk);

      const haloMat = new THREE.SpriteMaterial({
        map: this.getRadialGlowTexture(body.subtype === "quasar" ? "#c084fc" : body.isGalaxyCore ? "#fde68a" : "#6366f1"),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      lensedHalo = new THREE.Sprite(haloMat);
      lensedHalo.scale.setScalar(3.1);
      group.add(lensedHalo);

      const haloPlaneMat = new THREE.ShaderMaterial({
        vertexShader: SIMPLE_QUAD_VERT,
        fragmentShader: LENSED_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(body.isGalaxyCore ? "#fde68a" : "#93c5fd") },
        },
      });
      lensingRing = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1), haloPlaneMat);
      group.add(lensingRing);

      if (body.isGalaxyCore) {
        galaxyBulge = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.getRadialGlowTexture(body.colorHex || "#fde68a"),
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        galaxyBulge.scale.setScalar(18);
        group.add(galaxyBulge);
      }

      if (body.subtype === "quasar") {
        jets = this.createPolarJets("#c084fc", 14);
        group.add(jets);
      }
    } else if (isWormhole) {
      mesh = new THREE.Mesh(
        this.sharedSphereGeo,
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
        this.sharedSphereGeo,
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
      coronaShell.scale.setScalar(1.12);
      group.add(coronaShell);

      corona = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.getRadialGlowTexture(body.colorHex),
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      corona.scale.setScalar(4.4);
      group.add(corona);

      if (body.subtype === "pulsar" || body.subtype === "magnetar") {
        jets = this.createPolarJets("#00e5ff", 9);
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
          uStarPositions: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
          uStarColors: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] },
          uStarRadii: { value: [1, 1, 1, 1] },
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
          uOblateness: { value: body.oblateness },
        },
      });
      mesh = new THREE.Mesh(this.sharedSphereGeo, pMat);

      if (body.climate.cloudCoverage > 0.08 && body.subtype !== "gas_giant" && body.subtype !== "ice_giant") {
        clouds = this.createCloudMesh(body);
        group.add(clouds);
      }

      if (body.climate.surfacePressurePa > 200 || body.subtype === "gas_giant" || body.subtype === "ice_giant") {
        atmosphere = this.createAtmoMesh(body);
        group.add(atmosphere);
      }
    }

    group.add(mesh);

    let rings: THREE.Mesh | undefined;
    if (body.rings) {
      rings = this.createRingMesh(body);
      group.add(rings);
    }

    this.scene.add(group);
    return {
      group,
      mesh,
      clouds,
      atmosphere,
      corona,
      coronaShell,
      galaxyBulge,
      disk,
      lensedHalo,
      lensingRing,
      rings,
      jets,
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
    };
  }

  private getVisualArchetype(body: CelestialBody): string {
    if (body.subtype === "black_hole" || body.subtype === "micro_bh" || body.subtype === "quasar") {
      return `bh:${body.subtype === "quasar" ? "q" : "b"}`;
    }
    if (body.subtype === "wormhole") return "wormhole";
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

  private createPolarJets(colorHex: string, length: number): THREE.Group {
    const g = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(0.32, length, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const top = new THREE.Mesh(coneGeo, mat);
    top.position.y = length * 0.5;
    top.rotation.x = Math.PI;
    const bot = new THREE.Mesh(coneGeo, mat);
    bot.position.y = -length * 0.5;
    g.add(top, bot);
    return g;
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
      return [
        R * Math.cos(dec) * Math.cos(ra),
        R * Math.sin(dec),
        R * Math.cos(dec) * Math.sin(ra),
      ];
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

  public renderFrame(
    engine: UniverseEngine,
    view: ViewSettings,
    selectedBodyId: string | null,
    realTimeSec: number,
  ): void {
    const t0 = performance.now();
    const bodies = engine.bodies;

    const focusBody =
      this.focusBodyId === "__barycenter__"
        ? null
        : (this.focusBodyId ? bodies.find((b) => b.id === this.focusBodyId && b.alive) : null) ??
          bodies.find((b) => b.alive);

    if (this.focusBodyId === "__barycenter__" && view.cameraMode !== "surface" && view.cameraMode !== "cockpit") {
      const bary = computeBarycenter(bodies);
      this.floatingOrigin64 = [...bary.pos];
      this.prevFocusPos = [...bary.pos];
    } else if (focusBody && view.cameraMode !== "surface" && view.cameraMode !== "cockpit") {
      this.floatingOrigin64 = [...focusBody.pos];
      this.prevFocusPos = [...focusBody.pos];
    }

    const targetBody =
      (selectedBodyId ? bodies.find((b) => b.id === selectedBodyId && b.alive) : null) ?? focusBody;

    const focusVisR = focusBody ? this.computeVisualRadius(focusBody, bodies, view) : 0.01;
    this.controls.minDistance = Math.max(1e-6, focusVisR * 1.32);

    // Smooth camera focus transition
    if (this.cameraAnimTargetPos && this.cameraAnimLookAt) {
      this.camera.position.lerp(this.cameraAnimTargetPos, 0.16);
      this.controls.target.lerp(this.cameraAnimLookAt, 0.16);
      if (this.camera.position.distanceTo(this.cameraAnimTargetPos) < Math.max(1e-5, focusVisR * 0.08)) {
        this.cameraAnimTargetPos = null;
        this.cameraAnimLookAt = null;
      }
    }

    this.skyDomeMesh.position.copy(this.camera.position);
    const skyMat = this.skyDomeMesh.material as THREE.ShaderMaterial;
    if (skyMat.uniforms?.uBrightness) {
      skyMat.uniforms.uBrightness.value = view.starfieldBrightness ?? 1.0;
    }

    this.starfieldPoints.position.copy(this.camera.position);
    const starfieldMat = this.starfieldPoints.material as THREE.ShaderMaterial;
    if (starfieldMat.uniforms?.uBrightness) {
      starfieldMat.uniforms.uBrightness.value = view.starfieldBrightness ?? 1.0;
    }
    if (starfieldMat.uniforms?.uTime) {
      starfieldMat.uniforms.uTime.value = realTimeSec;
    }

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

      const normal = new THREE.Vector3(
        Math.cos(this.surfaceLatRad) * Math.cos(this.surfaceLonRad),
        Math.sin(this.surfaceLatRad),
        Math.cos(this.surfaceLatRad) * Math.sin(this.surfaceLonRad),
      ).normalize();
      this.camera.position.copy(normal).multiplyScalar(visR * 1.08);
      const tangent = new THREE.Vector3(-Math.sin(this.surfaceLonRad), 0.14, Math.cos(this.surfaceLonRad)).normalize();
      this.camera.up.copy(normal);
      this.camera.lookAt(this.camera.position.clone().add(tangent));

      if (targetBody.climate.surfacePressurePa > 1000) {
        this.surfaceSkyMesh.visible = true;
        this.surfaceSkyMesh.position.copy(this.camera.position);
        const skyMat = this.surfaceSkyMesh.material as THREE.MeshBasicMaterial;
        skyMat.color.set(targetBody.composition.co2 > 0.3 ? "#d97746" : "#2b6cb0");
        skyMat.opacity = Math.min(0.6, Math.log10(1 + targetBody.climate.surfacePressurePa / 5000) * 0.25);
      }
    } else if (view.cameraMode === "cockpit" && targetBody) {
      this.controls.enabled = false;
      this.floatingOrigin64 = [...targetBody.pos];
      const visR = this.computeVisualRadius(targetBody, bodies, view);
      const speed = 0.04;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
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
      this.camera.position.copy(forward).multiplyScalar(-visR * 3.5).add(new THREE.Vector3(0, visR * 1.1, 0));
    } else {
      this.controls.enabled = true;
      this.camera.up.set(0, 1, 0);
      if (view.cameraMode === "cinematic" && targetBody) {
        this.cinematicAngle += 0.004;
        const r = 2.6 + 0.6 * Math.sin(this.cinematicAngle * 0.7);
        this.camera.position.set(
          Math.cos(this.cinematicAngle) * r,
          0.9 + 0.55 * Math.sin(this.cinematicAngle * 0.5),
          Math.sin(this.cinematicAngle) * r,
        );
      }
      this.controls.update();
    }

    const stars = bodies
      .filter((b) => b.alive && (b.luminosityW > 0 || b.customLightEmitter))
      .sort((a, b) => b.luminosityW - a.luminosityW)
      .slice(0, 4);

    const starPosVecs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const starColVecs = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
    const starRadii = [1, 1, 1, 1];
    for (let i = 0; i < stars.length; i++) {
      starPosVecs[i].copy(this.toSceneVec(stars[i].pos));
      starRadii[i] = this.computeVisualRadius(stars[i], bodies, view);
      const [r, g, b] = stars[i].customLightEmitter
        ? [1, 1, 1]
        : kelvinToRgb(stars[i].temperatureK || 5772);
      if (stars[i].customLightEmitter) {
        starColVecs[i].set(stars[i].colorHex);
      } else {
        starColVecs[i].setRGB(r, g, b);
      }
    }

    // Precompute scene positions & visual radii so analytical eclipse occluders stay frame-consistent
    const visRMap = new Map<string, number>();
    const scenePosMap = new Map<string, THREE.Vector3>();
    for (const b of bodies) {
      if (!b.alive) continue;
      visRMap.set(b.id, this.computeVisualRadius(b, bodies, view));
      scenePosMap.set(b.id, this.toSceneVec(b.pos));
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

    for (const body of bodies) {
      if (!body.alive) continue;
      aliveIds.add(body.id);

      const archetype = this.getVisualArchetype(body);
      let rec = this.bodyRecords.get(body.id);
      if (rec && rec.lastVisualArchetype !== archetype) {
        this.scene.remove(rec.group);
        rec.surfaceTex?.dispose();
        rec.dataTex?.dispose();
        if (rec.coronaShell) (rec.coronaShell.material as THREE.Material).dispose();
        if (rec.rings) {
          rec.rings.geometry.dispose();
          (rec.rings.material as THREE.Material).dispose();
        }
        rec = undefined;
      }
      if (!rec) {
        rec = this.createBodyRecord(body);
        this.bodyRecords.set(body.id, rec);
      }

      const scenePos = scenePosMap.get(body.id) ?? this.toSceneVec(body.pos);
      const visR = visRMap.get(body.id) ?? this.computeVisualRadius(body, bodies, view);
      rec.lastVisR = visR;
      rec.group.position.copy(scenePos);
      rec.mesh.scale.setScalar(visR);
      rec.mesh.rotation.y = body.rotAngleRad;
      rec.group.rotation.z = (body.axialTiltDeg * Math.PI) / 180;

      if (body.id === selectedBodyId) {
        this.selectionRing.visible = true;
        this.selectionRing.position.copy(scenePos);
        this.selectionRing.scale.setScalar(visR * 1.15);
      }

      const isNonPlanet =
        body.category === "star" || body.subtype === "black_hole" || body.subtype === "micro_bh" || body.subtype === "quasar" || body.subtype === "wormhole" || body.subtype === "pulsar" || body.subtype === "magnetar" || body.subtype === "white_dwarf";
      const isGas = body.subtype === "gas_giant" || body.subtype === "ice_giant";

      // Dynamic 3D cloud deck sync
      const wantsClouds = !isNonPlanet && !isGas && body.climate.cloudCoverage > 0.08;
      if (wantsClouds && !rec.clouds) {
        rec.clouds = this.createCloudMesh(body);
        rec.group.add(rec.clouds);
      } else if (!wantsClouds && rec.clouds) {
        rec.group.remove(rec.clouds);
        (rec.clouds.material as THREE.Material).dispose();
        rec.clouds = undefined;
      }
      if (rec.clouds) {
        rec.clouds.scale.setScalar(visR);
        rec.clouds.rotation.y =
          body.visualProfile === "venus"
            ? body.rotAngleRad * 1.35 + realTimeSec * 0.03
            : body.rotAngleRad * 1.04;
        const cMat = rec.clouds.material as THREE.ShaderMaterial;
        cMat.uniforms.uStarPositions.value = starPosVecs;
        cMat.uniforms.uStarColors.value = starColVecs;
        cMat.uniforms.uStarCount.value = stars.length;
        cMat.uniforms.uCloudOpacity.value =
          body.visualProfile === "earth"
            ? Math.min(0.88, body.climate.cloudCoverage * 1.45)
            : body.climate.cloudCoverage * 0.78;
        cMat.uniforms.uTime.value = realTimeSec;
        if (cMat.uniforms.uAmbientLight) cMat.uniforms.uAmbientLight.value = ambientLight;
        if (cMat.uniforms.uExposureBoost) cMat.uniforms.uExposureBoost.value = exposureBoost;
      }

      // Dynamic 3D atmospheric scattering shell sync
      const wantsAtmo = !isNonPlanet && (body.climate.surfacePressurePa > 200 || isGas);
      if (wantsAtmo && !rec.atmosphere) {
        rec.atmosphere = this.createAtmoMesh(body);
        rec.group.add(rec.atmosphere);
      } else if (!wantsAtmo && rec.atmosphere) {
        rec.group.remove(rec.atmosphere);
        (rec.atmosphere.material as THREE.Material).dispose();
        rec.atmosphere = undefined;
      }
      if (rec.atmosphere) {
        rec.atmosphere.scale.setScalar(visR);
        const aMat = rec.atmosphere.material as THREE.ShaderMaterial;
        aMat.uniforms.uStarPositions.value = starPosVecs;
        aMat.uniforms.uStarColors.value = starColVecs;
        aMat.uniforms.uStarCount.value = stars.length;
        aMat.uniforms.uAtmColor.value.set(this.getDefaultAtmoColor(body));
        aMat.uniforms.uAtmDensity.value = isGas ? 0.85 : Math.min(1.1, Math.log10(1 + body.climate.surfacePressurePa / 4000) * 0.45);
        aMat.uniforms.uOblateness.value = body.oblateness;
        if (aMat.uniforms.uExposureBoost) aMat.uniforms.uExposureBoost.value = exposureBoost;
      }

      // Sync planetary rings dynamically (detects add, remove, OR parameter customization!)
      const ringSig = this.getRingSignature(body);
      if (body.rings && (!rec.rings || rec.lastRingSig !== ringSig)) {
        if (rec.rings) {
          rec.group.remove(rec.rings);
          rec.rings.geometry.dispose();
          (rec.rings.material as THREE.Material).dispose();
        }
        rec.rings = this.createRingMesh(body);
        rec.lastRingSig = ringSig;
        rec.group.add(rec.rings);
      } else if (!body.rings && rec.rings) {
        rec.group.remove(rec.rings);
        rec.rings.geometry.dispose();
        (rec.rings.material as THREE.Material).dispose();
        rec.rings = undefined;
        rec.lastRingSig = "";
      }
      if (rec.rings) {
        rec.rings.scale.setScalar(visR);
        const rMat = rec.rings.material as THREE.ShaderMaterial;
        rMat.uniforms.uTime.value = realTimeSec;
        rMat.uniforms.uRingStyle.value = this.getRingStyleCode(body.rings?.style);
        rMat.uniforms.uPlanetOblateness.value = body.oblateness;
        rMat.uniforms.uPlanetPosWorld.value.copy(scenePos);
        rMat.uniforms.uPlanetRadiusWorld.value = visR;
        if (stars.length > 0) {
          rMat.uniforms.uStarPosWorld.value.copy(starPosVecs[0]);
          rMat.uniforms.uStarRadiusWorld.value = starRadii[0];
        }
      }

      if (body.megastructure?.kind === "dyson_swarm" && !rec.dysonShell) {
        rec.dysonShell = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.55, 2),
          new THREE.MeshBasicMaterial({ color: "#fbbf24", wireframe: true, transparent: true, opacity: 0.42 }),
        );
        rec.group.add(rec.dysonShell);
      }
      if (rec.dysonShell) {
        rec.dysonShell.scale.setScalar(visR);
        rec.dysonShell.rotation.y = realTimeSec * 0.25;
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
          rec.group.add(rec.magneticLines);
        }
        rec.magneticLines.visible = true;
        rec.magneticLines.scale.setScalar(visR);
      } else if (rec.magneticLines) {
        rec.magneticLines.visible = false;
      }

      const parent = findDominantParent(body, bodies);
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
        if (mat.uniforms.uDysonDim) {
          mat.uniforms.uDysonDim.value = dysonDim;
        }
        if (mat.uniforms.uSurfaceMap && rec.surfaceTex && rec.surfaceRgba && rec.dataTex && rec.dataRgba) {
          mat.uniforms.uStarPositions.value = starPosVecs;
          mat.uniforms.uStarColors.value = starColVecs;
          mat.uniforms.uStarRadii.value = starRadii;
          mat.uniforms.uStarCount.value = stars.length;
          mat.uniforms.uEclipseEnabled.value = view.showEclipseShadows ? 1 : 0;

          // Collect up to 2 nearest eclipse occluders (parent planet / major moons)
          const occVecs = [new THREE.Vector4(), new THREE.Vector4()];
          let occCount = 0;
          if (view.showEclipseShadows && stars.length > 0) {
            const nearby = bodies
              .filter((o) => o.alive && o.id !== body.id && o.category !== "star" && o.category !== "asteroid")
              .map((o) => {
                const sp = scenePosMap.get(o.id);
                return sp ? { o, sp, d: scenePos.distanceTo(sp) } : null;
              })
              .filter((x): x is { o: CelestialBody; sp: THREE.Vector3; d: number } => Boolean(x))
              .sort((a, b) => a.d - b.d);
            for (let k = 0; k < Math.min(2, nearby.length); k++) {
              const rOcc = visRMap.get(nearby[k].o.id) ?? 0;
              occVecs[k].set(nearby[k].sp.x, nearby[k].sp.y, nearby[k].sp.z, rOcc);
              occCount += 1;
            }
          }
          mat.uniforms.uOccluders.value = occVecs;
          mat.uniforms.uOccluderCount.value = occCount;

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
            const ox = Math.cos(w.originLatRad) * Math.cos(w.originLonRad);
            const oy = Math.sin(w.originLatRad);
            const oz = Math.cos(w.originLatRad) * Math.sin(w.originLonRad);
            mat.uniforms.uSeismicOrigin.value.set(ox, oy, oz);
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
            if (rec.lastHeroKey !== heroKey) {
              const pair = getOrCreateHeroTextures(profile, body.textureSeed);
              mat.uniforms.uHeroMap.value = pair.colorTex;
              mat.uniforms.uHeroDataMap.value = pair.dataTex;
              rec.lastHeroKey = heroKey;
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
        rec.coronaShell.scale.setScalar(visR * 1.12);
        const csMat = rec.coronaShell.material as THREE.ShaderMaterial;
        csMat.uniforms.uStarColor.value.set(body.colorHex);
        csMat.uniforms.uStarTempK.value = body.temperatureK;
        csMat.uniforms.uStarBrightness.value = starBrightness;
        csMat.uniforms.uTime.value = realTimeSec;
        csMat.uniforms.uDysonDim.value = dysonDim;
      }
      if (rec.corona) {
        rec.corona.scale.setScalar(visR * (body.category === "star" ? 3.8 + starBrightness * 0.9 : 3.0));
        const spMat = rec.corona.material as THREE.SpriteMaterial;
        spMat.opacity = Math.min(1.0, 0.58 * starBrightness * dysonDim);
        if (body.category === "star") {
          spMat.map = this.getRadialGlowTexture(body.colorHex);
        }
      }
      if (rec.lensedHalo) {
        rec.lensedHalo.scale.setScalar(visR * 3.1);
      }
      if (rec.galaxyBulge) {
        const bulgeUnits = Math.max(visR * 6, (body.haloNfw?.scaleRadiusM ?? 5e11) * this.worldScale * 0.95);
        rec.galaxyBulge.scale.setScalar(bulgeUnits);
      }
      if (rec.lensingRing) {
        rec.lensingRing.quaternion.copy(this.camera.quaternion);
        rec.lensingRing.scale.setScalar(visR);
        (rec.lensingRing.material as THREE.ShaderMaterial).uniforms.uTime.value = realTimeSec;
      }
      if (rec.disk) {
        rec.disk.scale.setScalar(visR * (body.isGalaxyCore ? 5.2 : 3.8));
        (rec.disk.material as THREE.ShaderMaterial).uniforms.uTime.value = realTimeSec;
      }
      if (rec.jets) {
        rec.jets.scale.setScalar(visR);
        rec.jets.rotation.y = body.rotAngleRad;
      }

      this.syncTrailLine(body, view.showTrails);
      this.syncVelocityArrow(body, scenePos, visR, view.showVelocityVectors);
    }

    for (const [id, rec] of this.bodyRecords.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(rec.group);
        rec.surfaceTex?.dispose();
        rec.dataTex?.dispose();
        if (rec.coronaShell) (rec.coronaShell.material as THREE.Material).dispose();
        if (rec.rings) {
          rec.rings.geometry.dispose();
          (rec.rings.material as THREE.Material).dispose();
        }
        this.bodyRecords.delete(id);
        const tl = this.trailLines.get(id);
        if (tl) {
          this.scene.remove(tl);
          tl.geometry.dispose();
          this.trailLines.delete(id);
        }
        const pl = this.predLines.get(id);
        if (pl) {
          this.scene.remove(pl);
          pl.geometry.dispose();
          this.predLines.delete(id);
        }
        const arr = this.velocityArrows.get(id);
        if (arr) {
          this.scene.remove(arr);
          this.velocityArrows.delete(id);
        }
      }
    }

    for (const pl of this.predLines.values()) pl.visible = false;
    if (view.showPredictiveOrbits && targetBody && !targetBody.pinned) {
      const pred = predictTrajectory(targetBody, bodies, engine.settings, 88, 86400);
      if (pred.points.length > 2) {
        let line = this.predLines.get(targetBody.id);
        const pts = pred.points.map((p) => this.toSceneVec(p));
        const color = pred.impactPoint ? "#f43f5e" : pred.escaped ? "#38bdf8" : "#34d399";
        if (!line) {
          line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.78 }),
          );
          this.scene.add(line);
          this.predLines.set(targetBody.id, line);
        } else {
          line.geometry.setFromPoints(pts);
          (line.material as THREE.LineBasicMaterial).color.set(color);
          line.visible = true;
        }
      }
    }

    const camSpan = Math.max(0.05, this.camera.position.distanceTo(this.controls.target));

    this.clearGroupSafely(this.lagrangeGroup);
    if (view.showLagrangePoints && targetBody) {
      const parent = findDominantParent(targetBody, bodies);
      if (parent) {
        const lps = computeLagrangePoints(parent, targetBody);
        for (const lp of lps) {
          const m = new THREE.Mesh(
            this.sharedLowSphereGeo,
            new THREE.MeshBasicMaterial({ color: lp.label === "L4" || lp.label === "L5" ? "#34d399" : "#fbbf24" }),
          );
          m.position.copy(this.toSceneVec(lp.pos));
          m.scale.setScalar(Math.max(0.015, camSpan * 0.008));
          this.lagrangeGroup.add(m);
        }
      }
    }

    if (view.showBarycenters) {
      const bary = computeBarycenter(bodies);
      this.barycenterMarker.position.copy(this.toSceneVec(bary.pos));
      this.barycenterMarker.scale.setScalar(Math.max(0.2, camSpan * 0.08));
      this.barycenterMarker.visible = true;
    } else {
      this.barycenterMarker.visible = false;
    }

    this.clearGroupSafely(this.hzGroup);
    if ((view.showHabitableZone || view.showFrostLine) && stars.length > 0) {
      const luminousStars = stars.filter((s) => s.luminosityW > 1e-5 * 3.828e26);
      for (const st of luminousStars.slice(0, 2)) {
        const hz = computeHabitableZone(st);
        const starScene = this.toSceneVec(st.pos);
        if (view.showHabitableZone) {
          const addBand = (rInM: number, rOutM: number, color: string, opacity: number, order = -5) => {
            const rIn = rInM * this.worldScale;
            const rOut = rOutM * this.worldScale;
            if (rOut <= rIn || rOut <= 1e-5) return;
            const geo = new THREE.RingGeometry(rIn, rOut, 112, 1);
            geo.rotateX(-Math.PI / 2);
            const m = new THREE.Mesh(
              geo,
              new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity,
                depthWrite: false,
                side: THREE.DoubleSide,
              }),
            );
            m.renderOrder = order;
            m.position.copy(starScene);
            this.hzGroup.add(m);
          };
          // Warm Optimistic HZ (Recent Venus -> Runaway Greenhouse)
          addBand(hz.optInnerM, hz.consInnerM, "#f59e0b", 0.1, -6);
          // Conservative HZ core (Runaway Greenhouse -> Maximum Greenhouse)
          addBand(hz.consInnerM, hz.consOuterM, "#22c55e", 0.17, -5);
          addBand(hz.consInnerM * 0.992, hz.consInnerM * 1.008, "#4ade80", 0.42, -4);
          addBand(hz.consOuterM * 0.994, hz.consOuterM * 1.006, "#4ade80", 0.42, -4);
          // Cool Optimistic HZ (Maximum Greenhouse -> Early Mars)
          addBand(hz.consOuterM, hz.optOuterM, "#14b8a6", 0.1, -6);
        }
        if (view.showFrostLine) {
          const rFrost = hz.frostLineM * this.worldScale;
          const flGeo = new THREE.RingGeometry(rFrost * 0.985, rFrost * 1.015, 96, 1);
          flGeo.rotateX(-Math.PI / 2);
          const flMesh = new THREE.Mesh(
            flGeo,
            new THREE.MeshBasicMaterial({
              color: "#38bdf8",
              transparent: true,
              opacity: 0.38,
              depthWrite: false,
              side: THREE.DoubleSide,
            }),
          );
          flMesh.renderOrder = -4;
          flMesh.position.copy(starScene);
          this.hzGroup.add(flMesh);
        }
      }
    }

    this.spacetimeGridMesh.visible = view.showSpacetimeGrid;
    if (view.showSpacetimeGrid) {
      const gridScale = Math.max(0.1, camSpan / 22);
      this.spacetimeGridMesh.scale.setScalar(gridScale);
      const posAttr = this.spacetimeGridMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const gx = posAttr.getX(i) * gridScale;
        const gz = posAttr.getZ(i) * gridScale;
        let well = 0;
        for (const b of bodies) {
          if (!b.alive) continue;
          const sp = this.toSceneVec(b.pos);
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

    const debCount = Math.min(12000, engine.debris.length);
    for (let i = 0; i < debCount; i++) {
      const d = engine.debris[i];
      const sp = this.toSceneVec(d.pos);
      this.debrisPositions[i * 3] = sp.x;
      this.debrisPositions[i * 3 + 1] = sp.y;
      this.debrisPositions[i * 3 + 2] = sp.z;
      this.tmpColor.set(d.colorHex);
      this.debrisColors[i * 3] = this.tmpColor.r;
      this.debrisColors[i * 3 + 1] = this.tmpColor.g;
      this.debrisColors[i * 3 + 2] = this.tmpColor.b;
      const sb = d.starburst ?? 0;
      this.debrisSizes[i] = (d.visualSize ?? 1.0) * (1 + sb * 0.9);
      this.debrisKinds[i] = d.kind === "nebula" ? 1 : sb > 0.35 ? 2 : 0;
    }
    this.debrisPoints.geometry.attributes.position.needsUpdate = true;
    this.debrisPoints.geometry.attributes.color.needsUpdate = true;
    this.debrisPoints.geometry.attributes.aSize.needsUpdate = true;
    this.debrisPoints.geometry.attributes.aKind.needsUpdate = true;
    this.debrisPoints.geometry.setDrawRange(0, debCount);

    this.clearGroupSafely(this.shockwaveGroup);
    for (const sw of engine.shockwaves) {
      const realAge = sw.realAgeS ?? 0;
      const realDur = Math.max(0.5, sw.realDurationS ?? 5);
      const frac = Math.min(1, realAge / realDur);
      const ease = 1 - Math.pow(1 - frac, 2.2);
      const baseR = Math.max(0.06, sw.maxRadiusM * this.worldScale);
      const rVis = Math.max(0.03, baseR * ease);
      const swPos = this.toSceneVec(sw.pos);

      if (sw.kind === "grb") {
        const beamH = rVis * 1.9;
        const beamGeo = new THREE.CylinderGeometry(baseR * 0.015, baseR * 0.09, beamH, 20, 1, true);
        const beamMat = new THREE.ShaderMaterial({
          vertexShader: GRB_JET_VERT,
          fragmentShader: GRB_JET_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uColor: { value: new THREE.Color(sw.colorHex) },
            uProgress: { value: frac },
            uTime: { value: realTimeSec },
          },
        });
        const topJet = new THREE.Mesh(beamGeo, beamMat);
        topJet.position.copy(swPos).add(new THREE.Vector3(0, beamH * 0.5, 0));
        this.shockwaveGroup.add(topJet);

        const botJet = new THREE.Mesh(beamGeo.clone(), beamMat.clone());
        botJet.rotation.x = Math.PI;
        botJet.position.copy(swPos).add(new THREE.Vector3(0, -beamH * 0.5, 0));
        this.shockwaveGroup.add(botJet);
        continue;
      }

      // Primary volumetric plasma shock shell
      const shellMat = new THREE.ShaderMaterial({
        vertexShader: SHOCKWAVE_SHELL_VERT,
        fragmentShader: SHOCKWAVE_SHELL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColorPrimary: { value: new THREE.Color(sw.colorHex) },
          uColorSecondary: { value: new THREE.Color(sw.secondaryColorHex ?? sw.colorHex) },
          uProgress: { value: frac },
          uTime: { value: realTimeSec },
        },
      });
      const outer = new THREE.Mesh(this.sharedSphereGeo, shellMat);
      outer.position.copy(swPos);
      outer.scale.setScalar(rVis);
      this.shockwaveGroup.add(outer);

      // Inner reverse-shock core shell for Supernovae, Kilonovae & Planetary Nebulae
      if (sw.kind === "supernova" || sw.kind === "kilonova" || sw.kind === "nebula") {
        const innerMat = shellMat.clone();
        innerMat.uniforms.uColorPrimary.value = new THREE.Color(sw.secondaryColorHex ?? "#fde047");
        innerMat.uniforms.uColorSecondary.value = new THREE.Color("#ffffff");
        innerMat.uniforms.uProgress.value = Math.min(1, frac * 1.15);
        const inner = new THREE.Mesh(this.sharedSphereGeo, innerMat);
        inner.position.copy(swPos);
        inner.scale.setScalar(rVis * 0.62);
        this.shockwaveGroup.add(inner);
      }

      // SN 1987A-style circumstellar equatorial ring
      if (sw.hasRing) {
        const rGeo = new THREE.RingGeometry(0.76, 0.96, 64, 1);
        rGeo.rotateX(-Math.PI / 2 + 0.35);
        const ringM = new THREE.Mesh(
          rGeo,
          new THREE.MeshBasicMaterial({
            color: sw.secondaryColorHex ?? "#38bdf8",
            transparent: true,
            opacity: (1 - frac) * 0.55,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        ringM.position.copy(swPos);
        ringM.scale.setScalar(rVis * 1.18);
        this.shockwaveGroup.add(ringM);
      }
    }

    this.clearGroupSafely(this.timeBubbleGroup);
    for (const tb of engine.timeBubbles) {
      const m = new THREE.Mesh(
        this.sharedLowSphereGeo,
        new THREE.MeshBasicMaterial({
          color: tb.timeFactor > 1 ? "#00e5ff" : "#a855f7",
          wireframe: true,
          transparent: true,
          opacity: 0.28,
        }),
      );
      m.position.copy(this.toSceneVec(tb.pos));
      m.scale.setScalar(Math.max(0.25, tb.radiusM * this.worldScale));
      this.timeBubbleGroup.add(m);
    }

    this.clearGroupSafely(this.massStreamGroup);
    for (const ms of engine.massStreams) {
      const donor = bodies.find((b) => b.id === ms.donorId && b.alive);
      const acc = bodies.find((b) => b.id === ms.accretorId && b.alive);
      if (donor && acc) {
        const pA = this.toSceneVec(donor.pos);
        const pB = this.toSceneVec(acc.pos);
        const mid = pA.clone().lerp(pB, 0.5).add(new THREE.Vector3(0, 0.08, 0.08));
        const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
        const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
        this.massStreamGroup.add(
          new THREE.Line(geo, new THREE.LineBasicMaterial({ color: ms.colorHex, transparent: true, opacity: 0.85 })),
        );
      }
    }

    this.updateConstellations(view);
    const bloom = view.bloomIntensity ?? 0.72;
    this.bloomPass.threshold = 0.76;
    if (bloom > 0.02) {
      this.bloomPass.strength = bloom * 0.44;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    engine.stats.renderMs = performance.now() - t0;
  }

  private syncTrailLine(body: CelestialBody, show: boolean): void {
    let line = this.trailLines.get(body.id);
    if (!show || body.trail.length < 2) {
      if (line) line.visible = false;
      return;
    }
    const pts = body.trail.map((p) => this.toSceneVec(p));
    this.tmpColor.set(body.colorHex);
    const colArr = new Float32Array(pts.length * 3);
    const denom = Math.max(1, pts.length - 1);
    for (let i = 0; i < pts.length; i++) {
      const fade = 0.08 + 0.92 * Math.pow(i / denom, 1.4);
      colArr[i * 3] = this.tmpColor.r * fade;
      colArr[i * 3 + 1] = this.tmpColor.g * fade;
      colArr[i * 3 + 2] = this.tmpColor.b * fade;
    }
    if (!line) {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      geo.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
      });
      line = new THREE.Line(geo, mat);
      this.scene.add(line);
      this.trailLines.set(body.id, line);
    } else {
      line.geometry.setFromPoints(pts);
      line.geometry.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
      line.visible = true;
    }
  }

  private syncVelocityArrow(body: CelestialBody, scenePos: THREE.Vector3, visR: number, show: boolean): void {
    let arr = this.velocityArrows.get(body.id);
    if (!show) {
      if (arr) arr.visible = false;
      return;
    }
    const spd = vecLen(body.vel);
    if (spd < 1) return;
    const dir = new THREE.Vector3(body.vel[0] / spd, body.vel[1] / spd, body.vel[2] / spd);
    const camDist = Math.max(0.01, this.camera.position.distanceTo(scenePos));
    const len = Math.max(visR * 2.4, Math.min(camDist * 0.25, Math.max(camDist * 0.04, Math.log10(1 + spd / 1000) * camDist * 0.03)));
    if (!arr) {
      arr = new THREE.ArrowHelper(dir, scenePos, len, 0x00e5ff, len * 0.25, len * 0.14);
      this.scene.add(arr);
      this.velocityArrows.set(body.id, arr);
    } else {
      arr.position.copy(scenePos);
      arr.setDirection(dir);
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
    return new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.42 }),
    );
  }

  public dispose(): void {
    this.clearGroupSafely(this.lagrangeGroup);
    this.clearGroupSafely(this.hzGroup);
    this.clearGroupSafely(this.shockwaveGroup);
    this.clearGroupSafely(this.timeBubbleGroup);
    this.clearGroupSafely(this.massStreamGroup);
    this.controls.dispose();
    this.sharedSphereGeo.dispose();
    this.sharedCloudGeo.dispose();
    this.sharedAtmoGeo.dispose();
    this.sharedLowSphereGeo.dispose();
    this.sharedRingGeo.dispose();
    for (const tex of this.coronaTextures.values()) tex.dispose();
    for (const rec of this.bodyRecords.values()) {
      rec.surfaceTex?.dispose();
      rec.dataTex?.dispose();
      if (rec.coronaShell) (rec.coronaShell.material as THREE.Material).dispose();
    }
    this.bloomPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { G_SI, vecSub };
