/**
 * Numerical Analysis, Key Points, Intersections, Calculus & Regression Engine.
 */

import {
  compileExpression,
  evalAst,
  extractDefinedFunctionSignature,
  extractDefinedSliderName,
  type CompiledExpression,
  type DomainCondition,
  type EvalContext,
  type MathAst,
} from "./mathEngine";
import {
  formatCoordinate,
  type AngleMode,
  type Equation,
  type KeyPoint,
  type RegressionModel,
  type TableRow,
  type ViewBox,
} from "./types";

export interface CompiledItem {
  equation: Equation;
  compiled: CompiledExpression;
}

export interface RegressionResult {
  model: RegressionModel;
  fn: (x: number) => number;
  formulaText: string;
  latex: string;
  r2: number;
  rmse: number;
  n: number;
}

export interface WorkspaceRuntime {
  items: CompiledItem[];
  ctx: EvalContext;
  regressions: Map<number, RegressionResult>;
}

const GL16_NODES = [
  -0.9894009349916499, -0.9445750230732326, -0.8656312023878318, -0.755404408355003,
  -0.6178762444026438, -0.4580167776572274, -0.2816035507792589, -0.0950125098376374,
  0.0950125098376374, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
  0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
];
const GL16_WEIGHTS = [
  0.0271524594117541, 0.0622535239386479, 0.0951585116824928, 0.1246289712555339,
  0.1495959888165767, 0.1691565193950025, 0.1826034150449236, 0.1894506104550685,
  0.1894506104550685, 0.1826034150449236, 0.1691565193950025, 0.1495959888165767,
  0.1246289712555339, 0.0951585116824928, 0.0622535239386479, 0.0271524594117541,
];

/** Build live workspace runtime (compiles ASTs + builds EvalContext + table regressions). */
export function buildWorkspaceRuntime(
  equations: Equation[],
  angleMode: AngleMode,
): WorkspaceRuntime {
  const definedFunctions = new Set<string>();
  const definedSliders = new Set<string>();

  for (const eq of equations) {
    if (eq.itemKind !== "expression" || !eq.text.trim()) continue;
    const fnSig = extractDefinedFunctionSignature(eq.text);
    if (fnSig) {
      definedFunctions.add(fnSig.name);
      continue;
    }
    if (eq.slider) {
      definedSliders.add(eq.slider.name);
      continue;
    }
    const sliderName = extractDefinedSliderName(eq.text);
    if (sliderName) definedSliders.add(sliderName);
  }

  const sliders: Record<string, number> = {};
  const functions: Record<string, { param: string; ast: MathAst }> = {};
  const items: CompiledItem[] = [];
  const regressions = new Map<number, RegressionResult>();

  for (const eq of equations) {
    if (eq.itemKind === "note") {
      items.push({
        equation: eq,
        compiled: { type: "note", error: null, missingParams: [] },
      });
      continue;
    }

    if (eq.itemKind === "table") {
      items.push({
        equation: eq,
        compiled: { type: "table", error: null, missingParams: [] },
      });
      if (eq.regressionModel && eq.regressionModel !== "none" && eq.tableRows) {
        const reg = fitRegression(eq.tableRows, eq.regressionModel);
        if (reg) regressions.set(eq.id, reg);
      }
      continue;
    }

    const compiled = compileExpression(eq.text, definedFunctions, definedSliders);
    items.push({ equation: eq, compiled });

    if (!compiled.error && compiled.type === "function" && compiled.fnName && compiled.fnParam && compiled.ast) {
      functions[compiled.fnName] = { param: compiled.fnParam, ast: compiled.ast };
    }

    if (eq.slider) {
      sliders[eq.slider.name] = eq.slider.value;
    } else if (!compiled.error && compiled.type === "slider" && compiled.sliderInit) {
      sliders[compiled.sliderInit.name] = compiled.sliderInit.value;
    }
  }

  const ctx: EvalContext = {
    x: 0,
    y: 0,
    t: 0,
    theta: 0,
    sliders,
    functions,
    angleMode,
  };

  return { items, ctx, regressions };
}

export function evaluateScalar(ast: MathAst, ctx: EvalContext): number {
  try {
    return evalAst(ast, ctx);
  } catch {
    return NaN;
  }
}

export function checkDomain(
  conditions: DomainCondition[] | undefined,
  ctx: EvalContext,
): boolean {
  if (!conditions || conditions.length === 0) return true;
  for (const cond of conditions) {
    if (!cond.evalSatisfied(ctx)) return false;
  }
  return true;
}

