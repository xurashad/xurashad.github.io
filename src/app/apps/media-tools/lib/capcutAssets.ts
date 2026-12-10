/**
 * Procedural Royalty-Free Music & SFX Library, Stock Footage Backdrops,
 * Prompt-Driven Artwork & Sticker Generators, Graphic Templates, and Smart Video/Audio Analyzers.
 * 100% client-side with zero external API keys or uploads.
 */

import { encodeWav } from "./audioEngine";
import type { BeatAnalysisResult } from "./capcutTypes";
import { blobToFile, pickSupportedVideoMime } from "./mediaUtils";

/* ─── Royalty-Free Music Catalog ─────────────────────────────────────────── */

export interface RoyaltyFreeMusicItem {
  id: string;
  title: string;
  genre: string;
  bpm: number;
  mood: string;
  accent: string;
}

export const ROYALTY_FREE_MUSIC_CATALOG: RoyaltyFreeMusicItem[] = [
  { id: "lofi-chill", title: "Midnight Lo-Fi Study", genre: "Lo-Fi", bpm: 84, mood: "Chill", accent: "#a855f7" },
  { id: "synthwave-drive", title: "Neon Horizon Drive", genre: "Synthwave", bpm: 118, mood: "Upbeat", accent: "#00c3f5" },
  { id: "cinematic-pad", title: "Cosmic Horizon Swell", genre: "Cinematic", bpm: 76, mood: "Inspiring", accent: "#f59e0b" },
  { id: "trap-pulse", title: "Creator Mode 808", genre: "Hip-Hop", bpm: 128, mood: "Hype", accent: "#ef4444" },
  { id: "acoustic-bright", title: "Morning Vlog Pluck", genre: "Acoustic", bpm: 108, mood: "Happy", accent: "#10b981" },
  { id: "epic-riser", title: "Quantum Trailer Impact", genre: "Trailer", bpm: 110, mood: "Epic", accent: "#3b82f6" },
];

