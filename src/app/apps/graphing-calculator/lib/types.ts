/**
 * Core types, defaults, and formatting utilities for the Graphing Calculator Studio.
 */

export interface ViewBox {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export type AngleMode = "rad" | "deg";
export type GridMode = "cartesian" | "polar" | "off";
export type CanvasThemeMode = "auto" | "dark" | "light" | "contrast";
export type ResolvedCanvasTheme = "dark" | "light" | "contrast";
export type ToolMode = "pan" | "box-zoom" | "tangent";
export type LineStyle = "solid" | "dashed" | "dotted";
export type InequalityOp = "<" | "<=" | ">" | ">=";
export type SliderPlayMode = "bounce" | "loop" | "once";
export type RegressionModel =
  | "none"
  | "linear"
  | "quadratic"
  | "cubic"
  | "exponential"
  | "power"
  | "logarithmic";

export type EquationType =
  | "explicit"
  | "explicit-y"
  | "implicit"
  | "implicit-inequality"
  | "vertical"
  | "horizontal"
  | "point"
  | "inequality"
  | "inequality-y"
  | "polar"
  | "parametric"
  | "slider"
  | "function"
  | "constant"
  | "table"
  | "note";

export interface SliderData {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  isPlaying?: boolean;
  playMode?: SliderPlayMode;
  speed?: number;
  direction?: 1 | -1;
}

export interface DomainBounds {
  min: number;
  max: number;
  minText: string;
  maxText: string;
}

export type RiemannRule = "left" | "mid" | "right";

export interface IntegralConfig {
  enabled: boolean;
  aText: string;
  bText: string;
  riemannEnabled?: boolean;
  riemannN?: number;
  riemannRule?: RiemannRule;
}

export interface TableRow {
  id: string;
  x: string;
  y: string;
}

export interface Equation {
  id: number;
  text: string;
  color: string;
  visible: boolean;
  lineStyle: LineStyle;
  lineWidth: number;
  fillOpacity: number;
  itemKind: "expression" | "table" | "note";
  showDerivative?: boolean;
  integral?: IntegralConfig;
  domain?: DomainBounds;
  slider?: SliderData;
  tableRows?: TableRow[];
  tableConnectLines?: boolean;
  regressionModel?: RegressionModel;
}

export interface GraphSettings {
  gridMode: GridMode;
  showMinorGrid: boolean;
  showAxisNumbers: boolean;
  showAxisArrows: boolean;
  piXAxis: boolean;
  squareAspect: boolean;
  angleMode: AngleMode;
  showKeyPoints: boolean;
  showLegend: boolean;
  showTangentOnTrace: boolean;
  canvasTheme: CanvasThemeMode;
}

export interface KeyPoint {
  id: string;
  x: number;
  y: number;
  type: "root" | "intercept" | "min" | "max" | "intersection" | "point";
  label: string;
  equationId: number;
  otherEquationId?: number;
  color: string;
}

export interface WorkspaceSnapshot {
  equations: Equation[];
  viewBox: ViewBox;
  settings: GraphSettings;
  nextId: number;
}

export const INITIAL_VIEWBOX: ViewBox = {
  xMin: -10,
  xMax: 10,
  yMin: -10,
  yMax: 10,
};

export const DEFAULT_GRAPH_SETTINGS: GraphSettings = {
  gridMode: "cartesian",
  showMinorGrid: true,
  showAxisNumbers: true,
  showAxisArrows: true,
  piXAxis: false,
  squareAspect: true,
  angleMode: "rad",
  showKeyPoints: true,
  showLegend: true,
  showTangentOnTrace: false,
  canvasTheme: "auto",
};

export const COLORS: string[] = [
  "#38bdf8", // Sky blue / Quantum
  "#ec4899", // Vivid rose
  "#22c55e", // Emerald
  "#f59e0b", // Amber
  "#a855f7", // Nebula purple
  "#ef4444", // Crimson
  "#06b6d4", // Cyan
  "#eab308", // Gold
  "#6366f1", // Indigo
  "#14b8a6", // Teal
];

export const DEFAULT_POLAR_DOMAIN: DomainBounds = {
  min: 0,
  max: Math.PI * 2,
  minText: "0",
  maxText: "2*pi",
};

export const DEFAULT_PARAMETRIC_DOMAIN: DomainBounds = {
  min: 0,
  max: Math.PI * 2,
  minText: "0",
  maxText: "2*pi",
};

export function createDefaultEquation(
  id: number,
  text = "",
  color = COLORS[(id - 1) % COLORS.length],
  overrides?: Partial<Equation>,
): Equation {
  return {
    id,
    text,
    color,
    visible: true,
    lineStyle: "solid",
    lineWidth: 2.4,
    fillOpacity: 0.2,
    itemKind: "expression",
    ...overrides,
  };
}

/** "Nice" 1-2-5 grid step for a given axis range. */
export function getNiceStep(range: number): { major: number; minor: number } {
  if (!Number.isFinite(range) || range <= 0) {
    return { major: 1, minor: 0.2 };
  }
  const exp = Math.floor(Math.log10(range));
  const m = range / Math.pow(10, exp);
  const majorUnit = m < 1.8 ? 0.2 : m < 4.2 ? 0.5 : 1;
  const major = majorUnit * Math.pow(10, exp);
  const minorDiv = majorUnit === 0.5 ? 5 : 4;
  return { major, minor: major / minorDiv };
}

/** "Nice" π-fractional grid step for trigonometric / Fourier views. */
export function getNicePiStep(range: number): { major: number; minor: number } {
  if (!Number.isFinite(range) || range <= 0) {
    return { major: Math.PI / 2, minor: Math.PI / 8 };
  }
  const pi = Math.PI;
  const targetTicks = 8;
  const raw = range / targetTicks;
  const candidates = [
    pi / 12,
    pi / 6,
    pi / 4,
    pi / 3,
    pi / 2,
    pi,
    2 * pi,
    4 * pi,
    5 * pi,
    10 * pi,
    20 * pi,
    50 * pi,
  ];
  let best = candidates[candidates.length - 1];
  for (const c of candidates) {
    if (c >= raw * 0.72) {
      best = c;
      break;
    }
  }
  if (raw > 50 * pi) {
    const k = Math.pow(10, Math.floor(Math.log10(raw / pi)));
    best = Math.ceil(raw / (pi * k)) * k * pi;
  }
  return { major: best, minor: best / 4 };
}

/** Format a coordinate cleanly for axis ticks & tooltips. */
export function formatCoordinate(n: number, precision = 4): string {
  if (!Number.isFinite(n)) return "undef";
  if (Math.abs(n) < 1e-11) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e5 || (abs < 1e-3 && abs > 0)) {
    return n.toExponential(2);
  }
  const factor = Math.pow(10, precision);
  const rounded = Math.round(n * factor) / factor;
  if (Object.is(rounded, -0)) return "0";
  return rounded.toString();
}