export function evalExplicitAt(
  ast: MathAst,
  ctx: EvalContext,
  x: number,
  domain?: DomainCondition[],
): number {
  const localCtx = { ...ctx, x };
  if (domain && !checkDomain(domain, localCtx)) return NaN;
  return evalAst(ast, localCtx);
}

/** Richardson-extrapolated central difference derivative f'(x). */
export function numericalDerivative(fn: (x: number) => number, x: number): number {
  const h = Math.max(1e-4, Math.abs(x) * 1e-4);
  const f1p = fn(x + h);
  const f1m = fn(x - h);
  const f2p = fn(x + h / 2);
  const f2m = fn(x - h / 2);
  if (
    !Number.isFinite(f1p) ||
    !Number.isFinite(f1m) ||
    !Number.isFinite(f2p) ||
    !Number.isFinite(f2m)
  ) {
    return NaN;
  }
  const d1 = (f1p - f1m) / (2 * h);
  const d2 = (f2p - f2m) / h;
  return (4 * d2 - d1) / 3;
}

/** Central 2nd-difference derivative f''(x). */
export function numericalSecondDerivative(fn: (x: number) => number, x: number): number {
  const h = Math.max(1e-3, Math.abs(x) * 1e-3);
  const fp = fn(x + h);
  const f0 = fn(x);
  const fm = fn(x - h);
  if (!Number.isFinite(fp) || !Number.isFinite(f0) || !Number.isFinite(fm)) {
    return NaN;
  }
  return (fp - 2 * f0 + fm) / (h * h);
}

/** Composite 16-point Gauss-Legendre definite integral over [a, b]. */
export function numericalIntegral(
  fn: (x: number) => number,
  a: number,
  b: number,
  subintervals = 16,
): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  if (Math.abs(b - a) < 1e-13) return 0;
  const sign = b < a ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const dx = (hi - lo) / subintervals;
  let total = 0;

  for (let s = 0; s < subintervals; s += 1) {
    const subA = lo + s * dx;
    const subB = subA + dx;
    const half = 0.5 * (subB - subA);
    const mid = 0.5 * (subA + subB);
    let acc = 0;
    for (let k = 0; k < 16; k += 1) {
      const y = fn(mid + half * GL16_NODES[k]);
      if (!Number.isFinite(y)) return NaN;
      acc += GL16_WEIGHTS[k] * y;
    }
    total += half * acc;
  }
  return sign * total;
}

/** Numerical arc length ∫_a^b sqrt(1 + f'(x)^2) dx. */
export function numericalArcLength(
  fn: (x: number) => number,
  a: number,
  b: number,
): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return numericalIntegral(
    (x) => {
      const d = numericalDerivative(fn, x);
      return Number.isFinite(d) ? Math.sqrt(1 + d * d) : NaN;
    },
    lo,
    hi,
    16,
  );
}

export interface RiemannRect {
  x0: number;
  x1: number;
  sampleX: number;
  height: number;
}

/** Compute N-rectangle left / midpoint / right Riemann sum over [a, b]. */
export function numericalRiemannSum(
  fn: (x: number) => number,
  a: number,
  b: number,
  n: number,
  rule: "left" | "mid" | "right" = "mid",
): { sum: number; rects: RiemannRect[] } {
  const count = Math.max(1, Math.min(200, Math.round(n)));
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) < 1e-13) {
    return { sum: 0, rects: [] };
  }
  const dx = (b - a) / count;
  const rects: RiemannRect[] = [];
  let sum = 0;

  for (let i = 0; i < count; i += 1) {
    const x0 = a + i * dx;
    const x1 = x0 + dx;
    const sampleX =
      rule === "left" ? x0 : rule === "right" ? x1 : x0 + dx * 0.5;
    const h = fn(sampleX);
    if (Number.isFinite(h)) {
      sum += h * dx;
      rects.push({ x0, x1, sampleX, height: h });
    }
  }
  return { sum, rects };
}

function isExplicitPlottable(type: CompiledExpression["type"]): boolean {
  return (
    type === "explicit" ||
    type === "function" ||
    type === "inequality" ||
    type === "horizontal"
  );
}

