/**
 * Comprehensive Web Audio DSP Engine:
 * Decode, Waveform, WAV Encoding, Trim, Split, Merge, Volume/Limiter, LUFS Normalize,
 * WSOLA Time-Stretch & Pitch-Shift, 10-Band EQ, Reverb/Echo/8D/Robot/Radio/Lo-Fi FX,
 * Silence Removal, Spectral Noise Reduction, Mid/Side Vocal Remover & 4-Band Stem Splitter,
 * FFT Spectrogram, and Downloadable Formant Speech WAV Synthesizer.
 */

export async function decodeAudioFile(file: File | Blob): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function extractWaveformPeaks(
  buffer: AudioBuffer,
  bars = 220
): Float32Array {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const peaks = new Float32Array(bars);
  const step = Math.max(1, Math.floor(ch0.length / bars));

  for (let b = 0; b < bars; b++) {
    const start = b * step;
    const end = Math.min(ch0.length, start + step);
    let maxVal = 0;
    for (let i = start; i < end; i++) {
      const v = (Math.abs(ch0[i]) + Math.abs(ch1[i])) * 0.5;
      if (v > maxVal) maxVal = v;
    }
    peaks[b] = maxVal;
  }
  return peaks;
}

export function encodeWav(
  buffer: AudioBuffer,
  bitDepth: 16 | 24 = 16
): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      if (bitDepth === 16) {
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      } else {
        const val = Math.round(sample < 0 ? sample * 0x800000 : sample * 0x7fffff);
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
      }
      offset += bytesPerSample;
    }
  }

  return new Blob([out], { type: "audio/wav" });
}

function createAudioBuffer(
  channels: number,
  length: number,
  sampleRate: number
): AudioBuffer {
  return new OfflineAudioContext(channels, Math.max(1, length), sampleRate).createBuffer(
    channels,
    Math.max(1, length),
    sampleRate
  );
}

export function cloneSliceBuffer(
  buffer: AudioBuffer,
  startSample: number,
  endSample: number
): AudioBuffer {
  const s = Math.max(0, Math.min(buffer.length, Math.floor(startSample)));
  const e = Math.max(s + 1, Math.min(buffer.length, Math.floor(endSample)));
  const len = e - s;
  const out = createAudioBuffer(buffer.numberOfChannels, len, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    out.getChannelData(c).set(buffer.getChannelData(c).subarray(s, e));
  }
  return out;
}

export function trimOrCutAudio(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number,
  mode: "keep" | "cut-middle"
): AudioBuffer {
  const sr = buffer.sampleRate;
  const s = Math.max(0, Math.min(buffer.length - 1, Math.floor(startSec * sr)));
  const e = Math.max(s + 1, Math.min(buffer.length, Math.floor(endSec * sr)));

  if (mode === "keep") {
    return cloneSliceBuffer(buffer, s, e);
  }

  const headLen = s;
  const tailLen = buffer.length - e;
  const totalLen = Math.max(1, headLen + tailLen);
  const out = createAudioBuffer(buffer.numberOfChannels, totalLen, sr);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c);
    const dst = out.getChannelData(c);
    if (headLen > 0) dst.set(src.subarray(0, s), 0);
    if (tailLen > 0) dst.set(src.subarray(e), headLen);
  }
  return out;
}

export function splitAudioByMarkers(
  buffer: AudioBuffer,
  markerTimesSec: number[]
): Array<{ startSec: number; endSec: number; buffer: AudioBuffer }> {
  const duration = buffer.duration;
  const points = Array.from(
    new Set([
      0,
      ...markerTimesSec.filter((t) => t > 0.05 && t < duration - 0.05),
      duration,
    ])
  ).sort((a, b) => a - b);

  const segments: Array<{ startSec: number; endSec: number; buffer: AudioBuffer }> = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (b - a < 0.05) continue;
    segments.push({
      startSec: a,
      endSec: b,
      buffer: trimOrCutAudio(buffer, a, b, "keep"),
    });
  }
  return segments;
}

