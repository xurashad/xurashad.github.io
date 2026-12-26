"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, RotateCw, Sparkles } from "lucide-react";
import {
  applyAdjustmentsAndCurves,
  applyImageVisualEffect,
  autoRemoveBackground,
  buildCurveLut,
  cloneCanvas,
  DEFAULT_IMAGE_ADJUSTMENTS,
  exportCanvasAsFormat,
  inpaintMaskedRegion,
  loadImageFromFile,
  replaceColorInCanvas,
  simulateColorBlindness,
  upscaleAndSharpenCanvas,
  wcagContrastRatio,
  type ColorBlindnessMode,
  type CurvePoint,
  type ImageAdjustments,
  type LoadedImage,
  type VisualEffectKind,
} from "../lib/imageEngine";
import { blobToFile, downloadBlob, stripExtension } from "../lib/mediaUtils";
import { applyCubeLutToImageData, createBuiltinCubeLut } from "../lib/videoEngine";
import {
  ColorPickerField,
  CompareSlider,
  ErrorBox,
  MediaDropZone,
  MediaResultBanner,
  RangeSlider,
  SectionCard,
  SelectField,
  ToolbarBtn,
  useInitialFile,
  type CommonMediaToolProps,
} from "./SharedUI";

export function ImageAiEffectsStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);

  // Background Remover
  const [bgTolerance, setBgTolerance] = useState(42);
  const [bgFeather, setBgFeather] = useState(2);
  const [bgReplaceHex, setBgReplaceHex] = useState("#000000");
  const [bgKeepTransparent, setBgKeepTransparent] = useState(true);

  // Upscaler
  const [upscaleFactor, setUpscaleFactor] = useState<2 | 3 | 4>(2);
  const [sharpenAmt, setSharpenAmt] = useState(55);
  const [denoiseAmt, setDenoiseAmt] = useState(20);

  // Filters & Curves
  const [adj, setAdj] = useState<ImageAdjustments>(DEFAULT_IMAGE_ADJUSTMENTS);
  const [curveMidY, setCurveMidY] = useState(128);
  const [curveShadowY, setCurveShadowY] = useState(55);
  const [curveHighY, setCurveHighY] = useState(205);
  const [lutPreset, setLutPreset] = useState<
    "none" | "teal-orange" | "kodak-portra" | "fuji-velvia" | "noir-silver" | "cyber-neon"
  >("none");

  // Visual Effects
  const [fxKind, setFxKind] = useState<VisualEffectKind>("halftone");
  const [fxIntensity, setFxIntensity] = useState(65);
  const [fxColorA, setFxColorA] = useState("#0f172a");
  const [fxColorB, setFxColorB] = useState("#00e5ff");

  // Magic Eraser
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintingRef = useRef(false);
  const [brushSize, setBrushSize] = useState(26);

  // Color Replace & B&W / Color Blindness
  const [bwSubMode, setBwSubMode] = useState<"bw" | "replace">("replace");
  const [srcHex, setSrcHex] = useState("#2563eb");
  const [tgtHex, setTgtHex] = useState("#00e5ff");
  const [colorTol, setColorTol] = useState(55);
  const [cbMode, setCbMode] = useState<ColorBlindnessMode>("deuteranopia");

  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hexToRgb = (hex: string): [number, number, number] => {
    const n = parseInt(hex.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  const loadFile = async (f: File) => {
    setFile(f);
    setError(null);
    setOutputFile(null);
    try {
      const res = await loadImageFromFile(f);
      setLoaded(res);
      setBeforeUrl(res.canvas.toDataURL("image/png"));
      setAfterUrl(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load image.");
    }
  };

  useInitialFile(initialFile, loadFile);

  // Sync Magic Eraser overlay canvas
  useEffect(() => {
    if (toolId !== "image-magic-eraser" || !loaded) return;
    const mc = maskCanvasRef.current;
    const dc = drawCanvasRef.current;
    if (!mc || !dc) return;
    mc.width = loaded.width;
    mc.height = loaded.height;
    dc.width = loaded.width;
    dc.height = loaded.height;
    mc.getContext("2d")!.clearRect(0, 0, loaded.width, loaded.height);
    const dCtx = dc.getContext("2d")!;
    dCtx.clearRect(0, 0, loaded.width, loaded.height);
    dCtx.drawImage(loaded.canvas, 0, 0);
  }, [toolId, loaded]);

  const paintMaskAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const dc = drawCanvasRef.current;
    const mc = maskCanvasRef.current;
    if (!dc || !mc) return;
    const rect = dc.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * dc.width;
    const y = ((e.clientY - rect.top) / rect.height) * dc.height;

    const mCtx = mc.getContext("2d")!;
    mCtx.fillStyle = "rgba(255,0,0,1)";
    mCtx.beginPath();
    mCtx.arc(x, y, brushSize, 0, Math.PI * 2);
    mCtx.fill();

    const dCtx = dc.getContext("2d")!;
    dCtx.fillStyle = "rgba(220, 20, 60, 0.55)";
    dCtx.beginPath();
    dCtx.arc(x, y, brushSize, 0, Math.PI * 2);
    dCtx.fill();
  };

  const handleRun = async () => {
    if (!file || !loaded) return;
    setError(null);
    setOutputFile(null);
    const stem = stripExtension(file.name);

    try {
      let outCanvas = cloneCanvas(loaded.canvas);

      if (toolId === "remove-background") {
        const cutout = autoRemoveBackground(loaded.canvas, {
          tolerance: bgTolerance,
          feather: bgFeather,
        });
        if (bgKeepTransparent) {
          outCanvas = cutout;
        } else {
          outCanvas = document.createElement("canvas");
          outCanvas.width = cutout.width;
          outCanvas.height = cutout.height;
          const ctx = outCanvas.getContext("2d")!;
          ctx.fillStyle = bgReplaceHex;
          ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
          ctx.drawImage(cutout, 0, 0);
        }
      } else if (toolId === "upscale-image") {
        outCanvas = upscaleAndSharpenCanvas(
          loaded.canvas,
          upscaleFactor,
          sharpenAmt / 100,
          denoiseAmt / 100
        );
      } else if (toolId === "image-filters-curves") {
        const pts: CurvePoint[] = [
          { x: 0, y: 0 },
          { x: 64, y: curveShadowY },
          { x: 128, y: curveMidY },
          { x: 192, y: curveHighY },
          { x: 255, y: 255 },
        ];
        const master = buildCurveLut(pts);
        outCanvas = applyAdjustmentsAndCurves(loaded.canvas, adj, { master });
        if (lutPreset !== "none") {
          const ctx = outCanvas.getContext("2d")!;
          const imgData = ctx.getImageData(0, 0, outCanvas.width, outCanvas.height);
          applyCubeLutToImageData(imgData, createBuiltinCubeLut(lutPreset), 0.85);
          ctx.putImageData(imgData, 0, 0);
        }
      } else if (toolId === "image-visual-effects") {
        outCanvas = applyImageVisualEffect(
          loaded.canvas,
          fxKind,
          fxIntensity / 100,
          fxColorA,
          fxColorB
        );
      } else if (toolId === "image-magic-eraser" && maskCanvasRef.current) {
        outCanvas = inpaintMaskedRegion(loaded.canvas, maskCanvasRef.current, 42);
      } else if (toolId === "image-bw-color-replace") {
        if (bwSubMode === "bw") {
          outCanvas = applyAdjustmentsAndCurves(loaded.canvas, {
            ...DEFAULT_IMAGE_ADJUSTMENTS,
            saturation: -100,
            contrast: 15,
          });
        } else {
          outCanvas = replaceColorInCanvas(
            loaded.canvas,
            hexToRgb(srcHex),
            hexToRgb(tgtHex),
            colorTol
          );
        }
      } else if (toolId === "color-blindness-sim") {
        outCanvas = simulateColorBlindness(loaded.canvas, cbMode);
      }

      setAfterUrl(outCanvas.toDataURL("image/png"));
      const exp = await exportCanvasAsFormat(outCanvas, "png", 1);
      setOutputFile(blobToFile(exp.blob, `${stem}-${toolId}.png`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Image processing failed.");
    }
  };

  const wcagScore =
    toolId === "color-blindness-sim"
      ? wcagContrastRatio(hexToRgb(fxColorA), hexToRgb(fxColorB))
      : null;

  return (
    <div className="space-y-5">
      {!loaded ? (
        <MediaDropZone
          accept="image/*,.heic,.heif"
          demoKind="image"
          label="Drop an image to enhance, cut out, erase objects, or apply curves & visual effects"
          onFiles={(fs) => void loadFile(fs[0])}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard title="Interactive Preview" className="lg:col-span-2">
            {toolId === "image-magic-eraser" ? (
              <div className="space-y-2">
                <div className="relative rounded-xl overflow-hidden border border-white/10 bg-black/30 flex items-center justify-center">
                  <canvas ref={maskCanvasRef} className="hidden" />
                  <canvas
                    ref={drawCanvasRef}
                    onPointerDown={(e) => {
                      paintingRef.current = true;
                      paintMaskAt(e);
                    }}
                    onPointerMove={(e) => {
                      if (paintingRef.current) paintMaskAt(e);
                    }}
                    onPointerUp={() => {
                      paintingRef.current = false;
                    }}
                    className="max-h-80 w-auto cursor-crosshair touch-none"
                  />
                </div>
                <p className="text-[11px] font-mono text-foreground/55">
                  Paint red over the watermark or object you want erased, then click Heal &amp; Export.
                </p>
              </div>
            ) : beforeUrl && afterUrl ? (
              <CompareSlider beforeUrl={beforeUrl} afterUrl={afterUrl} />
            ) : (
              beforeUrl && (
                <div className="flex justify-center rounded-xl border border-white/10 bg-black/30 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={beforeUrl} alt="Source" className="max-h-80 w-auto object-contain" />
                </div>
              )
            )}
          </SectionCard>

          <SectionCard title="Tool Settings">
            {toolId === "remove-background" && (
              <>
                <RangeSlider label="Color Tolerance" value={bgTolerance} min={10} max={110} onChange={setBgTolerance} />
                <RangeSlider label="Edge Feather" value={bgFeather} min={0} max={6} onChange={setBgFeather} />
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={bgKeepTransparent} onChange={(e) => setBgKeepTransparent(e.target.checked)} className="accent-quantum" />
                  Transparent PNG Output
                </label>
                {!bgKeepTransparent && (
                  <ColorPickerField label="New Backdrop" value={bgReplaceHex} onChange={setBgReplaceHex} />
                )}
              </>
            )}

            {toolId === "upscale-image" && (
              <>
                <SelectField label="Upscale Factor" value={upscaleFactor} onChange={(e) => setUpscaleFactor(Number(e.target.value) as 2 | 3 | 4)}>
                  <option value={2}>2× Super-Detail</option>
                  <option value={3}>3× High-Res</option>
                  <option value={4}>4× Ultra-HD</option>
                </SelectField>
                <RangeSlider label="Edge Sharpen" value={sharpenAmt} min={0} max={100} unit="%" onChange={setSharpenAmt} />
                <RangeSlider label="Noise Smooth" value={denoiseAmt} min={0} max={80} unit="%" onChange={setDenoiseAmt} />
              </>
            )}

            {toolId === "image-filters-curves" && (
              <>
                <SelectField label="3D LUT Preset" value={lutPreset} onChange={(e) => setLutPreset(e.target.value as typeof lutPreset)}>
                  <option value="none">None</option>
                  <option value="teal-orange">Teal &amp; Orange</option>
                  <option value="kodak-portra">Kodak Portra</option>
                  <option value="fuji-velvia">Fuji Velvia</option>
                  <option value="noir-silver">Silver Noir</option>
                  <option value="cyber-neon">Cyber Neon</option>
                </SelectField>
                <RangeSlider label="Tone Curve Shadows" value={curveShadowY} min={0} max={120} onChange={setCurveShadowY} />
                <RangeSlider label="Tone Curve Midtones" value={curveMidY} min={60} max={200} onChange={setCurveMidY} />
                <RangeSlider label="Tone Curve Highlights" value={curveHighY} min={140} max={255} onChange={setCurveHighY} />
                <RangeSlider label="Contrast" value={adj.contrast} min={-50} max={50} onChange={(v) => setAdj((a) => ({ ...a, contrast: v }))} />
                <RangeSlider label="Saturation" value={adj.saturation} min={-100} max={100} onChange={(v) => setAdj((a) => ({ ...a, saturation: v }))} />
                <RangeSlider label="Temperature" value={adj.temperature} min={-60} max={60} onChange={(v) => setAdj((a) => ({ ...a, temperature: v }))} />
              </>
            )}

            {toolId === "image-visual-effects" && (
              <>
                <SelectField label="Visual Effect" value={fxKind} onChange={(e) => setFxKind(e.target.value as VisualEffectKind)}>
                  <option value="halftone">Pop-Art Halftone Dots</option>
                  <option value="oil-paint">Oil Paint Brushstrokes</option>
                  <option value="sketch">Pencil Sketch</option>
                  <option value="duotone">2-Tone Duotone</option>
                  <option value="glitch">RGB Glitch Shift</option>
                  <option value="grain">35mm Film Grain</option>
                  <option value="vignette">Optical Vignette</option>
                </SelectField>
                <RangeSlider label="Effect Intensity" value={fxIntensity} min={10} max={100} unit="%" onChange={setFxIntensity} />
                {(fxKind === "duotone" || fxKind === "halftone") && (
                  <>
                    <ColorPickerField label="Primary Tone" value={fxColorA} onChange={setFxColorA} />
                    {fxKind === "duotone" && (
                      <ColorPickerField label="Highlight Tone" value={fxColorB} onChange={setFxColorB} />
                    )}
                  </>
                )}
              </>
            )}

            {toolId === "image-magic-eraser" && (
              <>
                <RangeSlider label="Eraser Brush Size" value={brushSize} min={8} max={80} unit="px" onChange={setBrushSize} />
                <ToolbarBtn
                  variant="secondary"
                  onClick={() => {
                    if (!loaded || !maskCanvasRef.current || !drawCanvasRef.current) return;
                    maskCanvasRef.current.getContext("2d")!.clearRect(0, 0, loaded.width, loaded.height);
                    const dCtx = drawCanvasRef.current.getContext("2d")!;
                    dCtx.clearRect(0, 0, loaded.width, loaded.height);
                    dCtx.drawImage(loaded.canvas, 0, 0);
                  }}
                >
                  <RotateCw size={12} /> Clear Mask
                </ToolbarBtn>
              </>
            )}

            {toolId === "image-bw-color-replace" && (
              <>
                <SelectField label="Mode" value={bwSubMode} onChange={(e) => setBwSubMode(e.target.value as "bw" | "replace")}>
                  <option value="replace">Hue Color Replace</option>
                  <option value="bw">High-Contrast Black &amp; White</option>
                </SelectField>
                {bwSubMode === "replace" && (
                  <>
                    <ColorPickerField label="Source Color" value={srcHex} onChange={setSrcHex} />
                    <ColorPickerField label="Target Color" value={tgtHex} onChange={setTgtHex} />
                    <RangeSlider label="Match Tolerance" value={colorTol} min={15} max={120} onChange={setColorTol} />
                  </>
                )}
              </>
            )}

            {toolId === "color-blindness-sim" && (
              <>
                <SelectField label="Vision Simulation" value={cbMode} onChange={(e) => setCbMode(e.target.value as ColorBlindnessMode)}>
                  <option value="deuteranopia">Deuteranopia (Green-Blind)</option>
                  <option value="protanopia">Protanopia (Red-Blind)</option>
                  <option value="tritanopia">Tritanopia (Blue-Blind)</option>
                  <option value="achromatopsia">Achromatopsia (Monochromacy)</option>
                  <option value="normal">Normal Vision</option>
                </SelectField>
                <div className="pt-2 border-t border-foreground/10 space-y-2">
                  <span className="text-[10px] font-mono uppercase text-foreground/55">WCAG Contrast Calculator</span>
                  <ColorPickerField label="Foreground" value={fxColorA} onChange={setFxColorA} />
                  <ColorPickerField label="Background" value={fxColorB} onChange={setFxColorB} />
                  {wcagScore !== null && (
                    <div className="text-xs font-mono text-quantum">
                      Ratio: {wcagScore.toFixed(2)}:1 ({wcagScore >= 7 ? "AAA Pass" : wcagScore >= 4.5 ? "AA Pass" : "Fail AA"})
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn onClick={handleRun}>
                {toolId === "image-magic-eraser" ? <Eraser size={13} /> : <Sparkles size={13} />}
                Apply &amp; Preview
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { setFile(null); setLoaded(null); setOutputFile(null); }}>
                Change Image
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="Image Processed"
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
