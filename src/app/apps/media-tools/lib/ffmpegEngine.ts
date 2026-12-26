/**
 * Self-contained single-threaded FFmpeg.wasm Blob Worker engine.
 * Loads @ffmpeg/core@0.12.6 UMD core + WASM lazily from CDN with failover,
 * requiring zero COOP/COEP headers and bypassing Next.js/Turbopack worker bundling pitfalls.
 */

export interface FfmpegJobInput {
  name: string;
  data: File | Blob | Uint8Array;
}

export interface FfmpegJobOptions {
  inputs: FfmpegJobInput[];
  args: string[];
  outputName: string;
  outputMime: string;
  onProgress?: (pct: number) => void;
  onLog?: (msg: string) => void;
}

const CDN_SOURCES = [
  "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd",
  "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd",
];

const WORKER_BOOTSTRAP = `
let core = null;
let loaded = false;

self.onmessage = async (event) => {
  const { id, type, payload } = event.data;
  try {
    if (type === "LOAD") {
      if (loaded && core) {
        self.postMessage({ id, type: "LOADED" });
        return;
      }
      const { coreBlobUrl, wasmBlobUrl } = payload;
      importScripts(coreBlobUrl);
      if (typeof self.createFFmpegCore !== "function") {
        throw new Error("createFFmpegCore factory not found in loaded script.");
      }
      const configStr = btoa(JSON.stringify({ wasmURL: wasmBlobUrl, workerURL: "" }));
      core = await self.createFFmpegCore({
        mainScriptUrlOrBlob: coreBlobUrl + "#" + configStr,
        locateFile: (path) => {
          if (path.endsWith(".wasm")) return wasmBlobUrl;
          return path;
        }
      });
      core.setLogger((entry) => {
        if (entry && entry.message) {
          self.postMessage({ type: "LOG", data: entry.message });
        }
      });
      core.setProgress((prog) => {
        if (prog && typeof prog.progress === "number") {
          self.postMessage({ type: "PROGRESS", data: Math.max(0, Math.min(1, prog.progress)) });
        }
      });
      loaded = true;
      self.postMessage({ id, type: "LOADED" });
      return;
    }

    if (type === "EXEC") {
      if (!core || !loaded) throw new Error("FFmpeg core not loaded.");
      const { files, args, outputName } = payload;

      // Write input files into MEMFS
      for (const f of files) {
        core.FS.writeFile(f.name, new Uint8Array(f.buffer));
      }

      // Execute FFmpeg command
      const exitCode = core.exec(...args);
      let outBytes = null;
      try {
        outBytes = core.FS.readFile(outputName);
      } catch (readErr) {
        throw new Error("FFmpeg did not produce output '" + outputName + "' (exit code " + exitCode + ").");
      }

      // Clean up MEMFS
      for (const f of files) {
        try { core.FS.unlink(f.name); } catch {}
      }
      try { core.FS.unlink(outputName); } catch {}

      const copy = new Uint8Array(outBytes);
      self.postMessage({ id, type: "DONE", buffer: copy.buffer }, [copy.buffer]);
      return;
    }
  } catch (err) {
    self.postMessage({ id, type: "ERROR", error: err && err.message ? err.message : String(err) });
  }
};
`;

let workerInstance: Worker | null = null;
let loadedState = false;
let loadingPromise: Promise<void> | null = null;
let cachedCoreBlobUrl: string | null = null;
let cachedWasmBlobUrl: string | null = null;
let activeProgressCb: ((pct: number) => void) | null = null;
let activeLogCb: ((msg: string) => void) | null = null;
let msgSeq = 1;

const pendingRequests = new Map<
  number,
  {
    resolve: (val: unknown) => void;
    reject: (err: Error) => void;
  }
>();

