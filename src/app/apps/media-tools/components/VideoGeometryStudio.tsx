"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw, Sparkles } from "lucide-react";
import {
  blobToFile,
  downloadBlob,
  SOCIAL_PRESETS,
  stripExtension,
} from "../lib/mediaUtils";
import {
  transcodeVideoWithFfmpeg,
  type VideoFormatTarget,
} from "../lib/ffmpegEngine";
import { probeVideoFile, renderVideoPipeline } from "../lib/videoEngine";
import {
  ColorPickerField,
  ErrorBox,
  FfmpegBadge,
  InputField,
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

export function VideoGeometryStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoUrlRef = useRef<string | null>(null);

  const replaceVideoUrl = (next: string | null) => {
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    videoUrlRef.current = next;
    setVideoUrl(next);
  };

  useEffect(() => {
    return () => {
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    };
  }, []);
  const [srcW, setSrcW] = useState(1280);
  const [srcH, setSrcH] = useState(720);
  const [duration, setDuration] = useState(5);

  // Crop
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(100);
  const [cropH, setCropH] = useState(100);

  // Resize & Safe Zones
  const [presetId, setPresetId] = useState("reels");
  const [targetW, setTargetW] = useState(1080);
  const [targetH, setTargetH] = useState(1920);
  const [fitMode, setFitMode] = useState<"blur-bg" | "contain" | "cover">("blur-bg");
  const [bgColor, setBgColor] = useState("#060814");
  const [safePlatform, setSafePlatform] = useState<"tiktok" | "reels" | "shorts">("tiktok");

  // Rotate / Flip / Stabilize
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [stabSmooth, setStabSmooth] = useState(0.7);
  const [stabZoom, setStabZoom] = useState(1.12);

  // Compress & Convert
  const [targetMb, setTargetMb] = useState(8);
  const [compressEngine, setCompressEngine] = useState<"native" | "ffmpeg">("native");
  const [targetFmt, setTargetFmt] = useState<VideoFormatTarget>("mp4");

  const [pct, setPct] = useState<number | null>(null);
  const [statusLog, setStatusLog] = useState<string>("");
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFile = async (f: File) => {
    setFile(f);
    setError(null);
    setOutputFile(null);
    replaceVideoUrl(URL.createObjectURL(f));
    try {
      const m = await probeVideoFile(f);
      setSrcW(m.width);
      setSrcH(m.height);
      setDuration(m.duration);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read video.");
    }
  };

  useInitialFile(initialFile, loadFile);

  const handleRun = async () => {
    if (!file) return;
    setError(null);
    setOutputFile(null);
    setPct(0);
    setStatusLog("");
    const stem = stripExtension(file.name);
    try {
      if (toolId === "convert-video") {
        const blob = await transcodeVideoWithFfmpeg(file, targetFmt, {
          crf: 23,
          onProgress: setPct,
          onLog: setStatusLog,
        });
        setOutputFile(blobToFile(blob, `${stem}.${targetFmt}`));
      } else if (toolId === "compress-video") {
        const kbps = Math.max(
          180,
          Math.min(6000, Math.round(((targetMb * 8192) / Math.max(1, duration)) * 0.85))
        );
        if (compressEngine === "ffmpeg") {
          const blob = await transcodeVideoWithFfmpeg(file, "mp4", {
            videoBitrateKbps: kbps,
            scaleWidth: kbps < 800 ? 720 : undefined,
            onProgress: setPct,
            onLog: setStatusLog,
          });
          setOutputFile(blobToFile(blob, `${stem}-compressed.mp4`));
        } else {
          const res = await renderVideoPipeline(
            file,
            {
              targetWidth: kbps < 800 ? Math.min(854, srcW) : srcW,
              targetHeight: kbps < 800 ? Math.round((srcH / srcW) * Math.min(854, srcW)) : srcH,
              videoBitsPerSecond: kbps * 1000,
            },
            setPct
          );
          setOutputFile(blobToFile(res.blob, `${stem}-compressed.${res.ext}`));
        }
      } else if (toolId === "crop-video") {
        const res = await renderVideoPipeline(
          file,
          {
            crop: {
              x: cropX / 100,
              y: cropY / 100,
              w: cropW / 100,
              h: cropH / 100,
            },
          },
          setPct
        );
        setOutputFile(blobToFile(res.blob, `${stem}-cropped.${res.ext}`));
      } else if (toolId === "resize-video" || toolId === "video-safe-zones") {
        const res = await renderVideoPipeline(
          file,
          { targetWidth: targetW, targetHeight: targetH, fitMode, bgColor },
          setPct
        );
        setOutputFile(blobToFile(res.blob, `${stem}-${targetW}x${targetH}.${res.ext}`));
      } else if (toolId === "rotate-video") {
        const res = await renderVideoPipeline(file, { rotateDeg }, setPct);
        setOutputFile(blobToFile(res.blob, `${stem}-rotated.${res.ext}`));
      } else if (toolId === "flip-video") {
        const res = await renderVideoPipeline(file, { flipH, flipV }, setPct);
        setOutputFile(blobToFile(res.blob, `${stem}-flipped.${res.ext}`));
      } else if (toolId === "stabilize-video") {
        const res = await renderVideoPipeline(
          file,
          { stabilize: { enabled: true, smoothing: stabSmooth, zoom: stabZoom } },
          setPct
        );
        setOutputFile(blobToFile(res.blob, `${stem}-stabilized.${res.ext}`));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operation failed.");
    } finally {
      setPct(null);
    }
  };

  return (
    <div className="space-y-5">
      {!file ? (
        <MediaDropZone
          accept="video/*"
          demoKind="video"
          label="Drop a video file to transform geometry, compress, or convert"
          onFiles={(fs) => void loadFile(fs[0])}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title={`Source (${srcW}×${srcH} · ${duration.toFixed(1)}s)`} className="lg:col-span-2">
            <div className="relative rounded-xl overflow-hidden bg-black flex items-center justify-center border border-white/10">
              {videoUrl && (
                <video
                  src={videoUrl}
                  controls
                  playsInline
                  style={{
                    transform: `rotate(${rotateDeg}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
                  }}
                  className="max-h-80 w-auto object-contain transition-transform"
                />
              )}
              {toolId === "crop-video" && (
                <div
                  className="absolute border-2 border-quantum bg-quantum/10 pointer-events-none"
                  style={{
                    left: `${cropX}%`,
                    top: `${cropY}%`,
                    width: `${cropW}%`,
                    height: `${cropH}%`,
                  }}
                />
              )}
              {toolId === "video-safe-zones" && (
                <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3">
                  <div className="h-10 rounded bg-crimson/25 border border-crimson/50 flex items-center justify-center text-[10px] font-mono text-white">
                    {safePlatform.toUpperCase()} TOP HEADER ZONE
                  </div>
                  <div className="flex justify-end">
                    <div className="w-14 h-36 rounded bg-crimson/25 border border-crimson/50 flex items-center justify-center text-[9px] font-mono text-white text-center">
                      LIKE / SHARE
                    </div>
                  </div>
                  <div className="h-14 rounded bg-crimson/25 border border-crimson/50 flex items-center justify-center text-[10px] font-mono text-white">
                    CAPTION &amp; AUDIO BAR SAFE MARGIN
                  </div>
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard title="Tool Settings">
            {toolId === "crop-video" && (
              <>
                <RangeSlider label="Left X" value={cropX} min={0} max={80} unit="%" onChange={(v) => { setCropX(v); setCropW((w) => Math.min(w, 100 - v)); }} />
                <RangeSlider label="Top Y" value={cropY} min={0} max={80} unit="%" onChange={(v) => { setCropY(v); setCropH((h) => Math.min(h, 100 - v)); }} />
                <RangeSlider label="Width" value={cropW} min={10} max={100 - cropX} unit="%" onChange={setCropW} />
                <RangeSlider label="Height" value={cropH} min={10} max={100 - cropY} unit="%" onChange={setCropH} />
              </>
            )}

            {(toolId === "resize-video" || toolId === "video-safe-zones") && (
              <>
                <SelectField
                  label="Social Aspect Preset"
                  value={presetId}
                  onChange={(e) => {
                    const p = SOCIAL_PRESETS.find((x) => x.id === e.target.value);
                    setPresetId(e.target.value);
                    if (p) {
                      setTargetW(p.width);
                      setTargetH(p.height);
                    }
                  }}
                >
                  {SOCIAL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.ratioLabel} · {p.width}×{p.height})
                    </option>
                  ))}
                </SelectField>
                <div className="grid grid-cols-2 gap-2">
                  <InputField label="Width" type="number" value={targetW} onChange={(e) => setTargetW(Number(e.target.value))} />
                  <InputField label="Height" type="number" value={targetH} onChange={(e) => setTargetH(Number(e.target.value))} />
                </div>
                <SelectField label="Aspect Fit" value={fitMode} onChange={(e) => setFitMode(e.target.value as "blur-bg" | "contain" | "cover")}>
                  <option value="blur-bg">Blurred Video Background</option>
                  <option value="contain">Letterbox Color Fill</option>
                  <option value="cover">Center Fill &amp; Crop</option>
                </SelectField>
                {fitMode === "contain" && (
                  <ColorPickerField label="Letterbox Color" value={bgColor} onChange={setBgColor} />
                )}
                {toolId === "video-safe-zones" && (
                  <SelectField label="Safe-Zone HUD" value={safePlatform} onChange={(e) => setSafePlatform(e.target.value as "tiktok" | "reels" | "shorts")}>
                    <option value="tiktok">TikTok Safe Zones</option>
                    <option value="reels">Instagram Reels Safe Zones</option>
                    <option value="shorts">YouTube Shorts Safe Zones</option>
                  </SelectField>
                )}
              </>
            )}

            {toolId === "rotate-video" && (
              <>
                <div className="flex flex-wrap gap-2">
                  {[0, 90, 180, 270].map((deg) => (
                    <ToolbarBtn key={deg} variant={rotateDeg === deg ? "primary" : "secondary"} onClick={() => setRotateDeg(deg)}>
                      <RotateCw size={12} /> {deg}°
                    </ToolbarBtn>
                  ))}
                </div>
                <RangeSlider label="Custom Angle" value={rotateDeg} min={-180} max={180} unit="°" onChange={setRotateDeg} />
              </>
            )}

            {toolId === "flip-video" && (
              <>
                <ToggleSwitch label="Flip Horizontal (Mirror)" checked={flipH} onChange={setFlipH} />
                <ToggleSwitch label="Flip Vertical (Upside Down)" checked={flipV} onChange={setFlipV} />
              </>
            )}

            {toolId === "stabilize-video" && (
              <>
                <RangeSlider label="Smoothing Strength" value={stabSmooth} min={0.1} max={1.5} step={0.1} onChange={setStabSmooth} />
                <RangeSlider label="Edge Crop Zoom" value={stabZoom} min={1.04} max={1.3} step={0.02} unit="×" onChange={setStabZoom} />
              </>
            )}

            {toolId === "compress-video" && (
              <>
                <RangeSlider label="Target Size" value={targetMb} min={1} max={50} unit=" MB" onChange={setTargetMb} />
                <SelectField label="Encoder" value={compressEngine} onChange={(e) => setCompressEngine(e.target.value as "native" | "ffmpeg")}>
                  <option value="native">Fast Browser WebM/MP4</option>
                  <option value="ffmpeg">FFmpeg.wasm H.264 MP4</option>
                </SelectField>
                {compressEngine === "ffmpeg" && <FfmpegBadge />}
              </>
            )}

            {toolId === "convert-video" && (
              <>
                <SelectField label="Target Format" value={targetFmt} onChange={(e) => setTargetFmt(e.target.value as VideoFormatTarget)}>
                  <option value="mp4">MP4 (H.264 + AAC)</option>
                  <option value="mov">MOV (QuickTime)</option>
                  <option value="webm">WEBM (VP8 + Vorbis)</option>
                  <option value="mkv">MKV (Matroska)</option>
                  <option value="avi">AVI (MPEG-4 + MP3)</option>
                </SelectField>
                <FfmpegBadge />
              </>
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                <Sparkles size={13} /> Export Result
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { replaceVideoUrl(null); setFile(null); setOutputFile(null); }}>
                Change Video
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && (
        <div className="space-y-1">
          <ProgressBar pct={pct} label="Processing video" />
          {statusLog && <p className="text-[11px] font-mono text-center text-foreground/45 truncate">{statusLog}</p>}
        </div>
      )}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Video Ready"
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
