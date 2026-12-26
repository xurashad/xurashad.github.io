"use client";

import {
  useState,
  useRef,
  useMemo,
  useCallback,
  useEffect,
  useSyncExternalStore,
  type SetStateAction,
  type Dispatch,
} from "react";
import { useTheme } from "next-themes";
import { ZoomIn, ZoomOut, Maximize2, Hand, MousePointer2 } from "lucide-react";
import { ParticleLine } from "./ParticleLine";
import {
  CANVAS_W,
  CANVAS_H,
  GRID_SPACING,
  HANDLE_RADIUS,
  VERTEX_RADIUS,
  SNAP_RADIUS,
  BEND_SNAP_VALUE,
} from "../lib/constants";
import { checkAllVertices } from "../lib/conservation";
import type {
  DiagramState,
  Selection,
  DraggingObject,
  DragPayload,
  Vertex,
} from "../lib/types";

interface Props {
  state: DiagramState;
  selection: Selection;
  onStateChange: (s: DiagramState) => void;
  onCommitState?: (s: DiagramState) => void;
  onSelectionChange: Dispatch<SetStateAction<Selection>>;
  onDrop: (payload: DragPayload, pos: { x: number; y: number }) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  showGrid?: boolean;
  snapToGrid?: boolean;
  showMomentum?: boolean;
  showConservation?: boolean;
  zoom?: number;
  onZoomChange?: (z: number) => void;
  fitSignal?: number;
}

const EMPTY_SEL = (): Selection => ({
  vertices: new Set(),
  particles: new Set(),
  textLabels: new Set(),
  ellipses: new Set(),
  rectangles: new Set(),
});

const emptySubscribe = () => () => {};

const MIN_ZOOM = 0.45;
const MAX_ZOOM = 3.2;

