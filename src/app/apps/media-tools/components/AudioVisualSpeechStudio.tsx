"use client";

import { useEffect, useState } from "react";
import { Mic, Sparkles, Square } from "lucide-react";
import { decodeAudioFile } from "../lib/audioEngine";
import {
  blobToFile,
  downloadBlob,
  formatSrtTime,
  pickSupportedVideoMime,
  stripExtension,
} from "../lib/mediaUtils";
import { finalizeRecorder } from "../lib/videoEngine";
import {
  ColorPickerField,
  ErrorBox,
  InputField,
  MediaDropZone,
  MediaResultBanner,
  ProgressBar,
  SectionCard,
  SelectField,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

export function AudioVisualSpeechStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [vizStyle, setVizStyle] = useState<"bars" | "circle" | "wave" | "mirror">("bars");
  const [vizColorA, setVizColorA] = useState("#00e5ff");
  const [vizColorB, setVizColorB] = useState("#a855f7");
  const [trackTitle, setTrackTitle] = useState("Celestial Resonance");
  const [aspect, setAspect] = useState<"16:9" | "9:16" | "1:1">("16:9");

  // Speech-to-Text state
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState("en-US");
  const [recInstance, setRecInstance] = useState<{ stop: () => void } | null>(null);

  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      const t = window.setTimeout(() => setAudioUrl(null), 0);
      return () => window.clearTimeout(t);
    }
    const url = URL.createObjectURL(file);
    const t = window.setTimeout(() => setAudioUrl(url), 0);
    return () => {
      window.clearTimeout(t);
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useInitialFile(initialFile, (f) => {
    setFile(f);
    setTrackTitle(stripExtension(f.name));
  });

  const handleRenderVisualizer = async () => {
    if (!file) return;
    setError(null);
    setOutputFile(null);
    setPct(0);

    const dims =
      aspect === "9:16"
        ? { w: 720, h: 1280 }
        : aspect === "1:1"
        ? { w: 720, h: 720 }
        : { w: 1280, h: 720 };

    const audioCtx = new AudioContext();
    try {
      const buf = await decodeAudioFile(file);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(analyser);
      analyser.connect(dest);

      const canvas = document.createElement("canvas");
      canvas.width = dims.w;
      canvas.height = dims.h;
      const ctx = canvas.getContext("2d")!;

      const stream = new MediaStream([
        ...canvas.captureStream(30).getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);
      const { mimeType, ext } = pickSupportedVideoMime(false);
      const rec = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 })
        : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const timeData = new Uint8Array(analyser.frequencyBinCount);
      const startTime = audioCtx.currentTime;
      const dur = Math.min(45, buf.duration);

      rec.start(150);
      await audioCtx.resume().catch(() => {});
      src.start();

      await new Promise<void>((resolve) => {
        const draw = () => {
          const elapsed = audioCtx.currentTime - startTime;
          if (elapsed >= dur) {
            try {
              src.stop();
            } catch {}
            setPct(100);
            resolve();
            return;
          }

          analyser.getByteFrequencyData(freqData);
          analyser.getByteTimeDomainData(timeData);

          const bg = ctx.createLinearGradient(0, 0, dims.w, dims.h);
          bg.addColorStop(0, "#050714");
          bg.addColorStop(1, "#16113a");
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, dims.w, dims.h);

          const grad = ctx.createLinearGradient(0, 0, dims.w, 0);
          grad.addColorStop(0, vizColorA);
          grad.addColorStop(1, vizColorB);

          if (vizStyle === "bars" || vizStyle === "mirror") {
            const count = freqData.length;
            const bw = (dims.w * 0.8) / count;
            const startX = dims.w * 0.1;
            ctx.fillStyle = grad;
            for (let i = 0; i < count; i++) {
              const bh = (freqData[i] / 255) * (dims.h * 0.45);
              if (vizStyle === "mirror") {
                ctx.fillRect(startX + i * bw, dims.h / 2 - bh / 2, Math.max(2, bw - 3), bh);
              } else {
                ctx.fillRect(startX + i * bw, dims.h * 0.72 - bh, Math.max(2, bw - 3), bh);
              }
            }
          } else if (vizStyle === "circle") {
            const cx = dims.w / 2;
            const cy = dims.h / 2;
            const rBase = Math.min(dims.w, dims.h) * 0.22;
            ctx.strokeStyle = grad;
            ctx.lineWidth = 4;
            for (let i = 0; i < freqData.length; i++) {
              const a = (i / freqData.length) * Math.PI * 2;
              const len = (freqData[i] / 255) * rBase;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(a) * rBase, cy + Math.sin(a) * rBase);
              ctx.lineTo(cx + Math.cos(a) * (rBase + len), cy + Math.sin(a) * (rBase + len));
              ctx.stroke();
            }
          } else {
            ctx.strokeStyle = grad;
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (let i = 0; i < timeData.length; i++) {
              const x = (i / (timeData.length - 1)) * dims.w;
              const y = dims.h * 0.5 + ((timeData[i] - 128) / 128) * (dims.h * 0.35);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }

          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 34px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(trackTitle, dims.w / 2, dims.h * 0.14);

          setPct(Math.min(99, Math.round((elapsed / dur) * 100)));
          requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
      });

      const blob = await finalizeRecorder(rec, chunks, mimeType);
      stream.getTracks().forEach((tr) => tr.stop());
      setOutputFile(blobToFile(blob, `${stripExtension(file.name)}-visualizer.${ext}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Visualizer export failed.");
    } finally {
      await audioCtx.close().catch(() => {});
      setPct(null);
    }
  };

  const toggleDictation = () => {
    if (listening && recInstance) {
      recInstance.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setError("Web Speech Recognition is unavailable in this browser.");
      return;
    }
    const r = new Rec();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      const parts: string[] = [];
      for (let i = 0; i < e.results.length; i++) {
        parts.push(e.results[i][0].transcript.trim());
      }
      setTranscript(parts.join(" "));
    };
    r.onerror = () => setListening(false);
    r.onend = () => setListening(false);
    r.start();
    setRecInstance(r);
    setListening(true);
  };

  if (toolId === "speech-to-text") {
    const exportTranscript = (fmt: "txt" | "srt") => {
      const content =
        fmt === "txt"
          ? transcript
          : transcript
              .split(/(?<=[.!?])\s+/)
              .filter(Boolean)
              .map((s, i) => `${i + 1}\n${formatSrtTime(i * 3)} --> ${formatSrtTime((i + 1) * 3)}\n${s}`)
              .join("\n\n");
      downloadBlob(
        new Blob([content], { type: "text/plain" }),
        `transcript.${fmt}`
      );
    };

    return (
      <div className="space-y-5">
        <SectionCard title="Speech-to-Text & Audio Transcription Workspace">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SelectField label="Recognition Language" value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
              <option value="ar-SA">Arabic (العربية)</option>
              <option value="es-ES">Spanish</option>
              <option value="fr-FR">French</option>
              <option value="de-DE">German</option>
            </SelectField>
            <div className="flex gap-2">
              <ToolbarBtn variant={listening ? "danger" : "primary"} onClick={toggleDictation}>
                {listening ? <Square size={13} /> : <Mic size={13} />}
                {listening ? "Stop Dictation" : "Start Live Transcription"}
              </ToolbarBtn>
            </div>
          </div>

          {file && audioUrl && (
            <audio src={audioUrl} controls className="w-full" />
          )}
          {!file && (
            <MediaDropZone
              accept="audio/*,video/*"
              compact
              demoKind="audio"
              label="(Optional) Load audio/video to listen & transcribe alongside"
              onFiles={(fs) => setFile(fs[0])}
            />
          )}

          <textarea
            rows={8}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Spoken words appear here automatically, or type/paste notes to export as TXT or SRT…"
            className="w-full p-3 rounded-xl border border-foreground/15 bg-black/20 text-sm text-foreground/90"
          />

          <div className="flex flex-wrap gap-2">
            <ToolbarBtn variant="success" disabled={!transcript.trim()} onClick={() => exportTranscript("txt")}>
              Export .TXT
            </ToolbarBtn>
            <ToolbarBtn variant="secondary" disabled={!transcript.trim()} onClick={() => exportTranscript("srt")}>
              Export .SRT Subtitles
            </ToolbarBtn>
          </div>
        </SectionCard>
        {error && <p className="text-xs text-crimson text-center">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!file ? (
        <MediaDropZone
          accept="audio/*"
          demoKind="audio"
          label="Drop an audio track to render an animated Waveform / Spectrum Video"
          onFiles={(fs) => {
            setFile(fs[0]);
            setTrackTitle(stripExtension(fs[0].name));
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title="Track Ready" className="lg:col-span-2">
            <p className="text-sm font-semibold">{file.name}</p>
            {audioUrl && <audio src={audioUrl} controls className="w-full" />}
            <p className="text-xs text-foreground/55">
              Renders a real-time synchronized audio+video file in your chosen aspect ratio.
            </p>
          </SectionCard>

          <SectionCard title="Visualizer Style">
            <InputField label="Track Title" value={trackTitle} onChange={(e) => setTrackTitle(e.target.value)} />
            <SelectField label="Visualizer Style" value={vizStyle} onChange={(e) => setVizStyle(e.target.value as typeof vizStyle)}>
              <option value="bars">Spectrum Bars</option>
              <option value="mirror">Symmetric Mirror Bars</option>
              <option value="circle">Circular Radial Spectrum</option>
              <option value="wave">Oscilloscope Waveform</option>
            </SelectField>
            <SelectField label="Aspect Ratio" value={aspect} onChange={(e) => setAspect(e.target.value as typeof aspect)}>
              <option value="16:9">YouTube 16:9 (1280×720)</option>
              <option value="9:16">TikTok / Reels 9:16 (720×1280)</option>
              <option value="1:1">Instagram Square 1:1 (720×720)</option>
            </SelectField>
            <ColorPickerField label="Primary Accent" value={vizColorA} onChange={setVizColorA} />
            <ColorPickerField label="Secondary Accent" value={vizColorB} onChange={setVizColorB} />
            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRenderVisualizer}>
                <Sparkles size={13} /> Render Video
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { setFile(null); setOutputFile(null); }}>
                Change Audio
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Rendering visualizer video" />}
      {error && <ErrorBox message={error} onRetry={handleRenderVisualizer} />}
      {outputFile && (
        <MediaResultBanner
          title="Audio Visualizer Video Ready"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
