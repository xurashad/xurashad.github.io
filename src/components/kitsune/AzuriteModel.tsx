"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  AFFECTION_HEART_COUNT,
  ANKLE_CUFF_ANGLES,
  BURST_SPARK_COUNT,
  CHEEK_RUFF_LOCKS,
  CHEST_LOCKS,
  CROWN_LOCKS,
  DREAM_MOTE_COUNT,
  INNER_EAR_TUFTS,
  LEG_CRYSTALS,
  PAW_TOE_X,
  PAW_TOE_Z,
  SharedRuntimeRef,
  SPIRIT_BALL_WISP_PHASES,
  SPIRIT_MOTE_SPECS,
  TAIL_CONFIGS,
  TAIL_MID_CRYSTAL_SLOTS,
  TAIL_TIP_CRYSTAL_SLOTS,
  WING_CRYSTALS,
  WING_FINGER_SPARS,
} from "./types";
import { createSpring, dampAngle, stepSpring } from "./springs";
import { applyCrystalIridescenceShader, applyFurRimShader } from "./shaders";
import {
  createAuraRuneTexture,
  createBodyFurTexture,
  createCheekFurTexture,
  createChestLockTexture,
  createContactShadowTexture,
  createEarFurTexture,
  createFurBumpTexture,
  createHeadFurTexture,
  createIrisTexture,
  createLegFurTexture,
  createStarryCrystalTexture,
  createTailFurTexture,
  createWingWebTexture,
} from "./textures";
import { createSculptedGeometries } from "./geometries";

