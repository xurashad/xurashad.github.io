import type { Element } from "./types";

export interface HoverPayload {
  el: Element;
  pos: { x: number; y: number };
}

type Listener = () => void;

let currentHover: HoverPayload | null = null;
const listeners = new Set<Listener>();

export function setHoveredElement(next: HoverPayload | null): void {
  if (
    currentHover === next ||
    (currentHover &&
      next &&
      currentHover.el.number === next.el.number &&
      currentHover.pos.x === next.pos.x &&
      currentHover.pos.y === next.pos.y)
  ) {
    return;
  }
  currentHover = next;
  listeners.forEach((listener) => listener());
}

export function subscribeHover(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getHoverSnapshot(): HoverPayload | null {
  return currentHover;
}

export function getServerHoverSnapshot(): HoverPayload | null {
  return null;
}
