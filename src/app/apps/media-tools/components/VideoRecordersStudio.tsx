"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Monitor,
  Pause,
  Play,
  Square,
  Video,
} from "lucide-react";
import {
  blobToFile,
  downloadBlob,
  formatTimecode,
  pickSupportedVideoMime,
} from "../lib/mediaUtils";
import {
  MediaResultBanner,
  RangeSlider,
  SectionCard,
  SelectField,
  ToggleSwitch,
  ToolbarBtn,
  type CommonMediaToolProps,
} from "./SharedUI";

export function VideoRecordersStudio({
  toolId,
  onHandoff,
}: CommonMediaToolProps) {
  const isScreen = toolId === "screen-recorder";
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [mirrorCam, setMirrorCam] = useState(true);
  const [includeMic, setIncludeMic] = useState(true);
  const [includeWebcamPip, setIncludeWebcamPip] = useState(true);
  const [pipCorner, setPipCorner] = useState<"br" | "bl" | "tr" | "tl">("br");
  const [pipSizePct, setPipSizePct] = useState(22);
  const [filter, setFilter] = useState("none");
  const [outputFile, setOutputFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!recording || paused) return;
    const id = window.setInterval(() => setElapsed((e) => e + 0.1), 100);
    return () => window.clearInterval(id);
  }, [recording, paused]);

  const stopAllStreams = () => {
    cancelAnimationFrame(rafRef.current);
    streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streamsRef.current = [];
  };

  useEffect(() => () => stopAllStreams(), []);

  const startCapture = async () => {
    setError(null);
    setOutputFile(null);
    setElapsed(0);
    try {
      let screenStream: MediaStream | null = null;
      let camStream: MediaStream | null = null;

      if (isScreen) {
        screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 30 },
          audio: true,
        });
        streamsRef.current.push(screenStream);
        if (includeWebcamPip || includeMic) {
          try {
            camStream = await navigator.mediaDevices.getUserMedia({
              video: includeWebcamPip ? { width: 640, height: 360 } : false,
              audio: includeMic,
            });
            streamsRef.current.push(camStream);
          } catch {
            // Continue with screen only if camera/mic denied
          }
        }
      } else {
        camStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: includeMic,
        });
        streamsRef.current.push(camStream);
      }

      // Countdown 3..2..1
      for (let c = 3; c >= 1; c--) {
        setCountdown(c);
        await new Promise((r) => setTimeout(r, 750));
      }
      setCountdown(null);

      const canvas = canvasRef.current!;
      const mainTrack = (screenStream ?? camStream)?.getVideoTracks()[0];
      const settings = mainTrack?.getSettings();
      canvas.width = settings?.width || 1280;
      canvas.height = settings?.height || 720;
      const ctx = canvas.getContext("2d")!;

      const screenVideo = document.createElement("video");
      screenVideo.muted = true;
      screenVideo.playsInline = true;
      if (screenStream) {
        screenVideo.srcObject = screenStream;
        await screenVideo.play();
      }

      const camVideo = document.createElement("video");
      camVideo.muted = true;
      camVideo.playsInline = true;
      if (camStream && camStream.getVideoTracks().length > 0) {
        camVideo.srcObject = camStream;
        await camVideo.play();
      }

      const drawLoop = () => {
        ctx.save();
        ctx.filter = filter;
        if (isScreen && screenVideo.readyState >= 2) {
          ctx.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);
          if (includeWebcamPip && camVideo.readyState >= 2) {
            const pw = Math.round(canvas.width * (pipSizePct / 100));
            const ph = Math.round(pw * 0.75);
            const pad = 24;
            const px = pipCorner.endsWith("r") ? canvas.width - pw - pad : pad;
            const py = pipCorner.startsWith("b") ? canvas.height - ph - pad : pad;
            ctx.save();
            ctx.filter = "none";
            ctx.beginPath();
            ctx.roundRect(px, py, pw, ph, 16);
            ctx.clip();
            if (mirrorCam) {
              ctx.translate(px + pw, py);
              ctx.scale(-1, 1);
              ctx.drawImage(camVideo, 0, 0, pw, ph);
            } else {
              ctx.drawImage(camVideo, px, py, pw, ph);
            }
            ctx.restore();
            ctx.strokeStyle = "#00e5ff";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(px, py, pw, ph, 16);
            ctx.stroke();
          }
        } else if (camVideo.readyState >= 2) {
          if (mirrorCam) {
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(camVideo, 0, 0, canvas.width, canvas.height);
        }
        ctx.restore();
        rafRef.current = requestAnimationFrame(drawLoop);
      };
      rafRef.current = requestAnimationFrame(drawLoop);

      // Mix audio tracks if available
      const audioTracks: MediaStreamTrack[] = [];
      const audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      let hasAudio = false;
      for (const s of [screenStream, camStream]) {
        if (s && s.getAudioTracks().length > 0) {
          audioCtx.createMediaStreamSource(s).connect(dest);
          hasAudio = true;
        }
      }
      if (hasAudio) audioTracks.push(...dest.stream.getAudioTracks());

      const finalStream = new MediaStream([
        ...canvas.captureStream(30).getVideoTracks(),
        ...audioTracks,
      ]);

      const { mimeType, ext } = pickSupportedVideoMime(false);
      const rec = mimeType
        ? new MediaRecorder(finalStream, { mimeType, videoBitsPerSecond: 3_500_000 })
        : new MediaRecorder(finalStream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType || "video/webm" });
        setOutputFile(
          blobToFile(blob, `${isScreen ? "screen-recording" : "webcam-video"}.${ext}`)
        );
        stopAllStreams();
        void audioCtx.close().catch(() => {});
        setRecording(false);
        setPaused(false);
      };

      if (mainTrack) {
        mainTrack.onended = () => {
          if (rec.state !== "inactive") rec.stop();
        };
      }

      recorderRef.current = rec;
      rec.start(200);
      setRecording(true);
    } catch (e) {
      setCountdown(null);
      stopAllStreams();
      setError(
        e instanceof Error
          ? e.message
          : "Camera or screen permission was denied."
      );
    }
  };

  const stopCapture = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const togglePause = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === "recording") {
      rec.pause();
      setPaused(true);
    } else if (rec.state === "paused") {
      rec.resume();
      setPaused(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SectionCard
          title={isScreen ? "Screen + Webcam Canvas Monitor" : "Webcam Live Monitor"}
          className="lg:col-span-2"
        >
          <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center border border-white/10">
            <canvas ref={canvasRef} className="w-full h-full object-contain" />
            {!recording && countdown === null && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-foreground/50 pointer-events-none">
                {isScreen ? <Monitor size={36} /> : <Camera size={36} />}
                <p className="text-xs font-mono">
                  {isScreen
                    ? "Click Start Screen Capture to select a screen, window, or tab"
                    : "Click Start Webcam Recording to grant camera access"}
                </p>
              </div>
            )}
            {countdown !== null && (
              <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-6xl font-bold text-quantum font-mono">
                {countdown}
              </div>
            )}
            {recording && (
              <div className="absolute top-3 left-3 inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/75 border border-crimson/50 text-xs font-mono text-white">
                <span className="w-2.5 h-2.5 rounded-full bg-crimson animate-pulse" />
                {paused ? "PAUSED" : "REC"} · {formatTimecode(elapsed)}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {!recording ? (
              <ToolbarBtn onClick={startCapture}>
                <Video size={14} />
                {isScreen ? "Start Screen Capture" : "Start Webcam Recording"}
              </ToolbarBtn>
            ) : (
              <>
                <ToolbarBtn variant="secondary" onClick={togglePause}>
                  {paused ? <Play size={14} /> : <Pause size={14} />}
                  {paused ? "Resume" : "Pause"}
                </ToolbarBtn>
                <ToolbarBtn variant="danger" onClick={stopCapture}>
                  <Square size={14} /> Stop &amp; Save
                </ToolbarBtn>
              </>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Recorder Options">
          <ToggleSwitch
            label="Record Microphone Audio"
            checked={includeMic}
            onChange={setIncludeMic}
          />
          <ToggleSwitch
            label="Mirror Webcam Horizontally"
            checked={mirrorCam}
            onChange={setMirrorCam}
          />
          {isScreen && (
            <>
              <ToggleSwitch
                label="Include Webcam PiP Overlay"
                checked={includeWebcamPip}
                onChange={setIncludeWebcamPip}
              />
              {includeWebcamPip && (
                <>
                  <SelectField
                    label="Webcam PiP Corner"
                    value={pipCorner}
                    onChange={(e) =>
                      setPipCorner(e.target.value as "br" | "bl" | "tr" | "tl")
                    }
                  >
                    <option value="br">Bottom Right</option>
                    <option value="bl">Bottom Left</option>
                    <option value="tr">Top Right</option>
                    <option value="tl">Top Left</option>
                  </SelectField>
                  <RangeSlider
                    label="Webcam Size"
                    value={pipSizePct}
                    min={12}
                    max={38}
                    unit="%"
                    onChange={setPipSizePct}
                  />
                </>
              )}
            </>
          )}
          <SelectField
            label="Live Look Filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="none">Natural</option>
            <option value="contrast(1.12) saturate(1.18)">Crisp Studio</option>
            <option value="sepia(0.28) contrast(1.06)">Warm Vintage</option>
            <option value="grayscale(1) contrast(1.25)">Noir B&amp;W</option>
          </SelectField>
        </SectionCard>
      </div>

      {error && <p className="text-xs text-crimson text-center">{error}</p>}
      {outputFile && (
        <MediaResultBanner
          title="Recording Ready"
          outputFile={outputFile}
          onDownload={() => downloadBlob(outputFile, outputFile.name)}
          onHandoff={onHandoff}
          currentToolId={toolId}
        />
      )}
    </div>
  );
}
