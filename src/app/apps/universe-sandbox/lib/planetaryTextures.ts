import * as THREE from "three";
import { buildEarthGeoMasks } from "./earthGeography";

export const HERO_WIDTH = 1024;
export const HERO_HEIGHT = 512;
export const PREVIEW_WIDTH = 256;
export const PREVIEW_HEIGHT = 128;

const HERO_PROFILES = new Set([
  "earth",
  "mars",
  "moon",
  "mercury",
  "venus",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
  "io",
  "europa",
  "ganymede",
  "callisto",
  "titan",
  "enceladus",
  "triton",
  "pluto",
]);

export function hasHeroTextureProfile(profile: string | undefined): profile is string {
  return Boolean(profile && HERO_PROFILES.has(profile));
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixRgb(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
  t: number,
): [number, number, number] {
  const k = clamp01(t);
  return [r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k];
}

function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let n = ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1274126177;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(0, 1, x - ix);
  const fy = smoothstep(0, 1, y - iy);
  const fz = smoothstep(0, 1, z - iz);

  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  return lerp(
    lerp(lerp(c000, c100, fx), lerp(c010, c110, fx), fy),
    lerp(lerp(c001, c101, fx), lerp(c011, c111, fx), fy),
    fz,
  );
}

function fbm3D(x: number, y: number, z: number, seed: number, octaves = 5, rough = 0.52): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3D(x * freq, y * freq, z * freq, seed + o * 97);
    norm += amp;
    amp *= rough;
    freq *= 2.04;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function ridged3D(x: number, y: number, z: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const n = noise3D(x * freq, y * freq, z * freq, seed + o * 131);
    const r = 1 - Math.abs(2 * n - 1);
    sum += amp * r * r;
    norm += amp;
    amp *= 0.5;
    freq *= 2.09;
  }
  return norm > 0 ? sum / norm : 0.5;
}

interface Crater3D {
  cx: number;
  cy: number;
  cz: number;
  radRad: number;
  rayRad: number;
  cosOuter: number;
  bright: number;
  hasRays: boolean;
  phase: number;
}

function angularBlob(
  latDeg: number,
  lonDeg: number,
  cLat: number,
  cLon: number,
  rLat: number,
  rLon: number,
  rotDeg = 0,
): number {
  let dLon = lonDeg - cLon;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;
  const dLat = latDeg - cLat;
  const rad = (rotDeg * Math.PI) / 180;
  const cr = Math.cos(rad);
  const sr = Math.sin(rad);
  const u = (dLon * cr - dLat * sr) / rLon;
  const v = (dLon * sr + dLat * cr) / rLat;
  return Math.exp(-(u * u + v * v) * 1.45);
}

