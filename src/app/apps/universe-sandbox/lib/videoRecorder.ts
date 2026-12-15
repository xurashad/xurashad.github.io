// Pro Simulation Video Recording Engine for Universe Sandbox
// Composites WebGL2 3D viewport + optional 2D HUD overlay + telemetry watermark + WebAudio stream.

export interface VideoRecordingOptions {
  resolution: "native" | "720p" | "1080p";
  fps: 30 | 60;
  bitrateMbps: 6 | 12 | 20;
  includeHud: boolean;
  includeWatermark: boolean;
  includeAudio: boolean;
  maxDurationS: number; // 0 = manual stop, else auto-stop at duration
}

export interface RecordedClip {
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationS: number;
}

export const DEFAULT_VIDEO_OPTIONS: VideoRecordingOptions = {
  resolution: "1080p",
  fps: 60,
  bitrateMbps: 12,
  includeHud: true,
  includeWatermark: true,
  includeAudio: true,
  maxDurationS: 0,
};

function selectSupportedMimeType(): { mimeType: string; ext: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "video/webm", ext: "webm" };
  }
  const candidates: { mimeType: string; ext: "mp4" | "webm" }[] = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp9", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "video/webm", ext: "webm" };
}

export class SimulationVideoRecorder {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private options: VideoRecordingOptions = { ...DEFAULT_VIDEO_OPTIONS };
  private recording = false;
  private paused = false;
  private elapsedActiveS = 0;
  private lastTickMs = 0;
  private stopPromiseResolver: ((clip: RecordedClip | null) => void) | null = null;
  private chosenExt: "mp4" | "webm" = "webm";
  private chosenMime = "video/webm";

  public isRecording(): boolean {
    return this.recording;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getElapsedS(): number {
    return this.elapsedActiveS;
  }

  public start(
    sourceWebglCanvas: HTMLCanvasElement,
    options: VideoRecordingOptions,
    audioStream?: MediaStream | null,
  ): boolean {
    if (typeof MediaRecorder === "undefined" || this.recording) return false;

    this.options = { ...options };
    let targetW = sourceWebglCanvas.width || 1280;
    let targetH = sourceWebglCanvas.height || 720;
    if (options.resolution === "720p") {
      targetW = 1280;
      targetH = 720;
    } else if (options.resolution === "1080p") {
      targetW = 1920;
      targetH = 1080;
    }
    // Keep even pixel dims for hardware encoders
    targetW = Math.max(320, targetW - (targetW % 2));
    targetH = Math.max(240, targetH - (targetH % 2));

    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
    }
    this.canvas.width = targetW;
    this.canvas.height = targetH;
    this.ctx = this.canvas.getContext("2d");

    const stream = this.canvas.captureStream(options.fps);
    if (options.includeAudio && audioStream) {
      for (const track of audioStream.getAudioTracks()) {
        stream.addTrack(track);
      }
    }

    const picked = selectSupportedMimeType();
    this.chosenMime = picked.mimeType;
    this.chosenExt = picked.ext;
    this.chunks = [];

    try {
      this.recorder = new MediaRecorder(stream, {
        mimeType: picked.mimeType,
        videoBitsPerSecond: options.bitrateMbps * 1_000_000,
      });
    } catch {
      this.recorder = new MediaRecorder(stream);
      this.chosenMime = this.recorder.mimeType || "video/webm";
      this.chosenExt = this.chosenMime.includes("mp4") ? "mp4" : "webm";
    }

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
    };

    this.recorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: this.chosenMime });
      const url = URL.createObjectURL(blob);
      const clip: RecordedClip = {
        url,
        filename: `universe-sandbox-${Date.now()}.${this.chosenExt}`,
        mimeType: this.chosenMime,
        sizeBytes: blob.size,
        durationS: this.elapsedActiveS,
      };
      this.recording = false;
      this.paused = false;
      this.recorder = null;
      const res = this.stopPromiseResolver;
      this.stopPromiseResolver = null;
      if (res) res(clip);
    };

    this.recording = true;
    this.paused = false;
    this.elapsedActiveS = 0;
    this.lastTickMs = performance.now();
    this.recorder.start(250);
    return true;
  }

  public pause(): void {
    if (!this.recording || this.paused || !this.recorder) return;
    if (this.recorder.state === "recording") {
      this.recorder.pause();
      this.paused = true;
    }
  }

  public resume(): void {
    if (!this.recording || !this.paused || !this.recorder) return;
    if (this.recorder.state === "paused") {
      this.recorder.resume();
      this.paused = false;
      this.lastTickMs = performance.now();
    }
  }

  /** Composite one live frame onto the offscreen stream canvas; returns true if timed limit hit. */
  public compositeFrame(
    webglCanvas: HTMLCanvasElement,
    hudCanvas: HTMLCanvasElement | null,
    watermarkText: string,
  ): boolean {
    if (!this.recording || this.paused || !this.canvas || !this.ctx) return false;

    const now = performance.now();
    const dt = Math.min(0.2, Math.max(0, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;
    this.elapsedActiveS += dt;

    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const ctx = this.ctx;
    ctx.fillStyle = "#020209";
    ctx.fillRect(0, 0, cw, ch);

    const sw = Math.max(1, webglCanvas.width);
    const sh = Math.max(1, webglCanvas.height);
    const scale = Math.min(cw / sw, ch / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.drawImage(webglCanvas, dx, dy, dw, dh);
    if (this.options.includeHud && hudCanvas && hudCanvas.width > 0 && hudCanvas.height > 0) {
      ctx.drawImage(hudCanvas, dx, dy, dw, dh);
    }

    if (this.options.includeWatermark && watermarkText) {
      ctx.save();
      ctx.font = "600 13px ui-monospace, SFMono-Regular, Menlo, monospace";
      const padX = 10;
      const textW = ctx.measureText(watermarkText).width;
      const bx = 16;
      const by = ch - 38;
      ctx.fillStyle = "rgba(4, 7, 20, 0.72)";
      ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, textW + padX * 2, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(watermarkText, bx + padX, by + 16);
      ctx.restore();
    }

    return this.options.maxDurationS > 0 && this.elapsedActiveS >= this.options.maxDurationS;
  }

  public stop(): Promise<RecordedClip | null> {
    if (!this.recording || !this.recorder) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      this.stopPromiseResolver = resolve;
      if (this.recorder && this.recorder.state !== "inactive") {
        this.recorder.stop();
      } else {
        this.recording = false;
        this.stopPromiseResolver = null;
        resolve(null);
      }
    });
  }
}
