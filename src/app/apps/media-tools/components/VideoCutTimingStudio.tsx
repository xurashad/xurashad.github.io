"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { decodeAudioFile } from "../lib/audioEngine";
import { transcodeVideoWithFfmpeg } from "../lib/ffmpegEngine";
import {
  blobToFile,
  downloadBlob,
  formatTimecode,
  stripExtension,
  zipFiles,
} from "../lib/mediaUtils";
import {
  DEFAULT_VIDEO_COLOR,
  probeVideoFile,
  renderCapCutProject,
  renderReverseOrBoomerangVideo,
  renderVideoPipeline,
  VIDEO_GRADING_PRESETS,
  type CapCutVisualClip,
  type TransitionKind,
} from "../lib/videoEngine";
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
  useInitialFiles,
  type CommonMediaToolProps,
} from "./SharedUI";

interface MergeClipItem {
  id: string;
  file: File;
  url: string;
  duration: number;
  volume: number;
  muted: boolean;
  filterPreset: string;
}

export function VideoCutTimingStudio({
  toolId,
  initialFile,
  initialFiles,
  onHandoff,
  onHandoffFiles,
}: CommonMediaToolProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [mergeClips, setMergeClips] = useState<MergeClipItem[]>([]);
  const [mergeTransition, setMergeTransition] = useState<TransitionKind>("cross-dissolve");
  const [mergeBgAudio, setMergeBgAudio] = useState<File | null>(null);
  const [mergeBgVol, setMergeBgVol] = useState(50);
  const [mergeFitMode, setMergeFitMode] = useState<"contain" | "cover" | "blur-bg">("contain");
  const [mergeExportFmt, setMergeExportFmt] = useState<"fast" | "mp4">("fast");
  const [mergePreviewIdx, setMergePreviewIdx] = useState<number>(0);
  const [mergePlaying, setMergePlaying] = useState(false);
  const mergeVideoRef = useRef<HTMLVideoElement | null>(null);

  const [duration, setDuration] = useState(5);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const mergeUrlsRef = useRef<Set<string>>(new Set());

  const replaceVideoUrl = (next: string | null) => {
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    videoUrlRef.current = next;
    setVideoUrl(next);
  };

  useEffect(() => {
    const mergeUrls = mergeUrlsRef.current;
    return () => {
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
      mergeUrls.forEach((u) => URL.revokeObjectURL(u));
      mergeUrls.clear();
    };
  }, []);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(5);
  const [cutMode, setCutMode] = useState<"keep" | "cut-middle">("keep");
  const [markers, setMarkers] = useState<number[]>([]);
  const [splitChunks, setSplitChunks] = useState(3);
  const [loopCount, setLoopCount] = useState(3);
  const [speedMode, setSpeedMode] = useState<"constant" | "ramp">("constant");
  const [speedVal, setSpeedVal] = useState(1.5);
  const [rampPreset, setRampPreset] = useState<"hero" | "bullet" | "pulse">("hero");
  const [freezeTime, setFreezeTime] = useState(1.2);
  const [freezeDuration, setFreezeDuration] = useState(2.5);
  const [freezeZoom, setFreezeZoom] = useState(true);

  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFiles = async (incoming: File[]) => {
    setError(null);
    setOutputFile(null);
    if (toolId === "merge-videos") {
      const added: MergeClipItem[] = [];
      for (const f of incoming) {
        try {
          const m = await probeVideoFile(f);
          const u = URL.createObjectURL(f);
          mergeUrlsRef.current.add(u);
          added.push({
            id: `mc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            file: f,
            url: u,
            duration: m.duration,
            volume: 1,
            muted: false,
            filterPreset: "none",
          });
        } catch {
          setError(`Could not read video ${f.name}`);
        }
      }
      if (added.length) {
        setMergeClips((prev) => [...prev, ...added]);
        setFiles((prev) => [...prev, ...added.map((a) => a.file)]);
      }
      return;
    }

    const f = incoming[0];
    setFiles([f]);
    const url = URL.createObjectURL(f);
    replaceVideoUrl(url);
    try {
      const meta = await probeVideoFile(f);
      setDuration(meta.duration);
      setTrimStart(0);
      setTrimEnd(Number(meta.duration.toFixed(2)));
      setFreezeTime(Number((meta.duration * 0.4).toFixed(2)));
      setMarkers([Number((meta.duration / 2).toFixed(2))]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not inspect video.");
    }
  };

  useInitialFile(initialFile, (f) => loadFiles([f]));
  useInitialFiles(initialFiles, loadFiles);

  // Sync sequential audible preview for Merge Videos
  useEffect(() => {
    const v = mergeVideoRef.current;
    const clip = mergeClips[mergePreviewIdx];
    if (!v || !clip || toolId !== "merge-videos") return;
    v.muted = clip.muted;
    v.volume = Math.min(1, clip.volume);
    if (mergePlaying) {
      void v.play().catch(() => {});
    }
  }, [mergePreviewIdx, mergeClips, mergePlaying, toolId]);

  const primary = files[0] ?? null;

  const handleRun = async () => {
    if (!primary && mergeClips.length === 0) return;
    setError(null);
    setOutputFile(null);
    setPct(0);
    const stem = stripExtension(primary?.name ?? mergeClips[0]?.file.name ?? "video");

    try {
      if (toolId === "merge-videos") {
        if (mergeClips.length === 0) return;
        const firstMeta = await probeVideoFile(mergeClips[0].file);
        const visualClips: CapCutVisualClip[] = mergeClips.map((mc, idx) => ({
          id: mc.id,
          kind: "video",
          file: mc.file,
          name: mc.file.name,
          trimStartSec: 0,
          trimEndSec: mc.duration,
          durationSec: mc.duration,
          speed: 1,
          volume: mc.volume,
          muted: mc.muted,
          rotateDeg: 0,
          flipH: false,
          flipV: false,
          fitMode: mergeFitMode,
          kenBurns: "none",
          filterPreset: mc.filterPreset,
          colorAdjust: { ...DEFAULT_VIDEO_COLOR },
          vignette: 0,
          grain: 0,
          vhs: false,
          glitch: 0,
          blur: 0,
          transition: idx > 0 ? mergeTransition : "none",
          transitionDurSec: 0.55,
        }));

        const audioTracks = mergeBgAudio
          ? [
              {
                id: "merge-bgm",
                file: mergeBgAudio,
                name: mergeBgAudio.name,
                startSec: 0,
                trimStartSec: 0,
                durationSec: (await decodeAudioFile(mergeBgAudio)).duration,
                volume: mergeBgVol / 100,
                muted: false,
                fadeInSec: 0.3,
                fadeOutSec: 0.6,
                loop: true,
              },
            ]
          : [];

        const res = await renderCapCutProject(
          {
            width: Math.min(1280, firstMeta.width || 1280),
            height: Math.min(720, firstMeta.height || 720),
            fps: 30,
            clips: visualClips,
            audioTracks,
          },
          (p) => setPct(mergeExportFmt === "mp4" ? Math.round(p * 0.6) : p)
        );

        if (mergeExportFmt === "mp4") {
          const mp4 = await transcodeVideoWithFfmpeg(
            blobToFile(res.blob, `raw.${res.ext}`),
            "mp4",
            {
              crf: 22,
              onProgress: (p) => setPct(60 + Math.round(p * 0.4)),
            }
          );
          setOutputFile(blobToFile(mp4, `merged-video.mp4`));
        } else {
          setOutputFile(blobToFile(res.blob, `merged-video.${res.ext}`));
        }
        return;
      }

      if (!primary) return;

      if (toolId === "trim-video") {
        const res = await renderVideoPipeline(
          primary,
          cutMode === "keep"
            ? { trimStartSec: trimStart, trimEndSec: trimEnd }
            : { cutMiddle: { startSec: trimStart, endSec: trimEnd } },
          setPct
        );
        setOutputFile(blobToFile(res.blob, `${stem}-trimmed.${res.ext}`));
      } else if (toolId === "split-video") {
        const pts = Array.from(
          new Set([0, ...markers.filter((m) => m > 0.1 && m < duration - 0.1), duration])
        ).sort((a, b) => a - b);
        const entries: Array<{ name: string; data: Blob }> = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const res = await renderVideoPipeline(
            primary,
            { trimStartSec: pts[i], trimEndSec: pts[i + 1] },
            (p) => setPct(Math.round(((i + p / 100) / (pts.length - 1)) * 100))
          );
          entries.push({ name: `${stem}_part_${i + 1}.${res.ext}`, data: res.blob });
        }
        const zip = await zipFiles(entries);
        setOutputFile(blobToFile(zip, `${stem}-split-clips.zip`));
      } else if (toolId === "loop-video" || toolId === "reverse-video" || toolId === "boomerang-maker") {
        const mode =
          toolId === "loop-video"
            ? "loop"
            : toolId === "reverse-video"
            ? "reverse"
            : "boomerang";
        const res = await renderReverseOrBoomerangVideo(primary, mode, {
          loopCount,
          speed: speedVal,
          onProgress: setPct,
        });
        setOutputFile(blobToFile(res.blob, `${stem}-${mode}.${res.ext}`));
      } else if (toolId === "video-speed") {
        const ramp =
          speedMode === "ramp"
            ? rampPreset === "hero"
              ? [
                  { timeNorm: 0, speed: 2.2 },
                  { timeNorm: 0.35, speed: 0.4 },
                  { timeNorm: 0.7, speed: 0.4 },
                  { timeNorm: 1, speed: 2.2 },
                ]
              : rampPreset === "bullet"
              ? [
                  { timeNorm: 0, speed: 1.5 },
                  { timeNorm: 0.5, speed: 0.3 },
                  { timeNorm: 1, speed: 1.5 },
                ]
              : [
                  { timeNorm: 0, speed: 0.6 },
                  { timeNorm: 0.5, speed: 3.0 },
                  { timeNorm: 1, speed: 0.6 },
                ]
            : undefined;

        const res = await renderVideoPipeline(
          primary,
          { speed: speedVal, speedRamp: ramp },
          setPct
        );
        setOutputFile(blobToFile(res.blob, `${stem}-speed.${res.ext}`));
      } else if (toolId === "freeze-frame") {
        const partA = await renderVideoPipeline(
          primary,
          { trimStartSec: 0, trimEndSec: Math.max(0.2, freezeTime) },
          (p) => setPct(Math.round(p * 0.35))
        );
        const resHold = await renderVideoPipeline(
          primary,
          {
            trimStartSec: Math.max(0, freezeTime - 0.05),
            trimEndSec: Math.min(duration, freezeTime + 0.3),
            speed: 0.25,
            motionFx: freezeZoom
              ? { kenBurns: { startZoom: 1, endZoom: 1.18, panX: 0, panY: 0 } }
              : undefined,
          },
          (p) => setPct(35 + Math.round(p * 0.3))
        );
        const partB = await renderVideoPipeline(
          primary,
          { trimStartSec: Math.min(duration - 0.2, freezeTime), trimEndSec: duration },
          (p) => setPct(65 + Math.round(p * 0.2))
        );
        const merged = await renderCapCutProject(
          {
            width: 1280,
            height: 720,
            clips: [partA, resHold, partB].map((seg, i) => ({
              id: `fr-${i}`,
              kind: "video",
              file: blobToFile(seg.blob, `seg-${i}.${seg.ext}`),
              name: `seg-${i}`,
              trimStartSec: 0,
              trimEndSec: 10,
              durationSec: 3,
              speed: 1,
              volume: 1,
              muted: false,
              rotateDeg: 0,
              flipH: false,
              flipV: false,
              fitMode: "contain",
              kenBurns: "none",
              filterPreset: "none",
              colorAdjust: { ...DEFAULT_VIDEO_COLOR },
              vignette: 0,
              grain: 0,
              vhs: false,
              glitch: 0,
              blur: 0,
              transition: "none",
              transitionDurSec: 0.4,
            })),
          },
          (p) => setPct(85 + Math.round(p * 0.15))
        );
        setOutputFile(blobToFile(merged.blob, `${stem}-freeze.${merged.ext}`));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Video processing failed.");
    } finally {
      setPct(null);
    }
  };

  const activeMergeClip = mergeClips[mergePreviewIdx] ?? null;

  return (
    <div className="space-y-5">
      {files.length === 0 && mergeClips.length === 0 ? (
        <MediaDropZone
          accept="video/*"
          multiple={toolId === "merge-videos"}
          demoKind="video"
          label={
            toolId === "merge-videos"
              ? "Drop 2 or more video clips to preview with sound, mix audio & export combined video"
              : "Drop a video file (MP4, WebM, MOV)"
          }
          onFiles={loadFiles}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard
            title={
              toolId === "merge-videos"
                ? `Combined Audible Preview (${mergeClips.length} clips)`
                : "Video Preview"
            }
            className="lg:col-span-2 space-y-3"
          >
            {toolId === "merge-videos" ? (
              <>
                {activeMergeClip && (
                  <div className="space-y-2">
                    <div className="relative rounded-xl overflow-hidden bg-black border border-white/10">
                      <video
                        ref={mergeVideoRef}
                        src={activeMergeClip.url}
                        controls
                        playsInline
                        style={{
                          filter:
                            VIDEO_GRADING_PRESETS.find((p) => p.id === activeMergeClip.filterPreset)
                              ?.filter ?? "none",
                        }}
                        onEnded={() => {
                          if (mergePreviewIdx < mergeClips.length - 1) {
                            setMergePreviewIdx((i) => i + 1);
                            setMergePlaying(true);
                          } else {
                            setMergePlaying(false);
                            setMergePreviewIdx(0);
                          }
                        }}
                        className="w-full max-h-64 object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ToolbarBtn
                        variant="secondary"
                        onClick={() => {
                          const v = mergeVideoRef.current;
                          if (!v) return;
                          if (mergePlaying) {
                            v.pause();
                            setMergePlaying(false);
                          } else {
                            setMergePlaying(true);
                            void v.play().catch(() => {});
                          }
                        }}
                      >
                        {mergePlaying ? <Pause size={13} /> : <Play size={13} />}
                        {mergePlaying
                          ? `Playing Clip ${mergePreviewIdx + 1}/${mergeClips.length}`
                          : "Play Full Sequence with Sound"}
                      </ToolbarBtn>
                      {onHandoffFiles && (
                        <ToolbarBtn
                          onClick={() =>
                            onHandoffFiles(
                              "video-editor",
                              mergeClips.map((c) => c.file)
                            )
                          }
                        >
                          <Sparkles size={13} /> Open All in CapCut Video Studio →
                        </ToolbarBtn>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {mergeClips.map((mc, idx) => (
                    <div
                      key={mc.id}
                      className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                        idx === mergePreviewIdx
                          ? "border-quantum/50 bg-quantum/8"
                          : "border-foreground/10 bg-foreground/[0.03]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setMergePreviewIdx(idx)}
                        className="text-xs font-medium truncate text-left flex-1 min-w-32 cursor-pointer hover:text-quantum"
                      >
                        {idx + 1}. {mc.file.name} ({mc.duration.toFixed(1)}s)
                      </button>

                      {/* Per-clip Volume & Mute */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setMergeClips((p) =>
                              p.map((x) => (x.id === mc.id ? { ...x, muted: !x.muted } : x))
                            )
                          }
                          className="p-1 text-foreground/70 hover:text-quantum cursor-pointer"
                          title={mc.muted ? "Unmute clip" : "Mute clip"}
                        >
                          {mc.muted ? <VolumeX size={13} className="text-crimson" /> : <Volume2 size={13} />}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={200}
                          value={mc.muted ? 0 : Math.round(mc.volume * 100)}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setMergeClips((p) =>
                              p.map((x) =>
                                x.id === mc.id ? { ...x, volume: v / 100, muted: v === 0 } : x
                              )
                            );
                          }}
                          className="w-16 accent-quantum cursor-pointer"
                          title="Clip volume"
                        />
                        <select
                          value={mc.filterPreset}
                          onChange={(e) =>
                            setMergeClips((p) =>
                              p.map((x) =>
                                x.id === mc.id ? { ...x, filterPreset: e.target.value } : x
                              )
                            )
                          }
                          className="px-1.5 py-0.5 rounded border border-foreground/15 bg-background text-[11px]"
                        >
                          {VIDEO_GRADING_PRESETS.map((pr) => (
                            <option key={pr.id} value={pr.id}>
                              {pr.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setMergeClips((prev) => {
                              const copy = [...prev];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              return copy;
                            })
                          }
                          className="p-1 text-foreground/60 hover:text-quantum cursor-pointer disabled:opacity-30"
                        >
                          <ArrowLeft size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === mergeClips.length - 1}
                          onClick={() =>
                            setMergeClips((prev) => {
                              const copy = [...prev];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              return copy;
                            })
                          }
                          className="p-1 text-foreground/60 hover:text-quantum cursor-pointer disabled:opacity-30"
                        >
                          <ArrowRight size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (mergeUrlsRef.current.has(mc.url)) {
                              URL.revokeObjectURL(mc.url);
                              mergeUrlsRef.current.delete(mc.url);
                            }
                            setMergeClips((prev) => prev.filter((x) => x.id !== mc.id));
                          }}
                          className="p-1 text-crimson/80 hover:text-crimson cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-quantum/35 text-quantum cursor-pointer">
                    <Plus size={13} /> Add More Clips
                    <input
                      type="file"
                      accept="video/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const arr = Array.from(e.target.files ?? []);
                        if (arr.length) void loadFiles(arr);
                      }}
                    />
                  </label>
                </div>
              </>
            ) : (
              videoUrl && (
                <video
                  src={videoUrl}
                  controls
                  playsInline
                  className="w-full max-h-80 rounded-xl bg-black border border-white/10"
                />
              )
            )}
          </SectionCard>

          <SectionCard title="Parameters">
            {toolId === "merge-videos" && (
              <>
                <SelectField
                  label="Transition Between Clips"
                  value={mergeTransition}
                  onChange={(e) => setMergeTransition(e.target.value as TransitionKind)}
                >
                  <option value="cross-dissolve">Smooth Cross-Dissolve</option>
                  <option value="none">Direct Cut (No Gap)</option>
                  <option value="fade">Fade Through Black</option>
                  <option value="wipe-left">Wipe Left</option>
                  <option value="slide-left">Slide Left</option>
                  <option value="zoom">Zoom Burst</option>
                </SelectField>
                <SelectField
                  label="Aspect Fit"
                  value={mergeFitMode}
                  onChange={(e) => setMergeFitMode(e.target.value as typeof mergeFitMode)}
                >
                  <option value="contain">Fit Whole Frame</option>
                  <option value="cover">Fill &amp; Crop</option>
                  <option value="blur-bg">Blurred Video Background</option>
                </SelectField>
                <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-dashed border-olive/40 text-xs cursor-pointer hover:bg-olive/5">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Music size={13} className="text-olive-500" />
                    {mergeBgAudio ? mergeBgAudio.name : "Optional: Add Background Music"}
                  </span>
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setMergeBgAudio(f);
                    }}
                  />
                </label>
                {mergeBgAudio && (
                  <RangeSlider
                    label="Music Volume"
                    value={mergeBgVol}
                    min={0}
                    max={150}
                    unit="%"
                    onChange={setMergeBgVol}
                  />
                )}
                <SelectField
                  label="Export Format"
                  value={mergeExportFmt}
                  onChange={(e) => setMergeExportFmt(e.target.value as "fast" | "mp4")}
                >
                  <option value="fast">Instant Browser WebM/MP4</option>
                  <option value="mp4">Universal H.264 MP4 (FFmpeg)</option>
                </SelectField>
                {mergeExportFmt === "mp4" && <FfmpegBadge />}
              </>
            )}

            {toolId === "trim-video" && (
              <>
                <SelectField
                  label="Trim Mode"
                  value={cutMode}
                  onChange={(e) => setCutMode(e.target.value as "keep" | "cut-middle")}
                >
                  <option value="keep">Keep Selected Range</option>
                  <option value="cut-middle">Cut Out Middle Range</option>
                </SelectField>
                <RangeSlider
                  label="Start Time"
                  value={trimStart}
                  min={0}
                  max={Math.max(0.2, trimEnd - 0.2)}
                  step={0.1}
                  unit="s"
                  onChange={setTrimStart}
                />
                <RangeSlider
                  label="End Time"
                  value={trimEnd}
                  min={Math.min(duration, trimStart + 0.2)}
                  max={duration}
                  step={0.1}
                  unit="s"
                  onChange={setTrimEnd}
                />
                <p className="text-[11px] font-mono text-foreground/55">
                  Range: {formatTimecode(trimStart)} → {formatTimecode(trimEnd)}
                </p>
              </>
            )}

            {toolId === "split-video" && (
              <>
                <RangeSlider
                  label="Equal Parts Quick-Split"
                  value={splitChunks}
                  min={2}
                  max={10}
                  onChange={(n) => {
                    setSplitChunks(n);
                    const next: number[] = [];
                    for (let i = 1; i < n; i++) {
                      next.push(Number(((duration * i) / n).toFixed(2)));
                    }
                    setMarkers(next);
                  }}
                />
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-foreground/50">
                    Split Markers ({markers.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {markers.map((m, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-quantum/12 text-quantum text-[11px] font-mono"
                      >
                        {formatTimecode(m)}
                        <button
                          type="button"
                          onClick={() =>
                            setMarkers((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="hover:text-crimson cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}

            {(toolId === "loop-video" || toolId === "boomerang-maker") && (
              <RangeSlider
                label="Repeat Cycles"
                value={loopCount}
                min={1}
                max={10}
                unit="×"
                onChange={setLoopCount}
              />
            )}

            {(toolId === "boomerang-maker" || toolId === "reverse-video" || toolId === "video-speed") && (
              <>
                {toolId === "video-speed" && (
                  <SelectField
                    label="Speed Profile"
                    value={speedMode}
                    onChange={(e) => setSpeedMode(e.target.value as "constant" | "ramp")}
                  >
                    <option value="constant">Constant Speed</option>
                    <option value="ramp">Dynamic Speed Ramp</option>
                  </SelectField>
                )}
                {speedMode === "constant" || toolId !== "video-speed" ? (
                  <RangeSlider
                    label="Playback Speed"
                    value={speedVal}
                    min={0.25}
                    max={4}
                    step={0.05}
                    unit="×"
                    onChange={setSpeedVal}
                  />
                ) : (
                  <SelectField
                    label="Speed Ramp Curve"
                    value={rampPreset}
                    onChange={(e) =>
                      setRampPreset(e.target.value as "hero" | "bullet" | "pulse")
                    }
                  >
                    <option value="hero">Hero Entry (Fast → Slow-Mo → Fast)</option>
                    <option value="bullet">Bullet Time (Mid Slow-Mo Dip)</option>
                    <option value="pulse">Time-Lapse Burst (Slow → 3× → Slow)</option>
                  </SelectField>
                )}
              </>
            )}

            {toolId === "freeze-frame" && (
              <>
                <RangeSlider
                  label="Freeze Timestamp"
                  value={freezeTime}
                  min={0.1}
                  max={Math.max(0.2, duration - 0.1)}
                  step={0.1}
                  unit="s"
                  onChange={setFreezeTime}
                />
                <RangeSlider
                  label="Hold Duration"
                  value={freezeDuration}
                  min={0.5}
                  max={6}
                  step={0.5}
                  unit="s"
                  onChange={setFreezeDuration}
                />
                <ToggleSwitch
                  label="Dramatic Zoom-In During Freeze"
                  checked={freezeZoom}
                  onChange={setFreezeZoom}
                />
              </>
            )}

            <div className="pt-2 flex flex-wrap gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                {toolId === "split-video" ? <Scissors size={13} /> : <Sparkles size={13} />}
                {toolId === "merge-videos" ? "Export Combined Video" : "Process Video"}
              </ToolbarBtn>
              <ToolbarBtn
                variant="secondary"
                onClick={() => {
                  mergeUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
                  mergeUrlsRef.current.clear();
                  replaceVideoUrl(null);
                  setFiles([]);
                  setMergeClips([]);
                  setOutputFile(null);
                }}
              >
                Clear
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Rendering combined video & audio" />}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Video Processed"
          originalSize={toolId !== "merge-videos" ? primary?.size : undefined}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
