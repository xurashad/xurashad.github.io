"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import {
  applyAudioEffectChain,
  applyGainAndLimiter,
  applyMultiBandEq,
  changeAudioPitch,
  changeAudioSpeed,
  decodeAudioFile,
  encodeWav,
  EQ_FREQUENCIES,
  EQ_PRESETS,
  measureAudioLoudness,
  normalizeAudioBuffer,
  reduceBackgroundNoise,
  renderSpectrogramToCanvas,
  splitVocalsAndStems,
  type AudioEffectKind,
  type LoudnessStats,
} from "../lib/audioEngine";
import {
  transcodeAudioWithFfmpeg,
  type AudioFormatTarget,
} from "../lib/ffmpegEngine";
import { blobToFile, downloadBlob, stripExtension, zipFiles } from "../lib/mediaUtils";
import {
  ErrorBox,
  FfmpegBadge,
  MediaDropZone,
  MediaResultBanner,
  ProgressBar,
  RangeSlider,
  SectionCard,
  SelectField,
  ToggleSwitch,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

export function AudioProcessingStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [stats, setStats] = useState<LoudnessStats | null>(null);

  const [gainPct, setGainPct] = useState(150);
  const [softLimit, setSoftLimit] = useState(true);
  const [normMode, setNormMode] = useState<"peak" | "lufs">("lufs");
  const [normTarget, setNormTarget] = useState(-14);
  const [speedVal, setSpeedVal] = useState(1.25);
  const [preservePitch, setPreservePitch] = useState(true);
  const [semitones, setSemitones] = useState(3);
  const [eqBands, setEqBands] = useState<number[]>([...EQ_PRESETS.Flat]);
  const [fxKind, setFxKind] = useState<AudioEffectKind>("8d-audio");
  const [fxIntensity, setFxIntensity] = useState(70);
  const [noiseStrength, setNoiseStrength] = useState(65);
  const [humHz, setHumHz] = useState<0 | 50 | 60>(60);
  const [vocalGain, setVocalGain] = useState(0);
  const [instGain, setInstGain] = useState(100);
  const [compBitrate, setCompBitrate] = useState(96);
  const [compMono, setCompMono] = useState(false);
  const [targetFmt, setTargetFmt] = useState<AudioFormatTarget>("mp3");

  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAudio = async (f: File) => {
    setFile(f);
    setError(null);
    setOutputFile(null);
    try {
      const buf = await decodeAudioFile(f);
      setBuffer(buf);
      setStats(measureAudioLoudness(buf));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not decode audio.");
    }
  };

  useInitialFile(initialFile, loadAudio);

  useEffect(() => {
    if (!file) {
      const t = window.setTimeout(() => setAudioUrl(null), 0);
      return () => window.clearTimeout(t);
    }
    const u = URL.createObjectURL(file);
    const t = window.setTimeout(() => setAudioUrl(u), 0);
    return () => {
      window.clearTimeout(t);
      URL.revokeObjectURL(u);
    };
  }, [file]);

  useEffect(() => {
    if (toolId === "audio-spectrogram" && buffer && specCanvasRef.current) {
      const c = specCanvasRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = c.getBoundingClientRect();
      const cssW = rect.width > 10 ? Math.round(rect.width) : 900;
      const cssH = rect.height > 10 ? Math.round(rect.height) : 280;
      c.width = Math.round(cssW * dpr);
      c.height = Math.round(cssH * dpr);
      renderSpectrogramToCanvas(buffer, c);
    }
  }, [toolId, buffer]);

  const handleRun = async () => {
    if (!file || !buffer) return;
    setError(null);
    setOutputFile(null);
    setPct(20);
    const stem = stripExtension(file.name);

    try {
      if (toolId === "audio-volume") {
        const res = applyGainAndLimiter(buffer, gainPct / 100, softLimit);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-vol.wav`));
      } else if (toolId === "audio-normalize") {
        const res = normalizeAudioBuffer(buffer, normMode, normTarget);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-normalized.wav`));
      } else if (toolId === "audio-speed") {
        const res = changeAudioSpeed(buffer, speedVal, preservePitch);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-${speedVal}x.wav`));
      } else if (toolId === "audio-pitch") {
        const res = changeAudioPitch(buffer, semitones);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-pitch.wav`));
      } else if (toolId === "audio-equalizer") {
        const res = await applyMultiBandEq(buffer, eqBands);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-eq.wav`));
      } else if (toolId === "audio-effects") {
        const res = await applyAudioEffectChain(buffer, fxKind, fxIntensity / 100);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-${fxKind}.wav`));
      } else if (toolId === "audio-noise-reducer") {
        const res = await reduceBackgroundNoise(buffer, noiseStrength / 100, humHz);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-denoised.wav`));
      } else if (toolId === "vocal-remover") {
        const stems = await splitVocalsAndStems(
          buffer,
          vocalGain / 100,
          instGain / 100
        );
        const mixWav = encodeWav(stems.customMix, 16);
        setOutputFile(blobToFile(mixWav, `${stem}-stem-mix.wav`));
      } else if (toolId === "compress-audio") {
        const wav = encodeWav(buffer, 16);
        const mp3 = await transcodeAudioWithFfmpeg(wav, "wav", "mp3", {
          bitrateKbps: compBitrate,
          channels: compMono ? 1 : 2,
          onProgress: (p) => setPct(20 + Math.round(p * 0.8)),
        });
        setOutputFile(blobToFile(mp3, `${stem}-${compBitrate}kbps.mp3`));
      } else if (toolId === "convert-audio") {
        const wav = encodeWav(buffer, 16);
        if (targetFmt === "wav") {
          setOutputFile(blobToFile(wav, `${stem}.wav`));
        } else {
          const outBlob = await transcodeAudioWithFfmpeg(wav, "wav", targetFmt, {
            onProgress: (p) => setPct(20 + Math.round(p * 0.8)),
          });
          setOutputFile(blobToFile(outBlob, `${stem}.${targetFmt}`));
        }
      } else if (toolId === "audio-spectrogram" && specCanvasRef.current) {
        const png = await new Promise<Blob>((res) =>
          specCanvasRef.current!.toBlob((b) => res(b!), "image/png")
        );
        setOutputFile(blobToFile(png, `${stem}-spectrogram.png`));
      }
      setPct(100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Audio DSP failed.");
    } finally {
      window.setTimeout(() => setPct(null), 200);
    }
  };

  const handleExportAllStemsZip = async () => {
    if (!file || !buffer) return;
    setPct(30);
    const stem = stripExtension(file.name);
    const res = await splitVocalsAndStems(buffer, vocalGain / 100, instGain / 100);
    const zip = await zipFiles([
      { name: `${stem}_instrumental.wav`, data: encodeWav(res.instrumental, 16) },
      { name: `${stem}_vocals_center.wav`, data: encodeWav(res.vocals, 16) },
      { name: `${stem}_bass_lows.wav`, data: encodeWav(res.bass, 16) },
      { name: `${stem}_air_highs.wav`, data: encodeWav(res.highs, 16) },
    ]);
    setOutputFile(blobToFile(zip, `${stem}-4-stems.zip`));
    setPct(null);
  };

  return (
    <div className="space-y-5">
      {!file || !buffer ? (
        <MediaDropZone
          accept="audio/*,video/*"
          demoKind="audio"
          label="Drop an audio or video file for Web Audio DSP processing"
          onFiles={(fs) => void loadAudio(fs[0])}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title="Source & Diagnostics" className="lg:col-span-2">
            {stats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                  <div className="text-[10px] font-mono text-foreground/50">PEAK</div>
                  <div className="text-sm font-mono font-bold text-quantum">{stats.peakDb.toFixed(1)} dBFS</div>
                </div>
                <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                  <div className="text-[10px] font-mono text-foreground/50">RMS</div>
                  <div className="text-sm font-mono font-bold text-foreground/85">{stats.rmsDb.toFixed(1)} dB</div>
                </div>
                <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                  <div className="text-[10px] font-mono text-foreground/50">EST. LUFS</div>
                  <div className="text-sm font-mono font-bold text-olive-500">{stats.approxLufs.toFixed(1)} LUFS</div>
                </div>
                <div className="p-2.5 rounded-xl bg-foreground/[0.04] border border-foreground/10">
                  <div className="text-[10px] font-mono text-foreground/50">STEREO CORR</div>
                  <div className="text-sm font-mono font-bold text-nebula-400">{stats.stereoCorrelation.toFixed(2)}</div>
                </div>
              </div>
            )}

            {toolId === "audio-equalizer" && (
              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(EQ_PRESETS).map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setEqBands([...EQ_PRESETS[name]])}
                      className="text-[11px] font-mono px-2.5 py-1 rounded-lg border border-foreground/12 hover:border-quantum text-foreground/75 cursor-pointer"
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 pt-2">
                  {EQ_FREQUENCIES.map((freq, idx) => (
                    <div key={freq} className="flex flex-col items-center gap-1">
                      <span className="text-[10px] font-mono text-quantum">
                        {eqBands[idx] > 0 ? `+${eqBands[idx]}` : eqBands[idx]}
                      </span>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        step={1}
                        value={eqBands[idx]}
                        onChange={(e) =>
                          setEqBands((prev) =>
                            prev.map((v, i) => (i === idx ? Number(e.target.value) : v))
                          )
                        }
                        className="h-28 accent-quantum cursor-pointer"
                        style={{ writingMode: "vertical-lr", direction: "rtl" }}
                      />
                      <span className="text-[9px] font-mono text-foreground/50">
                        {freq >= 1000 ? `${freq / 1000}k` : freq}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {toolId === "audio-spectrogram" && (
              <canvas
                ref={specCanvasRef}
                width={900}
                height={280}
                className="w-full h-56 rounded-xl border border-white/10"
              />
            )}

            {audioUrl && (
              <audio
                src={audioUrl}
                controls
                className="w-full pt-2"
              />
            )}
          </SectionCard>

          <SectionCard title="DSP Controls">
            {toolId === "audio-volume" && (
              <>
                <RangeSlider label="Volume Gain" value={gainPct} min={10} max={450} unit="%" onChange={setGainPct} />
                <ToggleSwitch label="Soft-Clipping Brickwall Limiter" checked={softLimit} onChange={setSoftLimit} />
              </>
            )}

            {toolId === "audio-normalize" && (
              <>
                <SelectField label="Target Standard" value={normMode} onChange={(e) => setNormMode(e.target.value as "peak" | "lufs")}>
                  <option value="lufs">Integrated Loudness (LUFS)</option>
                  <option value="peak">Peak Amplitude (dBFS)</option>
                </SelectField>
                <RangeSlider
                  label="Target Level"
                  value={normTarget}
                  min={-24}
                  max={0}
                  unit={normMode === "lufs" ? " LUFS" : " dBFS"}
                  onChange={setNormTarget}
                />
              </>
            )}

            {toolId === "audio-speed" && (
              <>
                <RangeSlider label="Playback Speed" value={speedVal} min={0.25} max={4} step={0.05} unit="×" onChange={setSpeedVal} />
                <ToggleSwitch label="Preserve Original Pitch (WSOLA)" checked={preservePitch} onChange={setPreservePitch} />
              </>
            )}

            {toolId === "audio-pitch" && (
              <RangeSlider label="Pitch Shift" value={semitones} min={-12} max={12} step={0.5} unit=" st" onChange={setSemitones} />
            )}

            {toolId === "audio-effects" && (
              <>
                <SelectField label="Audio FX Preset" value={fxKind} onChange={(e) => setFxKind(e.target.value as AudioEffectKind)}>
                  <option value="8d-audio">8D Spatial Orbit + Hall</option>
                  <option value="reverb">Concert Hall Reverb</option>
                  <option value="echo">Stereo Ping Echo</option>
                  <option value="bass-boost">Sub Bass Boost</option>
                  <option value="lofi">Lo-Fi Warm Vinyl</option>
                  <option value="radio">Vintage Walkie / Radio</option>
                  <option value="robot">Cyber Robot Vocoder</option>
                </SelectField>
                <RangeSlider label="Effect Intensity" value={fxIntensity} min={10} max={100} unit="%" onChange={setFxIntensity} />
              </>
            )}

            {toolId === "audio-noise-reducer" && (
              <>
                <RangeSlider label="Noise Gate Strength" value={noiseStrength} min={10} max={100} unit="%" onChange={setNoiseStrength} />
                <SelectField label="AC Mains Hum Notch" value={humHz} onChange={(e) => setHumHz(Number(e.target.value) as 0 | 50 | 60)}>
                  <option value={60}>60 Hz (Americas)</option>
                  <option value={50}>50 Hz (EU / UK / Asia)</option>
                  <option value={0}>Off</option>
                </SelectField>
              </>
            )}

            {toolId === "vocal-remover" && (
              <>
                <RangeSlider label="Center Vocals Level" value={vocalGain} min={0} max={150} unit="%" onChange={setVocalGain} />
                <RangeSlider label="Stereo Instrumental Level" value={instGain} min={0} max={150} unit="%" onChange={setInstGain} />
                <ToolbarBtn variant="secondary" onClick={handleExportAllStemsZip}>
                  Export All 4 Stems (ZIP)
                </ToolbarBtn>
              </>
            )}

            {toolId === "compress-audio" && (
              <>
                <RangeSlider label="MP3 Bitrate" value={compBitrate} min={48} max={320} step={16} unit=" kbps" onChange={setCompBitrate} />
                <ToggleSwitch label="Downmix to Mono (Smaller Size)" checked={compMono} onChange={setCompMono} />
                <FfmpegBadge />
              </>
            )}

            {toolId === "convert-audio" && (
              <>
                <SelectField label="Target Format" value={targetFmt} onChange={(e) => setTargetFmt(e.target.value as AudioFormatTarget)}>
                  <option value="mp3">MP3 (MPEG Audio)</option>
                  <option value="wav">WAV (PCM Lossless)</option>
                  <option value="m4a">M4A (AAC)</option>
                  <option value="ogg">OGG (Vorbis)</option>
                  <option value="flac">FLAC (Lossless)</option>
                  <option value="aac">AAC Raw</option>
                </SelectField>
                {targetFmt !== "wav" && <FfmpegBadge />}
              </>
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                <Sparkles size={13} />
                {toolId === "audio-spectrogram" ? "Export Spectrogram PNG" : "Process & Export"}
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { setFile(null); setBuffer(null); setOutputFile(null); }}>
                Change Audio
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Processing audio" />}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Audio Exported"
          originalSize={file?.size}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
