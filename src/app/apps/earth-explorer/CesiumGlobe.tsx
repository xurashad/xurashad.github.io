"use client";

import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";
import { useCelestialQuality } from "@/lib/celestialPerformance";

/* Types */
export interface CameraInfo {
  lat: number;
  lon: number;
  alt: number;
  heading: number;
  pitch: number;
}

export type MapStyle =
  | "satellite"
  | "street"
  | "topo"
  | "dark"
  | "light"
  | "night"
  | "natgeo"
  | "ocean";

export interface RulerPoint {
  lat: number;
  lon: number;
}

export interface RulerState {
  points: RulerPoint[];
  totalKm: number;
}

export interface CesiumGlobeHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  toggleTilt: () => void;
  undoRulerPoint: () => void;
  clearRuler: () => void;
  captureSnapshot: () => Promise<boolean>;
}

interface CesiumGlobeProps {
  onCameraChange: (info: CameraInfo) => void;
  onReady: () => void;
  onSurfaceTap: (lat: number, lon: number) => void;
  onRulerChange?: (state: RulerState) => void;
  rulerActive?: boolean;
  initialView?: { lat: number; lon: number; alt: number };
  flyToTarget: { lat: number; lon: number; alt?: number; name?: string } | null;
  enableLighting: boolean;
  solarTimeOffsetHours?: number;
  enableAtmosphere: boolean;
  enableAutoRotate: boolean;
  showLabels: boolean;
  mapStyle: MapStyle;
}

/* Haversine geodesic distance in km */
function haversineKm(a: RulerPoint, b: RulerPoint): number {
  const R = 6371.0088;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function computeTotalKm(pts: RulerPoint[]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    sum += haversineKm(pts[i - 1], pts[i]);
  }
  return sum;
}

/* Cesium CDN */
const CESIUM_VERSION = "1.122";
const CESIUM_BASE = `https://cesium.com/downloads/cesiumjs/releases/${CESIUM_VERSION}/Build/Cesium`;

type CesiumClass = new (...args: unknown[]) => unknown;

interface CesiumEvent {
  addEventListener(fn: () => void): void;
  removeEventListener(fn: () => void): void;
}

interface CesiumCamera {
  positionCartographic?: { latitude: number; longitude: number; height: number };
  position: unknown;
  heading: number;
  pitch: number;
  percentageChanged: number;
  changed: CesiumEvent;
  moveEnd: CesiumEvent;
  zoomIn(amount: number): void;
  zoomOut(amount: number): void;
  flyTo(options: Record<string, unknown>): void;
  setView(options: Record<string, unknown>): void;
  pickEllipsoid(pos: unknown, ellipsoid: unknown): unknown;
  rotate(axis: unknown, angle: number): void;
}

interface CesiumViewerInstance {
  resolutionScale: number;
  camera: CesiumCamera;
  entities: {
    add(opts: Record<string, unknown>): CesiumEntityInstance;
    remove(entity: CesiumEntityInstance): void;
  };
  imageryLayers: {
    removeAll(): void;
    addImageryProvider(provider: unknown): void;
  };
  clock: {
    currentTime: unknown;
    shouldAnimate: boolean;
    onTick: CesiumEvent;
  };
  scene: {
    camera: CesiumCamera;
    canvas: HTMLCanvasElement;
    globe: { ellipsoid: unknown; enableLighting: boolean };
    skyAtmosphere?: { show: boolean };
    requestRender(): void;
    render(): void;
  };
  resize(): void;
  isDestroyed(): boolean;
  destroy(): void;
}

interface CesiumEntityInstance {
  show: boolean;
}

interface CesiumScreenSpaceHandler {
  setInputAction(fn: (ev: { position: unknown }) => void, type: number): void;
  destroy(): void;
}

