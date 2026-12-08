"use client";

import React, { Component, useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import {
  AUTONOMOUS_IDLE_POOL,
  Expression,
  IdleActionType,
  PetZone,
  PostureType,
  SharedRuntimeRef,
  TRICK_SEQUENCE,
} from "./kitsune/types";
import { applyStudioEnvironment } from "./kitsune/shaders";
import { AzuriteModel } from "./kitsune/AzuriteModel";

/* ─── WebGL Error Boundary ────────────────────────────────────────────────── */
class CanvasErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function classifyPetZone(
  localX: number,
  localY: number,
  idleAction: IdleActionType,
  trick: string
): PetZone {
  if (idleAction === "cuddleRoll" || trick === "cuddleRoll") {
    return "belly";
  }
  if (localY < -0.24 && Math.abs(localX) < 0.36) return "crown";
  if (localY < -0.16 && Math.abs(localX) >= 0.36) return "ears";
  if (Math.hypot(localX, localY - 0.04) < 0.25) return "nose";
  if (localY > 0.24) return "chin";
  if (localX < -0.24) return "cheekLeft";
  if (localX > 0.24) return "cheekRight";
  return "crown";
}

function pickWeightedIdle(
  posture: PostureType,
  isReading: boolean,
  lastAction: IdleActionType
) {
  const candidates = AUTONOMOUS_IDLE_POOL.filter((item) => {
    if (posture === "sitting" && !item.seatedOk) return false;
    if (isReading && !item.calmOk) return false;
    return true;
  });
  const withoutLast = candidates.filter((c) => c.action !== lastAction);
  const pool = withoutLast.length > 0 ? withoutLast : candidates;
  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of pool) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return pool[0];
}