function wrapDeltaLon(lonDeg: number, centerLonDeg: number): number {
  let d = lonDeg - centerLonDeg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export interface HeroTextureJob {
  key: string;
  profile: string;
  seed: number;
  width: number;
  height: number;
  nextRow: number;
  colorRgba: Uint8Array;
  dataRgba: Uint8Array;
  earthMasks: ReturnType<typeof buildEarthGeoMasks> | null;
  craters: Crater3D[];
}

function createHeroJob(profile: string, seed: number, width: number, height: number): HeroTextureJob {
  const n = width * height;
  const craters: Crater3D[] = [];
  if (profile === "moon" || profile === "mercury" || profile === "callisto" || profile === "mars" || profile === "ganymede") {
    const count = profile === "mercury" ? 92 : profile === "moon" ? 84 : profile === "callisto" ? 68 : 48;
    for (let k = 0; k < count; k++) {
      const h1 = hash3(k, 11, 3, seed + 501);
      const h2 = hash3(k, 29, 7, seed + 709);
      const h3 = hash3(k, 43, 19, seed + 911);
      const h4 = hash3(k, 61, 23, seed + 1117);
      const latRad = Math.asin(clamp01(h1) * 2 - 1) * 0.92;
      const lonRad = (h2 - 0.5) * Math.PI * 2;
      const radDeg = 1.6 + Math.pow(h3, 1.45) * (profile === "mars" ? 7.5 : 10.5);
      const radRad = (radDeg * Math.PI) / 180;
      const hasRays = k < 5 && h4 > 0.45 && (profile === "moon" || profile === "mercury" || profile === "callisto");
      const rayRad = hasRays ? radRad * 3.4 : radRad * 1.15;
      craters.push({
        cx: Math.cos(latRad) * Math.cos(lonRad),
        cy: Math.sin(latRad),
        cz: Math.cos(latRad) * Math.sin(lonRad),
        radRad,
        rayRad,
        cosOuter: Math.cos(Math.min(Math.PI * 0.48, rayRad)),
        bright: h4,
        hasRays,
        phase: k * 2.13,
      });
    }
  }

  return {
    key: `${profile}:${seed}`,
    profile,
    seed,
    width,
    height,
    nextRow: 0,
    colorRgba: new Uint8Array(n * 4),
    dataRgba: new Uint8Array(n * 4),
    earthMasks: profile === "earth" ? buildEarthGeoMasks(width, height) : null,
    craters,
  };
}

/** Generate up to `maxRows` scanlines of a hero texture job. Returns true when complete. */
function stepHeroJobRows(job: HeroTextureJob, maxRows: number): boolean {
  const { profile, seed, width, height, colorRgba, dataRgba, earthMasks, craters } = job;
  const endRow = Math.min(height, job.nextRow + maxRows);

  for (let y = job.nextRow; y < endRow; y++) {
    const v = (y + 0.5) / height;
    const lat = (0.5 - v) * Math.PI;
    const latDeg = (lat * 180) / Math.PI;
    const latAbsDeg = Math.abs(latDeg);
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const lon = (u - 0.5) * Math.PI * 2;
      const lonDeg = (u - 0.5) * 360;
      const nx = cosLat * Math.cos(lon);
      const ny = sinLat;
      const nz = cosLat * Math.sin(lon);

      const idx = y * width + x;
      const p4 = idx * 4;

      let r = 0.5;
      let g = 0.5;
      let b = 0.5;
      let elev = 0.5;
      let city = 0.0;
      let oceanMask = 0.0;
      let magma = 0.0;

      if (profile === "earth" && earthMasks) {
        const rawCoast = earthMasks.coastDist[idx];
        const macro = fbm3D(nx * 7.5, ny * 7.5, nz * 7.5, seed + 13, 4, 0.53);
        const ridge = ridged3D(nx * 12.0, ny * 12.0, nz * 12.0, seed + 88, 4);
        const micro = fbm3D(nx * 28.0, ny * 28.0, nz * 28.0, seed + 199, 3, 0.52);

        const coastScale = width / 1024;
        // Multi-frequency fractal shoreline warp dissolves polygonal edges into natural bays, peninsulas & fjords
        const nearShoreEnv = Math.exp(-Math.pow(rawCoast / (14 * coastScale), 2));
        const coastFractal =
          (fbm3D(nx * 16.0, ny * 16.0, nz * 16.0, seed + 301, 4, 0.56) - 0.5) * 6.8 +
          (fbm3D(nx * 42.0, ny * 42.0, nz * 42.0, seed + 607, 3, 0.55) - 0.5) * 2.9;
        const coastSigned = rawCoast + (coastFractal * nearShoreEnv + (macro - 0.5) * 1.4) * coastScale;

        if (coastSigned < 0) {
          oceanMask = 1;
          const shelf = smoothstep(-13.0 * coastScale, -0.3 * coastScale, coastSigned);
          const shallowReef = smoothstep(-3.8 * coastScale, -0.1 * coastScale, coastSigned) * smoothstep(30, 8, latAbsDeg);
          const seaDepthVar = (macro - 0.5) * 0.045 + (micro - 0.5) * 0.025;
          [r, g, b] = mixRgb(
            0.013 + seaDepthVar * 0.4,
            0.058 + seaDepthVar * 0.6,
            0.215 + seaDepthVar,
            0.032 + seaDepthVar,
            0.26 + seaDepthVar,
            0.54,
            shelf * 0.9,
          );
          if (shallowReef > 0.02) {
            [r, g, b] = mixRgb(r, g, b, 0.11, 0.60, 0.70, shallowReef * 0.75);
          }
          const coldSea = smoothstep(56, 78, latAbsDeg);
          [r, g, b] = mixRgb(r, g, b, 0.045, 0.14, 0.28, coldSea * 0.45);
          elev = 0.08 + shelf * 0.28 + seaDepthVar * 0.4;
        } else {
          const coastalPlain = smoothstep(0.0, 9.0 * coastScale, coastSigned);
          const cordillera =
            angularBlob(latDeg, lonDeg, 33, 86, 8, 17, -12) * 1.18 +
            angularBlob(latDeg, lonDeg, -18, -69, 22, 4.5, 6) * 1.12 +
            angularBlob(latDeg, lonDeg, 47, -113, 18, 6.5, -24) * 0.95 +
            angularBlob(latDeg, lonDeg, 46, 10, 3.8, 8, 5) * 0.8 +
            angularBlob(latDeg, lonDeg, 41, 44, 5, 8, -10) * 0.72 +
            angularBlob(latDeg, lonDeg, 33, 52, 6, 9, -25) * 0.68 +
            angularBlob(latDeg, lonDeg, 60, 59, 10, 2.8, 5) * 0.52 +
            angularBlob(latDeg, lonDeg, 8, 39, 7, 5.5, 10) * 0.65;

          const elevLand = clamp01(coastalPlain * 0.18 + ridge * (0.28 + 0.58 * cordillera) + micro * 0.14);
          elev = 0.44 + elevLand * 0.56;
          // Directional topographic relief micro-contrast across cordilleras
          const hillShade = (ridge - 0.5) * (0.22 + 0.42 * cordillera);

          const sahara = angularBlob(latDeg, lonDeg, 23, 13, 10.5, 24, -4) * 1.25;
          const arabia = angularBlob(latDeg, lonDeg, 23, 46, 8.5, 10, -25) * 1.2;
          const centralAsiaDry =
            angularBlob(latDeg, lonDeg, 42, 63, 7, 15, 0) * 0.9 +
            angularBlob(latDeg, lonDeg, 41, 95, 6.5, 16, -6) * 0.98;
          const australiaDry = angularBlob(latDeg, lonDeg, -24, 132, 8.5, 14, -4) * 1.18;
          const swUsDry = angularBlob(latDeg, lonDeg, 33, -111, 7, 9, -20) * 0.88;
          const namibAtacama =
            angularBlob(latDeg, lonDeg, -24, 17, 6.5, 6, 0) * 0.85 +
            angularBlob(latDeg, lonDeg, -24, -69, 8, 3.5, 0) * 0.85;

          const aridity = clamp01(
            Math.max(sahara, arabia, centralAsiaDry, australiaDry, swUsDry, namibAtacama) * 0.88 +
              (macro - 0.5) * 0.25,
          );

          const rainforestBoost =
            angularBlob(latDeg, lonDeg, -4, -62, 11, 16, 0) +
            angularBlob(latDeg, lonDeg, 0, 21, 9, 12, 0) +
            angularBlob(latDeg, lonDeg, 1, 110, 12, 22, 0);
          const temperateHumidity =
            angularBlob(latDeg, lonDeg, 49, 10, 10, 18, 0) * 0.72 +
            angularBlob(latDeg, lonDeg, 38, -85, 10, 14, 0) * 0.78 +
            angularBlob(latDeg, lonDeg, 32, 112, 10, 12, 0) * 0.76 +
            angularBlob(latDeg, lonDeg, -42, 172, 6, 6, 0) * 0.75;

          const borealFade = smoothstep(70, 48, latAbsDeg);
          const vegStrength = clamp01((1 - aridity * 0.92) * (0.42 + temperateHumidity * 0.45 + rainforestBoost * 0.42) * borealFade);
          [r, g, b] = mixRgb(0.36, 0.34, 0.20, 0.13, 0.37, 0.12, vegStrength);
          [r, g, b] = mixRgb(r, g, b, 0.05, 0.22, 0.075, clamp01(rainforestBoost * 0.68 * (1 - aridity)));

          const borealBand = smoothstep(48, 57, latAbsDeg) * smoothstep(71, 61, latAbsDeg) * (1 - aridity * 0.5);
          [r, g, b] = mixRgb(r, g, b, 0.11, 0.21, 0.12, borealBand * 0.75);

          const desertDune = Math.sin(nx * 110 + nz * 80 + micro * 9) * 0.045;
          [r, g, b] = mixRgb(r, g, b, 0.81 + desertDune, 0.66 + desertDune * 0.8, 0.43, smoothstep(0.38, 0.84, aridity));
          if (australiaDry > 0.35) {
            [r, g, b] = mixRgb(r, g, b, 0.74 + desertDune, 0.37, 0.21, smoothstep(0.35, 0.82, australiaDry) * 0.82);
          }

          const tundra = smoothstep(62, 72, latAbsDeg);
          [r, g, b] = mixRgb(r, g, b, 0.38, 0.39, 0.32, tundra * 0.7);
          const rockMix = smoothstep(0.56, 0.88, elevLand);
          [r, g, b] = mixRgb(r, g, b, 0.44, 0.41, 0.39, rockMix * 0.82);
          r = clamp01(r * (1.0 + hillShade * 0.35));
          g = clamp01(g * (1.0 + hillShade * 0.32));
          b = clamp01(b * (1.0 + hillShade * 0.28));
          const alpineSnow = smoothstep(0.75, 0.90, elevLand + (micro - 0.5) * 0.08);
          [r, g, b] = mixRgb(r, g, b, 0.95, 0.97, 1.0, alpineSnow);

          const greenlandIce =
            latDeg > 60.5 && latDeg < 83.5 && lonDeg > -68 && lonDeg < -18
              ? smoothstep(0.5 * coastScale, 4.0 * coastScale, coastSigned) * 0.96
              : 0;
          const antarcticaIce = latDeg < -62.0 ? smoothstep(-62, -67, latDeg) * 0.98 : 0;
          const iceSheet = Math.max(greenlandIce, antarcticaIce);
          if (iceSheet > 0.02) {
            [r, g, b] = mixRgb(r, g, b, 0.93, 0.96, 1.0, iceSheet);
            elev = Math.max(elev, 0.58 + iceSheet * 0.14);
          }

          if (iceSheet < 0.35) {
            const nearCoast = smoothstep(10.0 * coastScale, 0.5 * coastScale, coastSigned);
            const metroCluster =
              angularBlob(latDeg, lonDeg, 40.5, -75, 5.5, 8, 25) * 1.2 +
              angularBlob(latDeg, lonDeg, 41.5, -87, 4.5, 7, 0) * 0.95 +
              angularBlob(latDeg, lonDeg, 35.5, -119, 4.5, 4.5, -20) * 0.98 +
              angularBlob(latDeg, lonDeg, 31, -96, 4.5, 5.5, 0) * 0.82 +
              angularBlob(latDeg, lonDeg, 19.4, -99.1, 3.0, 4.0, 0) * 0.88 +
              angularBlob(latDeg, lonDeg, 49.5, 7.5, 6.5, 11.5, 8) * 1.2 +
              angularBlob(latDeg, lonDeg, 44.5, 11.5, 4.0, 5.5, -10) * 0.98 +
              angularBlob(latDeg, lonDeg, 55.7, 37.6, 4.0, 6.0, 0) * 0.88 +
              angularBlob(latDeg, lonDeg, 29.5, 31.2, 4.5, 2.2, 5) * 1.1 +
              angularBlob(latDeg, lonDeg, 25.0, 54.0, 3.5, 5.0, -25) * 0.82 +
              angularBlob(latDeg, lonDeg, 25.5, 79.5, 8.0, 12.0, -10) * 1.2 +
              angularBlob(latDeg, lonDeg, 34.0, 116.5, 8.0, 9.5, 10) * 1.24 +
              angularBlob(latDeg, lonDeg, 36.2, 138.8, 3.8, 4.0, 25) * 1.2 +
              angularBlob(latDeg, lonDeg, -7.2, 110.0, 2.5, 5.0, 0) * 0.92 +
              angularBlob(latDeg, lonDeg, -23.5, -46.5, 4.5, 5.5, 0) * 0.98 +
              angularBlob(latDeg, lonDeg, -34.6, -58.4, 3.2, 4.0, 0) * 0.84;
            const cityNoise = fbm3D(nx * 36, ny * 36, nz * 36, seed + 444, 3, 0.58);
            if (cityNoise > 0.43) {
              city = clamp01((metroCluster * 0.98 + nearCoast * 0.16) * (cityNoise - 0.41) * 3.1);
            }
          }
        }

        const arcticSeaIce = smoothstep(79.5, 84.5, latDeg + (micro - 0.5) * 5.0);
        if (arcticSeaIce > 0.02) {
          [r, g, b] = mixRgb(r, g, b, 0.91, 0.95, 0.99, arcticSeaIce);
          oceanMask *= 1 - arcticSeaIce;
          city *= 1 - arcticSeaIce;
        }
      } else if (profile === "mars") {
        const rough = fbm3D(nx * 4.6, ny * 4.6, nz * 4.6, seed + 21, 5, 0.54);
        const fine = fbm3D(nx * 18, ny * 18, nz * 18, seed + 77, 4, 0.55);
        const hemi = smoothstep(-10, 25, latDeg) * -0.18;
        elev = clamp01(0.54 + hemi + (rough - 0.5) * 0.45 + (fine - 0.5) * 0.16);

        const basalt =
          angularBlob(latDeg, lonDeg, 10, 68, 18, 16, 12) +
          angularBlob(latDeg, lonDeg, 48, -28, 18, 26, 0) +
          angularBlob(latDeg, lonDeg, -18, 175, 16, 32, 0);
        const hellas = angularBlob(latDeg, lonDeg, -42, 70, 18, 24, 0);
        const brightDust = angularBlob(latDeg, lonDeg, 16, -110, 22, 34, 0) + hellas * 0.62;

        [r, g, b] = mixRgb(0.64, 0.26, 0.13, 0.89, 0.51, 0.27, clamp01(rough * 0.68 + brightDust * 0.48));
        [r, g, b] = mixRgb(r, g, b, 0.27, 0.15, 0.12, clamp01(basalt * 0.64 + (1 - rough) * 0.24));
        elev = Math.max(0.06, elev - hellas * 0.24);

        if (lonDeg > -95 && lonDeg < -38) {
          const canyonCenterLat = -13 + Math.sin(lonDeg * 0.15) * 2.5 + (fine - 0.5) * 1.4;
          const dCan = Math.abs(latDeg - canyonCenterLat);
          const trench = Math.exp(-Math.pow(dCan / 1.8, 2)) * Math.sin(clamp01((lonDeg + 95) / 57) * Math.PI);
          [r, g, b] = mixRgb(r, g, b, 0.15, 0.072, 0.05, trench * 0.94);
          elev = Math.max(0.03, elev - trench * 0.52);
        }

        const dOly = Math.hypot(latDeg - 18.6, wrapDeltaLon(lonDeg, -133.8));
        if (dOly < 11) {
          const shield = smoothstep(11, 2.5, dOly);
          elev = Math.min(1, elev + shield * 0.45);
          [r, g, b] = mixRgb(r, g, b, 0.72, 0.42, 0.28, shield * 0.5);
          if (dOly < 1.8) [r, g, b] = mixRgb(r, g, b, 0.34, 0.18, 0.14, 0.74);
        }

        for (let ci = 0; ci < craters.length; ci++) {
          const c = craters[ci];
          const dotC = nx * c.cx + ny * c.cy + nz * c.cz;
          if (dotC < c.cosOuter) continue;
          const ang = Math.acos(Math.min(1, dotC));
          if (ang < c.radRad) {
            const rn = ang / c.radRad;
            const rim = rn > 0.72 ? (1 - Math.abs(rn - 0.86) / 0.14) * 0.11 : -(1 - rn) * 0.10;
            elev = clamp01(elev + rim);
            if (rn > 0.76) [r, g, b] = mixRgb(r, g, b, 0.84, 0.54, 0.35, 0.24);
          }
        }

        const cap = smoothstep(79, 86, latAbsDeg + (fine - 0.5) * 4);
        if (cap > 0.01) [r, g, b] = mixRgb(r, g, b, 0.94, 0.93, 0.91, cap);
      } else if (profile === "moon" || profile === "mercury") {
        const coarse = fbm3D(nx * 4.0, ny * 4.0, nz * 4.0, seed + 31, 5, 0.52);
        const fine = fbm3D(nx * 24, ny * 24, nz * 24, seed + 131, 4, 0.55);
        elev = clamp01(0.48 + (coarse - 0.5) * 0.34 + (fine - 0.5) * 0.20);

        let maria = 0;
        if (profile === "moon") {
          maria =
            angularBlob(latDeg, lonDeg, 32, -16, 14, 15, 0) +
            angularBlob(latDeg, lonDeg, 27, 17, 10, 11, 0) +
            angularBlob(latDeg, lonDeg, 9, 31, 10, 12, 0) +
            angularBlob(latDeg, lonDeg, 17, 59, 8, 8, 0) +
            angularBlob(latDeg, lonDeg, 15, -45, 22, 18, -10) +
            angularBlob(latDeg, lonDeg, -20, -14, 12, 11, 0);
        } else {
          maria = angularBlob(latDeg, lonDeg, 30, 170, 16, 18, 0) * 0.9 + (1 - coarse) * 0.35;
        }
        const mariaMix = smoothstep(0.32, 0.85, maria);
        const highlandBase = profile === "mercury" ? 0.52 : 0.67;
        const mariaBase = profile === "mercury" ? 0.30 : 0.24;
        const lum = lerp(highlandBase, mariaBase, mariaMix) + (fine - 0.5) * 0.15;
        r = lum;
        g = lum * (profile === "mercury" ? 0.95 : 0.98);
        b = lum * (profile === "mercury" ? 0.89 : 0.94);
        elev = clamp01(elev - mariaMix * 0.18);

        for (let ci = 0; ci < craters.length; ci++) {
          const c = craters[ci];
          const dotC = nx * c.cx + ny * c.cy + nz * c.cz;
          if (dotC < c.cosOuter) continue;
          const ang = Math.acos(Math.min(1, dotC));
          if (c.hasRays && ang < c.rayRad) {
            const az = Math.atan2(ny - c.cy, nx - c.cx + nz - c.cz);
            const ray = Math.pow(Math.max(0, Math.sin(az * 9 + c.phase)), 5) * smoothstep(c.rayRad, c.radRad * 0.8, ang);
            [r, g, b] = mixRgb(r, g, b, 0.90, 0.91, 0.94, ray * 0.55);
          }
          if (ang < c.radRad) {
            const rn = ang / c.radRad;
            const centralPeak = rn < 0.16 && c.radRad > 0.10 ? (1 - rn / 0.16) * 0.11 : 0;
            const bowl = rn < 0.72 ? -(1 - rn / 0.72) * 0.18 + centralPeak : (1 - Math.abs(rn - 0.86) / 0.14) * 0.16;
            elev = clamp01(elev + bowl);
            const rimLight = rn > 0.74 ? 0.16 : -0.10 * (1 - rn) + centralPeak * 0.7;
            r = clamp01(r + rimLight);
            g = clamp01(g + rimLight);
            b = clamp01(b + rimLight);
          }
        }
      } else if (profile === "venus") {
        const chevronLon = lon + Math.abs(lat) * 1.5;
        const n1 = fbm3D(Math.cos(chevronLon) * 3.6, Math.sin(lat * 2.4) * 2.6, Math.sin(chevronLon) * 3.6, seed + 51, 5, 0.52);
        const n2 = fbm3D(nx * 14, ny * 22, nz * 14, seed + 163, 3, 0.52);
        const streak = Math.sin(lat * 8.5 + n1 * 4.8 + Math.cos(chevronLon * 2) * 0.8) * 0.5 + 0.5;
        const mixVal = clamp01(n1 * 0.52 + streak * 0.34 + n2 * 0.14);
        [r, g, b] = mixRgb(0.75, 0.56, 0.28, 0.97, 0.88, 0.66, mixVal);
        elev = 0.5 + (mixVal - 0.5) * 0.15;
      } else if (profile === "jupiter") {
        const turb = (fbm3D(nx * 5.2, ny * 12.0, nz * 5.2, seed + 17, 5, 0.56) - 0.5) * 0.25;
        const fineTurb = (fbm3D(nx * 18, ny * 34, nz * 18, seed + 93, 4, 0.55) - 0.5) * 0.17;
        const lWarp = latDeg + turb * 38 + fineTurb * 15;

        const ez = Math.exp(-Math.pow(lWarp / 8.2, 2));
        const neb = Math.exp(-Math.pow((lWarp - 13) / 5.2, 2));
        const seb = Math.exp(-Math.pow((lWarp + 15) / 5.8, 2));
        const ntb = Math.exp(-Math.pow((lWarp - 26) / 3.2, 2));
        const tempBelts = 0.5 + 0.5 * Math.cos(lWarp * 0.38 + fbm3D(nx * 9, ny * 20, nz * 9, seed + 221, 3, 0.5) * 2.6);

        [r, g, b] = mixRgb(0.52, 0.35, 0.21, 0.96, 0.89, 0.76, tempBelts);
        [r, g, b] = mixRgb(r, g, b, 0.97, 0.93, 0.84, ez * 0.93);
        [r, g, b] = mixRgb(r, g, b, 0.48, 0.24, 0.13, Math.max(neb, Math.max(seb, ntb * 0.75)) * 0.94);

        const festoonLat = Math.exp(-Math.pow((latDeg - 6.8 + turb * 16) / 2.4, 2));
        const festoonWave = Math.pow(clamp01(Math.sin(lon * 11 + turb * 6) * 0.5 + 0.5), 3);
        [r, g, b] = mixRgb(r, g, b, 0.40, 0.51, 0.65, festoonLat * festoonWave * 0.78);

        const dLatGrs = (latDeg + 22) / 6.8;
        const dLonGrs = wrapDeltaLon(lonDeg, 42) / 13.5;
        const rGrs = Math.hypot(dLonGrs, dLatGrs);
        if (rGrs < 1.32) {
          const theta = Math.atan2(dLatGrs, dLonGrs) + (1.32 - rGrs) * 5.8;
          const swirl = 0.5 + 0.5 * Math.sin(theta * 3 + rGrs * 16);
          if (rGrs > 0.92) {
            const collar = smoothstep(1.32, 0.92, rGrs);
            [r, g, b] = mixRgb(r, g, b, 0.97, 0.94, 0.89, collar * 0.86);
          } else {
            const core = smoothstep(0.95, 0.14, rGrs);
            [r, g, b] = mixRgb(r, g, b, 0.91 - swirl * 0.18, 0.28 + swirl * 0.10, 0.14, core * 0.97);
          }
        }

        const dOval = Math.hypot(wrapDeltaLon(lonDeg, -92) / 7.5, (latDeg + 33) / 4.0);
        if (dOval < 1.0) {
          [r, g, b] = mixRgb(r, g, b, 0.96, 0.94, 0.91, smoothstep(1.0, 0.25, dOval) * 0.85);
        }

        const polar = smoothstep(62, 82, latAbsDeg + turb * 20);
        [r, g, b] = mixRgb(r, g, b, 0.38, 0.44, 0.54, polar * 0.86);
        elev = 0.5;
      } else if (profile === "saturn") {
        const n1 = fbm3D(nx * 3.8, ny * 14, nz * 3.8, seed + 61, 4, 0.52);
        const bands = Math.sin(lat * 22 + (n1 - 0.5) * 1.4) * 0.5 + 0.5;
        const fineBands = Math.sin(lat * 52 + (n1 - 0.5) * 2.0) * 0.5 + 0.5;
        const ez = Math.exp(-Math.pow(latDeg / 13.5, 2));
        [r, g, b] = mixRgb(0.68, 0.56, 0.38, 0.93, 0.84, 0.64, bands * 0.58 + fineBands * 0.18 + 0.14);
        [r, g, b] = mixRgb(r, g, b, 0.97, 0.91, 0.74, ez * 0.64);

        if (latDeg > 66) {
          const hexRadius = 13.5 + 1.55 * Math.cos(6 * lon);
          const colat = 90 - latDeg;
          const hexEdge = smoothstep(hexRadius + 1.6, hexRadius - 1.1, colat);
          [r, g, b] = mixRgb(r, g, b, 0.34, 0.49, 0.52, hexEdge * 0.88);
          if (colat < 3.6) [r, g, b] = mixRgb(r, g, b, 0.22, 0.32, 0.38, 0.75);
        } else if (latDeg < -70) {
          const sPole = smoothstep(-70, -84, latDeg);
          [r, g, b] = mixRgb(r, g, b, 0.46, 0.52, 0.51, sPole * 0.72);
        }
        elev = 0.5;
      } else if (profile === "uranus") {
        const n1 = fbm3D(nx * 4.5, ny * 11, nz * 4.5, seed + 83, 3, 0.5);
        const band = 0.5 + 0.5 * Math.cos(lat * 10 + (n1 - 0.5) * 0.7);
        [r, g, b] = mixRgb(0.45, 0.78, 0.84, 0.62, 0.88, 0.92, band * 0.65);
        const polarHood = smoothstep(55, 86, latAbsDeg);
        [r, g, b] = mixRgb(r, g, b, 0.78, 0.94, 0.96, polarHood * 0.58);
        elev = 0.5;
      } else if (profile === "neptune") {
        const turb = (fbm3D(nx * 5.5, ny * 13, nz * 5.5, seed + 109, 4, 0.52) - 0.5) * 0.25;
        const band = 0.5 + 0.5 * Math.sin(lat * 15 + turb * 5);
        [r, g, b] = mixRgb(0.10, 0.24, 0.73, 0.24, 0.46, 0.92, band * 0.7 + 0.15);

        const dLatS = (latDeg + 20) / 7.5;
        const dLonS = wrapDeltaLon(lonDeg, -35) / 14;
        const rSpot = Math.hypot(dLonS, dLatS);
        if (rSpot < 1) {
          const spotMix = smoothstep(1, 0.2, rSpot);
          [r, g, b] = mixRgb(r, g, b, 0.04, 0.09, 0.36, spotMix * 0.90);
        }
        const cirrus =
          angularBlob(latDeg, lonDeg, -26, -34, 2.2, 11, 6) +
          angularBlob(latDeg, lonDeg, 22, 95, 1.8, 12, -4) +
          angularBlob(latDeg, lonDeg, -42, 130, 1.5, 10, 4);
        const cirrusNoise = smoothstep(0.46, 0.78, fbm3D(nx * 16, ny * 30, nz * 16, seed + 307, 3, 0.5));
        [r, g, b] = mixRgb(r, g, b, 0.90, 0.95, 1.0, clamp01(cirrus * 0.88 + cirrusNoise * 0.28));
        elev = 0.5;
      } else if (profile === "io") {
        const n1 = fbm3D(nx * 5.5, ny * 5.5, nz * 5.5, seed + 19, 5, 0.54);
        const n2 = fbm3D(nx * 15, ny * 15, nz * 15, seed + 59, 4, 0.56);
        [r, g, b] = mixRgb(0.84, 0.72, 0.16, 0.97, 0.92, 0.58, smoothstep(0.35, 0.72, n1));
        [r, g, b] = mixRgb(r, g, b, 0.84, 0.38, 0.12, smoothstep(0.60, 0.88, n2) * 0.68);

        const dPele = Math.hypot(latDeg + 18, wrapDeltaLon(lonDeg, 105));
        if (dPele < 24) {
          const peleRing = Math.exp(-Math.pow((dPele - 16) / 3.8, 2));
          [r, g, b] = mixRgb(r, g, b, 0.74, 0.16, 0.08, peleRing * 0.88);
          if (dPele < 3.2) {
            r = 0.12;
            g = 0.08;
            b = 0.05;
            magma = 1;
          }
        }
        if (n2 > 0.73) {
          const vent = smoothstep(0.73, 0.86, n2);
          [r, g, b] = mixRgb(r, g, b, 0.16, 0.10, 0.06, vent * 0.88);
          if (n2 > 0.79) magma = 1;
        }
        elev = clamp01(0.45 + (n1 - 0.5) * 0.4 + (n2 - 0.5) * 0.25);
      } else if (profile === "europa") {
        const iceBase = fbm3D(nx * 5.5, ny * 5.5, nz * 5.5, seed + 41, 4, 0.52);
        [r, g, b] = mixRgb(0.76, 0.74, 0.70, 0.97, 0.96, 0.94, smoothstep(0.28, 0.76, iceBase));
        const crackA = ridged3D(nx * 8.5, ny * 8.5, nz * 8.5, seed + 881, 3);
        const crackB = ridged3D(nx * 15, ny * 7.5, nz * 15, seed + 997, 2);
        const lineae = Math.max(smoothstep(0.71, 0.91, crackA), smoothstep(0.74, 0.94, crackB) * 0.92);
        [r, g, b] = mixRgb(r, g, b, 0.56, 0.26, 0.16, lineae * 0.90);
        elev = clamp01(0.55 - lineae * 0.19 + (iceBase - 0.5) * 0.14);
      } else if (profile === "ganymede" || profile === "callisto") {
        const darkMix = fbm3D(nx * 3.8, ny * 3.8, nz * 3.8, seed + 71, 5, 0.54);
        const groove = 0.5 + 0.5 * Math.sin(fbm3D(nx * 12, ny * 12, nz * 12, seed + 173, 3, 0.5) * 30);
        if (profile === "ganymede") {
          [r, g, b] = mixRgb(0.32, 0.28, 0.25, 0.70, 0.66, 0.60, smoothstep(0.38, 0.66, darkMix) * (0.65 + 0.35 * groove));
          elev = clamp01(0.45 + (darkMix - 0.5) * 0.35 + groove * 0.12);
        } else {
          const lum = 0.23 + darkMix * 0.18;
          r = lum * 0.98;
          g = lum * 0.93;
          b = lum * 0.86;
          elev = clamp01(0.42 + (darkMix - 0.5) * 0.3);
        }
        for (let ci = 0; ci < craters.length; ci++) {
          const c = craters[ci];
          const dotC = nx * c.cx + ny * c.cy + nz * c.cz;
          if (dotC < c.cosOuter) continue;
          const ang = Math.acos(Math.min(1, dotC));
          if (ang < c.radRad * 0.9 && c.bright > 0.32) {
            const iceSplash = smoothstep(c.radRad * 0.9, 0, ang);
            [r, g, b] = mixRgb(r, g, b, 0.88, 0.91, 0.95, iceSplash * (profile === "callisto" ? 0.80 : 0.42));
            elev = clamp01(elev - iceSplash * 0.1);
          }
        }
      } else if (profile === "titan") {
        const haze = fbm3D(nx * 3.8, ny * 10, nz * 3.8, seed + 301, 4, 0.5);
        const bands = Math.cos(lat * 4.5 + (haze - 0.5) * 1.1) * 0.5 + 0.5;
        [r, g, b] = mixRgb(0.67, 0.43, 0.14, 0.90, 0.69, 0.31, bands * 0.65 + haze * 0.25);
        const polarHood = smoothstep(68, 86, latDeg);
        [r, g, b] = mixRgb(r, g, b, 0.34, 0.26, 0.20, polarHood * 0.58);
        elev = 0.5;
      } else if (profile === "enceladus") {
        const n1 = fbm3D(nx * 7, ny * 7, nz * 7, seed + 409, 4, 0.52);
        [r, g, b] = mixRgb(0.87, 0.91, 0.95, 0.98, 0.99, 1.0, n1);
        elev = clamp01(0.5 + (n1 - 0.5) * 0.25);
        if (latDeg < -55) {
          const stripe = Math.pow(clamp01(Math.cos(lon * 4 + lat * 12)), 8) * smoothstep(-55, -78, latDeg);
          [r, g, b] = mixRgb(r, g, b, 0.26, 0.74, 0.98, stripe * 0.88);
          elev = clamp01(elev - stripe * 0.18);
        }
      } else if (profile === "triton") {
        const cantaloupe = ridged3D(nx * 14, ny * 14, nz * 14, seed + 503, 3);
        const macro = fbm3D(nx * 4.5, ny * 4.5, nz * 4.5, seed + 613, 4, 0.5);
        [r, g, b] = mixRgb(0.68, 0.56, 0.54, 0.89, 0.81, 0.79, clamp01(macro * 0.55 + cantaloupe * 0.45));
        if (latDeg < -25 && cantaloupe > 0.68) {
          [r, g, b] = mixRgb(r, g, b, 0.26, 0.22, 0.22, (cantaloupe - 0.68) * 2.2);
        }
        elev = clamp01(0.45 + (cantaloupe - 0.5) * 0.35);
      } else if (profile === "pluto") {
        const n1 = fbm3D(nx * 5.5, ny * 5.5, nz * 5.5, seed + 733, 5, 0.53);
        const mtn = ridged3D(nx * 12, ny * 12, nz * 12, seed + 811, 3);
        [r, g, b] = mixRgb(0.56, 0.46, 0.38, 0.84, 0.76, 0.66, n1);
        const cthulhu = angularBlob(latDeg, lonDeg, -6, -90, 18, 65, 5);
        [r, g, b] = mixRgb(r, g, b, 0.30, 0.13, 0.10, smoothstep(0.24, 0.80, cthulhu) * 0.90);
        const heartLobe =
          angularBlob(latDeg, lonDeg, 18, 175, 22, 18, -12) +
          angularBlob(latDeg, lonDeg, 12, -162, 19, 16, 15);
        const heart = smoothstep(0.32, 0.65, heartLobe + (n1 - 0.5) * 0.12);
        [r, g, b] = mixRgb(r, g, b, 0.96, 0.92, 0.84, heart);
        elev = clamp01(0.48 - heart * 0.20 + mtn * (1 - heart) * 0.24 + (n1 - 0.5) * 0.22);
      }

      colorRgba[p4] = Math.round(clamp01(r) * 255);
      colorRgba[p4 + 1] = Math.round(clamp01(g) * 255);
      colorRgba[p4 + 2] = Math.round(clamp01(b) * 255);
      colorRgba[p4 + 3] = 255;

      dataRgba[p4] = Math.round(clamp01(elev) * 255);
      dataRgba[p4 + 1] = Math.round(clamp01(city) * 255);
      dataRgba[p4 + 2] = oceanMask > 0.5 ? 255 : 0;
      dataRgba[p4 + 3] = magma > 0.5 ? 255 : 0;
    }
  }

  job.nextRow = endRow;
  return job.nextRow >= height;
}