function ensureWorker(): Worker {
  if (workerInstance) return workerInstance;
  const blob = new Blob([WORKER_BOOTSTRAP], { type: "text/javascript" });
  const url = URL.createObjectURL(blob);
  const w = new Worker(url);
  URL.revokeObjectURL(url);

  w.onmessage = (e: MessageEvent) => {
    const msg = e.data as {
      id?: number;
      type: string;
      data?: unknown;
      buffer?: ArrayBuffer;
      error?: string;
    };
    if (msg.type === "LOG" && typeof msg.data === "string") {
      activeLogCb?.(msg.data);
      return;
    }
    if (msg.type === "PROGRESS" && typeof msg.data === "number") {
      activeProgressCb?.(Math.round(msg.data * 100));
      return;
    }
    if (msg.id && pendingRequests.has(msg.id)) {
      const pending = pendingRequests.get(msg.id)!;
      pendingRequests.delete(msg.id);
      if (msg.type === "ERROR") {
        pending.reject(new Error(msg.error || "FFmpeg worker error"));
      } else if (msg.type === "DONE") {
        pending.resolve(msg.buffer);
      } else {
        pending.resolve(true);
      }
    }
  };

  w.onerror = (err) => {
    for (const [, pending] of pendingRequests) {
      pending.reject(new Error(err.message || "FFmpeg Web Worker crashed"));
    }
    pendingRequests.clear();
    workerInstance = null;
    loadedState = false;
    loadingPromise = null;
  };

  workerInstance = w;
  return w;
}

function sendWorkerMessage<T>(
  type: "LOAD" | "EXEC",
  payload: unknown,
  transfer: Transferable[] = []
): Promise<T> {
  const w = ensureWorker();
  const id = msgSeq++;
  return new Promise<T>((resolve, reject) => {
    pendingRequests.set(id, {
      resolve: resolve as (v: unknown) => void,
      reject,
    });
    w.postMessage({ id, type, payload }, transfer);
  });
}

async function fetchAsBlobUrl(url: string, mime: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const buf = await res.arrayBuffer();
  return URL.createObjectURL(new Blob([buf], { type: mime }));
}

export function isFfmpegLoaded(): boolean {
  return loadedState;
}

export async function loadFfmpeg(
  onStatus?: (msg: string) => void
): Promise<void> {
  if (loadedState && workerInstance) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    let lastErr: unknown = null;
    for (const base of CDN_SOURCES) {
      try {
        if (!cachedCoreBlobUrl) {
          onStatus?.("Downloading FFmpeg.wasm core script (~120 KB)...");
          cachedCoreBlobUrl = await fetchAsBlobUrl(
            `${base}/ffmpeg-core.js`,
            "text/javascript"
          );
        }
        if (!cachedWasmBlobUrl) {
          onStatus?.("Downloading FFmpeg.wasm binary (~31 MB, cached once)...");
          cachedWasmBlobUrl = await fetchAsBlobUrl(
            `${base}/ffmpeg-core.wasm`,
            "application/wasm"
          );
        }
        onStatus?.("Initializing WebAssembly runtime...");
        await sendWorkerMessage("LOAD", {
          coreBlobUrl: cachedCoreBlobUrl,
          wasmBlobUrl: cachedWasmBlobUrl,
        });
        loadedState = true;
        onStatus?.("FFmpeg.wasm ready");
        return;
      } catch (err) {
        lastErr = err;
        if (cachedCoreBlobUrl) {
          URL.revokeObjectURL(cachedCoreBlobUrl);
          cachedCoreBlobUrl = null;
        }
        if (cachedWasmBlobUrl) {
          URL.revokeObjectURL(cachedWasmBlobUrl);
          cachedWasmBlobUrl = null;
        }
      }
    }
    throw lastErr instanceof Error
      ? lastErr
      : new Error("Failed to download FFmpeg.wasm from CDN.");
  })();

  try {
    await loadingPromise;
  } finally {
    if (!loadedState) loadingPromise = null;
  }
}

export function abortFfmpeg(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  if (cachedCoreBlobUrl) {
    URL.revokeObjectURL(cachedCoreBlobUrl);
    cachedCoreBlobUrl = null;
  }
  if (cachedWasmBlobUrl) {
    URL.revokeObjectURL(cachedWasmBlobUrl);
    cachedWasmBlobUrl = null;
  }
  loadedState = false;
  loadingPromise = null;
  for (const [, pending] of pendingRequests) {
    pending.reject(new Error("FFmpeg job aborted by user."));
  }
  pendingRequests.clear();
}