export function mergeAudioBuffers(
  buffers: AudioBuffer[],
  options: { crossfadeSec?: number; gapSec?: number } = {}
): AudioBuffer {
  if (buffers.length === 0) {
    return createAudioBuffer(2, 1, 44100);
  }
  const sr = buffers[0].sampleRate;
  const chCount = Math.max(...buffers.map((b) => b.numberOfChannels));
  const gapSamples = Math.max(0, Math.round((options.gapSec ?? 0) * sr));
  const fadeSamples = Math.max(0, Math.round((options.crossfadeSec ?? 0) * sr));

  // Resample mismatched sample rates simply via linear interpolation if needed
  const normalized = buffers.map((buf) => {
    if (buf.sampleRate === sr) return buf;
    const targetLen = Math.max(1, Math.round((buf.length / buf.sampleRate) * sr));
    const res = createAudioBuffer(buf.numberOfChannels, targetLen, sr);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const s = buf.getChannelData(c);
      const d = res.getChannelData(c);
      for (let i = 0; i < targetLen; i++) {
        const pos = (i / targetLen) * (s.length - 1);
        const i0 = Math.floor(pos);
        const frac = pos - i0;
        const i1 = Math.min(s.length - 1, i0 + 1);
        d[i] = s[i0] * (1 - frac) + s[i1] * frac;
      }
    }
    return res;
  });

  let totalLen = 0;
  normalized.forEach((b, idx) => {
    totalLen += b.length;
    if (idx > 0) {
      totalLen += gapSamples;
      if (gapSamples === 0) totalLen -= Math.min(fadeSamples, Math.floor(b.length / 2));
    }
  });

  const out = createAudioBuffer(chCount, Math.max(1, totalLen), sr);
  let cursor = 0;

  normalized.forEach((b, idx) => {
    const overlap =
      idx > 0 && gapSamples === 0
        ? Math.min(fadeSamples, Math.floor(b.length / 2), cursor)
        : 0;
    const writeStart = idx === 0 ? 0 : cursor + (gapSamples > 0 ? gapSamples : -overlap);

    for (let c = 0; c < chCount; c++) {
      const src = b.getChannelData(Math.min(c, b.numberOfChannels - 1));
      const dst = out.getChannelData(c);
      for (let i = 0; i < b.length; i++) {
        const pos = writeStart + i;
        if (pos >= dst.length) break;
        if (overlap > 0 && i < overlap) {
          const t = i / overlap;
          const gainIn = Math.sin(t * Math.PI * 0.5);
          const gainOut = Math.cos(t * Math.PI * 0.5);
          dst[pos] = dst[pos] * gainOut + src[i] * gainIn;
        } else {
          dst[pos] = src[i];
        }
      }
    }
    cursor = writeStart + b.length;
  });

  return out;
}

export function reverseAudioBuffer(buffer: AudioBuffer): AudioBuffer {
  const out = createAudioBuffer(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate
  );
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c);
    const dst = out.getChannelData(c);
    const len = src.length;
    for (let i = 0; i < len; i++) {
      dst[i] = src[len - 1 - i];
    }
  }
  return out;
}

export type FadeCurve = "linear" | "exponential" | "logarithmic" | "s-curve";

function evalFadeCurve(t: number, curve: FadeCurve): number {
  const x = Math.max(0, Math.min(1, t));
  switch (curve) {
    case "exponential":
      return x * x;
    case "logarithmic":
      return Math.sqrt(x);
    case "s-curve":
      return 0.5 - 0.5 * Math.cos(x * Math.PI);
    default:
      return x;
  }
}

export function applyAudioFades(
  buffer: AudioBuffer,
  fadeInSec: number,
  fadeOutSec: number,
  curve: FadeCurve = "s-curve"
): AudioBuffer {
  const sr = buffer.sampleRate;
  const inSamples = Math.min(buffer.length, Math.max(0, Math.round(fadeInSec * sr)));
  const outSamples = Math.min(buffer.length, Math.max(0, Math.round(fadeOutSec * sr)));
  const out = createAudioBuffer(buffer.numberOfChannels, buffer.length, sr);

  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c);
    const dst = out.getChannelData(c);
    dst.set(src);
    for (let i = 0; i < inSamples; i++) {
      dst[i] *= evalFadeCurve(i / Math.max(1, inSamples), curve);
    }
    for (let i = 0; i < outSamples; i++) {
      const idx = buffer.length - 1 - i;
      dst[idx] *= evalFadeCurve(i / Math.max(1, outSamples), curve);
    }
  }
  return out;
}