/** Generate full 1024x512 equirectangular color + data maps synchronously. */
export function generateHeroTextureData(
  profile: string,
  seed = 1,
): { colorRgba: Uint8Array; dataRgba: Uint8Array } {
  const job = createHeroJob(profile, seed, HERO_WIDTH, HERO_HEIGHT);
  stepHeroJobRows(job, HERO_HEIGHT);
  return { colorRgba: job.colorRgba, dataRgba: job.dataRgba };
}

export interface HeroTextureEntry {
  colorTex: THREE.DataTexture;
  dataTex: THREE.DataTexture;
  version: number;
  isFullRes: boolean;
}

function buildDataTexturePair(
  colorRgba: Uint8Array,
  dataRgba: Uint8Array,
  width: number,
  height: number,
  useMipmaps: boolean,
): { colorTex: THREE.DataTexture; dataTex: THREE.DataTexture } {
  const colorTex = new THREE.DataTexture(colorRgba, width, height, THREE.RGBAFormat);
  colorTex.flipY = true;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.magFilter = THREE.LinearFilter;
  colorTex.minFilter = useMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  colorTex.generateMipmaps = useMipmaps;
  colorTex.needsUpdate = true;

  const dataTex = new THREE.DataTexture(dataRgba, width, height, THREE.RGBAFormat);
  dataTex.flipY = true;
  dataTex.wrapS = THREE.RepeatWrapping;
  dataTex.magFilter = THREE.LinearFilter;
  dataTex.minFilter = THREE.LinearFilter;
  dataTex.needsUpdate = true;

  return { colorTex, dataTex };
}

