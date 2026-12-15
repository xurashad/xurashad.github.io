import { AU_M, DAY_S, G_SI, L_SUN, SIGMA_SB, YEAR_S, kelvinToRgb } from "./constants";
import type {
  CelestialBody,
  HeatmapMode,
  PhysicsSettings,
  SculptBrushMode,
  SpectralBand,
  SurfaceGrid,
} from "./types";

// Deterministic 3D value noise on unit sphere (zero polar seams)
function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let n = ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1274126177;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function noise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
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

function fbm3D(x: number, y: number, z: number, seed: number, octaves: number, roughness: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3D(x * freq, y * freq, z * freq, seed + o * 97);
    norm += amp;
    amp *= roughness;
    freq *= 2.04;
  }
  return norm > 0 ? sum / norm : 0.5;
}

export const GRID_WIDTH = 192;
export const GRID_HEIGHT = 96;

function inferProfile(body: CelestialBody): string {
  if (body.visualProfile) return body.visualProfile;
  const n = body.name.toLowerCase();
  if (n.includes("earth") && !n.includes("super")) return "earth";
  if (n.includes("mars")) return "mars";
  if (n.includes("venus")) return "venus";
  if (n.includes("mercury")) return "mercury";
  if (n.includes("moon") && !n.includes("shepherd")) return "moon";
  if (n.includes("jupiter")) return "jupiter";
  if (n.includes("saturn")) return "saturn";
  if (n.includes("uranus")) return "uranus";
  if (n.includes("neptune")) return "neptune";
  if (n.includes("io")) return "io";
  if (n.includes("europa")) return "europa";
  if (n.includes("titan")) return "titan";
  if (body.subtype === "gas_giant") return "jupiter";
  if (body.subtype === "ice_giant") return "neptune";
  if (body.subtype === "ocean_world") return "ocean";
  if (body.subtype === "icy_moon" || body.subtype === "comet") return "europa";
  return "generic";
}

