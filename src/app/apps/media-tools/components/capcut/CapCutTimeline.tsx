"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Film,
  Layers,
  Magnet,
  Minus,
  Plus,
  Redo2,
  Scissors,
  Snowflake,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatTimecode } from "../../lib/mediaUtils";
import type {
  CapCutAudioTrack,
  CapCutOverlayItem,
  CapCutVisualClip,
  VideoTitleOverlay,
} from "../../lib/videoEngine";
import { MEDIAFORGE_DRAG_MIME, type DragAssetPayload } from "./CapCutLibraryPanel";

export const CLIP_REORDER_MIME = "application/x-mediaforge-clip-reorder";

export interface TimelineClipLayoutItem {
  clip: CapCutVisualClip;
  span: number;
  start: number;
  end: number;
}

interface CapCutTimelineProps {
  heightPx?: number;
  items: TimelineClipLayoutItem[];
  totalDuration: number;
  playheadSec: number;
  timelineZoom: number;
  onChangeZoom: (z: number) => void;
  onScrub: (tSec: number) => void;
  selectedClipId: string | null;
  onSelectClip: (id: string, startSec: number) => void;
  onUpdateClip: (id: string, patch: Partial<CapCutVisualClip>) => void;
  onReorderClip: (sourceClipId: string, targetClipId: string) => void;
  overlays: CapCutOverlayItem[];
  selectedOverlayId: string | null;
  onSelectOverlay: (id: string) => void;
  onUpdateOverlay: (id: string, patch: Partial<CapCutOverlayItem>) => void;
  titles: VideoTitleOverlay[];
  selectedTitleIdx: number;
  onSelectTitle: (idx: number) => void;
  onUpdateTitle: (idx: number, patch: Partial<VideoTitleOverlay>) => void;
  onQuickAddTitle: (layer?: number) => void;
  audioTracks: CapCutAudioTrack[];
  selectedAudioId: string | null;
  onSelectAudio: (id: string) => void;
  onUpdateAudio: (id: string, patch: Partial<CapCutAudioTrack>) => void;
  onTriggerAddAudio: (files: File[], lane?: number) => Promise<void>;
  beatMarkers: number[];
  snapToBeats: boolean;
  onToggleSnapToBeats: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSplit: () => void;
  onFreezeFrame: () => void;
  onDetectScenes: () => void;
  canSplit: boolean;
  sceneBusy: boolean;
  copiedStyleAvailable?: boolean;
  onCopyClipStyle?: () => void;
  onPasteClipStyle?: () => void;
  onDuplicateClip?: (clip: CapCutVisualClip) => void;
  onDeleteClip?: (id: string) => void;
  onReverseClip?: (clip: CapCutVisualClip) => void;
  onExtractClipAudio?: (clip: CapCutVisualClip) => void;
  onDeleteOverlay?: (id: string) => void;
  onDeleteTitle?: (idx: number) => void;
  onDeleteAudio?: (id: string) => void;
  overlayLayerCount?: number;
  textLayerCount?: number;
  audioLayerCount?: number;
  onAddOverlayLayer?: () => void;
  onRemoveOverlayLayer?: () => void;
  onAddTextLayer?: () => void;
  onRemoveTextLayer?: () => void;
  onAddAudioLayer?: () => void;
  onRemoveAudioLayer?: () => void;
  onMoveClipToOverlayLayer?: (clipId: string, layerIdx: number, dropSec?: number) => void;
  onPromoteOverlayToV1?: (overlayId: string) => void;
  trackHidden?: { O1: boolean; T1: boolean; A1Muted: boolean };
  onToggleTrackState?: (track: "O1" | "T1" | "A1Muted") => void;
  hiddenOverlayLayers?: number[];
  onToggleOverlayLayerHidden?: (layer: number) => void;
  hiddenTextLayers?: number[];
  onToggleTextLayerHidden?: (layer: number) => void;
  mutedAudioLayers?: number[];
  onToggleAudioLayerMuted?: (layer: number) => void;
  showWaveforms?: boolean;
  snapToGrid?: boolean;
  onNudgePlayhead?: (deltaSec: number) => void;
  onDropOnTrack: (
    track: "V1" | "O1" | "A1",
    dropSec: number,
    files: File[],
    payload?: DragAssetPayload,
    targetLayer?: number
  ) => Promise<void>;
}

type TimelineContextMenu =
  | { kind: "clip"; clip: CapCutVisualClip; startSec: number; x: number; y: number }
  | { kind: "overlay"; overlay: CapCutOverlayItem; x: number; y: number }
  | { kind: "title"; idx: number; title: VideoTitleOverlay; x: number; y: number }
  | { kind: "audio"; track: CapCutAudioTrack; x: number; y: number }
  | null;

type ActiveTrackDrag =
  | {
      kind: "clip" | "overlay" | "title" | "audio";
      key: string;
      edge: "move" | "left" | "right";
      originClientX: number;
      originClientY: number;
      origStart: number;
      origEnd: number;
      origTrimStart: number;
      origTrimEnd: number;
      origDur: number;
      sourceDuration: number;
      speed: number;
      clipKind?: "video" | "image";
      overlayKind?: CapCutOverlayItem["kind"];
      loop?: boolean;
      pxPerSec: number;
      allowV1Promote?: boolean;
    }
  | null;

type DragFloatingBadge = {
  x: number;
  y: number;
  label: string;
  sub?: string;
} | null;

function parseLaneAttr(clientX: number, clientY: number): {
  kind: "O" | "V1" | "T" | "A";
  layer: number;
} | null {
  if (typeof document === "undefined") return null;
  const els = document.elementsFromPoint(clientX, clientY);
  for (const el of els) {
    const lane = (el as HTMLElement).dataset?.dropLane;
    if (!lane) continue;
    if (lane === "V1") return { kind: "V1", layer: 0 };
    const [prefix, numStr] = lane.split(":");
    const layer = Number(numStr);
    if ((prefix === "O" || prefix === "T" || prefix === "A") && Number.isFinite(layer)) {
      return { kind: prefix, layer };
    }
  }
  return null;
}

function parseClipAttr(clientX: number, clientY: number): string | null {
  if (typeof document === "undefined") return null;
  const els = document.elementsFromPoint(clientX, clientY);
  for (const el of els) {
    const cid = (el as HTMLElement).dataset?.v1ClipId;
    if (cid) return cid;
  }
  return null;
}