/** Golden-section extremum refinement on [a, b]. */
function refineExtremum(
  fn: (x: number) => number,
  a: number,
  b: number,
  findMax: boolean,
): { x: number; y: number } | null {
  const phi = (Math.sqrt(5) - 1) / 2;
  let lo = a;
  let hi = b;
  let x1 = hi - phi * (hi - lo);
  let x2 = lo + phi * (hi - lo);
  let f1 = fn(x1);
  let f2 = fn(x2);

  for (let i = 0; i < 16; i += 1) {
    if (!Number.isFinite(f1) || !Number.isFinite(f2)) return null;
    const moveRight = findMax ? f1 < f2 : f1 > f2;
    if (moveRight) {
      lo = x1;
      x1 = x2;
      f1 = f2;
      x2 = lo + phi * (hi - lo);
      f2 = fn(x2);
    } else {
      hi = x2;
      x2 = x1;
      f2 = f1;
      x1 = hi - phi * (hi - lo);
      f1 = fn(x1);
    }
  }
  const xm = (lo + hi) / 2;
  const ym = fn(xm);
  return Number.isFinite(ym) ? { x: xm, y: ym } : null;
}

/** Compute roots, y-intercepts, local extrema, dynamic points, and curve-curve intersections. */
export function computeKeyPoints(
  items: CompiledItem[],
  ctx: EvalContext,
  viewBox: ViewBox,
): KeyPoint[] {
  const points: KeyPoint[] = [];
  const xRange = viewBox.xMax - viewBox.xMin;
  const yRange = viewBox.yMax - viewBox.yMin;
  if (xRange <= 0 || yRange <= 0) return points;

  const dedupeTolX = xRange * 1.5e-3;
  const dedupeTolY = yRange * 1.5e-3;

  const pushUnique = (kp: KeyPoint) => {
    if (!Number.isFinite(kp.x) || !Number.isFinite(kp.y)) return;
    if (
      kp.x < viewBox.xMin - xRange * 0.02 ||
      kp.x > viewBox.xMax + xRange * 0.02 ||
      kp.y < viewBox.yMin - yRange * 0.02 ||
      kp.y > viewBox.yMax + yRange * 0.02
    ) {
      return;
    }
    const duplicate = points.some(
      (p) =>
        p.type === kp.type &&
        p.equationId === kp.equationId &&
        Math.abs(p.x - kp.x) < dedupeTolX &&
        Math.abs(p.y - kp.y) < dedupeTolY,
    );
    if (!duplicate) points.push(kp);
  };

  // 1. Dynamic / Static Point items
  for (const { equation, compiled } of items) {
    if (!equation.visible || compiled.error || compiled.missingParams.length > 0) continue;
    if (compiled.type === "point" && compiled.astX && compiled.astY) {
      const px = evalAst(compiled.astX, ctx);
      const py = evalAst(compiled.astY, ctx);
      if (Number.isFinite(px) && Number.isFinite(py) && checkDomain(compiled.domainConditions, { ...ctx, x: px, y: py })) {
        const coordStr = `(${formatCoordinate(px)}, ${formatCoordinate(py)})`;
        points.push({
          id: `pt-${equation.id}`,
          x: px,
          y: py,
          type: "point",
          label: compiled.pointLabel ? `${compiled.pointLabel} ${coordStr}` : coordStr,
          equationId: equation.id,
          color: equation.color,
        });
      }
    }
  }

  // Gather visible explicit curves
  const explicitCurves = items.filter(
    ({ equation, compiled }) =>
      equation.visible &&
      !compiled.error &&
      compiled.missingParams.length === 0 &&
      compiled.ast &&
      isExplicitPlottable(compiled.type),
  );

  const samples = 240;
  const step = xRange / samples;

  // 2. Intercepts, Roots & Extrema per explicit curve
  for (const { equation, compiled } of explicitCurves) {
    const ast = compiled.ast!;
    const dom = compiled.domainConditions;
    const fn = (x: number) => evalExplicitAt(ast, ctx, x, dom);

    // Y-intercept
    if (viewBox.xMin <= 0 && viewBox.xMax >= 0) {
      const y0 = fn(0);
      if (Number.isFinite(y0) && y0 >= viewBox.yMin && y0 <= viewBox.yMax) {
        pushUnique({
          id: `yint-${equation.id}`,
          x: 0,
          y: y0,
          type: "intercept",
          label: `(0, ${formatCoordinate(y0)})`,
          equationId: equation.id,
          color: equation.color,
        });
      }
    }

    let prevX = viewBox.xMin;
    let prevY = fn(prevX);
    let prevSlope = NaN;

    for (let s = 1; s <= samples; s += 1) {
      const curX = viewBox.xMin + s * step;
      const curY = fn(curX);

      if (!Number.isFinite(curY) || !Number.isFinite(prevY)) {
        prevX = curX;
        prevY = curY;
        prevSlope = NaN;
        continue;
      }

      // Root (X-intercept)
      if (prevY * curY <= 0 && Math.abs(curY - prevY) < yRange * 0.85) {
        let a = prevX;
        let b = curX;
        let fa = prevY;
        for (let iter = 0; iter < 18; iter += 1) {
          const mid = (a + b) / 2;
          const fm = fn(mid);
          if (!Number.isFinite(fm)) break;
          if (fa * fm <= 0) {
            b = mid;
          } else {
            a = mid;
            fa = fm;
          }
        }
        const rootX = (a + b) / 2;
        const rootY = fn(rootX);
        if (Number.isFinite(rootY) && Math.abs(rootY) < Math.max(1e-2, yRange * 2e-3)) {
          pushUnique({
            id: `root-${equation.id}-${s}`,
            x: Math.abs(rootX) < 1e-11 ? 0 : rootX,
            y: 0,
            type: "root",
            label: `(${formatCoordinate(rootX)}, 0)`,
            equationId: equation.id,
            color: equation.color,
          });
        }
      }

      // Extrema (slope sign change)
      const slope = (curY - prevY) / step;
      if (
        Number.isFinite(prevSlope) &&
        prevSlope * slope < 0 &&
        Math.abs(slope - prevSlope) < (yRange / xRange) * 45
      ) {
        const bracketLo = Math.max(viewBox.xMin, prevX - step);
        const bracketHi = curX;
        const ext = refineExtremum(fn, bracketLo, bracketHi, prevSlope > 0);
        if (ext && ext.y >= viewBox.yMin && ext.y <= viewBox.yMax) {
          pushUnique({
            id: `ext-${equation.id}-${s}`,
            x: ext.x,
            y: ext.y,
            type: prevSlope > 0 ? "max" : "min",
            label: `(${formatCoordinate(ext.x)}, ${formatCoordinate(ext.y)})`,
            equationId: equation.id,
            color: equation.color,
          });
        }
      }

      prevSlope = slope;
      prevX = curX;
      prevY = curY;
    }
  }

  // 3. Curve-Curve Intersections (explicit vs explicit)
  const ixSamples = 200;
  const ixStep = xRange / ixSamples;
  for (let i = 0; i < explicitCurves.length; i += 1) {
    for (let j = i + 1; j < explicitCurves.length; j += 1) {
      const A = explicitCurves[i];
      const B = explicitCurves[j];
      const fnA = (x: number) => evalExplicitAt(A.compiled.ast!, ctx, x, A.compiled.domainConditions);
      const fnB = (x: number) => evalExplicitAt(B.compiled.ast!, ctx, x, B.compiled.domainConditions);
      const diff = (x: number) => fnA(x) - fnB(x);

      let px = viewBox.xMin;
      let pd = diff(px);

      for (let s = 1; s <= ixSamples; s += 1) {
        const cx = viewBox.xMin + s * ixStep;
        const cd = diff(cx);
        if (Number.isFinite(pd) && Number.isFinite(cd) && pd * cd <= 0 && Math.abs(cd - pd) < yRange * 0.9) {
          let a = px;
          let b = cx;
          let fa = pd;
          for (let iter = 0; iter < 18; iter += 1) {
            const mid = (a + b) / 2;
            const fm = diff(mid);
            if (!Number.isFinite(fm)) break;
            if (fa * fm <= 0) {
              b = mid;
            } else {
              a = mid;
              fa = fm;
            }
          }
          const ix = (a + b) / 2;
          const ya = fnA(ix);
          const yb = fnB(ix);
          if (
            Number.isFinite(ya) &&
            Number.isFinite(yb) &&
            Math.abs(ya - yb) < Math.max(1e-2, yRange * 3e-3) &&
            ya >= viewBox.yMin &&
            ya <= viewBox.yMax
          ) {
            pushUnique({
              id: `ix-${A.equation.id}-${B.equation.id}-${s}`,
              x: ix,
              y: (ya + yb) / 2,
              type: "intersection",
              label: `(${formatCoordinate(ix)}, ${formatCoordinate((ya + yb) / 2)})`,
              equationId: A.equation.id,
              otherEquationId: B.equation.id,
              color: "#f8fafc",
            });
          }
        }
        px = cx;
        pd = cd;
      }
    }
  }

  // 4. Vertical line x = c intersections with explicit curves
  const verticalLines = items.filter(
    ({ equation, compiled }) =>
      equation.visible && !compiled.error && compiled.type === "vertical" && compiled.ast,
  );
  for (const vLine of verticalLines) {
    const xv = evaluateScalar(vLine.compiled.ast!, ctx);
    if (!Number.isFinite(xv) || xv < viewBox.xMin || xv > viewBox.xMax) continue;
    for (const curve of explicitCurves) {
      const yv = evalExplicitAt(curve.compiled.ast!, ctx, xv, curve.compiled.domainConditions);
      if (Number.isFinite(yv) && yv >= viewBox.yMin && yv <= viewBox.yMax) {
        pushUnique({
          id: `vix-${vLine.equation.id}-${curve.equation.id}`,
          x: xv,
          y: yv,
          type: "intersection",
          label: `(${formatCoordinate(xv)}, ${formatCoordinate(yv)})`,
          equationId: curve.equation.id,
          otherEquationId: vLine.equation.id,
          color: "#f8fafc",
        });
      }
    }
  }

  return points.slice(0, 60);
}