export function createSurfaceGrid(body: CelestialBody): SurfaceGrid {
  const width = GRID_WIDTH;
  const height = GRID_HEIGHT;
  const n = width * height;
  const elevation = new Float32Array(n);
  const temperature = new Float32Array(n);
  const albedo = new Float32Array(n);
  const waterDepth = new Float32Array(n);
  const iceThickness = new Float32Array(n);
  const vegetation = new Float32Array(n);
  const volcanism = new Float32Array(n);
  const cityLights = new Float32Array(n);
  const craters = new Float32Array(n);
  const tectonicPlate = new Float32Array(n);
  const windU = new Float32Array(n);
  const windV = new Float32Array(n);

  const isGas = body.subtype === "gas_giant" || body.subtype === "ice_giant";
  const seed = body.textureSeed;
  const { octaves, roughness, seaLevelOffset, continentScale } = body.proceduralParams;
  const profile = inferProfile(body);

  // Pass 1: elevation & tectonic plates
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const lat = (0.5 - v) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const lon = u * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const ny = sinLat;
      const nz = cosLat * Math.sin(lon);
      const idx = y * width + x;

      let elev: number;
      if (isGas) {
        const warp = fbm3D(nx * 2.5, ny * 6.0, nz * 2.5, seed, 4, 0.52);
        const jetFreq = profile === "jupiter" ? 14 : profile === "saturn" ? 11 : 7;
        const band = Math.sin(lat * jetFreq + (warp - 0.5) * 4.2);
        const fine = fbm3D(nx * 6, ny * 14, nz * 6, seed + 17, 4, 0.55) - 0.5;
        elev = 0.5 + 0.28 * band + 0.22 * fine;
        // Great Red Spot / Dark Vortex oval
        if (profile === "jupiter" || profile === "neptune") {
          const spotLat = profile === "jupiter" ? -0.38 : -0.35;
          const spotLon = 2.2;
          const dLat = (lat - spotLat) / 0.13;
          let dLon = lon - spotLon;
          if (dLon > Math.PI) dLon -= Math.PI * 2;
          if (dLon < -Math.PI) dLon += Math.PI * 2;
          const rSpot = Math.hypot(dLon / 0.24, dLat);
          if (rSpot < 1) {
            volcanism[idx] = (1 - rSpot * rSpot) * (profile === "jupiter" ? 0.92 : 0.65);
          }
        }
      } else {
        const base = fbm3D(
          nx * continentScale,
          ny * continentScale,
          nz * continentScale,
          seed,
          octaves,
          roughness,
        );
        const detail = fbm3D(nx * 6.5, ny * 6.5, nz * 6.5, seed + 211, 3, 0.5);
        const ridge = 1 - Math.abs(2 * fbm3D(nx * 4.5, ny * 4.5, nz * 4.5, seed + 333, 3, 0.5) - 1);
        elev = Math.max(0, Math.min(1, base * 0.68 + ridge * 0.22 + detail * 0.1 + seaLevelOffset));

        // Realistic crater bowls on rocky/icy cratered worlds
        if (profile === "moon" || profile === "mercury" || profile === "mars" || body.proceduralParams.craterDensity > 0.35) {
          const cNoise = fbm3D(nx * 11, ny * 11, nz * 11, seed + 555, 2, 0.5);
          if (cNoise > 0.67) {
            const bowl = Math.min(1, (cNoise - 0.67) * 5.0);
            craters[idx] = bowl;
            elev = Math.max(0, elev - bowl * 0.12);
          }
        }
        // Europa reddish tectonic lineae cracks
        if (profile === "europa") {
          const crack1 = 1 - Math.abs(2 * fbm3D(nx * 7.2, ny * 7.2, nz * 7.2, seed + 881, 2, 0.5) - 1);
          if (crack1 > 0.88) {
            craters[idx] = (crack1 - 0.88) * 8.0;
          }
        }
        // Io volcanic calderas
        if (profile === "io") {
          const cald = fbm3D(nx * 9.5, ny * 9.5, nz * 9.5, seed + 991, 2, 0.55);
          if (cald > 0.72) {
            volcanism[idx] = Math.min(1, (cald - 0.72) * 3.8);
          }
        }
      }

      elevation[idx] = elev;
      tectonicPlate[idx] = Math.floor(
        fbm3D(nx * 1.9, ny * 1.9, nz * 1.9, seed + 701, 2, 0.5) * 7,
      );
    }
  }

  // Pass 2: Quantile-calibrated sea level so oceanCoverage matches accurately!
  const targetOcean = body.climate.oceanCoverage;
  let seaLevel = 0.45;
  if (!isGas && targetOcean > 0.01) {
    const sorted = Float32Array.from(elevation).sort();
    const qIdx = Math.max(0, Math.min(sorted.length - 1, Math.floor(targetOcean * sorted.length)));
    seaLevel = sorted[qIdx];
  }

  // Pass 3: water, ice, temperature, vegetation, city lights, winds
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const lat = (0.5 - v) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const lon = u * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const ny = sinLat;
      const nz = cosLat * Math.sin(lon);
      const idx = y * width + x;
      const elev = elevation[idx];

      if (!isGas && targetOcean > 0.01 && elev < seaLevel) {
        waterDepth[idx] = Math.min(1, (seaLevel - elev) / Math.max(0.08, seaLevel));
      }

      const latAbs = Math.abs(sinLat);
      const localT = body.climate.meanTempK + 22 - latAbs * 56 - Math.max(0, elev - seaLevel) * 28;
      temperature[idx] = Math.max(3, localT);

      if (profile === "moon" || profile === "mercury") {
        iceThickness[idx] = 0;
      } else if (profile === "mars") {
        if (Math.abs(lat) > 1.36) {
          iceThickness[idx] = Math.min(1, (Math.abs(lat) - 1.36) * 4.5);
        }
      } else if (!isGas && (body.composition.water > 0.005 || body.climate.iceCoverage > 0.02)) {
        if (localT < 267 || (latAbs > 0.88 && body.climate.iceCoverage > 0.02)) {
          iceThickness[idx] = Math.min(1, (272 - localT) / 36 + body.climate.iceCoverage * 0.45);
        }
      }

      if (body.biosphere.active && waterDepth[idx] <= 0 && iceThickness[idx] < 0.25 && localT > 266 && localT < 328) {
        const moisture = fbm3D(nx * 3.8, ny * 3.8, nz * 3.8, seed + 911, 3, 0.5);
        // Subtropical desert belt around |lat| ~ 22-32 deg
        const desertPenalty = Math.exp(-Math.pow((Math.abs(lat) - 0.46) / 0.16, 2)) * 0.48;
        const veg = Math.max(0, Math.min(1, body.biosphere.floraBiomass * (0.45 + moisture * 0.75 - desertPenalty)));
        vegetation[idx] = veg;
      }

      if (body.civilization.active && waterDepth[idx] <= 0 && iceThickness[idx] < 0.3) {
        const urbanNoise = fbm3D(nx * 14, ny * 14, nz * 14, seed + 1234, 3, 0.6);
        const coastalBoost = elev - seaLevel < 0.08 ? 0.06 : 0;
        if (urbanNoise + coastalBoost > 0.6 && Math.abs(lat) < 1.1) {
          cityLights[idx] = Math.min(1, (urbanNoise + coastalBoost - 0.6) * 5.2 * body.civilization.cityLightIntensity);
        }
      }

      windU[idx] = Math.cos(lat * 3) * (isGas ? 180 : 18);
      windV[idx] = -Math.sin(lat * 2) * (isGas ? 45 : 6);

      albedo[idx] =
        iceThickness[idx] > 0.25
          ? 0.72
          : waterDepth[idx] > 0
            ? 0.09
            : vegetation[idx] > 0.2
              ? 0.16
              : body.climate.bondAlbedo;
    }
  }

  return {
    width,
    height,
    elevation,
    temperature,
    albedo,
    waterDepth,
    iceThickness,
    vegetation,
    volcanism,
    cityLights,
    craters,
    tectonicPlate,
    windU,
    windV,
  };
}

