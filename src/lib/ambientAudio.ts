"use client";

import { isAmbientMusicAllowedPath } from "@/lib/focusMode";

export const AMBIENT_TRACKS = [
  { src: "/art/ai_music/0000000001.mp3", title: "Levantine Mirage" },
  { src: "/art/ai_music/0000000002.mp3", title: "Ancient Sands & Emerald Isles" },
  { src: "/art/ai_music/0000000003.mp3", title: "Levantine Mystic Fantasy" },
  { src: "/art/ai_music/0000000004.mp3", title: "Ancient Sands & Harps" },
] as const;

const DISABLED_STORAGE_KEY = "quantum-music-disabled";
const OWNER_STORAGE_KEY = "quantum-music-owner";
const PREF_EVENT_NAME = "quantum-music-change";
const AMBIENT_AUDIO_SELECTOR = 'audio[data-quantum-ambient="true"]';
const AMBIENT_AUDIO_ID = "quantum-ambient-audio";
const GLOBAL_KEY = "__quantumAmbientAudioEngine";
const CHANNEL_NAME = "quantum-ambient-audio";

interface AmbientAudioEngineState {
  tabId: string;
  audio: HTMLAudioElement | null;
  trackIndex: number;
  trackTitle: string;
  isPlaying: boolean;
  playPromise: Promise<void> | null;
  listeners: Set<() => void>;
  gestureCleanup: (() => void) | null;
  lifecycleBound: boolean;
  channel: BroadcastChannel | null;
}

type WindowWithAmbient = Window & {
  [GLOBAL_KEY]?: AmbientAudioEngineState;
};

function createTabId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Pure accessor (safe inside useSyncExternalStore snapshots/subscribers). */
function getEngineState(): AmbientAudioEngineState | null {
  if (typeof window === "undefined") return null;
  const win = window as WindowWithAmbient;
  if (!win[GLOBAL_KEY]) {
    win[GLOBAL_KEY] = {
      tabId: createTabId(),
      audio: null,
      trackIndex: -1,
      trackTitle: "",
      isPlaying: false,
      playPromise: null,
      listeners: new Set(),
      gestureCleanup: null,
      lifecycleBound: false,
      channel: null,
    };
  }
  return win[GLOBAL_KEY] ?? null;
}

function notifyPlayback(state: AmbientAudioEngineState): void {
  state.listeners.forEach((cb) => cb());
}

function claimPlaybackOwnership(state: AmbientAudioEngineState): void {
  try {
    state.channel?.postMessage({ type: "claim", tabId: state.tabId });
  } catch {
    // ignore closed channel errors
  }
  try {
    window.localStorage.setItem(OWNER_STORAGE_KEY, `${state.tabId}:${Date.now()}`);
  } catch {
    // ignore storage errors
  }
}

function disarmGestureUnlock(state: AmbientAudioEngineState): void {
  if (state.gestureCleanup) {
    state.gestureCleanup();
    state.gestureCleanup = null;
  }
}

/* ─── Preference External Store (Defaults ON unless user toggles OFF) ─────── */
export function subscribePreference(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener(PREF_EVENT_NAME, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PREF_EVENT_NAME, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function getPreferenceSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(DISABLED_STORAGE_KEY) !== "true";
  } catch {
    return true;
  }
}

export function getPreferenceServerSnapshot(): boolean {
  return true;
}

function writeStoredEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISABLED_STORAGE_KEY, enabled ? "false" : "true");
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(PREF_EVENT_NAME));
}

/* ─── Playback External Store ─────────────────────────────────────────────── */
export function subscribePlayback(callback: () => void): () => void {
  const state = getEngineState();
  if (!state) return () => {};
  state.listeners.add(callback);
  return () => {
    state.listeners.delete(callback);
  };
}

export function getPlayingSnapshot(): boolean {
  const state = getEngineState();
  if (!state) return false;
  return state.isPlaying;
}

export function getTrackTitleSnapshot(): string {
  const state = getEngineState();
  if (!state) return "";
  return state.trackTitle;
}

/* ─── Single DOM-Backed <audio> Element & Lifecycle ───────────────────────── */
function resolveTrackIndexFromSrc(src: string): number {
  if (!src) return -1;
  return AMBIENT_TRACKS.findIndex((track) => src.includes(track.src));
}

function destroyAudioElement(el: HTMLAudioElement): void {
  try {
    el.pause();
    el.removeAttribute("src");
    el.load();
  } catch {
    // ignore teardown errors
  }
}