/* ─── Interactive Floating Overlay Wrapper ────────────────────────────────── */
export function KitsuneCompanion() {
  const containerRef = useRef<HTMLDivElement>(null);
  const summonRippleRef = useRef<HTMLDivElement>(null);
  const posRef = useRef({ x: 0, y: 0 });
  const targetRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ x: 0, y: 0 });
  const prevVelRef = useRef({ x: 0, y: 0 });
  const viewportRef = useRef({ w: 1280, h: 720, size: 216 });
  const mouseSpeedRef = useRef({ x: 0, y: 0, vx: 0, at: 0 });
  const petMotionRef = useRef({ x: 0, y: 0, at: 0 });
  const dragRef = useRef({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    startPosX: 0,
    startPosY: 0,
    lastClientX: 0,
    lastClientY: 0,
    lastMoveAt: 0,
    pauseRoamingUntil: 0,
  });
  const roamTimerRef = useRef(0);
  const walkArcPhaseRef = useRef(0);
  const walkDelayRef = useRef(0);
  const idleTimerRef = useRef(0);
  const nextIdleMicroAtRef = useRef(3.5);
  const nextDreamTwitchAtRef = useRef(15.0);
  const lastIdleActionRef = useRef<IdleActionType>("none");
  const loafTransitionedRef = useRef(false);
  const trickIndexRef = useRef(0);
  const exprResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPetBurstAtRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const lastUserActivityAtRef = useRef(0);
  const hiddenAtRef = useRef<number | null>(null);
  const envCleanupRef = useRef<(() => void) | null>(null);
  const resumeLoopRef = useRef<(() => void) | null>(null);
  const hasSelectionRef = useRef(false);
  const [pageVisible, setPageVisible] = useState(true);

  const runtimeRef = useRef<SharedRuntimeRef>({
    pointerX: 0,
    pointerY: 0,
    lastPointerMoveAt: 0,
    cursorProximity: 0,
    cursorStalkEnergy: 0,
    startleTimer: 0,

    affection: 0.25,
    energy: 0.85,
    curiosity: 0.3,

    facingYaw: -0.24,
    moveSpeed: 0,
    lateralVelX: 0,
    lateralVelY: 0,
    dragAccelX: 0,
    dragAccelY: 0,
    landingTimer: 0,
    landingStrength: 0.8,
    turnAnticipation: 0,
    isWalking: false,
    isDragging: false,
    dragHoldDuration: 0,

    isPetting: false,
    petZone: "none",
    petStrokeSpeed: 0,
    pettingDuration: 0,
    postPetTimer: 0,
    boopTimer: 0,
    wakeUpTimer: 0,

    scrollImpulse: 0,
    scrollDir: 0,
    burstEnergy: 0,
    flourishEnergy: 0,
    isUserReading: false,

    posture: "standing",
    expression: "curious",
    trick: "none",
    trickTimer: 0,
    trickDuration: 1,
    idleAction: "none",
    idleActionTimer: 0,
    idleActionDuration: 1,
  });

  const [isDraggingUI, setIsDraggingUI] = useState(false);

  const setTemporaryExpression = useCallback((expr: Expression, duration = 2400) => {
    runtimeRef.current.expression = expr;
    if (exprResetTimerRef.current) clearTimeout(exprResetTimerRef.current);
    exprResetTimerRef.current = setTimeout(() => {
      if (!runtimeRef.current.isPetting && !runtimeRef.current.isDragging) {
        runtimeRef.current.expression = "curious";
      }
    }, duration);
  }, []);

  const triggerSpiritPulse = useCallback((strength = 1.0) => {
    runtimeRef.current.burstEnergy = Math.min(1.4, Math.max(runtimeRef.current.burstEnergy, strength));
  }, []);

  const spawnSummonRipple = useCallback((clientX: number, clientY: number) => {
    const el = summonRippleRef.current;
    if (!el) return;
    el.style.left = `${clientX}px`;
    el.style.top = `${clientY}px`;
    el.classList.remove("kitsune-summon-ripple-active");
    // Force layout reflow so consecutive double-clicks retrigger the ripple cleanly
    void el.offsetWidth;
    el.classList.add("kitsune-summon-ripple-active");
  }, []);

  /**
   * Reader-First Side-Margin Waypoint Picker:
   * Keeps Azurite peacefully along the left/right edges so the central reading
   * column remains completely unobstructed. Only crosses between sides along the
   * bottom edge band when the viewport is wide and the reader has been idle.
   */
  const pickReaderFriendlyWaypoint = useCallback(
    (w: number, h: number, size: number, curX: number, curY: number, allowCrossPage: boolean) => {
      const pad = 12;
      const maxX = Math.max(pad, w - size - pad);
      const maxY = Math.max(84, h - size - pad);
      const onRightHalf = curX + size / 2 >= w / 2;
      const inCenterBand = curX > w * 0.18 && curX < w - size - w * 0.18;

      // If dropped in the middle of the page, gently drift back to the nearest side margin
      if (inCenterBand) {
        return {
          x: onRightHalf ? maxX : pad,
          y: Math.max(84, Math.min(maxY, curY)),
        };
      }

      const canCross = allowCrossPage && w >= 900 && Math.random() < 0.18;
      if (canCross) {
        // Cross gracefully along the bottom edge band so text lines are never blocked
        return {
          x: onRightHalf ? pad : maxX,
          y: Math.max(84, maxY - Math.random() * 26),
        };
      }

      // Stay on the current side margin and adjust vertically within the lower 45% band
      const bandMinY = Math.max(84, Math.min(maxY - 24, Math.round(h * 0.48)));
      let nextY = bandMinY + Math.random() * Math.max(12, maxY - bandMinY);
      if (Math.abs(nextY - curY) < 56 && maxY - bandMinY > 70) {
        nextY = curY > (bandMinY + maxY) * 0.5 ? bandMinY + 12 : maxY - 12;
      }
      return {
        x: onRightHalf ? maxX : pad,
        y: Math.round(Math.max(84, Math.min(maxY, nextY))),
      };
    },
    []
  );

  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const size = w < 640 ? 180 : 216;
      viewportRef.current = { w, h, size };
    };
    updateViewport();

    const init = viewportRef.current;
    const startX = Math.max(12, init.w - init.size - 16);
    const startY = Math.max(84, init.h - init.size - 16);
    posRef.current = { x: startX, y: startY };
    targetRef.current = { x: startX, y: startY };
    lastScrollYRef.current = window.scrollY;
    lastUserActivityAtRef.current = performance.now();

    if (containerRef.current) {
      containerRef.current.style.transform = `translate3d(${startX}px, ${startY}px, 0)`;
    }

    const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersReducedMotion = reducedMotionMq.matches;
    const onReduceChange = () => {
      prefersReducedMotion = reducedMotionMq.matches;
    };
    reducedMotionMq.addEventListener("change", onReduceChange);

    roamTimerRef.current = 32 + Math.random() * 18;

    let animId = 0;
    let lastTime = performance.now();

    const updatePointerTracking = (clientX: number, clientY: number) => {
      const { size } = viewportRef.current;
      const cx = posRef.current.x + size / 2;
      const cy = posRef.current.y + size / 2;
      const distToKit = Math.hypot(clientX - cx, clientY - cy);
      const proximity = distToKit < 240 ? 1 - distToKit / 240 : 0;
      const rt = runtimeRef.current;
      rt.cursorProximity = proximity;

      const isSleepingPosture =
        rt.posture === "loafing" || rt.posture === "curledSleep" || rt.expression === "sleepy";

      if (distToKit < 220 || dragRef.current.active) {
        idleTimerRef.current = 0;
        loafTransitionedRef.current = false;
        if (isSleepingPosture) {
          rt.wakeUpTimer = 0.85;
          rt.posture = "sitting";
          rt.expression = "curious";
        }
      }

      if (!isSleepingPosture || distToKit < 220 || dragRef.current.active) {
        if (!rt.isPetting) {
          const dx = (clientX - cx) / Math.max(160, window.innerWidth * 0.35);
          const dy = (clientY - cy) / Math.max(160, window.innerHeight * 0.35);
          rt.pointerX = Math.max(-1, Math.min(1, dx));
          rt.pointerY = Math.max(-1, Math.min(1, dy));
        }
        rt.lastPointerMoveAt = performance.now();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const now = performance.now();
      const prevMouse = mouseSpeedRef.current;
      const mDt = Math.max(0.008, (now - prevMouse.at) / 1000);
      const stepDx = e.clientX - prevMouse.x;
      const stepDy = e.clientY - prevMouse.y;
      const cursorSpeed = Math.hypot(stepDx, stepDy) / mDt;
      const reversedX = stepDx * prevMouse.vx < 0;
      mouseSpeedRef.current = { x: e.clientX, y: e.clientY, vx: stepDx, at: now };

      updatePointerTracking(e.clientX, e.clientY);

      if (dragRef.current.active) {
        const segDt = Math.max(0.008, (now - dragRef.current.lastMoveAt) / 1000);
        const dragStepDx = e.clientX - dragRef.current.lastClientX;
        const dragStepDy = e.clientY - dragRef.current.lastClientY;
        const nextVx = THREE.MathUtils.clamp(dragStepDx / (segDt * 750), -1, 1);
        const nextVy = THREE.MathUtils.clamp(dragStepDy / (segDt * 750), -1, 1);
        runtimeRef.current.dragAccelX = THREE.MathUtils.clamp((nextVx - prevVelRef.current.x) * 2.2, -1, 1);
        runtimeRef.current.dragAccelY = THREE.MathUtils.clamp((nextVy - prevVelRef.current.y) * 2.2, -1, 1);
        velRef.current.x = nextVx;
        velRef.current.y = nextVy;
        prevVelRef.current.x = nextVx;
        prevVelRef.current.y = nextVy;

        dragRef.current.lastClientX = e.clientX;
        dragRef.current.lastClientY = e.clientY;
        dragRef.current.lastMoveAt = now;

        const dx = e.clientX - dragRef.current.startClientX;
        const dy = e.clientY - dragRef.current.startClientY;
        if (Math.hypot(dx, dy) >= 6) dragRef.current.moved = true;
        const { w, h, size } = viewportRef.current;
        const nx = Math.max(4, Math.min(w - size - 4, dragRef.current.startPosX + dx));
        const ny = Math.max(84, Math.min(h - size - 4, dragRef.current.startPosY + dy));
        posRef.current.x = nx;
        posRef.current.y = ny;
        targetRef.current.x = nx;
        targetRef.current.y = ny;
        if (containerRef.current) {
          containerRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
        }
      } else {
        const { size } = viewportRef.current;
        const cx = posRef.current.x + size / 2;
        const cy = posRef.current.y + size / 2;
        const distToKit = Math.hypot(e.clientX - cx, e.clientY - cy);

        // Wiggling mouse near Azurite triggers cat feather-wand stalking + ekekek chatter
        if (distToKit < 250 && !runtimeRef.current.isPetting && (reversedX || cursorSpeed > 320)) {
          runtimeRef.current.cursorStalkEnergy = Math.min(
            1.0,
            runtimeRef.current.cursorStalkEnergy + (reversedX ? 0.34 : 0.14)
          );
          runtimeRef.current.posture = "standing";
          runtimeRef.current.curiosity = Math.min(1, runtimeRef.current.curiosity + 0.08);
        }

        // Fast swoop breeze rustles ears & wings (brief startle flinch if very fast close swoop)
        if (cursorSpeed > 1500 && !runtimeRef.current.isPetting && distToKit < 175) {
          velRef.current.x = THREE.MathUtils.clamp(velRef.current.x + Math.sign(stepDx) * 0.55, -1, 1);
          runtimeRef.current.scrollImpulse = Math.min(1, runtimeRef.current.scrollImpulse + 0.32);
          if (cursorSpeed > 2400 && runtimeRef.current.startleTimer <= 0) {
            runtimeRef.current.startleTimer = 0.45;
          }
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updatePointerTracking(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onMouseUpGlobal = () => {
      if (dragRef.current.active) {
        dragRef.current.active = false;
        runtimeRef.current.isDragging = false;
        setIsDraggingUI(false);
        dragRef.current.pauseRoamingUntil = performance.now() + 28000;
        if (dragRef.current.moved) {
          runtimeRef.current.landingTimer = 0.5;
          runtimeRef.current.landingStrength = 1.05;
          setTemporaryExpression("happy", 1800);
          triggerSpiritPulse(0.75);
        }
      }
    };

    const onResize = () => {
      updateViewport();
      const { w, h, size } = viewportRef.current;
      const clampX = (x: number) => Math.max(8, Math.min(w - size - 8, x));
      const clampY = (y: number) => Math.max(84, Math.min(h - size - 8, y));
      posRef.current.x = clampX(posRef.current.x);
      posRef.current.y = clampY(posRef.current.y);
      targetRef.current.x = clampX(targetRef.current.x);
      targetRef.current.y = clampY(targetRef.current.y);
      setTemporaryExpression("surprised", 1400);
      if (containerRef.current) {
        containerRef.current.style.transform = `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`;
      }
    };

    const onScroll = () => {
      const now = performance.now();
      const sy = window.scrollY;
      const rawDelta = sy - lastScrollYRef.current;
      const delta = Math.abs(rawDelta);
      lastScrollYRef.current = sy;
      if (delta > 10) {
        lastUserActivityAtRef.current = now;
        runtimeRef.current.isUserReading = true;
        runtimeRef.current.scrollImpulse = Math.min(0.65, runtimeRef.current.scrollImpulse + 0.2);
        runtimeRef.current.scrollDir = THREE.MathUtils.clamp(Math.sign(rawDelta) * 0.65, -1, 1);
        dragRef.current.pauseRoamingUntil = Math.max(dragRef.current.pauseRoamingUntil, now + 14000);
      }
    };

    const onKeyDown = () => {
      const now = performance.now();
      lastUserActivityAtRef.current = now;
      dragRef.current.pauseRoamingUntil = Math.max(dragRef.current.pauseRoamingUntil, now + 18000);
    };

    const onSelectionChange = () => {
      hasSelectionRef.current = (window.getSelection()?.toString().trim() ?? "") !== "";
    };

    const onVisibilityChange = () => {
      const visible = !document.hidden;
      setPageVisible(visible);
      if (!visible) {
        hiddenAtRef.current = performance.now();
        return;
      }
      resumeLoopRef.current?.();
      if (hiddenAtRef.current !== null) {
        const awayMs = performance.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (awayMs > 15000) {
          runtimeRef.current.wakeUpTimer = 0.75;
          runtimeRef.current.posture = "sitting";
          runtimeRef.current.idleAction = "slowBlink";
          runtimeRef.current.idleActionDuration = 1.65;
          runtimeRef.current.idleActionTimer = 1.65;
          setTemporaryExpression("happy", 2000);
          triggerSpiritPulse(0.6);
        }
      }
    };

    /**
     * Reader-Friendly Double-Click Summon:
     * Double-clicking on the side margins (or empty non-text background) glides Azurite
     * neatly to that side margin spot. Double-clicking readable text/code/math in the
     * central column or interactive controls is ignored so reading & word selection are unaffected.
     */
    const onDoubleClickWindow = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest("a, button, input, textarea, select, [role='dialog']") ||
          (window.getSelection()?.toString().trim() ?? "") !== "")
      ) {
        return;
      }

      const { w, h, size } = viewportRef.current;
      const inSideMargin = e.clientX < w * 0.24 || e.clientX > w * 0.76;
      if (
        !inSideMargin &&
        target?.closest("p, h1, h2, h3, h4, h5, h6, li, pre, code, blockquote, td, th, .katex, [contenteditable='true']")
      ) {
        return;
      }

      const goLeft = e.clientX < w / 2;
      const destX = goLeft ? 12 : Math.max(12, w - size - 14);
      const destY = Math.max(84, Math.min(h - size - 14, e.clientY - size / 2));

      spawnSummonRipple(e.clientX, e.clientY);

      targetRef.current = { x: destX, y: destY };
      walkDelayRef.current = 0.16;
      dragRef.current.pauseRoamingUntil = performance.now() + 24000;
      idleTimerRef.current = 0;
      loafTransitionedRef.current = false;
      runtimeRef.current.facingYaw = destX >= posRef.current.x ? 0.55 : -0.55;
      runtimeRef.current.posture = "standing";
      runtimeRef.current.idleAction = "none";
      runtimeRef.current.wakeUpTimer = 0.45;
      setTemporaryExpression("excited", 1800);
      triggerSpiritPulse(0.85);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("mouseup", onMouseUpGlobal, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown, { passive: true });
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("dblclick", onDoubleClickWindow);

    const tick = (now: number) => {
      if (document.hidden) {
        animId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const rt = runtimeRef.current;
      const { w, h, size } = viewportRef.current;

      if (rt.trickTimer > 0) {
        rt.trickTimer = Math.max(0, rt.trickTimer - dt);
        if (rt.trickTimer === 0) {
          rt.trick = "none";
        }
      }
      if (rt.idleActionTimer > 0) {
        rt.idleActionTimer = Math.max(0, rt.idleActionTimer - dt);
        if (rt.idleActionTimer === 0) {
          rt.idleAction = "none";
        }
      }
      if (rt.landingTimer > 0) {
        rt.landingTimer = Math.max(0, rt.landingTimer - dt);
      }
      if (rt.wakeUpTimer > 0) {
        rt.wakeUpTimer = Math.max(0, rt.wakeUpTimer - dt);
      }
      if (rt.startleTimer > 0) {
        rt.startleTimer = Math.max(0, rt.startleTimer - dt);
      }
      if (rt.boopTimer > 0) {
        rt.boopTimer = Math.max(0, rt.boopTimer - dt);
      }
      if (walkDelayRef.current > 0) {
        walkDelayRef.current = Math.max(0, walkDelayRef.current - dt);
      }

      if (rt.isPetting && !rt.isDragging) {
        rt.pettingDuration += dt;
        rt.affection = Math.min(1, rt.affection + dt * 0.06);
      } else {
        rt.pettingDuration = 0;
        rt.affection = Math.max(0.2, rt.affection - dt * 0.004);
      }
      if (rt.isDragging) {
        rt.dragHoldDuration += dt;
      } else {
        rt.dragHoldDuration = 0;
      }
      if (rt.postPetTimer > 0) {
        rt.postPetTimer = Math.max(0, rt.postPetTimer - dt);
      }
      if (now - rt.lastPointerMoveAt > 1200) {
        rt.cursorProximity = Math.max(0, rt.cursorProximity - dt * 0.65);
      }
      if (now - lastUserActivityAtRef.current > 6000) {
        rt.isUserReading = false;
      }

      rt.scrollImpulse = Math.max(0, rt.scrollImpulse - dt * 2.2);
      rt.scrollDir *= Math.exp(-dt * 2.8);
      rt.burstEnergy = Math.max(0, rt.burstEnergy - dt * 1.15);
      rt.flourishEnergy = Math.max(0, rt.flourishEnergy - dt * 0.85);
      rt.cursorStalkEnergy = Math.max(0, rt.cursorStalkEnergy - dt * 0.75);
      rt.petStrokeSpeed = Math.max(0, rt.petStrokeSpeed - dt * 2.5);
      rt.dragAccelX *= Math.exp(-dt * 8);
      rt.dragAccelY *= Math.exp(-dt * 8);

      idleTimerRef.current += dt;

      const velDecay = Math.exp(-dt * 8);
      velRef.current.x *= velDecay;
      velRef.current.y *= velDecay;

      if (!rt.isDragging && !prefersReducedMotion) {
        const dx = targetRef.current.x - posRef.current.x;
        const dy = targetRef.current.y - posRef.current.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 2.5 && walkDelayRef.current <= 0) {
          rt.isWalking = true;
          rt.posture = "standing";
          rt.idleAction = "none";
          loafTransitionedRef.current = false;
          walkArcPhaseRef.current += dt * 4.2;

          // Clear central column slightly faster if user starts scrolling while Azurite is crossing
          const inCenterBand =
            posRef.current.x > w * 0.2 && posRef.current.x < w - size - w * 0.2;
          const courtesyBoost = inCenterBand && rt.isUserReading ? 1.35 : 1.0;
          const targetSpeed = Math.min(185, Math.max(52, dist * 1.55)) * courtesyBoost;
          const step = Math.min(dist, targetSpeed * dt);
          const dirX = dx / dist;
          const dirY = dy / dist;
          const arcFactor = dist > 24 ? Math.sin(walkArcPhaseRef.current) * 0.14 : 0;
          const vx = (dirX - dirY * arcFactor) * (step / Math.max(dt, 0.001));
          const vy = (dirY + dirX * arcFactor) * (step / Math.max(dt, 0.001));
          posRef.current.x = Math.max(
            4,
            Math.min(w - size - 4, posRef.current.x + (dirX - dirY * arcFactor) * step)
          );
          posRef.current.y = Math.max(
            84,
            Math.min(h - size - 4, posRef.current.y + (dirY + dirX * arcFactor) * step)
          );

          velRef.current.x = THREE.MathUtils.clamp(vx / 185, -1, 1);
          velRef.current.y = THREE.MathUtils.clamp(vy / 185, -1, 1);
          rt.moveSpeed = THREE.MathUtils.lerp(rt.moveSpeed, Math.min(1, targetSpeed / 185), Math.min(1, dt * 8));
          rt.facingYaw = dx >= 0 ? 0.54 : -0.54;

          if (containerRef.current) {
            containerRef.current.style.transform = `translate3d(${posRef.current.x.toFixed(1)}px, ${posRef.current.y.toFixed(1)}px, 0)`;
          }
        } else {
          rt.moveSpeed = THREE.MathUtils.lerp(rt.moveSpeed, 0, Math.min(1, dt * 9));
          if (rt.isWalking && dist <= 2.5) {
            rt.isWalking = false;
            rt.landingTimer = 0.34;
            rt.landingStrength = 0.65;
            roamTimerRef.current = 34 + Math.random() * 28;
          }
          const onRightHalf = posRef.current.x + size / 2 > w / 2;
          if (walkDelayRef.current <= 0) {
            rt.facingYaw = onRightHalf ? -0.24 : 0.24;
          }

          // Natural 4-Stage Resting Posture Lifecycle (standing -> sitting -> yawn+loafing -> curledSleep)
          if (!rt.isPetting && rt.trick === "none") {
            if (idleTimerRef.current < 7.0) {
              rt.posture = "standing";
              loafTransitionedRef.current = false;
            } else if (idleTimerRef.current < 17.5) {
              rt.posture = "sitting";
              loafTransitionedRef.current = false;
            } else if (idleTimerRef.current < 28.0) {
              if (!loafTransitionedRef.current && rt.idleAction === "none") {
                loafTransitionedRef.current = true;
                rt.idleAction = "stretchYawn";
                rt.idleActionDuration = 2.4;
                rt.idleActionTimer = 2.4;
              }
              rt.posture = "loafing";
              if (rt.idleAction === "none") {
                rt.expression = "sleepy";
              }
            } else {
              rt.posture = "curledSleep";
              if (rt.idleAction === "none") {
                rt.expression = "sleepy";
              }
              // Occasional gentle dreaming paw/ear twitch while asleep
              if (
                rt.idleAction === "none" &&
                idleTimerRef.current >= nextDreamTwitchAtRef.current
              ) {
                rt.idleAction = "dreamTwitch";
                rt.idleActionDuration = 1.4;
                rt.idleActionTimer = 1.4;
                nextDreamTwitchAtRef.current = idleTimerRef.current + 14 + Math.random() * 10;
              }
            }
          }

          const hasSelection = hasSelectionRef.current;
          const readerIdleLong = now - lastUserActivityAtRef.current > 25000;

          if (
            now > dragRef.current.pauseRoamingUntil &&
            !hasSelection &&
            !rt.isPetting &&
            (rt.posture === "standing" || rt.posture === "sitting")
          ) {
            roamTimerRef.current -= dt;
            if (roamTimerRef.current <= 0) {
              const wp = pickReaderFriendlyWaypoint(
                w,
                h,
                size,
                posRef.current.x,
                posRef.current.y,
                readerIdleLong && !rt.isUserReading
              );
              targetRef.current = wp;
              walkDelayRef.current = 0.18;
              rt.facingYaw = wp.x >= posRef.current.x ? 0.54 : -0.54;
              roamTimerRef.current = 34 + Math.random() * 28;
            }
          }

          // Autonomous Cute Cat-Like Behavior Engine (Posture & Reading-Mode Aware!)
          if (
            idleTimerRef.current > 3.5 &&
            idleTimerRef.current < 16.5 &&
            !rt.isPetting &&
            rt.cursorStalkEnergy < 0.3 &&
            rt.trick === "none" &&
            rt.idleAction === "none" &&
            idleTimerRef.current >= nextIdleMicroAtRef.current
          ) {
            const picked = pickWeightedIdle(
              rt.posture,
              rt.isUserReading,
              lastIdleActionRef.current
            );
            lastIdleActionRef.current = picked.action;
            rt.idleAction = picked.action;
            rt.idleActionDuration = picked.duration;
            rt.idleActionTimer = picked.duration;
            nextIdleMicroAtRef.current =
              idleTimerRef.current + picked.duration + (rt.isUserReading ? 5.2 : 3.4) + Math.random() * 3.5;
          }
        }
      }

      rt.lateralVelX = velRef.current.x;
      rt.lateralVelY = velRef.current.y;

      if (!document.hidden) {
        animId = requestAnimationFrame(tick);
      } else {
        animId = 0;
      }
    };

    resumeLoopRef.current = () => {
      if (!document.hidden && animId === 0) {
        lastTime = performance.now();
        animId = requestAnimationFrame(tick);
      }
    };

    if (!document.hidden) {
      animId = requestAnimationFrame(tick);
    }

    return () => {
      if (animId !== 0) cancelAnimationFrame(animId);
      resumeLoopRef.current = null;
      reducedMotionMq.removeEventListener("change", onReduceChange);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("mouseup", onMouseUpGlobal);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("dblclick", onDoubleClickWindow);
      if (exprResetTimerRef.current) clearTimeout(exprResetTimerRef.current);
      if (envCleanupRef.current) {
        envCleanupRef.current();
        envCleanupRef.current = null;
      }
    };
  }, [pickReaderFriendlyWaypoint, setTemporaryExpression, spawnSummonRipple, triggerSpiritPulse]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    idleTimerRef.current = 0;
    loafTransitionedRef.current = false;
    const now = performance.now();
    dragRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: posRef.current.x,
      startPosY: posRef.current.y,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      lastMoveAt: now,
      pauseRoamingUntil: now + 28000,
    };
    runtimeRef.current.isDragging = true;
    runtimeRef.current.posture = "standing";
    runtimeRef.current.wakeUpTimer = 0;
    runtimeRef.current.idleAction = "none";
    runtimeRef.current.expression = "surprised";
    setIsDraggingUI(true);
  }, []);

  const handlePointerMoveHit = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragRef.current.active) {
        const now = performance.now();
        const segDt = Math.max(0.008, (now - dragRef.current.lastMoveAt) / 1000);
        const stepDx = e.clientX - dragRef.current.lastClientX;
        const stepDy = e.clientY - dragRef.current.lastClientY;
        const nextVx = THREE.MathUtils.clamp(stepDx / (segDt * 750), -1, 1);
        const nextVy = THREE.MathUtils.clamp(stepDy / (segDt * 750), -1, 1);
        runtimeRef.current.dragAccelX = THREE.MathUtils.clamp((nextVx - prevVelRef.current.x) * 2.2, -1, 1);
        runtimeRef.current.dragAccelY = THREE.MathUtils.clamp((nextVy - prevVelRef.current.y) * 2.2, -1, 1);
        velRef.current.x = nextVx;
        velRef.current.y = nextVy;
        prevVelRef.current.x = nextVx;
        prevVelRef.current.y = nextVy;

        dragRef.current.lastClientX = e.clientX;
        dragRef.current.lastClientY = e.clientY;
        dragRef.current.lastMoveAt = now;

        const dx = e.clientX - dragRef.current.startClientX;
        const dy = e.clientY - dragRef.current.startClientY;
        if (Math.hypot(dx, dy) >= 6) dragRef.current.moved = true;
        const { w, h, size } = viewportRef.current;
        const nx = Math.max(4, Math.min(w - size - 4, dragRef.current.startPosX + dx));
        const ny = Math.max(84, Math.min(h - size - 4, dragRef.current.startPosY + dy));
        posRef.current.x = nx;
        posRef.current.y = ny;
        targetRef.current.x = nx;
        targetRef.current.y = ny;
        if (containerRef.current) {
          containerRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
        }
        return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const petLocalX = THREE.MathUtils.clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1, 1);
      const petLocalY = THREE.MathUtils.clamp(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1, -1, 1);

      const now = performance.now();
      const pmDt = Math.max(0.01, (now - petMotionRef.current.at) / 1000);
      const pmDist = Math.hypot(e.clientX - petMotionRef.current.x, e.clientY - petMotionRef.current.y);
      petMotionRef.current = { x: e.clientX, y: e.clientY, at: now };

      const rt = runtimeRef.current;
      rt.pointerX = petLocalX;
      rt.pointerY = petLocalY;
      rt.lastPointerMoveAt = now;
      rt.petStrokeSpeed = THREE.MathUtils.clamp((pmDist / pmDt) / 420, 0, 1);
      rt.petZone = classifyPetZone(petLocalX, petLocalY, rt.idleAction, rt.trick);
      rt.isPetting = true;
      rt.postPetTimer = 0;
      rt.expression = rt.pettingDuration > 1.2 ? "bliss" : "happy";
      if (rt.idleAction !== "cuddleRoll") {
        rt.idleAction = "none";
      }
      idleTimerRef.current = 0;
      loafTransitionedRef.current = false;
      dragRef.current.pauseRoamingUntil = Math.max(dragRef.current.pauseRoamingUntil, now + 14000);

      if (now - lastPetBurstAtRef.current > 420) {
        lastPetBurstAtRef.current = now;
        triggerSpiritPulse(0.6);
      }
    },
    [triggerSpiritPulse]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      const wasMoved = dragRef.current.moved;
      dragRef.current.active = false;
      runtimeRef.current.isDragging = false;
      setIsDraggingUI(false);

      idleTimerRef.current = 0;
      loafTransitionedRef.current = false;
      if (!wasMoved) {
        const rect = e.currentTarget.getBoundingClientRect();
        const localX = THREE.MathUtils.clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1, 1);
        const localY = THREE.MathUtils.clamp(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1, -1, 1);
        const rt = runtimeRef.current;
        rt.affection = Math.min(1, rt.affection + 0.08);

        if (rt.idleAction === "cuddleRoll" || rt.trick === "cuddleRoll") {
          // Belly tickle kick!
          setTemporaryExpression("bliss", 2000);
          triggerSpiritPulse(0.95);
        } else if (Math.hypot(localX, localY - 0.04) < 0.34) {
          // Cute interactive nose boop!
          rt.posture = "standing";
          rt.trick = "noseBoop";
          rt.trickDuration = 1.15;
          rt.trickTimer = 1.15;
          rt.boopTimer = 0.55;
          rt.idleAction = "none";
          setTemporaryExpression("surprised", 1300);
          triggerSpiritPulse(0.9);
        } else {
          const item = TRICK_SEQUENCE[trickIndexRef.current % TRICK_SEQUENCE.length];
          trickIndexRef.current += 1;
          rt.posture = "standing";
          rt.trick = item.trick;
          rt.trickDuration = item.duration;
          rt.trickTimer = item.duration;
          rt.idleAction = "none";
          setTemporaryExpression(item.expression, 2600);
          triggerSpiritPulse(0.95);
        }
      } else {
        runtimeRef.current.posture = "standing";
        runtimeRef.current.landingTimer = 0.5;
        runtimeRef.current.landingStrength = 1.05;
        setTemporaryExpression("happy", 1800);
        triggerSpiritPulse(0.7);
      }
    },
    [setTemporaryExpression, triggerSpiritPulse]
  );

  const handleDoubleClickKit = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const rt = runtimeRef.current;
      idleTimerRef.current = 0;
      loafTransitionedRef.current = false;
      rt.posture = "standing";
      rt.trick = "auroraFlourish";
      rt.trickDuration = 2.35;
      rt.trickTimer = 2.35;
      rt.idleAction = "none";
      rt.flourishEnergy = 1.2;
      rt.affection = Math.min(1, rt.affection + 0.14);
      setTemporaryExpression("excited", 2600);
      triggerSpiritPulse(1.25);
    },
    [setTemporaryExpression, triggerSpiritPulse]
  );

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const localX = THREE.MathUtils.clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1, 1);
      const localY = THREE.MathUtils.clamp(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1, -1, 1);
      const rt = runtimeRef.current;
      rt.pointerX = localX;
      rt.pointerY = localY;
      rt.petZone = classifyPetZone(localX, localY, rt.idleAction, rt.trick);
      if (rt.posture === "loafing" || rt.posture === "curledSleep") {
        rt.wakeUpTimer = 0.75;
        rt.posture = "sitting";
      }
      rt.isPetting = true;
      rt.pettingDuration = 0;
      rt.postPetTimer = 0;
      rt.expression = "happy";
      if (rt.idleAction !== "cuddleRoll") {
        rt.idleAction = "none";
      }
      idleTimerRef.current = 0;
      loafTransitionedRef.current = false;
      dragRef.current.pauseRoamingUntil = Math.max(dragRef.current.pauseRoamingUntil, performance.now() + 14000);
      triggerSpiritPulse(0.65);
    },
    [triggerSpiritPulse]
  );

  const handlePointerLeave = useCallback(() => {
    const rt = runtimeRef.current;
    const hadLongPet = rt.pettingDuration > 0.35;
    rt.isPetting = false;
    rt.petZone = "none";
    rt.pettingDuration = 0;
    if (!rt.isDragging && hadLongPet) {
      rt.postPetTimer = 0.65;
    }
    if (!rt.isDragging && rt.trick === "none") {
      rt.expression = "curious";
    }
  }, []);

  return (
    <>
      {/* Fleeting Pointer-Events-None Frost Summon Ripple */}
      <div ref={summonRippleRef} aria-hidden="true" className="kitsune-summon-ripple" />

      <div
        ref={containerRef}
        style={{ transform: "translate3d(0px, 0px, 0)" }}
        className="kitsune-companion-root fixed top-0 left-0 z-40 w-[180px] h-[180px] sm:w-[216px] sm:h-[216px] pointer-events-none select-none will-change-transform"
      >
        {/* Subtle Ground Frost Halo */}
        <div
          className="absolute bottom-6 left-1/2 -translate-x-1/2 w-16 h-3 rounded-full pointer-events-none blur-sm opacity-40"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(125,211,252,0.5), rgba(167,139,250,0.28), transparent 75%)",
          }}
        />

        {/* 3D WebGL Canvas */}
        <CanvasErrorBoundary>
          <Canvas
            frameloop={pageVisible ? "always" : "never"}
            dpr={[1, 2]}
            camera={{ position: [0, 0.55, 5.65], fov: 35 }}
            gl={{
              alpha: true,
              antialias: true,
              powerPreference: "high-performance",
              toneMapping: THREE.NoToneMapping,
            }}
            onCreated={({ gl, scene }) => {
              if (envCleanupRef.current) envCleanupRef.current();
              envCleanupRef.current = applyStudioEnvironment(gl, scene);
            }}
            className="w-full h-full pointer-events-none"
          >
            <ambientLight intensity={1.2} />
            <hemisphereLight args={["#eff8ff", "#3b2e75", 1.15]} />
            <directionalLight position={[3.2, 4.8, 4.5]} intensity={1.55} color="#ffffff" />
            <directionalLight position={[-3.2, 2.5, -2.5]} intensity={1.15} color="#a5f3fc" />
            <pointLight position={[0, 1.3, 2.4]} intensity={0.75} color="#c084fc" />
            <AzuriteModel runtime={runtimeRef} />
          </Canvas>
        </CanvasErrorBoundary>

        {/* Compact Circular Hit Area (Only intercepts pointer/touch right on the Kitsune) */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Interact with Azurite the Nine-Tailed Kitsune"
          data-cursor="kitsune"
          data-kitsune-dragging={isDraggingUI ? "true" : "false"}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMoveHit}
          onPointerUp={handlePointerUp}
          onDoubleClick={handleDoubleClickKit}
          onPointerCancel={() => {
            dragRef.current.active = false;
            runtimeRef.current.isDragging = false;
            runtimeRef.current.isPetting = false;
            runtimeRef.current.petZone = "none";
            runtimeRef.current.pettingDuration = 0;
            runtimeRef.current.postPetTimer = 0;
            setIsDraggingUI(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              idleTimerRef.current = 0;
              loafTransitionedRef.current = false;
              const item = TRICK_SEQUENCE[trickIndexRef.current % TRICK_SEQUENCE.length];
              trickIndexRef.current += 1;
              runtimeRef.current.posture = "standing";
              runtimeRef.current.trick = item.trick;
              runtimeRef.current.trickDuration = item.duration;
              runtimeRef.current.trickTimer = item.duration;
              runtimeRef.current.idleAction = "none";
              setTemporaryExpression(item.expression, 2600);
              triggerSpiritPulse(0.95);
            }
          }}
          className={`pointer-events-auto absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[72px] h-[72px] sm:w-[86px] sm:h-[86px] rounded-full touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-quantum/60 ${
            isDraggingUI ? "cursor-grabbing" : "cursor-grab"
          }`}
        />
      </div>
    </>
  );
}
