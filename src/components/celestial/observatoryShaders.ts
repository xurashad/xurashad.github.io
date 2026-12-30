export interface PortalMoon {
  id: string;
  label: string;
  href: string;
  color: string;
  dist: number;
  speed: number;
  size: number;
  phase?: number;
  tilt?: [number, number, number];
}

export interface PortalQuickLink {
  label: string;
  href: string;
}

export interface PortalRealm {
  id: string;
  label: string;
  href: string;
  subtitle: string;
  desc: string;
  color: string;
  radius: number;
  orbitRadius: number;
  speed: number;
  phase: number;
  tiltX: number;
  tiltZ: number;
  moons?: PortalMoon[];
  quickLinks?: PortalQuickLink[];
}

export const PORTAL_REALMS: PortalRealm[] = [
  {
    id: "apps",
    label: "Apps",
    href: "/apps",
    subtitle: "Cerenkov Crystal World",
    desc: "26 browser-native tools spanning Universe Sandbox, MediaForge, WebGL2 fractals, Standard Model particle visualizer, Periodic Table 3D, WeTeX, and AI studios.",
    color: "#00e5ff",
    radius: 0.40,
    orbitRadius: 4.30,
    speed: 0.22,
    phase: 0.4,
    tiltX: 0.14,
    tiltZ: 0.09,
    quickLinks: [
      { label: "All 26 Apps", href: "/apps" },
      { label: "Universe", href: "/apps/universe-sandbox" },
      { label: "Fractals", href: "/apps/fractal-explorer" },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    href: "/resources",
    subtitle: "Amethyst Ringed Giant",
    desc: "Open CC0 scientific datasets, JHEP 2025 Mathematica notebooks on twisted sigma models, academic PDFs, and the 658-page Foundations of Theoretical Physics treatise.",
    color: "#a855f7",
    radius: 0.52,
    orbitRadius: 7.75,
    speed: 0.165,
    phase: 1.55,
    tiltX: -0.18,
    tiltZ: 0.18,
    moons: [
      { id: "datasets", label: "Datasets", href: "/datasets", color: "#38bdf8", dist: 1.12, speed: 1.05, size: 0.11 },
      { id: "documents", label: "Documents", href: "/documents", color: "#fcd34d", dist: 1.44, speed: -0.78, size: 0.11 },
      { id: "books", label: "Books", href: "/books", color: "#c084fc", dist: 1.74, speed: 0.62, size: 0.12 },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    href: "/projects",
    subtitle: "Woven Meridian World",
    desc: "Dedicated research & cultural heritage initiatives — 4 live Science interactive labs (Integrability, Quantum Info, Theoretical Physics, Math) and 3 Palestinian heritage apps.",
    color: "#e04550",
    radius: 0.50,
    orbitRadius: 11.45,
    speed: 0.138,
    phase: 2.75,
    tiltX: 0.16,
    tiltZ: 0.14,
    moons: [
      { id: "science", label: "Science", href: "/projects/science", color: "#38bdf8", dist: 1.14, speed: 1.08, size: 0.115, phase: 0.55 },
      { id: "palestine", label: "Palestine", href: "/projects/palestine", color: "#dc2636", dist: 1.52, speed: -0.76, size: 0.135, phase: 3.65, tilt: [-0.15, 0, 0.22] },
    ],
  },
  {
    id: "personal",
    label: "Personal",
    href: "/personal",
    subtitle: "Moonstone Aurora Sanctuary",
    desc: "Longform essays on theoretical physics, cosmology, personal photography, and curated galleries of generative visual art and music.",
    color: "#c7d2fe",
    radius: 0.46,
    orbitRadius: 15.20,
    speed: 0.115,
    phase: 3.95,
    tiltX: 0.14,
    tiltZ: -0.16,
    moons: [
      { id: "blog", label: "Blog", href: "/blog", color: "#67e8f9", dist: 0.92, speed: 1.15, size: 0.11, phase: 0.3 },
      { id: "art", label: "Art Gallery", href: "/art", color: "#e879f9", dist: 1.26, speed: -0.85, size: 0.12, phase: 4.1 },
      { id: "photography", label: "Photography", href: "/photography", color: "#fcd34d", dist: 1.60, speed: 0.65, size: 0.11, phase: 2.2, tilt: [-0.16, 0, 0.18] },
    ],
  },
  {
    id: "cv",
    label: "CV",
    href: "/cv",
    subtitle: "Aurelian Astrolabe World",
    desc: "Academic profile at Durham University, publications, teaching modules, awards, talks, and technical skills.",
    color: "#fcd34d",
    radius: 0.48,
    orbitRadius: 18.80,
    speed: 0.095,
    phase: 5.05,
    tiltX: -0.12,
    tiltZ: -0.14,
    quickLinks: [{ label: "Full Interactive CV", href: "/cv" }],
  },
  {
    id: "contact",
    label: "Contact",
    href: "/contact",
    subtitle: "Binary Entangled World",
    desc: "Reach out for research collaborations, postdoctoral inquiries, lectures, and open-source conversations.",
    color: "#e879f9",
    radius: 0.42,
    orbitRadius: 22.10,
    speed: 0.08,
    phase: 6.0,
    tiltX: 0.18,
    tiltZ: 0.09,
    quickLinks: [{ label: "Send Message", href: "/contact" }],
  },
];

/* ── Shared GLSL Noise & Physical Bump Helpers (GLSL ES 1.00 Safe) ───────── */
const GLSL_NOISE_3D = `
float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x),
        mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
        mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise3(p);
    p = p * 2.03 + vec3(1.7, 9.2, 4.1);
    a *= 0.5;
  }
  return s / 0.9375;
}

float fbm5(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * noise3(p);
    p = p * 2.05 + vec3(2.3, 7.4, 5.1);
    a *= 0.5;
  }
  return s / 0.96875;
}

float ridgedFbm(vec3 p) {
  float s = 0.0;
  float a = 0.52;
  float weight = 1.0;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
    n = n * n * weight;
    weight = clamp(n * 1.45, 0.15, 1.0);
    s += n * a;
    p = p * 2.12 + vec3(4.1, 1.9, 6.7);
    a *= 0.5;
  }
  return clamp(s, 0.0, 1.0);
}

float craterField(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float md = 1.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      for (int z = -1; z <= 1; z++) {
        vec3 n = vec3(float(x), float(y), float(z));
        vec3 c = i + n;
        vec3 r = vec3(hash3(c), hash3(c + 13.7), hash3(c + 29.3));
        md = min(md, length(n + 0.16 + 0.68 * r - f));
      }
    }
  }
  return md;
}

float craterHeight(vec3 p) {
  float d1 = craterField(p * 4.4);
  float bowl1 = smoothstep(0.0, 0.34, d1) * 0.65 - 0.55;
  float rim1 = exp(-pow((d1 - 0.36) / 0.08, 2.0)) * 0.42;
  float d2 = craterField(p * 10.5 + 3.7);
  float bowl2 = smoothstep(0.0, 0.30, d2) * 0.30 - 0.25;
  float rim2 = exp(-pow((d2 - 0.33) / 0.075, 2.0)) * 0.22;
  return bowl1 + rim1 + bowl2 + rim2;
}

vec3 perturbNormalDeriv(vec3 wn, vec3 surfPos, float h, float strength) {
  vec3 dPosX = dFdx(surfPos);
  vec3 dPosY = dFdy(surfPos);
  float dhX = dFdx(h);
  float dhY = dFdy(h);
  vec3 r1 = cross(dPosY, wn);
  vec3 r2 = cross(wn, dPosX);
  float det = dot(dPosX, r1);
  vec3 grad = sign(det) * (dhX * r1 + dhY * r2);
  return normalize(abs(det) * wn - strength * grad);
}
`;

/* ── 1. Central Star-Engine Core — Pure Blue-to-Violet Fluorescent Flux ────── */
export const STAR_CORE_VERT = `
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
void main() {
  vLocalPos = position;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const STAR_CORE_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.15);

  vec3 q = vLocalPos * 3.2 + vec3(uTime * 0.25, -uTime * 0.22, uTime * 0.18);
  float n1 = fbm3(q);
  float n2 = fbm3(q * 2.15 - vec3(uTime * 0.34) + n1 * 0.8);
  float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
  float plasma = clamp(n1 * 0.55 + ridge * 0.45, 0.0, 1.0);

  vec3 deepIndigo = vec3(0.14, 0.18, 0.72);
  vec3 electricCyan = vec3(0.0, 0.92, 1.0);
  vec3 royalViolet = vec3(0.58, 0.20, 0.94);
  vec3 orchidRim = vec3(0.84, 0.48, 1.0);

  vec3 base = mix(deepIndigo, electricCyan, smoothstep(0.24, 0.72, plasma));
  base = mix(base, royalViolet, smoothstep(0.45, 0.88, n1));
  vec3 col = mix(base * (0.72 + 0.52 * ndv), orchidRim * 1.4, fresnel);
  col += electricCyan * pow(plasma, 3.0) * 0.55;
  col += vec3(0.86, 0.96, 1.0) * pow(ridge, 4.0) * 0.32;

  gl_FragColor = vec4(col, 0.98);
}
`;

/* ── 2. Central Accretion Flux Disc (Blue-to-Violet Spiral) ────────────────── */
export const ACCRETION_DISC_VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ACCRETION_DISC_FRAG = `
precision highp float;
varying vec3 vPos;
uniform float uTime;

void main() {
  float r = length(vPos.xy);
  float normR = clamp((r - 1.28) / 0.97, 0.0, 1.0);
  float ang = atan(vPos.y, vPos.x);
  float spiralA = 0.5 + 0.5 * sin(ang * 3.0 + normR * 11.0 - uTime * 2.0);
  float spiralB = 0.5 + 0.5 * cos(ang * 5.0 - normR * 15.0 + uTime * 1.4);
  float bands = 0.62 + 0.38 * sin(normR * 24.0 - uTime * 1.3);
  float edge = smoothstep(0.0, 0.16, normR) * smoothstep(1.0, 0.12, normR);

  vec3 cCyan = vec3(0.0, 0.90, 1.0);
  vec3 cIndigo = vec3(0.39, 0.40, 0.96);
  vec3 cViolet = vec3(0.76, 0.46, 1.0);
  vec3 col = mix(cCyan, cIndigo, normR * 0.7);
  col = mix(col, cViolet, smoothstep(0.35, 0.95, normR) * (0.5 + 0.5 * spiralB));

  float alpha = edge * (0.14 + 0.42 * spiralA * bands);
  gl_FragColor = vec4(col * 1.3, alpha);
}
`;

/* ── 3. Planetary Atmospheric Rayleigh Halo Shell ──────────────────────────── */
export const ATMO_HALO_VERT = `
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mvPos = viewMatrix * wp;
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const ATMO_HALO_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
uniform vec3 uColor;
uniform float uIntensity;

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float rim = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), 2.35);
  vec3 lightDir = normalize(-vWorldPos);
  float dayFactor = 0.22 + 0.78 * smoothstep(-0.35, 0.48, dot(normalize(vWorldNormal), lightDir));
  gl_FragColor = vec4(uColor, rim * uIntensity * dayFactor);
}
`;

/* ── 4. Five Realistic Bump-Mapped Planet Shaders + Moon Surface Shader ──── */
export const PLANET_SURF_VERT = `
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
void main() {
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vWorldViewDir = normalize(cameraPosition - wp.xyz);
  vec4 mvPos = viewMatrix * wp;
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

// 4A. APPS — Realistic Oceanic Exo-Earth (continents, bathymetry, mountain bump relief, ocean sun-glint & city lights)
export const PLANET_APPS_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);
  vec3 wv = normalize(vWorldViewDir);
  vec3 vn = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(vn, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 3.0);

  float continent = fbm5(dir * 2.55 + vec3(1.3, -0.4, 2.1));
  float ridge = ridgedFbm(dir * 5.6 + vec3(0.4, 2.2, -1.1));
  float moisture = fbm3(dir * 4.2 + vec3(4.2, 1.3, 0.7));

  float seaLevel = 0.50;
  float landElev = max(0.0, continent - seaLevel) * 2.0 + max(0.0, ridge - 0.38) * 0.45 * smoothstep(seaLevel - 0.03, seaLevel + 0.08, continent);
  float isLand = smoothstep(seaLevel - 0.014, seaLevel + 0.018, continent);

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, ridge * isLand, 0.16);

  vec3 lightDir = normalize(-vWorldPos);
  float ndlRaw = dot(wn, lightDir);
  float ndl = dot(bumpedN, lightDir);
  float diffuse = smoothstep(-0.14, 0.48, ndl);
  float nightMask = smoothstep(0.14, -0.26, ndlRaw);
  float terminator = exp(-ndlRaw * ndlRaw * 24.0);

  // Realistic ocean depth gradient + continental shelf
  float shelf = smoothstep(0.32, seaLevel, continent);
  vec3 deepOcean = vec3(0.015, 0.08, 0.28);
  vec3 coastalSea = vec3(0.04, 0.34, 0.58);
  vec3 oceanCol = mix(deepOcean, coastalSea, shelf * 0.88);

  // Biomes: emerald forest, ochre plains, slate alpine, snow peaks
  vec3 forest = vec3(0.08, 0.34, 0.24);
  vec3 steppe = vec3(0.34, 0.40, 0.28);
  vec3 alpine = vec3(0.30, 0.33, 0.40);
  vec3 snow = vec3(0.92, 0.96, 1.0);
  vec3 landCol = mix(forest, steppe, smoothstep(0.42, 0.68, moisture));
  landCol = mix(landCol, alpine, smoothstep(0.32, 0.64, landElev));
  landCol = mix(landCol, snow, smoothstep(0.62, 0.88, landElev));

  // Fractal polar ice caps
  float iceLat = abs(dir.y) + (moisture - 0.5) * 0.14;
  float iceMask = smoothstep(0.76, 0.90, iceLat);
  vec3 surface = mix(oceanCol, landCol, isLand);
  surface = mix(surface, snow, iceMask);

  // Blinn-Phong specular sun-glint on liquid water
  vec3 halfV = normalize(lightDir + wv);
  float spec = pow(max(dot(bumpedN, halfV), 0.0), 42.0) * (1.0 - isLand) * (1.0 - iceMask);

  // Night-side coastal city light clusters
  float cityNoise = noise3(dir * 26.0) * noise3(dir * 13.0 + 4.1);
  float coastBand = smoothstep(seaLevel, seaLevel + 0.08, continent) * (1.0 - smoothstep(seaLevel + 0.09, seaLevel + 0.22, continent));
  float cities = smoothstep(0.42, 0.72, cityNoise) * coastBand * (1.0 - iceMask);

  vec3 lit = surface * (0.14 + 1.02 * diffuse);
  lit += vec3(0.68, 0.94, 1.0) * spec * smoothstep(-0.05, 0.30, ndlRaw) * 0.85;
  lit += vec3(1.0, 0.84, 0.48) * cities * nightMask * 0.95;
  lit += vec3(0.34, 0.56, 1.0) * terminator * 0.36;
  lit += vec3(0.24, 0.78, 1.0) * fresnel * (0.28 + 0.65 * smoothstep(-0.25, 0.4, ndlRaw));

  gl_FragColor = vec4(lit, 1.0);
}
`;

// 4B. RESOURCES — Realistic Banded Amethyst Gas Giant with Swirling Anticyclonic Storm
export const PLANET_RESOURCES_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);
  vec3 vn = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(vn, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.6);

  // Domain-warped counter-flowing zonal belts
  vec3 flow = vec3(uTime * 0.035, 0.0, -uTime * 0.028);
  float turb = fbm5(dir * 3.8 + flow);
  float eddy = fbm3(dir * 8.4 - vec3(turb * 1.45, uTime * 0.04, 0.0));

  float lat = dir.y * 15.0 + (turb - 0.5) * 3.8 + (eddy - 0.5) * 1.1;
  float zone = 0.5 + 0.5 * sin(lat);
  float belt = 0.5 + 0.5 * cos(lat * 2.1 + eddy * 2.6);
  float cloudHeight = zone * 0.65 + belt * 0.35;

  // Great Amethyst Anticyclone with spiral eyewall
  vec3 stormCenter = normalize(vec3(0.66, -0.22, 0.72));
  vec3 dStorm = dir - stormCenter;
  float stormDist = length(dStorm);
  float stormAngle = atan(dStorm.y, dStorm.x) + stormDist * 14.0 - uTime * 0.45;
  float spiralEye = 0.5 + 0.5 * sin(stormAngle * 3.0);
  float eyeCore = exp(-stormDist * stormDist * 30.0);
  float eyeWall = exp(-pow((stormDist - 0.21) / 0.075, 2.0));

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, cloudHeight, 0.09);
  vec3 lightDir = normalize(-vWorldPos);
  float ndl = dot(bumpedN, lightDir);
  float ndlRaw = dot(wn, lightDir);
  float diffuse = smoothstep(-0.18, 0.48, ndl);
  float terminator = exp(-ndlRaw * ndlRaw * 18.0);

  vec3 deepIndigo = vec3(0.16, 0.12, 0.44);
  vec3 royalViolet = vec3(0.50, 0.24, 0.76);
  vec3 creamLavender = vec3(0.84, 0.76, 0.96);
  vec3 iceCyan = vec3(0.32, 0.76, 0.94);

  vec3 col = mix(deepIndigo, royalViolet, zone);
  col = mix(col, creamLavender, smoothstep(0.45, 0.92, belt) * 0.72);
  col = mix(col, iceCyan, smoothstep(0.76, 0.98, eddy) * 0.42);
  col = mix(col, vec3(0.96, 0.86, 1.0), eyeWall * (0.55 + 0.35 * spiralEye));
  col = mix(col, vec3(0.34, 0.88, 1.0), eyeCore * 0.88);

  vec3 lit = col * (0.14 + 0.98 * diffuse);
  lit += vec3(0.68, 0.42, 0.98) * terminator * 0.30;
  lit += vec3(0.76, 0.54, 1.0) * fresnel * (0.24 + 0.62 * smoothstep(-0.25, 0.4, ndlRaw));

  gl_FragColor = vec4(lit, 1.0);
}
`;

// 4C. PERSONAL — Realistic Cratered Moonstone & Ice-Rift Sanctuary
export const PLANET_PERSONAL_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);
  vec3 vn = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(vn, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.7);

  float maria = fbm5(dir * 2.4 + vec3(2.4, -1.1, 0.8));
  float regolith = fbm3(dir * 12.0);
  float h0 = craterHeight(dir);

  // Tectonic ice fissures across lunar plains
  float ridgeNoise = abs(fbm3(dir * 6.5 + vec3(3.1)) - 0.5);
  float rift = 1.0 - smoothstep(0.0, 0.035, ridgeNoise);

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, h0, 0.14);
  vec3 lightDir = normalize(-vWorldPos);
  float ndl = dot(bumpedN, lightDir);
  float ndlRaw = dot(wn, lightDir);
  float diffuse = smoothstep(-0.14, 0.45, ndl);
  float nightMask = smoothstep(0.14, -0.28, ndlRaw);
  float terminator = exp(-ndlRaw * ndlRaw * 22.0);

  vec3 basaltSea = vec3(0.16, 0.19, 0.34);
  vec3 silverHighland = vec3(0.74, 0.79, 0.92);
  vec3 dustPeak = vec3(0.92, 0.95, 1.0);
  vec3 albedo = mix(basaltSea, silverHighland, smoothstep(0.38, 0.68, maria));
  albedo = albedo * (0.82 + 0.28 * regolith);
  albedo = mix(albedo, dustPeak, smoothstep(0.15, 0.52, h0) * 0.48);
  albedo = mix(albedo, vec3(0.45, 0.82, 1.0), rift * 0.45);

  vec3 lit = albedo * (0.12 + 1.02 * diffuse);
  lit += vec3(0.40, 0.72, 1.0) * rift * (0.20 + 0.55 * nightMask);
  lit += vec3(0.56, 0.68, 1.0) * terminator * 0.25;
  lit += vec3(0.75, 0.82, 1.0) * fresnel * (0.20 + 0.55 * smoothstep(-0.2, 0.4, ndlRaw));

  gl_FragColor = vec4(lit, 1.0);
}
`;