function attachAndPrepareAudio(
  state: AmbientAudioEngineState,
  audio: HTMLAudioElement,
): HTMLAudioElement {
  const existing = Array.from(
    document.querySelectorAll<HTMLAudioElement>(AMBIENT_AUDIO_SELECTOR),
  );

  // Terminate & remove any stray duplicate ambient <audio> elements
  for (let i = 0; i < existing.length; i++) {
    const candidate = existing[i];
    if (candidate !== audio) {
      destroyAudioElement(candidate);
      candidate.remove();
    }
  }

  // Ensure any previously tracked audio element is stopped if replaced
  if (state.audio && state.audio !== audio) {
    destroyAudioElement(state.audio);
  }

  state.audio = audio;
  audio.volume = 0.3;

  if (!audio.getAttribute("src")) {
    const idx = Math.floor(Math.random() * AMBIENT_TRACKS.length);
    state.trackIndex = idx;
    state.trackTitle = AMBIENT_TRACKS[idx].title;
    audio.src = encodeURI(AMBIENT_TRACKS[idx].src);
  } else if (state.trackIndex < 0) {
    const matchedIdx = resolveTrackIndexFromSrc(audio.src);
    if (matchedIdx >= 0) {
      state.trackIndex = matchedIdx;
      state.trackTitle = AMBIENT_TRACKS[matchedIdx].title;
    }
  }

  if (audio.dataset.ambientBound !== "true") {
    audio.dataset.ambientBound = "true";

    audio.addEventListener("playing", () => {
      const s = getEngineState();
      if (!s || s.audio !== audio) return;
      s.playPromise = null;
      s.isPlaying = true;
      if (s.trackIndex >= 0 && AMBIENT_TRACKS[s.trackIndex]) {
        s.trackTitle = AMBIENT_TRACKS[s.trackIndex].title;
      }
      disarmGestureUnlock(s);
      claimPlaybackOwnership(s);
      notifyPlayback(s);
    });

    audio.addEventListener("pause", () => {
      const s = getEngineState();
      if (!s || s.audio !== audio) return;
      s.playPromise = null;
      s.isPlaying = false;
      notifyPlayback(s);
    });

    audio.addEventListener("error", () => {
      const s = getEngineState();
      if (!s || s.audio !== audio) return;
      s.playPromise = null;
      s.isPlaying = false;
      notifyPlayback(s);
    });

    audio.addEventListener("ended", () => {
      const s = getEngineState();
      if (!s || s.audio !== audio) return;
      s.playPromise = null;
      s.isPlaying = false;
      const nextIdx =
        s.trackIndex >= 0 ? (s.trackIndex + 1) % AMBIENT_TRACKS.length : 0;
      s.trackIndex = nextIdx;
      s.trackTitle = AMBIENT_TRACKS[nextIdx].title;
      audio.src = encodeURI(AMBIENT_TRACKS[nextIdx].src);
      notifyPlayback(s);
      if (getPreferenceSnapshot() && isAmbientMusicAllowedPath(window.location.pathname)) {
        startAmbientPlayback();
      }
    });
  }

  return audio;
}

export function registerAmbientAudioElement(el: HTMLAudioElement | null): void {
  const state = getEngineState();
  if (!state) return;

  if (!el) {
    pauseAmbientMusic();
    return;
  }

  bindGlobalLifecycleOnce(state);
  attachAndPrepareAudio(state, el);
}

function ensureAudioElement(state: AmbientAudioEngineState): HTMLAudioElement {
  const existing = Array.from(
    document.querySelectorAll<HTMLAudioElement>(AMBIENT_AUDIO_SELECTOR),
  );

  let audio = state.audio && state.audio.isConnected ? state.audio : existing[0] ?? state.audio;
  if (!audio) {
    audio = document.createElement("audio");
    audio.id = AMBIENT_AUDIO_ID;
    audio.dataset.quantumAmbient = "true";
    audio.hidden = true;
    audio.preload = "none";
    audio.volume = 0.3;
    document.body.appendChild(audio);
  } else if (!audio.isConnected) {
    document.body.appendChild(audio);
  }

  return attachAndPrepareAudio(state, audio);
}

function bindGlobalLifecycleOnce(state: AmbientAudioEngineState): void {
  if (state.lifecycleBound) return;
  state.lifecycleBound = true;

  const onTeardown = () => {
    pauseAmbientMusic();
  };

  const onPageShow = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    if (getPreferenceSnapshot() && isAmbientMusicAllowedPath(window.location.pathname)) {
      syncAmbientMusicForRoute(window.location.pathname);
    }
  };

  const onVisibilityChange = () => {
    if (document.hidden) return;
    const s = getEngineState();
    if (!s) return;
    if (!getPreferenceSnapshot() || !isAmbientMusicAllowedPath(window.location.pathname)) {
      return;
    }
    if (!s.audio || s.audio.paused) {
      startAmbientPlayback();
    }
  };

  const onStorage = (event: StorageEvent) => {
    const s = getEngineState();
    if (!s) return;
    if (event.key === DISABLED_STORAGE_KEY && event.newValue === "true") {
      pauseAmbientMusic();
      window.dispatchEvent(new Event(PREF_EVENT_NAME));
      return;
    }
    if (
      event.key === OWNER_STORAGE_KEY &&
      event.newValue &&
      !event.newValue.startsWith(`${s.tabId}:`)
    ) {
      pauseAmbientMusic();
    }
  };

  window.addEventListener("pagehide", onTeardown);
  window.addEventListener("beforeunload", onTeardown);
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisibilityChange);

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener("message", (event: MessageEvent) => {
        const payload = event.data as { type?: string; tabId?: string } | null;
        if (!payload || payload.type !== "claim") return;
        const s = getEngineState();
        if (!s || payload.tabId === s.tabId) return;
        pauseAmbientMusic();
      });
      state.channel = channel;
    } catch {
      // ignore unsupported or blocked BroadcastChannel
    }
  }
}

