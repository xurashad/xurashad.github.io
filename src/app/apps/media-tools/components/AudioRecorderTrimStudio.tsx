"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Pause, Play, Plus, Scissors, Sparkles, Square, Trash2 } from "lucide-react";
import {
  applyAudioFades,
  decodeAudioFile,
  detectSilences,
  encodeWav,
  extractWaveformPeaks,
  mergeAudioBuffers,
  removeSilences,
  reverseAudioBuffer,
  splitAudioByMarkers,
  trimOrCutAudio,
  type FadeCurve,
} from "../lib/audioEngine";
import {
  transcodeAudioWithFfmpeg,
  type AudioFormatTarget,
} from "../lib/ffmpegEngine";
import {
  blobToFile,
  downloadBlob,
  formatTimecode,
  pickSupportedAudioMime,
  stripExtension,
  zipFiles,
} from "../lib/mediaUtils";
import {
  ErrorBox,
  MediaDropZone,
  MediaResultBanner,
  ProgressBar,
  RangeSlider,
  SectionCard,
  SelectField,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

export function AudioRecorderTrimStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [tracks, setTracks] = useState<Array<{ file: File; buffer: AudioBuffer }>>([]);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(3);
  const [cutMode, setCutMode] = useState<"keep" | "cut-middle">("keep");
  const [markers, setMarkers] = useState<number[]>([]);
  const [splitParts, setSplitParts] = useState(3);
  const [crossfadeSec, setCrossfadeSec] = useState(0.5);
  const [gapSec, setGapSec] = useState(0);
  const [fadeInSec, setFadeInSec] = useState(0.8);
  const [fadeOutSec, setFadeOutSec] = useState(1.2);
  const [fadeCurve, setFadeCurve] = useState<FadeCurve>("s-curve");
  const [silenceThreshDb, setSilenceThreshDb] = useState(-38);
  const [silenceMinSec, setSilenceMinSec] = useState(0.35);
  const [ringtoneFmt, setRingtoneFmt] = useState<AudioFormatTarget>("wav");

  // Voice Recorder state
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [recElapsed, setRecElapsed] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const primary = tracks[0] ?? null;

  const loadAudioFiles = async (incoming: File[]) => {
    setError(null);
    setOutputFile(null);
    try {
      const loaded: Array<{ file: File; buffer: AudioBuffer }> = [];
      for (const f of incoming) {
        const buf = await decodeAudioFile(f);
        loaded.push({ file: f, buffer: buf });
      }
      if (toolId === "merge-audio") {
        setTracks((prev) => [...prev, ...loaded]);
      } else {
        const first = loaded[0];
        setTracks([first]);
        setTrimStart(0);
        setTrimEnd(
          toolId === "ringtone-maker"
            ? Number(Math.min(30, first.buffer.duration).toFixed(2))
            : Number(first.buffer.duration.toFixed(2))
        );
        setMarkers([Number((first.buffer.duration / 2).toFixed(2))]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not decode audio file.");
    }
  };

  useInitialFile(initialFile, (f) => loadAudioFiles([f]));

  const silences = useMemo(() => {
    if (!primary || toolId !== "audio-remove-silence") return [];
    return detectSilences(primary.buffer, silenceThreshDb, silenceMinSec);
  }, [primary, toolId, silenceThreshDb, silenceMinSec]);

  // Draw static waveform with clamped DPR for crisp HiDPI rendering
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || !primary) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width > 10 ? Math.round(rect.width) : 900;
    const cssH = rect.height > 10 ? Math.round(rect.height) : 180;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = cssW;
    const h = cssH;
    ctx.fillStyle = "#070b1a";
    ctx.fillRect(0, 0, w, h);

    const peaks = extractWaveformPeaks(primary.buffer, 200);
    const dur = primary.buffer.duration;
    const barW = w / peaks.length;

    // Highlight silence regions
    if (toolId === "audio-remove-silence") {
      ctx.fillStyle = "rgba(220, 20, 60, 0.25)";
      for (const s of silences) {
        const sx = (s.startSec / dur) * w;
        const sw = ((s.endSec - s.startSec) / dur) * w;
        ctx.fillRect(sx, 0, sw, h);
      }
    }

    // Highlight trim range
    if (toolId === "trim-audio" || toolId === "ringtone-maker") {
      const sx = (trimStart / dur) * w;
      const ex = (trimEnd / dur) * w;
      ctx.fillStyle = "rgba(0, 195, 245, 0.14)";
      ctx.fillRect(sx, 0, Math.max(2, ex - sx), h);
    }

    for (let i = 0; i < peaks.length; i++) {
      const bh = Math.max(2, peaks[i] * (h * 0.85));
      ctx.fillStyle = i % 2 === 0 ? "#00c3f5" : "#818cf8";
      ctx.fillRect(i * barW, (h - bh) / 2, Math.max(1, barW - 1), bh);
    }

    if (toolId === "split-audio") {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      for (const m of markers) {
        const mx = (m / dur) * w;
        ctx.beginPath();
        ctx.moveTo(mx, 0);
        ctx.lineTo(mx, h);
        ctx.stroke();
      }
    }
  }, [primary, toolId, trimStart, trimEnd, markers, silences]);

  useEffect(() => {
    if (!recording || paused) return;
    const id = window.setInterval(() => setRecElapsed((t) => t + 0.1), 100);
    return () => window.clearInterval(id);
  }, [recording, paused]);

  useEffect(() => {
    return () => {
      recStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startVoiceRec = async () => {
    setError(null);
    setOutputFile(null);
    setRecElapsed(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recStreamRef.current = stream;

      const actx = new AudioContext();
      const src = actx.createMediaStreamSource(stream);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      let rafId = 0;
      const drawMeter = () => {
        const c = recCanvasRef.current;
        if (c) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const rect = c.getBoundingClientRect();
          const cssW = rect.width > 10 ? Math.round(rect.width) : 900;
          const cssH = rect.height > 10 ? Math.round(rect.height) : 160;
          if (c.width !== Math.round(cssW * dpr) || c.height !== Math.round(cssH * dpr)) {
            c.width = Math.round(cssW * dpr);
            c.height = Math.round(cssH * dpr);
          }
          const ctx = c.getContext("2d")!;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          analyser.getByteTimeDomainData(dataArr);
          ctx.fillStyle = "#070b1a";
          ctx.fillRect(0, 0, cssW, cssH);
          ctx.strokeStyle = "#00e5ff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < dataArr.length; i++) {
            const x = (i / (dataArr.length - 1)) * cssW;
            const y = (dataArr[i] / 255) * cssH;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        rafId = requestAnimationFrame(drawMeter);
      };
      rafId = requestAnimationFrame(drawMeter);

      const { mimeType } = pickSupportedAudioMime();
      const rec = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = async () => {
        cancelAnimationFrame(rafId);
        stream.getTracks().forEach((t) => t.stop());
        await actx.close().catch(() => {});
        setRecording(false);
        setPaused(false);
        const rawBlob = new Blob(chunks, { type: mimeType || "audio/webm" });
        try {
          const decoded = await decodeAudioFile(rawBlob);
          const wav = encodeWav(decoded, 16);
          setOutputFile(blobToFile(wav, "voice-recording.wav"));
        } catch {
          setOutputFile(blobToFile(rawBlob, "voice-recording.webm"));
        }
      };

      recRef.current = rec;
      rec.start(150);
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Microphone access denied.");
    }
  };

  const handleRun = async () => {
    if (!primary) return;
    setError(null);
    setOutputFile(null);
    setPct(15);
    const stem = stripExtension(primary.file.name);

    try {
      if (toolId === "trim-audio") {
        const res = trimOrCutAudio(primary.buffer, trimStart, trimEnd, cutMode);
        setOutputFile(blobToFile(encodeWav(res, 16), `${stem}-trimmed.wav`));
      } else if (toolId === "split-audio") {
        const segs = splitAudioByMarkers(primary.buffer, markers);
        const zip = await zipFiles(
          segs.map((s, idx) => ({
            name: `${stem}_part_${idx + 1}.wav`,
            data: encodeWav(s.buffer, 16),
          }))
        );
        setOutputFile(blobToFile(zip, `${stem}-split-audio.zip`));
      } else if (toolId === "merge-audio") {
        const merged = mergeAudioBuffers(
          tracks.map((t) => t.buffer),
          { crossfadeSec, gapSec }
        );
        setOutputFile(blobToFile(encodeWav(merged, 16), `merged-audio.wav`));
      } else if (toolId === "reverse-audio") {
        const rev = reverseAudioBuffer(primary.buffer);
        setOutputFile(blobToFile(encodeWav(rev, 16), `${stem}-reversed.wav`));
      } else if (toolId === "audio-fade") {
        const faded = applyAudioFades(primary.buffer, fadeInSec, fadeOutSec, fadeCurve);
        setOutputFile(blobToFile(encodeWav(faded, 16), `${stem}-faded.wav`));
      } else if (toolId === "audio-remove-silence") {
        const cleaned = removeSilences(primary.buffer, silences, 0.08);
        setOutputFile(blobToFile(encodeWav(cleaned, 16), `${stem}-no-silence.wav`));
      } else if (toolId === "ringtone-maker") {
        const clipped = trimOrCutAudio(primary.buffer, trimStart, trimEnd, "keep");
        const faded = applyAudioFades(clipped, 0.3, 0.5, "s-curve");
        const wav = encodeWav(faded, 16);
        if (ringtoneFmt === "wav") {
          setOutputFile(blobToFile(wav, `${stem}-ringtone.wav`));
        } else {
          setPct(45);
          const conv = await transcodeAudioWithFfmpeg(wav, "wav", ringtoneFmt, {
            onProgress: (p) => setPct(45 + Math.round(p * 0.55)),
          });
          setOutputFile(blobToFile(conv, `${stem}-ringtone.${ringtoneFmt}`));
        }
      }
      setPct(100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Audio processing failed.");
    } finally {
      window.setTimeout(() => setPct(null), 200);
    }
  };

  if (toolId === "voice-recorder") {
    return (
      <div className="space-y-5">
        <SectionCard title="Live Microphone Studio">
          <canvas
            ref={recCanvasRef}
            width={900}
            height={160}
            className="w-full h-36 rounded-xl border border-white/10 bg-[#070b1a]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-sm text-quantum">
              {recording ? (paused ? "PAUSED" : "RECORDING") : "READY"} ·{" "}
              {formatTimecode(recElapsed)}
            </span>
            <div className="flex gap-2">
              {!recording ? (
                <ToolbarBtn onClick={startVoiceRec}>
                  <Mic size={14} /> Start Voice Recording
                </ToolbarBtn>
              ) : (
                <>
                  <ToolbarBtn
                    variant="secondary"
                    onClick={() => {
                      const r = recRef.current;
                      if (!r) return;
                      if (r.state === "recording") {
                        r.pause();
                        setPaused(true);
                      } else {
                        r.resume();
                        setPaused(false);
                      }
                    }}
                  >
                    {paused ? <Play size={14} /> : <Pause size={14} />}
                    {paused ? "Resume" : "Pause"}
                  </ToolbarBtn>
                  <ToolbarBtn variant="danger" onClick={() => recRef.current?.stop()}>
                    <Square size={14} /> Stop &amp; Save WAV
                  </ToolbarBtn>
                </>
              )}
            </div>
          </div>
        </SectionCard>
        {error && <ErrorBox message={error} onRetry={startVoiceRec} />}
        {outputFile && (
          <MediaResultBanner
            title="Voice Recording Saved"
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId={toolId}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!primary ? (
        <MediaDropZone
          accept="audio/*,video/*"
          multiple={toolId === "merge-audio"}
          demoKind="audio"
          label="Drop an audio file (WAV, MP3, OGG, M4A, FLAC) or extract directly from a video"
          onFiles={(fs) => void loadAudioFiles(fs)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard
            title={`Waveform (${primary.buffer.duration.toFixed(2)}s · ${primary.buffer.sampleRate} Hz)`}
            className="lg:col-span-2"
          >
            <canvas
              ref={waveCanvasRef}
              width={900}
              height={180}
              onClick={(e) => {
                if (toolId !== "split-audio" || !primary) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const t = Number((frac * primary.buffer.duration).toFixed(2));
                setMarkers((prev) => [...prev, t].sort((a, b) => a - b));
              }}
              className={`w-full h-44 rounded-xl border border-white/10 ${
                toolId === "split-audio" ? "cursor-crosshair" : ""
              }`}
            />
            {toolId === "split-audio" && (
              <p className="text-[11px] font-mono text-foreground/55">
                Click anywhere on the waveform to drop a split marker ({markers.length} markers).
              </p>
            )}
            {toolId === "merge-audio" && (
              <div className="space-y-2 pt-2">
                {tracks.map((t, i) => (
                  <div key={`${t.file.name}-${i}`} className="flex items-center justify-between px-3 py-1.5 rounded-lg border border-foreground/10 text-xs">
                    <span>{i + 1}. {t.file.name} ({t.buffer.duration.toFixed(1)}s)</span>
                    <button type="button" onClick={() => setTracks((p) => p.filter((_, idx) => idx !== i))} className="text-crimson cursor-pointer">
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-quantum/35 text-quantum cursor-pointer">
                  <Plus size={12} /> Add Track
                  <input type="file" accept="audio/*,video/*" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); if (f.length) void loadAudioFiles(f); }} />
                </label>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Parameters">
            {(toolId === "trim-audio" || toolId === "ringtone-maker") && (
              <>
                {toolId === "trim-audio" && (
                  <SelectField label="Mode" value={cutMode} onChange={(e) => setCutMode(e.target.value as "keep" | "cut-middle")}>
                    <option value="keep">Keep Selected Region</option>
                    <option value="cut-middle">Cut Out Middle</option>
                  </SelectField>
                )}
                <RangeSlider label="Start" value={trimStart} min={0} max={Math.max(0.1, trimEnd - 0.1)} step={0.05} unit="s" onChange={setTrimStart} />
                <RangeSlider label="End" value={trimEnd} min={Math.min(primary.buffer.duration, trimStart + 0.1)} max={primary.buffer.duration} step={0.05} unit="s" onChange={setTrimEnd} />
                {toolId === "ringtone-maker" && (
                  <SelectField label="Ringtone Format" value={ringtoneFmt} onChange={(e) => setRingtoneFmt(e.target.value as AudioFormatTarget)}>
                    <option value="wav">WAV (Universal)</option>
                    <option value="m4r">M4R (iPhone Ringtone)</option>
                    <option value="mp3">MP3 (Android Ringtone)</option>
                  </SelectField>
                )}
              </>
            )}

            {toolId === "split-audio" && (
              <RangeSlider
                label="Equal Parts"
                value={splitParts}
                min={2}
                max={12}
                onChange={(n) => {
                  setSplitParts(n);
                  const dur = primary.buffer.duration;
                  setMarkers(
                    Array.from({ length: n - 1 }, (_, i) => Number(((dur * (i + 1)) / n).toFixed(2)))
                  );
                }}
              />
            )}

            {toolId === "merge-audio" && (
              <>
                <RangeSlider label="Crossfade" value={crossfadeSec} min={0} max={4} step={0.1} unit="s" onChange={setCrossfadeSec} />
                <RangeSlider label="Silence Gap" value={gapSec} min={0} max={4} step={0.1} unit="s" onChange={setGapSec} />
              </>
            )}

            {toolId === "audio-fade" && (
              <>
                <SelectField label="Envelope Curve" value={fadeCurve} onChange={(e) => setFadeCurve(e.target.value as FadeCurve)}>
                  <option value="s-curve">Smooth S-Curve</option>
                  <option value="linear">Linear</option>
                  <option value="exponential">Exponential</option>
                  <option value="logarithmic">Logarithmic</option>
                </SelectField>
                <RangeSlider label="Fade In" value={fadeInSec} min={0} max={Math.min(8, primary.buffer.duration)} step={0.1} unit="s" onChange={setFadeInSec} />
                <RangeSlider label="Fade Out" value={fadeOutSec} min={0} max={Math.min(8, primary.buffer.duration)} step={0.1} unit="s" onChange={setFadeOutSec} />
              </>
            )}

            {toolId === "audio-remove-silence" && (
              <>
                <RangeSlider label="Silence Threshold" value={silenceThreshDb} min={-60} max={-18} unit=" dB" onChange={setSilenceThreshDb} />
                <RangeSlider label="Min Pause Length" value={silenceMinSec} min={0.15} max={2} step={0.05} unit="s" onChange={setSilenceMinSec} />
                <p className="text-[11px] font-mono text-crimson">
                  Detected {silences.length} dead-air region(s) ({silences.reduce((a, b) => a + (b.endSec - b.startSec), 0).toFixed(2)}s saved)
                </p>
              </>
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                {toolId === "split-audio" ? <Scissors size={13} /> : <Sparkles size={13} />}
                Process Audio
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { setTracks([]); setOutputFile(null); }}>
                Reset
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Processing audio buffer" />}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Audio Ready"
          originalSize={primary?.file.size}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