export function synthesizeMusicTrack(id: string, durationSec = 10): File {
  const meta = ROYALTY_FREE_MUSIC_CATALOG.find((m) => m.id === id) ?? ROYALTY_FREE_MUSIC_CATALOG[0];
  const sr = 44100;
  const len = Math.floor(durationSec * sr);
  const ctx = new OfflineAudioContext(2, len, sr);
  const buf = ctx.createBuffer(2, len, sr);
  const chL = buf.getChannelData(0);
  const chR = buf.getChannelData(1);

  const beatDur = 60 / meta.bpm;
  const chords: Record<string, number[][]> = {
    "lofi-chill": [[220, 261.63, 329.63, 392], [196, 246.94, 293.66, 349.23], [174.61, 220, 261.63, 329.63], [164.81, 196, 246.94, 329.63]],
    "synthwave-drive": [[130.81, 196, 261.63, 329.63], [146.83, 220, 293.66, 349.23], [110, 164.81, 220, 261.63], [123.47, 196, 246.94, 293.66]],
    "cinematic-pad": [[110, 164.81, 220, 329.63], [130.81, 196, 261.63, 392], [98, 146.83, 196, 293.66], [87.31, 130.81, 174.61, 261.63]],
    "trap-pulse": [[110, 164.81, 220], [116.54, 174.61, 233.08], [98, 146.83, 196], [103.83, 155.56, 207.65]],
    "acoustic-bright": [[261.63, 329.63, 392], [196, 246.94, 392], [220, 261.63, 329.63], [174.61, 220, 349.23]],
    "epic-riser": [[73.42, 110, 146.83, 220], [65.41, 98, 130.81, 196], [58.27, 87.31, 116.54, 174.61], [73.42, 110, 164.81, 220]],
  };
  const prog = chords[meta.id] ?? chords["lofi-chill"];
  const chordSpan = beatDur * 4;

  let arpPhase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const beatIdx = Math.floor(t / beatDur);
    const beatFrac = (t % beatDur) / beatDur;
    const chordIdx = Math.floor(t / chordSpan) % prog.length;
    const chord = prog[chordIdx];

    // Warm chord pad + stereo detune
    let padL = 0;
    let padR = 0;
    for (let n = 0; n < chord.length; n++) {
      const f = chord[n];
      padL += Math.sin(2 * Math.PI * f * t) * 0.14;
      padR += Math.sin(2 * Math.PI * (f * 1.003) * t + 0.4) * 0.14;
    }

    // Bass pulse
    const bassFreq = chord[0] * 0.5;
    const bassEnv = Math.exp(-beatFrac * (meta.id === "trap-pulse" ? 3.5 : 1.8));
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.28 * bassEnv;

    // Kick on beats 0 & 2, snare on 1 & 3, hi-hat on 8ths
    const stepInBar = beatIdx % 4;
    let drum = 0;
    if (meta.id !== "cinematic-pad") {
      if (stepInBar === 0 || stepInBar === 2 || (meta.id === "synthwave-drive" && stepInBar === 1)) {
        const kickSweep = 135 * Math.exp(-beatFrac * 24) + 42;
        drum += Math.sin(2 * Math.PI * kickSweep * beatFrac * beatDur) * Math.exp(-beatFrac * 10) * 0.48;
      }
      if (stepInBar === 1 || stepInBar === 3) {
        const noise = Math.sin(t * 14937 + i * 0.37) * Math.cos(t * 5119);
        drum += noise * Math.exp(-beatFrac * 16) * 0.24;
      }
      const eighthFrac = ((t * 2) % beatDur) / beatDur;
      const hat = Math.sin(i * 1.91) * Math.cos(i * 3.17);
      drum += hat * Math.exp(-eighthFrac * 26) * 0.08;
    }

    // Melody arpeggio
    const sixteenth = Math.floor(t / (beatDur / 2));
    const arpNote = chord[sixteenth % chord.length] * (meta.id === "lofi-chill" ? 1 : 2);
    arpPhase += (2 * Math.PI * arpNote) / sr;
    const subFrac = ((t * 2) % beatDur) / beatDur;
    const arp = Math.sin(arpPhase) * Math.exp(-subFrac * 5.5) * 0.16;

    const fadeEdge =
      Math.min(1, t / 0.08) * Math.min(1, (durationSec - t) / 0.12);

    chL[i] = Math.max(-0.95, Math.min(0.95, (padL + bass + drum + arp * 0.8) * fadeEdge));
    chR[i] = Math.max(-0.95, Math.min(0.95, (padR + bass + drum + arp * 1.1) * fadeEdge));
  }

  const wav = encodeWav(buf, 16);
  return blobToFile(wav, `${meta.id}.wav`);
}

/* ─── Royalty-Free SFX Catalog ───────────────────────────────────────────── */

export interface RoyaltyFreeSfxItem {
  id: string;
  label: string;
  durationSec: number;
  emoji: string;
}

export const ROYALTY_FREE_SFX_CATALOG: RoyaltyFreeSfxItem[] = [
  { id: "whoosh", label: "Cinematic Whoosh", durationSec: 0.9, emoji: "💨" },
  { id: "pop-ding", label: "UI Pop Ding", durationSec: 0.45, emoji: "🔔" },
  { id: "camera-shutter", label: "Camera Snap", durationSec: 0.35, emoji: "📸" },
  { id: "bass-drop", label: "Sub Bass Boom", durationSec: 1.5, emoji: "💥" },
  { id: "glitch-zap", label: "Digital Glitch", durationSec: 0.65, emoji: "⚡" },
  { id: "riser-swell", label: "Tension Riser", durationSec: 2.0, emoji: "📈" },
  { id: "vinyl-scratch", label: "Tape Stop", durationSec: 0.75, emoji: "💿" },
  { id: "countdown-beep", label: "Game Beep", durationSec: 0.5, emoji: "🎮" },
];