// 4D. CV — Realistic Rocky Aurelian Canyon & Mesa World with Subtle Astrolabe Inlays
export const PLANET_CV_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);
  vec3 wv = normalize(vWorldViewDir);
  vec3 vn = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(vn, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.7);

  float terrain = fbm5(dir * 3.0 + vec3(-1.4, 0.8, 2.2));
  float canyon = ridgedFbm(dir * 5.2 + vec3(2.1, -0.7, 1.5));
  float h0 = terrain * 0.6 + canyon * 0.4;

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, canyon * 0.7, 0.16);
  vec3 lightDir = normalize(-vWorldPos);
  float ndl = dot(bumpedN, lightDir);
  float ndlRaw = dot(wn, lightDir);
  float diffuse = smoothstep(-0.15, 0.48, ndl);
  float nightMask = smoothstep(0.16, -0.25, ndlRaw);

  // Subtle engraved celestial meridian / parallel inlays
  float lon = atan(dir.z, dir.x);
  float lat = asin(clamp(dir.y, -1.0, 1.0));
  float meridians = smoothstep(0.972, 0.996, abs(cos(lon * 6.0)));
  float parallels = smoothstep(0.972, 0.996, abs(cos(lat * 6.0)));
  float runes = max(meridians, parallels);

  vec3 basaltBasin = vec3(0.18, 0.15, 0.22);
  vec3 ochreMesa = vec3(0.76, 0.46, 0.24);
  vec3 aurelianDust = vec3(0.94, 0.74, 0.42);
  vec3 frost = vec3(0.92, 0.94, 0.98);

  vec3 surface = mix(basaltBasin, ochreMesa, smoothstep(0.32, 0.62, terrain));
  surface = mix(surface, aurelianDust, smoothstep(0.55, 0.86, h0));
  surface = mix(surface, frost, smoothstep(0.80, 0.94, abs(dir.y)));

  vec3 halfV = normalize(lightDir + wv);
  float metallicSpec = pow(max(dot(bumpedN, halfV), 0.0), 28.0) * runes * 0.65;

  vec3 gold = vec3(1.0, 0.84, 0.36);
  vec3 cyan = vec3(0.24, 0.86, 1.0);
  vec3 inlayCol = mix(gold, cyan, 0.35 + 0.35 * sin(lat * 4.0 + uTime * 0.8));

  vec3 lit = surface * (0.16 + 1.0 * diffuse);
  lit += inlayCol * runes * (0.35 + 0.65 * nightMask) + metallicSpec * gold;
  lit += vec3(0.95, 0.72, 0.36) * fresnel * (0.22 + 0.56 * smoothstep(-0.2, 0.4, ndlRaw));

  gl_FragColor = vec4(lit, 1.0);
}
`;

// 4E. CONTACT — Realistic Volcanic-Obsidian Exoplanet with Glowing Magma/Plasma Fissures
export const PLANET_CONTACT_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);
  vec3 vn = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(vn, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.5);

  float crust = fbm5(dir * 3.8 + vec3(1.8, -0.5, 3.3));
  float fault = ridgedFbm(dir * 6.4 - vec3(0.0, uTime * 0.015, 0.0));

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, crust, 0.18);
  vec3 lightDir = normalize(-vWorldPos);
  float ndl = dot(bumpedN, lightDir);
  float ndlRaw = dot(wn, lightDir);
  float diffuse = smoothstep(-0.15, 0.45, ndl);
  float nightMask = smoothstep(0.18, -0.25, ndlRaw);

  // Glowing tectonic fissures along lowest crust cracks
  float fissure = smoothstep(0.74, 0.94, fault) * (1.0 - smoothstep(0.45, 0.72, crust));
  float pulse = 0.78 + 0.22 * sin(uTime * 1.9 + crust * 9.0);

  vec3 obsidian = mix(vec3(0.08, 0.06, 0.16), vec3(0.24, 0.22, 0.38), crust);
  vec3 fissureCol = mix(vec3(0.78, 0.28, 0.96), vec3(0.0, 0.92, 1.0), smoothstep(0.82, 0.95, fault));

  vec3 lit = obsidian * (0.16 + 0.96 * diffuse);
  lit += fissureCol * fissure * pulse * (0.65 + 0.85 * nightMask);
  lit += vec3(0.82, 0.44, 1.0) * fresnel * (0.28 + 0.58 * smoothstep(-0.2, 0.4, ndlRaw));

  gl_FragColor = vec4(lit, 1.0);
}
`;