export function AzuriteModel({ runtime }: { runtime: React.MutableRefObject<SharedRuntimeRef> }) {
  const rootRef = useRef<THREE.Group>(null);
  const contactShadowRef = useRef<THREE.Mesh>(null);

  // Articulated 2-Segment Cat Spine + Waist Bridge + Spring-Animated Fur Ruffs
  const chestRef = useRef<THREE.Group>(null);
  const waistBridgeRef = useRef<THREE.Mesh>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const chestManeRef = useRef<THREE.Group>(null);
  const leftCheekRuffRef = useRef<THREE.Group>(null);
  const rightCheekRuffRef = useRef<THREE.Group>(null);

  const headRef = useRef<THREE.Group>(null);
  const noseRef = useRef<THREE.Mesh>(null);
  const leftWhiskerRef = useRef<THREE.Group>(null);
  const rightWhiskerRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Group>(null);
  const rightEarRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const auraRingRef = useRef<THREE.Mesh>(null);
  const auraInnerRingRef = useRef<THREE.Mesh>(null);
  const auraLightRef = useRef<THREE.PointLight>(null);

  // 3D Celestial Ice-Butterfly Wisp Refs
  const wispGroupRef = useRef<THREE.Group>(null);
  const wispLeftWingRef = useRef<THREE.Mesh>(null);
  const wispRightWingRef = useRef<THREE.Mesh>(null);

  // 3-Joint Articulated Legs & Detailed 4-Toe Cat Paws
  const flLegRef = useRef<THREE.Group>(null);
  const frLegRef = useRef<THREE.Group>(null);
  const blLegRef = useRef<THREE.Group>(null);
  const brLegRef = useRef<THREE.Group>(null);
  const flLowerRef = useRef<THREE.Group>(null);
  const frLowerRef = useRef<THREE.Group>(null);
  const blLowerRef = useRef<THREE.Group>(null);
  const brLowerRef = useRef<THREE.Group>(null);
  const flPawRef = useRef<THREE.Group>(null);
  const frPawRef = useRef<THREE.Group>(null);
  const blPawRef = useRef<THREE.Group>(null);
  const brPawRef = useRef<THREE.Group>(null);

  // Expressive Anime Eyes & Mouth Refs
  const leftOpenEyeRef = useRef<THREE.Group>(null);
  const rightOpenEyeRef = useRef<THREE.Group>(null);
  const leftHappyEyeRef = useRef<THREE.Mesh>(null);
  const rightHappyEyeRef = useRef<THREE.Mesh>(null);
  const leftPupilGroupRef = useRef<THREE.Group>(null);
  const rightPupilGroupRef = useRef<THREE.Group>(null);
  const leftPupilMeshRef = useRef<THREE.Mesh>(null);
  const rightPupilMeshRef = useRef<THREE.Mesh>(null);
  const leftStarGlintRef = useRef<THREE.Mesh>(null);
  const rightStarGlintRef = useRef<THREE.Mesh>(null);
  const leftEyelidRef = useRef<THREE.Mesh>(null);
  const rightEyelidRef = useRef<THREE.Mesh>(null);
  const leftLowerLidRef = useRef<THREE.Mesh>(null);
  const rightLowerLidRef = useRef<THREE.Mesh>(null);
  const leftEyelashRef = useRef<THREE.Mesh>(null);
  const rightEyelashRef = useRef<THREE.Mesh>(null);
  const leftBrowRef = useRef<THREE.Mesh>(null);
  const rightBrowRef = useRef<THREE.Mesh>(null);
  const openMouthGroupRef = useRef<THREE.Group>(null);
  const happySmileGroupRef = useRef<THREE.Group>(null);
  const tongueRef = useRef<THREE.Mesh>(null);

  // 9 Three-Segment Tails & Particle Refs
  const tailBaseRefs = useRef<(THREE.Group | null)[]>([]);
  const tailMidRefs = useRef<(THREE.Group | null)[]>([]);
  const tailTipRefs = useRef<(THREE.Group | null)[]>([]);
  const spiritMoteRefs = useRef<(THREE.Group | null)[]>([]);
  const spiritOrbGroupRef = useRef<THREE.Group>(null);
  const spiritWoolRingOuterRef = useRef<THREE.Mesh>(null);
  const spiritWoolRingInnerRef = useRef<THREE.Mesh>(null);
  const spiritOrbWispRefs = useRef<(THREE.Mesh | null)[]>([]);
  const affectionHeartRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dreamMoteRefs = useRef<(THREE.Mesh | null)[]>([]);
  const burstSparkRefs = useRef<(THREE.Mesh | null)[]>([]);

  const animStateRef = useRef({
    blinkTimer: 2.3,
    doubleBlinkPending: false,
    saccadeTimer: 1.5,
    saccadeX: 0,
    saccadeY: 0,
    breathPhase: 0,
    wingPhase: 0,
    tailPhase: 0,
    gaitPhase: 0,
    tipFlickTimer: 2.2,
    tipFlickPhase: 0,
    smoothRootX: 0,
    smoothRootY: -0.26,
    smoothRootZ: 0,
    smoothTiltX: 0,
    smoothTiltZ: 0,
    smoothSpinAngle: 0,
    smoothScaleY: 0.85,
    smoothScaleXZ: 0.85,
    smoothSitAmount: 0,
    smoothLoafAmount: 0,
    smoothCurlAmount: 0,
    smoothWingAmp: 0.055,
    smoothWingSpread: 0,
    smoothWagAmp: 0.045,
    smoothFlareSpread: 1,
    prevBallX: 0,
    smoothYaw: 0,
    smoothHeadYaw: 0,
    smoothHeadPitch: 0,
    smoothHeadRoll: 0,
    smoothLookX: 0,
    smoothLookY: 0,
    smoothEyeOpenL: 1,
    smoothEyeOpenR: 1,
    smoothLidY: 0,
    smoothLowerLid: 0,
    smoothPupilX: 0.88,
    smoothPupilY: 1.12,
    smoothStarScale: 0.001,
    smoothBrowY: 0.145,
    smoothBrowTilt: -0.08,
    smoothMouthOpen: 1,
    smoothSmileOpen: 0.001,
    smoothBlush: 0.22,
    smoothGlow: 0.34,
    smoothBankRoll: 0,
    smoothInertiaPitch: 0,
    smoothInertiaYaw: 0,
    // Secondary physics springs (zero allocations per frame)
    rootYSpring: createSpring(0),
    scaleYSpring: createSpring(1),
    scaleXZSpring: createSpring(1),
    earLSpring: createSpring(0),
    earRSpring: createSpring(0),
    maneSpring: createSpring(0),
    cheekRuffSpring: createSpring(0),
    dragSwingXSpring: createSpring(0),
    dragSwingZSpring: createSpring(0),
    tailInertiaSpring: createSpring(0),
    burstTimer: 0,
  });

  const geos = useMemo(() => createSculptedGeometries(), []);

  const assets = useMemo(() => {
    const furBumpTex = createFurBumpTexture();
    const headFurTex = createHeadFurTexture();
    const cheekFurTex = createCheekFurTexture();
    const bodyFurTex = createBodyFurTexture();
    const tailFurTex = createTailFurTexture();
    const legFurTex = createLegFurTexture();
    const earFurTex = createEarFurTexture();
    const chestLockTex = createChestLockTexture();
    const crystalTex = createStarryCrystalTexture();
    const irisTex = createIrisTexture();
    const wingWebTex = createWingWebTexture();
    const auraRuneTex = createAuraRuneTexture();
    const contactShadowTex = createContactShadowTexture();

    const headFurMat = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        map: headFurTex,
        bumpMap: furBumpTex,
        bumpScale: 0.006,
        roughness: 0.72,
        metalness: 0.02,
        emissive: new THREE.Color("#dbeafe"),
        emissiveIntensity: 0.12,
      }),
      "#7dd3fc",
      0.35
    );
    const cheekFurMat = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        map: cheekFurTex,
        bumpMap: furBumpTex,
        bumpScale: 0.007,
        roughness: 0.7,
        metalness: 0.02,
        emissive: new THREE.Color("#bae6fd"),
        emissiveIntensity: 0.12,
      }),
      "#7dd3fc",
      0.35
    );
    const bodyFurMat = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        map: bodyFurTex,
        bumpMap: furBumpTex,
        bumpScale: 0.008,
        roughness: 0.7,
        metalness: 0.03,
        emissive: new THREE.Color("#bfdbfe"),
        emissiveIntensity: 0.11,
      }),
      "#a5b4fc",
      0.36
    );
    const snowFur = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#f5f9ff"),
        bumpMap: furBumpTex,
        bumpScale: 0.006,
        roughness: 0.72,
        metalness: 0.02,
        emissive: new THREE.Color("#dbeafe"),
        emissiveIntensity: 0.14,
      }),
      "#bae6fd",
      0.32
    );
    const pastelBlueFur = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#a8e0ff"),
        bumpMap: furBumpTex,
        bumpScale: 0.007,
        roughness: 0.7,
        metalness: 0.03,
        emissive: new THREE.Color("#7dd3fc"),
        emissiveIntensity: 0.14,
      }),
      "#7dd3fc",
      0.36
    );
    const chestLockMat = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        map: chestLockTex,
        bumpMap: furBumpTex,
        bumpScale: 0.007,
        roughness: 0.68,
        metalness: 0.03,
        emissive: new THREE.Color("#bae6fd"),
        emissiveIntensity: 0.12,
      }),
      "#93c5fd",
      0.34
    );
    const tailFurMat = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        map: tailFurTex,
        bumpMap: furBumpTex,
        bumpScale: 0.009,
        roughness: 0.68,
        metalness: 0.04,
        emissive: new THREE.Color("#93c5fd"),
        emissiveIntensity: 0.1,
      }),
      "#a855f7",
      0.38
    );
    const legFurMat = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        map: legFurTex,
        bumpMap: furBumpTex,
        bumpScale: 0.007,
        roughness: 0.66,
        metalness: 0.05,
        emissive: new THREE.Color("#a5b4fc"),
        emissiveIntensity: 0.08,
      }),
      "#818cf8",
      0.3
    );
    const earFurMat = applyFurRimShader(
      new THREE.MeshStandardMaterial({
        map: earFurTex,
        bumpMap: furBumpTex,
        bumpScale: 0.007,
        roughness: 0.68,
        metalness: 0.04,
        emissive: new THREE.Color("#a5b4fc"),
        emissiveIntensity: 0.1,
      }),
      "#a855f7",
      0.34
    );
    const innerEarMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#d8b4fe"),
      roughness: 0.68,
      emissive: new THREE.Color("#a855f7"),
      emissiveIntensity: 0.14,
    });
    const wingSparMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#dcd6fe"),
      roughness: 0.42,
      metalness: 0.08,
      emissive: new THREE.Color("#93c5fd"),
      emissiveIntensity: 0.18,
    });
    const wingMembraneMat = new THREE.MeshPhysicalMaterial({
      map: wingWebTex,
      roughness: 0.2,
      metalness: 0.05,
      clearcoat: 0.85,
      envMapIntensity: 1.35,
      emissive: new THREE.Color("#7dd3fc"),
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    const starryHornMat = applyCrystalIridescenceShader(
      new THREE.MeshPhysicalMaterial({
        map: crystalTex,
        roughness: 0.09,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.7,
        emissive: new THREE.Color("#6366f1"),
        emissiveIntensity: 0.3,
        flatShading: true,
      }),
      0.34
    );
    const crystalMat = applyCrystalIridescenceShader(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#7dd3fc"),
        emissive: new THREE.Color("#6366f1"),
        emissiveIntensity: 0.34,
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        reflectivity: 1.0,
        envMapIntensity: 1.65,
        transparent: true,
        opacity: 0.94,
        flatShading: true,
      }),
      0.36
    );
    const crystalTipMat = applyCrystalIridescenceShader(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#bae6fd"),
        emissive: new THREE.Color("#38bdf8"),
        emissiveIntensity: 0.45,
        roughness: 0.06,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75,
        transparent: true,
        opacity: 0.92,
        flatShading: true,
      }),
      0.42
    );
    const jetBlack = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#111018"),
      roughness: 0.48,
      metalness: 0.1,
    });
    const noseMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#1a1426"),
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
    });
    const whiskerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#e0f2fe"),
      roughness: 0.35,
      emissive: new THREE.Color("#bae6fd"),
      emissiveIntensity: 0.2,
    });
    const pawBeanMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#fda4af"),
      roughness: 0.36,
      emissive: new THREE.Color("#f472b6"),
      emissiveIntensity: 0.18,
    });
    const whiteFang = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#ffffff"),
    });
    const irisMat = new THREE.MeshBasicMaterial({
      map: irisTex,
    });
    const corneaMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#ffffff"),
      roughness: 0.03,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.9,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const eyeshadowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#c4b5fd"),
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const scleraMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f8fafc"),
    });
    const pupilMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#150724"),
    });
    const catchlightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#ffffff"),
    });
    const starGlintMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#fdf4ff"),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const crystalEdgeMat = new THREE.LineBasicMaterial({
      color: new THREE.Color("#e0faff"),
      transparent: true,
      opacity: 0.58,
    });
    const mouthInterior = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#2b1038"),
      side: THREE.DoubleSide,
    });
    const tongueMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#f472b6"),
      roughness: 0.45,
      emissive: new THREE.Color("#ec4899"),
      emissiveIntensity: 0.18,
    });
    const blushMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f472b6"),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const sparkleMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#e0f2fe"),
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const spiritCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#e0f2fe"),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const spiritHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#38bdf8"),
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const spiritOrchidMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#a78bfa"),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const woolCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#7dd3fc"),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    const woolThreadMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#c084fc"),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const heartMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f9a8d4"),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const dreamMoteMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#bae6fd"),
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const burstSparkMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#e0f2fe"),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const auraRingMat = new THREE.MeshBasicMaterial({
      map: auraRuneTex,
      color: new THREE.Color("#bae6fd"),
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const auraInnerRingMat = new THREE.MeshBasicMaterial({
      map: auraRuneTex,
      color: new THREE.Color("#d8b4fe"),
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wispWingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#7dd3fc"),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });

    return {
      textures: [
        furBumpTex,
        headFurTex,
        cheekFurTex,
        bodyFurTex,
        tailFurTex,
        legFurTex,
        earFurTex,
        chestLockTex,
        crystalTex,
        irisTex,
        wingWebTex,
        auraRuneTex,
        contactShadowTex,
      ],
      materials: [
        headFurMat,
        cheekFurMat,
        bodyFurMat,
        snowFur,
        pastelBlueFur,
        wingSparMat,
        wingMembraneMat,
        chestLockMat,
        tailFurMat,
        legFurMat,
        earFurMat,
        innerEarMat,
        starryHornMat,
        crystalMat,
        crystalTipMat,
        jetBlack,
        noseMat,
        whiskerMat,
        pawBeanMat,
        whiteFang,
        irisMat,
        corneaMat,
        eyeshadowMat,
        scleraMat,
        pupilMat,
        catchlightMat,
        starGlintMat,
        crystalEdgeMat,
        mouthInterior,
        tongueMat,
        blushMat,
        sparkleMat,
        spiritCoreMat,
        spiritHaloMat,
        spiritOrchidMat,
        woolCoreMat,
        woolThreadMat,
        heartMat,
        dreamMoteMat,
        burstSparkMat,
        auraRingMat,
        auraInnerRingMat,
        wispWingMat,
        contactShadowMat,
      ],
      headFurMat,
      cheekFurMat,
      bodyFurMat,
      snowFur,
      pastelBlueFur,
      wingSparMat,
      wingMembraneMat,
      chestLockMat,
      tailFurMat,
      legFurMat,
      earFurMat,
      innerEarMat,
      starryHornMat,
      crystalMat,
      crystalTipMat,
      jetBlack,
      noseMat,
      whiskerMat,
      pawBeanMat,
      whiteFang,
      irisMat,
      corneaMat,
      eyeshadowMat,
      scleraMat,
      pupilMat,
      catchlightMat,
      starGlintMat,
      crystalEdgeMat,
      mouthInterior,
      tongueMat,
      blushMat,
      sparkleMat,
      spiritCoreMat,
      spiritHaloMat,
      spiritOrchidMat,
      woolCoreMat,
      woolThreadMat,
      heartMat,
      dreamMoteMat,
      burstSparkMat,
      auraRingMat,
      auraInnerRingMat,
      wispWingMat,
      contactShadowMat,
    };
  }, []);

  const matsRef = useRef<typeof assets | null>(null);

  useFrame((state, delta) => {
    const mats = matsRef.current;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const rt = runtime.current;
    const s = animStateRef.current;

    const expr = rt.expression;
    const trick = rt.trick;
    const trickProg = rt.trickDuration > 0 ? Math.max(0, 1 - rt.trickTimer / rt.trickDuration) : 0;
    const isTrickSpiritBall = trick === "spiritBallPlay";
    const isTrickSpin = trick === "spinJump";
    const isTrickFoxPounce = trick === "foxPounce";
    const isTrickWisp = trick === "wispPounce";
    const isTrickRoll = trick === "cuddleRoll";
    const isTrickBiscuits = trick === "makingBiscuits";
    const isTrickFlare = trick === "crystalFlare";
    const isTrickBunt = trick === "cheekBunt";
    const isTrickBow = trick === "playBow";
    const isTrickFlutter = trick === "wingFlutter";
    const isTrickBoop = trick === "noseBoop";
    const isTrickFlourish = trick === "auroraFlourish";

    const idleAct = rt.idleAction;
    const idleProg =
      rt.idleActionDuration > 0 ? Math.max(0, 1 - rt.idleActionTimer / rt.idleActionDuration) : 0;
    const isIdleSpiritBall = idleAct === "playSpiritBall";
    const isLazySwat = idleAct === "lazySwat";
    const isEarScratch = idleAct === "earScratch";
    const isSniffInspect = idleAct === "sniffInspect";
    const isIdleBiscuits = idleAct === "makingBiscuits";
    const isCatFaceWash = idleAct === "catFaceWash";
    const isTailGroom = idleAct === "tailGroom";
    const isChaseWisp = idleAct === "chaseWisp";
    const isIdleRoll = idleAct === "cuddleRoll";
    const isIdleBunt = idleAct === "cheekBunt";
    const isStretchYawn = idleAct === "stretchYawn";
    const isIdleTaps = idleAct === "tippyTaps";
    const isTailPlay = idleAct === "tailPlay";
    const isSlowBlink = idleAct === "slowBlink";
    const isDreamTwitch = idleAct === "dreamTwitch";

    const showSpiritBall = isIdleSpiritBall || isTrickSpiritBall;
    const spiritBallProg = isTrickSpiritBall ? trickProg : isIdleSpiritBall ? idleProg : 0;
    const showWisp = isChaseWisp || isTrickWisp;
    const activeWispProg = isTrickWisp ? trickProg : isChaseWisp ? idleProg : 0;

    // Zone-Specific & Progressive Petting
    const activePetting = rt.isPetting && !rt.isDragging;
    const isPetChin = activePetting && rt.petZone === "chin";
    const isPetCrown = activePetting && rt.petZone === "crown";
    const isPetEars = activePetting && rt.petZone === "ears";
    const isPetNose = activePetting && rt.petZone === "nose";
    const isPetCheekL = activePetting && rt.petZone === "cheekLeft";
    const isPetCheekR = activePetting && rt.petZone === "cheekRight";
    const isPetCheek = isPetCheekL || isPetCheekR;
    const isPetBelly = activePetting && rt.petZone === "belly";
    const isPetKneading =
      activePetting && rt.pettingDuration > 0.9 && rt.pettingDuration < 2.55 && !isPetCheek && !isPetBelly;
    const isPetFlop = activePetting && rt.pettingDuration >= 2.55 && !isPetBelly;

    const isPostPetShake =
      !rt.isPetting && !rt.isDragging && rt.postPetTimer > 0 && trick === "none" && idleAct === "none";
    const postPetEnv = isPostPetShake
      ? Math.sin((1 - rt.postPetTimer / 0.65) * Math.PI) * (rt.postPetTimer / 0.65)
      : 0;

    const doingBiscuits = isTrickBiscuits || isIdleBiscuits || isPetKneading;
    const activeBiscuitEnv = isTrickBiscuits
      ? Math.sin(trickProg * Math.PI)
      : isIdleBiscuits
        ? Math.sin(idleProg * Math.PI)
        : isPetKneading
          ? Math.min(1, (rt.pettingDuration - 0.9) / 0.35)
          : 0;
    const doingRoll = isTrickRoll || isIdleRoll;
    const activeRollProg = isTrickRoll ? trickProg : isIdleRoll ? idleProg : 0;
    const doingBunt = isTrickBunt || isIdleBunt;
    const activeBuntProg = isTrickBunt ? trickProg : isIdleBunt ? idleProg : 0;
    const isStalking =
      rt.cursorStalkEnergy > 0.35 &&
      !rt.isDragging &&
      !rt.isWalking &&
      !rt.isPetting &&
      trick === "none" &&
      idleAct === "none" &&
      expr !== "sleepy";

    const kFast = Math.min(1, dt * 14);
    const kSmooth = Math.min(1, dt * 8);
    const kSlow = Math.min(1, dt * 5.5);
    const kPosture = Math.min(1, dt * 4.2);

    // Smooth Posture Lifecycle Blending (standing <-> sitting <-> loafing <-> curledSleep)
    const activePostureBlocked =
      rt.isDragging ||
      rt.isWalking ||
      isTrickSpin ||
      isTrickFoxPounce ||
      isTrickFlourish ||
      doingRoll ||
      showWisp ||
      showSpiritBall ||
      isTrickFlutter ||
      isTrickBow ||
      isIdleTaps ||
      isStretchYawn ||
      isStalking ||
      doingBunt;
    const targetSit =
      !activePostureBlocked && (rt.posture === "sitting" || isCatFaceWash || isEarScratch || isTailGroom) ? 1 : 0;
    const targetLoaf =
      !activePostureBlocked && (rt.posture === "loafing" || rt.posture === "curledSleep") ? 1 : 0;
    const targetCurl = !activePostureBlocked && rt.posture === "curledSleep" ? 1 : 0;
    s.smoothSitAmount = THREE.MathUtils.lerp(s.smoothSitAmount, targetSit, kPosture);
    s.smoothLoafAmount = THREE.MathUtils.lerp(s.smoothLoafAmount, targetLoaf, kPosture);
    s.smoothCurlAmount = THREE.MathUtils.lerp(s.smoothCurlAmount, targetCurl, kPosture);

    const wakeEnv = rt.wakeUpTimer > 0 ? Math.sin((rt.wakeUpTimer / 0.85) * Math.PI) : 0;
    const startleEnv = rt.startleTimer > 0 ? Math.sin((rt.startleTimer / 0.45) * Math.PI) : 0;

    // 0. Celestial Ice-Butterfly Wisp flight trajectory
    let wispX = 0;
    let wispY = 0.6;
    if (wispGroupRef.current) {
      wispGroupRef.current.visible = showWisp;
      if (showWisp) {
        const p = activeWispProg;
        wispX = Math.sin(p * Math.PI * 3.4) * 0.34;
        wispY = 0.56 + Math.cos(p * Math.PI * 5.2) * 0.14 + (p > 0.72 ? (p - 0.72) * 0.6 : 0);
        const wispZ = 0.54 + Math.sin(p * Math.PI * 2) * 0.1;
        const wispScale = p < 0.15 ? p / 0.15 : p > 0.8 ? Math.max(0.01, 1 - (p - 0.8) / 0.2) : 1.0;
        wispGroupRef.current.position.set(wispX, wispY, wispZ);
        wispGroupRef.current.rotation.y = Math.cos(p * Math.PI * 3.4) * 0.5;
        wispGroupRef.current.scale.setScalar(wispScale);
        const flapBfly = 0.25 + Math.sin(t * 28) * 0.75;
        if (wispLeftWingRef.current) wispLeftWingRef.current.rotation.y = -flapBfly;
        if (wispRightWingRef.current) wispRightWingRef.current.rotation.y = flapBfly;
      }
    }

    // 0b. Light-Spirit Ball-of-Wool Play Trajectory
    let ballX = 0;
    let ballY = 0.1;
    let ballSpinImpulse = 0;
    if (spiritOrbGroupRef.current) {
      spiritOrbGroupRef.current.visible = showSpiritBall;
      if (showSpiritBall) {
        const p = spiritBallProg;
        let ballZ = 0.48;
        let bounceSquash = 0;
        if (p < 0.24) {
          const p1 = p / 0.24;
          const pokeMove = THREE.MathUtils.smoothstep(p1, 0.58, 1.0);
          ballX = -0.17 + pokeMove * 0.19;
          ballY = 0.085 + Math.sin(p1 * Math.PI * 2) * 0.014;
          ballZ = 0.45 + pokeMove * 0.04;
          ballSpinImpulse = pokeMove * 2.2;
        } else if (p < 0.64) {
          const p2 = (p - 0.24) / 0.4;
          ballX = Math.sin(p2 * Math.PI * 2.0 + 0.15) * 0.25;
          const hop = Math.abs(Math.sin(p2 * Math.PI * 4));
          ballY = 0.085 + hop * 0.072;
          bounceSquash = Math.max(0, 1 - hop * 4.5) * 0.14;
          ballZ = 0.48 + Math.cos(p2 * Math.PI * 2.0) * 0.055;
          ballSpinImpulse = 3.2 + Math.abs(Math.cos(p2 * Math.PI * 2.0)) * 4.5;
        } else if (p < 0.72) {
          ballX = 0.16;
          ballY = 0.085;
          ballZ = 0.48;
          ballSpinImpulse = 0.8;
        } else {
          const p3 = (p - 0.72) / 0.28;
          const pullIn = Math.min(1, p3 * 2.2);
          ballX = THREE.MathUtils.lerp(0.16, 0.0, pullIn);
          ballY = 0.13 + Math.sin(p3 * Math.PI) * 0.04;
          ballZ = THREE.MathUtils.lerp(0.48, 0.31, pullIn);
          ballSpinImpulse = 2.0 + Math.sin(t * 20) * 1.1;
        }
        const ballVelX = dt > 0 ? (ballX - s.prevBallX) / dt : 0;
        s.prevBallX = ballX;
        const orbScale =
          p < 0.08 ? p / 0.08 : p > 0.9 ? Math.max(0.01, (1 - p) / 0.1) : 1.0;
        spiritOrbGroupRef.current.position.set(ballX, ballY, ballZ);
        spiritOrbGroupRef.current.rotation.z -= ballVelX * dt * 6.5;
        spiritOrbGroupRef.current.scale.set(
          orbScale * (1 + bounceSquash),
          orbScale * (1 - bounceSquash * 0.85),
          orbScale * (1 + bounceSquash)
        );

        const ringSpin = t * 2.2 + ballSpinImpulse * 0.45;
        if (spiritWoolRingOuterRef.current) {
          spiritWoolRingOuterRef.current.rotation.x = ringSpin;
          spiritWoolRingOuterRef.current.rotation.y = ringSpin * 0.65;
        }
        if (spiritWoolRingInnerRef.current) {
          spiritWoolRingInnerRef.current.rotation.y = -ringSpin * 0.85;
          spiritWoolRingInnerRef.current.rotation.z = ringSpin * 0.55;
        }
        for (let wIdx = 0; wIdx < SPIRIT_BALL_WISP_PHASES.length; wIdx++) {
          const wMesh = spiritOrbWispRefs.current[wIdx];
          if (wMesh) {
            const wa = t * 3.4 + SPIRIT_BALL_WISP_PHASES[wIdx];
            const wr = 0.095 + Math.sin(t * 4.2 + wIdx) * 0.012;
            wMesh.position.set(Math.cos(wa) * wr, Math.sin(wa * 1.3) * 0.05, Math.sin(wa) * wr);
          }
        }
      } else {
        s.prevBallX = 0;
      }
    }

    // Featured ambient light spirit (#0) path — target for lazySwat, sniffInspect, foxPounce, & nap lantern
    const m0 = SPIRIT_MOTE_SPECS[0];
    const m0BaseAng = t * m0.speed + m0.phase;
    const rawM0X = Math.cos(m0BaseAng) * m0.radius;
    const rawM0Y = m0.yBase + Math.sin(t * 1.4 + m0.phase) * m0.bobAmp;
    const rawM0Z = Math.sin(m0BaseAng) * m0.radius;
    const m0IdleX = THREE.MathUtils.lerp(rawM0X, 0.24, s.smoothCurlAmount);
    const m0IdleY = THREE.MathUtils.lerp(rawM0Y, 0.32 + Math.sin(t * 1.4) * 0.03, s.smoothCurlAmount);
    const m0IdleZ = THREE.MathUtils.lerp(rawM0Z, 0.32, s.smoothCurlAmount);

    let swatMoteX = m0IdleX;
    let swatMoteY = m0IdleY;
    let swatMoteZ = m0IdleZ;
    if (isLazySwat) {
      const sp = idleProg;
      const arcSwat = Math.max(0, Math.sin(Math.max(0, (sp - 0.44) / 0.56) * Math.PI));
      swatMoteX = THREE.MathUtils.lerp(0.28, 0.14, Math.min(1, sp * 1.9)) + arcSwat * 0.34;
      swatMoteY = 0.28 + Math.sin(sp * Math.PI * 2) * 0.05 + arcSwat * 0.14;
      swatMoteZ = THREE.MathUtils.lerp(0.56, 0.44, Math.min(1, sp * 1.8)) + arcSwat * 0.18;
    } else if (isSniffInspect) {
      const sp = idleProg;
      const sniffBreathBob = Math.max(0, Math.sin(sp * Math.PI * 5)) * 0.035;
      swatMoteX = 0.03 + Math.sin(sp * Math.PI * 2) * 0.035;
      swatMoteY = 0.34 + Math.cos(sp * Math.PI * 3) * 0.02;
      swatMoteZ = 0.55 + sniffBreathBob;
    } else if (isTrickFoxPounce) {
      // Mote hovers enticingly low in front of Azurite, then pops away at impact!
      const sp = trickProg;
      if (sp < 0.65) {
        swatMoteX = Math.sin(sp * Math.PI * 2) * 0.04;
        swatMoteY = 0.12 + Math.sin(t * 7) * 0.02;
        swatMoteZ = 0.58;
      } else {
        const scurry = (sp - 0.65) / 0.35;
        swatMoteX = scurry * 0.42;
        swatMoteY = 0.12 + Math.sin(scurry * Math.PI) * 0.25;
        swatMoteZ = 0.58 + scurry * 0.2;
      }
    }

    // Smooth body yaw + turn anticipation + motion velocity banking & spring drag pendulum
    const prevSmoothYaw = s.smoothYaw;
    s.smoothYaw = dampAngle(s.smoothYaw, rt.facingYaw, rt.isWalking ? 8.0 : 6.5, dt);
    let yawDiff = rt.facingYaw - prevSmoothYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const turnRate = rt.isWalking ? THREE.MathUtils.clamp(yawDiff * 2.2, -0.28, 0.28) : 0;

    const swingZ = stepSpring(
      s.dragSwingZSpring,
      rt.isDragging ? THREE.MathUtils.clamp(-rt.dragAccelX * 0.26 - rt.lateralVelX * 0.16, -0.34, 0.34) : 0,
      110,
      11,
      dt
    );
    const swingX = stepSpring(
      s.dragSwingXSpring,
      rt.isDragging ? THREE.MathUtils.clamp(rt.dragAccelY * 0.24 + rt.lateralVelY * 0.15, -0.28, 0.28) : 0,
      110,
      11,
      dt
    );

    const targetBankRoll = rt.isDragging
      ? swingZ
      : rt.isWalking
        ? THREE.MathUtils.clamp(-rt.lateralVelX * 0.16, -0.16, 0.16)
        : 0;
    const targetInertiaPitch = rt.isDragging ? swingX : 0;
    const targetInertiaYaw = rt.isDragging ? THREE.MathUtils.clamp(rt.lateralVelX * 0.22, -0.26, 0.26) : 0;
    s.smoothBankRoll = THREE.MathUtils.lerp(s.smoothBankRoll, targetBankRoll, kFast);
    s.smoothInertiaPitch = THREE.MathUtils.lerp(s.smoothInertiaPitch, targetInertiaPitch, kFast);
    s.smoothInertiaYaw = THREE.MathUtils.lerp(s.smoothInertiaYaw, targetInertiaYaw, kSmooth);

    // 1. Damped Root Transform, Spring Squash-Stretch & Continuous 4-Beat Gait Phase
    const gaitFreq = rt.isWalking ? 6.8 + rt.moveSpeed * 3.6 : 0;
    if (rt.isWalking) {
      s.gaitPhase += dt * gaitFreq;
    }
    const gaitPhase = s.gaitPhase;
    let gaitYOffset = 0;

    let yOffset = 0;
    let xOffset = 0;
    let zOffset = 0;
    let spinAngle = 0;
    let tiltX = 0;
    let tiltZ = 0;
    let scaleYTarget = 1;
    let scaleXZTarget = 1;

    if (rt.isDragging) {
      yOffset = 0.055 + Math.sin(t * 7.2) * 0.022;
      tiltZ = s.smoothBankRoll + Math.sin(t * 5.2) * 0.04;
      tiltX = s.smoothInertiaPitch + 0.09;
    } else if (isTrickFlourish) {
      // Aurora Lotus Flourish: levitating hover + graceful 360 twirl
      const p = trickProg;
      const liftEnv = Math.sin(p * Math.PI);
      yOffset = 0.28 * liftEnv + Math.sin(t * 8) * 0.02 * liftEnv;
      spinAngle = THREE.MathUtils.smoothstep(p, 0.08, 0.9) * Math.PI * 2;
      tiltX = -0.1 * liftEnv;
      scaleYTarget = 1 + 0.05 * liftEnv;
      scaleXZTarget = 1 - 0.02 * liftEnv;
    } else if (isTrickFoxPounce) {
      // Authentic Arctic Fox Snow-Dive Pounce!
      const p = trickProg;
      if (p < 0.34) {
        // Phase 1: low stalk crouch + rapid butt-wiggle
        const env = Math.sin((p / 0.34) * Math.PI);
        yOffset = -0.055 * env;
        tiltX = 0.14 * env;
        scaleYTarget = 1 - 0.1 * env;
        scaleXZTarget = 1 + 0.06 * env;
      } else if (p < 0.66) {
        // Phase 2: high parabolic leap & nose-first dive!
        const lp = (p - 0.34) / 0.32;
        const arc = Math.sin(lp * Math.PI);
        yOffset = arc * 0.44;
        zOffset = THREE.MathUtils.smoothstep(lp, 0, 0.85) * 0.22;
        tiltX = lp < 0.45 ? -0.34 * (lp / 0.45) : THREE.MathUtils.lerp(-0.34, 0.56, (lp - 0.45) / 0.55);
        scaleYTarget = 1 + arc * 0.1;
        scaleXZTarget = 1 - arc * 0.05;
      } else if (p < 0.82) {
        // Phase 3: cute muffled land into front paws
        const lp = (p - 0.66) / 0.16;
        const sq = Math.sin(lp * Math.PI);
        yOffset = -0.06 * sq;
        zOffset = (1 - lp) * 0.22;
        tiltX = 0.24 * sq;
        scaleYTarget = 1 - 0.16 * sq;
        scaleXZTarget = 1 + 0.1 * sq;
      } else {
        // Phase 4: proud head-lift settle
        const lp = (p - 0.82) / 0.18;
        yOffset = Math.sin(lp * Math.PI) * 0.03;
      }
    } else if (isTrickBoop) {
      // Surprised tiny hop recoil + sneeze shake!
      const p = trickProg;
      if (p < 0.32) {
        const rec = Math.sin((p / 0.32) * Math.PI);
        yOffset = 0.08 * rec;
        zOffset = -0.09 * rec;
        tiltX = -0.22 * rec;
        scaleYTarget = 1 + 0.08 * rec;
        scaleXZTarget = 1 - 0.05 * rec;
      } else {
        const settle = 1 - (p - 0.32) / 0.68;
        tiltZ = Math.sin(t * 42) * 0.08 * settle;
      }
    } else if (isTrickSpin) {
      if (trickProg < 0.18) {
        const p = trickProg / 0.18;
        const crouch = Math.sin(p * Math.PI);
        yOffset = -0.07 * crouch;
        tiltX = 0.14 * crouch;
        scaleYTarget = 1 - 0.12 * crouch;
        scaleXZTarget = 1 + 0.07 * crouch;
      } else if (trickProg < 0.84) {
        const p = (trickProg - 0.18) / 0.66;
        yOffset = Math.sin(p * Math.PI) * 0.42;
        spinAngle = THREE.MathUtils.smoothstep(p, 0, 1) * Math.PI * 2;
        tiltX = Math.sin(p * Math.PI) * 0.22;
        scaleYTarget = 1 + Math.sin(p * Math.PI) * 0.06;
        scaleXZTarget = 1 - Math.sin(p * Math.PI) * 0.03;
      } else {
        const p = (trickProg - 0.84) / 0.16;
        const land = Math.sin(p * Math.PI);
        yOffset = -0.05 * land;
        scaleYTarget = 1 - 0.13 * land;
        scaleXZTarget = 1 + 0.08 * land;
      }
    } else if (doingRoll) {
      const rollEnv = THREE.MathUtils.smoothstep(Math.sin(activeRollProg * Math.PI), 0, 0.85);
      const bellyTickleBounce = isPetBelly ? Math.sin(t * 16) * 0.03 : 0;
      yOffset = 0.24 * rollEnv + bellyTickleBounce;
      xOffset = Math.sin(t * 3.5) * 0.05 * rollEnv;
      tiltZ = 2.45 * rollEnv + Math.sin(t * (isPetBelly ? 14 : 6)) * 0.12 * rollEnv;
      tiltX = -0.25 * rollEnv;
      spinAngle = 0.35 * rollEnv;
    } else if (showSpiritBall) {
      const p = spiritBallProg;
      if (p < 0.24) {
        const env = Math.sin((p / 0.24) * Math.PI);
        yOffset = -0.025 * env;
        tiltX = 0.08 * env;
        scaleYTarget = 1 - 0.05 * env;
      } else if (p < 0.64) {
        const p2 = (p - 0.24) / 0.4;
        yOffset = Math.abs(Math.sin(p2 * Math.PI * 4)) * 0.024;
        tiltZ = -Math.sin(p2 * Math.PI * 2.0) * 0.075;
      } else if (p < 0.72) {
        const pw = (p - 0.64) / 0.08;
        const crouch = Math.sin(pw * Math.PI);
        yOffset = -0.05 * crouch;
        tiltX = 0.12 * crouch;
        scaleYTarget = 1 - 0.08 * crouch;
      } else {
        const p3 = (p - 0.72) / 0.28;
        if (p3 < 0.36) {
          const hop = Math.sin((p3 / 0.36) * Math.PI);
          yOffset = hop * 0.14;
          zOffset = hop * 0.07;
          tiltX = 0.1 * hop;
        } else {
          const hug = Math.sin(((p3 - 0.36) / 0.64) * Math.PI);
          yOffset = -0.03 * hug;
          tiltX = -0.22 * hug;
          scaleYTarget = 1 - 0.06 * hug;
          scaleXZTarget = 1 + 0.05 * hug;
        }
      }
    } else if (isLazySwat) {
      const env = Math.sin(idleProg * Math.PI);
      yOffset = -0.018 * env - s.smoothSitAmount * 0.022;
      tiltZ = -0.05 * env;
    } else if (showWisp) {
      const p = activeWispProg;
      if (p < 0.56) {
        const env = Math.sin((p / 0.56) * Math.PI);
        yOffset = -0.055 * env;
        tiltX = 0.12 * env;
        scaleYTarget = 1 - 0.08 * env;
      } else if (p < 0.86) {
        const lp = (p - 0.56) / 0.3;
        const arc = Math.sin(lp * Math.PI);
        yOffset = arc * 0.26;
        zOffset = arc * 0.12;
        tiltX = -0.14 * arc;
      } else {
        const lp = (p - 0.86) / 0.14;
        const sq = Math.sin(lp * Math.PI);
        scaleYTarget = 1 - sq * 0.12;
        scaleXZTarget = 1 + sq * 0.08;
      }
    } else if (doingBunt) {
      const env = Math.sin(activeBuntProg * Math.PI);
      zOffset = 0.16 * env;
      yOffset = 0.04 * env;
      tiltX = 0.12 * env;
    } else if (isPetFlop) {
      const flopBlend = Math.min(1, (rt.pettingDuration - 2.55) / 0.6);
      const sideDir = rt.pointerX >= 0 ? 1 : -1;
      yOffset = -0.045 * flopBlend + Math.sin(t * 4.4) * 0.008;
      tiltZ = (sideDir * 0.18 + Math.sin(t * 3.5) * 0.025) * flopBlend;
      tiltX = -0.04 * flopBlend;
      scaleYTarget = 1 - 0.05 * flopBlend;
      scaleXZTarget = 1 + 0.04 * flopBlend;
    } else if (doingBiscuits) {
      yOffset = -0.028 * activeBiscuitEnv + Math.sin(t * 10) * 0.012 * activeBiscuitEnv - s.smoothSitAmount * 0.018;
      tiltX = 0.07 * activeBiscuitEnv;
    } else if (activePetting) {
      yOffset = -0.015 + Math.sin(t * 4.4) * 0.006 - s.smoothSitAmount * 0.015;
      tiltZ = isPetCheek ? THREE.MathUtils.clamp(rt.pointerX * 0.09, -0.1, 0.1) : 0;
    } else if (isTrickFlutter) {
      const env = Math.sin(trickProg * Math.PI);
      yOffset = (0.18 + Math.sin(t * 9) * 0.05) * env;
      xOffset = Math.sin(t * 4.5) * 0.06 * env;
      tiltX = 0.09 * env;
      tiltZ = -Math.cos(t * 4.5) * 0.08 * env;
    } else if (isTrickBow) {
      const env = Math.sin(trickProg * Math.PI);
      yOffset = Math.abs(Math.sin(t * 6.5)) * 0.03;
      tiltX = 0.14 * env;
    } else if (isIdleTaps) {
      const env = Math.sin(idleProg * Math.PI);
      yOffset = Math.abs(Math.sin(t * 17)) * 0.055 * env;
      tiltZ = Math.sin(t * 8.5) * 0.07 * env;
    } else if (isStretchYawn) {
      const env = Math.sin(idleProg * Math.PI);
      yOffset = -0.04 * env;
      scaleYTarget = 1 - 0.04 * env;
    } else if (isTailPlay) {
      const env = Math.sin(idleProg * Math.PI);
      spinAngle = -0.35 * env;
      yOffset = -s.smoothSitAmount * 0.022;
      tiltZ = Math.sin(t * 10) * 0.06 * env;
    } else if (isTailGroom) {
      const env = Math.sin(idleProg * Math.PI);
      yOffset = -0.024 * env - s.smoothSitAmount * 0.02;
      tiltZ = 0.09 * env;
    } else if (isEarScratch) {
      const env = Math.sin(idleProg * Math.PI);
      yOffset = -0.025 * env - s.smoothSitAmount * 0.02;
      tiltZ = -0.1 * env;
    } else if (isSniffInspect) {
      const env = Math.sin(idleProg * Math.PI);
      zOffset = 0.055 * env;
      yOffset = -0.015 * env - s.smoothSitAmount * 0.02;
      tiltX = 0.06 * env;
    } else if (isStalking) {
      yOffset = -0.048;
      tiltX = 0.11;
      scaleYTarget = 0.93;
      scaleXZTarget = 1.05;
    } else if (isTrickFlare) {
      const env = Math.sin(trickProg * Math.PI);
      yOffset = 0.11 * env + Math.sin(t * 5) * 0.02;
      tiltX = -0.08 * env;
    } else if (rt.isWalking) {
      gaitYOffset = Math.abs(Math.sin(gaitPhase * 2)) * 0.036 * (0.4 + rt.moveSpeed * 0.6);
      yOffset = gaitYOffset;
      tiltZ = s.smoothBankRoll;
    } else if (startleEnv > 0.05) {
      yOffset = startleEnv * 0.05;
      tiltX = -0.08 * startleEnv;
      scaleYTarget = 1 + 0.06 * startleEnv;
      scaleXZTarget = 1 - 0.04 * startleEnv;
    } else if (expr === "surprised") {
      yOffset = Math.abs(Math.sin(t * 10)) * 0.07;
      tiltX = -0.08;
    } else {
      const restAtten = 1 - s.smoothLoafAmount * 0.72;
      yOffset =
        Math.sin(t * 1.85) * 0.01 * restAtten +
        rt.scrollImpulse * 0.032 * restAtten -
        s.smoothSitAmount * 0.022 -
        s.smoothLoafAmount * 0.055 +
        wakeEnv * 0.025;
      tiltX =
        s.smoothLoafAmount * 0.05 +
        rt.cursorProximity * 0.03 * (1 - s.smoothLoafAmount) -
        wakeEnv * 0.06;
      tiltZ = Math.sin(t * 0.72) * 0.012 * restAtten;
    }

    if (rt.landingTimer > 0) {
      const lp = 1 - rt.landingTimer / 0.5;
      const bounce = Math.sin(lp * Math.PI * 2) * (1 - lp) * rt.landingStrength;
      scaleYTarget *= 1 - bounce * 0.15;
      scaleXZTarget *= 1 + bounce * 0.1;
      yOffset -= Math.max(0, bounce) * 0.042;
    }

    const springY = stepSpring(s.rootYSpring, yOffset, 175, 16, dt);
    const springScaleY = stepSpring(s.scaleYSpring, scaleYTarget, 195, 15, dt);
    const springScaleXZ = stepSpring(s.scaleXZSpring, scaleXZTarget, 195, 15, dt);

    if (rootRef.current) {
      const kRoot = Math.min(1, dt * 13);
      s.smoothRootX = THREE.MathUtils.lerp(s.smoothRootX, xOffset, kRoot);
      s.smoothRootY = -0.26 + springY;
      s.smoothRootZ = THREE.MathUtils.lerp(s.smoothRootZ, zOffset, kRoot);
      s.smoothSpinAngle = THREE.MathUtils.lerp(s.smoothSpinAngle, spinAngle, kRoot);
      s.smoothTiltX = THREE.MathUtils.lerp(s.smoothTiltX, tiltX, kRoot);
      s.smoothTiltZ = THREE.MathUtils.lerp(s.smoothTiltZ, tiltZ, kRoot);
      s.smoothScaleY = 0.85 * Math.max(0.7, springScaleY);
      s.smoothScaleXZ = 0.85 * Math.max(0.75, springScaleXZ);

      rootRef.current.position.set(s.smoothRootX, s.smoothRootY, s.smoothRootZ);
      rootRef.current.rotation.y = s.smoothYaw + s.smoothSpinAngle + s.smoothInertiaYaw * 0.45;
      rootRef.current.rotation.x = s.smoothTiltX;
      rootRef.current.rotation.z = s.smoothTiltZ;
      rootRef.current.scale.set(s.smoothScaleXZ, s.smoothScaleY, s.smoothScaleXZ);
    }

    // Dynamic ground contact shadow scaled inversely with elevation
    if (contactShadowRef.current) {
      const elev = Math.max(0, s.smoothRootY + 0.26);
      const shadowScale = Math.max(0.45, 1 - elev * 0.85) * (1 + s.smoothLoafAmount * 0.14);
      contactShadowRef.current.scale.set(shadowScale * 1.15, shadowScale * 0.92, 1);
      contactShadowRef.current.position.x = s.smoothRootX;
      contactShadowRef.current.position.z = s.smoothRootZ - 0.04;
      if (mats) {
        mats.contactShadowMat.opacity = rt.isDragging ? 0.18 : Math.max(0.18, 0.72 - elev * 1.15);
      }
    }

    // 2. Articulated 2-Segment Cat Spine + Seamless Waist Bridge
    const breathFreq =
      s.smoothLoafAmount > 0.45 || expr === "sleepy"
        ? 1.35
        : activePetting || doingBiscuits
          ? 4.0
          : isStretchYawn
            ? 2.0
            : 2.45;
    s.breathPhase += dt * breathFreq;
    const breathAmp =
      s.smoothLoafAmount > 0.45 || expr === "sleepy"
        ? 0.022
        : activePetting || doingBiscuits
          ? 0.02
          : isStretchYawn
            ? 0.036
            : 0.013;
    const breathChest = Math.sin(s.breathPhase) * breathAmp;
    const breathPelvis = Math.sin(s.breathPhase - 0.55) * breathAmp * 0.78;
    const purrScale = activePetting ? 0.55 + rt.petStrokeSpeed * 0.45 + rt.affection * 0.25 : doingBiscuits ? 0.65 : 0;
    const purrVib = purrScale > 0 ? Math.sin(t * 46) * 0.0045 * purrScale : 0;

    let chestPitch = -s.smoothSitAmount * 0.14 + s.smoothLoafAmount * 0.1;
    let chestYaw = s.smoothHeadYaw * 0.22;
    let chestRoll = s.smoothHeadRoll * 0.16;
    let chestY = s.smoothSitAmount * 0.022 - s.smoothLoafAmount * 0.012;
    let pelvisPitch = -s.smoothSitAmount * 0.34 - s.smoothLoafAmount * 0.1;
    let pelvisYaw = 0;
    let pelvisRoll = 0;
    let pelvisY = -s.smoothSitAmount * 0.072 - s.smoothLoafAmount * 0.02;

    if (isStretchYawn) {
      if (idleProg < 0.48) {
        const p = Math.sin((idleProg / 0.48) * Math.PI);
        chestPitch = 0.34 * p;
        chestY = -0.04 * p;
        pelvisPitch = -0.26 * p;
        pelvisY = 0.04 * p;
      } else {
        const p = Math.sin(((idleProg - 0.48) / 0.52) * Math.PI);
        chestPitch = -0.26 * p;
        chestY = 0.035 * p;
        pelvisPitch = 0.36 * p;
        pelvisY = 0.045 * p;
      }
    } else if (isTrickFoxPounce && trickProg < 0.34) {
      const env = Math.sin((trickProg / 0.34) * Math.PI);
      chestPitch = 0.26 * env;
      chestY = -0.025 * env;
      pelvisPitch = -0.18 * env;
      pelvisYaw = Math.sin(t * 25) * 0.26 * env;
      pelvisRoll = Math.sin(t * 25) * 0.15 * env;
    } else if (showSpiritBall) {
      const p = spiritBallProg;
      if (p < 0.24) {
        const env = Math.sin((p / 0.24) * Math.PI);
        chestPitch = 0.24 * env;
        chestY = -0.025 * env;
        pelvisPitch = -0.1 * env;
      } else if (p < 0.64) {
        const p2 = (p - 0.24) / 0.4;
        chestYaw = Math.sin(p2 * Math.PI * 2.0) * 0.22;
        pelvisYaw = -Math.sin(p2 * Math.PI * 2.0) * 0.1;
        chestPitch = 0.1;
      } else if (p < 0.72) {
        const pw = (p - 0.64) / 0.08;
        const env = Math.sin(pw * Math.PI);
        chestPitch = 0.22 * env;
        chestY = -0.02 * env;
        pelvisPitch = -0.16 * env;
        pelvisYaw = Math.sin(t * 24) * 0.22 * env;
        pelvisRoll = Math.sin(t * 24) * 0.12 * env;
      } else {
        const p3 = (p - 0.72) / 0.28;
        const hug = Math.sin(p3 * Math.PI);
        chestPitch = 0.14 * hug;
        pelvisPitch = -0.18 * hug;
      }
    } else if (isLazySwat) {
      const env = Math.sin(idleProg * Math.PI);
      chestYaw += -0.12 * env;
      chestRoll += -0.05 * env;
    } else if (isSniffInspect) {
      const env = Math.sin(idleProg * Math.PI);
      chestPitch += 0.18 * env;
      chestY -= 0.015 * env;
    } else if (isTailGroom) {
      const env = Math.sin(idleProg * Math.PI);
      chestYaw += -0.28 * env;
      chestPitch += 0.22 * env;
      chestRoll += -0.1 * env;
    } else if (isEarScratch) {
      const env = Math.sin(idleProg * Math.PI);
      chestRoll += -0.1 * env;
      pelvisRoll += 0.08 * env;
    } else if (showWisp && activeWispProg < 0.56) {
      const env = Math.sin((activeWispProg / 0.56) * Math.PI);
      chestPitch = 0.24 * env;
      chestY = -0.025 * env;
      pelvisPitch = -0.18 * env;
      pelvisYaw = Math.sin(t * 22) * 0.24 * env;
      pelvisRoll = Math.sin(t * 22) * 0.14 * env;
    } else if (isPetCrown) {
      chestPitch = 0.14;
      chestY = -0.02;
      pelvisPitch = -0.22;
      pelvisY = 0.06;
    } else if (isPetChin) {
      chestPitch = -0.12;
      chestY = 0.015;
    } else if (doingBiscuits) {
      chestPitch += 0.15 * activeBiscuitEnv;
      chestYaw += Math.sin(t * 9) * 0.075 * activeBiscuitEnv;
      pelvisPitch += -0.1 * activeBiscuitEnv;
    } else if (isTrickBow) {
      const env = Math.sin(trickProg * Math.PI);
      chestPitch = 0.28 * env;
      chestY = -0.03 * env;
      pelvisPitch = -0.22 * env;
    } else if (rt.isWalking) {
      const sp = Math.sin(gaitPhase);
      chestYaw = sp * 0.08 + turnRate * 0.65;
      pelvisYaw = -sp * 0.1 - turnRate * 0.55;
      chestRoll = Math.cos(gaitPhase) * 0.045;
      pelvisRoll = -Math.cos(gaitPhase) * 0.055;
    } else if (isPostPetShake) {
      chestRoll += Math.sin(t * 42 - 0.8) * 0.22 * postPetEnv;
      pelvisRoll += Math.sin(t * 42 - 1.6) * 0.16 * postPetEnv;
    }

    if (chestRef.current) {
      chestRef.current.position.y = THREE.MathUtils.lerp(chestRef.current.position.y, 0.36 + chestY, kFast);
      chestRef.current.rotation.x = THREE.MathUtils.lerp(chestRef.current.rotation.x, chestPitch, kFast);
      chestRef.current.rotation.y = THREE.MathUtils.lerp(chestRef.current.rotation.y, chestYaw, kFast);
      chestRef.current.rotation.z = THREE.MathUtils.lerp(chestRef.current.rotation.z, chestRoll, kFast);
      chestRef.current.scale.set(1 + breathChest * 0.5 + purrVib, 1 - breathChest * 0.35, 1 + breathChest * 0.5);
    }
    if (pelvisRef.current) {
      pelvisRef.current.position.y = THREE.MathUtils.lerp(pelvisRef.current.position.y, 0.35 + pelvisY, kFast);
      pelvisRef.current.rotation.x = THREE.MathUtils.lerp(pelvisRef.current.rotation.x, pelvisPitch, kFast);
      pelvisRef.current.rotation.y = THREE.MathUtils.lerp(pelvisRef.current.rotation.y, pelvisYaw, kFast);
      pelvisRef.current.rotation.z = THREE.MathUtils.lerp(pelvisRef.current.rotation.z, pelvisRoll, kFast);
      pelvisRef.current.scale.set(1 + breathPelvis * 0.45, 1 - breathPelvis * 0.35, 1 + breathPelvis * 0.45);
    }
    if (waistBridgeRef.current && chestRef.current && pelvisRef.current) {
      waistBridgeRef.current.position.set(
        0,
        (chestRef.current.position.y + pelvisRef.current.position.y) * 0.5,
        -0.04
      );
      waistBridgeRef.current.rotation.set(
        (chestRef.current.rotation.x + pelvisRef.current.rotation.x) * 0.5,
        (chestRef.current.rotation.y + pelvisRef.current.rotation.y) * 0.5,
        (chestRef.current.rotation.z + pelvisRef.current.rotation.z) * 0.5
      );
      const midBreath = (breathChest + breathPelvis) * 0.5;
      waistBridgeRef.current.scale.set(0.92 + midBreath * 0.4, 0.88 - midBreath * 0.25, 1.16);
    }

    // Spring-driven secondary follow-through on chest mane & cheek ruffs
    const maneTarget =
      -breathChest * 2.2 -
      (springY - yOffset) * 2.4 +
      (rt.isWalking ? -Math.abs(Math.sin(gaitPhase)) * 0.09 : 0) +
      purrVib * 6.5;
    const maneBounce = stepSpring(s.maneSpring, maneTarget, 150, 12, dt);
    const cheekBounce = stepSpring(s.cheekRuffSpring, breathChest * 1.4 + (doingRoll ? 0.14 : 0) + (springY - yOffset) * 1.6, 165, 13, dt);

    if (chestManeRef.current) {
      chestManeRef.current.rotation.x = maneBounce;
      chestManeRef.current.rotation.z = -s.smoothHeadRoll * 0.34;
    }
    if (leftCheekRuffRef.current) {
      leftCheekRuffRef.current.rotation.z = cheekBounce;
    }
    if (rightCheekRuffRef.current) {
      rightCheekRuffRef.current.rotation.z = -cheekBounce;
    }

    // 3. Head tracking, spirit awareness, stabilization, sniff bursts, tail groom & wake-up
    const pointerIdleMs = performance.now() - rt.lastPointerMoveAt;
    const isRestingNap = s.smoothLoafAmount > 0.45 || expr === "sleepy";
    const trackAmbientSpirit =
      pointerIdleMs > 1400 &&
      !activePetting &&
      !rt.isDragging &&
      !rt.isWalking &&
      !showWisp &&
      !showSpiritBall &&
      !isLazySwat &&
      !isSniffInspect &&
      !isEarScratch &&
      !isTailGroom &&
      !isSlowBlink &&
      !isRestingNap;

    if (pointerIdleMs > 1400 && !trackAmbientSpirit && !isRestingNap) {
      s.saccadeTimer -= dt;
      if (s.saccadeTimer <= 0) {
        s.saccadeTimer = 1.8 + Math.random() * 2.4;
        s.saccadeX = (Math.random() - 0.5) * 0.32;
        s.saccadeY = (Math.random() - 0.5) * 0.18;
      }
    } else {
      s.saccadeX = 0;
      s.saccadeY = 0;
    }

    const pointerSteerX = showSpiritBall
      ? ballX * 2.1
      : isLazySwat || isSniffInspect || isTrickFoxPounce
        ? swatMoteX * 1.5
        : showWisp
          ? wispX * 1.45
          : trackAmbientSpirit
            ? m0IdleX * 0.65
            : isRestingNap
              ? 0
              : rt.pointerX;
    const pointerSteerY = showSpiritBall
      ? -(ballY - 0.36) * 1.25
      : isLazySwat || isSniffInspect || isTrickFoxPounce
        ? -(swatMoteY - 0.42) * 1.4
        : showWisp
          ? -(wispY - 0.72) * 1.6
          : trackAmbientSpirit
            ? -(m0IdleY - 0.45) * 0.8
            : isRestingNap
              ? rt.scrollDir * 0.12
              : rt.pointerY + rt.scrollDir * 0.16;

    const rawYaw = THREE.MathUtils.clamp(pointerSteerX * 0.46 + s.saccadeX * 0.3 + rt.lateralVelX * 0.16, -0.52, 0.52);
    const rawPitch = THREE.MathUtils.clamp(-pointerSteerY * 0.26 - s.saccadeY * 0.22, -0.28, 0.28);
    s.smoothHeadYaw = THREE.MathUtils.lerp(s.smoothHeadYaw, rawYaw, kSmooth);
    s.smoothHeadPitch = THREE.MathUtils.lerp(s.smoothHeadPitch, rawPitch, kSmooth);

    let targetRollZ = 0;
    let extraHeadPitch = s.smoothLoafAmount * 0.12 + s.smoothCurlAmount * 0.16 + s.smoothSitAmount * 0.08;
    let extraHeadYaw = s.smoothCurlAmount * 0.26;
    targetRollZ += s.smoothCurlAmount * 0.22;

    if (expr === "curious" && !isRestingNap) {
      targetRollZ += Math.sin(t * 1.2) * 0.055 + (pointerSteerX >= 0 ? -0.075 : 0.075);
    }
    if (expr === "happy" || expr === "bliss") targetRollZ += Math.sin(t * 4.2) * 0.075;
    if (rt.cursorProximity > 0.25 && !activePetting && !isRestingNap) {
      extraHeadPitch -= 0.08 * rt.cursorProximity;
    }
    if (wakeEnv > 0) {
      extraHeadPitch -= 0.14 * wakeEnv;
      targetRollZ += 0.12 * wakeEnv;
    }
    if (isSlowBlink) {
      const env = Math.sin(idleProg * Math.PI);
      targetRollZ += (rt.pointerX >= 0 ? -0.14 : 0.14) * env;
      extraHeadPitch -= 0.05 * env;
    }
    if (isTrickBoop) {
      const p = trickProg;
      if (p < 0.35) {
        const rec = Math.sin((p / 0.35) * Math.PI);
        extraHeadPitch = -0.22 * rec;
      } else {
        const shake = (1 - (p - 0.35) / 0.65);
        targetRollZ = Math.sin(t * 44) * 0.34 * shake;
        extraHeadYaw = Math.cos(t * 44) * 0.22 * shake;
      }
    } else if (isTrickFlourish) {
      const env = Math.sin(trickProg * Math.PI);
      extraHeadPitch = -0.16 * env;
      targetRollZ = Math.sin(t * 4) * 0.1 * env;
    } else if (isTrickFoxPounce) {
      const p = trickProg;
      if (p < 0.34) {
        extraHeadPitch = 0.2;
        targetRollZ = Math.sin(t * 8) * 0.08;
      } else if (p < 0.66) {
        extraHeadPitch = -0.16;
      } else {
        extraHeadPitch = 0.24 * Math.sin(((p - 0.66) / 0.34) * Math.PI);
      }
    }
    if (activePetting) {
      if (isPetChin) {
        extraHeadPitch = -0.28;
        extraHeadYaw = THREE.MathUtils.clamp(rt.pointerX * 0.16, -0.18, 0.18);
        targetRollZ = Math.sin(t * 3.8) * 0.07;
      } else if (isPetCrown) {
        extraHeadPitch = 0.14;
        extraHeadYaw = THREE.MathUtils.clamp(rt.pointerX * 0.12, -0.14, 0.14);
        targetRollZ = THREE.MathUtils.clamp(rt.pointerX * 0.18, -0.2, 0.2);
      } else if (isPetEars) {
        const sideSign = rt.pointerX >= 0 ? 1 : -1;
        targetRollZ = sideSign * 0.24 + Math.sin(t * 5.2) * 0.05;
        extraHeadYaw = sideSign * 0.14;
        extraHeadPitch = 0.05;
      } else if (isPetNose) {
        extraHeadPitch = -0.14;
        targetRollZ = Math.sin(t * 9) * 0.06;
      } else if (isPetCheek) {
        targetRollZ = THREE.MathUtils.clamp(rt.pointerX * 0.36, -0.36, 0.36) + Math.sin(t * 6.5) * 0.05;
        extraHeadYaw = THREE.MathUtils.clamp(rt.pointerX * 0.24, -0.26, 0.26);
        extraHeadPitch = -0.06;
      } else if (isPetFlop) {
        targetRollZ = (rt.pointerX >= 0 ? 0.28 : -0.28) + Math.sin(t * 3.2) * 0.04;
        extraHeadPitch = 0.06;
      } else {
        targetRollZ = THREE.MathUtils.clamp(rt.pointerX * 0.22, -0.24, 0.24) + Math.sin(t * 5) * 0.04;
        extraHeadYaw = THREE.MathUtils.clamp(rt.pointerX * 0.14, -0.18, 0.18);
        extraHeadPitch = -0.08;
      }
    }
    if (isPostPetShake) {
      targetRollZ = Math.sin(t * 42) * 0.42 * postPetEnv;
      extraHeadYaw = Math.cos(t * 42) * 0.26 * postPetEnv;
    }
    if (doingBunt) {
      const env = Math.sin(activeBuntProg * Math.PI);
      const rub = Math.sin(activeBuntProg * Math.PI * 2.4);
      targetRollZ = rub * 0.34 * env;
      extraHeadYaw = -rub * 0.28 * env;
      extraHeadPitch = -0.1 * env;
    }
    if (doingRoll) {
      const env = Math.sin(activeRollProg * Math.PI);
      targetRollZ = -0.35 * env;
      extraHeadPitch = -0.22 * env;
      extraHeadYaw = Math.sin(t * (isPetBelly ? 12 : 4)) * 0.2 * env;
    }
    if (showSpiritBall) {
      if (spiritBallProg < 0.24) {
        extraHeadPitch = 0.24;
        targetRollZ = -0.16;
      } else if (spiritBallProg < 0.72) {
        targetRollZ = -ballX * 0.65;
        extraHeadPitch = 0.12;
      } else {
        extraHeadPitch = 0.18;
        targetRollZ = Math.sin(t * 16) * 0.08;
      }
    }
    if (isLazySwat) {
      const env = Math.sin(idleProg * Math.PI);
      targetRollZ = -0.16 * env;
      extraHeadPitch = 0.06 * env;
    }
    if (isSniffInspect) {
      const env = Math.sin(idleProg * Math.PI);
      extraHeadPitch = 0.18 * env;
      targetRollZ = Math.sin(idleProg * Math.PI * 2.5) * 0.12 * env;
    }
    if (isTailGroom) {
      const env = Math.sin(idleProg * Math.PI);
      const nibble = Math.sin(t * 15) * 0.05;
      extraHeadYaw = -0.46 * env;
      extraHeadPitch = (0.28 + nibble) * env;
      targetRollZ = -0.26 * env;
    }
    if (isEarScratch) {
      const env = Math.sin(idleProg * Math.PI);
      const scratchShake = idleProg > 0.8 ? Math.sin(t * 40) * 0.24 * ((1 - idleProg) / 0.2) : 0;
      targetRollZ = (idleProg > 0.8 ? scratchShake : 0.38 * env) + Math.sin(t * 36) * 0.04 * env;
      extraHeadYaw = -0.22 * env;
      extraHeadPitch = 0.15 * env;
    }
    if (doingBiscuits && !activePetting) {
      targetRollZ = Math.sin(t * 4.5) * 0.12 * activeBiscuitEnv;
      extraHeadPitch = 0.14 * activeBiscuitEnv;
    }
    if (expr === "playful" && !showSpiritBall) targetRollZ = -0.15;
    if (expr === "surprised") extraHeadPitch = -0.14;
    if (isTailPlay) {
      const env = Math.sin(idleProg * Math.PI);
      extraHeadYaw = -0.42 * env;
      extraHeadPitch = 0.14 * env;
      targetRollZ = -0.2 * env;
    }
    if (isStretchYawn) {
      const env = Math.sin(idleProg * Math.PI);
      extraHeadPitch = idleProg > 0.45 ? -0.32 * env : -0.18 * env;
      targetRollZ = 0.08 * Math.sin(t * 3) * env;
    }
    if (isIdleTaps) {
      targetRollZ = Math.sin(t * 12) * 0.14 * Math.sin(idleProg * Math.PI);
    }
    if (isCatFaceWash) {
      const env = Math.sin(idleProg * Math.PI);
      if (idleProg < 0.42) {
        const lickNod = Math.sin((idleProg / 0.42) * Math.PI * 3) * 0.06;
        extraHeadPitch = (0.24 + lickNod) * env;
        extraHeadYaw = 0.22 * env;
        targetRollZ = 0.16 * env;
      } else {
        const wipe = Math.sin(((idleProg - 0.42) / 0.58) * Math.PI * 4);
        extraHeadPitch = 0.14 * env;
        extraHeadYaw = 0.34 * env;
        targetRollZ = (0.36 + wipe * 0.16) * env;
      }
    }
    s.smoothHeadRoll = THREE.MathUtils.lerp(s.smoothHeadRoll, targetRollZ, isPostPetShake ? kFast : kSmooth);

    if (headRef.current) {
      const targetHeadY =
        0.44 + (rt.isWalking ? -gaitYOffset * 0.55 : isPetChin ? 0.025 : isSniffInspect ? -0.015 : 0);
      const targetHeadZ =
        0.06 +
        (isSniffInspect
          ? 0.038 * Math.sin(idleProg * Math.PI)
          : rt.cursorProximity > 0.25 && !isPetCrown && !isRestingNap
            ? 0.02 * rt.cursorProximity
            : 0);
      headRef.current.position.y = THREE.MathUtils.lerp(headRef.current.position.y, targetHeadY, kFast);
      headRef.current.position.z = THREE.MathUtils.lerp(headRef.current.position.z, targetHeadZ, kFast);
      headRef.current.rotation.y = s.smoothHeadYaw * 0.74 + extraHeadYaw;
      headRef.current.rotation.x = s.smoothHeadPitch + extraHeadPitch;
      headRef.current.rotation.z = s.smoothHeadRoll;
    }

    const inSniffBurst =
      isSniffInspect ||
      isPetNose ||
      (rt.cursorProximity > 0.35 && !activePetting && !isRestingNap) ||
      (showSpiritBall && spiritBallProg < 0.24) ||
      isStalking;
    const sniffCycle = (t * 0.85) % 1;
    const burstMask =
      sniffCycle < 0.45 || (sniffCycle > 0.58 && sniffCycle < 0.85) ? Math.sin(((t * 6.5) % 1) * Math.PI) : 0;
    const sniffPhase = inSniffBurst
      ? Math.sin(t * 28) * 0.006 * burstMask
      : Math.sin(t * 2.2) > 0.78 && !isRestingNap
        ? Math.sin(t * 24) * 0.004
        : 0;
    const boopScrunch = isTrickBoop && trickProg < 0.45 ? Math.sin((trickProg / 0.45) * Math.PI) : 0;

    if (noseRef.current) {
      noseRef.current.position.y = -0.055 + sniffPhase + boopScrunch * 0.012;
      noseRef.current.scale.set(1 + boopScrunch * 0.22, 1 - boopScrunch * 0.22, 1);
    }

    const whiskerQuiver =
      sniffPhase * 12 +
      (isStalking ? Math.sin(t * 36) * 0.05 : activePetting ? Math.sin(t * 38) * 0.02 : 0) +
      boopScrunch * 0.18;
    if (leftWhiskerRef.current) {
      leftWhiskerRef.current.rotation.z = whiskerQuiver;
      leftWhiskerRef.current.rotation.y = -0.45 - (isStalking ? 0.14 : 0);
    }
    if (rightWhiskerRef.current) {
      rightWhiskerRef.current.rotation.z = -whiskerQuiver;
      rightWhiskerRef.current.rotation.y = 0.45 + (isStalking ? 0.14 : 0);
    }

    // 4. Spring-Driven Cat Ears (Airplane Ears, Ear-Scratch Fold, Startle/Dream Flick, Radar Tracking)
    const airplaneEars = showWisp || isStalking || doingBiscuits || doingBunt || isPetCrown || isPetFlop;
    const earBaseAngle = isPetCrown
      ? 0.72
      : isStretchYawn || isTrickBoop
        ? 0.58
        : s.smoothLoafAmount > 0.45
          ? 0.62
          : airplaneEars
            ? 0.62
            : showSpiritBall || isLazySwat || isSniffInspect || isTrickFoxPounce
              ? 0.39
              : isIdleTaps || expr === "surprised" || expr === "excited" || isTrickFlourish
                ? 0.34
                : expr === "happy" || expr === "bliss"
                  ? 0.52
                  : 0.44;
    const earFlattenX = isPetCrown
      ? 0.28
      : s.smoothLoafAmount > 0.45 || isStretchYawn
        ? 0.2
        : activePetting || doingBunt || airplaneEars
          ? 0.18
          : wakeEnv > 0.1 || rt.cursorProximity > 0.25
            ? -0.1 * Math.max(wakeEnv, rt.cursorProximity)
            : showSpiritBall || expr === "surprised" || isSniffInspect
              ? -0.12
              : 0;
    const dreamEarFlick = isDreamTwitch && idleProg > 0.35 && idleProg < 0.65 ? Math.sin(t * 34) * 0.18 : 0;
    const earTwitchL = isPostPetShake
      ? Math.sin(t * 44) * 0.28 * postPetEnv
      : isPetEars && rt.pointerX < 0
        ? Math.sin(t * 14) * 0.16
        : Math.sin(t * 9.5) > 0.94 || rt.scrollImpulse > 0.2 || startleEnv > 0.2
          ? Math.sin(t * 40) * 0.16
          : 0;
    const earTwitchR = isPostPetShake
      ? Math.cos(t * 44) * 0.28 * postPetEnv
      : isPetEars && rt.pointerX >= 0
        ? Math.sin(t * 14) * 0.16
        : Math.cos(t * 8.3) > 0.95 || rt.scrollImpulse > 0.2 || startleEnv > 0.2
          ? Math.cos(t * 40) * 0.14
          : dreamEarFlick;
    const scratchFoldR = isEarScratch && idleProg < 0.8 ? Math.sin((idleProg / 0.8) * Math.PI) : 0;

    const earLSpringAngle = stepSpring(
      s.earLSpring,
      earBaseAngle + earTwitchL - (springY - yOffset) * 1.4,
      190,
      13,
      dt
    );
    const earRSpringAngle = stepSpring(
      s.earRSpring,
      -earBaseAngle - earTwitchR - scratchFoldR * 0.38 + (springY - yOffset) * 1.4,
      190,
      13,
      dt
    );

    if (leftEarRef.current) {
      leftEarRef.current.rotation.z = earLSpringAngle;
      leftEarRef.current.rotation.x = THREE.MathUtils.lerp(
        leftEarRef.current.rotation.x,
        earFlattenX + s.smoothHeadPitch * 0.35,
        kSmooth
      );
      leftEarRef.current.rotation.y = THREE.MathUtils.lerp(
        leftEarRef.current.rotation.y,
        0.14 + Math.max(0, -pointerSteerX) * 0.22,
        kSlow
      );
    }
    if (rightEarRef.current) {
      rightEarRef.current.rotation.z = earRSpringAngle;
      rightEarRef.current.rotation.x = THREE.MathUtils.lerp(
        rightEarRef.current.rotation.x,
        earFlattenX + s.smoothHeadPitch * 0.35 + scratchFoldR * 0.34,
        kSmooth
      );
      rightEarRef.current.rotation.y = THREE.MathUtils.lerp(
        rightEarRef.current.rotation.y,
        -0.14 - Math.max(0, pointerSteerX) * 0.22,
        kSlow
      );
    }

    // 5. Calm Articulated Wing Flight (Continuous Phase Accumulator + Cushion Flutter on Landing + Aurora Flourish)
    const wingSpeed =
      isTrickFlutter || isTrickSpin || isTrickFlourish
        ? 18.5
        : rt.isDragging || rt.landingTimer > 0.15
          ? 12.0
          : isIdleTaps || showWisp || showSpiritBall || expr === "excited"
            ? 8.5
            : activePetting
              ? 5.5
              : s.smoothLoafAmount > 0.45
                ? 1.15
                : 1.95;
    s.wingPhase += dt * wingSpeed;
    const targetWingAmp =
      isTrickFlutter || isTrickSpin || isTrickFlourish
        ? 0.46
        : rt.isDragging || rt.landingTimer > 0.15
          ? 0.26
          : isIdleTaps || showWisp || showSpiritBall || expr === "excited"
            ? 0.2
            : activePetting
              ? 0.14
              : s.smoothLoafAmount > 0.45
                ? 0.025
                : 0.052;
    const targetWingSpread =
      isTrickFlourish
        ? 0.34
        : isTrickFlare || isStretchYawn
          ? 0.18
          : -s.smoothLoafAmount * 0.12 - s.smoothSitAmount * 0.05;
    s.smoothWingAmp = THREE.MathUtils.lerp(s.smoothWingAmp, targetWingAmp, kSmooth);
    s.smoothWingSpread = THREE.MathUtils.lerp(s.smoothWingSpread, targetWingSpread, kSmooth);
    const flap = Math.sin(s.wingPhase) * s.smoothWingAmp;
    if (leftWingRef.current) {
      leftWingRef.current.rotation.y = 0.34 + flap + s.smoothWingSpread;
      leftWingRef.current.rotation.z = 0.04 + flap * 0.24;
      leftWingRef.current.rotation.x = 0.08 + Math.cos(s.wingPhase) * (s.smoothWingAmp * 0.18);
    }
    if (rightWingRef.current) {
      rightWingRef.current.rotation.y = -0.34 - flap - s.smoothWingSpread;
      rightWingRef.current.rotation.z = -0.04 - flap * 0.24;
      rightWingRef.current.rotation.x = 0.08 + Math.cos(s.wingPhase) * (s.smoothWingAmp * 0.18);
    }

    // 6. 3-Joint Articulated Legs & Flexing 4-Toe Cat Paws
    if (
      flLegRef.current &&
      frLegRef.current &&
      blLegRef.current &&
      brLegRef.current &&
      flLowerRef.current &&
      frLowerRef.current &&
      blLowerRef.current &&
      brLowerRef.current &&
      flPawRef.current &&
      frPawRef.current &&
      blPawRef.current &&
      brPawRef.current
    ) {
      let flU = 0,
        flL = 0,
        flP = 0,
        flZ = 0;
      let frU = 0,
        frL = 0,
        frP = 0,
        frZ = 0;
      let blU = -0.14,
        blL = 0.14,
        blP = 0,
        blZ = 0;
      let brU = -0.14,
        brL = 0.14,
        brP = 0,
        brZ = 0;
      let flY = -0.15,
        frY = -0.15,
        blY = -0.14,
        brY = -0.14;
      let pawSplay = 1.0;

      const sitFold = s.smoothSitAmount;
      const loafFold = s.smoothLoafAmount;

      if (rt.isDragging) {
        const sway = Math.sin(t * 8.5) * 0.22;
        const lagX = rt.lateralVelY * 0.32;
        flU = 0.28 + sway + lagX;
        frU = 0.28 - sway + lagX;
        blU = 0.36 - sway * 0.8 + lagX;
        brU = 0.36 + sway * 0.8 + lagX;
        flL = 0.35 + Math.cos(t * 8.5) * 0.18;
        frL = 0.35 - Math.cos(t * 8.5) * 0.18;
        blL = 0.32;
        brL = 0.32;
        flP = 0.35;
        frP = 0.35;
        blP = 0.35;
        brP = 0.35;
      } else if (isTrickFlourish) {
        const env = Math.sin(trickProg * Math.PI);
        flU = -0.35 * env;
        frU = -0.35 * env;
        flL = 0.55 * env;
        frL = 0.55 * env;
        flP = 0.45 * env;
        frP = 0.45 * env;
        blU = 0.22 * env;
        brU = 0.22 * env;
        blL = 0.38 * env;
        brL = 0.38 * env;
        blP = 0.4 * env;
        brP = 0.4 * env;
      } else if (isTrickFoxPounce) {
        const p = trickProg;
        if (p < 0.34) {
          flU = -0.32;
          flL = 0.52;
          frU = -0.32;
          frL = 0.52;
          blU = -0.3;
          blL = 0.42;
          brU = -0.3;
          brL = 0.42;
        } else if (p < 0.66) {
          const lp = (p - 0.34) / 0.32;
          const reach = Math.sin(lp * Math.PI);
          flU = -1.05 * reach;
          frU = -1.05 * reach;
          flL = 0.2 * reach;
          frL = 0.2 * reach;
          flP = 0.3 * reach;
          frP = 0.3 * reach;
          blU = 0.52 * reach;
          brU = 0.52 * reach;
          blL = 0.28 * reach;
          brL = 0.28 * reach;
          pawSplay = 1 + 0.14 * reach;
        } else {
          const lp = (p - 0.66) / 0.34;
          const tuck = Math.sin((1 - lp) * Math.PI * 0.5);
          flU = -0.35 * tuck;
          frU = -0.35 * tuck;
          flL = 0.5 * tuck;
          frL = 0.5 * tuck;
        }
      } else if (isTrickSpin) {
        const tuck = trickProg > 0.18 && trickProg < 0.84 ? Math.sin(((trickProg - 0.18) / 0.66) * Math.PI) : 0;
        flU = -0.35 * tuck;
        frU = -0.35 * tuck;
        blU = -0.4 * tuck;
        brU = -0.4 * tuck;
        flL = 0.85 * tuck;
        frL = 0.85 * tuck;
        blL = 0.75 * tuck;
        brL = 0.75 * tuck;
        flP = 0.55 * tuck;
        frP = 0.55 * tuck;
        blP = 0.5 * tuck;
        brP = 0.5 * tuck;
      } else if (doingRoll) {
        const rollEnv = THREE.MathUtils.smoothstep(Math.sin(activeRollProg * Math.PI), 0, 0.8);
        const kickFreq = isPetBelly ? 16 : 9;
        flU = (-0.75 + Math.sin(t * kickFreq) * 0.15) * rollEnv;
        frU = (-0.75 - Math.sin(t * kickFreq) * 0.15) * rollEnv;
        flL = 1.15 * rollEnv;
        frL = 1.15 * rollEnv;
        flP = 0.75 * rollEnv;
        frP = 0.75 * rollEnv;
        blU = (-0.35 + Math.cos(t * (kickFreq - 2)) * 0.18) * rollEnv;
        brU = (-0.35 - Math.cos(t * (kickFreq - 2)) * 0.18) * rollEnv;
        blL = 0.85 * rollEnv;
        brL = 0.85 * rollEnv;
        blP = 0.55 * rollEnv;
        brP = 0.55 * rollEnv;
        if (isPetBelly) pawSplay = 1.12;
      } else if (showSpiritBall) {
        const p = spiritBallProg;
        if (p < 0.24) {
          const p1 = p / 0.24;
          const poke = p1 > 0.5 ? Math.sin(((p1 - 0.5) / 0.5) * Math.PI) : 0;
          flU = -0.22 - 0.58 * poke;
          flL = 0.25 + 0.35 * poke;
          flP = -0.18 * poke;
          flZ = -0.15 * poke;
          frU = -0.12;
          frL = 0.18;
        } else if (p < 0.64) {
          const p2 = (p - 0.24) / 0.4;
          const batWave = Math.sin(p2 * Math.PI * 2.0 + 0.15);
          const rightBat = Math.max(0, batWave);
          const leftBat = Math.max(0, -batWave);
          flU = -0.22 - 0.74 * leftBat;
          flL = 0.26 + 0.38 * leftBat;
          flP = 0.28 * leftBat;
          flZ = -0.26 * leftBat;
          frU = -0.22 - 0.74 * rightBat;
          frL = 0.26 + 0.38 * rightBat;
          frP = 0.28 * rightBat;
          frZ = 0.26 * rightBat;
        } else if (p < 0.72) {
          flU = -0.28;
          flL = 0.48;
          frU = -0.28;
          frL = 0.48;
        } else {
          const p3 = (p - 0.72) / 0.28;
          const hug = Math.min(1, p3 * 3) * Math.min(1, (1 - p3) * 4.5);
          const kickEnv = p3 > 0.28 ? Math.sin(((p3 - 0.28) / 0.72) * Math.PI) : 0;
          const kick = Math.sin(t * 24) * 0.42 * kickEnv;
          flU = -0.78 * hug;
          flL = 0.78 * hug;
          flP = 0.4 * hug;
          flZ = -0.24 * hug;
          frU = -0.78 * hug;
          frL = 0.78 * hug;
          frP = 0.4 * hug;
          frZ = 0.24 * hug;
          blU = -0.14 - 0.35 * kickEnv + kick;
          brU = -0.14 - 0.35 * kickEnv - kick;
          blL = 0.14 + 0.65 * kickEnv - kick * 0.35;
          brL = 0.14 + 0.65 * kickEnv + kick * 0.35;
        }
      } else if (isLazySwat) {
        const env = Math.sin(idleProg * Math.PI);
        const strike =
          idleProg > 0.28 && idleProg < 0.68 ? Math.sin(((idleProg - 0.28) / 0.4) * Math.PI) : 0;
        flU = 0.06 * sitFold;
        frU = -0.72 * env - 0.34 * strike;
        frL = 0.48 * env + 0.15 * strike;
        frP = 0.28 * env;
        frZ = (0.14 + 0.28 * strike) * env;
        blU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        blL = THREE.MathUtils.lerp(0.14, 1.24, sitFold);
        blP = 0.44 * sitFold;
        blZ = -0.08 * sitFold;
        brU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        brL = THREE.MathUtils.lerp(0.14, 1.24, sitFold);
        brP = 0.44 * sitFold;
        brZ = 0.08 * sitFold;
      } else if (isEarScratch) {
        const env = Math.sin(idleProg * Math.PI);
        const activeScratch = idleProg < 0.8 ? Math.sin((idleProg / 0.8) * Math.PI) : 0;
        flU = 0.06;
        frU = 0.06;
        blU = -0.78;
        blL = 1.22;
        blP = 0.44;
        blZ = -0.08;
        brU = THREE.MathUtils.lerp(-0.78, -1.18, activeScratch * env);
        brL = THREE.MathUtils.lerp(1.22, 0.66 + Math.sin(t * 38) * 0.26, activeScratch);
        brP = 0.4;
        brZ = 0.18 * env;
      } else if (isTailGroom) {
        const env = Math.sin(idleProg * Math.PI);
        flU = -0.34 * env;
        flL = 0.44 * env;
        flP = 0.22 * env;
        frU = 0.06 * sitFold;
        blU = -0.78;
        blL = 1.24;
        blP = 0.44;
        blZ = -0.08;
        brU = -0.78;
        brL = 1.24;
        brP = 0.44;
        brZ = 0.08;
      } else if (isSniffInspect) {
        const env = Math.sin(idleProg * Math.PI);
        flU = 0.1 * env + 0.06 * sitFold;
        frU = 0.1 * env + 0.06 * sitFold;
        blU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        blL = THREE.MathUtils.lerp(0.14, 1.24, sitFold);
        blP = 0.44 * sitFold;
        blZ = -0.08 * sitFold;
        brU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        brL = THREE.MathUtils.lerp(0.14, 1.24, sitFold);
        brP = 0.44 * sitFold;
        brZ = 0.08 * sitFold;
      } else if (isPetFlop) {
        const flopBlend = Math.min(1, (rt.pettingDuration - 2.55) / 0.55);
        flU = -0.5 * flopBlend;
        flL = 0.9 * flopBlend;
        flP = 0.45 * flopBlend;
        frU = -0.46 * flopBlend;
        frL = 0.86 * flopBlend;
        frP = 0.42 * flopBlend;
        blU = -0.14 - 0.32 * flopBlend;
        blL = 0.14 + 0.62 * flopBlend;
        brU = -0.14 - 0.32 * flopBlend;
        brL = 0.14 + 0.62 * flopBlend;
      } else if (doingBiscuits) {
        const pressA = (Math.sin(t * 9.5) * 0.5 + 0.5) * activeBiscuitEnv;
        const pressB = (Math.sin(t * 9.5 + Math.PI) * 0.5 + 0.5) * activeBiscuitEnv;
        flU = -0.48 * pressA - 0.1;
        flL = 0.55 * pressA;
        flP = -0.45 * pressA + 0.35 * (1 - pressA);
        frU = -0.48 * pressB - 0.1;
        frL = 0.55 * pressB;
        frP = -0.45 * pressB + 0.35 * (1 - pressB);
        pawSplay = 1 + 0.12 * Math.max(pressA, pressB);
        blU = THREE.MathUtils.lerp(-0.14, -0.76, sitFold);
        blL = THREE.MathUtils.lerp(0.14, 1.22, sitFold);
        blP = 0.42 * sitFold;
        blZ = -0.08 * sitFold;
        brU = THREE.MathUtils.lerp(-0.14, -0.76, sitFold);
        brL = THREE.MathUtils.lerp(0.14, 1.22, sitFold);
        brP = 0.42 * sitFold;
        brZ = 0.08 * sitFold;
      } else if (isCatFaceWash) {
        const env = Math.sin(idleProg * Math.PI);
        frU = 0.06 * sitFold;
        blU = -0.78;
        blL = 1.24;
        blP = 0.44;
        blZ = -0.08;
        brU = -0.78;
        brL = 1.24;
        brP = 0.44;
        brZ = 0.08;
        if (idleProg < 0.42) {
          const lick = Math.sin((idleProg / 0.42) * Math.PI * 3) * 0.12;
          flU = -0.95 * env;
          flL = (1.18 + lick) * env;
          flP = 0.45 * env;
          flZ = -0.18 * env;
        } else {
          const arc = Math.sin(((idleProg - 0.42) / 0.58) * Math.PI * 4);
          flU = (-1.15 + arc * 0.18) * env;
          flL = (1.3 + arc * 0.16) * env;
          flP = 0.55 * env;
          flZ = (-0.28 + arc * 0.12) * env;
        }
      } else if (showWisp) {
        const p = activeWispProg;
        if (p < 0.56) {
          flU = -0.25;
          flL = 0.45;
          frU = -0.25;
          frL = 0.45;
        } else if (p < 0.86) {
          const bat = Math.sin(((p - 0.56) / 0.3) * Math.PI * 2);
          flU = -0.95 + bat * 0.28;
          flL = 0.45;
          flP = 0.3;
          frU = -0.95 - bat * 0.28;
          frL = 0.45;
          frP = 0.3;
          blU = 0.25;
          brU = 0.25;
        }
      } else if (isIdleTaps) {
        const tapA = Math.max(0, Math.sin(t * 22)) * Math.sin(idleProg * Math.PI);
        const tapB = Math.max(0, Math.sin(t * 22 + Math.PI)) * Math.sin(idleProg * Math.PI);
        flU = -0.58 * tapA;
        flL = 0.82 * tapA;
        flP = 0.35 * tapA;
        frU = -0.58 * tapB;
        frL = 0.82 * tapB;
        frP = 0.35 * tapB;
      } else if (isStretchYawn) {
        const env = Math.sin(idleProg * Math.PI);
        const phaseStretch = idleProg < 0.48 ? Math.sin((idleProg / 0.48) * Math.PI) : 0;
        flU = -0.95 * phaseStretch;
        flL = 0.12 * phaseStretch;
        flP = -0.25 * phaseStretch;
        frU = -0.95 * phaseStretch;
        frL = 0.12 * phaseStretch;
        frP = -0.25 * phaseStretch;
        pawSplay = 1 + 0.14 * phaseStretch;
        blU = 0.32 * env;
        brU = 0.32 * env;
      } else if (isTailPlay) {
        const env = Math.sin(idleProg * Math.PI);
        flU = (-0.75 + Math.sin(t * 14) * 0.3) * env;
        flL = 0.5 * env;
        flZ = -0.35 * env;
        blU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        blL = THREE.MathUtils.lerp(0.14, 1.24, sitFold);
        blP = 0.44 * sitFold;
        blZ = -0.08 * sitFold;
        brU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        brL = THREE.MathUtils.lerp(0.14, 1.24, sitFold);
        brP = 0.44 * sitFold;
        brZ = 0.08 * sitFold;
      } else if (isTrickBow) {
        const env = Math.sin(trickProg * Math.PI);
        flU = -0.35 * env;
        flL = 0.25 * env;
        frU = (-0.95 + Math.sin(t * 14) * 0.25) * env;
        frL = (0.75 + Math.cos(t * 14) * 0.3) * env;
        frP = 0.32 * env;
        frZ = -0.22 * env;
        blU = 0.22 * env;
        brU = 0.22 * env;
      } else if (rt.isWalking) {
        const spdFactor = 0.45 + rt.moveSpeed * 0.55;
        const amp = 0.38 * spdFactor;
        const phFL = gaitPhase;
        const phBR = gaitPhase + Math.PI * 0.5;
        const phFR = gaitPhase + Math.PI;
        const phBL = gaitPhase + Math.PI * 1.5;

        flY = -0.15 + Math.sin(phFL) * 0.016 * spdFactor;
        frY = -0.15 + Math.sin(phFR) * 0.016 * spdFactor;
        blY = -0.14 + Math.sin(phBL) * 0.014 * spdFactor;
        brY = -0.14 + Math.sin(phBR) * 0.014 * spdFactor;

        flU = Math.sin(phFL) * amp;
        flL = Math.max(0, Math.cos(phFL)) * 0.64;
        flP = Math.max(0, -Math.cos(phFL)) * 0.28 - 0.14 * Math.max(0, Math.cos(phFL));

        brU = -0.14 + Math.sin(phBR) * amp * 0.85;
        brL = 0.14 + Math.max(0, -Math.cos(phBR)) * 0.54;
        brP = Math.max(0, Math.cos(phBR)) * 0.24;

        frU = Math.sin(phFR) * amp;
        frL = Math.max(0, Math.cos(phFR)) * 0.64;
        frP = Math.max(0, -Math.cos(phFR)) * 0.28 - 0.14 * Math.max(0, Math.cos(phFR));

        blU = -0.14 + Math.sin(phBL) * amp * 0.85;
        blL = 0.14 + Math.max(0, -Math.cos(phBL)) * 0.54;
        blP = Math.max(0, Math.cos(phBL)) * 0.24;
      } else if (activePetting) {
        flU = 0.06 * sitFold;
        frU = 0.06 * sitFold;
        blU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        blL = THREE.MathUtils.lerp(0.14, 1.24, sitFold);
        blP = 0.44 * sitFold;
        blZ = -0.08 * sitFold;
        brU = THREE.MathUtils.lerp(-0.14, -0.78, sitFold);
        brL =
          THREE.MathUtils.lerp(0.14, 1.24, sitFold) +
          (isPetChin ? Math.max(0, Math.sin(t * 16)) * 0.34 : Math.max(0, Math.sin(t * 10)) * 0.14);
        brP = 0.44 * sitFold;
        brZ = 0.08 * sitFold;
      } else if (expr === "playful") {
        flU = -0.28;
        flL = 0.32;
        frU = -0.22;
        frL = 0.26;
      } else {
        const alertFactor = Math.max(0, 1 - sitFold - loafFold);
        const micro = Math.sin(t * 1.9) * 0.016 * alertFactor;
        const dreamPaddle = isDreamTwitch ? Math.sin(t * 16) * 0.14 * Math.sin(idleProg * Math.PI) : 0;

        flU = micro + 0.07 * sitFold - 0.62 * loafFold + dreamPaddle;
        flL = -0.05 * sitFold + 1.05 * loafFold;
        flP = -0.02 * sitFold + 0.55 * loafFold + dreamPaddle * 0.4;

        frU = -micro + 0.07 * sitFold - 0.62 * loafFold - dreamPaddle * 0.7;
        frL = -0.05 * sitFold + 1.05 * loafFold;
        frP = -0.02 * sitFold + 0.55 * loafFold;

        blU = -0.14 * alertFactor - 0.78 * sitFold - 0.52 * loafFold;
        blL = 0.14 * alertFactor + 1.25 * sitFold + 0.85 * loafFold;
        blP = 0.45 * sitFold + 0.45 * loafFold;
        blZ = -0.08 * sitFold - 0.06 * loafFold;

        brU = -0.14 * alertFactor - 0.78 * sitFold - 0.52 * loafFold;
        brL = 0.14 * alertFactor + 1.25 * sitFold + 0.85 * loafFold;
        brP = 0.45 * sitFold + 0.45 * loafFold;
        brZ = 0.08 * sitFold + 0.06 * loafFold;
      }

      const lk = Math.min(1, dt * 13);
      flLegRef.current.position.y = THREE.MathUtils.lerp(flLegRef.current.position.y, flY, lk);
      frLegRef.current.position.y = THREE.MathUtils.lerp(frLegRef.current.position.y, frY, lk);
      blLegRef.current.position.y = THREE.MathUtils.lerp(blLegRef.current.position.y, blY, lk);
      brLegRef.current.position.y = THREE.MathUtils.lerp(brLegRef.current.position.y, brY, lk);

      flLegRef.current.rotation.x = THREE.MathUtils.lerp(flLegRef.current.rotation.x, flU, lk);
      flLegRef.current.rotation.z = THREE.MathUtils.lerp(flLegRef.current.rotation.z, flZ, lk);
      frLegRef.current.rotation.x = THREE.MathUtils.lerp(frLegRef.current.rotation.x, frU, lk);
      frLegRef.current.rotation.z = THREE.MathUtils.lerp(frLegRef.current.rotation.z, frZ, lk);
      blLegRef.current.rotation.x = THREE.MathUtils.lerp(blLegRef.current.rotation.x, blU, lk);
      blLegRef.current.rotation.z = THREE.MathUtils.lerp(blLegRef.current.rotation.z, blZ, lk);
      brLegRef.current.rotation.x = THREE.MathUtils.lerp(brLegRef.current.rotation.x, brU, lk);
      brLegRef.current.rotation.z = THREE.MathUtils.lerp(brLegRef.current.rotation.z, brZ, lk);

      flLowerRef.current.rotation.x = THREE.MathUtils.lerp(flLowerRef.current.rotation.x, flL, lk);
      frLowerRef.current.rotation.x = THREE.MathUtils.lerp(frLowerRef.current.rotation.x, frL, lk);
      blLowerRef.current.rotation.x = THREE.MathUtils.lerp(blLowerRef.current.rotation.x, blL, lk);
      brLowerRef.current.rotation.x = THREE.MathUtils.lerp(brLowerRef.current.rotation.x, brL, lk);

      flPawRef.current.rotation.x = THREE.MathUtils.lerp(flPawRef.current.rotation.x, flP, lk);
      frPawRef.current.rotation.x = THREE.MathUtils.lerp(frPawRef.current.rotation.x, frP, lk);
      blPawRef.current.rotation.x = THREE.MathUtils.lerp(blPawRef.current.rotation.x, blP, lk);
      brPawRef.current.rotation.x = THREE.MathUtils.lerp(brPawRef.current.rotation.x, brP, lk);

      flPawRef.current.scale.set(pawSplay, 1, pawSplay);
      frPawRef.current.scale.set(pawSplay, 1, pawSplay);
    }

    // 7. Smooth Facial Rig (Natural Double-Blinks, Slow-Blink Affection, Lower-Lid Cheek Push, Slit-to-Round Pupils, Ekekek)
    s.blinkTimer -= dt;
    if (s.blinkTimer < -0.14) {
      if (s.doubleBlinkPending) {
        s.doubleBlinkPending = false;
        s.blinkTimer = 0.14;
      } else {
        s.doubleBlinkPending = Math.sin(t * 11.7) > 0.45;
        s.blinkTimer = 2.6 + (Math.sin(t * 17.3) + 1) * 1.4;
      }
    }
    const wakeBlink = rt.wakeUpTimer > 0.35 && rt.wakeUpTimer < 0.65;
    const isBlinking =
      (s.blinkTimer <= 0 || wakeBlink) &&
      expr !== "happy" &&
      expr !== "bliss" &&
      expr !== "surprised" &&
      !isStretchYawn &&
      !isSlowBlink;

    const yawnSquint = isStretchYawn && idleProg > 0.45 && idleProg < 0.9;
    const scratchSquintR = isEarScratch && idleProg < 0.8;
    const washSquintL = isCatFaceWash && idleProg >= 0.42;
    const groomSquint = isTailGroom && idleProg > 0.18 && idleProg < 0.82;
    const boopSquint = isTrickBoop && trickProg < 0.36;
    const petSquintL = activePetting && rt.pointerX < -0.22;
    const petSquintR = activePetting && rt.pointerX > 0.22;
    const deepPetBliss = activePetting && rt.pettingDuration >= 0.85 && !isPetBelly;
    const lockOpenHunt = showSpiritBall || isLazySwat || isSniffInspect || isTrickFoxPounce;

    const targetOpenL =
      lockOpenHunt
        ? 1
        : deepPetBliss ||
            expr === "bliss" ||
            (expr === "happy" && !activePetting && !isSlowBlink) ||
            (expr === "playful" && !showSpiritBall) ||
            yawnSquint ||
            washSquintL ||
            groomSquint ||
            boopSquint ||
            petSquintL ||
            doingBunt
          ? 0
          : 1;
    const targetOpenR =
      lockOpenHunt
        ? 1
        : deepPetBliss ||
            expr === "bliss" ||
            (expr === "happy" && !activePetting && !isSlowBlink) ||
            yawnSquint ||
            scratchSquintR ||
            groomSquint ||
            boopSquint ||
            petSquintR ||
            doingBunt
          ? 0
          : 1;
    s.smoothEyeOpenL = THREE.MathUtils.lerp(s.smoothEyeOpenL, targetOpenL, kFast);
    s.smoothEyeOpenR = THREE.MathUtils.lerp(s.smoothEyeOpenR, targetOpenR, kFast);

    if (leftOpenEyeRef.current && leftHappyEyeRef.current) {
      leftOpenEyeRef.current.visible = s.smoothEyeOpenL > 0.12;
      leftOpenEyeRef.current.scale.y = Math.max(0.15, s.smoothEyeOpenL);
      leftHappyEyeRef.current.visible = s.smoothEyeOpenL < 0.55;
      leftHappyEyeRef.current.scale.setScalar(1 - s.smoothEyeOpenL * 0.45);
    }
    if (rightOpenEyeRef.current && rightHappyEyeRef.current) {
      rightOpenEyeRef.current.visible = s.smoothEyeOpenR > 0.12;
      rightOpenEyeRef.current.scale.y = Math.max(0.15, s.smoothEyeOpenR);
      rightHappyEyeRef.current.visible = s.smoothEyeOpenR < 0.55;
      rightHappyEyeRef.current.scale.setScalar(1 - s.smoothEyeOpenR * 0.45);
    }

    const slowBlinkLid = isSlowBlink ? Math.min(1, Math.sin(idleProg * Math.PI) * 1.35) : 0;
    const slowLoveGaze = activePetting && rt.pettingDuration < 0.85;
    const targetLidClose = isBlinking
      ? 1.0
      : slowBlinkLid > 0.05
        ? slowBlinkLid
        : wakeEnv > 0.15
          ? 0.18
          : s.smoothCurlAmount > 0.45
            ? 0.94
            : s.smoothLoafAmount > 0.45 || expr === "sleepy"
              ? 0.56
              : isCatFaceWash
                ? 0.42
                : slowLoveGaze
                  ? 0.36
                  : 0.0;
    const lidSpeed =
      s.smoothLoafAmount > 0.45 || expr === "sleepy" || slowLoveGaze || isSlowBlink
        ? Math.min(1, dt * 6.5)
        : Math.min(1, dt * 20);
    s.smoothLidY = THREE.MathUtils.lerp(s.smoothLidY, targetLidClose, lidSpeed);

    // Lower-lid cheek-push smile lift
    const targetLowerLid =
      isSlowBlink
        ? slowBlinkLid * 0.36
        : slowLoveGaze || expr === "happy" || expr === "bliss" || isPetBelly
          ? 0.28
          : 0;
    s.smoothLowerLid = THREE.MathUtils.lerp(s.smoothLowerLid, targetLowerLid, kSmooth);

    const showLid = s.smoothLidY > 0.015;
    if (leftEyelidRef.current) {
      leftEyelidRef.current.visible = showLid;
      leftEyelidRef.current.scale.set(1.18, Math.max(0.01, s.smoothLidY), 0.16);
      leftEyelidRef.current.position.y = 0.088 * (1 - s.smoothLidY);
    }
    if (rightEyelidRef.current) {
      rightEyelidRef.current.visible = showLid;
      rightEyelidRef.current.scale.set(1.18, Math.max(0.01, s.smoothLidY), 0.16);
      rightEyelidRef.current.position.y = 0.088 * (1 - s.smoothLidY);
    }
    const showLowerLid = s.smoothLowerLid > 0.02;
    if (leftLowerLidRef.current) {
      leftLowerLidRef.current.visible = showLowerLid;
      leftLowerLidRef.current.scale.set(1.12, Math.max(0.01, s.smoothLowerLid * 0.55), 0.16);
      leftLowerLidRef.current.position.y = -0.072 + s.smoothLowerLid * 0.032;
    }
    if (rightLowerLidRef.current) {
      rightLowerLidRef.current.visible = showLowerLid;
      rightLowerLidRef.current.scale.set(1.12, Math.max(0.01, s.smoothLowerLid * 0.55), 0.16);
      rightLowerLidRef.current.position.y = -0.072 + s.smoothLowerLid * 0.032;
    }
    if (leftEyelashRef.current) {
      leftEyelashRef.current.position.y = -0.125 * s.smoothLidY;
      leftEyelashRef.current.scale.y = 1 - s.smoothLidY * 0.55;
    }
    if (rightEyelashRef.current) {
      rightEyelashRef.current.position.y = -0.125 * s.smoothLidY;
      rightEyelashRef.current.scale.y = 1 - s.smoothLidY * 0.55;
    }

    const crossEyedBoop = isTrickBoop && trickProg < 0.45 ? 0.014 : 0;
    const targetLookX = THREE.MathUtils.clamp(pointerSteerX * 0.018 + s.saccadeX * 0.015, -0.022, 0.022);
    const targetLookY = THREE.MathUtils.clamp(-pointerSteerY * 0.013 + s.saccadeY * 0.012, -0.015, 0.015);
    s.smoothLookX = THREE.MathUtils.lerp(s.smoothLookX, targetLookX, kFast);
    s.smoothLookY = THREE.MathUtils.lerp(s.smoothLookY, targetLookY, kFast);

    // Feline slit-to-round pupil morphing
    const dilate =
      expr === "excited" ||
      isIdleTaps ||
      showWisp ||
      showSpiritBall ||
      isTrickFoxPounce ||
      isTrickFlourish ||
      isLazySwat ||
      isSniffInspect ||
      isStalking ||
      doingRoll ||
      isPetBelly ||
      rt.cursorProximity > 0.35;
    const targetPupilX = dilate ? 1.24 : expr === "surprised" ? 0.62 : isRestingNap ? 0.68 : 0.88;
    const targetPupilY = dilate ? 1.3 : expr === "surprised" ? 0.72 : 1.12;
    const targetStar = dilate || expr === "playful" || isTrickFlare || isTrickFlourish ? 1.0 : 0.001;
    s.smoothPupilX = THREE.MathUtils.lerp(s.smoothPupilX, targetPupilX, kSmooth);
    s.smoothPupilY = THREE.MathUtils.lerp(s.smoothPupilY, targetPupilY, kSmooth);
    s.smoothStarScale = THREE.MathUtils.lerp(s.smoothStarScale, targetStar, kSmooth);

    if (leftPupilGroupRef.current) {
      leftPupilGroupRef.current.position.set(s.smoothLookX + crossEyedBoop, s.smoothLookY, 0);
    }
    if (rightPupilGroupRef.current) {
      rightPupilGroupRef.current.position.set(s.smoothLookX - crossEyedBoop, s.smoothLookY, 0);
    }
    if (leftPupilMeshRef.current) {
      leftPupilMeshRef.current.scale.set(s.smoothPupilX, s.smoothPupilY, 0.5);
    }
    if (rightPupilMeshRef.current) {
      rightPupilMeshRef.current.scale.set(s.smoothPupilX, s.smoothPupilY, 0.5);
    }
    if (leftStarGlintRef.current) {
      leftStarGlintRef.current.scale.setScalar(s.smoothStarScale * (0.28 + Math.sin(t * 7) * 0.05));
      leftStarGlintRef.current.rotation.z = t * 1.4;
    }
    if (rightStarGlintRef.current) {
      rightStarGlintRef.current.scale.setScalar(s.smoothStarScale * (0.28 + Math.sin(t * 7) * 0.05));
      rightStarGlintRef.current.rotation.z = -t * 1.4;
    }

    const targetBrowY =
      expr === "surprised" || isTrickBoop
        ? 0.166
        : isRestingNap
          ? 0.124
          : isStalking || showSpiritBall || isSniffInspect || isTrickFoxPounce || expr === "curious"
            ? 0.154
            : 0.145;
    const targetBrowTilt =
      isRestingNap
        ? 0.2
        : expr === "excited" || showSpiritBall || isTrickFoxPounce || expr === "mischievous"
          ? -0.2
          : expr === "surprised"
            ? -0.16
            : -0.08;
    s.smoothBrowY = THREE.MathUtils.lerp(s.smoothBrowY, targetBrowY, kSmooth);
    s.smoothBrowTilt = THREE.MathUtils.lerp(s.smoothBrowTilt, targetBrowTilt, kSmooth);
    if (leftBrowRef.current) {
      leftBrowRef.current.position.y =
        s.smoothBrowY + (expr === "curious" || isStalking || showSpiritBall || isSniffInspect ? 0.007 : 0);
      leftBrowRef.current.rotation.z = -s.smoothBrowTilt;
    }
    if (rightBrowRef.current) {
      rightBrowRef.current.position.y = s.smoothBrowY;
      rightBrowRef.current.rotation.z = s.smoothBrowTilt;
    }

    const ekekekChatter = isStalking && rt.cursorStalkEnergy > 0.45;
    const isSmileMouth =
      !ekekekChatter &&
      (expr === "happy" ||
        expr === "bliss" ||
        expr === "playful" ||
        expr === "mischievous" ||
        showSpiritBall ||
        isEarScratch ||
        doingBiscuits ||
        doingBunt ||
        isSlowBlink ||
        isTailGroom ||
        isIdleTaps);
    const yawnMouthWide =
      isStretchYawn && idleProg > 0.35 ? 1 + Math.sin(((idleProg - 0.35) / 0.65) * Math.PI) * 0.78 : 1;
    s.smoothMouthOpen = THREE.MathUtils.lerp(s.smoothMouthOpen, isSmileMouth && !isStretchYawn ? 0.001 : 1, kFast);
    s.smoothSmileOpen = THREE.MathUtils.lerp(s.smoothSmileOpen, isSmileMouth && !isStretchYawn ? 1 : 0.001, kFast);
    if (openMouthGroupRef.current) {
      openMouthGroupRef.current.visible = s.smoothMouthOpen > 0.08;
      const chatterScale = ekekekChatter ? 0.62 + Math.abs(Math.sin(t * 36)) * 0.5 : 1;
      const mScale =
        (expr === "surprised" || isTrickBoop ? 1.38 : expr === "excited" || isTrickFlourish ? 1.24 : isRestingNap ? 0.72 : 1.0) *
        s.smoothMouthOpen *
        yawnMouthWide *
        chatterScale;
      openMouthGroupRef.current.scale.set(
        Math.max(0.05, mScale * (isStretchYawn ? 0.92 : 1)),
        Math.max(0.05, mScale * (isStretchYawn ? 1.35 : 1)),
        Math.max(0.05, mScale)
      );
    }
    if (happySmileGroupRef.current) {
      happySmileGroupRef.current.visible = s.smoothSmileOpen > 0.08;
      happySmileGroupRef.current.scale.setScalar(Math.max(0.05, s.smoothSmileOpen));
    }
    if (tongueRef.current) {
      tongueRef.current.visible =
        isSmileMouth || isTrickBow || isCatFaceWash || isTailGroom || (isStretchYawn && idleProg > 0.4);
      if (tongueRef.current.visible) {
        tongueRef.current.rotation.x = (isStretchYawn ? 0.45 : 0.28) + Math.sin(t * 7.5) * 0.1;
      }
    }

    // Blush, Crystal Iridescence & Calm Ground Rune Rings
    const boost =
      activePetting ||
      isTrickFlare ||
      isTrickFlourish ||
      expr === "excited" ||
      expr === "happy" ||
      expr === "bliss" ||
      doingBiscuits ||
      doingBunt
        ? 1
        : 0;
    s.smoothBlush = THREE.MathUtils.lerp(
      s.smoothBlush,
      boost
        ? 0.56 + rt.affection * 0.14
        : expr === "playful" || showSpiritBall || isEarScratch || doingRoll || isStretchYawn || isSlowBlink
          ? 0.42
          : 0.22,
      kSmooth
    );
    if (mats) mats.blushMat.opacity = s.smoothBlush;

    const targetGlow =
      isTrickFlare || isTrickFlourish
        ? 1.05
        : activePetting || expr === "excited" || showSpiritBall || showWisp || doingRoll || isTrickFoxPounce
          ? 0.58 + rt.flourishEnergy * 0.3
          : 0.28 + Math.sin(t * 1.8) * 0.05 + rt.burstEnergy * 0.36;
    s.smoothGlow = THREE.MathUtils.lerp(s.smoothGlow, targetGlow, kSmooth);
    if (mats) {
      mats.crystalMat.emissiveIntensity = s.smoothGlow;
      mats.crystalTipMat.emissiveIntensity = s.smoothGlow + 0.14;
      mats.sparkleMat.opacity = 0.42 + Math.sin(t * 2.5) * 0.18 + rt.burstEnergy * 0.28;

      const spiritBoost = showSpiritBall || isTrickFlourish ? 0.16 : activePetting ? 0.08 : rt.burstEnergy * 0.16;
      mats.spiritCoreMat.opacity = 0.72 + Math.sin(t * 2.4) * 0.12 + spiritBoost;
      mats.spiritHaloMat.opacity = 0.24 + Math.sin(t * 2.1) * 0.07 + spiritBoost * 0.6;
      mats.spiritOrchidMat.opacity = 0.22 + Math.cos(t * 2.1) * 0.07 + spiritBoost * 0.6;
    }

    if (auraLightRef.current) {
      auraLightRef.current.intensity = THREE.MathUtils.lerp(
        auraLightRef.current.intensity,
        isTrickFlare || isTrickFlourish ? 2.25 : activePetting ? 1.45 : showSpiritBall ? 1.25 : 0.8 + rt.burstEnergy * 0.65,
        kSmooth
      );
    }

    const targetRingScale =
      rt.isDragging || doingRoll
        ? 0.001
        : isTrickFlare || isTrickFlourish
          ? 1.32
          : activePetting || doingBiscuits || showSpiritBall
            ? 1.1
            : 0.92 + Math.sin(t * 1.6) * 0.03 + rt.burstEnergy * 0.12;
    if (auraRingRef.current) {
      auraRingRef.current.rotation.z = t * (isTrickFlare || isTrickFlourish ? 1.5 : 0.24);
      const nextRingScale = THREE.MathUtils.lerp(auraRingRef.current.scale.x, targetRingScale, kSmooth);
      auraRingRef.current.scale.setScalar(nextRingScale);
      auraRingRef.current.visible = nextRingScale > 0.05;
    }
    if (auraInnerRingRef.current) {
      auraInnerRingRef.current.rotation.z = -t * (isTrickFlare || isTrickFlourish ? 2.0 : 0.42);
      const nextInnerScale = THREE.MathUtils.lerp(auraInnerRingRef.current.scale.x, targetRingScale * 0.68, kSmooth);
      auraInnerRingRef.current.scale.setScalar(nextInnerScale);
      auraInnerRingRef.current.visible = nextInnerScale > 0.04;
    }

    // 8. 3-Segment Silk-Flowing Nine Tails + Spring Inertia + Independent Tail-Tip Flick
    const wagSpeed =
      activePetting || isTrickFlare || isTrickFlourish || expr === "excited" || doingBiscuits || doingBunt || showSpiritBall
        ? 5.0
        : rt.isWalking
          ? 3.8
          : isRestingNap
            ? 0.95
            : 1.55;
    s.tailPhase += dt * wagSpeed;
    const targetWagAmp =
      isTrickFlare || isTrickFlourish
        ? 0.22
        : activePetting || doingBiscuits || showSpiritBall
          ? 0.14
          : isRestingNap
            ? 0.028
            : 0.045;
    const targetFlareSpread =
      isTrickFlare || isTrickFlourish || isStretchYawn
        ? 1.18
        : isRestingNap
          ? 0.8
          : 1.0 - s.smoothSitAmount * 0.08;
    s.smoothWagAmp = THREE.MathUtils.lerp(s.smoothWagAmp, targetWagAmp, kSmooth);
    s.smoothFlareSpread = THREE.MathUtils.lerp(s.smoothFlareSpread, targetFlareSpread, kSmooth);

    const rawTailInertia = s.smoothInertiaYaw * 0.38 + (rt.isWalking ? turnRate * 0.42 : 0);
    const tailInertia = stepSpring(s.tailInertiaSpring, rawTailInertia, 85, 10, dt);

    // Occasional feline tail-tip flick while calm/curious
    s.tipFlickTimer -= dt;
    if (s.tipFlickTimer <= 0) {
      s.tipFlickTimer = 3.2 + Math.random() * 4.2;
      s.tipFlickPhase = 0.55;
    }
    if (s.tipFlickPhase > 0) {
      s.tipFlickPhase = Math.max(0, s.tipFlickPhase - dt);
    }
    const tipFlickWave =
      s.tipFlickPhase > 0 && !rt.isWalking
        ? Math.sin((1 - s.tipFlickPhase / 0.55) * Math.PI * 2) * 0.22
        : 0;

    for (let i = 0; i < 9; i++) {
      const cfg = TAIL_CONFIGS[i];
      const base = tailBaseRefs.current[i];
      const mid = tailMidRefs.current[i];
      const tip = tailTipRefs.current[i];
      const tailPlayHighlight = (isTailPlay || isTailGroom) && i === 1 ? Math.sin(idleProg * Math.PI) : 0;
      const waveA = Math.sin(s.tailPhase + cfg.phase);
      const waveMidLag = Math.sin(s.tailPhase - 0.95 + cfg.phase);
      const waveTipLag = Math.sin(s.tailPhase - 1.9 + cfg.phase);
      const waveCosLag = Math.cos(s.tailPhase * 0.85 - 1.3 + cfg.phase);
      const lazyCoil =
        !rt.isWalking && !activePetting && !showSpiritBall && s.smoothCurlAmount < 0.5
          ? Math.sin(s.tailPhase * 0.72 - 1.4 + cfg.phase) * 0.085
          : 0;
      const stalkTwitch =
        (isStalking || showSpiritBall || isTrickFoxPounce || rt.cursorProximity > 0.45) && (i === 4 || i === 3 || i === 5)
          ? Math.sin(t * 16 + i) * 0.14
          : isDreamTwitch && i === 4
            ? Math.sin(t * 18) * 0.12 * Math.sin(idleProg * Math.PI)
            : 0;
      const sideSign = i < 4 ? 1 : i > 4 ? -1 : 0;
      const tailWrapY = sideSign * (s.smoothSitAmount * 0.14 + s.smoothCurlAmount * 0.42);
      const tailWrapPitch = s.smoothSitAmount * 0.1 + s.smoothCurlAmount * 0.18;
      const tailShakeWave = isPostPetShake
        ? Math.sin(t * 42 - 1.6 - i * 0.08) * 0.18 * postPetEnv
        : 0;

      if (base) {
        base.rotation.z =
          cfg.fanRoll * (s.smoothFlareSpread - s.smoothCurlAmount * 0.22 * (i === 4 ? 0 : 1)) +
          waveA * (s.smoothWagAmp * 0.6) -
          tailInertia +
          tailShakeWave -
          tailPlayHighlight * (isTailGroom ? 0.56 : 0.42);
        base.rotation.y = THREE.MathUtils.lerp(base.rotation.y, tailWrapY + tailPlayHighlight * (isTailGroom ? 0.35 : 0), kSmooth);
        base.rotation.x =
          cfg.pitchBack +
          tailWrapPitch +
          Math.cos(s.tailPhase * 0.85 + cfg.phase) * (s.smoothWagAmp * 0.5) +
          (rt.isWalking ? 0.18 * rt.moveSpeed : 0) +
          tailPlayHighlight * (isTailGroom ? 0.52 : 0.38);
      }
      if (mid) {
        mid.rotation.x =
          waveMidLag * (s.smoothWagAmp * 0.58) +
          lazyCoil * 0.55 +
          s.smoothCurlAmount * 0.22 +
          tailPlayHighlight * (isTailGroom ? 0.42 : 0.15);
        mid.rotation.z =
          waveCosLag * (s.smoothWagAmp * 0.38) -
          tailInertia * 0.4 +
          tailShakeWave * 0.4;
      }
      if (tip) {
        tip.rotation.x =
          waveTipLag * (s.smoothWagAmp * 0.72) +
          lazyCoil +
          s.smoothCurlAmount * 0.24 +
          tailPlayHighlight * Math.sin(t * 14) * 0.22 +
          stalkTwitch +
          (i === 4 ? tipFlickWave : 0);
        tip.rotation.z =
          waveCosLag * (s.smoothWagAmp * 0.55) -
          tailInertia * 0.65 +
          lazyCoil * 0.5 +
          tailShakeWave * 0.6 +
          stalkTwitch * 0.55 +
          (i === 3 || i === 5 ? tipFlickWave * 0.5 : 0);
      }
    }

    // 9. Atmospheric 3D Particles: 8 Firefly Motes + Affection Hearts + Dream Motes + Burst Sparks
    const spiritEnergy = Math.max(rt.burstEnergy * 0.65, showSpiritBall || isTrickFlourish ? 0.5 : 0);
    const driftMul = 1 + spiritEnergy * 0.85 + (activePetting ? 0.45 : 0);
    for (let i = 0; i < SPIRIT_MOTE_SPECS.length; i++) {
      const sp = SPIRIT_MOTE_SPECS[i];
      const moteGroup = spiritMoteRefs.current[i];
      if (moteGroup) {
        if (i === 0 && (isLazySwat || isSniffInspect || isTrickFoxPounce)) {
          moteGroup.position.set(swatMoteX, swatMoteY, swatMoteZ);
        } else if (i === 0) {
          moteGroup.position.set(m0IdleX, m0IdleY, m0IdleZ);
        } else {
          const ang = t * sp.speed * driftMul + sp.phase;
          const rad = sp.radius + Math.sin(t * 1.2 + sp.phase) * 0.06;
          const bobY = sp.yBase + Math.sin(t * 1.45 + sp.phase * 1.2) * sp.bobAmp;
          moteGroup.position.set(Math.cos(ang) * rad, bobY, Math.sin(ang) * rad);
        }
        const calmDim = showSpiritBall ? 0.65 : s.smoothCurlAmount > 0.5 && i > 0 ? 0.65 : 1.0;
        const pulse = sp.scale * calmDim * (0.82 + 0.24 * Math.sin(t * 2.1 + sp.phase) + spiritEnergy * 0.25);
        moteGroup.scale.setScalar(pulse);
      }
    }

    // Floating 3D affection crystal-hearts during warm sustained petting or cheek bunt
    const showHearts = (activePetting && rt.pettingDuration > 0.75) || (doingBunt && rt.affection > 0.4);
    const heartOpacity = mats
      ? (mats.heartMat.opacity = THREE.MathUtils.lerp(mats.heartMat.opacity, showHearts ? 0.78 : 0, kSmooth))
      : 0;
    for (let i = 0; i < AFFECTION_HEART_COUNT; i++) {
      const hm = affectionHeartRefs.current[i];
      if (!hm) continue;
      hm.visible = heartOpacity > 0.04;
      if (hm.visible) {
        const cycle = (t * 0.58 + i / AFFECTION_HEART_COUNT) % 1;
        const angle = i * 1.25 + t * 1.2;
        const hx = Math.sin(angle) * 0.28;
        const hy = 0.72 + cycle * 0.56;
        const hz = 0.2 + Math.cos(angle) * 0.14;
        const hScale = Math.sin(cycle * Math.PI) * 0.75;
        hm.position.set(hx, hy, hz);
        hm.rotation.y = t * 1.4 + i;
        hm.scale.setScalar(Math.max(0.01, hScale));
      }
    }

    // Gentle rising starlight dream-motes during curledSleep
    const showDream = s.smoothCurlAmount > 0.55;
    const dreamOpacity = mats
      ? (mats.dreamMoteMat.opacity = THREE.MathUtils.lerp(mats.dreamMoteMat.opacity, showDream ? 0.58 : 0, kSlow))
      : 0;
    for (let i = 0; i < DREAM_MOTE_COUNT; i++) {
      const dm = dreamMoteRefs.current[i];
      if (!dm) continue;
      dm.visible = dreamOpacity > 0.04;
      if (dm.visible) {
        const cycle = (t * 0.28 + i / DREAM_MOTE_COUNT) % 1;
        dm.position.set(
          0.14 + Math.sin(cycle * Math.PI * 2 + i) * 0.12,
          0.42 + cycle * 0.55,
          0.22 + Math.cos(cycle * Math.PI * 2 + i) * 0.08
        );
        dm.rotation.z = t * 0.9 + i;
        dm.scale.setScalar(Math.sin(cycle * Math.PI) * 0.42);
      }
    }

    // Radial 3D starlight burst sparks on flourish / flare / boop / burstEnergy
    const burstActive = isTrickFlourish || isTrickFlare || isTrickBoop || rt.burstEnergy > 0.72;
    if (burstActive) {
      s.burstTimer = Math.min(1, s.burstTimer + dt * 2.4);
    } else {
      s.burstTimer = Math.max(0, s.burstTimer - dt * 3.0);
    }
    const burstOpacity = mats
      ? (mats.burstSparkMat.opacity = Math.sin(s.burstTimer * Math.PI) * 0.88)
      : 0;
    for (let i = 0; i < BURST_SPARK_COUNT; i++) {
      const bs = burstSparkRefs.current[i];
      if (!bs) continue;
      bs.visible = s.burstTimer > 0.02 && burstOpacity > 0.04;
      if (bs.visible) {
        const ang = (i / BURST_SPARK_COUNT) * Math.PI * 2 + t * 0.7;
        const rad = 0.25 + s.burstTimer * 0.72;
        bs.position.set(
          Math.cos(ang) * rad,
          0.48 + Math.sin(s.burstTimer * Math.PI) * 0.28 + (i % 2) * 0.14,
          Math.sin(ang) * rad
        );
        bs.rotation.z = t * 3 + i;
        bs.scale.setScalar(Math.max(0.01, (1 - s.burstTimer * 0.4) * 0.85));
      }
    }
  });

  useEffect(() => {
    matsRef.current = assets;
    return () => {
      matsRef.current = null;
      Object.values(geos).forEach((g) => {
        if (g instanceof THREE.BufferGeometry) {
          g.dispose();
        } else if (Array.isArray(g)) {
          g.forEach((item) => {
            if (item instanceof THREE.BufferGeometry) item.dispose();
          });
        }
      });
      assets.textures.forEach((t) => t.dispose());
      assets.materials.forEach((m) => m.dispose());
    };
  }, [assets, geos]);

  return (
    <>
      {/* Grounding Contact Shadow (follows Azurite XZ, shrinks smoothly with elevation) */}
      <mesh
        ref={contactShadowRef}
        position={[0, -0.285, -0.04]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={assets.contactShadowMat}
      >
        <planeGeometry args={[1.1, 0.88]} />
      </mesh>

      <group ref={rootRef} position={[0, -0.26, 0]} scale={0.85}>
        <pointLight ref={auraLightRef} position={[0, 0.72, 1.0]} color="#93c5fd" intensity={0.8} distance={4.8} />

        {/* Dual Counter-Rotating Ground Magical Frost & Rune Halos */}
        <mesh
          ref={auraRingRef}
          position={[0, -0.025, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={assets.auraRingMat}
        >
          <circleGeometry args={[0.5, 32]} />
        </mesh>
        <mesh
          ref={auraInnerRingRef}
          position={[0, -0.022, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={assets.auraInnerRingMat}
        >
          <circleGeometry args={[0.34, 24]} />
        </mesh>

        {/* Fluttering 3D Celestial Ice-Butterfly Wisp */}
        <group ref={wispGroupRef} visible={false}>
          <mesh material={assets.sparkleMat}>
            <sphereGeometry args={[0.024, 12, 10]} />
          </mesh>
          <mesh
            ref={wispLeftWingRef}
            position={[-0.008, 0, 0]}
            rotation={[0.25, -0.35, 0.15]}
            scale={[-1, 1, 1]}
            geometry={geos.butterflyWingGeo}
            material={assets.wispWingMat}
          />
          <mesh
            ref={wispRightWingRef}
            position={[0.008, 0, 0]}
            rotation={[0.25, 0.35, -0.15]}
            geometry={geos.butterflyWingGeo}
            material={assets.wispWingMat}
          />
        </group>

        {/* 3D Interactive Light-Spirit Ball-of-Wool */}
        <group ref={spiritOrbGroupRef} visible={false}>
          <mesh material={assets.woolCoreMat}>
            <sphereGeometry args={[0.044, 14, 12]} />
          </mesh>
          <mesh material={assets.spiritHaloMat}>
            <sphereGeometry args={[0.095, 14, 12]} />
          </mesh>
          <mesh ref={spiritWoolRingOuterRef} geometry={geos.woolRingOuterGeo} material={assets.woolThreadMat} />
          <mesh
            ref={spiritWoolRingInnerRef}
            rotation={[Math.PI / 2, 0, 0]}
            geometry={geos.woolRingInnerGeo}
            material={assets.woolCoreMat}
          />
          {SPIRIT_BALL_WISP_PHASES.map((_, wIdx) => (
            <mesh
              key={wIdx}
              ref={(el) => {
                spiritOrbWispRefs.current[wIdx] = el;
              }}
              scale={0.55}
              geometry={geos.spiritCoreGeo}
              material={assets.spiritCoreMat}
            />
          ))}
        </group>

        {/* 8 Soft In-Canvas Firefly Light-Spirit Motes */}
        <group>
          {SPIRIT_MOTE_SPECS.map((sp, i) => (
            <group
              key={i}
              ref={(el) => {
                spiritMoteRefs.current[i] = el;
              }}
            >
              <mesh geometry={geos.spiritCoreGeo} material={assets.spiritCoreMat} />
              <mesh
                geometry={geos.spiritHaloGeo}
                material={sp.isOrchid ? assets.spiritOrchidMat : assets.spiritHaloMat}
              />
            </group>
          ))}
        </group>

        {/* Subtle 3D Atmospheric Petting Hearts, Sleep Dream-Motes & Flourish Starlight Sparks */}
        <group>
          {Array.from({ length: AFFECTION_HEART_COUNT }).map((_, i) => (
            <mesh
              key={i}
              ref={(el) => {
                affectionHeartRefs.current[i] = el;
              }}
              visible={false}
              geometry={geos.heartGeo}
              material={assets.heartMat}
            />
          ))}
          {Array.from({ length: DREAM_MOTE_COUNT }).map((_, i) => (
            <mesh
              key={i}
              ref={(el) => {
                dreamMoteRefs.current[i] = el;
              }}
              visible={false}
              geometry={geos.star4Geo}
              material={assets.dreamMoteMat}
            />
          ))}
          {Array.from({ length: BURST_SPARK_COUNT }).map((_, i) => (
            <mesh
              key={i}
              ref={(el) => {
                burstSparkRefs.current[i] = el;
              }}
              visible={false}
              geometry={geos.star4Geo}
              material={assets.burstSparkMat}
            />
          ))}
        </group>

        {/* Seamless Waist Bridge Connecting Anterior Chest & Posterior Pelvis */}
        <mesh
          ref={waistBridgeRef}
          position={[0, 0.355, -0.04]}
          scale={[0.92, 0.88, 1.16]}
          geometry={geos.waistBridgeGeo}
          material={assets.bodyFurMat}
        />

        {/* ── Articulated Anterior Thorax/Chest Spine Group ── */}
        <group ref={chestRef} position={[0, 0.36, 0.04]}>
          <mesh position={[0, 0.02, 0.02]} geometry={geos.thoraxGeo} material={assets.bodyFurMat} />
          {/* Neck / Chin Frost Cushion */}
          <mesh position={[0, 0.22, 0.02]} scale={[0.96, 0.65, 0.9]} material={assets.snowFur}>
            <sphereGeometry args={[0.23, 20, 16]} />
          </mesh>

          {/* Spring-Animated 19-Lock 3-Tier Game-Style Chest Mane */}
          <group ref={chestManeRef}>
            {CHEST_LOCKS.map((lock, idx) => (
              <mesh
                key={idx}
                position={lock.pos}
                rotation={lock.rot}
                scale={lock.scale}
                geometry={geos.furLockGeo}
                material={
                  lock.tier === "white"
                    ? assets.snowFur
                    : lock.tier === "sky"
                      ? assets.pastelBlueFur
                      : assets.chestLockMat
                }
              />
            ))}
          </group>

          {/* Left & Right 3D Cambered Webbed Crystal Wings */}
          <group ref={leftWingRef} position={[-0.19, 0.21, -0.18]} rotation={[0.08, 0.34, 0.04]}>
            <mesh geometry={geos.leadingSparLeftGeo} material={assets.wingSparMat} />
            {WING_FINGER_SPARS.map((f, fIdx) => (
              <mesh key={fIdx} position={f.pos} rotation={[0, 0, f.rotZ]} material={assets.wingSparMat}>
                <cylinderGeometry args={[f.radTop, 0.004, f.len, 6]} />
              </mesh>
            ))}
            <mesh geometry={geos.wingMembraneLeftGeo} material={assets.wingMembraneMat} />
            {WING_CRYSTALS.map((c, idx) => (
              <mesh
                key={idx}
                position={c.pos}
                rotation={c.rot}
                scale={c.scale}
                geometry={geos.diamondCrystalGeo}
                material={c.highlight ? assets.crystalTipMat : assets.crystalMat}
              >
                <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />
              </mesh>
            ))}
          </group>

          <group ref={rightWingRef} position={[0.19, 0.21, -0.18]} rotation={[0.08, -0.34, -0.04]}>
            <mesh geometry={geos.leadingSparRightGeo} material={assets.wingSparMat} />
            {WING_FINGER_SPARS.map((f, fIdx) => (
              <mesh
                key={fIdx}
                position={[-f.pos[0], f.pos[1], f.pos[2]]}
                rotation={[0, 0, -f.rotZ]}
                material={assets.wingSparMat}
              >
                <cylinderGeometry args={[f.radTop, 0.004, f.len, 6]} />
              </mesh>
            ))}
            <mesh geometry={geos.wingMembraneRightGeo} material={assets.wingMembraneMat} />
            {WING_CRYSTALS.map((c, idx) => (
              <mesh
                key={idx}
                position={[-c.pos[0], c.pos[1], c.pos[2]]}
                rotation={[c.rot[0], -c.rot[1], -c.rot[2]]}
                scale={c.scale}
                geometry={geos.diamondCrystalGeo}
                material={c.highlight ? assets.crystalTipMat : assets.crystalMat}
              >
                <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />
              </mesh>
            ))}
          </group>

          {/* Front 3-Joint Articulated Legs + Detailed 4-Toe Cat Paws */}
          {[
            { ref: flLegRef, lowerRef: flLowerRef, pawRef: flPawRef, pos: [-0.135, -0.15, 0.14] as [number, number, number], mirror: -1, rad: 0.072 },
            { ref: frLegRef, lowerRef: frLowerRef, pawRef: frPawRef, pos: [0.135, -0.15, 0.14] as [number, number, number], mirror: 1, rad: 0.072 },
          ].map((leg, lIdx) => (
            <group key={lIdx} ref={leg.ref} position={leg.pos}>
              <mesh geometry={geos.frontUpperLimbGeo} material={assets.legFurMat} />
              <mesh
                position={[leg.mirror * 0.055, 0.02, -0.025]}
                rotation={[0.25, leg.mirror * 0.6, leg.mirror * -0.55]}
                scale={[0.52, 0.52, 0.52]}
                geometry={geos.furLockGeo}
                material={assets.pastelBlueFur}
              />
              {LEG_CRYSTALS.map((c, cIdx) => (
                <mesh
                  key={cIdx}
                  position={[leg.mirror * c.pos[0], c.pos[1], c.pos[2]]}
                  rotation={[c.rot[0], leg.mirror * c.rot[1], leg.mirror * c.rot[2]]}
                  scale={c.scale}
                  geometry={geos.diamondCrystalGeo}
                  material={cIdx % 2 === 0 ? assets.crystalMat : assets.crystalTipMat}
                />
              ))}
              <group ref={leg.lowerRef} position={[0, -0.095, 0]}>
                {ANKLE_CUFF_ANGLES.map((ang, aIdx) => (
                  <mesh
                    key={aIdx}
                    position={[leg.mirror * 0.036, 0.01, Math.sin(ang) * 0.035]}
                    rotation={[Math.sin(ang) * 0.35, leg.mirror * 0.4, leg.mirror * -0.45]}
                    scale={[0.32, 0.26, 0.32]}
                    geometry={geos.furLockGeo}
                    material={assets.jetBlack}
                  />
                ))}
                <mesh position={[0, -0.045, 0]} material={assets.jetBlack}>
                  <capsuleGeometry args={[leg.rad * 0.88, 0.065, 8, 14]} />
                </mesh>
                {/* Detailed 4-Toe Cat Paw with Main Pink Metacarpal Pad & Toe Beans */}
                <group ref={leg.pawRef} position={[0, -0.095, 0.015]}>
                  <mesh position={[0, -0.01, 0.008]} scale={[1.1, 0.72, 1.24]} material={assets.jetBlack}>
                    <sphereGeometry args={[leg.rad * 1.02, 14, 12]} />
                  </mesh>
                  <mesh position={[0, -0.038, 0.015]} scale={[0.78, 0.35, 0.78]} material={assets.pawBeanMat}>
                    <sphereGeometry args={[0.042, 10, 8]} />
                  </mesh>
                  {PAW_TOE_X.map((tx, tIdx) => (
                    <group key={tIdx} position={[tx, -0.022, PAW_TOE_Z[tIdx]]}>
                      <mesh scale={[0.82, 0.88, 1.1]} material={assets.jetBlack}>
                        <sphereGeometry args={[0.0175, 8, 8]} />
                      </mesh>
                      <mesh position={[0, -0.014, 0.002]} scale={[0.72, 0.4, 0.78]} material={assets.pawBeanMat}>
                        <sphereGeometry args={[0.012, 6, 6]} />
                      </mesh>
                    </group>
                  ))}
                </group>
              </group>
            </group>
          ))}

          {/* ── Seamless Sculpted Cat-Fox Head ── */}
          <group ref={headRef} position={[0, 0.44, 0.06]}>
            <mesh geometry={geos.catHeadGeo} material={assets.headFurMat} />
            <mesh position={[-0.17, -0.09, 0.21]} scale={[1.04, 0.84, 0.8]} material={assets.snowFur}>
              <sphereGeometry args={[0.155, 18, 14]} />
            </mesh>
            <mesh position={[0.17, -0.09, 0.21]} scale={[1.04, 0.84, 0.8]} material={assets.snowFur}>
              <sphereGeometry args={[0.155, 18, 14]} />
            </mesh>
            <mesh position={[0, -0.088, 0.27]} scale={[0.94, 0.7, 0.82]} material={assets.snowFur}>
              <sphereGeometry args={[0.14, 20, 16]} />
            </mesh>

            {CROWN_LOCKS.map((c, idx) => (
              <mesh
                key={idx}
                position={c.pos}
                rotation={c.rot}
                scale={c.scale}
                geometry={geos.furLockGeo}
                material={assets.snowFur}
              />
            ))}

            {/* Spring-Animated Cheek Ruff Plumes */}
            <group ref={leftCheekRuffRef} position={[-0.38, -0.04, 0.05]}>
              {CHEEK_RUFF_LOCKS.map((l, idx) => (
                <mesh
                  key={idx}
                  position={l.pos}
                  rotation={l.rot}
                  scale={l.scale}
                  geometry={geos.furLockGeo}
                  material={assets.cheekFurMat}
                />
              ))}
            </group>
            <group ref={rightCheekRuffRef} position={[0.38, -0.04, 0.05]}>
              {CHEEK_RUFF_LOCKS.map((l, idx) => (
                <mesh
                  key={idx}
                  position={[-l.pos[0], l.pos[1], l.pos[2]]}
                  rotation={[l.rot[0], -l.rot[1], -l.rot[2]]}
                  scale={l.scale}
                  geometry={geos.furLockGeo}
                  material={assets.cheekFurMat}
                />
              ))}
            </group>

            {/* Glossy Sculpted Heart Cat Nose */}
            <mesh ref={noseRef} position={[0, -0.055, 0.398]} rotation={[0.08, 0, 0]} geometry={geos.catNoseGeo} material={assets.noseMat} />

            {/* Delicate 3D Whisker Strands */}
            <group ref={leftWhiskerRef} position={[-0.16, -0.078, 0.34]} rotation={[0.04, -0.45, 0]}>
              {geos.whiskerLeftGeos.map((wGeo, wIdx) => (
                <mesh key={wIdx} geometry={wGeo} material={assets.whiskerMat} />
              ))}
            </group>
            <group ref={rightWhiskerRef} position={[0.16, -0.078, 0.34]} rotation={[0.04, 0.45, 0]}>
              {geos.whiskerRightGeos.map((wGeo, wIdx) => (
                <mesh key={wIdx} geometry={wGeo} material={assets.whiskerMat} />
              ))}
            </group>

            {/* Cute Philtrum / Upper Lip Arch */}
            <mesh position={[-0.011, -0.088, 0.395]} rotation={[0, 0, Math.PI + 0.35]} material={assets.jetBlack}>
              <torusGeometry args={[0.011, 0.0032, 6, 10, Math.PI * 0.85]} />
            </mesh>
            <mesh position={[0.011, -0.088, 0.395]} rotation={[0, 0, Math.PI - 0.35]} material={assets.jetBlack}>
              <torusGeometry args={[0.011, 0.0032, 6, 10, Math.PI * 0.85]} />
            </mesh>

            {/* Parted ":o" Mouth with Cute Fang */}
            <group ref={openMouthGroupRef} position={[0, -0.118, 0.394]}>
              <mesh scale={[1.2, 0.85, 0.4]} material={assets.mouthInterior}>
                <sphereGeometry args={[0.033, 14, 10]} />
              </mesh>
              <mesh position={[0, -0.011, 0.008]} scale={[1.05, 0.55, 0.45]} material={assets.tongueMat}>
                <sphereGeometry args={[0.024, 12, 8]} />
              </mesh>
              <mesh position={[-0.013, 0.013, 0.012]} rotation={[0, 0, Math.PI]} material={assets.whiteFang}>
                <coneGeometry args={[0.0065, 0.013, 6]} />
              </mesh>
            </group>

            {/* Happy ":3" Smile Mouth */}
            <group ref={happySmileGroupRef} position={[0, -0.105, 0.396]} visible={false}>
              <mesh position={[-0.022, 0, 0]} rotation={[0.1, 0, Math.PI]} material={assets.jetBlack}>
                <torusGeometry args={[0.022, 0.0055, 6, 12, Math.PI]} />
              </mesh>
              <mesh position={[0.022, 0, 0]} rotation={[0.1, 0, Math.PI]} material={assets.jetBlack}>
                <torusGeometry args={[0.022, 0.0055, 6, 12, Math.PI]} />
              </mesh>
            </group>

            {/* Animated Tongue Blep */}
            <mesh
              ref={tongueRef}
              position={[0.012, -0.138, 0.382]}
              scale={[0.8, 0.42, 1.1]}
              material={assets.tongueMat}
              visible={false}
            >
              <sphereGeometry args={[0.032, 12, 10]} />
            </mesh>

            {/* Forehead Crystal Trio + Facet Edge Highlights + Black Inter-Brow Teardrop */}
            <group position={[0, 0.165, 0.314]} rotation={[-0.36, 0, 0]}>
              <mesh position={[0, 0.01, 0.008]} scale={[0.92, 1.48, 0.52]} geometry={geos.diamondCrystalGeo} material={assets.starryHornMat}>
                <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />
              </mesh>
              <mesh position={[-0.072, -0.022, -0.006]} rotation={[0, 0, 0.38]} scale={[0.52, 0.9, 0.4]} geometry={geos.diamondCrystalGeo} material={assets.crystalTipMat}>
                <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />
              </mesh>
              <mesh position={[0.072, -0.022, -0.006]} rotation={[0, 0, -0.38]} scale={[0.52, 0.9, 0.4]} geometry={geos.diamondCrystalGeo} material={assets.crystalTipMat}>
                <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />
              </mesh>
            </group>
            <mesh position={[0, 0.055, 0.352]} scale={[0.55, 1.15, 0.45]} material={assets.jetBlack}>
              <sphereGeometry args={[0.018, 10, 8]} />
            </mesh>

            {/* Curved Starry Azurite Horns + Basal Buds */}
            <group position={[-0.145, 0.25, 0.12]} rotation={[0.2, 0, 0.28]}>
              <mesh geometry={geos.hornLeftGeo} material={assets.starryHornMat} />
              <mesh position={[-0.042, 0.075, 0.015]} rotation={[0.15, 0, 0.45]} scale={[0.7, 1.15, 0.6]} geometry={geos.diamondCrystalGeo} material={assets.crystalTipMat}>
                <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />
              </mesh>
              <mesh position={[0.04, 0.055, 0.025]} rotation={[0.2, 0, -0.38]} scale={[0.58, 0.95, 0.52]} geometry={geos.diamondCrystalGeo} material={assets.crystalMat} />
            </group>
            <group position={[0.145, 0.25, 0.12]} rotation={[0.2, 0, -0.28]}>
              <mesh geometry={geos.hornRightGeo} material={assets.starryHornMat} />
              <mesh position={[0.042, 0.075, 0.015]} rotation={[0.15, 0, -0.45]} scale={[0.7, 1.15, 0.6]} geometry={geos.diamondCrystalGeo} material={assets.crystalTipMat}>
                <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />
              </mesh>
              <mesh position={[-0.04, 0.055, 0.025]} rotation={[0.2, 0, 0.38]} scale={[0.58, 0.95, 0.52]} geometry={geos.diamondCrystalGeo} material={assets.crystalMat} />
            </group>

            {/* Sculpted Curved Cupped Fox Ears with 3 Inner-Ear Fur Tufts */}
            <group ref={leftEarRef} position={[-0.25, 0.22, -0.02]} rotation={[0.06, 0.14, 0.44]}>
              <mesh geometry={geos.earShellLeftGeo} material={assets.earFurMat} />
              <mesh geometry={geos.innerEarLeftGeo} material={assets.innerEarMat} />
              {INNER_EAR_TUFTS.map((tuf, idx) => (
                <mesh
                  key={idx}
                  position={tuf.pos}
                  rotation={tuf.rot}
                  scale={tuf.scale}
                  geometry={geos.furLockGeo}
                  material={assets.snowFur}
                />
              ))}
            </group>
            <group ref={rightEarRef} position={[0.25, 0.22, -0.02]} rotation={[0.06, -0.14, -0.44]}>
              <mesh geometry={geos.earShellRightGeo} material={assets.earFurMat} />
              <mesh geometry={geos.innerEarRightGeo} material={assets.innerEarMat} />
              {INNER_EAR_TUFTS.map((tuf, idx) => (
                <mesh
                  key={idx}
                  position={[-tuf.pos[0], tuf.pos[1], tuf.pos[2]]}
                  rotation={[tuf.rot[0], -tuf.rot[1], -tuf.rot[2]]}
                  scale={tuf.scale}
                  geometry={geos.furLockGeo}
                  material={assets.snowFur}
                />
              ))}
            </group>

            {/* Cheek Stripes + Teardrop Marks */}
            <group position={[-0.235, -0.068, 0.336]} rotation={[0.04, -0.48, 0.06]}>
              <mesh geometry={geos.cheekStripeLeftGeo} material={assets.jetBlack} />
              <mesh position={[-0.008, -0.026, -0.004]} rotation={[0, 0, 0.18]} scale={0.78} geometry={geos.cheekStripeLeftGeo} material={assets.jetBlack} />
              <mesh position={[-0.088, -0.006, -0.036]} scale={[0.8, 1.1, 0.6]} material={assets.jetBlack}>
                <sphereGeometry args={[0.011, 8, 8]} />
              </mesh>
              <mesh position={[-0.062, -0.038, -0.025]} scale={[0.7, 0.95, 0.6]} material={assets.jetBlack}>
                <sphereGeometry args={[0.009, 8, 8]} />
              </mesh>
            </group>
            <group position={[0.235, -0.068, 0.336]} rotation={[0.04, 0.48, -0.06]}>
              <mesh geometry={geos.cheekStripeRightGeo} material={assets.jetBlack} />
              <mesh position={[0.008, -0.026, -0.004]} rotation={[0, 0, -0.18]} scale={0.78} geometry={geos.cheekStripeRightGeo} material={assets.jetBlack} />
              <mesh position={[0.088, -0.006, -0.036]} scale={[0.8, 1.1, 0.6]} material={assets.jetBlack}>
                <sphereGeometry args={[0.011, 8, 8]} />
              </mesh>
              <mesh position={[0.062, -0.038, -0.025]} scale={[0.7, 0.95, 0.6]} material={assets.jetBlack}>
                <sphereGeometry args={[0.009, 8, 8]} />
              </mesh>
            </group>

            {/* Rosy Blush */}
            <mesh position={[-0.21, -0.082, 0.338]} rotation={[0.1, -0.45, 0]} scale={[1.25, 0.72, 0.4]} material={assets.blushMat}>
              <sphereGeometry args={[0.048, 12, 10]} />
            </mesh>
            <mesh position={[0.21, -0.082, 0.338]} rotation={[0.1, 0.45, 0]} scale={[1.25, 0.72, 0.4]} material={assets.blushMat}>
              <sphereGeometry args={[0.048, 12, 10]} />
            </mesh>

            {/* ── Conformed Curved Anime Purple Eyes (Zero Floating Edge + Lower-Lid Cheek Push) ── */}
            {/* Left Eye */}
            <group position={[-0.145, 0.025, 0.34]} rotation={[0.02, -0.26, 0]}>
              <group ref={leftOpenEyeRef}>
                <mesh position={[0, 0.034, -0.002]} rotation={[0, 0, 0.08]} scale={[1.18, 0.85, 0.4]} geometry={geos.eyeEyeshadowGeo} material={assets.eyeshadowMat} />
                <mesh position={[0, 0, 0.002]} scale={[1.14, 1.12, 0.5]} geometry={geos.eyeScleraGeo} material={assets.scleraMat} />
                <mesh position={[0, 0, 0.005]} scale={[0.98, 1.08, 0.5]} geometry={geos.eyeIrisGeo} material={assets.irisMat} />
                <group ref={leftPupilGroupRef}>
                  <mesh ref={leftPupilMeshRef} position={[0, 0.004, 0.009]} scale={[0.88, 1.12, 0.5]} geometry={geos.eyePupilGeo} material={assets.pupilMat} />
                  <mesh position={[-0.024, 0.028, 0.013]} scale={[1.15, 0.9, 1]} material={assets.catchlightMat}>
                    <circleGeometry args={[0.017, 14]} />
                  </mesh>
                  <mesh position={[0.022, -0.024, 0.013]} material={assets.catchlightMat}>
                    <circleGeometry args={[0.0085, 10]} />
                  </mesh>
                  <mesh ref={leftStarGlintRef} position={[-0.018, 0.022, 0.014]} scale={0.001} geometry={geos.star4Geo} material={assets.starGlintMat} />
                </group>
                <mesh position={[0, 0, 0.004]} rotation={[Math.PI / 2, 0, 0]} scale={[1.0, 0.22, 1.08]} material={assets.corneaMat}>
                  <sphereGeometry args={[0.078, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
                </mesh>
                <mesh ref={leftEyelashRef} position={[0, 0, 0.026]} geometry={geos.leftEyelashGeo} material={assets.jetBlack} />
                <mesh
                  ref={leftEyelidRef}
                  position={[0, 0.088, 0.005]}
                  scale={[1.18, 0.01, 0.16]}
                  material={assets.snowFur}
                  visible={false}
                >
                  <sphereGeometry args={[0.088, 16, 12]} />
                </mesh>
                <mesh
                  ref={leftLowerLidRef}
                  position={[0, -0.072, 0.006]}
                  scale={[1.12, 0.01, 0.16]}
                  material={assets.snowFur}
                  visible={false}
                >
                  <sphereGeometry args={[0.084, 14, 10]} />
                </mesh>
              </group>
              <mesh ref={leftHappyEyeRef} position={[0, -0.01, 0.02]} rotation={[0, 0, 0.08]} material={assets.jetBlack} visible={false}>
                <torusGeometry args={[0.06, 0.015, 10, 18, Math.PI]} />
              </mesh>
            </group>

            {/* Right Eye */}
            <group position={[0.145, 0.025, 0.34]} rotation={[0.02, 0.26, 0]}>
              <group ref={rightOpenEyeRef}>
                <mesh position={[0, 0.034, -0.002]} rotation={[0, 0, -0.08]} scale={[1.18, 0.85, 0.4]} geometry={geos.eyeEyeshadowGeo} material={assets.eyeshadowMat} />
                <mesh position={[0, 0, 0.002]} scale={[1.14, 1.12, 0.5]} geometry={geos.eyeScleraGeo} material={assets.scleraMat} />
                <mesh position={[0, 0, 0.005]} scale={[0.98, 1.08, 0.5]} geometry={geos.eyeIrisGeo} material={assets.irisMat} />
                <group ref={rightPupilGroupRef}>
                  <mesh ref={rightPupilMeshRef} position={[0, 0.004, 0.009]} scale={[0.88, 1.12, 0.5]} geometry={geos.eyePupilGeo} material={assets.pupilMat} />
                  <mesh position={[-0.024, 0.028, 0.013]} scale={[1.15, 0.9, 1]} material={assets.catchlightMat}>
                    <circleGeometry args={[0.017, 14]} />
                  </mesh>
                  <mesh position={[0.022, -0.024, 0.013]} material={assets.catchlightMat}>
                    <circleGeometry args={[0.0085, 10]} />
                  </mesh>
                  <mesh ref={rightStarGlintRef} position={[-0.018, 0.022, 0.014]} scale={0.001} geometry={geos.star4Geo} material={assets.starGlintMat} />
                </group>
                <mesh position={[0, 0, 0.004]} rotation={[Math.PI / 2, 0, 0]} scale={[1.0, 0.22, 1.08]} material={assets.corneaMat}>
                  <sphereGeometry args={[0.078, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
                </mesh>
                <mesh ref={rightEyelashRef} position={[0, 0, 0.026]} geometry={geos.rightEyelashGeo} material={assets.jetBlack} />
                <mesh
                  ref={rightEyelidRef}
                  position={[0, 0.088, 0.005]}
                  scale={[1.18, 0.01, 0.16]}
                  material={assets.snowFur}
                  visible={false}
                >
                  <sphereGeometry args={[0.088, 16, 12]} />
                </mesh>
                <mesh
                  ref={rightLowerLidRef}
                  position={[0, -0.072, 0.006]}
                  scale={[1.12, 0.01, 0.16]}
                  material={assets.snowFur}
                  visible={false}
                >
                  <sphereGeometry args={[0.084, 14, 10]} />
                </mesh>
              </group>
              <mesh ref={rightHappyEyeRef} position={[0, -0.01, 0.02]} rotation={[0, 0, -0.08]} material={assets.jetBlack} visible={false}>
                <torusGeometry args={[0.06, 0.015, 10, 18, Math.PI]} />
              </mesh>
            </group>

            {/* Jet-Black Bean Eyebrows */}
            <mesh
              ref={leftBrowRef}
              position={[-0.105, 0.145, 0.312]}
              rotation={[-0.25, -0.22, 0.12]}
              scale={[0.85, 1.35, 0.55]}
              material={assets.jetBlack}
            >
              <sphereGeometry args={[0.024, 12, 10]} />
            </mesh>
            <mesh
              ref={rightBrowRef}
              position={[0.105, 0.145, 0.312]}
              rotation={[-0.25, 0.22, -0.12]}
              scale={[0.85, 1.35, 0.55]}
              material={assets.jetBlack}
            >
              <sphereGeometry args={[0.024, 12, 10]} />
            </mesh>
          </group>
        </group>

        {/* ── Articulated Posterior Lumbar/Pelvis Spine ── */}
        <group ref={pelvisRef} position={[0, 0.35, -0.12]}>
          <mesh position={[0, 0.0, -0.02]} geometry={geos.pelvisGeo} material={assets.bodyFurMat} />

          {/* Dorsal Spine Crystal Cluster */}
          <group position={[0, 0.21, -0.1]}>
            <mesh position={[0, 0.08, -0.02]} rotation={[-0.65, 0, 0]} material={assets.starryHornMat}>
              <coneGeometry args={[0.055, 0.22, 6]} />
            </mesh>
            <mesh position={[-0.07, 0.04, 0.01]} rotation={[-0.55, 0, 0.42]} material={assets.crystalTipMat}>
              <coneGeometry args={[0.036, 0.14, 6]} />
            </mesh>
            <mesh position={[0.07, 0.04, 0.01]} rotation={[-0.55, 0, -0.42]} material={assets.crystalTipMat}>
              <coneGeometry args={[0.036, 0.14, 6]} />
            </mesh>
          </group>

          {/* Tail-Base Waist Ruff Plumes */}
          {[-0.14, 0, 0.14].map((xPos, idx) => (
            <mesh
              key={idx}
              position={[xPos, 0.13, -0.13]}
              rotation={[0.75, xPos * 1.4, -xPos * 1.2]}
              scale={[0.72, 0.68, 0.72]}
              geometry={geos.furLockGeo}
              material={assets.chestLockMat}
            />
          ))}

          {/* Hind 3-Joint Digitigrade Legs + Detailed 4-Toe Cat Paws */}
          {[
            { ref: blLegRef, lowerRef: blLowerRef, pawRef: blPawRef, pos: [-0.18, -0.14, -0.01] as [number, number, number], mirror: -1, rad: 0.078 },
            { ref: brLegRef, lowerRef: brLowerRef, pawRef: brPawRef, pos: [0.18, -0.14, -0.01] as [number, number, number], mirror: 1, rad: 0.078 },
          ].map((leg, lIdx) => (
            <group key={lIdx} ref={leg.ref} position={leg.pos}>
              <mesh geometry={geos.hindUpperLimbGeo} material={assets.legFurMat} />
              <mesh
                position={[leg.mirror * 0.055, 0.02, -0.025]}
                rotation={[0.25, leg.mirror * 0.6, leg.mirror * -0.55]}
                scale={[0.52, 0.52, 0.52]}
                geometry={geos.furLockGeo}
                material={assets.pastelBlueFur}
              />
              {LEG_CRYSTALS.map((c, cIdx) => (
                <mesh
                  key={cIdx}
                  position={[leg.mirror * c.pos[0], c.pos[1], c.pos[2]]}
                  rotation={[c.rot[0], leg.mirror * c.rot[1], leg.mirror * c.rot[2]]}
                  scale={c.scale}
                  geometry={geos.diamondCrystalGeo}
                  material={cIdx % 2 === 0 ? assets.crystalMat : assets.crystalTipMat}
                />
              ))}
              <group ref={leg.lowerRef} position={[0, -0.095, 0]}>
                {ANKLE_CUFF_ANGLES.map((ang, aIdx) => (
                  <mesh
                    key={aIdx}
                    position={[leg.mirror * 0.036, 0.01, Math.sin(ang) * 0.035]}
                    rotation={[Math.sin(ang) * 0.35, leg.mirror * 0.4, leg.mirror * -0.45]}
                    scale={[0.32, 0.26, 0.32]}
                    geometry={geos.furLockGeo}
                    material={assets.jetBlack}
                  />
                ))}
                <mesh geometry={geos.hindLowerLimbGeo} material={assets.jetBlack} />
                <group ref={leg.pawRef} position={[0, -0.095, 0.024]}>
                  <mesh position={[0, -0.01, 0.008]} scale={[1.1, 0.72, 1.24]} material={assets.jetBlack}>
                    <sphereGeometry args={[leg.rad * 1.02, 14, 12]} />
                  </mesh>
                  <mesh position={[0, -0.038, 0.015]} scale={[0.78, 0.35, 0.78]} material={assets.pawBeanMat}>
                    <sphereGeometry args={[0.042, 10, 8]} />
                  </mesh>
                  {PAW_TOE_X.map((tx, tIdx) => (
                    <group key={tIdx} position={[tx, -0.022, PAW_TOE_Z[tIdx]]}>
                      <mesh scale={[0.82, 0.88, 1.1]} material={assets.jetBlack}>
                        <sphereGeometry args={[0.0175, 8, 8]} />
                      </mesh>
                      <mesh position={[0, -0.014, 0.002]} scale={[0.72, 0.4, 0.78]} material={assets.pawBeanMat}>
                        <sphereGeometry args={[0.012, 6, 6]} />
                      </mesh>
                    </group>
                  ))}
                </group>
              </group>
            </group>
          ))}

          {/* Nine Voluminous 3-Segment Silk-Flowing Crystal-Studded Tails */}
          <group position={[0, -0.27, 0.08]}>
            {TAIL_CONFIGS.map((cfg, i) => (
              <group
                key={i}
                ref={(el) => {
                  tailBaseRefs.current[i] = el;
                }}
                position={cfg.pos}
                rotation={[cfg.pitchBack, 0, cfg.fanRoll]}
                scale={cfg.scale}
              >
                <group rotation={[0, cfg.curlYaw, 0]}>
                  <mesh geometry={geos.tailSeg0Geo} material={assets.tailFurMat} />
                  <group
                    ref={(el) => {
                      tailMidRefs.current[i] = el;
                    }}
                    position={geos.tailPivot1}
                  >
                    <mesh geometry={geos.tailSeg1Geo} material={assets.tailFurMat} />
                    {TAIL_MID_CRYSTAL_SLOTS.map((slot, cIdx) => (
                      <mesh
                        key={cIdx}
                        position={slot.pos}
                        rotation={slot.rot}
                        scale={slot.scale}
                        geometry={geos.diamondCrystalGeo}
                        material={slot.highlight ? assets.crystalTipMat : assets.crystalMat}
                      />
                    ))}
                    <group
                      ref={(el) => {
                        tailTipRefs.current[i] = el;
                      }}
                      position={geos.tailPivot2Rel}
                    >
                      <mesh geometry={geos.tailSeg2Geo} material={assets.tailFurMat} />
                      {TAIL_TIP_CRYSTAL_SLOTS.map((slot, cIdx) => (
                        <mesh
                          key={cIdx}
                          position={slot.pos}
                          rotation={slot.rot}
                          scale={slot.scale}
                          geometry={geos.diamondCrystalGeo}
                          material={slot.highlight ? assets.crystalTipMat : assets.crystalMat}
                        >
                          {slot.edged && <lineSegments geometry={geos.diamondEdgesGeo} material={assets.crystalEdgeMat} />}
                        </mesh>
                      ))}
                    </group>
                  </group>
                </group>
              </group>
            ))}
          </group>
        </group>
      </group>
    </>
  );
}