export function synthesizeSfx(id: string): File {
  const meta = ROYALTY_FREE_SFX_CATALOG.find((s) => s.id === id) ?? ROYALTY_FREE_SFX_CATALOG[0];
  const sr = 44100;
  const len = Math.floor(meta.durationSec * sr);
  const ctx = new OfflineAudioContext(2, len, sr);
  const buf = ctx.createBuffer(2, len, sr);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const p = t / meta.durationSec;
    let sL = 0;
    let sR = 0;

    if (id === "whoosh") {
      const env = Math.sin(Math.PI * p) ** 1.6;
      const noise = Math.sin(t * 2341) * 0.5 + Math.cos(t * 5913) * 0.5;
      const sweep = Math.sin(2 * Math.PI * (90 + 380 * Math.sin(Math.PI * p)) * t);
      sL = (noise * 0.45 + sweep * 0.35) * env;
      sR = (noise * 0.42 + sweep * 0.38) * env;
    } else if (id === "pop-ding") {
      const env = Math.exp(-t * 11);
      const tone = Math.sin(2 * Math.PI * (880 + 520 * Math.exp(-t * 28)) * t) + 0.3 * Math.sin(2 * Math.PI * 1760 * t);
      sL = sR = tone * env * 0.6;
    } else if (id === "camera-shutter") {
      const click1 = Math.exp(-t * 55);
      const click2 = t > 0.08 ? Math.exp(-(t - 0.08) * 45) : 0;
      const burst = (Math.sin(i * 1.7) + Math.cos(i * 4.3)) * 0.5;
      sL = sR = burst * (click1 + click2) * 0.65;
    } else if (id === "bass-drop") {
      const freq = 140 * Math.exp(-t * 3.8) + 34;
      const env = Math.exp(-t * 2.2);
      sL = sR = Math.tanh(Math.sin(2 * Math.PI * freq * t) * 1.8) * env * 0.8;
    } else if (id === "glitch-zap") {
      const step = Math.floor(t * 32);
      const f = 180 + ((step * 173) % 1400);
      const env = Math.exp(-p * 3);
      sL = Math.sign(Math.sin(2 * Math.PI * f * t)) * 0.45 * env;
      sR = Math.sign(Math.sin(2 * Math.PI * (f * 1.15) * t)) * 0.45 * env;
    } else if (id === "riser-swell") {
      const env = p ** 1.8 * Math.min(1, (1 - p) * 18);
      const f = 80 + p * p * 1200;
      sL = Math.sin(2 * Math.PI * f * t) * env * 0.65;
      sR = Math.sin(2 * Math.PI * (f * 1.01) * t + 0.5) * env * 0.65;
    } else if (id === "vinyl-scratch") {
      const f = 440 * Math.max(0.08, 1 - p * 0.95);
      sL = sR = Math.sin(2 * Math.PI * f * t) * Math.exp(-p * 2.5) * 0.6;
    } else {
      const env = Math.exp(-t * 9);
      const f = p < 0.45 ? 660 : 990;
      sL = sR = Math.sin(2 * Math.PI * f * t) * env * 0.55;
    }

    L[i] = Math.max(-0.95, Math.min(0.95, sL));
    R[i] = Math.max(-0.95, Math.min(0.95, sR));
  }

  return blobToFile(encodeWav(buf, 16), `sfx-${id}.wav`);
}

/* ─── Procedural Stock Footage & Backdrops ───────────────────────────────── */

export interface StockFootageItem {
  id: string;
  label: string;
  category: "Motion BG" | "Intro" | "Backdrop";
  accent: string;
}