interface CesiumGlobal {
  UrlTemplateImageryProvider: CesiumClass;
  Viewer: new (container: HTMLElement, options: Record<string, unknown>) => CesiumViewerInstance;
  EllipsoidTerrainProvider: CesiumClass;
  SkyBox: CesiumClass;
  SkyAtmosphere: CesiumClass;
  ScreenSpaceEventHandler: new (canvas: HTMLCanvasElement) => CesiumScreenSpaceHandler;
  ScreenSpaceEventType: { LEFT_CLICK: number };
  Cartesian3: {
    fromDegrees(lon: number, lat: number, height?: number): unknown;
    fromDegreesArray(coords: number[]): unknown;
    UNIT_Z: unknown;
  };
  Cartesian2: CesiumClass;
  Cartographic: { fromCartesian(cartesian: unknown): { latitude: number; longitude: number } };
  JulianDate: { fromDate(date: Date): unknown };
  Math: { toDegrees(rad: number): number; toRadians(deg: number): number };
  Color: {
    fromCssColorString(css: string): { withAlpha(alpha: number): unknown };
    WHITE: unknown;
    BLACK: unknown;
  };
  PolylineGlowMaterialProperty: CesiumClass;
  LabelStyle: { FILL_AND_OUTLINE: unknown };
  HorizontalOrigin: { CENTER: unknown };
  VerticalOrigin: { CENTER: unknown; BOTTOM: unknown };
  NearFarScalar: CesiumClass;
  DistanceDisplayCondition: CesiumClass;
  EasingFunction: { CUBIC_IN_OUT: unknown };
}

type WindowWithCesium = Window & {
  Cesium?: CesiumGlobal;
  CESIUM_BASE_URL?: string;
};

let cesiumLoadPromise: Promise<void> | null = null;

function loadCesium(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if ((window as WindowWithCesium).Cesium) return Promise.resolve();
  if (cesiumLoadPromise) return cesiumLoadPromise;

  cesiumLoadPromise = new Promise((resolve, reject) => {
    const cssId = "cesium-widgets-css";
    if (!document.getElementById(cssId)) {
      const link = document.createElement("link");
      link.id = cssId;
      link.rel = "stylesheet";
      link.href = `${CESIUM_BASE}/Widgets/widgets.css`;
      document.head.appendChild(link);
    }

    const scriptId = "cesium-js-cdn";
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          cesiumLoadPromise = null;
          reject(new Error("Failed to load CesiumJS from CDN"));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = `${CESIUM_BASE}/Cesium.js`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      cesiumLoadPromise = null;
      reject(new Error("Failed to load CesiumJS from CDN"));
    };
    document.head.appendChild(script);
  });
  return cesiumLoadPromise;
}

function createImageryProvider(Cesium: CesiumGlobal, style: MapStyle) {
  switch (style) {
    case "satellite":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        credit: "Esri, Maxar, Earthstar Geographics, USDA, USGS",
        maximumLevel: 19,
      });
    case "street":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        credit: "Esri, HERE, Garmin, USGS, Intermap, INCREMENT P, NRCan, METI",
        maximumLevel: 19,
      });
    case "topo":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
        credit: "Esri, HERE, Garmin, Intermap, increment P Corp., GEBCO, USGS, FAO, NPS",
        maximumLevel: 19,
      });
    case "dark":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        credit: "Esri, HERE, Garmin, © OpenStreetMap contributors",
        maximumLevel: 16,
      });
    case "light":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        credit: "Esri, HERE, Garmin, © OpenStreetMap contributors",
        maximumLevel: 16,
      });
    case "night":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png",
        credit: "NASA Earth Science Data Systems / VIIRS Black Marble",
        maximumLevel: 8,
      });
    case "natgeo":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}",
        credit: "National Geographic, Esri, DeLorme, HERE, UNEP-WCMC, USGS, NASA, ESA",
        maximumLevel: 16,
      });
    case "ocean":
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}",
        credit: "Esri, GEBCO, NOAA, National Geographic, DeLorme, HERE, Geonames.org",
        maximumLevel: 13,
      });
    default:
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        credit: "Esri, Maxar, Earthstar Geographics",
        maximumLevel: 19,
      });
  }
}

function createLabelsOverlayProvider(Cesium: CesiumGlobal) {
  return new Cesium.UrlTemplateImageryProvider({
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    credit: "Esri, HERE, Garmin, © OpenStreetMap contributors",
    maximumLevel: 19,
  });
}

function computeResolutionScale(quality: "high" | "balanced" | "lite"): number {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const clamped = Math.min(dpr, 2);
  if (quality === "lite") return Math.min(clamped, 1.15);
  if (quality === "balanced") return Math.min(clamped, 1.5);
  return clamped;
}