const texCache = new Map<string, HeroTextureEntry>();
const upgradeQueue: HeroTextureJob[] = [];
const queuedKeys = new Set<string>();

/** Return instant 256x128 preview texture and schedule non-blocking 1024x512 upgrade in background. */
export function getOrCreateHeroTextures(profile: string, seed = 1): HeroTextureEntry {
  const key = `${profile}:${seed}`;
  const cached = texCache.get(key);
  if (cached) return cached;

  // Instant low-res preview (<2.5ms) eliminates multi-second startup stutter
  const previewJob = createHeroJob(profile, seed, PREVIEW_WIDTH, PREVIEW_HEIGHT);
  stepHeroJobRows(previewJob, PREVIEW_HEIGHT);
  const { colorTex, dataTex } = buildDataTexturePair(
    previewJob.colorRgba,
    previewJob.dataRgba,
    PREVIEW_WIDTH,
    PREVIEW_HEIGHT,
    false,
  );
  const entry: HeroTextureEntry = { colorTex, dataTex, version: 1, isFullRes: false };
  texCache.set(key, entry);

  if (!queuedKeys.has(key)) {
    queuedKeys.add(key);
    upgradeQueue.push(createHeroJob(profile, seed, HERO_WIDTH, HERO_HEIGHT));
  }
  return entry;
}