export function ensureSurfaceGrid(body: CelestialBody): SurfaceGrid | null {
  if (body.category === "star" || body.category === "compact" || body.category === "exotic" || body.category === "spacecraft") {
    return null;
  }
  if (!body.surfaceGrid) {
    body.surfaceGrid = createSurfaceGrid(body);
  }
  return body.surfaceGrid;
}

/** Update planetary climate, phase chemistry, atmospheric escape, tectonics & hydrology. */
export function stepClimateAndGeology(
  body: CelestialBody,
  stars: CelestialBody[],
  dtSimS: number,
  simTimeS: number,
  settings: PhysicsSettings,
): void {
  if (!body.alive || dtSimS <= 0) return;
  if (body.category === "star" || body.category === "compact" || body.category === "exotic") return;

  if (body.impactGlow > 0) {
    const decay = Math.min(1, dtSimS / (45 * DAY_S));
    body.impactGlow = Math.max(0, body.impactGlow - decay);
  }

  if (body.seismicWaves.length > 0) {
    body.seismicWaves = body.seismicWaves.filter((w) => Math.abs(simTimeS - w.startTimeS) < 18000);
  }

  if (!settings.enableClimate) return;

  // 1. Multi-star incoming stellar irradiance
  let totalFluxWm2 = 0;
  for (const s of stars) {
    if (!s.alive || s.luminosityW <= 0) continue;
    const dx = s.pos[0] - body.pos[0];
    const dy = s.pos[1] - body.pos[1];
    const dz = s.pos[2] - body.pos[2];
    const r2 = dx * dx + dy * dy + dz * dz + s.radiusM * s.radiusM;
    let dimFactor = 1;
    if (s.megastructure?.kind === "dyson_swarm") {
      dimFactor = Math.max(0.08, 1 - s.megastructure.completion * 0.75);
    }
    totalFluxWm2 += (s.luminosityW * dimFactor) / (4 * Math.PI * r2);
  }

  const tf = body.civilization.terraforming;
  if (tf.orbitalMirrors > 0) totalFluxWm2 *= 1 + tf.orbitalMirrors * 0.14;
  if (tf.l1Sunshade > 0) totalFluxWm2 *= Math.max(0.25, 1 - tf.l1Sunshade * 0.18);
  if (body.climate.volcanicAerosols > 0) {
    totalFluxWm2 *= Math.max(0.4, 1 - body.climate.volcanicAerosols * 0.45);
    body.climate.volcanicAerosols = Math.max(0, body.climate.volcanicAerosols - Math.abs(dtSimS) / (6 * YEAR_S));
  }

  const gSurf = (G_SI * Math.abs(body.massKg)) / Math.max(1, body.radiusM * body.radiusM);
  const vEsc = Math.sqrt((2 * G_SI * Math.abs(body.massKg)) / Math.max(1, body.radiusM));

  if (tf.ghgFactories > 0) {
    const addPa = tf.ghgFactories * 420 * (Math.abs(dtSimS) / YEAR_S);
    body.climate.surfacePressurePa = Math.min(9.5e6, body.climate.surfacePressurePa + addPa);
    body.composition.co2 = Math.min(0.95, body.composition.co2 + tf.ghgFactories * 0.002 * (Math.abs(dtSimS) / YEAR_S));
  }
  if (tf.scrubberFactories > 0) {
    body.composition.co2 = Math.max(0.0002, body.composition.co2 - tf.scrubberFactories * 0.003 * (Math.abs(dtSimS) / YEAR_S));
  }
  if (tf.cometBeacons > 0) {
    body.composition.water = Math.min(0.4, body.composition.water + tf.cometBeacons * 0.0015 * (Math.abs(dtSimS) / YEAR_S));
  }

  const shielded = body.climate.dynamoActive || tf.magneticShield;
  if (body.climate.surfacePressurePa > 1 && vEsc < 25000) {
    const thermalFactor = Math.max(0, body.climate.meanTempK / 300) * (11200 / Math.max(800, vEsc));
    const shieldMul = shielded ? 0.05 : 2.8;
    const lossRate = 0.000018 * thermalFactor * shieldMul * (Math.abs(dtSimS) / YEAR_S);
    body.climate.escapeRateKgS = lossRate * body.climate.surfacePressurePa * 0.01;
    body.climate.surfacePressurePa = Math.max(0, body.climate.surfacePressurePa * (1 - Math.min(0.2, lossRate)));
  }

  // Calibrated Greenhouse Model (matches Earth ~+33 K, Venus ~+510 K, Mars ~+6 K, Titan ~+20 K)
  const atmBar = body.climate.surfacePressurePa / 101325;
  const isGas = body.subtype === "gas_giant" || body.subtype === "ice_giant";
  let rawGreenhouse = 0;
  if (isGas) {
    rawGreenhouse = 14 + body.composition.ch4 * 180;
  } else if (atmBar > 0.0005) {
    const co2Factor = body.composition.co2 * 145;
    const ch4Factor = body.composition.ch4 * 120;
    const co2Load = atmBar * body.composition.co2;
    const h2oFeedback = body.climate.oceanCoverage * 37;
    const denseCo2Runaway = 415 * (1 - Math.exp(-Math.pow(co2Load / 22, 1.35)));
    rawGreenhouse = Math.min(
      560,
      10.0 * Math.log1p(atmBar * (1 + co2Factor + ch4Factor)) + denseCo2Runaway + h2oFeedback,
    );
  }
  body.climate.greenhouseK += (rawGreenhouse - body.climate.greenhouseK) * Math.min(1, dtSimS / (5 * DAY_S));

  // Calibrated Bond Albedo (preserves high cloud albedo on Venus/Giants while permitting ice-albedo runaway on terrestrials)
  let effAlbedo = body.climate.bondAlbedo;
  if (!isGas && body.composition.co2 < 0.7) {
    effAlbedo = Math.max(
      0.08,
      Math.min(0.84, 0.24 - body.climate.oceanCoverage * 0.07 + body.climate.iceCoverage * 0.44 + body.climate.cloudCoverage * 0.16),
    );
    body.climate.bondAlbedo = effAlbedo;
  }

  const area = 4 * Math.PI * body.radiusM * body.radiusM;
  const internalFlux =
    body.climate.internalHeatWm2 +
    (body.climate.tidalHeatingW + body.impactGlow * 4e17) / Math.max(1, area);
  const absorbedFlux = totalFluxWm2 * (1 - effAlbedo) * 0.25 + internalFlux;
  const eqTemp = Math.pow(Math.max(3, absorbedFlux / SIGMA_SB), 0.25);
  const targetTemp = Math.max(3, eqTemp + body.climate.greenhouseK + body.impactGlow * 1400);

  const inertiaS = Math.max(DAY_S * 0.5, DAY_S * (3 + Math.min(100, atmBar) * 16 + body.climate.oceanCoverage * 35));
  const blend = Math.min(1, dtSimS / inertiaS);
  body.climate.meanTempK += (targetTemp - body.climate.meanTempK) * blend;
  body.temperatureK = body.climate.meanTempK;

  const tMean = body.climate.meanTempK;
  const hasWater = body.composition.water > 0.002;
  if (hasWater && !isGas) {
    const boilPoint = 373.15 + Math.log1p(atmBar) * 38;
    if (tMean < 258) {
      body.climate.iceCoverage = Math.min(1, body.climate.iceCoverage + blend * 0.35);
      body.climate.oceanCoverage = Math.max(0, body.climate.oceanCoverage - blend * 0.3);
      body.climate.precipitationType = tMean < 110 && body.composition.ch4 > 0.005 ? "methane" : "none";
    } else if (tMean > boilPoint) {
      body.climate.oceanCoverage = Math.max(0, body.climate.oceanCoverage - blend * 0.45);
      body.climate.iceCoverage = Math.max(0, body.climate.iceCoverage - blend * 0.8);
      body.climate.cloudCoverage = Math.min(0.98, body.climate.cloudCoverage + blend * 0.3);
      body.climate.precipitationType = tMean > 1300 ? "iron" : "acid";
    } else {
      const targetOcean = Math.min(0.96, body.composition.water * 21.6);
      body.climate.oceanCoverage += (targetOcean - body.climate.oceanCoverage) * blend * 0.12;
      const targetIce = Math.max(0, Math.min(0.5, (292 - tMean) / 55));
      body.climate.iceCoverage += (targetIce - body.climate.iceCoverage) * blend * 0.18;
      body.climate.cloudCoverage = Math.min(0.85, 0.17 + body.climate.oceanCoverage * 0.44);
      body.climate.precipitationType = "water";
    }
  }

  if (body.subtype === "icy_moon" || body.climate.subsurfaceOceanKm > 0) {
    const tidalIntensity = body.climate.tidalHeatingW / 1e12;
    body.climate.subsurfaceOceanKm = Math.max(0, Math.min(180, 20 + tidalIntensity * 14));
    body.climate.iceShellKm = Math.max(1, 45 - tidalIntensity * 3.2);
  }

  const uvWeight = stars.some((s) => s.alive && s.temperatureK > 7000) ? 1.8 : 0.9;
  body.climate.hazeOpacity = Math.min(
    0.85,
    (body.composition.ch4 * 3.2 + (body.climate.volcanicAerosols || 0)) * uvWeight,
  );

  const grid = body.surfaceGrid;
  if (grid) {
    const profile = inferProfile(body);
    const seasonPhase = (simTimeS / YEAR_S) * Math.PI * 2;
    const tiltRad = (body.axialTiltDeg * Math.PI) / 180;
    let subSolarLat = Math.sin(seasonPhase) * tiltRad;
    if (stars.length > 0 && stars[0].alive) {
      const sdx = stars[0].pos[0] - body.pos[0];
      const sdy = stars[0].pos[1] - body.pos[1];
      const sdz = stars[0].pos[2] - body.pos[2];
      const sDist = Math.hypot(sdx, sdy, sdz);
      if (sDist > 1e-6) {
        const dotPole = (-Math.sin(tiltRad) * sdx + Math.cos(tiltRad) * sdy) / sDist;
        subSolarLat = Math.asin(Math.max(-1, Math.min(1, dotPole)));
      }
    }
    let minT = Infinity;
    let maxT = -Infinity;

    for (let y = 0; y < grid.height; y++) {
      const lat = (0.5 - (y + 0.5) / grid.height) * Math.PI;
      const latDiff = Math.abs(lat - subSolarLat);
      const latCooling = (1 - Math.cos(latDiff)) * (atmBar > 0.2 ? 42 : 120);

      for (let x = 0; x < grid.width; x++) {
        const idx = y * grid.width + x;
        const elevBoost = (0.5 - grid.elevation[idx]) * 18;
        const cellT = Math.max(3, tMean + 18 - latCooling + elevBoost + body.impactGlow * 900);
        grid.temperature[idx] = cellT;
        if (cellT < minT) minT = cellT;
        if (cellT > maxT) maxT = cellT;

        if (!isGas && profile !== "moon" && profile !== "mercury") {
          const allowWaterIce = body.composition.water > 0.005 || body.climate.iceCoverage > 0.02;
          if (profile === "mars") {
            if (Math.abs(lat) > 1.38 && cellT < 245) {
              grid.iceThickness[idx] = Math.min(1, grid.iceThickness[idx] + blend * 0.25);
            } else if (Math.abs(lat) < 1.32) {
              grid.iceThickness[idx] = Math.max(0, grid.iceThickness[idx] - blend * 0.45);
            }
          } else if (allowWaterIce) {
            if (cellT < 267 && (grid.waterDepth[idx] > 0 || body.climate.iceCoverage > 0.35)) {
              grid.iceThickness[idx] = Math.min(1, grid.iceThickness[idx] + blend * 0.25);
            } else if (cellT > 277 && Math.abs(lat) < 1.25) {
              grid.iceThickness[idx] = Math.max(0, grid.iceThickness[idx] - blend * 0.35);
            }
          }
          if (settings.enableTectonics && Math.abs(dtSimS) > 1e5 && gSurf > 1) {
            const leftIdx = y * grid.width + ((x - 1 + grid.width) % grid.width);
            if (grid.tectonicPlate[idx] !== grid.tectonicPlate[leftIdx]) {
              grid.elevation[idx] = Math.min(1, grid.elevation[idx] + 0.0004 * Math.min(10, Math.abs(dtSimS) / (1e6 * YEAR_S)));
              grid.volcanism[idx] = Math.min(1, grid.volcanism[idx] + 0.002);
            }
          }
        }
      }
    }
    body.climate.minTempK = Number.isFinite(minT) ? minT : tMean - 15;
    body.climate.maxTempK = Number.isFinite(maxT) ? maxT : tMean + 15;
  } else {
    body.climate.minTempK = Math.max(3, tMean - 22);
    body.climate.maxTempK = tMean + 22;
  }

  void AU_M;
  void L_SUN;
}