/* Component */
const CesiumGlobe = forwardRef<CesiumGlobeHandle, CesiumGlobeProps>(function CesiumGlobe(
  {
    onCameraChange,
    onReady,
    onSurfaceTap,
    onRulerChange,
    rulerActive = false,
    initialView,
    flyToTarget,
    enableLighting,
    solarTimeOffsetHours = 0,
    enableAtmosphere,
    enableAutoRotate,
    showLabels,
    mapStyle,
  },
  ref
) {
  const { quality } = useCelestialQuality();
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<CesiumViewerInstance | null>(null);
  const labelEntityRef = useRef<CesiumEntityInstance | null>(null);
  const markerEntityRef = useRef<CesiumEntityInstance | null>(null);
  const rulerEntitiesRef = useRef<CesiumEntityInstance[]>([]);
  const rulerPointsRef = useRef<RulerPoint[]>([]);
  const rulerActiveRef = useRef(rulerActive);
  const onSurfaceTapRef = useRef(onSurfaceTap);
  const onRulerChangeRef = useRef(onRulerChange);
  const onCameraChangeRef = useRef(onCameraChange);
  const clickHandlerRef = useRef<CesiumScreenSpaceHandler | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const lastCamRef = useRef<CameraInfo | null>(null);
  const camRafRef = useRef<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    rulerActiveRef.current = rulerActive;
  }, [rulerActive]);
  useEffect(() => {
    onSurfaceTapRef.current = onSurfaceTap;
  }, [onSurfaceTap]);
  useEffect(() => {
    onRulerChangeRef.current = onRulerChange;
  }, [onRulerChange]);
  useEffect(() => {
    onCameraChangeRef.current = onCameraChange;
  }, [onCameraChange]);

  /* Redraw geodesic ruler polyline and markers */
  const syncRulerEntities = () => {
    const viewer = viewerRef.current;
    const Cesium = (window as WindowWithCesium).Cesium;
    if (!viewer || viewer.isDestroyed() || !Cesium) return;

    rulerEntitiesRef.current.forEach((ent) => viewer.entities.remove(ent));
    rulerEntitiesRef.current = [];

    const pts = rulerPointsRef.current;
    pts.forEach((pt, idx) => {
      const e = viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(pt.lon, pt.lat),
        point: {
          pixelSize: idx === 0 || idx === pts.length - 1 ? 10 : 8,
          color: Cesium.Color.fromCssColorString("#f59e0b"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: `${idx + 1}`,
          font: "bold 11px 'JetBrains Mono', monospace",
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -10),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
      rulerEntitiesRef.current.push(e);
    });

    if (pts.length >= 2) {
      const flat: number[] = [];
      for (const p of pts) {
        flat.push(p.lon, p.lat);
      }
      const line = viewer.entities.add({
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray(flat),
          width: 3.5,
          clampToGround: false,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.25,
            color: Cesium.Color.fromCssColorString("#fbbf24"),
          }),
        },
      });
      rulerEntitiesRef.current.push(line);
    }

    viewer.scene.requestRender();
    onRulerChangeRef.current?.({
      points: [...pts],
      totalKm: computeTotalKm(pts),
    });
  };

  /* Expose camera, ruler & snapshot actions via ref */
  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      const carto = viewerRef.current?.camera.positionCartographic;
      if (!viewerRef.current || !carto) return;
      viewerRef.current.camera.zoomIn(Math.max(1000, carto.height * 0.4));
      viewerRef.current.scene.requestRender();
    },
    zoomOut: () => {
      const carto = viewerRef.current?.camera.positionCartographic;
      if (!viewerRef.current || !carto) return;
      viewerRef.current.camera.zoomOut(Math.max(2000, carto.height * 0.4));
      viewerRef.current.scene.requestRender();
    },
    resetNorth: () => {
      if (!viewerRef.current) return;
      const cam = viewerRef.current.camera;
      cam.flyTo({
        destination: cam.position,
        orientation: {
          heading: 0,
          pitch: cam.pitch,
          roll: 0,
        },
        duration: 0.8,
      });
    },
    toggleTilt: () => {
      if (!viewerRef.current) return;
      const Cesium = (window as WindowWithCesium).Cesium;
      if (!Cesium) return;
      const cam = viewerRef.current.camera;
      const curPitchDeg = Cesium.Math.toDegrees(cam.pitch);
      const targetPitch =
        curPitchDeg > -60 ? Cesium.Math.toRadians(-90) : Cesium.Math.toRadians(-45);
      cam.flyTo({
        destination: cam.position,
        orientation: {
          heading: cam.heading,
          pitch: targetPitch,
          roll: 0,
        },
        duration: 0.8,
      });
    },
    undoRulerPoint: () => {
      if (rulerPointsRef.current.length === 0) return;
      rulerPointsRef.current = rulerPointsRef.current.slice(0, -1);
      syncRulerEntities();
    },
    clearRuler: () => {
      rulerPointsRef.current = [];
      syncRulerEntities();
    },
    captureSnapshot: async () => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return false;
      try {
        // Render synchronously and encode immediately before WebGL clears buffer
        viewer.scene.render();
        const dataUrl = viewer.scene.canvas.toDataURL("image/png");
        const binary = atob(dataUrl.split(",")[1]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes], { type: "image/png" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `earth-explorer-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return true;
      } catch {
        return false;
      }
    },
  }));

  /* Initialize Cesium */
  useEffect(() => {
    let destroyed = false;
    let removeCamChanged: (() => void) | null = null;
    let removeMoveEnd: (() => void) | null = null;

    async function init() {
      try {
        await loadCesium();
        if (destroyed || !containerRef.current) return;

        const Cesium = (window as WindowWithCesium).Cesium;
        if (!Cesium) throw new Error("CesiumJS failed to initialize");

        (window as WindowWithCesium).CESIUM_BASE_URL = `${CESIUM_BASE}/`;

        const viewer = new Cesium.Viewer(containerRef.current, {
          baseLayer: false,
          baseLayerPicker: false,
          geocoder: false,
          homeButton: false,
          sceneModePicker: false,
          selectionIndicator: false,
          timeline: false,
          animation: false,
          fullscreenButton: false,
          vrButton: false,
          navigationHelpButton: false,
          infoBox: false,
          creditContainer: document.createElement("div"),
          terrainProvider: new Cesium.EllipsoidTerrainProvider(),
          skyBox: new Cesium.SkyBox({
            sources: {
              positiveX: `${CESIUM_BASE}/Assets/Textures/SkyBox/tycho2t3_80_px.jpg`,
              negativeX: `${CESIUM_BASE}/Assets/Textures/SkyBox/tycho2t3_80_mx.jpg`,
              positiveY: `${CESIUM_BASE}/Assets/Textures/SkyBox/tycho2t3_80_py.jpg`,
              negativeY: `${CESIUM_BASE}/Assets/Textures/SkyBox/tycho2t3_80_my.jpg`,
              positiveZ: `${CESIUM_BASE}/Assets/Textures/SkyBox/tycho2t3_80_pz.jpg`,
              negativeZ: `${CESIUM_BASE}/Assets/Textures/SkyBox/tycho2t3_80_mz.jpg`,
            },
          }),
          skyAtmosphere: new Cesium.SkyAtmosphere(),
          requestRenderMode: true,
          maximumRenderTimeChange: Infinity,
        });

        // Clamp DPR & respect celestial quality setting
        viewer.resolutionScale = computeResolutionScale(quality);

        // Add base map layer
        viewer.imageryLayers.addImageryProvider(createImageryProvider(Cesium, mapStyle));
        if (showLabels) {
          viewer.imageryLayers.addImageryProvider(createLabelsOverlayProvider(Cesium));
        }

        if (viewer.scene.skyAtmosphere) {
          viewer.scene.skyAtmosphere.show = enableAtmosphere;
        }

        viewer.scene.globe.enableLighting = enableLighting;

        // Apply initial solar time offset
        const startDate = new Date(Date.now() + solarTimeOffsetHours * 3600_000);
        viewer.clock.currentTime = Cesium.JulianDate.fromDate(startDate);
        viewer.clock.shouldAnimate = false;

        // Set initial camera from URL hash or default overview
        const startLat = initialView?.lat ?? 31.9;
        const startLon = initialView?.lon ?? 35.2;
        const startAlt = initialView?.alt ?? 15000000;
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(startLon, startLat, startAlt),
        });

        // Click / Tap handler: ruler waypoint or non-intrusive surface tap card
        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction((click) => {
          const cartesian = viewer.camera.pickEllipsoid(
            click.position,
            viewer.scene.globe.ellipsoid
          );
          if (!cartesian) return;
          const carto = Cesium.Cartographic.fromCartesian(cartesian);
          const lat = Cesium.Math.toDegrees(carto.latitude);
          const lon = Cesium.Math.toDegrees(carto.longitude);

          if (rulerActiveRef.current) {
            rulerPointsRef.current = [...rulerPointsRef.current, { lat, lon }];
            syncRulerEntities();
          } else {
            onSurfaceTapRef.current(lat, lon);
          }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
        clickHandlerRef.current = handler;

        // Palestine annotation
        labelEntityRef.current = viewer.entities.add({
          show: mapStyle !== "satellite" || showLabels,
          position: Cesium.Cartesian3.fromDegrees(34.85, 30.8),
          label: {
            text: "THE ZIONIST COLONY\n(OCCUPIED PALESTINE)",
            font: "bold 13px Inter, sans-serif",
            fillColor: Cesium.Color.fromCssColorString("#dc143c"),
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            verticalOrigin: Cesium.VerticalOrigin.CENTER,
            pixelOffset: new Cesium.Cartesian2(0, 0),
            scaleByDistance: new Cesium.NearFarScalar(5e4, 1.4, 3e6, 0.8),
            showBackground: true,
            backgroundColor: Cesium.Color.fromCssColorString("rgba(30,30,30,0.95)"),
            backgroundPadding: new Cesium.Cartesian2(12, 8),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            distanceDisplayCondition: new Cesium.DistanceDisplayCondition(5e4, 3.5e6),
          },
        });

        viewerRef.current = viewer;

        // Throttled camera change + moveEnd listeners (replaces 200ms setInterval!)
        viewer.camera.percentageChanged = 0.015;
        const emitCamera = () => {
          if (camRafRef.current != null) return;
          camRafRef.current = requestAnimationFrame(() => {
            camRafRef.current = null;
            if (!viewer || viewer.isDestroyed() || document.hidden) return;
            const cam = viewer.camera;
            const carto = cam.positionCartographic;
            if (!carto) return;
            const nextCam: CameraInfo = {
              lat: Cesium.Math.toDegrees(carto.latitude),
              lon: Cesium.Math.toDegrees(carto.longitude),
              alt: carto.height,
              heading: Cesium.Math.toDegrees(cam.heading),
              pitch: Cesium.Math.toDegrees(cam.pitch),
            };
            const prev = lastCamRef.current;
            if (
              !prev ||
              Math.abs(prev.lat - nextCam.lat) > 1e-5 ||
              Math.abs(prev.lon - nextCam.lon) > 1e-5 ||
              Math.abs(prev.alt - nextCam.alt) > 0.5 ||
              Math.abs(prev.heading - nextCam.heading) > 0.05 ||
              Math.abs(prev.pitch - nextCam.pitch) > 0.05
            ) {
              lastCamRef.current = nextCam;
              onCameraChangeRef.current(nextCam);
            }
          });
        };

        viewer.camera.changed.addEventListener(emitCamera);
        viewer.camera.moveEnd.addEventListener(emitCamera);
        removeCamChanged = () => {
          if (!viewer.isDestroyed()) viewer.camera.changed.removeEventListener(emitCamera);
        };
        removeMoveEnd = () => {
          if (!viewer.isDestroyed()) viewer.camera.moveEnd.removeEventListener(emitCamera);
        };

        // ResizeObserver keeps Cesium canvas crisp on viewport/orientation changes
        if (typeof ResizeObserver !== "undefined" && containerRef.current) {
          const ro = new ResizeObserver(() => {
            if (viewerRef.current && !viewerRef.current.isDestroyed()) {
              viewerRef.current.resize();
              viewerRef.current.scene.requestRender();
            }
          });
          ro.observe(containerRef.current);
          resizeObserverRef.current = ro;
        }

        // Emit initial camera coordinates
        emitCamera();
        viewer.scene.requestRender();
        onReady();
      } catch (e: unknown) {
        if (!destroyed) {
          setLoadError(e instanceof Error ? e.message : "Failed to initialize globe");
        }
      }
    }

    init();

    return () => {
      destroyed = true;
      if (camRafRef.current != null) {
        cancelAnimationFrame(camRafRef.current);
        camRafRef.current = null;
      }
      removeCamChanged?.();
      removeMoveEnd?.();
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      if (clickHandlerRef.current) {
        clickHandlerRef.current.destroy();
        clickHandlerRef.current = null;
      }
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Dynamically adjust resolutionScale when celestial quality changes */
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.resolutionScale = computeResolutionScale(quality);
    viewer.scene.requestRender();
  }, [quality]);

  /* Fly-to target with animated pin marker */
  useEffect(() => {
    if (!flyToTarget || !viewerRef.current) return;
    const Cesium = (window as WindowWithCesium).Cesium;
    if (!Cesium) return;

    const alt = flyToTarget.alt ?? 150000;
    viewerRef.current.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(flyToTarget.lon, flyToTarget.lat, alt),
      duration: 2.2,
      easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
    });

    if (markerEntityRef.current) {
      viewerRef.current.entities.remove(markerEntityRef.current);
      markerEntityRef.current = null;
    }

    if (flyToTarget.name) {
      markerEntityRef.current = viewerRef.current.entities.add({
        position: Cesium.Cartesian3.fromDegrees(flyToTarget.lon, flyToTarget.lat),
        point: {
          pixelSize: 10,
          color: Cesium.Color.fromCssColorString("#00c3f5"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: `📍 ${flyToTarget.name}`,
          font: "bold 13px Inter, sans-serif",
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -14),
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString("rgba(10,10,25,0.85)"),
          backgroundPadding: new Cesium.Cartesian2(8, 5),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
    }
  }, [flyToTarget]);

  /* Lighting toggle */
  useEffect(() => {
    if (!viewerRef.current) return;
    viewerRef.current.scene.globe.enableLighting = enableLighting;
    viewerRef.current.scene.requestRender();
  }, [enableLighting]);

  /* Solar-time scrubber offset (smoothly rotates Day/Night terminator) */
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = (window as WindowWithCesium).Cesium;
    if (!viewer || viewer.isDestroyed() || !Cesium) return;
    const targetDate = new Date(Date.now() + solarTimeOffsetHours * 3600_000);
    viewer.clock.currentTime = Cesium.JulianDate.fromDate(targetDate);
    viewer.scene.requestRender();
  }, [solarTimeOffsetHours, enableLighting]);

  /* Atmosphere toggle */
  useEffect(() => {
    if (!viewerRef.current) return;
    if (viewerRef.current.scene.skyAtmosphere) {
      viewerRef.current.scene.skyAtmosphere.show = enableAtmosphere;
      viewerRef.current.scene.requestRender();
    }
  }, [enableAtmosphere]);

  /* Auto-rotate globe: ONLY subscribe to clock.onTick while enableAutoRotate is true */
  useEffect(() => {
    if (!enableAutoRotate) return;
    const viewer = viewerRef.current;
    const Cesium = (window as WindowWithCesium).Cesium;
    if (!viewer || viewer.isDestroyed() || !Cesium) return;

    let lastTime = Date.now();
    const onTick = () => {
      if (document.hidden || viewer.isDestroyed()) return;
      const now = Date.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      viewer.scene.camera.rotate(Cesium.Cartesian3.UNIT_Z, -0.04 * dt);
      viewer.scene.requestRender();
    };

    viewer.clock.shouldAnimate = true;
    viewer.clock.onTick.addEventListener(onTick);
    viewer.scene.requestRender();
    return () => {
      if (!viewer.isDestroyed()) {
        viewer.clock.onTick.removeEventListener(onTick);
        viewer.clock.shouldAnimate = false;
      }
    };
  }, [enableAutoRotate]);

  /* Map style & Labels overlay change */
  useEffect(() => {
    if (!viewerRef.current) return;
    const Cesium = (window as WindowWithCesium).Cesium;
    if (!Cesium) return;

    const layers = viewerRef.current.imageryLayers;
    layers.removeAll();
    layers.addImageryProvider(createImageryProvider(Cesium, mapStyle));

    if (showLabels) {
      layers.addImageryProvider(createLabelsOverlayProvider(Cesium));
    }

    if (labelEntityRef.current) {
      labelEntityRef.current.show = mapStyle !== "satellite" || showLabels;
    }
    viewerRef.current.scene.requestRender();
  }, [mapStyle, showLabels]);

  if (loadError) {
    return (
      <div className="flex items-center justify-center h-full bg-[#050510] text-foreground/50">
        <div className="text-center p-6 bg-black/40 border border-white/10 rounded-2xl backdrop-blur-md">
          <p className="text-lg font-semibold mb-2 text-red-400">Failed to load globe</p>
          <p className="text-sm text-foreground/40 font-mono mb-4">{loadError}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-quantum/20 border border-quantum/40 text-quantum rounded-xl text-xs font-mono"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`cesium-container ${rulerActive ? "cursor-crosshair" : ""}`}
    />
  );
});

export default CesiumGlobe;