export interface LoudnessStats {
  peakDb: number;
  rmsDb: number;
  approxLufs: number;
  stereoCorrelation: number;
}

export function measureAudioLoudness(buffer: AudioBuffer): LoudnessStats {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  let peak = 0;
  let sumSq = 0;
  let dot = 0;
  let sq0 = 0;
  let sq1 = 0;

  for (let i = 0; i < ch0.length; i++) {
    const a = ch0[i];
    const b = ch1[i];
    const p = Math.max(Math.abs(a), Math.abs(b));
    if (p > peak) peak = p;
    sumSq += (a * a + b * b) * 0.5;
    dot += a * b;
    sq0 += a * a;
    sq1 += b * b;
  }

  const rms = Math.sqrt(sumSq / Math.max(1, ch0.length));
  const peakDb = peak > 1e-6 ? 20 * Math.log10(peak) : -96;
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -96;
  const approxLufs = rmsDb - 0.691;
  const denom = Math.sqrt(sq0 * sq1);
  const stereoCorrelation = denom > 1e-9 ? dot / denom : 1;

  return { peakDb, rmsDb, approxLufs, stereoCorrelation };
}

export function applyGainAndLimiter(
  buffer: AudioBuffer,
  gainMultiplier: number,
  softLimit = true
): AudioBuffer {
  const out = createAudioBuffer(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate
  );
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c);
    const dst = out.getChannelData(c);
    for (let i = 0; i < src.length; i++) {
      let s = src[i] * gainMultiplier;
      if (softLimit) {
        if (Math.abs(s) > 0.85) {
          s = Math.sign(s) * (0.85 + 0.14 * Math.tanh((Math.abs(s) - 0.85) / 0.14));
        }
      } else {
        s = Math.max(-1, Math.min(1, s));
      }
      dst[i] = s;
    }
  }
  return out;
}

export function normalizeAudioBuffer(
  buffer: AudioBuffer,
  mode: "peak" | "lufs",
  targetDb: number
): AudioBuffer {
  const stats = measureAudioLoudness(buffer);
  const currentDb = mode === "peak" ? stats.peakDb : stats.approxLufs;
  const deltaDb = targetDb - currentDb;
  const gain = Math.pow(10, Math.min(36, Math.max(-36, deltaDb)) / 20);
  return applyGainAndLimiter(buffer, gain, true);
}

/**
 * Overlap-add (OLA / WSOLA-lite) time-scale modification preserving pitch.
 */
function timeScaleChannelOLA(
  src: Float32Array,
  speedRatio: number,
  sampleRate: number
): Float32Array {
  const winSize = Math.round(sampleRate * 0.04); // 40ms Hann window
  const hopOut = Math.round(winSize / 4);
  const hopIn = hopOut * speedRatio;
  const outLen = Math.max(1, Math.round(src.length / speedRatio));
  const out = new Float32Array(outLen);
  const norm = new Float32Array(outLen);

  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));
  }

  let inPos = 0;
  let outPos = 0;

  while (outPos < outLen && inPos < src.length) {
    const iBase = Math.floor(inPos);
    for (let k = 0; k < winSize; k++) {
      const si = iBase + k;
      const oi = outPos + k;
      if (si >= src.length || oi >= outLen) break;
      const w = hann[k];
      out[oi] += src[si] * w;
      norm[oi] += w;
    }
    inPos += hopIn;
    outPos += hopOut;
  }

  for (let i = 0; i < outLen; i++) {
    if (norm[i] > 1e-4) out[i] /= norm[i];
  }
  return out;
}

function resampleChannel(src: Float32Array, newLength: number): Float32Array {
  const dst = new Float32Array(newLength);
  if (newLength <= 1) return dst;
  const scale = (src.length - 1) / (newLength - 1);
  for (let i = 0; i < newLength; i++) {
    const pos = i * scale;
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    const i1 = Math.min(src.length - 1, i0 + 1);
    dst[i] = src[i0] * (1 - frac) + src[i1] * frac;
  }
  return dst;
}