export function DiagramCanvas({
  state,
  selection,
  onStateChange,
  onCommitState,
  onSelectionChange,
  onDrop,
  svgRef,
  showGrid = true,
  snapToGrid = true,
  showMomentum = false,
  showConservation = true,
  zoom: externalZoom,
  onZoomChange,
  fitSignal = 0,
}: Props) {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isDark = !mounted || resolvedTheme === "dark";

  // Viewport state in diagram coordinates
  const [internalZoom, setInternalZoom] = useState(1);
  const zoom = externalZoom ?? internalZoom;
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [interactionMode, setInteractionMode] = useState<"select" | "pan">("select");

  const setZoomClamped = useCallback(
    (next: number | ((z: number) => number)) => {
      const val = typeof next === "function" ? next(zoom) : next;
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(val * 100) / 100));
      if (onZoomChange) onZoomChange(clamped);
      else setInternalZoom(clamped);
    },
    [zoom, onZoomChange]
  );

  // Fit diagram contents nicely into view
  const handleFitView = useCallback(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    state.vertices.forEach((v) => {
      minX = Math.min(minX, v.x - 40);
      minY = Math.min(minY, v.y - 40);
      maxX = Math.max(maxX, v.x + 40);
      maxY = Math.max(maxY, v.y + 40);
    });
    state.particles.forEach((p) => {
      const pad = Math.abs(p.bend) + 40;
      minX = Math.min(minX, p.startX - pad, p.endX - pad);
      minY = Math.min(minY, p.startY - pad, p.endY - pad);
      maxX = Math.max(maxX, p.startX + pad, p.endX + pad);
      maxY = Math.max(maxY, p.startY + pad, p.endY + pad);
    });
    state.textLabels.forEach((t) => {
      minX = Math.min(minX, t.x - 80);
      minY = Math.min(minY, t.y - 30);
      maxX = Math.max(maxX, t.x + 80);
      maxY = Math.max(maxY, t.y + 30);
    });
    state.ellipses.forEach((e) => {
      minX = Math.min(minX, e.x - e.rx - 20);
      minY = Math.min(minY, e.y - e.ry - 20);
      maxX = Math.max(maxX, e.x + e.rx + 20);
      maxY = Math.max(maxY, e.y + e.ry + 20);
    });
    state.rectangles.forEach((r) => {
      minX = Math.min(minX, r.x - r.width / 2 - 20);
      minY = Math.min(minY, r.y - r.height / 2 - 20);
      maxX = Math.max(maxX, r.x + r.width / 2 + 20);
      maxY = Math.max(maxY, r.y + r.height / 2 + 20);
    });

    if (!isFinite(minX) || !isFinite(minY)) {
      setPan({ x: 0, y: 0 });
      setZoomClamped(1);
      return;
    }

    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(150, maxY - minY);
    const fitZ = Math.min(CANVAS_W / (bw * 1.15), CANVAS_H / (bh * 1.15));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    setZoomClamped(Math.max(0.6, Math.min(1.6, fitZ)));
    setPan({ x: cx - CANVAS_W / 2, y: cy - CANVAS_H / 2 });
  }, [state, setZoomClamped]);

  // Fit on external signal (e.g. loading a preset)
  const prevFitSignalRef = useRef(fitSignal);
  useEffect(() => {
    if (fitSignal !== prevFitSignalRef.current) {
      prevFitSignalRef.current = fitSignal;
      const t = requestAnimationFrame(() => handleFitView());
      return () => cancelAnimationFrame(t);
    }
  }, [fitSignal, handleFitView]);

  const viewW = CANVAS_W / zoom;
  const viewH = CANVAS_H / zoom;
  const viewX = CANVAS_W / 2 + pan.x - viewW / 2;
  const viewY = CANVAS_H / 2 + pan.y - viewH / 2;

  const [dragging, setDragging] = useState<DraggingObject | null>(null);
  const [editingLabel, setEditingLabel] = useState<{ id: number; text: string } | null>(null);
  const [snapPos, setSnapPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverVertexId, setHoverVertexId] = useState<number | null>(null);
  const [hoveredBadgeId, setHoveredBadgeId] = useState<number | null>(null);
  const [selBox, setSelBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Conservation checker map
  const vertexChecks = useMemo(
    () => (showConservation ? checkAllVertices(state) : new Map()),
    [state, showConservation]
  );

  // Active pointers map for 2-finger pinch-zoom
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    initDist: number;
    initZoom: number;
    initPan: { x: number; y: number };
    initMidClient: { x: number; y: number };
  } | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    initPan: { x: number; y: number };
    moved: boolean;
  } | null>(null);

  const dirtyRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    mousePos: { x: number; y: number };
    initState: DiagramState;
    sel: Selection;
    shiftKey: boolean;
  } | null>(null);

  // Coordinate helper: translates client screen coords into SVG diagram coordinates
  const svgCoords = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const ctm = svg.getScreenCTM();
      return ctm ? pt.matrixTransform(ctm.inverse()) : { x: 0, y: 0 };
    },
    [svgRef]
  );

  const snap = (v: number) =>
    snapToGrid ? Math.round(v / GRID_SPACING) * GRID_SPACING : Math.round(v);

  // Wheel zoom (centered smoothly on pointer)
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const before = svgCoords(e);
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
      if (Math.abs(nextZoom - zoom) < 1e-4) return;

      const scaleRatio = zoom / nextZoom;
      const nextPanX = before.x - (before.x - (CANVAS_W / 2 + pan.x)) * scaleRatio - CANVAS_W / 2;
      const nextPanY = before.y - (before.y - (CANVAS_H / 2 + pan.y)) * scaleRatio - CANVAS_H / 2;

      setZoomClamped(nextZoom);
      setPan({ x: nextPanX, y: nextPanY });
    },
    [svgCoords, zoom, pan, setZoomClamped]
  );

  // Drop from Palette
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    const c = svgCoords(e);
    setSnapPos({ x: snap(c.x), y: snap(c.y) });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setSnapPos(null);
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as DragPayload;
      const c = svgCoords(e);
      onDrop(payload, { x: snap(c.x), y: snap(c.y) });
      onSelectionChange(EMPTY_SEL());
    } catch {
      // ignore
    }
  };

  // Start pinch if 2 pointers are active
  const maybeStartPinch = (e: React.PointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = {
        initDist: Math.max(10, dist),
        initZoom: zoom,
        initPan: { ...pan },
        initMidClient: {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        },
      };
      // Cancel any single-pointer drag or marquee
      setDragging(null);
      setSelBox(null);
      dragRef.current = null;
      panDragRef.current = null;
      return true;
    }
    return false;
  };

  // Background pointer down (pan on touch/pan mode/middle-click, marquee on mouse select mode)
  const handleBgPointerDown = (e: React.PointerEvent) => {
    const isBgTarget =
      e.target === svgRef.current ||
      (e.target as Element).getAttribute?.("data-bg") === "true";

    if (maybeStartPinch(e)) return;
    if (!isBgTarget) return;

    setEditingLabel(null);
    setHoveredBadgeId(null);

    const shouldPan =
      e.button === 1 ||
      interactionMode === "pan" ||
      (e.pointerType === "touch" && interactionMode === "select");

    if (shouldPan) {
      panDragRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        initPan: { ...pan },
        moved: false,
      };
      setDragging({ type: "pan" });
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }

    const pos = svgCoords(e);
    setSelBox({ x: pos.x, y: pos.y, w: 0, h: 0 });
    dirtyRef.current = false;
    dragRef.current = {
      pointerId: e.pointerId,
      mousePos: pos,
      initState: state,
      sel: selection,
      shiftKey: e.shiftKey,
    };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  // Item pointer down
  const handleItemPointerDown = (
    e: React.PointerEvent,
    itemType: string,
    id: number,
    explicitHandle?: DraggingObject["type"]
  ) => {
    e.stopPropagation();
    if (maybeStartPinch(e)) return;
    if (interactionMode === "pan") {
      panDragRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        initPan: { ...pan },
        moved: false,
      };
      setDragging({ type: "pan" });
      svgRef.current?.setPointerCapture?.(e.pointerId);
      return;
    }

    if (editingLabel?.id === id && itemType === "text") return;
    setEditingLabel(null);

    const isSelected =
      (itemType === "vertex" && selection.vertices.has(id)) ||
      (itemType === "particle" && selection.particles.has(id)) ||
      (itemType === "text" && selection.textLabels.has(id)) ||
      (itemType === "ellipse" && selection.ellipses.has(id)) ||
      (itemType === "rectangle" && selection.rectangles.has(id));

    if (itemType === "vertex") {
      setHoveredBadgeId(id);
    }

    let curSel = selection;

    if (e.shiftKey && !explicitHandle) {
      const ns: Selection = {
        vertices: new Set(selection.vertices),
        particles: new Set(selection.particles),
        textLabels: new Set(selection.textLabels),
        ellipses: new Set(selection.ellipses),
        rectangles: new Set(selection.rectangles),
      };

      if (itemType === "vertex") {
        if (isSelected) ns.vertices.delete(id);
        else ns.vertices.add(id);
      } else if (itemType === "particle") {
        if (isSelected) ns.particles.delete(id);
        else ns.particles.add(id);
      } else if (itemType === "text") {
        if (isSelected) ns.textLabels.delete(id);
        else ns.textLabels.add(id);
      } else if (itemType === "ellipse") {
        if (isSelected) ns.ellipses.delete(id);
        else ns.ellipses.add(id);
      } else if (itemType === "rectangle") {
        if (isSelected) ns.rectangles.delete(id);
        else ns.rectangles.add(id);
      }

      onSelectionChange(ns);
      curSel = ns;
    } else {
      const handle = explicitHandle ?? ((e.target as HTMLElement).dataset?.handle as DraggingObject["type"] | undefined);
      if (itemType === "particle" && handle) {
        const ns = EMPTY_SEL();
        ns.particles.add(id);
        onSelectionChange(ns);
        dirtyRef.current = false;
        setDragging({ type: handle, id });
        dragRef.current = {
          pointerId: e.pointerId,
          mousePos: svgCoords(e),
          initState: structuredClone(state),
          sel: ns,
          shiftKey: e.shiftKey,
        };
        (e.target as Element).setPointerCapture?.(e.pointerId);
        return;
      }
      if (!isSelected) {
        const ns = EMPTY_SEL();
        if (itemType === "vertex") ns.vertices.add(id);
        else if (itemType === "particle") ns.particles.add(id);
        else if (itemType === "text") ns.textLabels.add(id);
        else if (itemType === "ellipse") ns.ellipses.add(id);
        else if (itemType === "rectangle") ns.rectangles.add(id);
        onSelectionChange(ns);
        curSel = ns;
      }
    }

    dirtyRef.current = false;
    setDragging({ type: "selection" });
    dragRef.current = {
      pointerId: e.pointerId,
      mousePos: svgCoords(e),
      initState: structuredClone(state),
      sel: curSel,
      shiftKey: e.shiftKey,
    };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  // Resize handle pointer down
  const handleResizePointerDown = (
    e: React.PointerEvent,
    kind: "ellipse" | "rectangle",
    id: number,
    handle: string
  ) => {
    e.stopPropagation();
    if (maybeStartPinch(e)) return;
    dirtyRef.current = false;
    setDragging(
      kind === "ellipse"
        ? { type: "resize-ellipse", id, handle }
        : { type: "resize-rectangle", id, corner: handle }
    );
    dragRef.current = {
      pointerId: e.pointerId,
      mousePos: svgCoords(e),
      initState: structuredClone(state),
      sel: selection,
      shiftKey: e.shiftKey,
    };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  // Pointer move
  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // 2-finger pinch zoom & pan
    if (pointersRef.current.size === 2 && pinchRef.current && svgRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const scale = dist / pinchRef.current.initDist;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchRef.current.initZoom * scale));
      const rect = svgRef.current.getBoundingClientRect();
      const pxPerUnit = Math.min(rect.width / (CANVAS_W / nextZoom), rect.height / (CANVAS_H / nextZoom));
      const dxClient = midX - pinchRef.current.initMidClient.x;
      const dyClient = midY - pinchRef.current.initMidClient.y;

      setZoomClamped(nextZoom);
      setPan({
        x: pinchRef.current.initPan.x - dxClient / Math.max(0.1, pxPerUnit),
        y: pinchRef.current.initPan.y - dyClient / Math.max(0.1, pxPerUnit),
      });
      return;
    }

    // 1-finger / pan-mode pan
    if (panDragRef.current && dragging?.type === "pan" && svgRef.current) {
      const dxClient = e.clientX - panDragRef.current.startClientX;
      const dyClient = e.clientY - panDragRef.current.startClientY;
      if (Math.hypot(dxClient, dyClient) > 3) {
        panDragRef.current.moved = true;
      }
      const rect = svgRef.current.getBoundingClientRect();
      const pxPerUnit = Math.min(rect.width / viewW, rect.height / viewH);
      setPan({
        x: panDragRef.current.initPan.x - dxClient / Math.max(0.1, pxPerUnit),
        y: panDragRef.current.initPan.y - dyClient / Math.max(0.1, pxPerUnit),
      });
      return;
    }

    const { x, y } = svgCoords(e);
    const sx = snap(x);
    const sy = snap(y);

    // Rubberband marquee selection
    if (selBox && !dragging) {
      setSelBox({ x: selBox.x, y: selBox.y, w: x - selBox.x, h: y - selBox.y });
      return;
    }
    if (!dragging) return;

    const { vertices, particles } = state;

    if (dragging.type === "selection") {
      if (!dragRef.current) return;
      const { mousePos, initState, sel: dragSel } = dragRef.current;
      const dx = x - mousePos.x;
      const dy = y - mousePos.y;
      const sdx = snap(dx);
      const sdy = snap(dy);
      if (sdx === 0 && sdy === 0 && !dirtyRef.current) return;
      dirtyRef.current = true;

      const newV = initState.vertices.map((v) =>
        dragSel.vertices.has(v.id) ? { ...v, x: v.x + sdx, y: v.y + sdy } : v
      );

      const newP = initState.particles.map((p) => {
        if (dragSel.particles.has(p.id)) {
          const np = {
            ...p,
            startX: p.startX + sdx,
            startY: p.startY + sdy,
            endX: p.endX + sdx,
            endY: p.endY + sdy,
          };
          if (p.startVertex && !dragSel.vertices.has(p.startVertex)) np.startVertex = null;
          if (p.endVertex && !dragSel.vertices.has(p.endVertex)) np.endVertex = null;
          return np;
        }
        const np = { ...p };
        if (p.startVertex && dragSel.vertices.has(p.startVertex)) {
          const v = newV.find((vv) => vv.id === p.startVertex);
          if (v) {
            np.startX = v.x;
            np.startY = v.y;
          }
        }
        if (p.endVertex && dragSel.vertices.has(p.endVertex)) {
          const v = newV.find((vv) => vv.id === p.endVertex);
          if (v) {
            np.endX = v.x;
            np.endY = v.y;
          }
        }
        return np;
      });

      const newT = initState.textLabels.map((l) =>
        dragSel.textLabels.has(l.id) ? { ...l, x: l.x + sdx, y: l.y + sdy } : l
      );
      const newEl = initState.ellipses.map((el) =>
        dragSel.ellipses.has(el.id) ? { ...el, x: el.x + sdx, y: el.y + sdy } : el
      );
      const newR = initState.rectangles.map((r) =>
        dragSel.rectangles.has(r.id) ? { ...r, x: r.x + sdx, y: r.y + sdy } : r
      );

      onStateChange({
        vertices: newV,
        particles: newP,
        textLabels: newT,
        ellipses: newEl,
        rectangles: newR,
      });
    } else if (dragging.type === "resize-ellipse" && dragging.id != null) {
      dirtyRef.current = true;
      const h = dragging.handle ?? "";
      onStateChange({
        ...state,
        ellipses: state.ellipses.map((el) => {
          if (el.id !== dragging.id) return el;
          const gs = GRID_SPACING / 2;
          let { rx, ry } = el;
          if (h.includes("e") || h.includes("w")) rx = Math.max(gs, snap(Math.abs(x - el.x)));
          if (h.includes("n") || h.includes("s")) ry = Math.max(gs, snap(Math.abs(y - el.y)));
          return { ...el, rx, ry };
        }),
      });
    } else if (dragging.type === "resize-rectangle" && dragging.id != null) {
      dirtyRef.current = true;
      const corner = dragging.corner ?? "";
      onStateChange({
        ...state,
        rectangles: state.rectangles.map((r) => {
          if (r.id !== dragging.id) return r;
          let { x: cx, y: cy, width: w, height: h } = r;
          if (corner.includes("left") || corner.includes("right")) {
            const fx = corner.includes("left") ? cx + w / 2 : cx - w / 2;
            w = Math.max(GRID_SPACING, Math.abs(sx - fx));
            cx = (sx + fx) / 2;
          }
          if (corner.includes("top") || corner.includes("bottom")) {
            const fy = corner.includes("top") ? cy + h / 2 : cy - h / 2;
            h = Math.max(GRID_SPACING, Math.abs(sy - fy));
            cy = (sy + fy) / 2;
          }
          return { ...r, x: cx, y: cy, width: w, height: h };
        }),
      });
    } else if (dragging.type === "particle_bend" && dragging.id != null) {
      dirtyRef.current = true;
      onStateChange({
        ...state,
        particles: particles.map((p) => {
          if (p.id !== dragging.id) return p;
          const { startX: sx0, startY: sy0, endX: ex0, endY: ey0 } = p;
          const pdx = ex0 - sx0;
          const pdy = ey0 - sy0;
          const plen = Math.hypot(pdx, pdy);
          if (!plen) return p;
          const mx0 = sx0 + pdx / 2;
          const my0 = sy0 + pdy / 2;
          const mdx = x - mx0;
          const mdy = y - my0;
          const nx = -pdy / plen;
          const ny = pdx / plen;
          const bend = mdx * nx + mdy * ny;
          return {
            ...p,
            bend: Math.round(bend / BEND_SNAP_VALUE) * BEND_SNAP_VALUE,
          };
        }),
      });
    } else if (
      (dragging.type === "particle_start" || dragging.type === "particle_end") &&
      dragging.id != null
    ) {
      dirtyRef.current = true;
      let closest: Vertex | null = null;
      let minDist = SNAP_RADIUS;
      for (const v of vertices) {
        const d = Math.hypot(v.x - x, v.y - y);
        if (d < minDist) {
          minDist = d;
          closest = v;
        }
      }

      setHoverVertexId(closest ? closest.id : null);

      const isStart = dragging.type === "particle_start";
      onStateChange({
        ...state,
        particles: particles.map((p) => {
          if (p.id !== dragging.id) return p;
          return isStart
            ? {
                ...p,
                startX: closest ? closest.x : sx,
                startY: closest ? closest.y : sy,
                startVertex: closest ? closest.id : null,
              }
            : {
                ...p,
                endX: closest ? closest.x : sx,
                endY: closest ? closest.y : sy,
                endVertex: closest ? closest.id : null,
              };
        }),
      });
    }
  };

  // Pointer up / cancel
  const handlePointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    if (panDragRef.current) {
      if (!panDragRef.current.moved && !e.shiftKey) {
        onSelectionChange(EMPTY_SEL());
      }
      panDragRef.current = null;
      setDragging(null);
      return;
    }

    setHoverVertexId(null);
    if (selBox) {
      const { x: bx, y: by, w: bw, h: bh } = selBox;
      if (Math.hypot(bw, bh) > 6) {
        const x1 = Math.min(bx, bx + bw);
        const y1 = Math.min(by, by + bh);
        const x2 = Math.max(bx, bx + bw);
        const y2 = Math.max(by, by + bh);
        const ns = EMPTY_SEL();

        state.vertices.forEach((v) => {
          if (v.x >= x1 && v.x <= x2 && v.y >= y1 && v.y <= y2) ns.vertices.add(v.id);
        });
        state.particles.forEach((p) => {
          const minX = Math.min(p.startX, p.endX);
          const maxX = Math.max(p.startX, p.endX);
          const minY = Math.min(p.startY, p.endY);
          const maxY = Math.max(p.startY, p.endY);
          if (x1 < maxX && x2 > minX && y1 < maxY && y2 > minY) ns.particles.add(p.id);
        });
        state.textLabels.forEach((l) => {
          if (l.x >= x1 && l.x <= x2 && l.y >= y1 && l.y <= y2) ns.textLabels.add(l.id);
        });
        state.ellipses.forEach((el) => {
          if (
            x1 < el.x + el.rx &&
            x2 > el.x - el.rx &&
            y1 < el.y + el.ry &&
            y2 > el.y - el.ry
          )
            ns.ellipses.add(el.id);
        });
        state.rectangles.forEach((r) => {
          if (
            x1 < r.x + r.width / 2 &&
            x2 > r.x - r.width / 2 &&
            y1 < r.y + r.height / 2 &&
            y2 > r.y - r.height / 2
          )
            ns.rectangles.add(r.id);
        });

        if (dragRef.current?.shiftKey) {
          onSelectionChange((prev) => ({
            vertices: new Set([...prev.vertices, ...ns.vertices]),
            particles: new Set([...prev.particles, ...ns.particles]),
            textLabels: new Set([...prev.textLabels, ...ns.textLabels]),
            ellipses: new Set([...prev.ellipses, ...ns.ellipses]),
            rectangles: new Set([...prev.rectangles, ...ns.rectangles]),
          }));
        } else {
          onSelectionChange(ns);
        }
      } else if (!dragRef.current?.shiftKey) {
        onSelectionChange(EMPTY_SEL());
      }
    }

    if (dragRef.current && dirtyRef.current && onCommitState) {
      onCommitState(state);
    }
    dirtyRef.current = false;
    setSelBox(null);
    setDragging(null);
    dragRef.current = null;
  };

  const isSingleOf = (kind: "ellipses" | "rectangles") => {
    const total =
      selection.vertices.size +
      selection.particles.size +
      selection.textLabels.size +
      selection.ellipses.size +
      selection.rectangles.size;
    return total === 1 && selection[kind].size === 1;
  };

  const cursorClass =
    dragging?.type === "pan"
      ? "cursor-grabbing"
      : interactionMode === "pan"
      ? "cursor-grab"
      : dragging
      ? "cursor-grabbing"
      : "cursor-default";

  // Theme-aware SVG tokens
  const gridMinorColor = isDark ? "rgba(255, 255, 255, 0.045)" : "rgba(15, 23, 42, 0.06)";
  const gridMajorColor = isDark ? "rgba(34, 211, 238, 0.09)" : "rgba(14, 116, 144, 0.13)";
  const labelFill = isDark ? "#f8f9fa" : "#0f172a";
  const labelHalo = isDark ? "rgba(0,0,0,0.85)" : "rgba(255,255,255,0.85)";
  const shapeStroke = isDark ? "#94a3b8" : "#64748b";
  const shapeFill = isDark ? "rgba(148,163,184,0.08)" : "rgba(100,116,139,0.08)";
  const vertexFill = isDark ? "#22d3ee" : "#0891b2";

  const hoveredVertexCheck =
    hoveredBadgeId != null ? vertexChecks.get(hoveredBadgeId) : undefined;

  return (
    <div
      className="w-full h-full min-h-0 bg-slate-50 dark:bg-[#070712] rounded-xl border border-foreground/10 dark:border-white/8 overflow-hidden shadow-inner relative touch-none select-none overscroll-contain"
      onWheel={handleWheel}
    >
      <svg
        id="feynman-svg"
        ref={svgRef}
        viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full block ${cursorClass}`}
        onDragOver={handleDragOver}
        onDragLeave={() => setSnapPos(null)}
        onDrop={handleDrop}
        onPointerDown={handleBgPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* Grid pattern */}
        <defs>
          <pattern
            id="fg-grid"
            width={GRID_SPACING}
            height={GRID_SPACING}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${GRID_SPACING} 0 L 0 0 0 ${GRID_SPACING}`}
              fill="none"
              stroke={gridMinorColor}
              strokeWidth="1"
            />
          </pattern>
          <pattern
            id="fg-grid-major"
            width={GRID_SPACING * 5}
            height={GRID_SPACING * 5}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${GRID_SPACING * 5} 0 L 0 0 0 ${GRID_SPACING * 5}`}
              fill="none"
              stroke={gridMajorColor}
              strokeWidth="1.2"
            />
          </pattern>
        </defs>

        {/* Infinite-feel background rect for reliable pointer capture & grid */}
        <rect
          data-bg="true"
          x={viewX - 2000}
          y={viewY - 2000}
          width={viewW + 4000}
          height={viewH + 4000}
          fill={showGrid ? "url(#fg-grid)" : "transparent"}
        />
        {showGrid && (
          <rect
            data-bg="true"
            x={viewX - 2000}
            y={viewY - 2000}
            width={viewW + 4000}
            height={viewH + 4000}
            fill="url(#fg-grid-major)"
          />
        )}

        {/* Rectangles */}
        {state.rectangles.map((r) => {
          const sel = selection.rectangles.has(r.id);
          return (
            <rect
              key={r.id}
              x={r.x - r.width / 2}
              y={r.y - r.height / 2}
              width={r.width}
              height={r.height}
              fill={shapeFill}
              stroke={sel ? vertexFill : shapeStroke}
              strokeWidth={sel ? 2 : 1.5}
              strokeDasharray="4 2"
              rx="4"
              className="cursor-move"
              onPointerDown={(ev) => handleItemPointerDown(ev, "rectangle", r.id)}
            />
          );
        })}

        {/* Rectangle resize handles */}
        {isSingleOf("rectangles") &&
          (() => {
            const r = state.rectangles.find((rec) => selection.rectangles.has(rec.id))!;
            const lx = r.x - r.width / 2;
            const rx2 = r.x + r.width / 2;
            const ty = r.y - r.height / 2;
            const by2 = r.y + r.height / 2;
            const handles: Record<string, [number, number]> = {
              "top-left": [lx, ty],
              top: [r.x, ty],
              "top-right": [rx2, ty],
              left: [lx, r.y],
              right: [rx2, r.y],
              "bottom-left": [lx, by2],
              bottom: [r.x, by2],
              "bottom-right": [rx2, by2],
            };
            return Object.entries(handles).map(([key, [cx, cy]]) => (
              <g key={key} data-ui="true">
                <circle
                  cx={cx}
                  cy={cy}
                  r={18}
                  fill="transparent"
                  className="cursor-pointer"
                  onPointerDown={(ev) => handleResizePointerDown(ev, "rectangle", r.id, key)}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={HANDLE_RADIUS}
                  fill="#fff"
                  stroke={vertexFill}
                  strokeWidth="2"
                  className="pointer-events-none"
                />
              </g>
            ));
          })()}

        {/* Ellipses */}
        {state.ellipses.map((el) => {
          const sel = selection.ellipses.has(el.id);
          return (
            <ellipse
              key={el.id}
              cx={el.x}
              cy={el.y}
              rx={el.rx}
              ry={el.ry}
              fill={shapeFill}
              stroke={sel ? vertexFill : shapeStroke}
              strokeWidth={sel ? 2 : 1.5}
              className="cursor-move"
              onPointerDown={(ev) => handleItemPointerDown(ev, "ellipse", el.id)}
            />
          );
        })}

        {/* Ellipse resize handles */}
        {isSingleOf("ellipses") &&
          (() => {
            const el = state.ellipses.find((e) => selection.ellipses.has(e.id))!;
            const handles: Record<string, [number, number]> = {
              n: [el.x, el.y - el.ry],
              s: [el.x, el.y + el.ry],
              w: [el.x - el.rx, el.y],
              e: [el.x + el.rx, el.y],
              nw: [el.x - el.rx, el.y - el.ry],
              ne: [el.x + el.rx, el.y - el.ry],
              sw: [el.x - el.rx, el.y + el.ry],
              se: [el.x + el.rx, el.y + el.ry],
            };
            return Object.entries(handles).map(([k, [cx, cy]]) => (
              <g key={k} data-ui="true">
                <circle
                  cx={cx}
                  cy={cy}
                  r={18}
                  fill="transparent"
                  className="cursor-pointer"
                  onPointerDown={(ev) => handleResizePointerDown(ev, "ellipse", el.id, k)}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={HANDLE_RADIUS}
                  fill="#fff"
                  stroke={vertexFill}
                  strokeWidth="2"
                  className="pointer-events-none"
                />
              </g>
            ));
          })()}

        {/* Particle lines */}
        {state.particles.map((p) => (
          <g
            key={p.id}
            onPointerDown={(ev) => handleItemPointerDown(ev, "particle", p.id)}
            className="cursor-pointer"
          >
            {/* Wider transparent hit-area for easy touch/click */}
            <path
              d={`M ${p.startX} ${p.startY} Q ${
                p.startX +
                (p.endX - p.startX) / 2 -
                ((p.endY - p.startY) /
                  Math.max(1, Math.hypot(p.endX - p.startX, p.endY - p.startY))) *
                  p.bend
              } ${
                p.startY +
                (p.endY - p.startY) / 2 +
                ((p.endX - p.startX) /
                  Math.max(1, Math.hypot(p.endX - p.startX, p.endY - p.startY))) *
                  p.bend
              } ${p.endX} ${p.endY}`}
              stroke="transparent"
              strokeWidth="26"
              fill="none"
            />
            <ParticleLine
              particle={p}
              showMomentum={showMomentum}
              labelFill={labelFill}
              labelHalo={labelHalo}
            />
          </g>
        ))}

        {/* Particle handles (Endpoints & Bend control with expanded r=20 touch hit-targets) */}
        {state.particles.map((p) => {
          const sel = selection.particles.has(p.id);
          const hFill = sel ? vertexFill : "#f59e0b";
          const { startX: sx0, startY: sy0, endX: ex0, endY: ey0, bend: b } = p;
          const dx = ex0 - sx0;
          const dy = ey0 - sy0;
          const len = Math.hypot(dx, dy);
          if (!len) return null;
          const bhx = sx0 + dx / 2 - (dy / len) * b;
          const bhy = sy0 + dy / 2 + (dx / len) * b;

          return (
            <g key={`h-${p.id}`} data-ui="true">
              {/* Start handle */}
              <circle
                cx={sx0}
                cy={sy0}
                r={20}
                fill="transparent"
                className="cursor-move"
                onPointerDown={(ev) =>
                  handleItemPointerDown(ev, "particle", p.id, "particle_start")
                }
                data-handle="particle_start"
              />
              <circle
                cx={sx0}
                cy={sy0}
                r={HANDLE_RADIUS + (sel ? 2 : 0)}
                fill={hFill}
                stroke="#fff"
                strokeWidth={sel ? 2 : 1.2}
                className="pointer-events-none"
              />

              {/* End handle */}
              <circle
                cx={ex0}
                cy={ey0}
                r={20}
                fill="transparent"
                className="cursor-move"
                onPointerDown={(ev) =>
                  handleItemPointerDown(ev, "particle", p.id, "particle_end")
                }
                data-handle="particle_end"
              />
              <circle
                cx={ex0}
                cy={ey0}
                r={HANDLE_RADIUS + (sel ? 2 : 0)}
                fill={hFill}
                stroke="#fff"
                strokeWidth={sel ? 2 : 1.2}
                className="pointer-events-none"
              />

              {/* Central bend handle */}
              <circle
                cx={bhx}
                cy={bhy}
                r={20}
                fill="transparent"
                className="cursor-move"
                onPointerDown={(ev) =>
                  handleItemPointerDown(ev, "particle", p.id, "particle_bend")
                }
                data-handle="particle_bend"
              />
              <circle
                cx={bhx}
                cy={bhy}
                r={HANDLE_RADIUS + (sel ? 2 : 0)}
                fill={sel ? vertexFill : "#a855f7"}
                stroke="#fff"
                strokeWidth={sel ? 2 : 1.2}
                className="pointer-events-none"
              />
            </g>
          );
        })}

        {/* Vertices + Conservation Checker Badge */}
        {state.vertices.map((v) => {
          const sel = selection.vertices.has(v.id);
          const isSnapCandidate = hoverVertexId === v.id;
          const check = vertexChecks.get(v.id);

          return (
            <g
              key={v.id}
              onPointerDown={(ev) => handleItemPointerDown(ev, "vertex", v.id)}
              onPointerEnter={() => setHoveredBadgeId(v.id)}
              onPointerLeave={() =>
                setHoveredBadgeId((cur) => (cur === v.id ? null : cur))
              }
            >
              {/* Expanded invisible touch hit target */}
              <circle
                cx={v.x}
                cy={v.y}
                r={20}
                fill="transparent"
                className="cursor-move"
                data-ui="true"
              />

              {/* Snap target glow halo */}
              {isSnapCandidate && (
                <circle
                  cx={v.x}
                  cy={v.y}
                  r={VERTEX_RADIUS + 10}
                  fill="none"
                  stroke={vertexFill}
                  strokeWidth="2.5"
                  className="animate-ping opacity-75 pointer-events-none"
                  data-ui="true"
                />
              )}

              {/* Selection ring */}
              {sel && (
                <circle
                  cx={v.x}
                  cy={v.y}
                  r={VERTEX_RADIUS + 6}
                  fill="rgba(34,211,238,0.2)"
                  stroke={vertexFill}
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                  className="pointer-events-none"
                  data-ui="true"
                />
              )}

              {/* Vertex core */}
              <circle
                cx={v.x}
                cy={v.y}
                r={VERTEX_RADIUS}
                fill={vertexFill}
                stroke={sel ? "#fff" : isDark ? "rgba(34,211,238,0.5)" : "rgba(8,145,178,0.4)"}
                strokeWidth="2"
                style={{
                  filter: isDark
                    ? "drop-shadow(0 0 6px rgba(34,211,238,0.75))"
                    : "drop-shadow(0 1px 3px rgba(8,145,178,0.45))",
                }}
                className="pointer-events-none"
              />

              {/* Live Vertex Conservation Checker Badge */}
              {showConservation && check && (
                <g
                  transform={`translate(${v.x + 12}, ${v.y - 12})`}
                  className="pointer-events-none"
                  data-ui="true"
                >
                  <title>{check.details}</title>
                  <circle
                    r="6.5"
                    fill={
                      check.status === "conserved"
                        ? "#10b981"
                        : check.status === "mismatch"
                        ? "#ef4444"
                        : "#f59e0b"
                    }
                    stroke={isDark ? "#070712" : "#ffffff"}
                    strokeWidth="1.4"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffff"
                    fontSize="8.5"
                    fontWeight="800"
                    fontFamily="sans-serif"
                  >
                    {check.status === "conserved"
                      ? "✓"
                      : check.status === "mismatch"
                      ? "!"
                      : "?"}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Text labels */}
        {state.textLabels.map((label) => {
          const sel = selection.textLabels.has(label.id);
          if (editingLabel?.id === label.id) {
            return (
              <foreignObject
                key={`edit-${label.id}`}
                x={label.x - 100}
                y={label.y - 20}
                width="200"
                height="40"
              >
                <input
                  type="text"
                  value={editingLabel.text}
                  onChange={(ev) =>
                    setEditingLabel({ ...editingLabel, text: ev.target.value })
                  }
                  onBlur={() => {
                    onStateChange({
                      ...state,
                      textLabels: state.textLabels.map((l) =>
                        l.id === label.id ? { ...l, text: editingLabel.text } : l
                      ),
                    });
                    setEditingLabel(null);
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter" || ev.key === "Escape") {
                      onStateChange({
                        ...state,
                        textLabels: state.textLabels.map((l) =>
                          l.id === label.id ? { ...l, text: editingLabel.text } : l
                        ),
                      });
                      setEditingLabel(null);
                    }
                  }}
                  autoFocus
                  className="w-full h-full bg-background dark:bg-[#111124] text-foreground text-center border-2 border-quantum rounded-lg text-sm focus:outline-none px-2 font-mono shadow-2xl"
                />
              </foreignObject>
            );
          }
          return (
            <g
              key={label.id}
              onPointerDown={(ev) => handleItemPointerDown(ev, "text", label.id)}
              onDoubleClick={() => {
                setDragging(null);
                onSelectionChange(EMPTY_SEL());
                setEditingLabel({ id: label.id, text: label.text });
              }}
              className="cursor-move"
            >
              {sel && (
                <rect
                  x={label.x - 42}
                  y={label.y - 16}
                  width="84"
                  height="32"
                  fill="none"
                  stroke={vertexFill}
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                  rx="4"
                  data-ui="true"
                />
              )}
              <text
                x={label.x}
                y={label.y}
                fill={labelFill}
                dominantBaseline="central"
                textAnchor="middle"
                fontSize={label.fontSize || 15}
                fontFamily="'JetBrains Mono', monospace"
                fontWeight="500"
                className="select-none"
                style={{
                  filter: sel
                    ? "drop-shadow(0 0 6px rgba(34,211,238,0.65))"
                    : `drop-shadow(0 1px 2px ${labelHalo})`,
                }}
              >
                {label.text}
              </text>
            </g>
          );
        })}

        {/* Drop preview placeholder */}
        {snapPos && (
          <circle
            cx={snapPos.x}
            cy={snapPos.y}
            r={VERTEX_RADIUS + 2}
            fill="rgba(34,211,238,0.4)"
            stroke={vertexFill}
            strokeWidth="2"
            style={{ pointerEvents: "none" }}
            data-ui="true"
          />
        )}

        {/* Rubberband marquee selection box */}
        {selBox && (
          <rect
            x={selBox.w >= 0 ? selBox.x : selBox.x + selBox.w}
            y={selBox.h >= 0 ? selBox.y : selBox.y + selBox.h}
            width={Math.abs(selBox.w)}
            height={Math.abs(selBox.h)}
            fill="rgba(34,211,238,0.1)"
            stroke={vertexFill}
            strokeWidth="1.5"
            strokeDasharray="4 3"
            style={{ pointerEvents: "none" }}
            data-ui="true"
          />
        )}
      </svg>

      {/* Live conservation tooltip pill */}
      {showConservation && hoveredVertexCheck && (
        <div
          className={`pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono backdrop-blur-md shadow-lg max-w-[calc(100%-20px)] ${
            hoveredVertexCheck.status === "conserved"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
              : hoveredVertexCheck.status === "mismatch"
              ? "bg-red-500/15 border-red-500/40 text-red-700 dark:text-red-300"
              : "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300"
          }`}
        >
          Vertex #{hoveredVertexCheck.vertexId}: {hoveredVertexCheck.details}
        </div>
      )}

      {/* Compact Zoom / Pan / Fit HUD */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 p-1 rounded-xl bg-background/85 dark:bg-black/65 border border-foreground/12 dark:border-white/12 backdrop-blur-md shadow-lg z-10">
        <button
          type="button"
          onClick={() => setInteractionMode((m) => (m === "pan" ? "select" : "pan"))}
          className={`min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center rounded-lg transition-colors ${
            interactionMode === "pan"
              ? "bg-quantum text-black"
              : "text-foreground/75 hover:bg-foreground/10 dark:hover:bg-white/10"
          }`}
          title={interactionMode === "pan" ? "Pan Mode (Active)" : "Select Mode (Switch to Pan)"}
          aria-label="Toggle pan or select mode"
        >
          {interactionMode === "pan" ? <Hand size={14} /> : <MousePointer2 size={14} />}
        </button>

        <div className="w-px h-4 bg-foreground/15 dark:bg-white/15" />

        <button
          type="button"
          onClick={() => setZoomClamped((z) => z / 1.2)}
          className="min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center rounded-lg text-foreground/75 hover:bg-foreground/10 dark:hover:bg-white/10 transition-colors"
          title="Zoom Out"
          aria-label="Zoom out"
        >
          <ZoomOut size={14} />
        </button>

        <button
          type="button"
          onClick={handleFitView}
          className="min-h-[36px] sm:min-h-[30px] px-1.5 text-[11px] font-mono text-foreground/80 hover:bg-foreground/10 dark:hover:bg-white/10 rounded-lg transition-colors"
          title="Fit diagram to viewport"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => setZoomClamped((z) => z * 1.2)}
          className="min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center rounded-lg text-foreground/75 hover:bg-foreground/10 dark:hover:bg-white/10 transition-colors"
          title="Zoom In"
          aria-label="Zoom in"
        >
          <ZoomIn size={14} />
        </button>

        <button
          type="button"
          onClick={handleFitView}
          className="min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center rounded-lg text-foreground/75 hover:bg-foreground/10 dark:hover:bg-white/10 transition-colors"
          title="Fit to View"
          aria-label="Fit diagram to view"
        >
          <Maximize2 size={13} />
        </button>
      </div>
    </div>
  );
}
