"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  getPreferenceServerSnapshot,
  getPreferenceSnapshot,
  pauseAmbientMusic,
  registerAmbientAudioElement,
  subscribePreference,
  syncAmbientMusicForRoute,
} from "@/lib/ambientAudio";

/**
 * Single root-level owner of the site's ambient background <audio> element.
 * Mounted once in RootLayout so route transitions (including Tatreez and other
 * project apps) never spawn duplicate audio streams.
 */
export function AmbientAudioHost() {
  const pathname = usePathname();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const enabled = useSyncExternalStore(
    subscribePreference,
    getPreferenceSnapshot,
    getPreferenceServerSnapshot,
  );

  useEffect(() => {
    registerAmbientAudioElement(audioRef.current);
    return () => {
      pauseAmbientMusic();
      registerAmbientAudioElement(null);
    };
  }, []);

  useEffect(() => {
    syncAmbientMusicForRoute(pathname);
  }, [pathname, enabled]);

  return (
    <audio
      ref={audioRef}
      id="quantum-ambient-audio"
      data-quantum-ambient="true"
      preload="none"
      hidden
      aria-hidden="true"
    />
  );
}