// 4F. PROJECTS — Woven Meridian World (Olive Highlands, Terracotta/Limestone, Sapphire Seas & Tatreez Crimson-Gold Equatorial Weave)
export const PLANET_PROJECTS_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);
  vec3 wv = normalize(vWorldViewDir);
  vec3 vn = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(vn, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.7);

  float continent = fbm5(dir * 2.75 + vec3(0.7, 1.9, -1.3));
  float ridge = ridgedFbm(dir * 5.4 + vec3(-1.1, 0.8, 2.4));
  float isLand = smoothstep(0.47, 0.505, continent);

  float lon = atan(dir.z, dir.x);
  float lat = asin(clamp(dir.y, -1.0, 1.0));

  // Tatreez geometric diamond cross-stitch sash wrapping the equatorial belt
  float beltMask = 1.0 - smoothstep(0.18, 0.30, abs(dir.y));
  float gridU = fract((lon / 6.2831853 + 0.5) * 18.0);
  float gridV = fract((dir.y + 0.30) * 8.5);
  float diamond = abs(gridU - 0.5) + abs(gridV - 0.5);
  float stitchOuter = smoothstep(0.46, 0.38, diamond) * smoothstep(0.22, 0.30, diamond);
  float stitchCore = smoothstep(0.18, 0.09, diamond);
  float borderTrim = smoothstep(0.032, 0.008, abs(abs(dir.y) - 0.235));

  // Scientific golden meridian/parallel filigree arcs
  float meridians = smoothstep(0.980, 0.996, abs(cos(lon * 6.0))) * (1.0 - beltMask * 0.7);
  float scienceGlow = smoothstep(0.984, 0.997, abs(cos(lat * 4.0 + uTime * 0.08))) * (1.0 - isLand);

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, ridge * isLand + stitchOuter * beltMask * 0.22, 0.16);
  vec3 lightDir = normalize(-vWorldPos);
  float ndl = dot(bumpedN, lightDir);
  float ndlRaw = dot(wn, lightDir);
  float diffuse = smoothstep(-0.14, 0.48, ndl);
  float nightMask = smoothstep(0.14, -0.26, ndlRaw);

  // Palette: deep scientific sapphire seas, olive highlands, Jerusalem limestone, crimson & gold Tatreez
  vec3 sapphireSea = mix(vec3(0.04, 0.13, 0.30), vec3(0.09, 0.30, 0.48), smoothstep(0.28, 0.48, continent));
  vec3 oliveGrove = vec3(0.24, 0.36, 0.20);
  vec3 limestone = vec3(0.76, 0.68, 0.54);
  vec3 terracotta = vec3(0.56, 0.26, 0.18);
  vec3 landCol = mix(oliveGrove, limestone, smoothstep(0.56, 0.74, continent + ridge * 0.22));
  landCol = mix(landCol, terracotta, smoothstep(0.68, 0.90, ridge) * 0.55);

  vec3 surface = mix(sapphireSea, landCol, isLand);

  // Apply woven Tatreez belt & golden trim
  vec3 crimson = vec3(0.78, 0.12, 0.19);
  vec3 gold = vec3(0.92, 0.72, 0.28);
  vec3 ivory = vec3(0.94, 0.90, 0.82);
  surface = mix(surface, vec3(0.12, 0.09, 0.08), beltMask * 0.52);
  surface = mix(surface, crimson, stitchOuter * beltMask * 0.95);
  surface = mix(surface, gold, (stitchCore * beltMask + borderTrim) * 0.96);
  surface = mix(surface, ivory, smoothstep(0.08, 0.03, diamond) * beltMask * 0.65);

  vec3 halfV = normalize(lightDir + wv);
  float oceanSpec = pow(max(dot(bumpedN, halfV), 0.0), 38.0) * (1.0 - isLand) * (1.0 - beltMask);
  float goldSpec = pow(max(dot(bumpedN, halfV), 0.0), 26.0) * (stitchCore * beltMask + borderTrim) * 0.7;

  vec3 lit = surface * (0.16 + 1.02 * diffuse);
  lit += vec3(0.45, 0.86, 1.0) * oceanSpec * 0.75;
  lit += gold * goldSpec;
  lit += vec3(0.95, 0.78, 0.36) * meridians * (0.20 + 0.52 * nightMask);
  lit += vec3(0.22, 0.82, 1.0) * scienceGlow * (0.25 + 0.55 * nightMask);
  lit += crimson * stitchOuter * beltMask * 0.24 * nightMask;
  lit += mix(vec3(0.86, 0.26, 0.32), vec3(0.32, 0.80, 1.0), smoothstep(0.15, 0.65, abs(dir.y))) * fresnel * (0.28 + 0.55 * smoothstep(-0.2, 0.4, ndlRaw));

  gl_FragColor = vec4(lit, 1.0);
}
`;

// 4G. PALESTINE MOON — Olive Groves, Jerusalem Limestone & Crimson-Gold Tatreez Equatorial Weave
export const MOON_PALESTINE_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);

  float terr = fbm3(dir * 3.6 + vec3(1.2, -0.4, 2.3));
  float ridge = ridgedFbm(dir * 6.2);
  float lon = atan(dir.z, dir.x);

  float belt = 1.0 - smoothstep(0.16, 0.26, abs(dir.y));
  float u = fract((lon / 6.2831853 + 0.5) * 12.0);
  float v = fract((dir.y + 0.26) * 6.5);
  float dm = abs(u - 0.5) + abs(v - 0.5);
  float star = smoothstep(0.42, 0.30, dm);
  float trim = smoothstep(0.036, 0.01, abs(abs(dir.y) - 0.20));

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, ridge * 0.45, 0.12);
  vec3 lightDir = normalize(-vWorldPos);
  float ndl = dot(bumpedN, lightDir);
  float diffuse = smoothstep(-0.14, 0.46, ndl);
  float nightMask = smoothstep(0.16, -0.25, dot(wn, lightDir));

  vec3 olive = vec3(0.28, 0.42, 0.24);
  vec3 limestone = vec3(0.84, 0.77, 0.64);
  vec3 crimson = vec3(0.82, 0.14, 0.21);
  vec3 gold = vec3(0.92, 0.72, 0.30);

  vec3 col = mix(olive, limestone, smoothstep(0.36, 0.68, terr));
  col = mix(col, vec3(0.14, 0.10, 0.09), belt * 0.48);
  col = mix(col, crimson, star * belt * 0.95);
  col = mix(col, gold, (smoothstep(0.16, 0.08, dm) * belt + trim) * 0.95);

  vec3 lit = col * (0.20 + 0.96 * diffuse);
  lit += crimson * star * belt * 0.18 * nightMask;
  lit += gold * trim * 0.28 * (0.5 + 0.5 * sin(uTime * 1.4 + lon * 3.0));
  gl_FragColor = vec4(lit, 1.0);
}
`;