export function CapCutTimeline({
  heightPx,
  items,
  totalDuration,
  playheadSec,
  timelineZoom,
  onChangeZoom,
  onScrub,
  selectedClipId,
  onSelectClip,
  onUpdateClip,
  onReorderClip,
  overlays,
  selectedOverlayId,
  onSelectOverlay,
  onUpdateOverlay,
  titles,
  selectedTitleIdx,
  onSelectTitle,
  onUpdateTitle,
  onQuickAddTitle,
  audioTracks,
  selectedAudioId,
  onSelectAudio,
  onUpdateAudio,
  onTriggerAddAudio,
  beatMarkers,
  snapToBeats,
  onToggleSnapToBeats,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSplit,
  onFreezeFrame,
  onDetectScenes,
  canSplit,
  sceneBusy,
  copiedStyleAvailable,
  onCopyClipStyle,
  onPasteClipStyle,
  onDuplicateClip,
  onDeleteClip,
  onReverseClip,
  onExtractClipAudio,
  onDeleteOverlay,
  onDeleteTitle,
  onDeleteAudio,
  overlayLayerCount = 2,
  textLayerCount = 1,
  audioLayerCount = 1,
  onAddOverlayLayer,
  onRemoveOverlayLayer,
  onAddTextLayer,
  onRemoveTextLayer,
  onAddAudioLayer,
  onRemoveAudioLayer,
  onMoveClipToOverlayLayer,
  onPromoteOverlayToV1,
  trackHidden = { O1: false, T1: false, A1Muted: false },
  onToggleTrackState,
  hiddenOverlayLayers = [],
  onToggleOverlayLayerHidden,
  hiddenTextLayers = [],
  onToggleTextLayerHidden,
  mutedAudioLayers = [],
  onToggleAudioLayerMuted,
  showWaveforms = true,
  snapToGrid = true,
  onNudgePlayhead,
  onDropOnTrack,
}: CapCutTimelineProps) {
  const [dragHoverLane, setDragHoverLane] = useState<string | null>(null);
  const [dragHoverV1Id, setDragHoverV1Id] = useState<string | null>(null);
  const [dragBadge, setDragBadge] = useState<DragFloatingBadge>(null);
  const [scrubbingRuler, setScrubbingRuler] = useState(false);
  const [activeDrag, setActiveDrag] = useState<ActiveTrackDrag>(null);
  const [contextMenu, setContextMenu] = useState<TimelineContextMenu>(null);
  const [viewportW, setViewportW] = useState(760);

  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const trackCanvasRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const hasMovedDragRef = useRef(false);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const el = scrollWrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 100) {
        setViewportW((prev) => (Math.abs(prev - w) < 2 ? prev : w));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pxPerSec = Math.max(18, Math.round(52 * timelineZoom));
  const trackAreaMinW = Math.max(260, viewportW - 76);
  const displayDuration = Math.max(totalDuration + 10, trackAreaMinW / pxPerSec);
  const trackAreaWidthPx = Math.max(trackAreaMinW, Math.round(displayDuration * pxPerSec));
  const totalCanvasWidthPx = trackAreaWidthPx + 72;

  const effectiveOverlayCount = Math.max(
    1,
    overlayLayerCount,
    overlays.reduce((mx, o) => Math.max(mx, (o.layer ?? 0) + 1), 1)
  );
  const effectiveTextCount = Math.max(
    1,
    textLayerCount,
    titles.reduce((mx, t) => Math.max(mx, (t.layer ?? 0) + 1), 1)
  );
  const effectiveAudioCount = Math.max(
    1,
    audioLayerCount,
    audioTracks.reduce((mx, a) => Math.max(mx, (a.lane ?? 0) + 1), 1)
  );

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [contextMenu]);

  const snapTime = (raw: number): number => {
    const clamped = Math.max(0, raw);
    // Strong snap directly to 00:00 start edge
    if (Math.abs(clamped) < 0.08) return 0;
    if (snapToBeats && beatMarkers.length > 0) {
      for (const b of beatMarkers) {
        if (Math.abs(b - clamped) < 0.16) return Number(b.toFixed(2));
      }
    }
    if (snapToGrid) {
      if (Math.abs(playheadSec - clamped) < 0.12) return Number(playheadSec.toFixed(2));
      const nearestHalf = Math.round(clamped * 2) / 2;
      if (Math.abs(nearestHalf - clamped) < 0.06) return Number(nearestHalf.toFixed(2));
    }
    return Number(clamped.toFixed(2));
  };

  // Ruler scrubbing (mouse & touch using pxPerSec)
  useEffect(() => {
    if (!scrubbingRuler) return;
    const updateFromClientX = (clientX: number) => {
      const el = rulerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rawT = Math.max(0, (clientX - rect.left) / pxPerSec);
      const t = Number(Math.min(displayDuration, rawT).toFixed(2));
      onScrub(t < 0.04 ? 0 : t);
    };
    const onMove = (e: PointerEvent) => updateFromClientX(e.clientX);
    const onUp = () => setScrubbingRuler(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [scrubbingRuler, pxPerSec, displayDuration, onScrub]);

  // Unified mouse & touch sweep-trim + cross-layer pointer movement across O / V1 / T / A lanes
  useEffect(() => {
    if (!activeDrag) return;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - activeDrag.originClientX;
      const dy = e.clientY - activeDrag.originClientY;
      if (Math.hypot(dx, dy) > 5) {
        hasMovedDragRef.current = true;
      }
      const dSec = dx / Math.max(8, activeDrag.pxPerSec);
      const span = Math.max(0.25, activeDrag.origEnd - activeDrag.origStart);

      if (activeDrag.kind === "clip") {
        if (activeDrag.edge === "left") {
          if (activeDrag.clipKind === "image") {
            const nextDur = Math.max(
              0.3,
              Math.min(60, Number((activeDrag.origDur - dSec).toFixed(2)))
            );
            onUpdateClip(activeDrag.key, { durationSec: nextDur });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Image Duration: ${nextDur.toFixed(2)}s`,
            });
          } else {
            const nextTrimStart = Math.max(
              0,
              Math.min(
                activeDrag.origTrimEnd - 0.25,
                Number((activeDrag.origTrimStart + dSec * activeDrag.speed).toFixed(2))
              )
            );
            onUpdateClip(activeDrag.key, { trimStartSec: nextTrimStart });
            const newSpan = (activeDrag.origTrimEnd - nextTrimStart) / Math.max(0.25, activeDrag.speed);
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Crop Start: ${nextTrimStart.toFixed(2)}s`,
              sub: `Span ${newSpan.toFixed(2)}s`,
            });
          }
        } else if (activeDrag.edge === "right") {
          if (activeDrag.clipKind === "image") {
            const nextDur = Math.max(
              0.3,
              Math.min(60, Number((activeDrag.origDur + dSec).toFixed(2)))
            );
            onUpdateClip(activeDrag.key, { durationSec: nextDur });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Image Duration: ${nextDur.toFixed(2)}s`,
            });
          } else {
            const maxEnd = Math.max(activeDrag.sourceDuration, activeDrag.origTrimEnd);
            const nextTrimEnd = Math.max(
              activeDrag.origTrimStart + 0.25,
              Math.min(maxEnd, Number((activeDrag.origTrimEnd + dSec * activeDrag.speed).toFixed(2)))
            );
            onUpdateClip(activeDrag.key, { trimEndSec: nextTrimEnd });
            const newSpan = (nextTrimEnd - activeDrag.origTrimStart) / Math.max(0.25, activeDrag.speed);
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Crop End: ${nextTrimEnd.toFixed(2)}s`,
              sub: `Span ${newSpan.toFixed(2)}s`,
            });
          }
        } else if (hasMovedDragRef.current) {
          const hover = parseLaneAttr(e.clientX, e.clientY);
          const v1Target = parseClipAttr(e.clientX, e.clientY);
          if (hover?.kind === "O") {
            setDragHoverLane(`O:${hover.layer}`);
            setDragHoverV1Id(null);
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Move to Overlay O${hover.layer + 1}`,
              sub: "Release to place on upper layer",
            });
          } else if (v1Target && v1Target !== activeDrag.key) {
            setDragHoverLane("V1");
            setDragHoverV1Id(v1Target);
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: "Reorder on V1",
            });
          } else {
            setDragHoverLane(null);
            setDragHoverV1Id(null);
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: "Drag to reorder V1 or drop onto O1..O10",
            });
          }
        }
        return;
      }

      if (activeDrag.edge === "move") {
        const nextStart = snapTime(activeDrag.origStart + dSec);
        const nextEnd = Number((nextStart + span).toFixed(2));
        const hover = parseLaneAttr(e.clientX, e.clientY);

        if (activeDrag.kind === "overlay") {
          if (hover?.kind === "O") {
            setDragHoverLane(`O:${hover.layer}`);
            onUpdateOverlay(activeDrag.key, {
              startSec: nextStart,
              endSec: nextEnd,
              layer: hover.layer,
            });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `O${hover.layer + 1} · ${formatTimecode(nextStart)} → ${formatTimecode(nextEnd)}`,
            });
          } else if (hover?.kind === "V1" && activeDrag.allowV1Promote) {
            setDragHoverLane("V1");
            onUpdateOverlay(activeDrag.key, { startSec: nextStart, endSec: nextEnd });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: "Move to Main Track V1",
              sub: "Release to promote",
            });
          } else {
            setDragHoverLane(null);
            onUpdateOverlay(activeDrag.key, { startSec: nextStart, endSec: nextEnd });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `${formatTimecode(nextStart)} → ${formatTimecode(nextEnd)}`,
            });
          }
        } else if (activeDrag.kind === "title") {
          if (hover?.kind === "T") {
            setDragHoverLane(`T:${hover.layer}`);
            onUpdateTitle(Number(activeDrag.key), {
              startSec: nextStart,
              endSec: nextEnd,
              layer: hover.layer,
            });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `T${hover.layer + 1} · ${formatTimecode(nextStart)} → ${formatTimecode(nextEnd)}`,
            });
          } else {
            setDragHoverLane(null);
            onUpdateTitle(Number(activeDrag.key), { startSec: nextStart, endSec: nextEnd });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `${formatTimecode(nextStart)} → ${formatTimecode(nextEnd)}`,
            });
          }
        } else {
          if (hover?.kind === "A") {
            setDragHoverLane(`A:${hover.layer}`);
            onUpdateAudio(activeDrag.key, { startSec: nextStart, lane: hover.layer });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `A${hover.layer + 1} · Start ${formatTimecode(nextStart)}`,
            });
          } else {
            setDragHoverLane(null);
            onUpdateAudio(activeDrag.key, { startSec: nextStart });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Start ${formatTimecode(nextStart)}`,
            });
          }
        }
      } else if (activeDrag.edge === "left") {
        const rawLeft = snapTime(activeDrag.origStart + dSec);
        const clampedLeft = Math.max(0, Math.min(activeDrag.origEnd - 0.25, rawLeft));
        if (activeDrag.kind === "overlay") {
          if (activeDrag.overlayKind === "video") {
            const delta = clampedLeft - activeDrag.origStart;
            if (delta < 0 && activeDrag.origTrimStart <= 0) {
              onUpdateOverlay(activeDrag.key, {
                startSec: clampedLeft,
                trimStartSec: 0,
              });
              setDragBadge({
                x: e.clientX,
                y: e.clientY,
                label: `Start ${formatTimecode(clampedLeft)} · ${(activeDrag.origEnd - clampedLeft).toFixed(2)}s`,
              });
            } else {
              const maxTrim = Math.max(0, (activeDrag.sourceDuration || activeDrag.origEnd) - 0.25);
              const nextTrim = Math.max(0, Math.min(maxTrim, Number((activeDrag.origTrimStart + delta).toFixed(2))));
              const actualDelta = nextTrim - activeDrag.origTrimStart;
              const nextStart = Math.max(0, Math.min(activeDrag.origEnd - 0.25, Number((activeDrag.origStart + actualDelta).toFixed(2))));
              onUpdateOverlay(activeDrag.key, {
                startSec: nextStart,
                trimStartSec: nextTrim,
              });
              setDragBadge({
                x: e.clientX,
                y: e.clientY,
                label: `Crop In: ${nextTrim.toFixed(2)}s`,
                sub: `${formatTimecode(nextStart)} → ${formatTimecode(activeDrag.origEnd)}`,
              });
            }
          } else {
            onUpdateOverlay(activeDrag.key, { startSec: clampedLeft });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `${formatTimecode(clampedLeft)} (${(activeDrag.origEnd - clampedLeft).toFixed(2)}s)`,
            });
          }
        } else if (activeDrag.kind === "title") {
          onUpdateTitle(Number(activeDrag.key), { startSec: clampedLeft });
          setDragBadge({
            x: e.clientX,
            y: e.clientY,
            label: `${formatTimecode(clampedLeft)} (${(activeDrag.origEnd - clampedLeft).toFixed(2)}s)`,
          });
        } else {
          // Audio crop start or expand earlier if trimStart === 0
          const deltaTimeline = clampedLeft - activeDrag.origStart;
          const deltaSrc = deltaTimeline * activeDrag.speed;
          if (deltaSrc < 0 && activeDrag.origTrimStart <= 0) {
            const maxSpan =
              !activeDrag.loop && activeDrag.sourceDuration > 0
                ? activeDrag.sourceDuration
                : 600;
            const nextDur = Math.max(
              0.3,
              Math.min(maxSpan, Number(((activeDrag.origEnd - clampedLeft) * activeDrag.speed).toFixed(2)))
            );
            const nextStart = Number(Math.max(0, activeDrag.origEnd - nextDur / activeDrag.speed).toFixed(2));
            onUpdateAudio(activeDrag.key, { startSec: nextStart, trimStartSec: 0, durationSec: nextDur });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Start ${formatTimecode(nextStart)} · ${nextDur.toFixed(2)}s`,
            });
          } else {
            const maxTrim = Math.max(
              0,
              (activeDrag.sourceDuration > 0 ? activeDrag.sourceDuration : activeDrag.origTrimStart + activeDrag.origDur) - 0.3
            );
            const nextTrim = Math.max(
              0,
              Math.min(maxTrim, Number((activeDrag.origTrimStart + deltaSrc).toFixed(2)))
            );
            const actualDeltaSrc = nextTrim - activeDrag.origTrimStart;
            const nextStart = Math.max(
              0,
              Number((activeDrag.origStart + actualDeltaSrc / Math.max(0.5, activeDrag.speed)).toFixed(2))
            );
            const nextDur = Math.max(0.3, Number((activeDrag.origDur - actualDeltaSrc).toFixed(2)));
            onUpdateAudio(activeDrag.key, {
              startSec: nextStart,
              trimStartSec: nextTrim,
              durationSec: nextDur,
            });
            setDragBadge({
              x: e.clientX,
              y: e.clientY,
              label: `Crop In: ${nextTrim.toFixed(2)}s · Span ${nextDur.toFixed(2)}s`,
            });
          }
        }
      } else {
        const rawEnd = snapTime(activeDrag.origEnd + dSec);
        const minEnd = activeDrag.origStart + 0.25;
        if (activeDrag.kind === "overlay") {
          const maxEnd =
            activeDrag.overlayKind === "video" && activeDrag.sourceDuration > 0
              ? activeDrag.origStart + Math.max(0.25, activeDrag.sourceDuration - activeDrag.origTrimStart)
              : 600;
          const nextEnd = Math.max(minEnd, Math.min(maxEnd, rawEnd));
          onUpdateOverlay(activeDrag.key, { endSec: Number(nextEnd.toFixed(2)) });
          setDragBadge({
            x: e.clientX,
            y: e.clientY,
            label: `Duration ${(nextEnd - activeDrag.origStart).toFixed(2)}s`,
            sub: `End ${formatTimecode(nextEnd)}`,
          });
        } else if (activeDrag.kind === "title") {
          const nextEnd = Math.max(minEnd, rawEnd);
          onUpdateTitle(Number(activeDrag.key), { endSec: Number(nextEnd.toFixed(2)) });
          setDragBadge({
            x: e.clientX,
            y: e.clientY,
            label: `Duration ${(nextEnd - activeDrag.origStart).toFixed(2)}s`,
          });
        } else {
          const nextEnd = Math.max(activeDrag.origStart + 0.3, rawEnd);
          const maxAudioDur =
            !activeDrag.loop && activeDrag.sourceDuration > 0
              ? Math.max(0.3, activeDrag.sourceDuration - activeDrag.origTrimStart)
              : 600;
          const nextDur = Math.max(
            0.3,
            Math.min(maxAudioDur, Number(((nextEnd - activeDrag.origStart) * activeDrag.speed).toFixed(2)))
          );
          onUpdateAudio(activeDrag.key, { durationSec: nextDur });
          setDragBadge({
            x: e.clientX,
            y: e.clientY,
            label: `Audio Span ${nextDur.toFixed(2)}s`,
          });
        }
      }
    };

    const onUp = (e: PointerEvent) => {
      if (activeDrag.kind === "clip" && activeDrag.edge === "move" && hasMovedDragRef.current) {
        const hover = parseLaneAttr(e.clientX, e.clientY);
        const v1Target = parseClipAttr(e.clientX, e.clientY);
        if (hover?.kind === "O" && onMoveClipToOverlayLayer) {
          const laneEl = trackCanvasRef.current?.querySelector(
            `[data-drop-lane="O:${hover.layer}"]`
          ) as HTMLElement | null;
          let dropSec = activeDrag.origStart;
          if (laneEl) {
            const rect = laneEl.getBoundingClientRect();
            const rawSec = Math.max(0, (e.clientX - rect.left) / Math.max(8, activeDrag.pxPerSec));
            dropSec = snapTime(rawSec);
          }
          onMoveClipToOverlayLayer(activeDrag.key, hover.layer, dropSec);
        } else if (v1Target && v1Target !== activeDrag.key) {
          onReorderClip(activeDrag.key, v1Target);
        }
      } else if (
        activeDrag.edge === "move" &&
        activeDrag.kind === "overlay" &&
        activeDrag.allowV1Promote &&
        onPromoteOverlayToV1 &&
        hasMovedDragRef.current
      ) {
        const hover = parseLaneAttr(e.clientX, e.clientY);
        if (hover?.kind === "V1") {
          onPromoteOverlayToV1(activeDrag.key);
        }
      }
      hasMovedDragRef.current = false;
      setDragBadge(null);
      setDragHoverV1Id(null);
      setDragHoverLane(null);
      setActiveDrag(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDrag, snapToBeats, beatMarkers]);

  const computeDropSec = (e: React.DragEvent, laneEl: HTMLElement): number => {
    const rect = laneEl.getBoundingClientRect();
    const rawSec = Math.max(0, (e.clientX - rect.left) / Math.max(8, pxPerSec));
    const sec = snapTime(rawSec);
    return rawSec < 0.08 ? 0 : sec;
  };

  const handleTrackDrop = async (
    track: "V1" | "O1" | "A1",
    e: React.DragEvent<HTMLDivElement>,
    targetLayer = 0
  ) => {
    e.preventDefault();
    setDragHoverLane(null);

    const dropSec = computeDropSec(e, e.currentTarget);

    // Check if user dragged a V1 clip onto an Overlay O{n} layer
    const v1ClipId = e.dataTransfer.getData(CLIP_REORDER_MIME);
    if (track === "O1" && v1ClipId && onMoveClipToOverlayLayer) {
      onMoveClipToOverlayLayer(v1ClipId, targetLayer, dropSec);
      return;
    }

    const rawPayload = e.dataTransfer.getData(MEDIAFORGE_DRAG_MIME);
    const files = Array.from(e.dataTransfer.files ?? []);

    if (rawPayload) {
      try {
        const payload = JSON.parse(rawPayload) as DragAssetPayload;
        await onDropOnTrack(track, dropSec, files, payload, targetLayer);
        return;
      } catch {
        // ignore invalid payload
      }
    }
    if (files.length > 0) {
      await onDropOnTrack(track, dropSec, files, undefined, targetLayer);
    }
  };

  const beginBlockDrag = (
    e: React.PointerEvent,
    kind: "clip" | "overlay" | "title" | "audio",
    key: string,
    edge: "move" | "left" | "right",
    origStart: number,
    origEnd: number,
    meta?: {
      allowV1Promote?: boolean;
      origTrimStart?: number;
      origTrimEnd?: number;
      origDur?: number;
      sourceDuration?: number;
      speed?: number;
      clipKind?: "video" | "image";
      overlayKind?: CapCutOverlayItem["kind"];
      loop?: boolean;
    }
  ) => {
    e.stopPropagation();
    hasMovedDragRef.current = false;
    setActiveDrag({
      kind,
      key,
      edge,
      originClientX: e.clientX,
      originClientY: e.clientY,
      origStart,
      origEnd,
      origTrimStart: meta?.origTrimStart ?? 0,
      origTrimEnd: meta?.origTrimEnd ?? origEnd,
      origDur: meta?.origDur ?? Math.max(0.25, origEnd - origStart),
      sourceDuration: meta?.sourceDuration ?? Math.max(0.25, origEnd - origStart),
      speed: meta?.speed ?? 1,
      clipKind: meta?.clipKind,
      overlayKind: meta?.overlayKind,
      loop: meta?.loop,
      pxPerSec,
      allowV1Promote: meta?.allowV1Promote,
    });
  };

  const tickStep = pxPerSec >= 90 ? 1 : pxPerSec >= 45 ? 2 : pxPerSec >= 24 ? 5 : 10;
  const tickValues: number[] = [];
  for (let t = 0; t <= displayDuration + 0.001; t += tickStep) {
    tickValues.push(t);
  }
  const playheadPx = Math.max(0, playheadSec * pxPerSec);

  // Stack O layers from top (highest index) down to O1 right above V1
  const overlayLayerIndices = Array.from(
    { length: effectiveOverlayCount },
    (_, i) => effectiveOverlayCount - 1 - i
  );
  const textLayerIndices = Array.from({ length: effectiveTextCount }, (_, i) => i);
  const audioLayerIndices = Array.from({ length: effectiveAudioCount }, (_, i) => i);

  return (
    <div
      style={heightPx ? { minHeight: `${heightPx}px` } : undefined}
      className="rounded-2xl bg-background/88 dark:bg-[#0a0f22]/90 backdrop-blur-md p-2 sm:p-3.5 border border-foreground/12 dark:border-white/10 shadow-lg space-y-2 flex flex-col justify-between"
    >
      {/* Top Timeline Action Bar (Compact horizontally scrollable on mobile) */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-1.5 pb-1.5 border-b border-foreground/10">
        <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            className="px-2 py-1 rounded-lg border border-foreground/15 text-[11px] sm:text-xs flex items-center gap-1 disabled:opacity-35 hover:border-quantum cursor-pointer"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={12} /> <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            className="px-2 py-1 rounded-lg border border-foreground/15 text-[11px] sm:text-xs flex items-center gap-1 disabled:opacity-35 hover:border-quantum cursor-pointer"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={12} />
          </button>
          <button
            type="button"
            disabled={!canSplit}
            onClick={onSplit}
            className="px-2 sm:px-2.5 py-1 rounded-lg bg-quantum/12 border border-quantum/35 text-quantum text-[11px] sm:text-xs font-medium flex items-center gap-1 disabled:opacity-35 hover:bg-quantum/20 cursor-pointer"
            title="Split clip at playhead (S)"
          >
            <Scissors size={12} /> Split
          </button>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={onFreezeFrame}
            className="px-2 py-1 rounded-lg border border-foreground/15 text-[11px] sm:text-xs flex items-center gap-1 disabled:opacity-35 hover:border-quantum cursor-pointer"
            title="Insert 2.5s Freeze Frame at Playhead"
          >
            <Snowflake size={12} /> <span className="hidden sm:inline">Freeze</span>
          </button>
          <button
            type="button"
            disabled={items.length === 0 || sceneBusy}
            onClick={onDetectScenes}
            className="px-2 py-1 rounded-lg border border-foreground/15 text-[11px] sm:text-xs flex items-center gap-1 disabled:opacity-35 hover:border-quantum cursor-pointer"
            title="Auto-detect scene cuts & split V1 clips"
          >
            <Sparkles size={12} />{" "}
            <span className="hidden md:inline">{sceneBusy ? "Scanning…" : "Split Scenes"}</span>
          </button>

          {/* Dynamic Layer Adders */}
          {onAddOverlayLayer && (
            <button
              type="button"
              onClick={onAddOverlayLayer}
              className="px-2 py-1 rounded-lg border border-nebula/35 bg-nebula/10 text-nebula-300 text-[10px] font-mono flex items-center gap-1 hover:bg-nebula/20 cursor-pointer"
              title="Add another Overlay/PiP layer (O)"
            >
              <Plus size={10} /> O Layer
            </button>
          )}
          {onAddTextLayer && (
            <button
              type="button"
              onClick={onAddTextLayer}
              className="px-2 py-1 rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-400 text-[10px] font-mono flex items-center gap-1 hover:bg-amber-500/20 cursor-pointer"
              title="Add another Text/Caption layer (T)"
            >
              <Plus size={10} /> T Layer
            </button>
          )}
          {onAddAudioLayer && (
            <button
              type="button"
              onClick={onAddAudioLayer}
              className="px-2 py-1 rounded-lg border border-olive/35 bg-olive/10 text-olive-400 text-[10px] font-mono flex items-center gap-1 hover:bg-olive/20 cursor-pointer"
              title="Add another Audio layer (A)"
            >
              <Plus size={10} /> A Layer
            </button>
          )}

          {beatMarkers.length > 0 && (
            <button
              type="button"
              onClick={onToggleSnapToBeats}
              className={`px-2 py-1 rounded-lg border text-[11px] flex items-center gap-1 cursor-pointer ${
                snapToBeats
                  ? "border-amber-400 bg-amber-500/20 text-amber-400"
                  : "border-foreground/15 text-foreground/65"
              }`}
              title="Snap drags/cuts to detected audio beats"
            >
              <Magnet size={11} /> Beats ({beatMarkers.length})
            </button>
          )}
          {onCopyClipStyle && (
            <button
              type="button"
              disabled={!selectedClipId}
              onClick={onCopyClipStyle}
              className="hidden sm:flex px-2 py-1 rounded-lg border border-foreground/15 text-[11px] items-center gap-1 disabled:opacity-35 hover:border-quantum cursor-pointer"
              title="Copy color, LUT & VFX settings from selected clip"
            >
              <Copy size={11} /> Copy FX
            </button>
          )}
          {onPasteClipStyle && (
            <button
              type="button"
              disabled={!selectedClipId || !copiedStyleAvailable}
              onClick={onPasteClipStyle}
              className="hidden sm:flex px-2 py-1 rounded-lg border border-foreground/15 text-[11px] items-center gap-1 disabled:opacity-35 hover:border-quantum cursor-pointer"
              title="Paste copied FX style onto selected clip"
            >
              <ClipboardPaste size={11} /> Paste FX
            </button>
          )}
        </div>

          <div className="flex items-center justify-between sm:justify-end gap-1.5 text-xs">
            {onNudgePlayhead && (
              <div className="flex sm:hidden items-center gap-1">
                <button
                  type="button"
                  onClick={() => onNudgePlayhead(-0.1)}
                  className="px-2 py-0.5 rounded border border-foreground/15 text-[10px] font-mono text-foreground/75 cursor-pointer"
                >
                  -0.1s
                </button>
                <button
                  type="button"
                  onClick={() => onNudgePlayhead(0.1)}
                  className="px-2 py-0.5 rounded border border-foreground/15 text-[10px] font-mono text-foreground/75 cursor-pointer"
                >
                  +0.1s
                </button>
              </div>
            )}
            <span className="font-mono text-[10px] text-foreground/45 hidden xl:inline">
              Sweep edges to crop/resize · [ / ] Zoom
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const avail = Math.max(200, viewportW - 96);
                  const fitZoom = Math.max(0.4, Math.min(4, avail / (52 * Math.max(1, totalDuration))));
                  onChangeZoom(Number(fitZoom.toFixed(2)));
                }}
                className="px-2 min-h-[32px] sm:min-h-0 sm:py-0.5 rounded-md border border-foreground/15 hover:border-quantum text-[10px] font-mono text-foreground/75 hover:text-quantum cursor-pointer"
                title="Fit full project width to view"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={() => onChangeZoom(Math.max(0.4, Number((timelineZoom - 0.35).toFixed(2))))}
                className="min-w-[32px] min-h-[32px] sm:min-w-0 sm:min-h-0 sm:p-1 flex items-center justify-center rounded-md border border-foreground/12 hover:border-quantum text-foreground/70 cursor-pointer"
                title="Zoom Out ([)"
                aria-label="Zoom out timeline"
              >
                <ZoomOut size={12} />
              </button>
              <input
                type="range"
                min={0.4}
                max={5}
                step={0.2}
                value={timelineZoom}
                onChange={(e) => onChangeZoom(Number(e.target.value))}
                className="w-16 sm:w-20 accent-quantum cursor-pointer touch-pan-y"
                aria-label="Timeline zoom level"
              />
              <button
                type="button"
                onClick={() => onChangeZoom(Math.min(5, Number((timelineZoom + 0.35).toFixed(2))))}
                className="min-w-[32px] min-h-[32px] sm:min-w-0 sm:min-h-0 sm:p-1 flex items-center justify-center rounded-md border border-foreground/12 hover:border-quantum text-foreground/70 cursor-pointer"
                title="Zoom In (])"
                aria-label="Zoom in timeline"
              >
                <ZoomIn size={12} />
              </button>
            </div>
          </div>
      </div>

      {/* Scrollable Pixel-Per-Second Multi-Track Workspace (supports two-finger pinch zoom) */}
      <div
        ref={scrollWrapRef}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            pinchRef.current = { dist: Math.hypot(dx, dy), zoom: timelineZoom };
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchRef.current && pinchRef.current.dist > 10) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const ratio = Math.hypot(dx, dy) / pinchRef.current.dist;
            const next = Math.max(0.4, Math.min(5, Number((pinchRef.current.zoom * ratio).toFixed(2))));
            onChangeZoom(next);
          }
        }}
        onTouchEnd={() => {
          pinchRef.current = null;
        }}
        onTouchCancel={() => {
          pinchRef.current = null;
        }}
        className="overflow-x-auto pb-1"
      >
        <div
          ref={trackCanvasRef}
          className="space-y-1.5 relative"
          style={{ width: `${totalCanvasWidthPx}px` }}
        >
          {/* Time Ruler + Beat Diamonds */}
          <div className="flex items-center gap-2">
            <span className="w-16 text-[10px] font-mono text-quantum shrink-0 sticky left-0 z-10 bg-background/85 dark:bg-[#0a0f22]/90 py-0.5 rounded">
              {formatTimecode(playheadSec)}
            </span>
            <div
              ref={rulerRef}
              onPointerDown={(e) => {
                setScrubbingRuler(true);
                const rect = e.currentTarget.getBoundingClientRect();
                const rawT = Math.max(0, (e.clientX - rect.left) / pxPerSec);
                const t = Number(Math.min(displayDuration, rawT).toFixed(2));
                onScrub(t < 0.04 ? 0 : t);
              }}
              className="flex-1 h-7 rounded-lg bg-foreground/[0.05] dark:bg-black/50 border border-foreground/10 relative cursor-ew-resize select-none overflow-hidden touch-none"
            >
              {tickValues.map((t) => (
                <span
                  key={t}
                  style={{ left: `${t * pxPerSec}px` }}
                  className="absolute top-1 -translate-x-1/2 text-[9px] font-mono text-foreground/45 pointer-events-none"
                >
                  {t}s
                </span>
              ))}

              {beatMarkers.map((b, i) => (
                <span
                  key={`${b}-${i}`}
                  style={{ left: `${b * pxPerSec}px` }}
                  className="absolute bottom-0.5 -translate-x-1/2 text-[8px] text-amber-400 pointer-events-none"
                >
                  ◆
                </span>
              ))}

              {/* Playhead indicator pill on ruler */}
              <div
                style={{ left: `${playheadPx}px` }}
                className="absolute top-0 bottom-0 w-0.5 bg-crimson shadow-[0_0_8px_#dc143c] pointer-events-none"
              />
            </div>
          </div>

          {/* Track Lanes Wrapper with Full-Height Playhead Needle */}
          <div className="space-y-1.5 relative">
            {/* Playhead line aligned to track area (after 64px+8px = 72px label col) */}
            <div className="pointer-events-none absolute top-0 bottom-0 left-[72px] right-0 z-20">
              <div
                style={{ left: `${playheadPx}px` }}
                className="absolute top-0 bottom-0 w-0.5 bg-crimson/85"
              />
            </div>

            {/* DYNAMIC OVERLAY / PiP / STICKER LAYERS (O{n}..O1) */}
            {overlayLayerIndices.map((layerIdx) => {
              const laneId = `O:${layerIdx}`;
              const laneOverlays = overlays.filter((o) => (o.layer ?? 0) === layerIdx);
              const isExtraRemovable =
                layerIdx > 0 && layerIdx === effectiveOverlayCount - 1 && laneOverlays.length === 0;

              return (
                <div key={laneId} className="flex items-center gap-2">
                  <div className="w-16 flex items-center justify-between pr-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (layerIdx === 0 && onToggleTrackState) {
                          onToggleTrackState("O1");
                        } else {
                          onToggleOverlayLayerHidden?.(layerIdx);
                        }
                      }}
                      className={`text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                        (layerIdx === 0 ? trackHidden.O1 : hiddenOverlayLayers.includes(layerIdx))
                          ? "text-foreground/35"
                          : "text-nebula-400"
                      }`}
                      title={`Show / Hide Layer O${layerIdx + 1}`}
                    >
                      <Layers size={10} /> O{layerIdx + 1}
                      {(layerIdx === 0 ? trackHidden.O1 : hiddenOverlayLayers.includes(layerIdx)) ? (
                        <EyeOff size={10} />
                      ) : (
                        <Eye size={10} />
                      )}
                    </button>
                    {isExtraRemovable && onRemoveOverlayLayer && (
                      <button
                        type="button"
                        onClick={onRemoveOverlayLayer}
                        className="p-0.5 text-foreground/45 hover:text-crimson cursor-pointer"
                        title={`Remove empty layer O${layerIdx + 1}`}
                      >
                        <Minus size={10} />
                      </button>
                    )}
                  </div>

                  <div
                    data-drop-lane={laneId}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragHoverLane(laneId);
                    }}
                    onDragLeave={() => setDragHoverLane((c) => (c === laneId ? null : c))}
                    onDrop={(e) => void handleTrackDrop("O1", e, layerIdx)}
                    className={`flex-1 relative h-9 rounded-xl bg-foreground/[0.04] dark:bg-black/40 border transition-colors overflow-hidden ${
                      dragHoverLane === laneId
                        ? "border-nebula bg-nebula/18"
                        : "border-foreground/10"
                    }`}
                  >
                    {laneOverlays.length === 0 ? (
                      <span className="text-[10px] font-mono text-foreground/35 px-2.5 leading-9 block truncate pointer-events-none">
                        Drop video, image, sticker, or V1 clip here (starts at drop or 00:00)
                      </span>
                    ) : (
                      laneOverlays.map((ov) => {
                        const leftPx = Math.max(0, ov.startSec * pxPerSec);
                        const widthPx = Math.max(28, (ov.endSec - ov.startSec) * pxPerSec);
                        const active = ov.id === selectedOverlayId;
                        const canPromote = ov.kind === "video" || ov.kind === "image";

                        return (
                          <div
                            key={ov.id}
                            style={{
                              left: `${leftPx}px`,
                              width: `${widthPx}px`,
                            }}
                            onPointerDown={(e) => {
                              onSelectOverlay(ov.id);
                              beginBlockDrag(
                                e,
                                "overlay",
                                ov.id,
                                "move",
                                ov.startSec,
                                ov.endSec,
                                {
                                  allowV1Promote: canPromote,
                                  origTrimStart: ov.trimStartSec ?? 0,
                                  sourceDuration: ov.sourceDurationSec ?? ov.endSec,
                                  overlayKind: ov.kind,
                                }
                              );
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              onSelectOverlay(ov.id);
                              setContextMenu({
                                kind: "overlay",
                                overlay: ov,
                                x: Math.min(window.innerWidth - 200, e.clientX),
                                y: Math.min(window.innerHeight - 200, e.clientY),
                              });
                            }}
                            className={`absolute top-1 bottom-1 rounded-lg px-3.5 text-[10px] font-mono border flex items-center justify-center select-none cursor-grab active:cursor-grabbing overflow-visible touch-none ${
                              active
                                ? "bg-nebula/32 border-nebula text-white font-semibold z-10 shadow-sm"
                                : "bg-nebula/15 border-nebula/35 text-nebula-300"
                            }`}
                          >
                            <div
                              onPointerDown={(e) =>
                                beginBlockDrag(e, "overlay", ov.id, "left", ov.startSec, ov.endSec, {
                                  origTrimStart: ov.trimStartSec ?? 0,
                                  sourceDuration: ov.sourceDurationSec ?? ov.endSec,
                                  overlayKind: ov.kind,
                                })
                              }
                              title="Sweep left/right to crop or change start time"
                              className="absolute left-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-white/35 active:bg-white/50 flex items-center justify-center touch-none z-20 after:content-[''] after:absolute after:inset-y-0 after:-left-4 after:-right-2"
                            >
                              <span className="w-0.5 h-3.5 rounded-full bg-current/50 pointer-events-none" />
                            </div>
                            <span className="truncate px-1 pointer-events-none">
                              {ov.kind === "video" ? "🎥" : ov.emoji ?? "🖼"} {ov.name}
                            </span>
                            <div
                              onPointerDown={(e) =>
                                beginBlockDrag(e, "overlay", ov.id, "right", ov.startSec, ov.endSec, {
                                  origTrimStart: ov.trimStartSec ?? 0,
                                  sourceDuration: ov.sourceDurationSec ?? ov.endSec,
                                  overlayKind: ov.kind,
                                })
                              }
                              title="Sweep left/right to resize duration"
                              className="absolute right-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-white/35 active:bg-white/50 flex items-center justify-center touch-none z-20 after:content-[''] after:absolute after:inset-y-0 after:-right-4 after:-left-2"
                            >
                              <span className="w-0.5 h-3.5 rounded-full bg-current/50 pointer-events-none" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}

            {/* V1 MAIN VIDEO & PHOTO TRACK */}
            <div className="flex items-center gap-2">
              <span className="w-16 text-[10px] font-mono text-quantum flex items-center gap-1 shrink-0">
                <Film size={11} /> V1
              </span>
              <div
                data-drop-lane="V1"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragHoverLane("V1");
                }}
                onDragLeave={() => setDragHoverLane((c) => (c === "V1" ? null : c))}
                onDrop={(e) => void handleTrackDrop("V1", e, 0)}
                className={`flex-1 flex items-stretch min-h-14 rounded-xl bg-foreground/[0.04] dark:bg-black/40 py-1 border transition-colors overflow-hidden ${
                  dragHoverLane === "V1"
                    ? "border-quantum bg-quantum/14"
                    : "border-foreground/10"
                }`}
              >
                {items.length === 0 ? (
                  <div className="flex-1 flex items-center px-2 text-[10px] font-mono text-foreground/35">
                    Main Track V1 — drop clips or images here, or preview upper O1/T1 layers from 00:00
                  </div>
                ) : (
                  items.map(({ clip, span, start }) => {
                    const widthPx = Math.max(36, span * pxPerSec);
                    const active = clip.id === selectedClipId;
                    const badges = [
                      clip.reversed ? "REV" : "",
                      clip.speedCurve && clip.speedCurve.length >= 2 ? "RAMP" : "",
                      clip.keyframes && clip.keyframes.length > 0 ? "KF" : "",
                      clip.bgRemoval?.enabled ? "CUT" : "",
                      clip.mask && clip.mask.shape !== "none" ? "MASK" : "",
                      clip.filterPreset !== "none" ||
                      (clip.lutPreset && clip.lutPreset !== "none") ||
                      (clip.visualEffect && clip.visualEffect !== "none")
                        ? "FX"
                        : "",
                    ].filter(Boolean);

                    return (
                      <div
                        key={clip.id}
                        data-v1-clip-id={clip.id}
                        onPointerDown={(e) => {
                          if (e.button !== 0 && e.pointerType === "mouse") return;
                          onSelectClip(clip.id, start);
                          beginBlockDrag(e, "clip", clip.id, "move", start, start + span, {
                            origTrimStart: clip.trimStartSec,
                            origTrimEnd: clip.trimEndSec,
                            origDur: clip.durationSec,
                            sourceDuration: Math.max(clip.durationSec, clip.trimEndSec),
                            speed: clip.speed || 1,
                            clipKind: clip.kind,
                          });
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          onSelectClip(clip.id, start);
                          setContextMenu({
                            kind: "clip",
                            clip,
                            startSec: start,
                            x: Math.min(window.innerWidth - 200, e.clientX),
                            y: Math.min(window.innerHeight - 300, e.clientY),
                          });
                        }}
                        style={{ width: `${widthPx}px`, flexShrink: 0 }}
                        className={`relative px-3.5 py-1.5 rounded-lg text-left text-[11px] border transition-colors select-none cursor-grab active:cursor-grabbing flex flex-col justify-between gap-0.5 overflow-visible touch-none ${
                          dragHoverV1Id === clip.id
                            ? "ring-2 ring-quantum bg-quantum/25 border-quantum"
                            : active
                            ? "bg-quantum/22 border-quantum text-quantum font-semibold"
                            : clip.kind === "image"
                            ? "bg-amber-500/12 border-amber-500/30 text-amber-500"
                            : "bg-quantum/10 border-quantum/25 text-foreground/85 hover:border-quantum/50"
                        }`}
                      >
                        <div
                          onPointerDown={(e) =>
                            beginBlockDrag(e, "clip", clip.id, "left", start, start + span, {
                              origTrimStart: clip.trimStartSec,
                              origTrimEnd: clip.trimEndSec,
                              origDur: clip.durationSec,
                              sourceDuration: Math.max(clip.durationSec, clip.trimEndSec),
                              speed: clip.speed || 1,
                              clipKind: clip.kind,
                            })
                          }
                          title={
                            clip.kind === "image"
                              ? "Sweep left/right to resize image duration"
                              : "Sweep left/right to crop video start"
                          }
                          className="absolute left-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-quantum/35 active:bg-quantum/55 flex items-center justify-center touch-none z-20 after:content-[''] after:absolute after:inset-y-0 after:-left-4 after:-right-2"
                        >
                          <span className="w-0.5 h-4 rounded-full bg-current/55 pointer-events-none" />
                        </div>

                        <div className="flex items-center justify-between gap-1 w-full truncate pointer-events-none">
                          <span className="truncate">
                            {clip.kind === "image" ? "🖼 " : "🎬 "}
                            {clip.name}
                          </span>
                          <span className="text-[9px] font-mono opacity-80 shrink-0">
                            {span.toFixed(1)}s
                          </span>
                        </div>
                        {badges.length > 0 && (
                          <div className="flex flex-wrap gap-0.5 pointer-events-none">
                            {badges.map((b) => (
                              <span
                                key={b}
                                className="text-[8px] font-mono px-1 rounded bg-black/30 text-white/90"
                              >
                                {b}
                              </span>
                            ))}
                          </div>
                        )}

                        <div
                          onPointerDown={(e) =>
                            beginBlockDrag(e, "clip", clip.id, "right", start, start + span, {
                              origTrimStart: clip.trimStartSec,
                              origTrimEnd: clip.trimEndSec,
                              origDur: clip.durationSec,
                              sourceDuration: Math.max(clip.durationSec, clip.trimEndSec),
                              speed: clip.speed || 1,
                              clipKind: clip.kind,
                            })
                          }
                          title={
                            clip.kind === "image"
                              ? "Sweep left/right to resize image duration"
                              : "Sweep left/right to crop video end"
                          }
                          className="absolute right-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-quantum/35 active:bg-quantum/55 flex items-center justify-center touch-none z-20 after:content-[''] after:absolute after:inset-y-0 after:-right-4 after:-left-2"
                        >
                          <span className="w-0.5 h-4 rounded-full bg-current/55 pointer-events-none" />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* DYNAMIC TEXT / AUTO CAPTIONS LAYERS (T1..Tn) */}
            {textLayerIndices.map((layerIdx) => {
              const laneId = `T:${layerIdx}`;
              const laneTitles = titles
                .map((t, globalIdx) => ({ t, globalIdx }))
                .filter(({ t }) => (t.layer ?? 0) === layerIdx);
              const isExtraRemovable =
                layerIdx > 0 && layerIdx === effectiveTextCount - 1 && laneTitles.length === 0;

              return (
                <div key={laneId} className="flex items-center gap-2">
                  <div className="w-16 flex items-center justify-between pr-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (layerIdx === 0 && onToggleTrackState) {
                          onToggleTrackState("T1");
                        } else {
                          onToggleTextLayerHidden?.(layerIdx);
                        }
                      }}
                      className={`text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                        (layerIdx === 0 ? trackHidden.T1 : hiddenTextLayers.includes(layerIdx))
                          ? "text-foreground/35"
                          : "text-amber-500"
                      }`}
                      title={`Show / Hide Layer T${layerIdx + 1}`}
                    >
                      <Type size={10} /> T{layerIdx + 1}
                      {(layerIdx === 0 ? trackHidden.T1 : hiddenTextLayers.includes(layerIdx)) ? (
                        <EyeOff size={10} />
                      ) : (
                        <Eye size={10} />
                      )}
                    </button>
                    {isExtraRemovable && onRemoveTextLayer && (
                      <button
                        type="button"
                        onClick={onRemoveTextLayer}
                        className="p-0.5 text-foreground/45 hover:text-crimson cursor-pointer"
                        title={`Remove empty layer T${layerIdx + 1}`}
                      >
                        <Minus size={10} />
                      </button>
                    )}
                  </div>

                  <div
                    data-drop-lane={laneId}
                    className={`flex-1 relative h-9 rounded-xl bg-foreground/[0.04] dark:bg-black/40 border transition-colors overflow-hidden flex items-center ${
                      dragHoverLane === laneId
                        ? "border-amber-400 bg-amber-500/15"
                        : "border-foreground/10"
                    }`}
                  >
                    {laneTitles.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => onQuickAddTitle(layerIdx)}
                        className="text-[10px] font-mono text-foreground/40 hover:text-amber-400 px-2.5 cursor-pointer truncate"
                      >
                        + Click to add text / caption on T{layerIdx + 1}
                      </button>
                    ) : (
                      laneTitles.map(({ t, globalIdx }) => {
                        const leftPx = Math.max(0, t.startSec * pxPerSec);
                        const widthPx = Math.max(28, (t.endSec - t.startSec) * pxPerSec);
                        const active = globalIdx === selectedTitleIdx;
                        return (
                          <div
                            key={t.id ?? `${t.text}-${globalIdx}`}
                            style={{
                              left: `${leftPx}px`,
                              width: `${widthPx}px`,
                            }}
                            onPointerDown={(e) => {
                              onSelectTitle(globalIdx);
                              beginBlockDrag(
                                e,
                                "title",
                                String(globalIdx),
                                "move",
                                t.startSec,
                                t.endSec
                              );
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              onSelectTitle(globalIdx);
                              setContextMenu({
                                kind: "title",
                                idx: globalIdx,
                                title: t,
                                x: Math.min(window.innerWidth - 200, e.clientX),
                                y: Math.min(window.innerHeight - 180, e.clientY),
                              });
                            }}
                            className={`absolute top-1 bottom-1 rounded-lg px-3.5 text-[10px] font-mono border flex items-center justify-center select-none cursor-grab active:cursor-grabbing overflow-visible touch-none ${
                              active
                                ? "bg-amber-500/32 border-amber-400 text-amber-100 font-semibold z-10 shadow-sm"
                                : "bg-amber-500/15 border-amber-500/35 text-amber-400"
                            }`}
                          >
                            <div
                              onPointerDown={(e) =>
                                beginBlockDrag(
                                  e,
                                  "title",
                                  String(globalIdx),
                                  "left",
                                  t.startSec,
                                  t.endSec
                                )
                              }
                              title="Sweep left/right to trim start"
                              className="absolute left-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-white/35 active:bg-white/50 flex items-center justify-center touch-none z-20 after:content-[''] after:absolute after:inset-y-0 after:-left-4 after:-right-2"
                            >
                              <span className="w-0.5 h-3.5 rounded-full bg-current/50 pointer-events-none" />
                            </div>
                            <span className="truncate px-1 pointer-events-none">{t.text}</span>
                            <div
                              onPointerDown={(e) =>
                                beginBlockDrag(
                                  e,
                                  "title",
                                  String(globalIdx),
                                  "right",
                                  t.startSec,
                                  t.endSec
                                )
                              }
                              title="Sweep left/right to resize end"
                              className="absolute right-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-white/35 active:bg-white/50 flex items-center justify-center touch-none z-20 after:content-[''] after:absolute after:inset-y-0 after:-right-4 after:-left-2"
                            >
                              <span className="w-0.5 h-3.5 rounded-full bg-current/50 pointer-events-none" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}

            {/* DYNAMIC AUDIO LAYERS (A1..An) */}
            {audioLayerIndices.map((laneIdx) => {
              const laneId = `A:${laneIdx}`;
              const laneAudio = audioTracks.filter((a) => (a.lane ?? 0) === laneIdx);
              const isExtraRemovable =
                laneIdx > 0 && laneIdx === effectiveAudioCount - 1 && laneAudio.length === 0;

              return (
                <div key={laneId} className="flex items-center gap-2">
                  <div className="w-16 flex items-center justify-between pr-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (laneIdx === 0 && onToggleTrackState) {
                          onToggleTrackState("A1Muted");
                        } else {
                          onToggleAudioLayerMuted?.(laneIdx);
                        }
                      }}
                      className={`text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                        (laneIdx === 0 ? trackHidden.A1Muted : mutedAudioLayers.includes(laneIdx))
                          ? "text-crimson"
                          : "text-olive-500"
                      }`}
                      title={`Mute / Unmute Layer A${laneIdx + 1}`}
                    >
                      {(laneIdx === 0 ? trackHidden.A1Muted : mutedAudioLayers.includes(laneIdx)) ? (
                        <VolumeX size={10} />
                      ) : (
                        <Volume2 size={10} />
                      )}{" "}
                      A{laneIdx + 1}
                    </button>
                    {isExtraRemovable && onRemoveAudioLayer && (
                      <button
                        type="button"
                        onClick={onRemoveAudioLayer}
                        className="p-0.5 text-foreground/45 hover:text-crimson cursor-pointer"
                        title={`Remove empty track A${laneIdx + 1}`}
                      >
                        <Minus size={10} />
                      </button>
                    )}
                  </div>

                  <div
                    data-drop-lane={laneId}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragHoverLane(laneId);
                    }}
                    onDragLeave={() => setDragHoverLane((c) => (c === laneId ? null : c))}
                    onDrop={(e) => void handleTrackDrop("A1", e, laneIdx)}
                    className={`flex-1 relative min-h-10 rounded-xl bg-foreground/[0.04] dark:bg-black/40 p-1 border transition-colors ${
                      dragHoverLane === laneId
                        ? "border-olive bg-olive/18"
                        : "border-foreground/10"
                    }`}
                  >
                    {laneAudio.length === 0 ? (
                      <div className="flex items-center justify-between px-2 h-7">
                        <span className="text-[10px] font-mono text-foreground/40 truncate">
                          Drop music, SFX, or voiceover to A{laneIdx + 1}
                        </span>
                        <label className="text-[10px] font-mono text-olive-500 hover:underline cursor-pointer shrink-0 flex items-center gap-1">
                          <Plus size={11} /> Sound
                          <input
                            type="file"
                            accept="audio/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const fs = Array.from(e.target.files ?? []);
                              e.target.value = "";
                              if (fs.length) void onTriggerAddAudio(fs, laneIdx);
                            }}
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {laneAudio.map((a) => {
                          const leftPx = Math.max(0, a.startSec * pxPerSec);
                          const effEnd = a.startSec + a.durationSec / Math.max(0.5, a.speed ?? 1);
                          const widthPx = Math.max(36, (effEnd - a.startSec) * pxPerSec);
                          const active = a.id === selectedAudioId;

                          return (
                            <div key={a.id} className="relative h-8 w-full">
                              <div
                                style={{
                                  left: `${leftPx}px`,
                                  width: `${widthPx}px`,
                                }}
                                onPointerDown={(e) => {
                                  onSelectAudio(a.id);
                                  beginBlockDrag(e, "audio", a.id, "move", a.startSec, effEnd, {
                                    origTrimStart: a.trimStartSec,
                                    origDur: a.durationSec,
                                    sourceDuration: a.sourceDurationSec ?? a.trimStartSec + a.durationSec,
                                    speed: a.speed ?? 1,
                                    loop: a.loop,
                                  });
                                }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  onSelectAudio(a.id);
                                  setContextMenu({
                                    kind: "audio",
                                    track: a,
                                    x: Math.min(window.innerWidth - 200, e.clientX),
                                    y: Math.min(window.innerHeight - 180, e.clientY),
                                  });
                                }}
                                className={`absolute inset-y-0 rounded-lg px-3.5 text-[10px] font-mono border flex items-center justify-between gap-1 select-none cursor-grab active:cursor-grabbing overflow-visible touch-none ${
                                  active
                                    ? "bg-olive/28 border-olive text-olive-200 font-semibold z-10"
                                    : "bg-olive/14 border-olive/35 text-olive-500"
                                }`}
                              >
                                <div
                                  onPointerDown={(e) =>
                                    beginBlockDrag(e, "audio", a.id, "left", a.startSec, effEnd, {
                                      origTrimStart: a.trimStartSec,
                                      origDur: a.durationSec,
                                      sourceDuration:
                                        a.sourceDurationSec ?? a.trimStartSec + a.durationSec,
                                      speed: a.speed ?? 1,
                                      loop: a.loop,
                                    })
                                  }
                                  title="Sweep left/right to crop audio start"
                                  className="absolute left-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-white/35 active:bg-white/50 flex items-center justify-center z-20 touch-none after:content-[''] after:absolute after:inset-y-0 after:-left-4 after:-right-2"
                                >
                                  <span className="w-0.5 h-3.5 rounded-full bg-current/50 pointer-events-none" />
                                </div>

                                {/* Subtle waveform peaks */}
                                {showWaveforms && a.peaks && a.peaks.length > 0 && (
                                  <div className="absolute inset-0 flex items-center gap-[1px] px-1 opacity-25 pointer-events-none">
                                    {a.peaks.slice(0, 48).map((pk, pi) => (
                                      <span
                                        key={pi}
                                        style={{ height: `${Math.max(15, Math.round(pk * 100))}%` }}
                                        className="flex-1 bg-current rounded-full"
                                      />
                                    ))}
                                  </div>
                                )}

                                <span className="truncate relative z-10 pl-1">
                                  🎵 {a.name}
                                  {a.bpm ? ` · ${a.bpm}BPM` : ""}
                                </span>

                                <div className="flex items-center gap-1 relative z-20 shrink-0 pr-1">
                                  <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpdateAudio(a.id, { muted: !a.muted });
                                    }}
                                    className={`px-1 rounded text-[9px] border cursor-pointer ${
                                      a.muted
                                        ? "bg-crimson/25 border-crimson text-crimson"
                                        : "border-white/20 text-white/75"
                                    }`}
                                    title="Mute Track"
                                  >
                                    M
                                  </button>
                                  <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpdateAudio(a.id, { solo: !a.solo });
                                    }}
                                    className={`px-1 rounded text-[9px] border cursor-pointer ${
                                      a.solo
                                        ? "bg-amber-500/30 border-amber-400 text-amber-300"
                                        : "border-white/20 text-white/75"
                                    }`}
                                    title="Solo Track"
                                  >
                                    S
                                  </button>
                                </div>

                                <div
                                  onPointerDown={(e) =>
                                    beginBlockDrag(e, "audio", a.id, "right", a.startSec, effEnd, {
                                      origTrimStart: a.trimStartSec,
                                      origDur: a.durationSec,
                                      sourceDuration:
                                        a.sourceDurationSec ?? a.trimStartSec + a.durationSec,
                                      speed: a.speed ?? 1,
                                      loop: a.loop,
                                    })
                                  }
                                  title="Sweep left/right to crop audio end"
                                  className="absolute right-0 top-0 bottom-0 w-3.5 sm:w-2.5 cursor-ew-resize hover:bg-white/35 active:bg-white/50 flex items-center justify-center z-20 touch-none after:content-[''] after:absolute after:inset-y-0 after:-right-4 after:-left-2"
                                >
                                  <span className="w-0.5 h-3.5 rounded-full bg-current/50 pointer-events-none" />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Floating Sweep / Layer-Drag Readout Badge */}
      {dragBadge && (
        <div
          style={{
            left: Math.min(
              typeof window !== "undefined" ? window.innerWidth - 190 : dragBadge.x,
              Math.max(12, dragBadge.x - 60)
            ),
            top: Math.max(12, dragBadge.y - 46),
          }}
          className="fixed z-50 pointer-events-none px-2.5 py-1 rounded-lg bg-[#050817]/95 border border-quantum/60 shadow-xl text-[10px] font-mono text-white whitespace-nowrap"
        >
          <div className="font-semibold text-quantum">{dragBadge.label}</div>
          {dragBadge.sub && <div className="text-[9px] text-white/70">{dragBadge.sub}</div>}
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-52 rounded-xl bg-background/95 dark:bg-[#090f24]/95 backdrop-blur-md border border-quantum/35 shadow-2xl p-1.5 space-y-0.5 text-xs"
        >
          {contextMenu.kind === "clip" && (
            <>
              <div className="px-2 py-1 text-[10px] font-mono text-foreground/45 truncate border-b border-foreground/10">
                🎬 {contextMenu.clip.name}
              </div>
              <button
                type="button"
                onClick={() => {
                  onSplit();
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
              >
                <Scissors size={12} /> Split at Playhead
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicateClip?.(contextMenu.clip);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
              >
                <Copy size={12} /> Duplicate Clip
              </button>
              {onMoveClipToOverlayLayer && (
                <button
                  type="button"
                  onClick={() => {
                    onMoveClipToOverlayLayer(contextMenu.clip.id, 0, contextMenu.startSec);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-nebula/15 hover:text-nebula-300 flex items-center gap-2 cursor-pointer"
                >
                  <ArrowUp size={12} /> Move to Overlay Layer (O1)
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onFreezeFrame();
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
              >
                <Snowflake size={12} /> Freeze Frame Here
              </button>
              {contextMenu.clip.kind === "video" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onReverseClip?.(contextMenu.clip);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
                  >
                    ⏪ Reverse Clip
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExtractClipAudio?.(contextMenu.clip);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
                  >
                    🔊 Extract Audio to A1
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onCopyClipStyle?.();
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
              >
                <Copy size={12} /> Copy Color &amp; FX Style
              </button>
              {copiedStyleAvailable && (
                <button
                  type="button"
                  onClick={() => {
                    onPasteClipStyle?.();
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
                >
                  <ClipboardPaste size={12} /> Paste Color &amp; FX Style
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onDeleteClip?.(contextMenu.clip.id);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-crimson/15 text-crimson flex items-center gap-2 cursor-pointer"
              >
                <Trash2 size={12} /> Remove Clip
              </button>
            </>
          )}

          {contextMenu.kind === "overlay" && (
            <>
              <div className="px-2 py-1 text-[10px] font-mono text-foreground/45 truncate border-b border-foreground/10">
                O{(contextMenu.overlay.layer ?? 0) + 1} · {contextMenu.overlay.name}
              </div>
              <button
                type="button"
                onClick={() => {
                  const span = Math.max(0.25, contextMenu.overlay.endSec - contextMenu.overlay.startSec);
                  onUpdateOverlay(contextMenu.overlay.id, { startSec: 0, endSec: Number(span.toFixed(2)) });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
              >
                ⏮ Snap Start to 00:00
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateOverlay(contextMenu.overlay.id, {
                    layer: Math.min(9, (contextMenu.overlay.layer ?? 0) + 1),
                  });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-nebula/15 hover:text-nebula-300 flex items-center gap-2 cursor-pointer"
              >
                <ArrowUp size={12} /> Move Up One Layer
              </button>
              {(contextMenu.overlay.layer ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateOverlay(contextMenu.overlay.id, {
                      layer: Math.max(0, (contextMenu.overlay.layer ?? 0) - 1),
                    });
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-nebula/15 hover:text-nebula-300 flex items-center gap-2 cursor-pointer"
                >
                  <ArrowDown size={12} /> Move Down One Layer
                </button>
              )}
              {(contextMenu.overlay.kind === "video" || contextMenu.overlay.kind === "image") &&
                onPromoteOverlayToV1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onPromoteOverlayToV1(contextMenu.overlay.id);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 hover:text-quantum flex items-center gap-2 cursor-pointer"
                  >
                    <Film size={12} /> Move to Main Track (V1)
                  </button>
                )}
              <button
                type="button"
                onClick={() => {
                  onDeleteOverlay?.(contextMenu.overlay.id);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-crimson/15 text-crimson flex items-center gap-2 cursor-pointer"
              >
                <Trash2 size={12} /> Remove Overlay
              </button>
            </>
          )}

          {contextMenu.kind === "title" && (
            <>
              <div className="px-2 py-1 text-[10px] font-mono text-foreground/45 truncate border-b border-foreground/10">
                T{(contextMenu.title.layer ?? 0) + 1} · {contextMenu.title.text}
              </div>
              <button
                type="button"
                onClick={() => {
                  const span = Math.max(0.25, contextMenu.title.endSec - contextMenu.title.startSec);
                  onUpdateTitle(contextMenu.idx, { startSec: 0, endSec: Number(span.toFixed(2)) });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-500/15 hover:text-amber-400 flex items-center gap-2 cursor-pointer"
              >
                ⏮ Snap Start to 00:00
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateTitle(contextMenu.idx, {
                    layer: Math.min(9, (contextMenu.title.layer ?? 0) + 1),
                  });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-500/15 hover:text-amber-400 flex items-center gap-2 cursor-pointer"
              >
                <ArrowUp size={12} /> Move Up Text Layer
              </button>
              {(contextMenu.title.layer ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateTitle(contextMenu.idx, {
                      layer: Math.max(0, (contextMenu.title.layer ?? 0) - 1),
                    });
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-500/15 hover:text-amber-400 flex items-center gap-2 cursor-pointer"
                >
                  <ArrowDown size={12} /> Move Down Text Layer
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onDeleteTitle?.(contextMenu.idx);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-crimson/15 text-crimson flex items-center gap-2 cursor-pointer"
              >
                <Trash2 size={12} /> Remove Title
              </button>
            </>
          )}

          {contextMenu.kind === "audio" && (
            <>
              <div className="px-2 py-1 text-[10px] font-mono text-foreground/45 truncate border-b border-foreground/10">
                A{(contextMenu.track.lane ?? 0) + 1} · {contextMenu.track.name}
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateAudio(contextMenu.track.id, { startSec: 0 });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-olive/15 hover:text-olive-400 flex items-center gap-2 cursor-pointer"
              >
                ⏮ Snap Start to 00:00
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateAudio(contextMenu.track.id, {
                    lane: Math.min(9, (contextMenu.track.lane ?? 0) + 1),
                  });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-olive/15 hover:text-olive-400 flex items-center gap-2 cursor-pointer"
              >
                <ArrowUp size={12} /> Move to Next Audio Layer
              </button>
              {(contextMenu.track.lane ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateAudio(contextMenu.track.id, {
                      lane: Math.max(0, (contextMenu.track.lane ?? 0) - 1),
                    });
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-olive/15 hover:text-olive-400 flex items-center gap-2 cursor-pointer"
                >
                  <ArrowDown size={12} /> Move to Prev Audio Layer
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onUpdateAudio(contextMenu.track.id, { muted: !contextMenu.track.muted });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 flex items-center gap-2 cursor-pointer"
              >
                {contextMenu.track.muted ? "Unmute Audio" : "Mute Audio"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateAudio(contextMenu.track.id, { solo: !contextMenu.track.solo });
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-quantum/15 flex items-center gap-2 cursor-pointer"
              >
                {contextMenu.track.solo ? "Unsolo Track" : "Solo Track"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteAudio?.(contextMenu.track.id);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-crimson/15 text-crimson flex items-center gap-2 cursor-pointer"
              >
                <Trash2 size={12} /> Delete Sound
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