/** Promote a focused/selected planet's 1024x512 upgrade job to the front of the queue. */
export function prioritizeHeroTexture(profile: string, seed = 1): void {
  const key = `${profile}:${seed}`;
  const idx = upgradeQueue.findIndex((j) => j.key === key);
  if (idx > 0) {
    const [job] = upgradeQueue.splice(idx, 1);
    upgradeQueue.unshift(job);
  }
}

/** Advance queued 1024x512 texture generation within `budgetMs` per frame. Returns true if an entry upgraded. */
export function pumpHeroTextureQueue(budgetMs = 4.5): boolean {
  if (upgradeQueue.length === 0) return false;
  const start = performance.now();
  let upgraded = false;

  while (upgradeQueue.length > 0 && performance.now() - start < budgetMs) {
    const job = upgradeQueue[0];
    const done = stepHeroJobRows(job, 16);
    if (done) {
      upgradeQueue.shift();
      queuedKeys.delete(job.key);
      const entry = texCache.get(job.key);
      if (entry && !entry.isFullRes) {
        // Create brand-new 1024x512 DataTextures to avoid WebGL2 texSubImage2D dimension mismatch
        const nextPair = buildDataTexturePair(
          job.colorRgba,
          job.dataRgba,
          HERO_WIDTH,
          HERO_HEIGHT,
          true,
        );
        const oldColor = entry.colorTex;
        const oldData = entry.dataTex;
        entry.colorTex = nextPair.colorTex;
        entry.dataTex = nextPair.dataTex;
        entry.isFullRes = true;
        entry.version += 1;
        oldColor.dispose();
        oldData.dispose();
        upgraded = true;
      }
    }
  }
  return upgraded;
}