export function changeAudioSpeed(
  buffer: AudioBuffer,
  speed: number,
  preservePitch = true
): AudioBuffer {
  const clamped = Math.max(0.25, Math.min(4, speed));
  if (Math.abs(clamped - 1) < 0.01) return buffer;

  if (!preservePitch) {
    const outLen = Math.max(1, Math.round(buffer.length / clamped));
    const out = createAudioBuffer(buffer.numberOfChannels, outLen, buffer.sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      out.getChannelData(c).set(resampleChannel(buffer.getChannelData(c), outLen));
    }
    return out;
  }

  const outLen = Math.max(1, Math.round(buffer.length / clamped));
  const out = createAudioBuffer(buffer.numberOfChannels, outLen, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const stretched = timeScaleChannelOLA(
      buffer.getChannelData(c),
      clamped,
      buffer.sampleRate
    );
    out.getChannelData(c).set(stretched.subarray(0, outLen));
  }
  return out;
}

export function changeAudioPitch(
  buffer: AudioBuffer,
  semitones: number
): AudioBuffer {
  const pitchFactor = Math.pow(2, semitones / 12);
  if (Math.abs(pitchFactor - 1) < 0.005) return buffer;

  const out = createAudioBuffer(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate
  );

  // Time-stretch by 1/pitchFactor then resample back to original length
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const stretched = timeScaleChannelOLA(
      buffer.getChannelData(c),
      1 / pitchFactor,
      buffer.sampleRate
    );
    const resampled = resampleChannel(stretched, buffer.length);
    out.getChannelData(c).set(resampled);
  }
  return out;
}

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  "Bass Boost": [8, 7, 5, 2, 0, 0, 0, 0, 1, 2],
  "Treble Boost": [0, 0, 0, 0, 0, 1, 3, 5, 7, 8],
  "Vocal Clarity": [-4, -3, -2, 0, 2, 4, 5, 4, 2, 0],
  "Podcast Voice": [-6, -3, 0, 2, 1, 3, 4, 3, 1, -1],
  Rock: [5, 4, 2, -1, -2, 0, 3, 5, 6, 5],
  Pop: [-1, 2, 4, 4, 2, -1, -1, 1, 3, 4],
  Jazz: [3, 2, 1, 2, -1, -1, 0, 2, 3, 4],
  Classical: [4, 3, 2, 1, -1, -1, 0, 2, 4, 5],
  Electronic: [6, 5, 2, 0, -2, 1, 3, 4, 6, 6],
  "Lo-Fi Warm": [-4, 2, 4, 3, 1, -1, -4, -7, -10, -12],
  "Telephone / Radio": [-18, -16, -12, 2, 5, 6, 4, -6, -14, -18],
};

export async function applyMultiBandEq(
  buffer: AudioBuffer,
  gainsDb: number[]
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate
  );
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  let prev: AudioNode = src;
  EQ_FREQUENCIES.forEach((freq, idx) => {
    const filter = ctx.createBiquadFilter();
    filter.type =
      idx === 0 ? "lowshelf" : idx === EQ_FREQUENCIES.length - 1 ? "highshelf" : "peaking";
    filter.frequency.value = freq;
    filter.Q.value = 1.2;
    filter.gain.value = gainsDb[idx] ?? 0;
    prev.connect(filter);
    prev = filter;
  });

  prev.connect(ctx.destination);
  src.start();
  return ctx.startRendering();
}

export type AudioEffectKind =
  | "reverb"
  | "echo"
  | "bass-boost"
  | "8d-audio"
  | "robot"
  | "radio"
  | "lofi";

function generateImpulseResponse(
  ctx: BaseAudioContext,
  durationSec: number,
  decay: number
): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const ir = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const data = ir.getChannelData(c);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return ir;
}

