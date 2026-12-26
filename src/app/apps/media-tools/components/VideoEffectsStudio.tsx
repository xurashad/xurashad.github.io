"use client";

import { useEffect, useRef, useState } from "react";
import { SplitSquareHorizontal, Sparkles } from "lucide-react";
import { blobToFile, downloadBlob, stripExtension } from "../lib/mediaUtils";
import {
  buildVideoCssFilter,
  createBuiltinCubeLut,
  DEFAULT_VIDEO_COLOR,
  parseCubeLut,
  renderVideoPipeline,
  VIDEO_GRADING_PRESETS,
  type CubeLut3D,
  type VideoColorSettings,
} from "../lib/videoEngine";
import {
  ColorPickerField,
  ErrorBox,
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

export function VideoEffectsStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const [splitCompare, setSplitCompare] = useState(false);
  const [wipePct, setWipePct] = useState(50);
  const wipeContainerRef = useRef<HTMLDivElement | null>(null);
  const wipeDragRef = useRef(false);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);
  const afterVideoRef = useRef<HTMLVideoElement | null>(null);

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

  const syncAfterVideo = () => {
    const src = mainVideoRef.current;
    const dup = afterVideoRef.current;
    if (!src || !dup) return;
    if (Math.abs(dup.currentTime - src.currentTime) > 0.08) {
      dup.currentTime = src.currentTime;
    }
    dup.playbackRate = src.playbackRate;
    if (src.paused && !dup.paused) dup.pause();
    else if (!src.paused && dup.paused) void dup.play().catch(() => {});
  };

  // Color & LUT
  const [color, setColor] = useState<VideoColorSettings>(DEFAULT_VIDEO_COLOR);
  const [lutKind, setLutKind] = useState<"teal-orange" | "kodak-portra" | "fuji-velvia" | "noir-silver" | "cyber-neon" | "warm-sunset">("teal-orange");
  const [customLut, setCustomLut] = useState<CubeLut3D | null>(null);
  const [lutIntensity, setLutIntensity] = useState(85);

  // B&W / Duotone
  const [bwMode, setBwMode] = useState<"bw" | "sepia" | "duotone">("duotone");
  const [colorA, setColorA] = useState("#090d22");
  const [colorB, setColorB] = useState("#00e5ff");

  // Blur / Privacy Blur
  const [blurMode, setBlurMode] = useState<"gaussian" | "radial">("gaussian");
  const [blurAmt, setBlurAmt] = useState(8);
  const [privX, setPrivX] = useState(32);
  const [privY, setPrivY] = useState(22);
  const [privW, setPrivW] = useState(26);
  const [privH, setPrivH] = useState(26);
  const [privMode, setPrivMode] = useState<"pixelate" | "blur" | "blackout">("pixelate");

  // Vignette / VHS / Glitch / Sharpen
  const [vignette, setVignette] = useState(55);
  const [grain, setGrain] = useState(35);
  const [dust, setDust] = useState(true);
  const [vhsTracking, setVhsTracking] = useState(55);
  const [vhsScanlines, setVhsScanlines] = useState(45);
  const [vhsHud, setVhsHud] = useState(true);
  const [glitchIntensity, setGlitchIntensity] = useState(55);
  const [sharpen, setSharpen] = useState(65);

  // Fade / Motion / Kaleido / Light Leaks / Stickers / Frames
  const [fadeIn, setFadeIn] = useState(0.8);
  const [fadeOut, setFadeOut] = useState(0.8);
  const [fadeColor, setFadeColor] = useState("#000000");
  const [kbZoom, setKbZoom] = useState(1.22);
  const [shake, setShake] = useState(0.25);
  const [echoTrail, setEchoTrail] = useState(0.45);
  const [kaleido, setKaleido] = useState<"mirror-h" | "mirror-v" | "quad" | "kaleido-6" | "kaleido-8">("kaleido-6");
  const [leakIntensity, setLeakIntensity] = useState(60);
  const [bokehCount, setBokehCount] = useState(14);
  const [lensFlare, setLensFlare] = useState(true);
  const [leakColor, setLeakColor] = useState("#f59e0b");
  const [stickerEmoji, setStickerEmoji] = useState("🔥");
  const [stickerBounce, setStickerBounce] = useState(true);
  const [progressColor, setProgressColor] = useState("#00e5ff");
  const [frameStyle, setFrameStyle] = useState<"rounded" | "cinema" | "neon">("cinema");
  const [frameRadius, setFrameRadius] = useState(28);
  const [frameBorder, setFrameBorder] = useState(6);

  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFile = async (f: File) => {
    setFile(f);
    setOutputFile(null);
    setError(null);
    replaceVideoUrl(URL.createObjectURL(f));
  };

  useInitialFile(initialFile, loadFile);

  const handleCubeUpload = async (cubeFile: File) => {
    try {
      const txt = await cubeFile.text();
      setCustomLut(parseCubeLut(txt));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid .cube file.");
    }
  };

  const handleRun = async () => {
    if (!file) return;
    setError(null);
    setOutputFile(null);
    setPct(0);
    const stem = stripExtension(file.name);

    try {
      const cfg: Parameters<typeof renderVideoPipeline>[1] = {};

      if (toolId === "video-color-grading" || toolId === "video-color-adjust") {
        cfg.color = color;
      } else if (toolId === "video-luts") {
        cfg.lut = customLut ?? createBuiltinCubeLut(lutKind);
        cfg.lutIntensity = lutIntensity / 100;
      } else if (toolId === "video-bw-duotone") {
        cfg.bwDuotone = { mode: bwMode, colorA, colorB };
      } else if (toolId === "video-blur") {
        cfg.blur = { mode: blurMode, amount: blurAmt };
      } else if (toolId === "video-privacy-blur") {
        cfg.privacyBoxes = [
          {
            x: privX / 100,
            y: privY / 100,
            w: privW / 100,
            h: privH / 100,
            mode: privMode,
            strength: 18,
          },
        ];
      } else if (toolId === "video-vignette-grain") {
        cfg.vignette = vignette / 100;
        cfg.grain = grain / 100;
        cfg.dust = dust;
      } else if (toolId === "video-vhs-crt") {
        cfg.vhs = {
          enabled: true,
          tracking: vhsTracking / 100,
          scanlines: vhsScanlines / 100,
          showRecHud: vhsHud,
        };
      } else if (toolId === "video-glitch-rgb") {
        cfg.glitch = { enabled: true, intensity: glitchIntensity / 100 };
      } else if (toolId === "video-sharpen-denoise") {
        cfg.sharpen = sharpen / 100;
      } else if (toolId === "video-fade") {
        cfg.fadeInSec = fadeIn;
        cfg.fadeOutSec = fadeOut;
        cfg.fadeColor = fadeColor;
      } else if (toolId === "video-motion-effects") {
        cfg.motionFx = {
          kenBurns: { startZoom: 1, endZoom: kbZoom, panX: 0.4, panY: 0.2 },
          shake,
          echoTrail,
        };
      } else if (toolId === "video-kaleidoscope") {
        cfg.kaleidoscope = { mode: kaleido };
      } else if (toolId === "video-light-leaks") {
        cfg.lightLeaks = {
          leakIntensity: leakIntensity / 100,
          bokehCount,
          lensFlare,
          color: leakColor,
        };
      } else if (toolId === "video-stickers-progress") {
        cfg.stickers = [{ emoji: stickerEmoji, x: 0.85, y: 0.2, size: 62, bounce: stickerBounce }];
        cfg.progressBar = {
          enabled: true,
          color: progressColor,
          heightPx: 8,
          position: "bottom",
        };
      } else if (toolId === "video-borders-frames") {
        cfg.borderFrame = {
          style: frameStyle,
          radiusPx: frameRadius,
          borderPx: frameBorder,
          borderColor: colorB,
        };
      }

      const res = await renderVideoPipeline(file, cfg, setPct);
      setOutputFile(blobToFile(res.blob, `${stem}-${toolId}.${res.ext}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Effect rendering failed.");
    } finally {
      setPct(null);
    }
  };

  const liveCssPreview =
    toolId === "video-color-grading" || toolId === "video-color-adjust"
      ? buildVideoCssFilter(color)
      : toolId === "video-bw-duotone" && bwMode === "bw"
      ? "grayscale(1)"
      : toolId === "video-bw-duotone" && bwMode === "sepia"
      ? "sepia(1)"
      : toolId === "video-blur"
      ? `blur(${Math.min(12, blurAmt)}px)`
      : "none";

  return (
    <div className="space-y-5">
      {!file ? (
        <MediaDropZone
          accept="video/*"
          demoKind="video"
          label="Drop a video clip to apply real-time visual effects & export"
          onFiles={(fs) => void loadFile(fs[0])}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title="Live Effect Preview" className="lg:col-span-2">
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="text-[10px] font-mono text-foreground/50">
                {splitCompare ? `Before / After Wipe (${Math.round(wipePct)}%)` : "Full Effect Preview"}
              </span>
              <button
                type="button"
                onClick={() => setSplitCompare((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer min-h-[36px] ${
                  splitCompare
                    ? "border-quantum/50 bg-quantum/15 text-quantum"
                    : "border-foreground/15 text-foreground/70 hover:text-quantum hover:border-quantum/40"
                }`}
              >
                <SplitSquareHorizontal size={13} />
                {splitCompare ? "Exit Split Wipe" : "Before / After Wipe"}
              </button>
            </div>
            <div
              ref={wipeContainerRef}
              onPointerMove={(e) => {
                if (!splitCompare || !wipeDragRef.current || !wipeContainerRef.current) return;
                const rect = wipeContainerRef.current.getBoundingClientRect();
                const pctVal = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                setWipePct(Math.max(4, Math.min(96, pctVal)));
              }}
              onPointerUp={() => {
                wipeDragRef.current = false;
              }}
              onPointerCancel={() => {
                wipeDragRef.current = false;
              }}
              className="relative rounded-xl overflow-hidden bg-black flex items-center justify-center border border-white/10 select-none"
            >
              {videoUrl && (
                <>
                  <video
                    ref={mainVideoRef}
                    src={videoUrl}
                    controls
                    playsInline
                    onPlay={syncAfterVideo}
                    onPause={syncAfterVideo}
                    onSeeked={syncAfterVideo}
                    onRateChange={syncAfterVideo}
                    onTimeUpdate={() => {
                      if (splitCompare) syncAfterVideo();
                    }}
                    style={{ filter: splitCompare ? "none" : liveCssPreview }}
                    className="max-h-80 w-auto object-contain"
                  />
                  {splitCompare && (
                    <>
                      <video
                        ref={afterVideoRef}
                        src={videoUrl}
                        muted
                        playsInline
                        aria-hidden="true"
                        style={{
                          filter: liveCssPreview,
                          clipPath: `inset(0 0 0 ${wipePct}%)`,
                        }}
                        className="absolute inset-0 mx-auto max-h-80 h-full w-auto object-contain pointer-events-none"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-[10px] font-mono text-white/85 pointer-events-none">
                        Before
                      </span>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-quantum/85 text-[10px] font-mono font-semibold text-black pointer-events-none">
                        After
                      </span>
                      <div
                        role="slider"
                        aria-label="Before and after split wipe position"
                        aria-valuemin={4}
                        aria-valuemax={96}
                        aria-valuenow={Math.round(wipePct)}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowLeft") setWipePct((p) => Math.max(4, p - 4));
                          else if (e.key === "ArrowRight") setWipePct((p) => Math.min(96, p + 4));
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          wipeDragRef.current = true;
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        style={{ left: `${wipePct}%` }}
                        className="absolute top-0 bottom-0 w-10 -translate-x-1/2 cursor-ew-resize flex items-center justify-center touch-none z-10"
                      >
                        <div className="w-0.5 h-full bg-quantum shadow-[0_0_8px_rgba(0,195,245,0.8)]" />
                        <div className="absolute w-7 h-7 rounded-full bg-quantum text-black border-2 border-white shadow-lg flex items-center justify-center text-[10px] font-bold">
                          ⇔
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
              {toolId === "video-privacy-blur" && (
                <div
                  className="absolute border-2 border-quantum bg-quantum/20 backdrop-blur-md pointer-events-none"
                  style={{
                    left: `${privX}%`,
                    top: `${privY}%`,
                    width: `${privW}%`,
                    height: `${privH}%`,
                  }}
                />
              )}
            </div>
          </SectionCard>

          <SectionCard title="Effect Parameters">
            {toolId === "video-color-grading" && (
              <div className="grid grid-cols-2 gap-1.5">
                {VIDEO_GRADING_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setColor((c) => ({ ...c, preset: p.id }))}
                    className={`px-2.5 py-2 rounded-lg text-xs border text-left cursor-pointer transition-all ${
                      color.preset === p.id
                        ? "border-quantum bg-quantum/15 text-quantum font-semibold"
                        : "border-foreground/12 hover:border-quantum/40 text-foreground/75"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            {toolId === "video-luts" && (
              <>
                <SelectField label="Studio LUT Pack" value={lutKind} onChange={(e) => { setCustomLut(null); setLutKind(e.target.value as typeof lutKind); }}>
                  <option value="teal-orange">Blockbuster Teal &amp; Orange</option>
                  <option value="kodak-portra">Kodak Portra 400 Film</option>
                  <option value="fuji-velvia">Fuji Velvia Vivid</option>
                  <option value="noir-silver">Silver Gelatin Noir</option>
                  <option value="cyber-neon">Cyberpunk Neon LUT</option>
                  <option value="warm-sunset">Golden Sunset LUT</option>
                </SelectField>
                <label className="block p-2.5 rounded-xl border border-dashed border-quantum/40 text-center text-xs cursor-pointer">
                  {customLut ? `Loaded: ${customLut.title}` : "Or import custom .cube 3D LUT"}
                  <input type="file" accept=".cube" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleCubeUpload(f); }} />
                </label>
                <RangeSlider label="LUT Strength" value={lutIntensity} min={10} max={100} unit="%" onChange={setLutIntensity} />
              </>
            )}

            {toolId === "video-color-adjust" && (
              <>
                <RangeSlider label="Brightness" value={color.brightness} min={-50} max={50} onChange={(v) => setColor((c) => ({ ...c, brightness: v }))} />
                <RangeSlider label="Contrast" value={color.contrast} min={-50} max={50} onChange={(v) => setColor((c) => ({ ...c, contrast: v }))} />
                <RangeSlider label="Saturation" value={color.saturation} min={-100} max={100} onChange={(v) => setColor((c) => ({ ...c, saturation: v }))} />
                <RangeSlider label="Exposure" value={color.exposure} min={-50} max={50} onChange={(v) => setColor((c) => ({ ...c, exposure: v }))} />
                <RangeSlider label="Temperature" value={color.temperature} min={-50} max={50} onChange={(v) => setColor((c) => ({ ...c, temperature: v }))} />
                <RangeSlider label="Hue" value={color.hue} min={-180} max={180} unit="°" onChange={(v) => setColor((c) => ({ ...c, hue: v }))} />
              </>
            )}

            {toolId === "video-bw-duotone" && (
              <>
                <SelectField label="Style" value={bwMode} onChange={(e) => setBwMode(e.target.value as typeof bwMode)}>
                  <option value="duotone">Duotone Gradient</option>
                  <option value="bw">Black &amp; White</option>
                  <option value="sepia">Vintage Sepia</option>
                </SelectField>
                {bwMode === "duotone" && (
                  <>
                    <ColorPickerField label="Shadows" value={colorA} onChange={setColorA} />
                    <ColorPickerField label="Highlights" value={colorB} onChange={setColorB} />
                  </>
                )}
              </>
            )}

            {toolId === "video-blur" && (
              <>
                <SelectField label="Blur Mode" value={blurMode} onChange={(e) => setBlurMode(e.target.value as typeof blurMode)}>
                  <option value="gaussian">Full Gaussian Blur</option>
                  <option value="radial">Soft Focus</option>
                </SelectField>
                <RangeSlider label="Blur Radius" value={blurAmt} min={1} max={32} unit="px" onChange={setBlurAmt} />
              </>
            )}

            {toolId === "video-privacy-blur" && (
              <>
                <SelectField label="Censor Mode" value={privMode} onChange={(e) => setPrivMode(e.target.value as typeof privMode)}>
                  <option value="pixelate">Mosaic Pixelate</option>
                  <option value="blur">Gaussian Privacy Blur</option>
                  <option value="blackout">Solid Redact Box</option>
                </SelectField>
                <RangeSlider label="Box X" value={privX} min={0} max={85} unit="%" onChange={setPrivX} />
                <RangeSlider label="Box Y" value={privY} min={0} max={85} unit="%" onChange={setPrivY} />
                <RangeSlider label="Box Width" value={privW} min={6} max={60} unit="%" onChange={setPrivW} />
                <RangeSlider label="Box Height" value={privH} min={6} max={60} unit="%" onChange={setPrivH} />
              </>
            )}

            {toolId === "video-vignette-grain" && (
              <>
                <RangeSlider label="Vignette" value={vignette} min={0} max={100} unit="%" onChange={setVignette} />
                <RangeSlider label="35mm Grain" value={grain} min={0} max={100} unit="%" onChange={setGrain} />
                <ToggleSwitch label="Celluloid Dust & Scratches" checked={dust} onChange={setDust} />
              </>
            )}

            {toolId === "video-vhs-crt" && (
              <>
                <RangeSlider label="Tape Tracking Wobble" value={vhsTracking} min={0} max={100} unit="%" onChange={setVhsTracking} />
                <RangeSlider label="CRT Scanlines" value={vhsScanlines} min={0} max={100} unit="%" onChange={setVhsScanlines} />
                <ToggleSwitch label="Show Camcorder REC HUD" checked={vhsHud} onChange={setVhsHud} />
              </>
            )}

            {toolId === "video-glitch-rgb" && (
              <RangeSlider label="RGB Split & Slice Intensity" value={glitchIntensity} min={10} max={100} unit="%" onChange={setGlitchIntensity} />
            )}

            {toolId === "video-sharpen-denoise" && (
              <RangeSlider label="Detail Sharpen Boost" value={sharpen} min={10} max={100} unit="%" onChange={setSharpen} />
            )}

            {toolId === "video-fade" && (
              <>
                <RangeSlider label="Fade In" value={fadeIn} min={0} max={4} step={0.1} unit="s" onChange={setFadeIn} />
                <RangeSlider label="Fade Out" value={fadeOut} min={0} max={4} step={0.1} unit="s" onChange={setFadeOut} />
                <ColorPickerField label="Fade Color" value={fadeColor} onChange={setFadeColor} />
              </>
            )}

            {toolId === "video-motion-effects" && (
              <>
                <RangeSlider label="Ken Burns End Zoom" value={kbZoom} min={1} max={1.6} step={0.05} unit="×" onChange={setKbZoom} />
                <RangeSlider label="Camera Shake" value={shake} min={0} max={1} step={0.05} onChange={setShake} />
                <RangeSlider label="Echo Motion Trail" value={echoTrail} min={0} max={0.8} step={0.05} onChange={setEchoTrail} />
              </>
            )}

            {toolId === "video-kaleidoscope" && (
              <SelectField label="Symmetry Mode" value={kaleido} onChange={(e) => setKaleido(e.target.value as typeof kaleido)}>
                <option value="mirror-h">Horizontal Mirror</option>
                <option value="mirror-v">Vertical Mirror</option>
                <option value="quad">Quad Mirror</option>
                <option value="kaleido-6">6-Fold Kaleidoscope</option>
                <option value="kaleido-8">8-Fold Kaleidoscope</option>
              </SelectField>
            )}

            {toolId === "video-light-leaks" && (
              <>
                <RangeSlider label="Light Leak Glow" value={leakIntensity} min={0} max={100} unit="%" onChange={setLeakIntensity} />
                <RangeSlider label="Bokeh Particles" value={bokehCount} min={0} max={32} onChange={setBokehCount} />
                <ToggleSwitch label="Anamorphic Lens Flare" checked={lensFlare} onChange={setLensFlare} />
                <ColorPickerField label="Leak Tint" value={leakColor} onChange={setLeakColor} />
              </>
            )}

            {toolId === "video-stickers-progress" && (
              <>
                <InputField label="Sticker Emoji" value={stickerEmoji} onChange={(e) => setStickerEmoji(e.target.value)} />
                <ToggleSwitch label="Bounce Sticker Animation" checked={stickerBounce} onChange={setStickerBounce} />
                <ColorPickerField label="Progress Bar Color" value={progressColor} onChange={setProgressColor} />
              </>
            )}

            {toolId === "video-borders-frames" && (
              <>
                <SelectField label="Frame Preset" value={frameStyle} onChange={(e) => setFrameStyle(e.target.value as typeof frameStyle)}>
                  <option value="cinema">Cinema 2.39:1 Letterbox Bars</option>
                  <option value="rounded">Rounded Corners + Border</option>
                  <option value="neon">Neon Frame Border</option>
                </SelectField>
                <RangeSlider label="Corner Radius" value={frameRadius} min={0} max={80} unit="px" onChange={setFrameRadius} />
                <RangeSlider label="Border Width" value={frameBorder} min={0} max={24} unit="px" onChange={setFrameBorder} />
                <ColorPickerField label="Border Color" value={colorB} onChange={setColorB} />
              </>
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                <Sparkles size={13} /> Apply &amp; Export
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { replaceVideoUrl(null); setFile(null); setOutputFile(null); }}>
                Change Video
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Rendering effect pass" />}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Effect Rendered"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
