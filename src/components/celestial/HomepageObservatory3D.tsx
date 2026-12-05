"use client";

import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowRight, Play, Pause, Maximize2, LayoutGrid } from "lucide-react";
import {
  ACCRETION_DISC_FRAG,
  ACCRETION_DISC_VERT,
  ASTROLABE_RING_FRAG,
  ASTROLABE_RING_VERT,
  ATMO_HALO_FRAG,
  ATMO_HALO_VERT,
  AURORA_CROWN_FRAG,
  AURORA_CROWN_VERT,
  CLOUD_LAYER_FRAG,
  CLOUD_LAYER_VERT,
  MOON_SURF_FRAG,
  PLANET_APPS_FRAG,
  PLANET_CONTACT_FRAG,
  PLANET_CV_FRAG,
  PLANET_PERSONAL_FRAG,
  PLANET_RESOURCES_FRAG,
  PLANET_SURF_VERT,
  PORTAL_REALMS,
  SATURN_RING_FRAG,
  SATURN_RING_VERT,
  STAR_CORE_FRAG,
  STAR_CORE_VERT,
  type PortalRealm,
} from "./observatoryShaders";

function computePortalPos(realm: PortalRealm, t: number, out: THREE.Vector3): THREE.Vector3 {
  const a = realm.phase + t * realm.speed;
  const lx = Math.cos(a) * realm.orbitRadius;
  const lz = Math.sin(a) * realm.orbitRadius;
  // Apply R_z(tiltZ) then R_x(tiltX) to match Three.js Euler(tiltX, 0, tiltZ, 'XYZ') identically
  const cz = Math.cos(realm.tiltZ);
  const sz = Math.sin(realm.tiltZ);
  const x1 = lx * cz;
  const y1 = lx * sz;
  const cx = Math.cos(realm.tiltX);
  const sx = Math.sin(realm.tiltX);
  out.set(x1, y1 * cx - lz * sx, y1 * sx + lz * cx);
  return out;
}

class ObsErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const BELT_COUNT = 28;
const APPS_CRYSTAL_SAT_COUNT = 6;

interface ObservatorySceneProps {
  isDark: boolean;
  selectedId: string | null;
  hoveredId: string | null;
  paused: boolean;
  overviewOffsetY: number;
  onSelectRealm: (id: string) => void;
  onResetOverview: () => void;
  onEnterHref: (href: string) => void;
  onHoverRealm: (id: string | null) => void;
  cameraControlRef: React.MutableRefObject<{ yaw: number; pitch: number; dist: number }>;
  onProjectLabel: (key: string, x: number, y: number, visible: boolean) => void;
}

