/**
 * LocalStorage, JSON, and URL-hash (#gc=...) workspace persistence.
 */

import {
  COLORS,
  DEFAULT_GRAPH_SETTINGS,
  INITIAL_VIEWBOX,
  createDefaultEquation,
  type Equation,
  type GraphSettings,
  type ViewBox,
  type WorkspaceSnapshot,
} from "./types";

export const STORAGE_KEY = "gc_studio_state_v2";
const HASH_PREFIX = "#gc=";

function encodeBase64UrlUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64UrlUtf8(b64: string): string {
  const padded = b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeViewBox(raw: unknown): ViewBox {
  if (!raw || typeof raw !== "object") return { ...INITIAL_VIEWBOX };
  const v = raw as Partial<ViewBox>;
  const xMin = typeof v.xMin === "number" && Number.isFinite(v.xMin) ? v.xMin : -10;
  const xMax = typeof v.xMax === "number" && Number.isFinite(v.xMax) ? v.xMax : 10;
  const yMin = typeof v.yMin === "number" && Number.isFinite(v.yMin) ? v.yMin : -10;
  const yMax = typeof v.yMax === "number" && Number.isFinite(v.yMax) ? v.yMax : 10;
  if (xMax <= xMin || yMax <= yMin) return { ...INITIAL_VIEWBOX };
  return { xMin, xMax, yMin, yMax };
}

function sanitizeSettings(raw: unknown): GraphSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_GRAPH_SETTINGS };
  return { ...DEFAULT_GRAPH_SETTINGS, ...(raw as Partial<GraphSettings>) };
}

function sanitizeEquations(raw: unknown): { equations: Equation[]; nextId: number } | null {
  if (!Array.isArray(raw)) return null;
  const equations: Equation[] = [];
  let maxId = 0;

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const obj = item as Partial<Equation>;
    const id = typeof obj.id === "number" && Number.isFinite(obj.id) ? obj.id : i + 1;
    maxId = Math.max(maxId, id);
    equations.push(
      createDefaultEquation(
        id,
        typeof obj.text === "string" ? obj.text : "",
        typeof obj.color === "string" ? obj.color : COLORS[i % COLORS.length],
        {
          visible: typeof obj.visible === "boolean" ? obj.visible : true,
          lineStyle:
            obj.lineStyle === "dashed" || obj.lineStyle === "dotted" ? obj.lineStyle : "solid",
          lineWidth:
            typeof obj.lineWidth === "number" && obj.lineWidth >= 1 && obj.lineWidth <= 8
              ? obj.lineWidth
              : 2.4,
          fillOpacity:
            typeof obj.fillOpacity === "number" && obj.fillOpacity >= 0 && obj.fillOpacity <= 0.8
              ? obj.fillOpacity
              : 0.2,
          itemKind:
            obj.itemKind === "table" || obj.itemKind === "note" ? obj.itemKind : "expression",
          showDerivative: Boolean(obj.showDerivative),
          integral: obj.integral,
          domain: obj.domain,
          slider: obj.slider ? { ...obj.slider, isPlaying: false } : undefined,
          tableRows: Array.isArray(obj.tableRows) ? obj.tableRows : undefined,
          tableConnectLines: Boolean(obj.tableConnectLines),
          regressionModel: obj.regressionModel ?? "none",
        },
      ),
    );
  }

  return { equations, nextId: maxId + 1 };
}

export function serializeWorkspaceJson(snapshot: WorkspaceSnapshot): string {
  return JSON.stringify(
    {
      version: 2,
      equations: snapshot.equations,
      viewBox: snapshot.viewBox,
      settings: snapshot.settings,
    },
    null,
    2,
  );
}

export function parseWorkspaceJson(raw: string): WorkspaceSnapshot | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const eqRes = sanitizeEquations(parsed.equations);
    if (!eqRes) return null;
    return {
      equations: eqRes.equations,
      nextId: eqRes.nextId,
      viewBox: sanitizeViewBox(parsed.viewBox),
      settings: sanitizeSettings(parsed.settings),
    };
  } catch {
    return null;
  }
}

export function encodeWorkspaceToHash(snapshot: WorkspaceSnapshot): string {
  const compact = JSON.stringify({
    e: snapshot.equations,
    v: snapshot.viewBox,
    s: snapshot.settings,
  });
  return `${HASH_PREFIX}${encodeBase64UrlUtf8(compact)}`;
}

export function decodeWorkspaceFromHash(hash: string): WorkspaceSnapshot | null {
  try {
    if (!hash || !hash.startsWith(HASH_PREFIX)) return null;
    const payload = hash.slice(HASH_PREFIX.length);
    if (!payload) return null;
    const jsonStr = decodeBase64UrlUtf8(payload);
    const parsed = JSON.parse(jsonStr) as { e?: unknown; v?: unknown; s?: unknown };
    const eqRes = sanitizeEquations(parsed.e);
    if (!eqRes) return null;
    return {
      equations: eqRes.equations,
      nextId: eqRes.nextId,
      viewBox: sanitizeViewBox(parsed.v),
      settings: sanitizeSettings(parsed.s),
    };
  } catch {
    return null;
  }
}

export function loadStoredWorkspace(): WorkspaceSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseWorkspaceJson(raw);
  } catch {
    return null;
  }
}

export function saveStoredWorkspace(snapshot: WorkspaceSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeWorkspaceJson(snapshot));
  } catch {
    // ignore quota errors
  }
}