export async function applyAudioEffectChain(
  buffer: AudioBuffer,
  effect: AudioEffectKind,
  intensity = 0.65 // 0..1
): Promise<AudioBuffer> {
  const mix = Math.max(0, Math.min(1, intensity));
  const extraTail = effect === "reverb" || effect === "echo" || effect === "8d-audio" ? Math.round(buffer.sampleRate * 1.5) : 0;
  const ctx = new OfflineAudioContext(
    2,
    buffer.length + extraTail,
    buffer.sampleRate
  );

  // Ensure stereo buffer input
  const stereoIn = ctx.createBuffer(2, buffer.length, buffer.sampleRate);
  stereoIn.getChannelData(0).set(buffer.getChannelData(0));
  stereoIn
    .getChannelData(1)
    .set(buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0));

  const src = ctx.createBufferSource();
  src.buffer = stereoIn;

  if (effect === "reverb") {
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    dry.gain.value = 1 - mix * 0.45;
    wet.gain.value = mix * 0.85;
    const conv = ctx.createConvolver();
    conv.buffer = generateImpulseResponse(ctx, 1.8 + mix * 1.8, 2.2);
    src.connect(dry).connect(ctx.destination);
    src.connect(conv).connect(wet).connect(ctx.destination);
  } else if (effect === "echo") {
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const delay = ctx.createDelay(2.0);
    const fb = ctx.createGain();
    delay.delayTime.value = 0.24 + mix * 0.22;
    fb.gain.value = 0.35 + mix * 0.35;
    dry.gain.value = 1;
    wet.gain.value = mix * 0.7;

    src.connect(dry).connect(ctx.destination);
    src.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet).connect(ctx.destination);
  } else if (effect === "bass-boost") {
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = "lowshelf";
    lowShelf.frequency.value = 110;
    lowShelf.gain.value = 4 + mix * 12;
    const peak = ctx.createBiquadFilter();
    peak.type = "peaking";
    peak.frequency.value = 65;
    peak.Q.value = 1.1;
    peak.gain.value = mix * 6;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    src.connect(lowShelf).connect(peak).connect(comp).connect(ctx.destination);
  } else if (effect === "8d-audio") {
    // 360° binaural autopan + airy hall reverb
    const panner = ctx.createStereoPanner();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.14 + mix * 0.22;
    lfoGain.gain.value = 0.92;
    lfo.connect(lfoGain).connect(panner.pan);
    lfo.start();

    const conv = ctx.createConvolver();
    conv.buffer = generateImpulseResponse(ctx, 1.4, 2.8);
    const wet = ctx.createGain();
    wet.gain.value = 0.28 * mix + 0.15;
    const dry = ctx.createGain();
    dry.gain.value = 0.9;

    src.connect(panner);
    panner.connect(dry).connect(ctx.destination);
    panner.connect(conv).connect(wet).connect(ctx.destination);
  } else if (effect === "radio") {
    const hpf = ctx.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = 420;
    const lpf = ctx.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.value = 3200 - mix * 900;
    const mid = ctx.createBiquadFilter();
    mid.type = "peaking";
    mid.frequency.value = 1450;
    mid.gain.value = 6 + mix * 6;

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    const k = 15 + mix * 35;
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 255 - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    shaper.curve = curve;

    src.connect(hpf).connect(lpf).connect(mid).connect(shaper).connect(ctx.destination);
  } else if (effect === "robot") {
    const outBuf = createAudioBuffer(2, buffer.length, buffer.sampleRate);
    const modFreq = 45 + mix * 65;
    for (let c = 0; c < 2; c++) {
      const s = stereoIn.getChannelData(c);
      const d = outBuf.getChannelData(c);
      const combDelay = Math.round(buffer.sampleRate / 120);
      for (let i = 0; i < s.length; i++) {
        const ring = s[i] * Math.sin((2 * Math.PI * modFreq * i) / buffer.sampleRate);
        const comb = i >= combDelay ? s[i] + 0.55 * d[i - combDelay] : s[i];
        const fx = 0.55 * ring + 0.45 * comb;
        d[i] = s[i] * (1 - mix) + fx * mix;
      }
    }
    return outBuf;
  } else {
    // Lo-Fi: warm lowpass + bit-depth / sample-rate crush + subtle vinyl crackle
    const outBuf = createAudioBuffer(2, buffer.length, buffer.sampleRate);
    const stepHold = Math.max(1, Math.round(1 + mix * 5));
    const bits = Math.max(4, Math.round(12 - mix * 6));
    const levels = Math.pow(2, bits);
    for (let c = 0; c < 2; c++) {
      const s = stereoIn.getChannelData(c);
      const d = outBuf.getChannelData(c);
      let held = 0;
      let lp = 0;
      const alpha = 0.35 - mix * 0.2;
      for (let i = 0; i < s.length; i++) {
        if (i % stepHold === 0) {
          held = Math.round(s[i] * levels) / levels;
        }
        lp = lp + alpha * (held - lp);
        const crackle = Math.random() > 0.9985 ? (Math.random() * 2 - 1) * 0.08 * mix : 0;
        const hiss = (Math.random() * 2 - 1) * 0.004 * mix;
        d[i] = Math.max(-1, Math.min(1, lp + crackle + hiss));
      }
    }
    return outBuf;
  }

  src.start();
  return ctx.startRendering();
}