// 4H. Cratered Rocky/Icy Sub-Moon Shader (reuses PLANET_SURF_VERT)
export const MOON_SURF_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldViewDir;
uniform float uTime;
uniform vec3 uBaseColor;
uniform vec3 uAccentColor;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 wn = normalize(vWorldNormal);

  float regolith = fbm3(dir * 3.8 + vec3(uTime * 0.0));
  float h0 = craterHeight(dir * 0.9);

  vec3 bumpedN = perturbNormalDeriv(wn, vWorldPos, h0, 0.12);
  vec3 lightDir = normalize(-vWorldPos);
  float ndl = dot(bumpedN, lightDir);
  float diffuse = smoothstep(-0.15, 0.45, ndl);

  vec3 albedo = mix(uBaseColor * 0.62, uAccentColor, smoothstep(0.35, 0.75, regolith) * 0.65);
  albedo *= 0.82 + 0.30 * clamp(h0 + 0.5, 0.0, 1.0);
  vec3 lit = albedo * (0.18 + 0.98 * diffuse);

  gl_FragColor = vec4(lit, 1.0);
}
`;

/* ── 5. Sunlit Atmospheric Cloud Veil & 3D Polar Aurora Curtains ───────────── */
export const CLOUD_LAYER_VERT = `
varying vec3 vLocalPos;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mvPos = viewMatrix * wp;
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const CLOUD_LAYER_FRAG = `
precision highp float;
varying vec3 vLocalPos;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
uniform float uTime;
uniform vec3 uTint;
${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vLocalPos);
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float edgeFade = pow(clamp(dot(n, v), 0.0, 1.0), 0.48);

  // Domain-warped trade-wind & cyclone cloud bands
  float swirl = fbm3(dir * 3.1 + vec3(uTime * 0.05, -uTime * 0.02, uTime * 0.04));
  float wisp = fbm5(dir * 4.8 + vec3(swirl * 1.15, uTime * 0.03, -swirl * 0.85));
  float clouds = smoothstep(0.47, 0.78, wisp);

  vec3 lightDir = normalize(-vWorldPos);
  float sunLit = 0.16 + 0.92 * smoothstep(-0.22, 0.42, dot(normalize(vWorldNormal), lightDir));
  gl_FragColor = vec4(uTint * sunLit, clouds * edgeFade * 0.50);
}
`;

