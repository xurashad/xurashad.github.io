"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import type { Color } from "./lib/types";

interface ChessClockProps {
  side: Color;
  baseMs: number;
  incMs: number;
  running: boolean;
  isActive: boolean;
  moveCount: number;
  resetKey: number;
  onTimeout: (loser: Color) => void;
}

function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) {
    const secs = (clamped / 1000).toFixed(1);
    return `0:0${secs}`.replace("0:010.0", "0:10.0");
  }
  const totalSec = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export const ChessClock = memo(function ChessClock({
  side,
  baseMs,
  incMs,
  running,
  isActive,
  moveCount,
  resetKey,
  onTimeout,
}: ChessClockProps) {
  const [timeMs, setTimeMs] = useState(baseMs);
  const timeRef = useRef(baseMs);
  const prevMoveCountRef = useRef(moveCount);
  const prevResetKeyRef = useRef(resetKey);
  const prevBaseMsRef = useRef(baseMs);
  const onTimeoutRef = useRef(onTimeout);
  const timedOutRef = useRef(false);

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  // Reset clock when resetKey or baseMs changes
  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey || prevBaseMsRef.current !== baseMs) {
      prevResetKeyRef.current = resetKey;
      prevBaseMsRef.current = baseMs;
      prevMoveCountRef.current = moveCount;
      timedOutRef.current = false;
      timeRef.current = baseMs;
      const id = requestAnimationFrame(() => setTimeMs(baseMs));
      return () => cancelAnimationFrame(id);
    }
  }, [resetKey, baseMs, moveCount]);

  // Apply Fisher increment when this side finishes a move (except opening move 1)
  useEffect(() => {
    const prev = prevMoveCountRef.current;
    prevMoveCountRef.current = moveCount;
    if (moveCount > prev && moveCount > 1 && incMs > 0) {
      const movedColor: Color = moveCount % 2 === 1 ? "WHITE" : "BLACK";
      if (movedColor === side) {
        timeRef.current += incMs;
        const nextVal = timeRef.current;
        const id = requestAnimationFrame(() => setTimeMs(nextVal));
        return () => cancelAnimationFrame(id);
      }
    }
  }, [moveCount, incMs, side]);

  // Isolated 100ms tick — ONLY this tiny pill re-renders
  useEffect(() => {
    if (!running || !isActive || baseMs <= 0 || timedOutRef.current) return;

    let lastTick = performance.now();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) {
        lastTick = performance.now();
        return;
      }
      const now = performance.now();
      const dt = now - lastTick;
      lastTick = now;

      const next = Math.max(0, timeRef.current - dt);
      timeRef.current = next;
      setTimeMs(next);
      if (next <= 0 && !timedOutRef.current) {
        timedOutRef.current = true;
        onTimeoutRef.current(side);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [running, isActive, baseMs, side]);

  const lowTime = baseMs > 0 && timeMs < 20_000;

  return (
    <div
      className={`px-2.5 py-1 rounded-lg font-mono text-sm font-bold flex items-center gap-1.5 shrink-0 border tabular-nums ${
        lowTime && isActive
          ? "bg-red-500/25 border-red-400/60 text-red-200 animate-pulse"
          : isActive
          ? "bg-cyan-500/20 border-cyan-400/45 text-cyan-100"
          : "bg-white/5 border-white/10 text-slate-300"
      }`}
    >
      <Clock size={12} className="opacity-75" />
      <span>{formatClock(timeMs)}</span>
    </div>
  );
});
