"use client";

import { useCallback, useSyncExternalStore } from "react";

export type CelestialQuality = "high" | "balanced" | "lite";
export type CelestialQualitySetting = "auto" | CelestialQuality;

const STORAGE_KEY = "celestial-quality-tier";
const EVENT_NAME = "celestial-quality-change";

interface NavigatorExtended extends Navigator {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
}

export function detectDefaultQuality(): CelestialQuality {
  if (typeof window === "undefined") return "balanced";
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return "lite";
    }
    const nav = navigator as NavigatorExtended;
    if (nav.connection?.saveData === true) {
      return "lite";
    }
    if (
      (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4) ||
      (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) ||
      window.innerWidth < 768
    ) {
      return "balanced";
    }
  } catch {
    return "balanced";
  }
  return "high";
}

function getSettingSnapshot(): CelestialQualitySetting {
  if (typeof window === "undefined") return "auto";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "high" || raw === "balanced" || raw === "lite" || raw === "auto") {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return "auto";
}

function getResolvedSnapshot(): CelestialQuality {
  const setting = getSettingSnapshot();
  if (setting === "auto") return detectDefaultQuality();
  return setting;
}

function getServerSettingSnapshot(): CelestialQualitySetting {
  return "auto";
}

function getServerQualitySnapshot(): CelestialQuality {
  return "balanced";
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mqMobile = window.matchMedia("(max-width: 767px)");
  window.addEventListener(EVENT_NAME, onChange);
  window.addEventListener("storage", onChange);
  mq.addEventListener("change", onChange);
  mqMobile.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(EVENT_NAME, onChange);
    window.removeEventListener("storage", onChange);
    mq.removeEventListener("change", onChange);
    mqMobile.removeEventListener("change", onChange);
  };
}

export function setCelestialQualitySetting(setting: CelestialQualitySetting): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, setting);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(EVENT_NAME));
}

const CYCLE_ORDER: CelestialQualitySetting[] = ["auto", "high", "balanced", "lite"];

export function cycleCelestialQualityGlobal(): CelestialQualitySetting {
  const current = getSettingSnapshot();
  const idx = CYCLE_ORDER.indexOf(current);
  const next = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
  setCelestialQualitySetting(next);
  return next;
}

export function useCelestialQuality(): {
  quality: CelestialQuality;
  setting: CelestialQualitySetting;
  setSetting: (s: CelestialQualitySetting) => void;
  cycleSetting: () => void;
} {
  const setting = useSyncExternalStore(
    subscribe,
    getSettingSnapshot,
    getServerSettingSnapshot
  );
  const quality = useSyncExternalStore(
    subscribe,
    getResolvedSnapshot,
    getServerQualitySnapshot
  );

  const setSetting = useCallback((s: CelestialQualitySetting) => {
    setCelestialQualitySetting(s);
  }, []);

  const cycleSetting = useCallback(() => {
    cycleCelestialQualityGlobal();
  }, []);

  return { quality, setting, setSetting, cycleSetting };
}