function ObservatoryScene({
  isDark,
  selectedId,
  hoveredId,
  paused,
  overviewOffsetY,
  onSelectRealm,
  onResetOverview,
  onEnterHref,
  onHoverRealm,
  cameraControlRef,
  onProjectLabel,
}: ObservatorySceneProps) {
  const { camera, size } = useThree();

  const starCoreRef = useRef<THREE.Mesh>(null);
  const accretionRef = useRef<THREE.Mesh>(null);
  const beltRef = useRef<THREE.InstancedMesh>(null);
  const reticleRef = useRef<THREE.Mesh>(null);

  const portalGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const planetMeshRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const orbitRingRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const appsCloudRef = useRef<THREE.Mesh>(null);
  const appsCrystalGroupRef = useRef<THREE.Group>(null);
  const saturnRingMeshRef = useRef<THREE.Mesh>(null);
  const personalCloudRef = useRef<THREE.Mesh>(null);
  const auroraNorthRef = useRef<THREE.Mesh>(null);
  const auroraSouthRef = useRef<THREE.Mesh>(null);
  const cvRingARef = useRef<THREE.Mesh>(null);
  const cvRingBRef = useRef<THREE.Mesh>(null);
  const contactTwinGroupRef = useRef<THREE.Group>(null);
  const moonMeshRefs = useRef<Record<string, THREE.Mesh | null>>({});

  const simTimeRef = useRef(0);
  const dummyRef = useRef<THREE.Object3D | null>(null);
  const focusPosRef = useRef(new THREE.Vector3());
  const targetLookRef = useRef(new THREE.Vector3());
  const scratchPosRef = useRef(new THREE.Vector3());
  const scratchProjRef = useRef(new THREE.Vector3());
  const scratchMoonWorldRef = useRef(new THREE.Vector3());

  const {
    starGeo,
    starMat,
    starCoronaGeo,
    starCoronaMat,
    accretionGeo,
    accretionMat,
    jetGeo,
    jetMat,
    orbitGeos,
    orbitMats,
    planetGeos,
    planetMats,
    atmoGeos,
    atmoMats,
    appsCloudGeo,
    appsCloudMat,
    personalCloudGeo,
    personalCloudMat,
    auroraGeo,
    auroraMat,
    saturnRingGeo,
    saturnRingMat,
    astrolabeRingGeos,
    astrolabeRingMat,
    appsCrystalGeo,
    appsCrystalMat,
    moonGeo,
    moonMats,
    moonOrbitGeos,
    moonOrbitMat,
    artMiniRingGeo,
    twinGeo,
    twinMat,
    tetherGeo,
    tetherMat,
    reticleGeo,
    reticleMat,
    beltGeo,
    beltMat,
  } = useMemo(() => {
    const stGeo = new THREE.IcosahedronGeometry(0.95, 4);
    const stMat = new THREE.ShaderMaterial({
      vertexShader: STAR_CORE_VERT,
      fragmentShader: STAR_CORE_FRAG,
      uniforms: { uTime: { value: 0 } },
    });

    const corGeo = new THREE.SphereGeometry(1.32, 24, 18);
    const corMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_HALO_VERT,
      fragmentShader: ATMO_HALO_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color("#38bdf8") },
        uIntensity: { value: 0.78 },
      },
    });

    const accGeo = new THREE.RingGeometry(1.28, 2.25, 64);
    const accMat = new THREE.ShaderMaterial({
      vertexShader: ACCRETION_DISC_VERT,
      fragmentShader: ACCRETION_DISC_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
    });

    const jGeo = new THREE.ConeGeometry(0.20, 1.75, 16, 1, true);
    const jMat = new THREE.MeshBasicMaterial({
      color: "#38bdf8",
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const oGeos = PORTAL_REALMS.map((r) => new THREE.TorusGeometry(r.orbitRadius, 0.026, 8, 128));
    const oMats: Record<string, THREE.MeshBasicMaterial> = {};
    for (const r of PORTAL_REALMS) {
      oMats[r.id] = new THREE.MeshBasicMaterial({
        color: r.color,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    }

    const pFrags: Record<string, string> = {
      apps: PLANET_APPS_FRAG,
      resources: PLANET_RESOURCES_FRAG,
      personal: PLANET_PERSONAL_FRAG,
      cv: PLANET_CV_FRAG,
      contact: PLANET_CONTACT_FRAG,
    };

    const pGeos: Record<string, THREE.SphereGeometry> = {};
    const pMats: Record<string, THREE.ShaderMaterial> = {};
    const aGeos: Record<string, THREE.SphereGeometry> = {};
    const aMats: Record<string, THREE.ShaderMaterial> = {};

    for (const r of PORTAL_REALMS) {
      pGeos[r.id] = new THREE.SphereGeometry(r.radius, 56, 40);
      pMats[r.id] = new THREE.ShaderMaterial({
        vertexShader: PLANET_SURF_VERT,
        fragmentShader: pFrags[r.id],
        uniforms: { uTime: { value: 0 } },
      });
      aGeos[r.id] = new THREE.SphereGeometry(r.radius * 1.18, 32, 24);
      aMats[r.id] = new THREE.ShaderMaterial({
        vertexShader: ATMO_HALO_VERT,
        fragmentShader: ATMO_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(r.color) },
          uIntensity: { value: 0.68 },
        },
      });
    }

    const appsClG = new THREE.SphereGeometry(0.40 * 1.045, 40, 28);
    const appsClM = new THREE.ShaderMaterial({
      vertexShader: CLOUD_LAYER_VERT,
      fragmentShader: CLOUD_LAYER_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uTint: { value: new THREE.Color("#67e8f9") },
      },
    });

    const persClG = new THREE.SphereGeometry(0.46 * 1.045, 40, 28);
    const persClM = new THREE.ShaderMaterial({
      vertexShader: CLOUD_LAYER_VERT,
      fragmentShader: CLOUD_LAYER_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uTint: { value: new THREE.Color("#c7d2fe") },
      },
    });

    const aurG = new THREE.CylinderGeometry(0.27, 0.20, 0.21, 28, 1, true);
    const aurM = new THREE.ShaderMaterial({
      vertexShader: AURORA_CROWN_VERT,
      fragmentShader: AURORA_CROWN_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
    });

    const sRingG = new THREE.RingGeometry(0.74, 1.28, 64);
    const sRingM = new THREE.ShaderMaterial({
      vertexShader: SATURN_RING_VERT,
      fragmentShader: SATURN_RING_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPlanetPos: { value: new THREE.Vector3() },
        uPlanetRadius: { value: 0.54 },
      },
    });

    const astGeos = [
      new THREE.TorusGeometry(0.68, 0.015, 8, 64),
      new THREE.TorusGeometry(0.84, 0.013, 8, 64),
    ];
    const astMat = new THREE.ShaderMaterial({
      vertexShader: ASTROLABE_RING_VERT,
      fragmentShader: ASTROLABE_RING_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
    });

    const aCryGeo = new THREE.OctahedronGeometry(0.075, 0);
    const aCryMat = new THREE.MeshPhysicalMaterial({
      color: "#00e5ff",
      emissive: "#6366f1",
      emissiveIntensity: 0.95,
      roughness: 0.12,
      metalness: 0.45,
      flatShading: true,
    });

    const mGeo = new THREE.SphereGeometry(1, 28, 20);
    const mMats: Record<string, THREE.ShaderMaterial> = {};
    const mOrbGeos: Record<string, THREE.TorusGeometry> = {};
    for (const r of PORTAL_REALMS) {
      if (!r.moons) continue;
      for (const m of r.moons) {
        const accent = new THREE.Color(m.color);
        const base = accent.clone().multiplyScalar(0.55);
        mMats[m.id] = new THREE.ShaderMaterial({
          vertexShader: PLANET_SURF_VERT,
          fragmentShader: MOON_SURF_FRAG,
          uniforms: {
            uTime: { value: 0 },
            uBaseColor: { value: base },
            uAccentColor: { value: accent },
          },
        });
        mOrbGeos[m.id] = new THREE.TorusGeometry(m.dist, 0.008, 6, 48);
      }
    }

    const mOrbMat = new THREE.MeshBasicMaterial({
      color: "#a5b4fc",
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const artMiniRG = new THREE.RingGeometry(1.35, 1.85, 28);

    const twGeo = new THREE.OctahedronGeometry(0.13, 0);
    const twMat = new THREE.MeshStandardMaterial({
      color: "#00e5ff",
      emissive: "#e879f9",
      emissiveIntensity: 1.0,
      roughness: 0.15,
      metalness: 0.5,
    });

    const tetGeo = new THREE.TorusGeometry(0.74, 0.01, 6, 48);
    const tetMat = new THREE.MeshBasicMaterial({
      color: "#e879f9",
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const retGeo = new THREE.RingGeometry(0.76, 0.82, 48);
    const retMat = new THREE.MeshBasicMaterial({
      color: "#00e5ff",
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const bGeo = new THREE.OctahedronGeometry(0.17, 0);
    const bMat = new THREE.MeshPhysicalMaterial({
      color: "#67e8f9",
      emissive: "#7b2ff7",
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.38,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    });

    return {
      starGeo: stGeo,
      starMat: stMat,
      starCoronaGeo: corGeo,
      starCoronaMat: corMat,
      accretionGeo: accGeo,
      accretionMat: accMat,
      jetGeo: jGeo,
      jetMat: jMat,
      orbitGeos: oGeos,
      orbitMats: oMats,
      planetGeos: pGeos,
      planetMats: pMats,
      atmoGeos: aGeos,
      atmoMats: aMats,
      appsCloudGeo: appsClG,
      appsCloudMat: appsClM,
      personalCloudGeo: persClG,
      personalCloudMat: persClM,
      auroraGeo: aurG,
      auroraMat: aurM,
      saturnRingGeo: sRingG,
      saturnRingMat: sRingM,
      astrolabeRingGeos: astGeos,
      astrolabeRingMat: astMat,
      appsCrystalGeo: aCryGeo,
      appsCrystalMat: aCryMat,
      moonGeo: mGeo,
      moonMats: mMats,
      moonOrbitGeos: mOrbGeos,
      moonOrbitMat: mOrbMat,
      artMiniRingGeo: artMiniRG,
      twinGeo: twGeo,
      twinMat: twMat,
      tetherGeo: tetGeo,
      tetherMat: tetMat,
      reticleGeo: retGeo,
      reticleMat: retMat,
      beltGeo: bGeo,
      beltMat: bMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      starMat.dispose();
      starCoronaGeo.dispose();
      starCoronaMat.dispose();
      accretionGeo.dispose();
      accretionMat.dispose();
      jetGeo.dispose();
      jetMat.dispose();
      orbitGeos.forEach((g) => g.dispose());
      Object.values(orbitMats).forEach((m) => m.dispose());
      Object.values(planetGeos).forEach((g) => g.dispose());
      Object.values(planetMats).forEach((m) => m.dispose());
      Object.values(atmoGeos).forEach((g) => g.dispose());
      Object.values(atmoMats).forEach((m) => m.dispose());
      appsCloudGeo.dispose();
      appsCloudMat.dispose();
      personalCloudGeo.dispose();
      personalCloudMat.dispose();
      auroraGeo.dispose();
      auroraMat.dispose();
      saturnRingGeo.dispose();
      saturnRingMat.dispose();
      astrolabeRingGeos.forEach((g) => g.dispose());
      astrolabeRingMat.dispose();
      appsCrystalGeo.dispose();
      appsCrystalMat.dispose();
      moonGeo.dispose();
      Object.values(moonMats).forEach((m) => m.dispose());
      Object.values(moonOrbitGeos).forEach((g) => g.dispose());
      moonOrbitMat.dispose();
      artMiniRingGeo.dispose();
      twinGeo.dispose();
      twinMat.dispose();
      tetherGeo.dispose();
      tetherMat.dispose();
      reticleGeo.dispose();
      reticleMat.dispose();
      beltGeo.dispose();
      beltMat.dispose();
    };
  }, [
    starGeo, starMat, starCoronaGeo, starCoronaMat,
    accretionGeo, accretionMat, jetGeo, jetMat, orbitGeos, orbitMats,
    planetGeos, planetMats, atmoGeos, atmoMats,
    appsCloudGeo, appsCloudMat, personalCloudGeo, personalCloudMat,
    auroraGeo, auroraMat, saturnRingGeo, saturnRingMat,
    astrolabeRingGeos, astrolabeRingMat, appsCrystalGeo, appsCrystalMat,
    moonGeo, moonMats, moonOrbitGeos, moonOrbitMat, artMiniRingGeo,
    twinGeo, twinMat, tetherGeo, tetherMat, reticleGeo, reticleMat,
    beltGeo, beltMat,
  ]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const clockT = state.clock.elapsedTime;
    if (!paused) {
      simTimeRef.current += dt;
    }
    const simT = simTimeRef.current;

    const stMat = starCoreRef.current?.material as THREE.ShaderMaterial | undefined;
    if (stMat?.uniforms?.uTime) stMat.uniforms.uTime.value = clockT;
    if (starCoreRef.current) starCoreRef.current.rotation.y = clockT * 0.14;

    const accMat = accretionRef.current?.material as THREE.ShaderMaterial | undefined;
    if (accMat?.uniforms?.uTime) accMat.uniforms.uTime.value = clockT;

    for (const realm of PORTAL_REALMS) {
      const grp = portalGroupRefs.current[realm.id];
      if (!grp) continue;

      computePortalPos(realm, simT, scratchPosRef.current);
      grp.position.copy(scratchPosRef.current);

      const isActive = selectedId === realm.id || hoveredId === realm.id;
      const targetScale = isActive ? 1.16 : 1.0;
      grp.scale.lerp(focusPosRef.current.set(targetScale, targetScale, targetScale), Math.min(1, dt * 8));

      const pMesh = planetMeshRefs.current[realm.id];
      if (pMesh) {
        pMesh.rotation.y = clockT * 0.24;
        const pMat = pMesh.material as THREE.ShaderMaterial | undefined;
        if (pMat?.uniforms?.uTime) {
          pMat.uniforms.uTime.value = clockT;
        }
      }

      if (realm.id === "resources") {
        const sRingM = saturnRingMeshRef.current?.material as THREE.ShaderMaterial | undefined;
        if (sRingM) {
          sRingM.uniforms.uTime.value = clockT;
          sRingM.uniforms.uPlanetPos.value.copy(scratchPosRef.current);
        }
      }

      const oMesh = orbitRingRefs.current[realm.id];
      const oMat = oMesh?.material as THREE.MeshBasicMaterial | undefined;
      if (oMat) {
        const targetOp = isActive ? 0.68 : isDark ? 0.22 : 0.34;
        oMat.opacity += (targetOp - oMat.opacity) * Math.min(1, dt * 7);
      }

      // Project main planet label
      scratchProjRef.current.copy(scratchPosRef.current);
      scratchProjRef.current.y += realm.radius * 1.48 + 0.2;
      scratchProjRef.current.project(camera);
      if (scratchProjRef.current.z > 1) {
        onProjectLabel(realm.id, 0, 0, false);
      } else {
        const sx = (scratchProjRef.current.x * 0.5 + 0.5) * size.width;
        const sy = (-scratchProjRef.current.y * 0.5 + 0.5) * size.height;
        onProjectLabel(realm.id, sx, sy, true);
      }

      // Orbiting sub-moons locked onto their visible orbital rings + projected mini-labels
      if (realm.moons) {
        const showMoons = selectedId === realm.id;
        for (const m of realm.moons) {
          const mMesh = moonMeshRefs.current[m.id];
          if (!mMesh) continue;
          const ma = simT * m.speed;
          mMesh.position.set(Math.cos(ma) * m.dist, 0, Math.sin(ma) * m.dist);
          mMesh.rotation.y = clockT * 0.4;
          const mMat = mMesh.material as THREE.ShaderMaterial | undefined;
          if (mMat?.uniforms?.uTime) {
            mMat.uniforms.uTime.value = clockT;
          }

          if (showMoons) {
            mMesh.getWorldPosition(scratchMoonWorldRef.current);
            scratchMoonWorldRef.current.y += (m.size + 0.14) * targetScale;
            scratchMoonWorldRef.current.project(camera);
            if (scratchMoonWorldRef.current.z > 1) {
              onProjectLabel(`moon-${m.id}`, 0, 0, false);
            } else {
              const msx = (scratchMoonWorldRef.current.x * 0.5 + 0.5) * size.width;
              const msy = (-scratchMoonWorldRef.current.y * 0.5 + 0.5) * size.height;
              onProjectLabel(`moon-${m.id}`, msx, msy, true);
            }
          } else {
            onProjectLabel(`moon-${m.id}`, 0, 0, false);
          }
        }
      }
    }

    const aClMat = appsCloudRef.current?.material as THREE.ShaderMaterial | undefined;
    if (aClMat) aClMat.uniforms.uTime.value = clockT;
    if (appsCloudRef.current) appsCloudRef.current.rotation.y = clockT * 0.34;
    if (appsCrystalGroupRef.current) appsCrystalGroupRef.current.rotation.y = clockT * 0.6;

    const pClMat = personalCloudRef.current?.material as THREE.ShaderMaterial | undefined;
    if (pClMat) pClMat.uniforms.uTime.value = clockT;
    if (personalCloudRef.current) personalCloudRef.current.rotation.y = -clockT * 0.28;

    const aurMat = auroraNorthRef.current?.material as THREE.ShaderMaterial | undefined;
    if (aurMat?.uniforms?.uTime) aurMat.uniforms.uTime.value = clockT;
    if (auroraNorthRef.current) auroraNorthRef.current.rotation.y = clockT * 0.4;
    if (auroraSouthRef.current) auroraSouthRef.current.rotation.y = -clockT * 0.4;

    const astMatA = cvRingARef.current?.material as THREE.ShaderMaterial | undefined;
    if (astMatA) astMatA.uniforms.uTime.value = clockT;
    if (cvRingARef.current) cvRingARef.current.rotation.z = clockT * 0.42;
    if (cvRingBRef.current) cvRingBRef.current.rotation.z = -clockT * 0.30;

    if (contactTwinGroupRef.current) contactTwinGroupRef.current.rotation.y = clockT * 0.85;

    if (beltRef.current) {
      if (!dummyRef.current) dummyRef.current = new THREE.Object3D();
      const dummy = dummyRef.current;
      for (let i = 0; i < BELT_COUNT; i++) {
        const ang = (i / BELT_COUNT) * Math.PI * 2 + simT * 0.05;
        const rad = 23.5 + ((i * 23) % 10) * 0.30;
        const y = Math.sin(i * 1.7 + clockT * 0.6) * 0.75;
        dummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        dummy.rotation.set(clockT * 0.4 + i, clockT * 0.65 + i, i);
        const s = 0.65 + (i % 3) * 0.25;
        dummy.scale.set(s * 0.65, s * 1.5, s * 0.65);
        dummy.updateMatrix();
        beltRef.current.setMatrixAt(i, dummy.matrix);
      }
      beltRef.current.instanceMatrix.needsUpdate = true;
    }

    const targetPlanetId = hoveredId ?? selectedId;
    if (reticleRef.current) {
      if (targetPlanetId) {
        const rlm = PORTAL_REALMS.find((r) => r.id === targetPlanetId);
        if (rlm) {
          computePortalPos(rlm, simT, scratchPosRef.current);
          reticleRef.current.visible = true;
          reticleRef.current.position.copy(scratchPosRef.current);
          const sc = rlm.radius * 1.9;
          reticleRef.current.scale.set(sc, sc, sc);
          reticleRef.current.lookAt(camera.position);
          reticleRef.current.rotation.z = clockT * 0.8;
        }
      } else {
        reticleRef.current.visible = false;
      }
    }

    const cc = cameraControlRef.current;
    const focusedRealm = selectedId ? PORTAL_REALMS.find((r) => r.id === selectedId) : null;
    if (focusedRealm) {
      computePortalPos(focusedRealm, simT, scratchPosRef.current);
      targetLookRef.current.lerp(scratchPosRef.current, Math.min(1, dt * 4.5));
    } else {
      targetLookRef.current.lerp(
        focusPosRef.current.set(0, overviewOffsetY, 0),
        Math.min(1, dt * 4.5)
      );
    }

    const camX = targetLookRef.current.x + cc.dist * Math.cos(cc.pitch) * Math.sin(cc.yaw);
    const camY = targetLookRef.current.y + cc.dist * Math.sin(cc.pitch);
    const camZ = targetLookRef.current.z + cc.dist * Math.cos(cc.pitch) * Math.cos(cc.yaw);
    camera.position.lerp(focusPosRef.current.set(camX, camY, camZ), Math.min(1, dt * 7.5));
    camera.lookAt(targetLookRef.current);
  });

  return (
    <>
      <ambientLight intensity={isDark ? 0.62 : 0.92} />
      <pointLight position={[0, 0, 0]} intensity={2.8} color="#00e5ff" />
      <pointLight position={[8, 6, 8]} intensity={1.3} color="#c084fc" />

      {/* Central Blue-to-Violet Fluorescent Star-Engine (click for Overview) + Accretion Disc + Polar Jets */}
      <mesh
        ref={starCoreRef}
        geometry={starGeo}
        material={starMat}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHoverRealm(null);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          e.stopPropagation();
          onResetOverview();
        }}
      />
      <mesh
        geometry={starCoronaGeo}
        material={starCoronaMat}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHoverRealm(null);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          e.stopPropagation();
          onResetOverview();
        }}
      />
      <mesh ref={accretionRef} geometry={accretionGeo} material={accretionMat} rotation={[Math.PI / 2 - 0.15, 0.08, 0]} />
      <mesh geometry={jetGeo} material={jetMat} position={[0, 1.75, 0]} rotation={[Math.PI, 0, 0]} />
      <mesh geometry={jetGeo} material={jetMat} position={[0, -1.75, 0]} />

      {/* 5 Orbital Tracks (parent group tilt [tiltX, 0, tiltZ] + inner XZ torus [PI/2, 0, 0] matches computePortalPos exactly) */}
      {PORTAL_REALMS.map((realm, idx) => (
        <group key={`orbit-${realm.id}`} rotation={[realm.tiltX, 0, realm.tiltZ]}>
          <mesh
            ref={(el) => {
              orbitRingRefs.current[realm.id] = el;
            }}
            geometry={orbitGeos[idx]}
            material={orbitMats[realm.id]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        </group>
      ))}

      {/* 5 Distinctive Planets + Clouds + Auroras + Rings + Sub-Moons */}
      {PORTAL_REALMS.map((realm) => (
        <group
          key={realm.id}
          ref={(el) => {
            portalGroupRefs.current[realm.id] = el;
          }}
        >
          <mesh
            ref={(el) => {
              planetMeshRefs.current[realm.id] = el;
            }}
            geometry={planetGeos[realm.id]}
            material={planetMats[realm.id]}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHoverRealm(realm.id);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              onHoverRealm(null);
              document.body.style.cursor = "";
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectRealm(realm.id);
            }}
          />

          <mesh geometry={atmoGeos[realm.id]} material={atmoMats[realm.id]} />

          {realm.id === "apps" && (
            <>
              <mesh ref={appsCloudRef} geometry={appsCloudGeo} material={appsCloudMat} />
              <group ref={appsCrystalGroupRef} rotation={[0.4, 0, 0.2]}>
                {Array.from({ length: APPS_CRYSTAL_SAT_COUNT }, (_, ci) => {
                  const ang = (ci / APPS_CRYSTAL_SAT_COUNT) * Math.PI * 2;
                  const rad = realm.radius * 1.72;
                  return (
                    <mesh
                      key={ci}
                      geometry={appsCrystalGeo}
                      material={appsCrystalMat}
                      position={[Math.cos(ang) * rad, Math.sin(ang * 2) * 0.14, Math.sin(ang) * rad]}
                      rotation={[0.3, ang, 0.2]}
                      scale={[0.7, 1.55, 0.7]}
                    />
                  );
                })}
              </group>
            </>
          )}

          {realm.id === "resources" && (
            <mesh
              ref={saturnRingMeshRef}
              geometry={saturnRingGeo}
              material={saturnRingMat}
              rotation={[1.22, 0.34, 0]}
            />
          )}

          {realm.id === "personal" && (
            <>
              <mesh ref={personalCloudRef} geometry={personalCloudGeo} material={personalCloudMat} />
              <mesh
                ref={auroraNorthRef}
                geometry={auroraGeo}
                material={auroraMat}
                position={[0, realm.radius * 0.88, 0]}
              />
              <mesh
                ref={auroraSouthRef}
                geometry={auroraGeo}
                material={auroraMat}
                position={[0, -realm.radius * 0.88, 0]}
                rotation={[Math.PI, 0, 0]}
              />
            </>
          )}

          {realm.id === "cv" && (
            <>
              <mesh
                ref={cvRingARef}
                geometry={astrolabeRingGeos[0]}
                material={astrolabeRingMat}
                rotation={[1.1, 0.3, 0]}
              />
              <mesh
                ref={cvRingBRef}
                geometry={astrolabeRingGeos[1]}
                material={astrolabeRingMat}
                rotation={[-0.75, 0.55, 0.4]}
              />
            </>
          )}

          {realm.id === "contact" && (
            <group ref={contactTwinGroupRef} rotation={[0.22, 0, 0.12]}>
              <mesh geometry={tetherGeo} material={tetherMat} rotation={[Math.PI / 2, 0, 0]} />
              <mesh geometry={twinGeo} material={twinMat} position={[0.74, 0, 0]} />
            </group>
          )}

          {realm.moons?.map((m) => (
            <group key={m.id} rotation={[0.14, 0, m.speed > 0 ? 0.12 : -0.14]}>
              <mesh
                geometry={moonOrbitGeos[m.id]}
                material={moonOrbitMat}
                rotation={[Math.PI / 2, 0, 0]}
              />
              <mesh
                ref={(el) => {
                  moonMeshRefs.current[m.id] = el;
                }}
                geometry={moonGeo}
                material={moonMats[m.id]}
                scale={m.size}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  document.body.style.cursor = "pointer";
                }}
                onPointerOut={() => {
                  document.body.style.cursor = "";
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onEnterHref(m.href);
                }}
              >
                {m.id === "art" && (
                  <mesh geometry={artMiniRingGeo} material={moonOrbitMat} rotation={[1.2, 0.3, 0]} />
                )}
              </mesh>
            </group>
          ))}
        </group>
      ))}

      <mesh ref={reticleRef} geometry={reticleGeo} material={reticleMat} visible={false} />
      <instancedMesh ref={beltRef} args={[beltGeo, beltMat, BELT_COUNT]} frustumCulled={false} />
    </>
  );
}