export const STOCK_FOOTAGE_CATALOG: StockFootageItem[] = [
  { id: "neon-grid", label: "Cyber Synth Grid", category: "Motion BG", accent: "#00c3f5" },
  { id: "cosmic-nebula", label: "Cosmic Starfield", category: "Motion BG", accent: "#a855f7" },
  { id: "studio-bokeh", label: "Golden Bokeh Glow", category: "Motion BG", accent: "#f59e0b" },
  { id: "liquid-mesh", label: "Aurora Gradient Wave", category: "Backdrop", accent: "#10b981" },
  { id: "countdown-intro", label: "3-2-1 Film Countdown", category: "Intro", accent: "#ef4444" },
  { id: "golden-waves", label: "Sunset Horizon Pulse", category: "Backdrop", accent: "#f97316" },
];

function drawStockSceneFrame(
  ctx: CanvasRenderingContext2D,
  id: string,
  w: number,
  h: number,
  t: number,
  dur: number
): void {
  const p = t / Math.max(0.1, dur);
  if (id === "neon-grid") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#050714");
    g.addColorStop(0.55, "#190c3b");
    g.addColorStop(1, "#051933");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Sun
    const sunG = ctx.createLinearGradient(0, h * 0.14, 0, h * 0.55);
    sunG.addColorStop(0, "#facc15");
    sunG.addColorStop(1, "#ec4899");
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.38, Math.min(w, h) * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Horizon perspective grid
    const horizon = h * 0.54;
    ctx.strokeStyle = "rgba(0, 195, 245, 0.72)";
    ctx.lineWidth = 1.5;
    for (let x = -8; x <= 8; x++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + x * 24, horizon);
      ctx.lineTo(w / 2 + x * 140, h);
      ctx.stroke();
    }
    for (let row = 0; row < 12; row++) {
      const yFrac = ((row / 12 + t * 0.45) % 1) ** 1.8;
      const y = horizon + yFrac * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (id === "cosmic-nebula") {
    const g = ctx.createRadialGradient(w * (0.4 + 0.15 * Math.sin(t)), h * 0.4, 20, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, "#4c1d95");
    g.addColorStop(0.5, "#0f172a");
    g.addColorStop(1, "#020617");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 90; i++) {
      const x = ((i * 197 + t * (18 + (i % 5) * 14)) % w);
      const y = (i * 131) % h;
      const r = 0.8 + (i % 3) * 0.9;
      ctx.globalAlpha = 0.4 + 0.5 * Math.sin(t * 2 + i);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (id === "studio-bokeh") {
    ctx.fillStyle = "#090b16";
    ctx.fillRect(0, 0, w, h);
    const cols = ["#fcd34d", "#fb923c", "#f472b6", "#38bdf8"];
    for (let i = 0; i < 24; i++) {
      const cx = (w * ((i * 0.17 + t * 0.04 * ((i % 3) + 1)) % 1.2)) - w * 0.1;
      const cy = h * ((i * 0.23 + Math.sin(t + i) * 0.06) % 1);
      const r = 24 + (i % 5) * 14;
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      bg.addColorStop(0, `${cols[i % cols.length]}55`);
      bg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "countdown-intro") {
    ctx.fillStyle = "#18181b";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    const num = Math.max(1, Math.ceil((1 - p) * 3));
    const sub = (t % 1);
    ctx.strokeStyle = "#00c3f5";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.34, -Math.PI / 2, -Math.PI / 2 + sub * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = `bold ${Math.round(h * 0.32)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(num), w / 2, h / 2);
  } else {
    // liquid-mesh / golden-waves
    const warm = id === "golden-waves";
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, warm ? "#451a03" : "#042f2e");
    g.addColorStop(0.5, warm ? "#9a3412" : "#0f766e");
    g.addColorStop(1, warm ? "#f59e0b" : "#38bdf8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = warm
        ? `rgba(251, 191, 36, ${0.12 + layer * 0.06})`
        : `rgba(34, 211, 238, ${0.1 + layer * 0.06})`;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y =
          h * (0.45 + layer * 0.14) +
          Math.sin(x * 0.008 + t * (1.5 + layer * 0.5) + layer) * 38;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export async function generateStockVideo(id: string, durationSec = 4): Promise<File> {
  const w = 854;
  const h = 480;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const { mimeType, ext } = pickSupportedVideoMime(false);
  const stream = canvas.captureStream(30);
  const rec = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 })
    : new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  rec.start(150);
  const start = performance.now();

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      if (elapsed >= durationSec) {
        resolve();
        return;
      }
      drawStockSceneFrame(ctx, id, w, h, elapsed, durationSec);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const blob = await new Promise<Blob>((resolve) => {
    if (rec.state === "inactive") {
      resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
      return;
    }
    rec.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
    try {
      rec.requestData();
    } catch {
      // ignore
    }
    rec.stop();
  });
  stream.getTracks().forEach((tr) => tr.stop());
  return blobToFile(blob, `stock-${id}.${ext}`);
}

export async function generateStockPhoto(id: string): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d")!;
  drawStockSceneFrame(ctx, id, 1280, 720, 1.2, 4);
  const blob = await new Promise<Blob>((res) =>
    canvas.toBlob((b) => res(b!), "image/png")
  );
  return blobToFile(blob, `backdrop-${id}.png`);
}

/* ─── Prompt-Driven Artwork & AI-Style Sticker Generators ────────────────── */

export type ArtworkStyle =
  | "cinematic"
  | "cyberpunk"
  | "watercolor"
  | "minimal"
  | "retro-poster"
  | "abstract-3d";

function hashPrompt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function generatePromptArtwork(
  prompt: string,
  style: ArtworkStyle,
  w = 1280,
  h = 720
): Promise<File> {
  const clean = prompt.trim() || "cosmic neon aurora horizon";
  const seed = hashPrompt(clean + style);
  const rand = (n: number) => (((seed * (n + 1) * 9301 + 49297) % 233280) / 233280);

  const lower = clean.toLowerCase();
  const palette =
    /fire|sunset|warm|gold|desert|orange/.test(lower)
      ? ["#1f0b05", "#9a3412", "#f59e0b", "#fef08a"]
      : /forest|nature|emerald|green|ocean/.test(lower)
      ? ["#022c22", "#065f46", "#10b981", "#6ee7b7"]
      : /cyber|neon|night|purple|space|cosmos/.test(lower)
      ? ["#050714", "#3b0764", "#00c3f5", "#e879f9"]
      : style === "minimal"
      ? ["#0f172a", "#1e293b", "#38bdf8", "#f8fafc"]
      : ["#090d24", "#1d4ed8", "#7c3aed", "#22d3ee"];

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, palette[0]);
  g.addColorStop(0.55, palette[1]);
  g.addColorStop(1, palette[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Layered generative blobs / light rays
  const count = style === "minimal" ? 3 : 8;
  for (let i = 0; i < count; i++) {
    const cx = rand(i * 3) * w;
    const cy = rand(i * 3 + 1) * h;
    const r = (0.14 + rand(i * 3 + 2) * 0.28) * Math.max(w, h);
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const col = i % 2 === 0 ? palette[2] : palette[3];
    rg.addColorStop(0, `${col}77`);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (style === "cyberpunk" || style === "abstract-3d") {
    ctx.strokeStyle = `${palette[3]}55`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(
        w * (0.25 + 0.5 * rand(i + 20)),
        h * (0.25 + 0.5 * rand(i + 30)),
        60 + i * 48,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
  }

  if (style === "retro-poster") {
    ctx.fillStyle = `${palette[3]}cc`;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.45, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.fill();
    for (let y = Math.round(h * 0.45); y < h * 0.67; y += 16) {
      ctx.fillStyle = palette[0];
      ctx.fillRect(0, y, w, 5);
    }
  }

  // Subtle stars/specks
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 55; i++) {
    ctx.fillRect(rand(i + 60) * w, rand(i + 120) * h, 2, 2);
  }

  const blob = await new Promise<Blob>((res) =>
    canvas.toBlob((b) => res(b!), "image/png")
  );
  const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24) || "art";
  return blobToFile(blob, `ai-art-${slug}.png`);
}

export type StickerBadgeStyle =
  | "neon-badge"
  | "comic-burst"
  | "glossy-pill"
  | "holo-tag"
  | "stamp";

export async function generatePromptSticker(
  label: string,
  style: StickerBadgeStyle,
  accentColor = "#00c3f5"
): Promise<File> {
  const txt = (label.trim() || "NEW!").toUpperCase();
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.save();
  ctx.translate(size / 2, size / 2);

  if (style === "comic-burst") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 === 0 ? 225 : 155;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 === 0 ? 205 : 138;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (style === "stamp") {
    ctx.rotate(-0.14);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 14;
    ctx.strokeRect(-200, -90, 400, 180);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(-193, -83, 386, 166);
  } else {
    // glossy-pill / neon-badge / holo-tag
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = style === "neon-badge" ? 28 : 14;
    ctx.fillStyle = style === "holo-tag" ? "#1e1b4b" : accentColor;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(-210, -82, 420, 164, 82);
    ctx.fill();
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.font = `900 ${txt.length > 9 ? 46 : 62}px Impact, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#090d24";
  ctx.strokeText(txt, 0, 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(txt, 0, 2);
  ctx.restore();

  const blob = await new Promise<Blob>((res) =>
    canvas.toBlob((b) => res(b!), "image/png")
  );
  return blobToFile(blob, `sticker-${txt.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`);
}

/* ─── Graphic Design Templates (Banners / Posters / Thumbnails) ──────────── */

export interface DesignTemplateDef {
  id: string;
  label: string;
  defaultHeadline: string;
  defaultSubhead: string;
}

export const DESIGN_TEMPLATES: DesignTemplateDef[] = [
  { id: "yt-thumbnail", label: "YouTube Thumbnail", defaultHeadline: "DON'T MISS THIS!", defaultSubhead: "Full Breakdown Inside" },
  { id: "subscribe-cta", label: "Subscribe CTA Pill", defaultHeadline: "SUBSCRIBE NOW", defaultSubhead: "Turn on notifications" },
  { id: "lower-third-card", label: "Speaker Lower Third", defaultHeadline: "CREATOR STUDIO", defaultSubhead: "Host · Filmmaker" },
  { id: "event-poster", label: "Vertical Poster Card", defaultHeadline: "PREMIERE TONIGHT", defaultSubhead: "Live 8PM · All Platforms" },
  { id: "quote-card", label: "Minimal Quote Card", defaultHeadline: "CREATE WITHOUT LIMITS", defaultSubhead: "MediaForge Edition" },
  { id: "end-screen", label: "Video End Screen", defaultHeadline: "WATCH NEXT →", defaultSubhead: "Thanks for watching!" },
];

export async function renderDesignTemplate(
  templateId: string,
  headline: string,
  subhead: string,
  accent = "#00c3f5",
  w = 1280,
  h = 720
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const isOverlayCard = templateId === "subscribe-cta" || templateId === "lower-third-card";

  if (!isOverlayCard) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#050714");
    g.addColorStop(0.55, "#151136");
    g.addColorStop(1, accent);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, w - 56, h - 56);
  }

  if (templateId === "subscribe-cta") {
    ctx.fillStyle = "#ef4444";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(w * 0.14, h * 0.25, w * 0.72, h * 0.5, 64);
    ctx.fill();
    ctx.stroke();
  } else if (templateId === "lower-third-card") {
    ctx.fillStyle = "rgba(9, 13, 36, 0.88)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(w * 0.08, h * 0.25, w * 0.84, h * 0.5, 28);
    ctx.fill();
    ctx.stroke();
  } else if (templateId === "end-screen") {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(w * 0.1, h * 0.42, w * 0.36, h * 0.38);
    ctx.strokeRect(w * 0.54, h * 0.42, w * 0.36, h * 0.38);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.round(h * (isOverlayCard ? 0.13 : 0.1))}px Impact, system-ui, sans-serif`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  const headY = templateId === "end-screen" ? h * 0.24 : h * 0.44;
  ctx.strokeText(headline, w / 2, headY);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(headline, w / 2, headY);

  ctx.font = `600 ${Math.round(h * 0.055)}px system-ui, sans-serif`;
  ctx.fillStyle = isOverlayCard ? "#f8fafc" : accent;
  ctx.fillText(subhead, w / 2, headY + h * 0.14);

  const blob = await new Promise<Blob>((res) =>
    canvas.toBlob((b) => res(b!), "image/png")
  );
  return blobToFile(blob, `template-${templateId}.png`);
}

/* ─── Smart Analyzers (Beats, Scene Cuts, Auto Reframe, Auto Color) ─────── */

export function detectAudioBeats(buffer: AudioBuffer): BeatAnalysisResult {
  const ch0 = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const winSamples = Math.max(256, Math.round(sr * 0.02)); // 20ms hop
  const energies: number[] = [];

  for (let i = 0; i < ch0.length; i += winSamples) {
    let sum = 0;
    const end = Math.min(ch0.length, i + winSamples);
    for (let k = i; k < end; k++) sum += ch0[k] * ch0[k];
    energies.push(Math.sqrt(sum / Math.max(1, end - i)));
  }

  const beatsSec: number[] = [];
  let lastBeat = -1;
  const lookback = 18;
  for (let idx = 2; idx < energies.length; idx++) {
    let avg = 0;
    const start = Math.max(0, idx - lookback);
    for (let j = start; j < idx; j++) avg += energies[j];
    avg /= Math.max(1, idx - start);

    const t = (idx * winSamples) / sr;
    if (
      energies[idx] > Math.max(0.03, avg * 1.45) &&
      energies[idx] >= energies[idx - 1] &&
      t - lastBeat >= 0.28
    ) {
      beatsSec.push(Number(t.toFixed(2)));
      lastBeat = t;
    }
  }

  // Median interval BPM estimation clamped to 60..180
  let bpm = 120;
  if (beatsSec.length >= 3) {
    const diffs: number[] = [];
    for (let i = 1; i < beatsSec.length; i++) {
      const d = beatsSec[i] - beatsSec[i - 1];
      if (d >= 0.28 && d <= 1.2) diffs.push(d);
    }
    if (diffs.length > 0) {
      diffs.sort((a, b) => a - b);
      const med = diffs[Math.floor(diffs.length / 2)];
      bpm = Math.max(60, Math.min(180, Math.round(60 / med)));
    }
  }

  return { bpm, beatsSec };
}

export async function detectVideoScenes(
  file: File,
  sensitivity = 0.26,
  onProgress?: (pct: number) => void
): Promise<number[]> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;

  try {
    await new Promise<void>((res, rej) => {
      v.onloadedmetadata = () => res();
      v.onerror = () => rej(new Error("Could not inspect video for scene cuts."));
    });
    const dur = Math.max(0.5, v.duration || 3);
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 36;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    let prevData: Uint8ClampedArray | null = null;
    const cuts: number[] = [];
    const step = 0.35;
    let lastCut = 0;

    for (let t = 0.2; t < dur - 0.25; t += step) {
      await new Promise<void>((resolve) => {
        if (Math.abs(v.currentTime - t) < 0.02) {
          resolve();
          return;
        }
        const timer = window.setTimeout(() => {
          v.removeEventListener("seeked", onS);
          resolve();
        }, 700);
        const onS = () => {
          window.clearTimeout(timer);
          v.removeEventListener("seeked", onS);
          resolve();
        };
        v.addEventListener("seeked", onS);
        v.currentTime = t;
      });

      ctx.drawImage(v, 0, 0, 64, 36);
      const data = ctx.getImageData(0, 0, 64, 36).data;
      if (prevData) {
        let diff = 0;
        for (let i = 0; i < data.length; i += 4) {
          diff +=
            Math.abs(data[i] - prevData[i]) +
            Math.abs(data[i + 1] - prevData[i + 1]) +
            Math.abs(data[i + 2] - prevData[i + 2]);
        }
        const normDiff = diff / (data.length * 0.75 * 255);
        if (normDiff >= sensitivity && t - lastCut >= 0.65) {
          cuts.push(Number(t.toFixed(2)));
          lastCut = t;
        }
      }
      prevData = new Uint8ClampedArray(data);
      onProgress?.(Math.min(99, Math.round((t / dur) * 100)));
    }
    onProgress?.(100);
    return cuts;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function analyzeAutoReframeFocus(
  source: HTMLVideoElement | HTMLImageElement
): { x: number; y: number } {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 36;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, 64, 36);
  const d = ctx.getImageData(0, 0, 64, 36).data;

  let weightSum = 0;
  let sumX = 0;
  let sumY = 0;

  for (let y = 1; y < 35; y++) {
    for (let x = 1; x < 63; x++) {
      const idx = (y * 64 + x) * 4;
      const right = idx + 4;
      const down = ((y + 1) * 64 + x) * 4;
      const edge =
        Math.abs(d[idx] - d[right]) +
        Math.abs(d[idx + 1] - d[right + 1]) +
        Math.abs(d[idx] - d[down]);
      // slight saliency preference toward natural skin tones / bright subject center
      const skinHint = d[idx] > d[idx + 1] && d[idx + 1] > d[idx + 2] ? 1.25 : 1;
      const w = edge * skinHint;
      weightSum += w;
      sumX += (x / 64 - 0.5) * w;
      sumY += (y / 36 - 0.5) * w;
    }
  }

  if (weightSum < 1) return { x: 0, y: 0 };
  const fx = Math.max(-0.35, Math.min(0.35, Number((-sumX / weightSum).toFixed(2))));
  const fy = Math.max(-0.35, Math.min(0.35, Number((-sumY / weightSum).toFixed(2))));
  return { x: fx, y: fy };
}

export function computeAutoColorCorrection(canvas: HTMLCanvasElement): {
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number;
} {
  const small = document.createElement("canvas");
  small.width = 64;
  small.height = 36;
  small.getContext("2d")!.drawImage(canvas, 0, 0, 64, 36);
  const d = small.getContext("2d")!.getImageData(0, 0, 64, 36).data;

  const lums: number[] = [];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumSat = 0;
  const count = d.length / 4;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    sumR += r;
    sumG += g;
    sumB += b;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    sumSat += mx > 0 ? (mx - mn) / mx : 0;
    lums.push(0.299 * r + 0.587 * g + 0.114 * b);
  }

  lums.sort((a, b) => a - b);
  const meanLum = (sumR * 0.299 + sumG * 0.587 + sumB * 0.114) / count;
  const p2 = lums[Math.floor(count * 0.02)];
  const p98 = lums[Math.floor(count * 0.98)];
  const range = Math.max(40, p98 - p2);

  const avgR = sumR / count;
  const avgB = sumB / count;
  const avgSat = sumSat / count;

  const exposure = Math.max(-25, Math.min(25, Math.round((128 - meanLum) * 0.3)));
  const contrast = Math.max(-10, Math.min(28, Math.round((210 - range) * 0.15)));
  const saturation = Math.max(-15, Math.min(25, Math.round((0.38 - avgSat) * 45)));
  const temperature = Math.max(-20, Math.min(20, Math.round((avgB - avgR) * 0.22)));

  return { exposure, contrast, saturation, temperature };
}