export interface SilenceRegion {
  startSec: number;
  endSec: number;
}

export function detectSilences(
  buffer: AudioBuffer,
  thresholdDb = -38,
  minDurationSec = 0.35
): SilenceRegion[] {
  const sr = buffer.sampleRate;
  const thresh = Math.pow(10, thresholdDb / 20);
  const win = Math.round(sr * 0.02); // 20ms windows
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;

  const regions: SilenceRegion[] = [];
  let inSilence = false;
  let silenceStart = 0;

  for (let i = 0; i < ch0.length; i += win) {
    const end = Math.min(ch0.length, i + win);
    let rms = 0;
    for (let k = i; k < end; k++) {
      const m = (Math.abs(ch0[k]) + Math.abs(ch1[k])) * 0.5;
      rms += m * m;
    }
    rms = Math.sqrt(rms / Math.max(1, end - i));
    const t = i / sr;

    if (rms < thresh) {
      if (!inSilence) {
        inSilence = true;
        silenceStart = t;
      }
    } else if (inSilence) {
      inSilence = false;
      if (t - silenceStart >= minDurationSec) {
        regions.push({ startSec: silenceStart, endSec: t });
      }
    }
  }
  if (inSilence && buffer.duration - silenceStart >= minDurationSec) {
    regions.push({ startSec: silenceStart, endSec: buffer.duration });
  }
  return regions;
}

export function removeSilences(
  buffer: AudioBuffer,
  regions: SilenceRegion[],
  paddingSec = 0.08
): AudioBuffer {
  if (regions.length === 0) return buffer;
  const keepRanges: Array<[number, number]> = [];
  let cursor = 0;

  for (const r of regions) {
    const cutStart = Math.min(buffer.duration, r.startSec + paddingSec);
    const cutEnd = Math.max(cutStart, r.endSec - paddingSec);
    if (cutStart > cursor + 0.02) {
      keepRanges.push([cursor, cutStart]);
    }
    cursor = Math.max(cursor, cutEnd);
  }
  if (cursor < buffer.duration - 0.02) {
    keepRanges.push([cursor, buffer.duration]);
  }
  if (keepRanges.length === 0) return buffer;

  const slices = keepRanges.map(([a, b]) => trimOrCutAudio(buffer, a, b, "keep"));
  return mergeAudioBuffers(slices, { crossfadeSec: 0.015 });
}