export async function runFfmpegJob(
  options: FfmpegJobOptions
): Promise<Blob> {
  activeProgressCb = options.onProgress ?? null;
  activeLogCb = options.onLog ?? null;

  try {
    await loadFfmpeg((s) => options.onLog?.(s));

    const filePayloads: Array<{ name: string; buffer: ArrayBuffer }> = [];
    const transfers: Transferable[] = [];

    for (const inp of options.inputs) {
      let ab: ArrayBuffer;
      if (inp.data instanceof Uint8Array) {
        const copy = new Uint8Array(inp.data);
        ab = copy.buffer;
      } else {
        ab = await inp.data.arrayBuffer();
      }
      filePayloads.push({ name: inp.name, buffer: ab });
      transfers.push(ab);
    }

    const outBuffer = await sendWorkerMessage<ArrayBuffer>(
      "EXEC",
      {
        files: filePayloads,
        args: options.args,
        outputName: options.outputName,
      },
      transfers
    );

    return new Blob([outBuffer], { type: options.outputMime });
  } finally {
    activeProgressCb = null;
    activeLogCb = null;
  }
}

/* ─── High-Level FFmpeg Presets ─────────────────────────────────────────── */

export type VideoFormatTarget = "mp4" | "mov" | "webm" | "mkv" | "avi";
export type AudioFormatTarget = "mp3" | "wav" | "m4a" | "m4r" | "ogg" | "flac" | "aac";

const VIDEO_MIME: Record<VideoFormatTarget, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
};

const AUDIO_MIME: Record<AudioFormatTarget, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  m4r: "audio/mp4",
  ogg: "audio/ogg",
  flac: "audio/flac",
  aac: "audio/aac",
};

export async function transcodeVideoWithFfmpeg(
  file: File,
  target: VideoFormatTarget,
  options: {
    crf?: number;
    videoBitrateKbps?: number;
    scaleWidth?: number;
    onProgress?: (pct: number) => void;
    onLog?: (msg: string) => void;
  } = {}
): Promise<Blob> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
  const inName = `input.${ext}`;
  const outName = `output.${target}`;
  const args: string[] = ["-i", inName];

  if (options.scaleWidth && options.scaleWidth > 0) {
    args.push("-vf", `scale=${options.scaleWidth}:-2`);
  }

  if (target === "webm") {
    args.push("-c:v", "libvpx", "-b:v", `${options.videoBitrateKbps ?? 1800}k`, "-c:a", "libvorbis");
  } else if (target === "avi") {
    args.push("-c:v", "mpeg4", "-q:v", "5", "-c:a", "mp3");
  } else {
    args.push("-c:v", "libx264", "-preset", "ultrafast");
    if (options.videoBitrateKbps) {
      args.push("-b:v", `${options.videoBitrateKbps}k`);
    } else {
      args.push("-crf", String(options.crf ?? 24));
    }
    args.push("-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k");
    if (target === "mp4" || target === "mov") {
      args.push("-movflags", "+faststart");
    }
  }

  args.push("-y", outName);

  return runFfmpegJob({
    inputs: [{ name: inName, data: file }],
    args,
    outputName: outName,
    outputMime: VIDEO_MIME[target],
    onProgress: options.onProgress,
    onLog: options.onLog,
  });
}

export async function transcodeAudioWithFfmpeg(
  fileOrBlob: File | Blob,
  inputExt: string,
  target: AudioFormatTarget,
  options: {
    bitrateKbps?: number;
    sampleRate?: number;
    channels?: 1 | 2;
    onProgress?: (pct: number) => void;
    onLog?: (msg: string) => void;
  } = {}
): Promise<Blob> {
  const inName = `input.${inputExt || "wav"}`;
  const outName = target === "m4r" ? "output.m4a" : `output.${target}`;
  const args: string[] = ["-i", inName, "-vn"];

  if (options.sampleRate) args.push("-ar", String(options.sampleRate));
  if (options.channels) args.push("-ac", String(options.channels));

  const bitrate = `${options.bitrateKbps ?? 192}k`;

  switch (target) {
    case "mp3":
      args.push("-c:a", "libmp3lame", "-b:a", bitrate);
      break;
    case "wav":
      args.push("-c:a", "pcm_s16le");
      break;
    case "m4a":
    case "m4r":
    case "aac":
      args.push("-c:a", "aac", "-b:a", bitrate);
      break;
    case "ogg":
      args.push("-c:a", "libvorbis", "-b:a", bitrate);
      break;
    case "flac":
      args.push("-c:a", "flac");
      break;
  }

  args.push("-y", outName);

  return runFfmpegJob({
    inputs: [{ name: inName, data: fileOrBlob }],
    args,
    outputName: outName,
    outputMime: AUDIO_MIME[target],
    onProgress: options.onProgress,
    onLog: options.onLog,
  });
}