/** Format multiples of π cleanly (e.g., -2π, -π/2, π, 3π/2). */
export function formatPiLabel(n: number): string {
  if (!Number.isFinite(n)) return "";
  if (Math.abs(n) < 1e-9) return "0";
  const ratio = n / Math.PI;
  const denominators = [1, 2, 3, 4, 6, 12];
  for (const den of denominators) {
    const num = Math.round(ratio * den);
    if (Math.abs(ratio - num / den) < 1e-6) {
      if (num === 0) return "0";
      const g = gcd(Math.abs(num), den);
      const sn = num / g;
      const sd = den / g;
      const sign = sn < 0 ? "-" : "";
      const absN = Math.abs(sn);
      const numStr = absN === 1 ? "" : String(absN);
      if (sd === 1) return `${sign}${numStr}π`;
      return `${sign}${numStr}π/${sd}`;
    }
  }
  return formatCoordinate(n, 3);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/** Continued-fraction rational detector for exact scalar readouts (e.g. 0.333333 -> 1/3). */
export function toFractionString(n: number, maxDen = 1000): string | null {
  if (!Number.isFinite(n)) return null;
  if (Math.abs(n - Math.round(n)) < 1e-9) return null;
  const sign = n < 0 ? "-" : "";
  const x = Math.abs(n);
  if (x > 1e5 || x < 1e-6) return null;

  let h1 = 1;
  let h0 = 0;
  let k1 = 0;
  let k0 = 1;
  let b = x;

  for (let i = 0; i < 16; i += 1) {
    const a = Math.floor(b);
    const h2 = a * h1 + h0;
    const k2 = a * k1 + k0;
    if (k2 > maxDen) break;
    h0 = h1;
    h1 = h2;
    k0 = k1;
    k1 = k2;
    const rem = b - a;
    if (Math.abs(rem) < 1e-10) break;
    b = 1 / rem;
  }

  if (k1 <= 1 || k1 > maxDen) return null;
  if (Math.abs(x - h1 / k1) < 1e-8) {
    return `${sign}${h1}/${k1}`;
  }
  return null;
}
