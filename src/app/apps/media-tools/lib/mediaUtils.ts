/**
 * Shared multimedia formatting, presets, ZIP packaging, and procedural demo media generators.
 */

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatTimecode(seconds: number, showMs = true): string {
  if (!Number.isFinite(seconds) || seconds < 0) return showMs ? "00:00.0" : "00:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  const base = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const withHrs = hrs > 0 ? `${String(hrs).padStart(2, "0")}:${base}` : base;
  return showMs ? `${withHrs}.${tenths}` : withHrs;
}

export function formatSrtTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.round((clamped % 1) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function parseTimecode(input: string): number {
  const clean = input.trim().replace(",", ".");
  if (!clean) return 0;
  const parts = clean.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}

export function stripExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(0, idx) : name;
}

export function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function blobToFile(blob: Blob, filename: string): File {
  return new File([blob], filename, {
    type: blob.type || "application/octet-stream",
    lastModified: Date.now(),
  });
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "unavailable-in-insecure-context";
}

export async function zipFiles(
  entries: Array<{ name: string; data: Blob | Uint8Array | string }>
): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const entry of entries) {
    if (entry.data instanceof Uint8Array) {
      zip.file(entry.name, new Uint8Array(entry.data));
    } else {
      zip.file(entry.name, entry.data);
    }
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

export interface AspectPreset {
  id: string;
  label: string;
  ratioLabel: string;
  width: number;
  height: number;
}

export const SOCIAL_PRESETS: AspectPreset[] = [
  { id: "yt-1080", label: "YouTube / HD 16:9", ratioLabel: "16:9", width: 1920, height: 1080 },
  { id: "yt-720", label: "Web HD 720p", ratioLabel: "16:9", width: 1280, height: 720 },
  { id: "yt-4k", label: "4K UHD", ratioLabel: "16:9", width: 3840, height: 2160 },
  { id: "reels", label: "TikTok / Reels / Shorts", ratioLabel: "9:16", width: 1080, height: 1920 },
  { id: "ig-sq", label: "Instagram Square", ratioLabel: "1:1", width: 1080, height: 1080 },
  { id: "ig-port", label: "Instagram Portrait", ratioLabel: "4:5", width: 1080, height: 1350 },
  { id: "og", label: "OpenGraph / X Card", ratioLabel: "1.91:1", width: 1200, height: 630 },
  { id: "thumb", label: "YouTube Thumbnail", ratioLabel: "16:9", width: 1280, height: 720 },
];

export function pickSupportedVideoMime(preferMp4 = false): {
  mimeType: string;
  ext: string;
} {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "video/webm", ext: "webm" };
  }
  const candidates = preferMp4
    ? [
        { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
        { mimeType: "video/mp4", ext: "mp4" },
        { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
        { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
        { mimeType: "video/webm", ext: "webm" },
      ]
    : [
        { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
        { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
        { mimeType: "video/webm", ext: "webm" },
        { mimeType: "video/mp4", ext: "mp4" },
      ];

  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "", ext: "webm" };
}

export function pickSupportedAudioMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "audio/webm", ext: "webm" };
  }
  const candidates = [
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" },
    { mimeType: "audio/mp4", ext: "m4a" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", ext: "webm" };
}

/* ─── Procedural Demo Media Generators ───────────────────────────────────── */

export async function generateDemoImage(variant: "cosmos" | "portrait" = "cosmos"): Promise<File> {
  const w = 1280;
  const h = 720;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (variant === "cosmos") {
    grad.addColorStop(0, "#090d24");
    grad.addColorStop(0.45, "#241856");
    grad.addColorStop(0.75, "#0d4a7a");
    grad.addColorStop(1, "#091b33");
  } else {
    grad.addColorStop(0, "#102a43");
    grad.addColorStop(0.5, "#334e68");
    grad.addColorStop(1, "#627d98");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Nebula glow orbs
  const drawOrb = (cx: number, cy: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawOrb(340, 260, 260, "rgba(0, 210, 255, 0.42)");
  drawOrb(860, 420, 320, "rgba(192, 132, 252, 0.36)");
  drawOrb(640, 180, 200, "rgba(251, 191, 36, 0.28)");

  // Stars & geometric crest
  for (let i = 0; i < 120; i++) {
    const x = ((i * 397) % w);
    const y = ((i * 613) % h);
    const r = (i % 4 === 0 ? 2 : 1);
    ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 5) * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized wave & focal card
  ctx.strokeStyle = "rgba(0, 229, 255, 0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 12) {
    const y = h * 0.62 + Math.sin(x * 0.012) * 55 + Math.cos(x * 0.028) * 20;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MEDIAFORGE STUDIO", w / 2, h * 0.42);
  ctx.fillStyle = "rgba(165, 243, 252, 0.85)";
  ctx.font = "24px monospace";
  ctx.fillText("SAMPLE CELESTIAL TEST CARD · 1280 × 720", w / 2, h * 0.49);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/png")
  );
  return new File([blob], "demo-celestial-frame.png", { type: "image/png" });
}

export async function generateDemoAudio(durationSec = 4.5): Promise<File> {
  const sampleRate = 44100;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = new AudioContext().createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // Gentle ambient chord progression + rhythmic pulse
  const chords = [
    [220, 277.18, 329.63], // A major
    [196, 246.94, 293.66], // G major
    [174.61, 220, 261.63], // F major
  ];

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(chords.length - 1, Math.floor((t / durationSec) * chords.length));
    const freqs = chords[chordIdx];
    const beatEnv = 0.45 + 0.55 * Math.pow(Math.sin(Math.PI * ((t * 2) % 1)), 2);
    const fadeIn = Math.min(1, t / 0.18);
    const fadeOut = Math.min(1, (durationSec - t) / 0.25);
    const env = fadeIn * fadeOut * beatEnv * 0.22;

    let sL = 0;
    let sR = 0;
    for (let f = 0; f < freqs.length; f++) {
      const freq = freqs[f];
      sL += Math.sin(2 * Math.PI * freq * t + f * 0.3);
      sR += Math.sin(2 * Math.PI * (freq * 1.003) * t + f * 0.7);
    }
    left[i] = (sL / freqs.length) * env;
    right[i] = (sR / freqs.length) * env;
  }

  // Encode stereo 16-bit PCM WAV inline
  const numChannels = 2;
  const dataBytes = length * numChannels * 2;
  const wav = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(wav);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new File([wav], "demo-celestial-synth.wav", { type: "audio/wav" });
}

export async function generateDemoGif(): Promise<File> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const width = 320;
  const height = 180;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const encoder = GIFEncoder();
  const totalFrames = 18;

  for (let f = 0; f < totalFrames; f++) {
    const t = (f / totalFrames) * Math.PI * 2;
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#0b1026");
    grad.addColorStop(1, "#2a1459");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2 + Math.cos(t) * 68;
    const cy = height / 2 + Math.sin(t * 2) * 32;
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    glow.addColorStop(0, "#00e5ff");
    glow.addColorStop(0.5, "rgba(168,85,247,0.65)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`MEDIAFORGE GIF #${String(f + 1).padStart(2, "0")}`, width / 2, height - 18);

    const rgba = ctx.getImageData(0, 0, width, height).data;
    const palette = quantize(rgba, 128);
    const index = applyPalette(rgba, palette);
    encoder.writeFrame(index, width, height, { palette, delay: 70, repeat: 0 });
  }

  encoder.finish();
  const bytes = new Uint8Array(encoder.bytes());
  return new File([bytes], "demo-orbit-loop.gif", { type: "image/gif" });
}

export async function generateDemoVideo(durationSec = 3.2): Promise<File> {
  const width = 640;
  const height = 360;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(220, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + durationSec * 0.5);
  osc.frequency.exponentialRampToValueAtTime(293.66, audioCtx.currentTime + durationSec);
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  osc.connect(gain);
  gain.connect(dest);

  const canvasStream = canvas.captureStream(30);
  const combined = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const { mimeType, ext } = pickSupportedVideoMime(false);
  const recorder = mimeType
    ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 2_200_000 })
    : new MediaRecorder(combined);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const startMs = performance.now();
  const totalMs = durationSec * 1000;

  osc.start();
  recorder.start(100);

  await new Promise<void>((resolve) => {
    const renderFrame = () => {
      const elapsed = performance.now() - startMs;
      const p = Math.min(1, elapsed / totalMs);
      const t = p * Math.PI * 2;

      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, "#080d22");
      bg.addColorStop(0.5, "#1d1446");
      bg.addColorStop(1, "#09304d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Animated waveform bars
      for (let i = 0; i < 24; i++) {
        const bx = 56 + i * 22;
        const bh = 30 + Math.abs(Math.sin(t * 2 + i * 0.45)) * 90;
        ctx.fillStyle = i % 2 === 0 ? "rgba(0, 229, 255, 0.7)" : "rgba(192, 132, 252, 0.7)";
        ctx.fillRect(bx, height * 0.65 - bh / 2, 12, bh);
      }

      // Orbiting orb
      const ox = width / 2 + Math.cos(t * 2) * 160;
      const oy = 115 + Math.sin(t * 3) * 35;
      const orb = ctx.createRadialGradient(ox, oy, 2, ox, oy, 32);
      orb.addColorStop(0, "#ffffff");
      orb.addColorStop(0.4, "#00e5ff");
      orb.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(ox, oy, 32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MEDIAFORGE DEMO CLIP", width / 2, 54);
      ctx.fillStyle = "#67e8f9";
      ctx.font = "14px monospace";
      ctx.fillText(`TIME ${elapsed.toFixed(0)}ms / ${totalMs.toFixed(0)}ms`, width / 2, height - 24);

      if (elapsed < totalMs) {
        requestAnimationFrame(renderFrame);
      } else {
        recorder.stop();
        osc.stop();
        resolve();
      }
    };
    requestAnimationFrame(renderFrame);
  });

  const blob = await new Promise<Blob>((resolve) => {
    if (recorder.state === "inactive") {
      resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
    } else {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
    }
  });

  combined.getTracks().forEach((tr) => tr.stop());
  await audioCtx.close().catch(() => {});

  return new File([blob], `demo-celestial-clip.${ext}`, {
    type: mimeType || "video/webm",
  });
}