function armGestureUnlock(state: AmbientAudioEngineState): void {
  if (state.gestureCleanup) return;

  const onFirstGesture = (e: Event) => {
    const target = e.target;
    if (target instanceof Element && target.closest('[data-music-toggle="true"]')) {
      return;
    }
    const s = getEngineState();
    if (!s) return;
    if (!getPreferenceSnapshot() || !isAmbientMusicAllowedPath(window.location.pathname)) {
      disarmGestureUnlock(s);
      return;
    }
    startAmbientPlayback();
  };

  document.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
  document.addEventListener("touchend", onFirstGesture, { capture: true, passive: true });
  document.addEventListener("keydown", onFirstGesture, { capture: true, passive: true });

  state.gestureCleanup = () => {
    document.removeEventListener("pointerdown", onFirstGesture, true);
    document.removeEventListener("touchend", onFirstGesture, true);
    document.removeEventListener("keydown", onFirstGesture, true);
  };
}

function startAmbientPlayback(): void {
  const state = getEngineState();
  if (!state) return;

  bindGlobalLifecycleOnce(state);

  if (!getPreferenceSnapshot() || !isAmbientMusicAllowedPath(window.location.pathname)) {
    disarmGestureUnlock(state);
    pauseAmbientMusic();
    return;
  }

  const audio = ensureAudioElement(state);

  // Already playing — never trigger overlapping .play()
  if (!audio.paused && !audio.ended) {
    if (!state.isPlaying) {
      state.isPlaying = true;
      notifyPlayback(state);
    }
    disarmGestureUnlock(state);
    return;
  }

  // Serialized lock — ignore concurrent gesture/mount triggers while play() is pending
  if (state.playPromise) {
    return;
  }

  claimPlaybackOwnership(state);

  let promise: Promise<void> | undefined;
  try {
    promise = audio.play();
  } catch {
    state.playPromise = null;
    state.isPlaying = false;
    notifyPlayback(state);
    return;
  }

  if (promise && typeof promise.then === "function") {
    state.playPromise = promise;
    promise
      .then(() => {
        const s = getEngineState();
        if (!s) return;
        s.playPromise = null;
        if (s.audio && !s.audio.paused) {
          s.isPlaying = true;
          disarmGestureUnlock(s);
          claimPlaybackOwnership(s);
          notifyPlayback(s);
        }
      })
      .catch(() => {
        const s = getEngineState();
        if (!s) return;
        s.playPromise = null;
        s.isPlaying = false;
        notifyPlayback(s);
      });
  }
}

export function pauseAmbientMusic(): void {
  const state = getEngineState();
  if (!state) return;

  state.playPromise = null;
  disarmGestureUnlock(state);

  if (state.audio && !state.audio.paused) {
    try {
      state.audio.pause();
    } catch {
      // ignore pause errors
    }
  }

  const domAudios = document.querySelectorAll<HTMLAudioElement>(AMBIENT_AUDIO_SELECTOR);
  domAudios.forEach((el) => {
    if (!el.paused) {
      try {
        el.pause();
      } catch {
        // ignore pause errors
      }
    }
  });

  if (state.isPlaying) {
    state.isPlaying = false;
    notifyPlayback(state);
  }
}

export function syncAmbientMusicForRoute(pathname: string | null | undefined): void {
  const state = getEngineState();
  if (!state) return;

  bindGlobalLifecycleOnce(state);

  if (!isAmbientMusicAllowedPath(pathname) || !getPreferenceSnapshot()) {
    disarmGestureUnlock(state);
    pauseAmbientMusic();
    return;
  }

  const audio = ensureAudioElement(state);
  if (audio.paused || audio.ended) {
    armGestureUnlock(state);
    startAmbientPlayback();
  } else {
    disarmGestureUnlock(state);
    if (!state.isPlaying) {
      state.isPlaying = true;
      notifyPlayback(state);
    }
  }
}

export function toggleAmbientMusic(): void {
  const state = getEngineState();
  if (!state) return;

  bindGlobalLifecycleOnce(state);

  const currentlyEnabled = getPreferenceSnapshot();
  if (currentlyEnabled) {
    writeStoredEnabled(false);
    pauseAmbientMusic();
  } else {
    writeStoredEnabled(true);
    if (isAmbientMusicAllowedPath(window.location.pathname)) {
      startAmbientPlayback();
    }
  }
}