export async function reduceBackgroundNoise(
  buffer: AudioBuffer,
  strength = 0.6,
  humFilterHz: 0 | 50 | 60 = 60
): Promise<AudioBuffer> {
  // Stage 1: Rumble highpass + optional AC hum notch
  const ctx = new OfflineAudioContext(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate
  );
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const hpf = ctx.createBiquadFilter();
  hpf.type = "highpass";
  hpf.frequency.value = 75;

  let tail: AudioNode = hpf;
  src.connect(hpf);

  if (humFilterHz > 0) {
    const notch = ctx.createBiquadFilter();
    notch.type = "notch";
    notch.frequency.value = humFilterHz;
    notch.Q.value = 6;
    tail.connect(notch);
    tail = notch;
  }

  tail.connect(ctx.destination);
  src.start();
  const filtered = await ctx.startRendering();

  // Stage 2: Adaptive noise-floor RMS envelope gate
  const sr = filtered.sampleRate;
  const win = Math.round(sr * 0.015);
  const out = createAudioBuffer(filtered.numberOfChannels, filtered.length, sr);

  // Estimate noise floor from quietest 10% windows
  const ch0 = filtered.getChannelData(0);
  const winRms: number[] = [];
  for (let i = 0; i < ch0.length; i += win) {
    let s = 0;
    const end = Math.min(ch0.length, i + win);
    for (let k = i; k < end; k++) s += ch0[k] * ch0[k];
    winRms.push(Math.sqrt(s / Math.max(1, end - i)));
  }
  const sorted = [...winRms].sort((a, b) => a - b);
  const noiseFloor = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.12))] || 0.005;
  const gateThresh = noiseFloor * (1.6 + strength * 2.8);
  const attenuation = 1 - strength * 0.88;

  for (let c = 0; c < filtered.numberOfChannels; c++) {
    const srcC = filtered.getChannelData(c);
    const dstC = out.getChannelData(c);
    let envGain = 1;
    for (let w = 0; w < winRms.length; w++) {
      const target = winRms[w] < gateThresh ? attenuation : 1;
      const start = w * win;
      const end = Math.min(srcC.length, start + win);
      for (let i = start; i < end; i++) {
        envGain = envGain * 0.96 + target * 0.04;
        dstC[i] = srcC[i] * envGain;
      }
    }
  }

  return out;
}

export interface StemSplitResult {
  instrumental: AudioBuffer;
  vocals: AudioBuffer;
  bass: AudioBuffer;
  highs: AudioBuffer;
}

export async function splitVocalsAndStems(
  buffer: AudioBuffer,
  vocalGain = 1.0,
  instrumentalGain = 1.0
): Promise<StemSplitResult & { customMix: AudioBuffer }> {
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;

  const instrumental = createAudioBuffer(2, len, sr);
  const vocals = createAudioBuffer(2, len, sr);
  const customMix = createAudioBuffer(2, len, sr);

  const instL = instrumental.getChannelData(0);
  const instR = instrumental.getChannelData(1);
  const vocL = vocals.getChannelData(0);
  const vocR = vocals.getChannelData(1);
  const mixL = customMix.getChannelData(0);
  const mixR = customMix.getChannelData(1);

  for (let i = 0; i < len; i++) {
    const mid = (left[i] + right[i]) * 0.5;
    const side = (left[i] - right[i]) * 0.5;
    // Mid/Side separation: side emphasizes stereo instruments; mid emphasizes centered vocals
    instL[i] = side;
    instR[i] = -side;
    vocL[i] = mid;
    vocR[i] = mid;
    mixL[i] = Math.max(-1, Math.min(1, side * instrumentalGain + mid * vocalGain));
    mixR[i] = Math.max(-1, Math.min(1, -side * instrumentalGain + mid * vocalGain));
  }

  // Extract Bass (< 240 Hz) and Highs (> 3800 Hz) via OfflineAudioContext
  const renderBand = async (type: BiquadFilterType, freq: number) => {
    const ctx = new OfflineAudioContext(2, len, sr);
    const s = ctx.createBufferSource();
    s.buffer = buffer.numberOfChannels > 1 ? buffer : (() => {
      const st = createAudioBuffer(2, len, sr);
      st.getChannelData(0).set(left);
      st.getChannelData(1).set(left);
      return st;
    })();
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = 0.707;
    s.connect(f).connect(ctx.destination);
    s.start();
    return ctx.startRendering();
  };

  const [bass, highs] = await Promise.all([
    renderBand("lowpass", 240),
    renderBand("highpass", 3800),
  ]);

  return { instrumental, vocals, bass, highs, customMix };
}