export function applyPlanetBrush(
  body: CelestialBody,
  u: number,
  v: number,
  mode: SculptBrushMode,
  strength: number,
  radiusNorm: number,
): void {
  const grid = ensureSurfaceGrid(body);
  if (!grid) return;

  const cx = u * grid.width;
  const cy = v * grid.height;
  body.surfaceSculpted = true;
  const radX = Math.max(2.5, radiusNorm * grid.width);
  const radY = Math.max(2.5, radiusNorm * grid.height);

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      let dx = Math.abs(x + 0.5 - cx);
      if (dx > grid.width * 0.5) dx = grid.width - dx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx / radX, dy / radY);
      if (d > 1) continue;

      const falloff = (1 - d * d) * strength;
      const idx = y * grid.width + x;

      switch (mode) {
        case "raise":
          grid.elevation[idx] = Math.min(1, grid.elevation[idx] + 0.14 * falloff);
          break;
        case "dig":
          grid.elevation[idx] = Math.max(0, grid.elevation[idx] - 0.14 * falloff);
          break;
        case "smooth": {
          const left = grid.elevation[y * grid.width + ((x - 1 + grid.width) % grid.width)];
          const right = grid.elevation[y * grid.width + ((x + 1) % grid.width)];
          const up = grid.elevation[Math.max(0, y - 1) * grid.width + x];
          const down = grid.elevation[Math.min(grid.height - 1, y + 1) * grid.width + x];
          const avg = (left + right + up + down) * 0.25;
          grid.elevation[idx] += (avg - grid.elevation[idx]) * Math.min(1, falloff);
          break;
        }
        case "water":
          grid.waterDepth[idx] = Math.min(1, grid.waterDepth[idx] + 0.35 * falloff);
          grid.iceThickness[idx] = Math.max(0, grid.iceThickness[idx] - 0.4 * falloff);
          break;
        case "ice":
          grid.iceThickness[idx] = Math.min(1, grid.iceThickness[idx] + 0.4 * falloff);
          break;
        case "lava":
          grid.volcanism[idx] = Math.min(1, grid.volcanism[idx] + 0.5 * falloff);
          grid.temperature[idx] = Math.max(grid.temperature[idx], 1350);
          grid.iceThickness[idx] = 0;
          grid.waterDepth[idx] = 0;
          break;
        case "forest":
          grid.vegetation[idx] = Math.min(1, grid.vegetation[idx] + 0.45 * falloff);
          body.biosphere.active = true;
          break;
        case "crater": {
          const rim = d > 0.68 ? 0.12 * (1 - Math.abs(d - 0.84) / 0.16) : -0.18 * (1 - d / 0.68);
          grid.elevation[idx] = Math.max(0, Math.min(1, grid.elevation[idx] + rim * strength));
          grid.craters[idx] = Math.min(1, grid.craters[idx] + 0.45 * falloff);
          break;
        }
      }
    }
  }
}

