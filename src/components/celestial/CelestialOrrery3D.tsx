"use client";

import React, { Component, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useTheme } from "next-themes";
import type { CelestialQuality } from "@/lib/celestialPerformance";
import { getSolarMeridianAngle } from "@/lib/celestialAstronomy";

interface CelestialOrrery3DProps {
  quality: CelestialQuality;
  onWebGLFailure?: () => void;
}

class OrreryErrorBoundary extends Component<
  { children: React.ReactNode; onError?: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onError?: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/* ── Pure Blue-to-Violet Fluorescent Plasma Core Shader ──────────────────── */
const CORE_VERT = `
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

const CORE_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
uniform float uTime;
uniform float uNovaBoost;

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
    mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
        mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
        mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.15);

  vec3 p = vLocalPos * 3.5 + vec3(uTime * 0.32, -uTime * 0.26, uTime * 0.22);
  float n1 = noise3(p);
  float n2 = noise3(p * 2.25 - vec3(uTime * 0.38));
  float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
  float plasma = clamp(n1 * 0.56 + ridge * 0.44, 0.0, 1.0);

  vec3 indigo = vec3(0.18, 0.22, 0.78);
  vec3 cyan = vec3(0.0, 0.90, 1.0);
  vec3 violet = vec3(0.62, 0.24, 0.96);
  vec3 orchid = vec3(0.84, 0.48, 1.0);

  vec3 base = mix(indigo, cyan, smoothstep(0.24, 0.74, plasma));
  base = mix(base, violet, smoothstep(0.50, 0.90, n1));
  vec3 col = mix(base * (0.70 + 0.50 * ndv), orchid * 1.35, fresnel);
  col += cyan * pow(plasma, 3.0) * 0.45;
  col += cyan * uNovaBoost * (0.65 + fresnel * 0.8);

  gl_FragColor = vec4(col, 0.98);
}
`;

const CORONA_VERT = `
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

const CORONA_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
uniform float uTime;
uniform float uNovaBoost;

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vViewPos);
  float rim = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), 2.3);
  float ang = atan(vLocalPos.y, vLocalPos.x);
  float rays = 0.72 + 0.28 * sin(ang * 8.0 + uTime * 1.5);
  float pulse = 0.88 + 0.12 * sin(uTime * 2.2);
  vec3 col = mix(vec3(0.0, 0.90, 1.0), vec3(0.76, 0.48, 1.0), 0.5 + 0.5 * sin(ang * 2.0 + uTime));
  gl_FragColor = vec4(col, rim * (0.58 * rays + uNovaBoost * 0.5) * pulse);
}
`;

const JET_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const JET_FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;

void main() {
  float radial = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float beam = smoothstep(0.0, 0.9, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
  float pulse = 0.65 + 0.35 * sin(vUv.y * 18.0 - uTime * 6.0);
  vec3 col = mix(vec3(0.0, 0.90, 1.0), vec3(0.76, 0.48, 1.0), vUv.y);
  float alpha = clamp(beam * pulse * 0.62 * (0.45 + 0.55 * radial), 0.0, 0.82);
  gl_FragColor = vec4(col, alpha);
}
`;

const RING_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RING_FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTime;
uniform float uTicks;

void main() {
  float angle = vUv.x * 6.2831853;
  float tickMajor = smoothstep(0.92, 0.99, cos(angle * uTicks));
  float tickMinor = smoothstep(0.86, 0.98, cos(angle * uTicks * 3.0)) * 0.45;
  float sweep = 0.5 + 0.5 * sin(angle * 2.0 - uTime * 1.4);
  vec3 col = mix(uColorA, uColorB, sweep);
  float alpha = 0.38 + tickMajor * 0.45 + tickMinor * 0.22;
  gl_FragColor = vec4(col * (0.9 + tickMajor * 0.55), alpha);
}
`;

const RIBBON_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIBBON_FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uPhaseShift;

void main() {
  float flow = fract(vUv.x * 3.0 - uTime * 0.42 + uPhaseShift);
  float pulse = exp(-pow((flow - 0.5) / 0.16, 2.0));
  vec3 col = mix(vec3(0.0, 0.90, 1.0), vec3(0.76, 0.48, 1.0), 0.5 + 0.5 * sin(vUv.x * 6.28318 + uTime));
  float alpha = 0.20 + pulse * 0.72;
  gl_FragColor = vec4(col * (0.75 + pulse * 0.85), alpha);
}
`;

const POINTS_VERT = `
attribute float aScale;
attribute float aMix;
varying float vMix;
uniform float uTime;
uniform float uPixelRatio;

void main() {
  vMix = aMix;
  vec3 pos = position;
  float drift = sin(uTime * 0.65 + aMix * 12.0) * 0.05;
  pos.y += drift;
  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = clamp((15.0 * aScale * uPixelRatio) / max(1.0, -mvPos.z), 1.5, 9.5);
  gl_Position = projectionMatrix * mvPos;
}
`;

const POINTS_FRAG = `
precision highp float;
varying float vMix;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float glow = smoothstep(0.5, 0.0, d);
  vec3 col = mix(vec3(0.0, 0.90, 1.0), vec3(0.76, 0.48, 1.0), vMix);
  gl_FragColor = vec4(col, glow * glow * 0.85);
}
`;

function createLissajousCurve(p: number, q: number, radius: number, tubeScale: number): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const segs = 72;
  for (let i = 0; i < segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    const x = (radius + tubeScale * Math.cos(q * t)) * Math.cos(p * t);
    const y = tubeScale * 1.35 * Math.sin(q * t);
    const z = (radius + tubeScale * Math.cos(q * t)) * Math.sin(p * t);
    pts.push(new THREE.Vector3(x, y, z));
  }
  return new THREE.CatmullRomCurve3(pts, true);
}

interface OrrerySceneProps {
  quality: CelestialQuality;
  isDark: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number; dragX: number; dragY: number }>;
  shockwaveTrigger: number;
  novaTrigger: number;
}

const CRYSTAL_COUNT = 6;

function OrreryScene({
  quality,
  isDark,
  pointerRef,
  shockwaveTrigger,
  novaTrigger,
}: OrrerySceneProps) {
  const rootRef = useRef<THREE.Group>(null);
  const coreMeshRef = useRef<THREE.Mesh>(null);
  const coronaMeshRef = useRef<THREE.Mesh>(null);
  const jetNorthRef = useRef<THREE.Mesh>(null);
  const jetSouthRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);
  const ribbon1MeshRef = useRef<THREE.Mesh>(null);
  const ribbon2MeshRef = useRef<THREE.Mesh>(null);
  const pointsMeshRef = useRef<THREE.Points>(null);
  const orbARef = useRef<THREE.Mesh>(null);
  const orbBRef = useRef<THREE.Mesh>(null);
  const ringedPlanetRef = useRef<THREE.Group>(null);
  const crystalsRef = useRef<THREE.InstancedMesh>(null);
  const shockRef = useRef<THREE.Mesh>(null);

  const shockProgressRef = useRef(1);
  const lastTriggerRef = useRef(shockwaveTrigger);
  const novaBoostRef = useRef(0);
  const lastNovaRef = useRef(novaTrigger);
  const dummyRef = useRef<THREE.Object3D | null>(null);

  const initialMeridian = useMemo(() => getSolarMeridianAngle(), []);
  const pointCount = quality === "high" ? 180 : 85;

  const {
    coreGeo,
    coronaGeo,
    jetGeo,
    ring1Geo,
    ring2Geo,
    ring3Geo,
    ribbon1Geo,
    ribbon2Geo,
    orbAGeo,
    orbBGeo,
    planetSphereGeo,
    planetRingGeo,
    crystalGeo,
    shockGeo,
    pointsGeo,
    coreMat,
    coronaMat,
    jetMat,
    ring1Mat,
    ring2Mat,
    ring3Mat,
    ribbon1Mat,
    ribbon2Mat,
    orbAMat,
    orbBMat,
    planetMat,
    planetRingMat,
    crystalMat,
    shockMat,
    pointsMat,
  } = useMemo(() => {
    const coreG = new THREE.IcosahedronGeometry(0.56, 3);
    const coronaG = new THREE.SphereGeometry(0.84, 24, 18);
    const jGeo = new THREE.ConeGeometry(0.14, 1.05, 16, 1, true);

    const r1G = new THREE.TorusGeometry(1.18, 0.014, 10, 72);
    const r2G = new THREE.TorusGeometry(1.50, 0.013, 10, 72);
    const r3G = new THREE.TorusGeometry(1.82, 0.012, 10, 72);

    const curve1 = createLissajousCurve(2, 3, 1.32, 0.22);
    const curve2 = createLissajousCurve(3, 2, 1.54, 0.20);
    const rib1G = new THREE.TubeGeometry(curve1, 72, 0.015, 5, true);
    const rib2G = new THREE.TubeGeometry(curve2, 72, 0.013, 5, true);

    const oAG = new THREE.SphereGeometry(0.125, 16, 14);
    const oBG = new THREE.SphereGeometry(0.105, 16, 14);
    const pSphereG = new THREE.SphereGeometry(0.095, 14, 12);
    const pRingG = new THREE.RingGeometry(0.135, 0.21, 32);
    const crysG = new THREE.OctahedronGeometry(0.085, 0);
    const shG = new THREE.RingGeometry(0.64, 0.72, 48);

    const positions = new Float32Array(pointCount * 3);
    const scales = new Float32Array(pointCount);
    const mixes = new Float32Array(pointCount);
    for (let i = 0; i < pointCount; i++) {
      const f = i / pointCount;
      const angle = f * Math.PI * 14.0;
      const rad = 0.95 + (((i * 37) % 100) / 100) * 1.03;
      const y = (((i * 73) % 100) / 100 - 0.5) * 1.55;
      positions[i * 3] = Math.cos(angle) * rad;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * rad;
      scales[i] = 0.45 + ((i * 19) % 10) * 0.085;
      mixes[i] = ((i * 29) % 100) / 100;
    }
    const ptsG = new THREE.BufferGeometry();
    ptsG.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    ptsG.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
    ptsG.setAttribute("aMix", new THREE.BufferAttribute(mixes, 1));

    const cMat = new THREE.ShaderMaterial({
      vertexShader: CORE_VERT,
      fragmentShader: CORE_FRAG,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uNovaBoost: { value: 0 },
      },
    });

    const corMat = new THREE.ShaderMaterial({
      vertexShader: CORONA_VERT,
      fragmentShader: CORONA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: {
        uTime: { value: 0 },
        uNovaBoost: { value: 0 },
      },
    });

    const jMat = new THREE.ShaderMaterial({
      vertexShader: JET_VERT,
      fragmentShader: JET_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
    });

    const mkRingMat = (cA: THREE.Color, cB: THREE.Color, ticks: number) =>
      new THREE.ShaderMaterial({
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uColorA: { value: cA.clone() },
          uColorB: { value: cB.clone() },
          uTicks: { value: ticks },
        },
      });

    const r1M = mkRingMat(new THREE.Color("#00e5ff"), new THREE.Color("#6366f1"), 24);
    const r2M = mkRingMat(new THREE.Color("#818cf8"), new THREE.Color("#c084fc"), 36);
    const r3M = mkRingMat(new THREE.Color("#38bdf8"), new THREE.Color("#e879f9"), 12);

    const mkRibbonMat = (shift: number) =>
      new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERT,
        fragmentShader: RIBBON_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhaseShift: { value: shift },
        },
      });

    const rib1M = mkRibbonMat(0);
    const rib2M = mkRibbonMat(0.45);

    const oAM = new THREE.MeshStandardMaterial({
      color: "#38bdf8",
      emissive: "#00e5ff",
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.3,
    });

    const oBM = new THREE.MeshStandardMaterial({
      color: "#c084fc",
      emissive: "#9333ea",
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.35,
    });

    const plMat = new THREE.MeshStandardMaterial({
      color: "#67e8f9",
      emissive: "#4f46e5",
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.45,
    });

    const plRingMat = new THREE.MeshBasicMaterial({
      color: "#c084fc",
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const crysMat = new THREE.MeshPhysicalMaterial({
      color: "#67e8f9",
      emissive: "#7b2ff7",
      emissiveIntensity: 0.78,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.9,
      flatShading: true,
    });

    const shM = new THREE.MeshBasicMaterial({
      color: "#00e5ff",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const ptsM = new THREE.ShaderMaterial({
      vertexShader: POINTS_VERT,
      fragmentShader: POINTS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 1.5) : 1 },
      },
    });

    return {
      coreGeo: coreG,
      coronaGeo: coronaG,
      jetGeo: jGeo,
      ring1Geo: r1G,
      ring2Geo: r2G,
      ring3Geo: r3G,
      ribbon1Geo: rib1G,
      ribbon2Geo: rib2G,
      orbAGeo: oAG,
      orbBGeo: oBG,
      planetSphereGeo: pSphereG,
      planetRingGeo: pRingG,
      crystalGeo: crysG,
      shockGeo: shG,
      pointsGeo: ptsG,
      coreMat: cMat,
      coronaMat: corMat,
      jetMat: jMat,
      ring1Mat: r1M,
      ring2Mat: r2M,
      ring3Mat: r3M,
      ribbon1Mat: rib1M,
      ribbon2Mat: rib2M,
      orbAMat: oAM,
      orbBMat: oBM,
      planetMat: plMat,
      planetRingMat: plRingMat,
      crystalMat: crysMat,
      shockMat: shM,
      pointsMat: ptsM,
    };
  }, [pointCount]);

  useEffect(() => {
    const blend = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    const mats: THREE.Material[] = [
      coronaMat,
      jetMat,
      ring1Mat,
      ring2Mat,
      ring3Mat,
      ribbon1Mat,
      ribbon2Mat,
      planetRingMat,
      shockMat,
      pointsMat,
    ];
    for (const m of mats) {
      if (m.blending !== blend) {
        m.blending = blend;
        m.needsUpdate = true;
      }
    }

    ring1Mat.uniforms.uColorA.value.set(isDark ? "#00e5ff" : "#0284c7");
    ring1Mat.uniforms.uColorB.value.set(isDark ? "#6366f1" : "#4f46e5");
    ring2Mat.uniforms.uColorA.value.set(isDark ? "#818cf8" : "#4f46e5");
    ring2Mat.uniforms.uColorB.value.set(isDark ? "#c084fc" : "#7c3aed");
    ring3Mat.uniforms.uColorA.value.set(isDark ? "#38bdf8" : "#0284c7");
    ring3Mat.uniforms.uColorB.value.set(isDark ? "#e879f9" : "#c026d3");
    planetRingMat.color.set(isDark ? "#c084fc" : "#7c3aed");
    planetRingMat.setValues({ opacity: isDark ? 0.55 : 0.7 });
    shockMat.color.set(isDark ? "#00e5ff" : "#0284c7");
  }, [
    isDark,
    coronaMat,
    jetMat,
    ring1Mat,
    ring2Mat,
    ring3Mat,
    ribbon1Mat,
    ribbon2Mat,
    planetRingMat,
    shockMat,
    pointsMat,
  ]);

  useEffect(() => {
    return () => {
      coreGeo.dispose();
      coronaGeo.dispose();
      jetGeo.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
      ring3Geo.dispose();
      ribbon1Geo.dispose();
      ribbon2Geo.dispose();
      orbAGeo.dispose();
      orbBGeo.dispose();
      planetSphereGeo.dispose();
      planetRingGeo.dispose();
      crystalGeo.dispose();
      shockGeo.dispose();
      pointsGeo.dispose();
      coreMat.dispose();
      coronaMat.dispose();
      jetMat.dispose();
      ring1Mat.dispose();
      ring2Mat.dispose();
      ring3Mat.dispose();
      ribbon1Mat.dispose();
      ribbon2Mat.dispose();
      orbAMat.dispose();
      orbBMat.dispose();
      planetMat.dispose();
      planetRingMat.dispose();
      crystalMat.dispose();
      shockMat.dispose();
      pointsMat.dispose();
    };
  }, [
    coreGeo, coronaGeo, jetGeo, ring1Geo, ring2Geo, ring3Geo,
    ribbon1Geo, ribbon2Geo, orbAGeo, orbBGeo,
    planetSphereGeo, planetRingGeo, crystalGeo, shockGeo, pointsGeo,
    coreMat, coronaMat, jetMat, ring1Mat, ring2Mat, ring3Mat,
    ribbon1Mat, ribbon2Mat, orbAMat, orbBMat,
    planetMat, planetRingMat, crystalMat, shockMat, pointsMat,
  ]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (novaTrigger !== lastNovaRef.current) {
      lastNovaRef.current = novaTrigger;
      novaBoostRef.current = 1.0;
    }
    novaBoostRef.current *= Math.exp(-dt * 2.2);

    const cMat = coreMeshRef.current?.material as THREE.ShaderMaterial | undefined;
    if (cMat) {
      cMat.uniforms.uTime.value = t;
      cMat.uniforms.uNovaBoost.value = novaBoostRef.current;
    }

    const corMat = coronaMeshRef.current?.material as THREE.ShaderMaterial | undefined;
    if (corMat) {
      corMat.uniforms.uTime.value = t;
      corMat.uniforms.uNovaBoost.value = novaBoostRef.current;
      if (coronaMeshRef.current) {
        const cScale = 1 + novaBoostRef.current * 0.2;
        coronaMeshRef.current.scale.set(cScale, cScale, cScale);
      }
    }

    const jMat = jetNorthRef.current?.material as THREE.ShaderMaterial | undefined;
    if (jMat) jMat.uniforms.uTime.value = t;

    const r1M = ring1Ref.current?.material as THREE.ShaderMaterial | undefined;
    const r2M = ring2Ref.current?.material as THREE.ShaderMaterial | undefined;
    const r3M = ring3Ref.current?.material as THREE.ShaderMaterial | undefined;
    if (r1M) r1M.uniforms.uTime.value = t;
    if (r2M) r2M.uniforms.uTime.value = t;
    if (r3M) r3M.uniforms.uTime.value = t;

    const rib1M = ribbon1MeshRef.current?.material as THREE.ShaderMaterial | undefined;
    if (rib1M) rib1M.uniforms.uTime.value = t;
    const rib2M = ribbon2MeshRef.current?.material as THREE.ShaderMaterial | undefined;
    if (rib2M) rib2M.uniforms.uTime.value = t;

    const ptsM = pointsMeshRef.current?.material as THREE.ShaderMaterial | undefined;
    if (ptsM) ptsM.uniforms.uTime.value = t;

    if (rootRef.current) {
      const p = pointerRef.current;
      p.dragX *= Math.exp(-dt * 1.4);
      p.dragY *= Math.exp(-dt * 1.4);
      const targetRotY = initialMeridian * 0.25 + p.x * 0.34 + p.dragX + t * 0.08;
      const targetRotX = 0.22 + p.y * 0.24 + p.dragY;
      rootRef.current.rotation.y += (targetRotY - rootRef.current.rotation.y) * Math.min(1, dt * 5);
      rootRef.current.rotation.x += (targetRotX - rootRef.current.rotation.x) * Math.min(1, dt * 5);
    }

    if (ring1Ref.current) ring1Ref.current.rotation.z = t * 0.26;
    if (ring2Ref.current) ring2Ref.current.rotation.z = -t * 0.19;
    if (ring3Ref.current) ring3Ref.current.rotation.z = t * 0.14;

    if (orbARef.current) {
      const a = t * 0.66;
      orbARef.current.position.set(Math.cos(a) * 1.82, Math.sin(a) * 0.48, Math.sin(a) * 1.72);
    }
    if (orbBRef.current) {
      const a = -t * 0.90 + 1.4;
      orbBRef.current.position.set(Math.cos(a) * 1.50, Math.sin(a) * 0.72, Math.sin(a) * 1.28);
    }
    if (ringedPlanetRef.current) {
      const a = t * 0.52 + 2.6;
      ringedPlanetRef.current.position.set(Math.cos(a) * 1.38, -Math.cos(a * 1.2) * 0.52, Math.sin(a) * 1.38);
      ringedPlanetRef.current.rotation.y = t * 0.7;
    }

    if (crystalsRef.current) {
      if (!dummyRef.current) dummyRef.current = new THREE.Object3D();
      const dummy = dummyRef.current;
      for (let i = 0; i < CRYSTAL_COUNT; i++) {
        const baseAng = (i / CRYSTAL_COUNT) * Math.PI * 2 + t * (0.28 + (i % 2) * 0.12);
        const rad = 1.04 + (i % 3) * 0.34;
        const bob = Math.sin(t * 1.3 + i * 1.7) * 0.24;
        dummy.position.set(Math.cos(baseAng) * rad, bob, Math.sin(baseAng) * rad);
        dummy.rotation.set(t * 0.6 + i, t * 0.9 + i * 0.5, i * 0.4);
        dummy.scale.set(0.58, 1.45, 0.58);
        dummy.updateMatrix();
        crystalsRef.current.setMatrixAt(i, dummy.matrix);
      }
      crystalsRef.current.instanceMatrix.needsUpdate = true;
    }

    const shOrbMat = shockRef.current?.material as THREE.MeshBasicMaterial | undefined;
    if (shockwaveTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = shockwaveTrigger;
      shockProgressRef.current = 0;
    }
    if (shockRef.current && shOrbMat) {
      if (shockProgressRef.current < 1) {
        shockProgressRef.current = Math.min(1, shockProgressRef.current + dt * 1.6);
        const s = 1 + shockProgressRef.current * 2.15;
        shockRef.current.scale.set(s, s, s);
        shOrbMat.opacity = (1 - shockProgressRef.current) * (1 - shockProgressRef.current) * 0.78;
      } else {
        shOrbMat.opacity = 0;
      }
    }
  });

  return (
    <>
      <ambientLight intensity={isDark ? 0.6 : 0.88} />
      <pointLight position={[3, 4, 3]} intensity={1.9} color="#38bdf8" />
      <pointLight position={[-3, -2, 2]} intensity={1.5} color="#c084fc" />

      <group ref={rootRef}>
        <mesh ref={coreMeshRef} geometry={coreGeo} material={coreMat} />
        <mesh ref={coronaMeshRef} geometry={coronaGeo} material={coronaMat} />

        <mesh ref={jetNorthRef} geometry={jetGeo} material={jetMat} position={[0, 1.04, 0]} rotation={[Math.PI, 0, 0]} />
        <mesh ref={jetSouthRef} geometry={jetGeo} material={jetMat} position={[0, -1.04, 0]} />

        <mesh ref={ring1Ref} geometry={ring1Geo} material={ring1Mat} rotation={[1.18, 0.28, 0]} />
        <mesh ref={ring2Ref} geometry={ring2Geo} material={ring2Mat} rotation={[-0.78, 0.65, 0.4]} />
        <mesh ref={ring3Ref} geometry={ring3Geo} material={ring3Mat} rotation={[0.42, -0.52, 0.8]} />

        <mesh ref={ribbon1MeshRef} geometry={ribbon1Geo} material={ribbon1Mat} />
        <mesh ref={ribbon2MeshRef} geometry={ribbon2Geo} material={ribbon2Mat} rotation={[0.5, 0.3, 0]} />

        <mesh ref={orbARef} geometry={orbAGeo} material={orbAMat} />
        <mesh ref={orbBRef} geometry={orbBGeo} material={orbBMat} />
        <group ref={ringedPlanetRef}>
          <mesh geometry={planetSphereGeo} material={planetMat} />
          <mesh geometry={planetRingGeo} material={planetRingMat} rotation={[1.15, 0.35, 0]} />
        </group>

        <instancedMesh
          ref={crystalsRef}
          args={[crystalGeo, crystalMat, CRYSTAL_COUNT]}
          frustumCulled={false}
        />

        <mesh ref={shockRef} geometry={shockGeo} material={shockMat} rotation={[0.3, 0.2, 0]} />

        <points ref={pointsMeshRef} geometry={pointsGeo} material={pointsMat} />
      </group>
    </>
  );
}

export function CelestialOrrery3D({
  quality,
  onWebGLFailure,
}: CelestialOrrery3DProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const [isVisible, setIsVisible] = useState(true);
  const [isTabActive, setIsTabActive] = useState(
    typeof document !== "undefined" ? !document.hidden : true
  );
  const [shockTrigger, setShockTrigger] = useState(0);
  const [novaTrigger, setNovaTrigger] = useState(0);

  const pointerRef = useRef({ x: 0, y: 0, dragX: 0, dragY: 0 });
  const dragStateRef = useRef({ active: false, moved: false, lastX: 0, lastY: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries.some((e) => e.isIntersecting));
      },
      { threshold: 0.05 }
    );
    obs.observe(el);

    const onVis = () => setIsTabActive(!document.hidden);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      obs.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = {
      active: true,
      moved: false,
      lastX: e.clientX,
      lastY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }

    const ds = dragStateRef.current;
    if (ds.active) {
      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      if (Math.hypot(dx, dy) > 2) ds.moved = true;
      pointerRef.current.dragX += dx * 0.014;
      pointerRef.current.dragY += dy * 0.014;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;
    }
  };

  const handlePointerUp = () => {
    const wasClick = dragStateRef.current.active && !dragStateRef.current.moved;
    dragStateRef.current.active = false;
    if (wasClick) {
      setShockTrigger((c) => c + 1);
    }
  };

  const handleDoubleClick = () => {
    setShockTrigger((c) => c + 1);
    setNovaTrigger((c) => c + 1);
  };

  const handlePointerLeave = () => {
    dragStateRef.current.active = false;
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
  };

  return (
    <OrreryErrorBoundary onError={onWebGLFailure}>
      <div
        ref={wrapRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onPointerLeave={handlePointerLeave}
        title="Drag to spin 360° · Click for flux pulse · Double-click for supernova"
        className="w-full h-full cursor-grab active:cursor-grabbing select-none touch-pan-y"
      >
        <Canvas
          dpr={quality === "high" ? [1, 1.5] : 1}
          camera={{ position: [0, 0, 7.6], fov: 40 }}
          frameloop={isVisible && isTabActive ? "always" : "never"}
          gl={{
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const onLost = (ev: Event) => {
              ev.preventDefault();
              onWebGLFailure?.();
            };
            canvas.addEventListener("webglcontextlost", onLost, { once: true });
          }}
        >
          <OrreryScene
            quality={quality}
            isDark={isDark}
            pointerRef={pointerRef}
            shockwaveTrigger={shockTrigger}
            novaTrigger={novaTrigger}
          />
        </Canvas>
      </div>
    </OrreryErrorBoundary>
  );
}