export function renderSpectrogramToCanvas(
  buffer: AudioBuffer,
  canvas: HTMLCanvasElement
): void {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = "#050714";
  ctx.fillRect(0, 0, w, h);

  const ch = buffer.getChannelData(0);
  const fftSize = 256;
  const bins = fftSize / 2;
  const cols = Math.min(w, 360);
  const hop = Math.max(1, Math.floor((ch.length - fftSize) / cols));

  // Precompute Hann window
  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const colW = w / cols;
  const rowH = h / bins;

  for (let c = 0; c < cols; c++) {
    const start = c * hop;
    for (let k = 0; k < bins; k++) {
      let re = 0;
      let im = 0;
      const freq = (2 * Math.PI * k) / fftSize;
      for (let n = 0; n < fftSize; n++) {
        const sample = (ch[start + n] ?? 0) * hann[n];
        re += sample * Math.cos(freq * n);
        im -= sample * Math.sin(freq * n);
      }
      const mag = Math.sqrt(re * re + im * im) / (fftSize * 0.25);
      const db = Math.max(0, Math.min(1, (20 * Math.log10(mag + 1e-5) + 65) / 65));
      // Cosmic cyan-violet-amber heatmap
      const hue = 240 - db * 195;
      const light = 8 + db * 58;
      ctx.fillStyle = `hsl(${hue}, 92%, ${light}%)`;
      ctx.fillRect(c * colW, h - (k + 1) * rowH, Math.ceil(colW), Math.ceil(rowH));
    }
  }
}

/**
 * Offline downloadable Formant / Prosodic Speech WAV Synthesizer.
 * Enables users to export real WAV voiceover files to mix onto videos even without external TTS APIs.
 */
export function synthesizeSpeechToWav(
  text: string,
  options: {
    basePitchHz?: number; // 90..260
    rate?: number; // 0.6..1.8
  } = {}
): Blob {
  const clean = text.trim() || "MediaForge studio voiceover";
  const sampleRate = 22050;
  const baseF0 = options.basePitchHz ?? 145;
  const rate = Math.max(0.6, Math.min(1.8, options.rate ?? 1.0));
  const charDur = 0.068 / rate;
  const totalSec = Math.max(0.6, Math.min(25, clean.length * charDur + 0.25));
  const len = Math.floor(totalSec * sampleRate);
  const buf = createAudioBuffer(1, len, sampleRate);
  const out = buf.getChannelData(0);

  const vowelFormants: Record<string, [number, number]> = {
    a: [730, 1090],
    e: [530, 1840],
    i: [270, 2290],
    o: [570, 840],
    u: [300, 870],
  };

  let cursor = Math.floor(0.08 * sampleRate);
  let phase0 = 0;

  for (let idx = 0; idx < clean.length; idx++) {
    const ch = clean[idx].toLowerCase();
    const isSpace = ch === " " || ch === "," || ch === ".";
    const segLen = Math.floor((isSpace ? (ch === "." ? 0.18 : 0.07) : charDur) * sampleRate);
    if (cursor + segLen >= len) break;

    if (!isSpace && /[a-z0-9]/.test(ch)) {
      const formants = vowelFormants[ch] ?? [480 + ((ch.charCodeAt(0) % 5) * 65), 1450];
      const f0 = baseF0 * (1 + 0.08 * Math.sin(idx * 0.7) - (idx / clean.length) * 0.08);
      for (let i = 0; i < segLen; i++) {
        const t = i / segLen;
        const env = Math.sin(Math.PI * Math.min(1, t / 0.2)) * Math.sin(Math.PI * Math.min(1, (1 - t) / 0.2));
        phase0 += (2 * Math.PI * f0) / sampleRate;
        const glottal = Math.sin(phase0) + 0.5 * Math.sin(phase0 * 2) + 0.25 * Math.sin(phase0 * 3);
        const f1 = Math.sin((2 * Math.PI * formants[0] * i) / sampleRate);
        const f2 = Math.sin((2 * Math.PI * formants[1] * i) / sampleRate) * 0.45;
        const s = (0.45 * glottal + 0.35 * f1 * glottal + 0.2 * f2) * env * 0.42;
        out[cursor + i] = Math.max(-0.95, Math.min(0.95, s));
      }
    }
    cursor += segLen;
  }

  return encodeWav(buf, 16);
}