/** Solve linear system A * x = b via Gaussian elimination with partial pivoting. */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, idx) => [...row, b[idx]]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-12) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let c = col; c <= n; c += 1) M[col][c] /= pivot;

    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c += 1) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => row[n]);
}

function fitPolynomial(pts: { x: number; y: number }[], degree: number): number[] | null {
  const m = degree + 1;
  if (pts.length < m) return null;
  const A: number[][] = Array.from({ length: m }, () => Array(m).fill(0));
  const b: number[] = Array(m).fill(0);

  for (const p of pts) {
    for (let r = 0; r < m; r += 1) {
      const xr = Math.pow(p.x, r);
      b[r] += xr * p.y;
      for (let c = 0; c < m; c += 1) {
        A[r][c] += xr * Math.pow(p.x, c);
      }
    }
  }
  return solveLinearSystem(A, b);
}

function computeFitMetrics(
  pts: { x: number; y: number }[],
  fn: (x: number) => number,
): { r2: number; rmse: number } {
  const n = pts.length;
  const meanY = pts.reduce((acc, p) => acc + p.y, 0) / n;
  let ssRes = 0;
  let ssTot = 0;
  for (const p of pts) {
    const pred = fn(p.x);
    if (!Number.isFinite(pred)) return { r2: 0, rmse: NaN };
    ssRes += Math.pow(p.y - pred, 2);
    ssTot += Math.pow(p.y - meanY, 2);
  }
  const r2 = ssTot < 1e-14 ? (ssRes < 1e-14 ? 1 : 0) : Math.max(0, 1 - ssRes / ssTot);
  const rmse = Math.sqrt(ssRes / n);
  return { r2, rmse };
}

