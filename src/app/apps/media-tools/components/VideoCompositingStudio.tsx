"use client";

import { useState } from "react";
import { Plus, Sparkles, Trash2, Volume2, VolumeX } from "lucide-react";
import {
  blobToFile,
  downloadBlob,
  pickSupportedVideoMime,
  stripExtension,
} from "../lib/mediaUtils";
import {
  attachAudioKeepalive,
  finalizeRecorder,
  mountOffscreenStage,
  probeVideoFile,
  renderChromaKeyVideo,
  renderMultiClipSequence,
  type TransitionKind,
} from "../lib/videoEngine";
import {
  ColorPickerField,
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

export function VideoCompositingStudio({
  toolId,
  initialFile,
  onHandoff,
  onHandoffFiles,
}: CommonMediaToolProps) {
  const [clips, setClips] = useState<File[]>([]);
  const [clipVolumes, setClipVolumes] = useState<number[]>([1, 1, 1, 1]);
  const [clipMuted, setClipMuted] = useState<boolean[]>([false, false, false, false]);
  const [durationMode, setDurationMode] = useState<"longest" | "shortest">("longest");

  const [keyColorHex, setKeyColorHex] = useState("#00b140");
  const [similarity, setSimilarity] = useState(75);
  const [smoothness, setSmoothness] = useState(25);
  const [spill, setSpill] = useState(65);
  const [bgMode, setBgMode] = useState<"solid" | "gradient" | "image">("gradient");
  const [bgColorA, setBgColorA] = useState("#090d22");
  const [bgColorB, setBgColorB] = useState("#2563eb");
  const [bgImageFile, setBgImageFile] = useState<File | null>(null);

  const [pipCorner, setPipCorner] = useState<"br" | "bl" | "tr" | "tl">("br");
  const [pipSizePct, setPipSizePct] = useState(28);
  const [splitLayout, setSplitLayout] = useState<"side-by-side" | "stacked" | "grid-2x2">("side-by-side");
  const [transition, setTransition] = useState<TransitionKind>("cross-dissolve");
  const [transitionDur, setTransitionDur] = useState(0.65);

  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  useInitialFile(initialFile, (f) => {
    setClips([f]);
  });

  const handleRun = async () => {
    if (clips.length === 0) return;
    setError(null);
    setOutputFile(null);
    setPct(0);

    try {
      if (toolId === "video-chroma-key") {
        const hex = keyColorHex.replace("#", "");
        const n = parseInt(hex, 16);
        const keyRgb: [number, number, number] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        let bgImage: HTMLImageElement | undefined;
        let bgUrl: string | undefined;
        if (bgMode === "image" && bgImageFile) {
          bgUrl = URL.createObjectURL(bgImageFile);
          bgImage = new Image();
          await new Promise<void>((res, rej) => {
            bgImage!.onload = () => res();
            bgImage!.onerror = () => rej(new Error("Could not load backdrop image."));
            bgImage!.src = bgUrl!;
          });
        }
        try {
          const res = await renderChromaKeyVideo(clips[0], {
            keyRgb,
            similarity,
            smoothness,
            spillSuppression: spill / 100,
            bgMode,
            bgColorA,
            bgColorB,
            bgImage,
            onProgress: setPct,
          });
          setOutputFile(
            blobToFile(res.blob, `${stripExtension(clips[0].name)}-keyed.${res.ext}`)
          );
        } finally {
          if (bgUrl) URL.revokeObjectURL(bgUrl);
        }
      } else if (toolId === "video-transitions") {
        if (clips.length < 2) throw new Error("Add at least 2 video clips for transitions.");
        const res = await renderMultiClipSequence(
          clips.map((f, idx) => ({
            file: f,
            transition: idx > 0 ? transition : "none",
            transitionDurSec: transitionDur,
            volume: clipVolumes[idx] ?? 1,
            muted: Boolean(clipMuted[idx]),
          })),
          { onProgress: setPct }
        );
        setOutputFile(blobToFile(res.blob, `transitions-mix.${res.ext}`));
      } else {
        // PiP or Split-Screen compositor with mounted offscreen stage + per-clip audio + keepalive
        if (clips.length < 2) throw new Error("Please add at least 2 video clips.");
        const metas = await Promise.all(clips.slice(0, 4).map((f) => probeVideoFile(f)));
        const targetDur =
          durationMode === "shortest"
            ? Math.min(...metas.map((m) => m.duration))
            : Math.max(...metas.map((m) => m.duration));

        const outW = 1280;
        const outH = 720;
        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d")!;

        const stage = mountOffscreenStage();
        const urls: string[] = [];
        const videos: HTMLVideoElement[] = [];
        const audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        const stopKeepalive = attachAudioKeepalive(audioCtx, dest);

        try {
          for (let idx = 0; idx < clips.slice(0, 4).length; idx++) {
            const f = clips[idx];
            const u = URL.createObjectURL(f);
            urls.push(u);
            const v = document.createElement("video");
            v.playsInline = true;
            v.preload = "auto";
            v.src = u;
            stage.append(v);

            await new Promise<void>((res, rej) => {
              v.onloadedmetadata = () => res();
              v.onerror = () => rej(new Error(`Could not decode ${f.name}`));
            });
            try {
              const g = audioCtx.createGain();
              g.gain.value = clipMuted[idx] ? 0 : (clipVolumes[idx] ?? 1);
              audioCtx.createMediaElementSource(v).connect(g).connect(dest);
            } catch {
              // ignore if clip lacks audio
            }
            videos.push(v);
          }

          const stream = new MediaStream([
            ...canvas.captureStream(30).getVideoTracks(),
            ...dest.stream.getAudioTracks(),
          ]);
          const { mimeType, ext } = pickSupportedVideoMime(false);
          const rec = mimeType
            ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_200_000 })
            : new MediaRecorder(stream);
          const chunks: Blob[] = [];
          rec.ondataavailable = (e) => {
            if (e.data.size > 0) chunks.push(e.data);
          };

          rec.start(150);
          await audioCtx.resume().catch(() => {});
          await Promise.all(videos.map((v) => v.play().catch(() => {})));
          const startPerf = performance.now();

          await new Promise<void>((resolve) => {
            const tick = () => {
              const elapsed = (performance.now() - startPerf) / 1000;
              if (elapsed >= targetDur || videos.every((v) => v.paused || v.ended)) {
                videos.forEach((v) => v.pause());
                setPct(100);
                resolve();
                return;
              }
              ctx.fillStyle = "#060814";
              ctx.fillRect(0, 0, outW, outH);

              if (toolId === "video-pip") {
                ctx.drawImage(videos[0], 0, 0, outW, outH);
                const pw = Math.round(outW * (pipSizePct / 100));
                const ph = Math.round(pw * 0.5625);
                const pad = 24;
                const px = pipCorner.endsWith("r") ? outW - pw - pad : pad;
                const py = pipCorner.startsWith("b") ? outH - ph - pad : pad;
                ctx.save();
                ctx.beginPath();
                ctx.roundRect(px, py, pw, ph, 14);
                ctx.clip();
                ctx.drawImage(videos[1], px, py, pw, ph);
                ctx.restore();
                ctx.strokeStyle = "#00e5ff";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.roundRect(px, py, pw, ph, 14);
                ctx.stroke();
              } else {
                const gap = 8;
                if (splitLayout === "side-by-side") {
                  const cw = (outW - gap) / 2;
                  ctx.drawImage(videos[0], 0, 0, cw, outH);
                  ctx.drawImage(videos[1], cw + gap, 0, cw, outH);
                } else if (splitLayout === "stacked") {
                  const ch = (outH - gap) / 2;
                  ctx.drawImage(videos[0], 0, 0, outW, ch);
                  ctx.drawImage(videos[1], 0, ch + gap, outW, ch);
                } else {
                  const cw = (outW - gap) / 2;
                  const ch = (outH - gap) / 2;
                  videos.forEach((v, idx) => {
                    const gx = (idx % 2) * (cw + gap);
                    const gy = Math.floor(idx / 2) * (ch + gap);
                    ctx.drawImage(v, gx, gy, cw, ch);
                  });
                }
              }

              setPct(Math.min(99, Math.round((elapsed / Math.max(0.2, targetDur)) * 100)));
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          });

          const blob = await finalizeRecorder(rec, chunks, mimeType);
          stream.getTracks().forEach((tr) => tr.stop());
          setOutputFile(blobToFile(blob, `${toolId}-composite.${ext}`));
        } finally {
          stopKeepalive();
          stage.cleanup();
          urls.forEach((u) => URL.revokeObjectURL(u));
          await audioCtx.close().catch(() => {});
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Compositing failed.");
    } finally {
      setPct(null);
    }
  };

  return (
    <div className="space-y-5">
      {clips.length === 0 ? (
        <MediaDropZone
          accept="video/*"
          multiple={toolId !== "video-chroma-key"}
          demoKind="video"
          label={
            toolId === "video-chroma-key"
              ? "Drop green/blue-screen foreground video"
              : "Drop 2 or more videos to composite with mixed audio"
          }
          onFiles={(fs) => setClips(fs)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title="Source Clips & Audio Mix" className="lg:col-span-2 space-y-2">
            {clips.map((c, idx) => (
              <div
                key={`${c.name}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-foreground/10 bg-foreground/[0.03]"
              >
                <span className="text-xs truncate flex-1">
                  {idx + 1}. {c.name}
                </span>
                {toolId !== "video-chroma-key" && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setClipMuted((p) => p.map((m, i) => (i === idx ? !m : m)))
                      }
                      className="p-1 text-foreground/70 hover:text-quantum cursor-pointer"
                    >
                      {clipMuted[idx] ? (
                        <VolumeX size={13} className="text-crimson" />
                      ) : (
                        <Volume2 size={13} />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={150}
                      value={clipMuted[idx] ? 0 : Math.round((clipVolumes[idx] ?? 1) * 100)}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setClipVolumes((p) => p.map((x, i) => (i === idx ? v / 100 : x)));
                        setClipMuted((p) => p.map((m, i) => (i === idx ? v === 0 : m)));
                      }}
                      className="w-16 accent-quantum cursor-pointer"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setClips((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-crimson/80 hover:text-crimson cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-1">
              {toolId !== "video-chroma-key" && (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-quantum/35 text-quantum cursor-pointer">
                  <Plus size={13} /> Add Video Clip
                  <input
                    type="file"
                    accept="video/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const arr = Array.from(e.target.files ?? []);
                      if (arr.length) setClips((p) => [...p, ...arr]);
                    }}
                  />
                </label>
              )}
              {onHandoffFiles && toolId === "video-transitions" && (
                <ToolbarBtn
                  variant="secondary"
                  onClick={() => onHandoffFiles("video-editor", clips)}
                >
                  <Sparkles size={13} /> Open in CapCut Video Studio →
                </ToolbarBtn>
              )}
            </div>
          </SectionCard>

          <SectionCard title="Compositing Settings">
            {toolId === "video-chroma-key" && (
              <>
                <ColorPickerField label="Key Screen Color" value={keyColorHex} onChange={setKeyColorHex} />
                <RangeSlider label="Color Similarity" value={similarity} min={15} max={160} onChange={setSimilarity} />
                <RangeSlider label="Edge Smoothness" value={smoothness} min={2} max={60} onChange={setSmoothness} />
                <RangeSlider label="Spill Suppression" value={spill} min={0} max={100} unit="%" onChange={setSpill} />
                <SelectField label="Replacement Backdrop" value={bgMode} onChange={(e) => setBgMode(e.target.value as typeof bgMode)}>
                  <option value="gradient">Cosmic Gradient</option>
                  <option value="solid">Solid Color</option>
                  <option value="image">Custom Image</option>
                </SelectField>
                {bgMode !== "image" && (
                  <ColorPickerField label="Backdrop Color A" value={bgColorA} onChange={setBgColorA} />
                )}
                {bgMode === "gradient" && (
                  <ColorPickerField label="Backdrop Color B" value={bgColorB} onChange={setBgColorB} />
                )}
                {bgMode === "image" && (
                  <label className="block p-2.5 rounded-xl border border-dashed border-quantum/40 text-center text-xs cursor-pointer">
                    {bgImageFile ? bgImageFile.name : "Upload replacement background image"}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setBgImageFile(f); }} />
                  </label>
                )}
              </>
            )}

            {(toolId === "video-pip" || toolId === "video-split-screen") && (
              <SelectField label="Export Duration" value={durationMode} onChange={(e) => setDurationMode(e.target.value as typeof durationMode)}>
                <option value="longest">Match Longest Clip</option>
                <option value="shortest">Match Shortest Clip</option>
              </SelectField>
            )}

            {toolId === "video-pip" && (
              <>
                <SelectField label="PiP Overlay Corner" value={pipCorner} onChange={(e) => setPipCorner(e.target.value as typeof pipCorner)}>
                  <option value="br">Bottom Right</option>
                  <option value="bl">Bottom Left</option>
                  <option value="tr">Top Right</option>
                  <option value="tl">Top Left</option>
                </SelectField>
                <RangeSlider label="PiP Width" value={pipSizePct} min={14} max={45} unit="%" onChange={setPipSizePct} />
              </>
            )}

            {toolId === "video-split-screen" && (
              <SelectField label="Collage Layout" value={splitLayout} onChange={(e) => setSplitLayout(e.target.value as typeof splitLayout)}>
                <option value="side-by-side">2-Up Side by Side</option>
                <option value="stacked">2-Up Stacked Vertical</option>
                <option value="grid-2x2">2×2 Multi-Cam Grid (up to 4)</option>
              </SelectField>
            )}

            {toolId === "video-transitions" && (
              <>
                <SelectField label="Transition Effect" value={transition} onChange={(e) => setTransition(e.target.value as TransitionKind)}>
                  <option value="cross-dissolve">Cross-Dissolve</option>
                  <option value="fade">Fade Through Black</option>
                  <option value="wipe-left">Wipe Left</option>
                  <option value="slide-left">Slide Left</option>
                  <option value="zoom">Zoom Burst</option>
                  <option value="circle">Iris Circle</option>
                  <option value="glitch">Digital Glitch</option>
                </SelectField>
                <RangeSlider label="Transition Duration" value={transitionDur} min={0.2} max={1.5} step={0.05} unit="s" onChange={setTransitionDur} />
              </>
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                <Sparkles size={13} /> Render Composite
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { setClips([]); setOutputFile(null); }}>
                Reset
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Compositing video & audio streams" />}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Composite Ready"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