function heatRamp(t: number): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.25) return [0.05, c * 4 * 0.6, 0.45 + c * 4 * 0.55];
  if (c < 0.5) {
    const k = (c - 0.25) * 4;
    return [0.05 + k * 0.15, 0.6 + k * 0.35, 1.0 - k * 0.65];
  }
  if (c < 0.75) {
    const k = (c - 0.5) * 4;
    return [0.2 + k * 0.8, 0.95 - k * 0.2, 0.35 - k * 0.3];
  }
  const k = (c - 0.75) * 4;
  return [1.0, 0.75 - k * 0.6, 0.05 + k * 0.1];
}

/** Rasterize SurfaceGrid into Color RGBA (`outRgba`) + Relief/City/Ocean/Magma Data RGBA (`outDataRgba`). */
export function rasterizeSurfaceTexture(
  body: CelestialBody,
  heatmapMode: HeatmapMode,
  spectralBand: SpectralBand,
  outRgba: Uint8Array,
  outDataRgba?: Uint8Array,
): void {
  const grid = ensureSurfaceGrid(body);
  if (!grid) return;

  const isGas = body.subtype === "gas_giant" || body.subtype === "ice_giant";
  const profile = inferProfile(body);
  const baseHex = body.colorHex.replace("#", "");
  const br = parseInt(baseHex.slice(0, 2) || "80", 16) / 255;
  const bg = parseInt(baseHex.slice(2, 4) || "90", 16) / 255;
  const bb = parseInt(baseHex.slice(4, 6) || "b0", 16) / 255;

  const pigHex = body.biosphere.pigmentHex.replace("#", "");
  const pr = parseInt(pigHex.slice(0, 2) || "2c", 16) / 255;
  const pg = parseInt(pigHex.slice(2, 4) || "a8", 16) / 255;
  const pb = parseInt(pigHex.slice(4, 6) || "5c", 16) / 255;

  const gSurf = (G_SI * Math.abs(body.massKg)) / Math.max(1, body.radiusM * body.radiusM);

  for (let y = 0; y < grid.height; y++) {
    const lat = (0.5 - (y + 0.5) / grid.height) * Math.PI;
    const latAbs = Math.abs(lat);
    for (let x = 0; x < grid.width; x++) {
      const idx = y * grid.width + x;
      const p4 = idx * 4;
      let r = br;
      let g = bg;
      let b = bb;

      const elev = grid.elevation[idx];
      const water = grid.waterDepth[idx];
      const ice = grid.iceThickness[idx];
      const veg = grid.vegetation[idx];
      const volc = grid.volcanism[idx];
      const temp = grid.temperature[idx];

      if (spectralBand === "infrared") {
        const tempNorm = Math.min(1, Math.max(0, (temp - 60) / 1400));
        [r, g, b] = heatRamp(tempNorm);
      } else if (spectralBand === "ultraviolet") {
        const aurora = latAbs > 1.05 && body.climate.dynamoActive ? (latAbs - 1.05) * 1.8 : 0;
        r = 0.15 + aurora * 0.45;
        g = 0.12 + aurora * 0.7;
        b = 0.48 + grid.albedo[idx] * 0.5 + aurora * 0.4;
      } else if (spectralBand === "xray" || spectralBand === "gamma") {
        const activity = volc * 0.7 + (body.climate.magneticFieldT > 1e-4 ? 0.3 : 0.05);
        r = activity * 0.7;
        g = activity * 0.4;
        b = 0.12 + activity * 0.9;
      } else if (spectralBand === "radio") {
        const sig = grid.cityLights[idx] + (body.climate.dynamoActive ? 0.2 : 0.03);
        r = 0.06;
        g = Math.min(1, 0.25 + sig * 0.75);
        b = Math.min(1, 0.35 + sig * 0.65);
      } else if (heatmapMode === "temperature") {
        [r, g, b] = heatRamp((temp - 120) / 360);
      } else if (heatmapMode === "elevation") {
        [r, g, b] = heatRamp(elev);
      } else if (heatmapMode === "gravity") {
        const gNorm = Math.min(1, (gSurf + (0.5 - elev) * 1.5) / 25);
        [r, g, b] = heatRamp(gNorm);
      } else if (heatmapMode === "pressure") {
        const pNorm = Math.min(1, Math.log10(1 + body.climate.surfacePressurePa / 1000) / 4);
        [r, g, b] = heatRamp(pNorm);
      } else if (heatmapMode === "habitability") {
        const hCell =
          temp > 265 && temp < 325 && body.climate.surfacePressurePa > 8000
            ? 0.55 + veg * 0.45
            : 0.1;
        [r, g, b] = heatRamp(hCell);
      } else if (heatmapMode === "tectonics") {
        [r, g, b] = heatRamp((grid.tectonicPlate[idx] % 7) / 6);
      } else if (heatmapMode === "radiation" || heatmapMode === "magnetic") {
        const magNorm = body.climate.dynamoActive ? Math.sin(latAbs) * 0.8 + 0.15 : 0.05;
        [r, g, b] = heatRamp(magNorm);
      } else {
        // Realistic Planet-Specific Palettes
        if (profile === "jupiter") {
          const band = elev;
          r = 0.72 + band * 0.24;
          g = 0.52 + band * 0.3;
          b = 0.34 + band * 0.32;
          if (volc > 0.15) {
            r = r * (1 - volc) + 0.86 * volc;
            g = g * (1 - volc) + 0.32 * volc;
            b = b * (1 - volc) + 0.18 * volc;
          }
        } else if (profile === "saturn") {
          r = 0.78 + elev * 0.18;
          g = 0.68 + elev * 0.18;
          b = 0.46 + elev * 0.16;
        } else if (profile === "uranus") {
          r = 0.44 + elev * 0.16;
          g = 0.76 + elev * 0.14;
          b = 0.82 + elev * 0.14;
        } else if (profile === "neptune") {
          r = 0.12 + elev * 0.16;
          g = 0.28 + elev * 0.24;
          b = 0.76 + elev * 0.22;
          if (volc > 0.15) {
            r *= 1 - volc * 0.55;
            g *= 1 - volc * 0.55;
            b *= 1 - volc * 0.35;
          }
        } else if (profile === "venus") {
          const band = Math.sin(lat * 6 + elev * 4) * 0.5 + 0.5;
          r = 0.82 + band * 0.14;
          g = 0.68 + band * 0.16;
          b = 0.4 + band * 0.12;
        } else if (profile === "titan") {
          r = 0.76 + elev * 0.16;
          g = 0.56 + elev * 0.15;
          b = 0.22 + elev * 0.1;
        } else if (profile === "io") {
          r = 0.82 + elev * 0.14;
          g = 0.66 + elev * 0.2;
          b = 0.16 + elev * 0.12;
        } else if (profile === "europa") {
          r = 0.84 + elev * 0.12;
          g = 0.88 + elev * 0.1;
          b = 0.92 + elev * 0.08;
          if (grid.craters[idx] > 0.05) {
            const c = Math.min(1, grid.craters[idx]);
            r = r * (1 - c) + 0.62 * c;
            g = g * (1 - c) + 0.38 * c;
            b = b * (1 - c) + 0.28 * c;
          }
        } else if (profile === "mars") {
          r = 0.55 + elev * 0.35;
          g = 0.24 + elev * 0.2;
          b = 0.14 + elev * 0.12;
        } else if (profile === "moon" || profile === "mercury") {
          // Dark basaltic maria in lowlands + bright highland regolith
          const tone = elev < 0.42 ? 0.26 + elev * 0.45 : 0.48 + elev * 0.34;
          r = tone * 0.98;
          g = tone * 0.97;
          b = tone * 0.95;
          if (grid.craters[idx] > 0.05) {
            const c = grid.craters[idx] * 0.35;
            r = r * (1 - c) + 0.78 * c;
            g = g * (1 - c) + 0.79 * c;
            b = b * (1 - c) + 0.82 * c;
          }
        } else {
          // Earth / Super-Earth / Terrestrial desert-continent-mountain ramp
          const desertMask = Math.exp(-Math.pow((latAbs - 0.46) / 0.18, 2));
          const rockR = 0.52 + elev * 0.32 + desertMask * 0.18;
          const rockG = 0.44 + elev * 0.26 + desertMask * 0.14;
          const rockB = 0.32 + elev * 0.2;
          r = rockR;
          g = rockG;
          b = rockB;
        }

        // Oceans with turquoise shallow continental shelf & abyssal navy
        if (!isGas && water > 0.01) {
          const shallow = 1 - water;
          r = 0.03 + shallow * 0.09;
          g = 0.16 + shallow * 0.34;
          b = 0.44 + shallow * 0.36;
        }

        // Flora biomes (star-spectrum adapted pigment!)
        if (!isGas && veg > 0.02 && water <= 0.04) {
          const vMix = Math.min(1, veg);
          r = r * (1 - vMix) + pr * vMix;
          g = g * (1 - vMix) + pg * vMix;
          b = b * (1 - vMix) + pb * vMix;
        }

        // Alpine snow peaks & polar ice caps
        if (!isGas && (ice > 0.08 || (elev > 0.84 && body.climate.meanTempK < 310))) {
          const iMix = Math.min(1, Math.max(ice, (elev - 0.84) * 5));
          r = r * (1 - iMix) + 0.92 * iMix;
          g = g * (1 - iMix) + 0.95 * iMix;
          b = b * (1 - iMix) + 0.99 * iMix;
        }

        // Molten volcanism / post-impact glow (solid worlds only)
        if (!isGas && (volc > 0.08 || temp > 900)) {
          const glow = Math.min(1, Math.max(volc, (temp - 900) / 900));
          const [lr, lg, lb] = kelvinToRgb(900 + glow * 1700);
          r = r * (1 - glow) + lr * glow;
          g = g * (1 - glow) + lg * glow;
          b = b * (1 - glow) + lb * glow;
        }
      }

      outRgba[p4] = Math.max(0, Math.min(255, Math.round(r * 255)));
      outRgba[p4 + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      outRgba[p4 + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      outRgba[p4 + 3] = 255;

      if (outDataRgba) {
        // R = elevation for GLSL bump shading, G = real coastal city lights, B = ocean specular mask, A = volcanic glow
        outDataRgba[p4] = Math.max(0, Math.min(255, Math.round(elev * 255)));
        outDataRgba[p4 + 1] = Math.max(0, Math.min(255, Math.round(grid.cityLights[idx] * 255)));
        outDataRgba[p4 + 2] = water > 0.02 && ice < 0.25 ? 255 : 0;
        outDataRgba[p4 + 3] = !isGas && (volc > 0.08 || temp > 900) ? 255 : 0;
      }
    }
  }
}