export function HomepageObservatory3D({
  onSwitchToClassic,
  introCollapsed = false,
}: {
  onSwitchToClassic: () => void;
  introCollapsed?: boolean;
}) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const cameraControlRef = useRef({ yaw: 0.42, pitch: 0.44, dist: 37 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && document.activeElement?.tagName !== "BUTTON") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.cursor = "";
    };
  }, []);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-allow-scroll="true"], nav')) return;
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= 400;
      dy = Math.max(-240, Math.min(240, dy));
      const factor = Math.exp(dy * 0.0014);
      cameraControlRef.current.dist = Math.max(
        2.0,
        Math.min(58, cameraControlRef.current.dist * factor)
      );
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);

  const focusPlanet = useCallback((id: string | null) => {
    setSelectedId(id);
    if (!id) setHoveredId(null);
    cameraControlRef.current.dist = id ? (id === "resources" ? 4.8 : 4.0) : 37;
  }, []);

  const handleEnterHref = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router]
  );

  const handleSelectRealm = useCallback(
    (id: string) => {
      if (selectedId === id) {
        const target = PORTAL_REALMS.find((r) => r.id === id);
        if (target) handleEnterHref(target.href);
        return;
      }
      focusPlanet(id);
    },
    [selectedId, focusPlanet, handleEnterHref]
  );

  const handleProjectLabel = useCallback((key: string, x: number, y: number, visible: boolean) => {
    const el = labelRefs.current[key];
    if (!el) return;
    if (!visible) {
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
      return;
    }
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    el.style.opacity = "1";
    el.style.pointerEvents = "auto";
  }, []);

  const activeRealm = PORTAL_REALMS.find((r) => r.id === (hoveredId ?? selectedId)) ?? null;
  const allMoons = useMemo(
    () =>
      PORTAL_REALMS.flatMap((r) =>
        (r.moons ?? []).map((m) => ({ ...m, parentId: r.id }))
      ),
    []
  );

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden select-none">
      {/* Transparent 3D Canvas Viewport — clicks on background bubble cleanly to CosmicBackdrop! */}
      <div
        className="relative flex-1 cursor-grab active:cursor-grabbing overflow-hidden touch-none"
        onPointerDown={(e) => {
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointersRef.current.size === 1) {
            pinchDistRef.current = null;
            dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          } else if (pointersRef.current.size === 2) {
            dragRef.current.active = false;
            const pts = Array.from(pointersRef.current.values());
            pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          }
        }}
        onPointerMove={(e) => {
          if (pointersRef.current.has(e.pointerId)) {
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }
          if (pointersRef.current.size === 2) {
            const pts = Array.from(pointersRef.current.values());
            const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (pinchDistRef.current && pinchDistRef.current > 0 && d > 0) {
              cameraControlRef.current.dist = Math.max(
                2.0,
                Math.min(58, cameraControlRef.current.dist * (pinchDistRef.current / d))
              );
            }
            pinchDistRef.current = d;
            return;
          }
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          cameraControlRef.current.yaw -= dx * 0.007;
          cameraControlRef.current.pitch = Math.max(
            -1.15,
            Math.min(1.15, cameraControlRef.current.pitch + dy * 0.006)
          );
        }}
        onPointerUp={(e) => {
          pointersRef.current.delete(e.pointerId);
          pinchDistRef.current = null;
          if (pointersRef.current.size < 1) {
            dragRef.current.active = false;
          }
        }}
        onPointerCancel={(e) => {
          pointersRef.current.delete(e.pointerId);
          pinchDistRef.current = null;
          if (pointersRef.current.size < 1) {
            dragRef.current.active = false;
          }
        }}
        onPointerLeave={(e) => {
          pointersRef.current.delete(e.pointerId);
          pinchDistRef.current = null;
          if (pointersRef.current.size < 1) {
            dragRef.current.active = false;
          }
        }}
      >
        <ObsErrorBoundary>
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [0, 16.0, 33.8], fov: 44 }}
            gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          >
            <ObservatoryScene
              isDark={isDark}
              selectedId={selectedId}
              hoveredId={hoveredId}
              paused={paused}
              overviewOffsetY={introCollapsed ? 0.3 : 2.3}
              onSelectRealm={handleSelectRealm}
              onResetOverview={() => focusPlanet(null)}
              onEnterHref={handleEnterHref}
              onHoverRealm={setHoveredId}
              cameraControlRef={cameraControlRef}
              onProjectLabel={handleProjectLabel}
            />
          </Canvas>
        </ObsErrorBoundary>

        {/* Zero-Re-Render 3D-Projected Planet & Sub-Moon Labels */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {PORTAL_REALMS.map((realm) => {
            const isSelected = selectedId === realm.id;
            return (
              <button
                key={realm.id}
                ref={(el) => {
                  labelRefs.current[realm.id] = el;
                }}
                type="button"
                onClick={() => handleSelectRealm(realm.id)}
                onMouseEnter={() => setHoveredId(realm.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{ opacity: 0, top: 0, left: 0 }}
                className={`absolute px-2.5 py-1 rounded-full text-[11px] font-mono backdrop-blur-md border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  isSelected
                    ? "bg-cosmos-950/85 text-white border-quantum shadow-[0_0_16px_rgba(0,229,255,0.35)]"
                    : "bg-background/75 dark:bg-black/60 text-foreground/85 border-foreground/15 dark:border-white/15 hover:border-quantum/60"
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: realm.color }}
                />
                <span>{realm.label}</span>
              </button>
            );
          })}

          {allMoons.map((m) => (
            <button
              key={`moon-${m.id}`}
              ref={(el) => {
                labelRefs.current[`moon-${m.id}`] = el;
              }}
              type="button"
              onClick={() => handleEnterHref(m.href)}
              style={{ opacity: 0, top: 0, left: 0 }}
              className="absolute px-2 py-0.5 rounded-full text-[10px] font-mono backdrop-blur-md bg-cosmos-950/80 text-white/90 border border-white/20 hover:border-quantum transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: m.color }}
              />
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {/* Bottom Planet Inspector + Controls + Orbital Dock */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 sm:bottom-5 px-4 flex flex-col items-center gap-2.5 z-20">
          {activeRealm && (
            <div className="pointer-events-auto max-w-2xl w-full glass-card border border-quantum/35 bg-background/85 dark:bg-[#070a1c]/88 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_0_40px_rgba(0,229,255,0.18)]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-quantum mb-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: activeRealm.color }}
                  />
                  <span>{activeRealm.subtitle}</span>
                </div>
                <h3 className="text-lg font-serif font-bold text-foreground">{activeRealm.label}</h3>
                <p className="text-xs text-foreground/65 leading-relaxed mt-1">{activeRealm.desc}</p>

                {(activeRealm.moons || activeRealm.quickLinks) && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {activeRealm.moons?.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleEnterHref(m.href)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-foreground/[0.06] dark:bg-white/8 hover:bg-quantum/15 border border-foreground/15 dark:border-white/15 text-[11px] font-mono text-foreground/85 cursor-pointer transition-colors"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: m.color }}
                        />
                        <span>{m.label}</span>
                        <ArrowRight size={10} className="text-quantum" />
                      </button>
                    ))}
                    {activeRealm.quickLinks?.map((q) => (
                      <button
                        key={q.href}
                        type="button"
                        onClick={() => handleEnterHref(q.href)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-foreground/[0.06] dark:bg-white/8 hover:bg-quantum/15 border border-foreground/15 dark:border-white/15 text-[11px] font-mono text-foreground/80 cursor-pointer transition-colors"
                      >
                        <span>{q.label}</span>
                        <ArrowRight size={10} className="text-quantum" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleEnterHref(activeRealm.href)}
                className="flex-shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-600 text-white text-xs font-semibold hover:shadow-[0_0_24px_rgba(0,229,255,0.4)] transition-all cursor-pointer"
              >
                <span>Enter Realm</span>
                <ArrowRight size={13} />
              </button>
            </div>
          )}

          {/* Orbital Dock & Quick Controls */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-full glass border border-foreground/12 dark:border-white/12">
            <button
              type="button"
              onClick={() => focusPlanet(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-mono transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                selectedId === null
                  ? "bg-quantum/18 text-quantum border border-quantum/45 shadow-[0_0_14px_rgba(0,229,255,0.2)]"
                  : "text-foreground/60 hover:text-foreground border border-transparent"
              }`}
            >
              <Maximize2 size={11} />
              <span>Overview</span>
            </button>

            {PORTAL_REALMS.map((r) => {
              const active = selectedId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => focusPlanet(r.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-mono transition-all cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? "bg-quantum/18 text-foreground border border-quantum/50 shadow-[0_0_14px_rgba(0,229,255,0.22)]"
                      : "text-foreground/60 hover:text-foreground border border-transparent"
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: r.color }}
                  />
                  <span>{r.label}</span>
                </button>
              );
            })}

            <div className="w-px h-4 bg-foreground/15 dark:bg-white/15 mx-0.5 hidden sm:block" />

            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              title={paused ? "Resume orbits (Space)" : "Pause orbits (Space)"}
              className="px-2.5 py-1.5 rounded-full text-xs font-mono text-foreground/65 hover:text-quantum transition-colors cursor-pointer inline-flex items-center gap-1"
            >
              {paused ? <Play size={11} /> : <Pause size={11} />}
              <span className="hidden md:inline">{paused ? "Play" : "Pause"}</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToClassic}
              className="px-3 py-1.5 rounded-full text-xs font-mono text-foreground/75 hover:text-quantum border border-foreground/12 dark:border-white/12 hover:border-quantum/40 transition-all cursor-pointer inline-flex items-center gap-1.5"
            >
              <LayoutGrid size={11} />
              <span>Classic View</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
