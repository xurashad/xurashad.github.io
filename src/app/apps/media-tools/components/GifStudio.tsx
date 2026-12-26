"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import {
  decodeAnimatedGif,
  imagesToGif,
  splitGifToPngZip,
  transformGifFrames,
  videoToGif,
  type DecodedGif,
} from "../lib/gifEngine";
import { exportCanvasAsFormat, loadImageFromFile } from "../lib/imageEngine";
import {
  blobToFile,
  downloadBlob,
  stripExtension,
  zipFiles,
} from "../lib/mediaUtils";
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

export function GifStudio({
  toolId,
  initialFile,
  onHandoff,
}: CommonMediaToolProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [decoded, setDecoded] = useState<DecodedGif | null>(null);
  const [gifUrl, setGifUrl] = useState<string | null>(null);
  const gifUrlRef = useRef<string | null>(null);

  const replaceGifUrl = (next: string | null) => {
    if (gifUrlRef.current) URL.revokeObjectURL(gifUrlRef.current);
    gifUrlRef.current = next;
    setGifUrl(next);
  };

  useEffect(() => {
    return () => {
      if (gifUrlRef.current) URL.revokeObjectURL(gifUrlRef.current);
    };
  }, []);

  // Maker / Video to GIF
  const [fps, setFps] = useState(12);
  const [gifWidth, setGifWidth] = useState(480);
  const [frameDelayMs, setFrameDelayMs] = useState(320);
  const [maxColors, setMaxColors] = useState(160);
  const [boomerang, setBoomerang] = useState(false);

  // Optimize / Speed / Text / Split
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);
  const [frameSkip, setFrameSkip] = useState(1);
  const [speedScale, setSpeedScale] = useState(1.5);
  const [reverseGif, setReverseGif] = useState(false);
  const [loopCount, setLoopCount] = useState(0);
  const [overlayText, setOverlayText] = useState("MEDIAFORGE GIF");
  const [textPos, setTextPos] = useState<"top" | "center" | "bottom">("bottom");
  const [textColor, setTextColor] = useState("#ffffff");
  const [cssFilter, setCssFilter] = useState("none");
  const [frameUrls, setFrameUrls] = useState<string[]>([]);

  // Sprite Sheet
  const [spriteCols, setSpriteCols] = useState(4);

  const [pct, setPct] = useState<number | null>(null);
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const primary = files[0] ?? null;

  const loadFiles = async (incoming: File[]) => {
    setFiles(incoming);
    setError(null);
    setOutputFile(null);
    setFrameUrls([]);
    const f = incoming[0];
    if (!f) return;
    if (f.type === "image/gif" || f.name.toLowerCase().endsWith(".gif")) {
      replaceGifUrl(URL.createObjectURL(f));
      try {
        const d = await decodeAnimatedGif(f);
        setDecoded(d);
        setGifWidth(d.width);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not decode GIF.");
      }
    } else {
      setDecoded(null);
      replaceGifUrl(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
    }
  };

  useInitialFile(initialFile, (f) => loadFiles([f]));

  const handleRun = async () => {
    if (!primary) return;
    setError(null);
    setOutputFile(null);
    setPct(5);
    const stem = stripExtension(primary.name);

    try {
      if (toolId === "video-to-gif" || (toolId === "gif-maker" && primary.type.startsWith("video/"))) {
        const res = await videoToGif(primary, {
          fps,
          width: gifWidth,
          maxColors,
          boomerang,
          onProgress: setPct,
        });
        setOutputFile(blobToFile(res.blob, `${stem}.gif`));
      } else if (toolId === "gif-maker") {
        const first = await loadImageFromFile(primary);
        const targetW = Math.min(720, gifWidth || first.width);
        const targetH = Math.max(64, Math.round((first.height / first.width) * targetW));
        const blob = await imagesToGif(
          files.map((f) => ({ file: f, delayMs: frameDelayMs })),
          {
            width: targetW,
            height: targetH,
            maxColors,
            boomerang,
            onProgress: setPct,
          }
        );
        setOutputFile(blobToFile(blob, `${stem}-animated.gif`));
      } else if (toolId === "gif-split-frames" && decoded) {
        const res = await splitGifToPngZip(decoded, primary.name);
        setFrameUrls(res.frameDataUrls);
        setOutputFile(blobToFile(res.zipBlob, `${stem}-frames.zip`));
      } else if (toolId === "sprite-sheet-studio") {
        // Pack GIF frames or multiple images into a crisp PNG sprite sheet + JSON atlas
        const bitmaps: HTMLCanvasElement[] = [];
        let cellW = 128;
        let cellH = 128;

        if (decoded) {
          cellW = decoded.width;
          cellH = decoded.height;
          for (const fr of decoded.frames) {
            const c = document.createElement("canvas");
            c.width = cellW;
            c.height = cellH;
            c.getContext("2d")!.putImageData(
              new ImageData(new Uint8ClampedArray(fr.rgba), cellW, cellH),
              0,
              0
            );
            bitmaps.push(c);
          }
        } else {
          const imgs = await Promise.all(files.map((f) => loadImageFromFile(f)));
          cellW = imgs[0].width;
          cellH = imgs[0].height;
          imgs.forEach((im) => bitmaps.push(im.canvas));
        }

        const cols = Math.max(1, Math.min(bitmaps.length, spriteCols));
        const rows = Math.ceil(bitmaps.length / cols);
        const sheet = document.createElement("canvas");
        sheet.width = cols * cellW;
        sheet.height = rows * cellH;
        const sCtx = sheet.getContext("2d")!;
        const atlas: Array<{ frame: number; x: number; y: number; w: number; h: number }> = [];

        bitmaps.forEach((bmp, i) => {
          const x = (i % cols) * cellW;
          const y = Math.floor(i / cols) * cellH;
          sCtx.drawImage(bmp, x, y, cellW, cellH);
          atlas.push({ frame: i, x, y, w: cellW, h: cellH });
        });

        const png = await exportCanvasAsFormat(sheet, "png", 1);
        const zip = await zipFiles([
          { name: `${stem}-spritesheet.png`, data: png.blob },
          {
            name: `${stem}-atlas.json`,
            data: JSON.stringify({ cellWidth: cellW, cellHeight: cellH, cols, rows, frames: atlas }, null, 2),
          },
        ]);
        setOutputFile(blobToFile(zip, `${stem}-spritesheet.zip`));
      } else if (decoded) {
        const res = await transformGifFrames(decoded, {
          targetWidth: toolId === "gif-optimize" ? gifWidth : decoded.width,
          rotateDeg: toolId === "gif-optimize" ? rotateDeg : 0,
          frameSkip: toolId === "gif-optimize" ? frameSkip : 1,
          maxColors: toolId === "gif-optimize" ? maxColors : 192,
          speedScale: toolId === "gif-speed-reverse" ? speedScale : 1,
          reverse: toolId === "gif-speed-reverse" ? reverseGif : false,
          boomerang: toolId === "gif-speed-reverse" ? boomerang : false,
          repeat: toolId === "gif-speed-reverse" ? loopCount : 0,
          overlayText: toolId === "gif-text-filters" ? overlayText : undefined,
          textColor,
          textPosition: textPos,
          cssFilter: toolId === "gif-text-filters" ? cssFilter : "none",
          onProgress: setPct,
        });
        setOutputFile(blobToFile(res.blob, `${stem}-${toolId}.gif`));
      }
      setPct(100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "GIF processing failed.");
    } finally {
      window.setTimeout(() => setPct(null), 150);
    }
  };

  return (
    <div className="space-y-5">
      {files.length === 0 ? (
        <MediaDropZone
          accept={
            toolId === "video-to-gif"
              ? "video/*"
              : toolId === "gif-maker"
              ? "video/*,image/*"
              : toolId === "sprite-sheet-studio"
              ? "image/*,.gif"
              : "image/gif,.gif"
          }
          multiple={toolId === "gif-maker" || toolId === "sprite-sheet-studio"}
          demoKind={toolId === "video-to-gif" ? "video" : "gif"}
          label={
            toolId === "video-to-gif"
              ? "Drop a video to convert to animated GIF"
              : toolId === "gif-maker"
              ? "Drop a video OR multiple images to create an animated GIF"
              : "Drop an animated GIF"
          }
          onFiles={(fs) => void loadFiles(fs)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SectionCard
            title={
              decoded
                ? `${primary.name} (${decoded.width}×${decoded.height} · ${decoded.frames.length} frames)`
                : `${files.length} file(s) loaded`
            }
            className="lg:col-span-2"
          >
            {gifUrl && (
              <div className="flex justify-center rounded-xl border border-white/10 bg-black/40 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gifUrl} alt={primary.name} className="max-h-72 w-auto object-contain rounded" />
              </div>
            )}
            {frameUrls.length > 0 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pt-2">
                {frameUrls.slice(0, 18).map((u, i) => (
                  <div key={i} className="rounded-lg overflow-hidden border border-white/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt={`Frame ${i + 1}`} className="w-full aspect-square object-cover" />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="GIF Controls">
            {(toolId === "video-to-gif" || toolId === "gif-maker") && (
              <>
                <RangeSlider label="Output Width" value={gifWidth} min={160} max={720} step={20} unit="px" onChange={setGifWidth} />
                {primary.type.startsWith("video/") ? (
                  <RangeSlider label="Frame Rate" value={fps} min={4} max={24} unit=" fps" onChange={setFps} />
                ) : (
                  <RangeSlider label="Frame Delay" value={frameDelayMs} min={40} max={1500} step={20} unit="ms" onChange={setFrameDelayMs} />
                )}
                <RangeSlider label="Color Palette" value={maxColors} min={32} max={256} step={16} onChange={setMaxColors} />
                <ToggleSwitch label="Boomerang Bounce Loop" checked={boomerang} onChange={setBoomerang} />
              </>
            )}

            {toolId === "gif-optimize" && (
              <>
                <RangeSlider label="Resize Width" value={gifWidth} min={96} max={800} step={16} unit="px" onChange={setGifWidth} />
                <SelectField label="Rotate" value={rotateDeg} onChange={(e) => setRotateDeg(Number(e.target.value) as 0 | 90 | 180 | 270)}>
                  <option value={0}>0° (No Rotation)</option>
                  <option value={90}>90° Clockwise</option>
                  <option value={180}>180°</option>
                  <option value={270}>270°</option>
                </SelectField>
                <RangeSlider label="Color Quantization" value={maxColors} min={16} max={256} step={16} onChange={setMaxColors} />
                <SelectField label="Frame Drop Compression" value={frameSkip} onChange={(e) => setFrameSkip(Number(e.target.value))}>
                  <option value={1}>Keep All Frames (Best Smoothness)</option>
                  <option value={2}>Drop Every 2nd Frame (~50% Smaller)</option>
                  <option value={3}>Keep Every 3rd Frame (~66% Smaller)</option>
                </SelectField>
              </>
            )}

            {toolId === "gif-speed-reverse" && (
              <>
                <RangeSlider label="Playback Speed" value={speedScale} min={0.25} max={4} step={0.1} unit="×" onChange={setSpeedScale} />
                <RangeSlider label="Loop Count (0 = Infinite)" value={loopCount} min={0} max={20} onChange={setLoopCount} />
                <ToggleSwitch label="Reverse Frame Order" checked={reverseGif} onChange={setReverseGif} />
                <ToggleSwitch label="Boomerang Forward + Reverse" checked={boomerang} onChange={setBoomerang} />
              </>
            )}

            {toolId === "gif-text-filters" && (
              <>
                <InputField label="Caption Text" value={overlayText} onChange={(e) => setOverlayText(e.target.value)} />
                <SelectField label="Position" value={textPos} onChange={(e) => setTextPos(e.target.value as typeof textPos)}>
                  <option value="bottom">Bottom</option>
                  <option value="top">Top</option>
                  <option value="center">Center</option>
                </SelectField>
                <ColorPickerField label="Text Color" value={textColor} onChange={setTextColor} />
                <SelectField label="Color Filter" value={cssFilter} onChange={(e) => setCssFilter(e.target.value)}>
                  <option value="none">Original</option>
                  <option value="grayscale(1) contrast(1.25)">Noir B&amp;W</option>
                  <option value="sepia(0.8)">Vintage Sepia</option>
                  <option value="saturate(1.7) contrast(1.15)">Vibrant Pop</option>
                  <option value="hue-rotate(120deg) saturate(1.4)">Cyber Hue Shift</option>
                </SelectField>
              </>
            )}

            {toolId === "sprite-sheet-studio" && (
              <RangeSlider label="Grid Columns" value={spriteCols} min={1} max={12} onChange={setSpriteCols} />
            )}

            <div className="pt-2 flex gap-2">
              <ToolbarBtn disabled={pct !== null} onClick={handleRun}>
                <Sparkles size={13} /> Process &amp; Export
              </ToolbarBtn>
              <ToolbarBtn variant="secondary" onClick={() => { replaceGifUrl(null); setFiles([]); setDecoded(null); setOutputFile(null); setFrameUrls([]); }}>
                Reset
              </ToolbarBtn>
            </div>
          </SectionCard>
        </div>
      )}

      {pct !== null && <ProgressBar pct={pct} label="Encoding GIF frames" />}
      {error && <ErrorBox message={error} onRetry={handleRun} />}
      {outputFile && (
        <MediaResultBanner
          title="GIF / Package Ready"
          originalSize={files.length === 1 ? primary.size : undefined}
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