function fmtCoeff(n: number): string {
  if (Math.abs(n) < 1e-10) return "0";
  const rounded = Math.round(n * 10000) / 10000;
  return rounded.toString();
}

function fmtSignedTerm(coeff: number, suffix: string, isFirst = false): string {
  if (Math.abs(coeff) < 1e-9) return "";
  const absStr = fmtCoeff(Math.abs(coeff));
  const sign = coeff < 0 ? (isFirst ? "-" : " - ") : isFirst ? "" : " + ";
  return `${sign}${absStr}${suffix}`;
}

/** Fit linear, polynomial, exponential, power, or logarithmic regression on table rows. */
export function fitRegression(
  rows: TableRow[],
  model: RegressionModel,
): RegressionResult | null {
  if (model === "none") return null;
  const pts: { x: number; y: number }[] = [];
  for (const row of rows) {
    const x = Number(row.x.trim());
    const y = Number(row.y.trim());
    if (Number.isFinite(x) && Number.isFinite(y)) {
      pts.push({ x, y });
    }
  }
  if (pts.length < 2) return null;

  if (model === "linear") {
    const coeffs = fitPolynomial(pts, 1);
    if (!coeffs) return null;
    const [b, m] = coeffs;
    const fn = (x: number) => m * x + b;
    const { r2, rmse } = computeFitMetrics(pts, fn);
    const formulaText = `y = ${fmtCoeff(m)}*x${fmtSignedTerm(b, "")}`.trim();
    const latex = `y = ${fmtCoeff(m)}x${fmtSignedTerm(b, "")}`;
    return { model, fn, formulaText, latex, r2, rmse, n: pts.length };
  }

  if (model === "quadratic") {
    const coeffs = fitPolynomial(pts, 2);
    if (!coeffs) return null;
    const [c, b, a] = coeffs;
    const fn = (x: number) => a * x * x + b * x + c;
    const { r2, rmse } = computeFitMetrics(pts, fn);
    const formulaText = `y = ${fmtCoeff(a)}*x^2${fmtSignedTerm(b, "*x")}${fmtSignedTerm(c, "")}`;
    const latex = `y = ${fmtCoeff(a)}x^{2}${fmtSignedTerm(b, "x")}${fmtSignedTerm(c, "")}`;
    return { model, fn, formulaText, latex, r2, rmse, n: pts.length };
  }

  if (model === "cubic") {
    const coeffs = fitPolynomial(pts, 3);
    if (!coeffs) return null;
    const [d, c, b, a] = coeffs;
    const fn = (x: number) => a * x * x * x + b * x * x + c * x + d;
    const { r2, rmse } = computeFitMetrics(pts, fn);
    const formulaText = `y = ${fmtCoeff(a)}*x^3${fmtSignedTerm(b, "*x^2")}${fmtSignedTerm(c, "*x")}${fmtSignedTerm(d, "")}`;
    const latex = `y = ${fmtCoeff(a)}x^{3}${fmtSignedTerm(b, "x^{2}")}${fmtSignedTerm(c, "x")}${fmtSignedTerm(d, "")}`;
    return { model, fn, formulaText, latex, r2, rmse, n: pts.length };
  }

  if (model === "exponential") {
    const posPts = pts.filter((p) => p.y > 0).map((p) => ({ x: p.x, y: Math.log(p.y) }));
    const coeffs = fitPolynomial(posPts, 1);
    if (!coeffs) return null;
    const a = Math.exp(coeffs[0]);
    const b = coeffs[1];
    const fn = (x: number) => a * Math.exp(b * x);
    const { r2, rmse } = computeFitMetrics(pts, fn);
    const formulaText = `y = ${fmtCoeff(a)}*e^(${fmtCoeff(b)}*x)`;
    const latex = `y = ${fmtCoeff(a)}e^{${fmtCoeff(b)}x}`;
    return { model, fn, formulaText, latex, r2, rmse, n: pts.length };
  }

  if (model === "power") {
    const posPts = pts
      .filter((p) => p.x > 0 && p.y > 0)
      .map((p) => ({ x: Math.log(p.x), y: Math.log(p.y) }));
    const coeffs = fitPolynomial(posPts, 1);
    if (!coeffs) return null;
    const a = Math.exp(coeffs[0]);
    const b = coeffs[1];
    const fn = (x: number) => (x > 0 ? a * Math.pow(x, b) : NaN);
    const { r2, rmse } = computeFitMetrics(pts.filter((p) => p.x > 0), fn);
    const formulaText = `y = ${fmtCoeff(a)}*x^(${fmtCoeff(b)})`;
    const latex = `y = ${fmtCoeff(a)}x^{${fmtCoeff(b)}}`;
    return { model, fn, formulaText, latex, r2, rmse, n: pts.length };
  }

  if (model === "logarithmic") {
    const posPts = pts.filter((p) => p.x > 0).map((p) => ({ x: Math.log(p.x), y: p.y }));
    const coeffs = fitPolynomial(posPts, 1);
    if (!coeffs) return null;
    const [a, b] = coeffs;
    const fn = (x: number) => (x > 0 ? a + b * Math.log(x) : NaN);
    const { r2, rmse } = computeFitMetrics(pts.filter((p) => p.x > 0), fn);
    const formulaText = `y = ${fmtCoeff(a)}${fmtSignedTerm(b, "*ln(x)")}`;
    const latex = `y = ${fmtCoeff(a)}${fmtSignedTerm(b, "\\ln(x)")}`;
    return { model, fn, formulaText, latex, r2, rmse, n: pts.length };
  }

  return null;
}

export function parseTablePoints(rows: TableRow[]): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (const row of rows) {
    const x = Number(row.x.trim());
    const y = Number(row.y.trim());
    if (Number.isFinite(x) && Number.isFinite(y)) {
      pts.push({ x, y });
    }
  }
  return pts;
}