export const AURORA_CROWN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const AURORA_CROWN_FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;

void main() {
  float ang = vUv.x * 6.2831853;
  float curtain = 0.5 + 0.5 * sin(ang * 6.0 + uTime * 1.8) * cos(ang * 3.0 - uTime * 1.1);
  float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
  vec3 col = mix(vec3(0.0, 0.94, 1.0), vec3(0.84, 0.48, 1.0), vUv.y * 0.75 + curtain * 0.25);
  gl_FragColor = vec4(col, vertFade * (0.28 + 0.65 * curtain) * 0.72);
}
`;

/* ── 6. Multi-Division Shadowed Saturnian Ring & Astrolabe Ring Shaders ────── */
export const SATURN_RING_VERT = `
varying vec3 vPos;
varying vec3 vWorldPos;
void main() {
  vPos = position;
  vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SATURN_RING_FRAG = `
precision highp float;
varying vec3 vPos;
varying vec3 vWorldPos;
uniform float uTime;
uniform vec3 uPlanetPos;
uniform float uPlanetRadius;

void main() {
  float r = length(vPos.xy);
  float t = clamp((r - 0.74) / 0.54, 0.0, 1.0);
  // Inner tenuous C-ring, dense B-ring, Cassini Division, and outer Encke Gap
  float cRing = mix(0.32, 1.0, smoothstep(0.05, 0.24, t));
  float cassini = 1.0 - exp(-pow((t - 0.58) / 0.038, 2.0)) * 0.92;
  float encke = 1.0 - exp(-pow((t - 0.85) / 0.020, 2.0)) * 0.72;
  float ringlets = 0.62 + 0.38 * sin(t * 62.0);
  float fade = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.08, t);
  float ang = atan(vPos.y, vPos.x);
  float shimmer = 0.84 + 0.16 * sin(ang * 4.0 - uTime * 1.1);

  // Real-time planet shadow cast away from central star at (0,0,0)
  vec3 starToPlanet = normalize(uPlanetPos);
  vec3 rel = vWorldPos - uPlanetPos;
  float proj = dot(rel, starToPlanet);
  float perp = length(rel - starToPlanet * proj);
  float inShadow = proj > 0.0 ? (1.0 - smoothstep(uPlanetRadius * 0.82, uPlanetRadius * 1.06, perp)) : 0.0;
  float shadowFactor = mix(1.0, 0.14, inShadow);

  vec3 col = mix(vec3(0.36, 0.84, 0.98), vec3(0.76, 0.54, 0.98), t);
  col = mix(col, vec3(0.95, 0.88, 1.0), smoothstep(0.28, 0.72, ringlets) * 0.40);
  gl_FragColor = vec4(col * shadowFactor, fade * cRing * cassini * encke * ringlets * shimmer * 0.84);
}
`;

export const PROJECTS_RING_FRAG = `
precision highp float;
varying vec3 vPos;
varying vec3 vWorldPos;
uniform float uTime;
uniform vec3 uPlanetPos;
uniform float uPlanetRadius;

void main() {
  float r = length(vPos.xy);
  float t = clamp((r - 0.68) / 0.46, 0.0, 1.0);
  float ang = atan(vPos.y, vPos.x);
  float weave = 0.55 + 0.45 * sin(ang * 16.0 + t * 18.0 - uTime * 0.7);
  float bandGap = 1.0 - exp(-pow((t - 0.50) / 0.055, 2.0)) * 0.78;
  float ringlets = 0.65 + 0.35 * sin(t * 48.0);
  float fade = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.08, t);

  vec3 starToPlanet = normalize(uPlanetPos);
  vec3 rel = vWorldPos - uPlanetPos;
  float proj = dot(rel, starToPlanet);
  float perp = length(rel - starToPlanet * proj);
  float inShadow = proj > 0.0 ? (1.0 - smoothstep(uPlanetRadius * 0.80, uPlanetRadius * 1.06, perp)) : 0.0;
  float shadowFactor = mix(1.0, 0.16, inShadow);

  // Inner olive/gold/crimson heritage weave fading to outer scientific cyan-gold hairline
  vec3 innerCol = mix(vec3(0.82, 0.16, 0.22), vec3(0.92, 0.72, 0.30), smoothstep(0.35, 0.72, weave));
  vec3 outerCol = mix(vec3(0.36, 0.58, 0.34), vec3(0.24, 0.82, 0.98), smoothstep(0.55, 0.95, t));
  vec3 col = mix(innerCol, outerCol, smoothstep(0.42, 0.66, t));

  gl_FragColor = vec4(col * shadowFactor, fade * bandGap * ringlets * weave * 0.80);
}
`;

export const ASTROLABE_RING_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ASTROLABE_RING_FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;

void main() {
  float ang = vUv.x * 6.2831853;
  float ticks = smoothstep(0.90, 0.99, cos(ang * 24.0));
  float sweep = 0.5 + 0.5 * sin(ang * 2.0 - uTime * 1.6);
  vec3 col = mix(vec3(1.0, 0.84, 0.34), vec3(0.22, 0.84, 1.0), sweep);
  gl_FragColor = vec4(col * (0.85 + ticks * 0.6), 0.52 + ticks * 0.45);
}
`;
