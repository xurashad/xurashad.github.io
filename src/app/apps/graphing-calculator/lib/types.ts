/**
 * Types and utilities for the Desmos-like Graphing Calculator.
 */

export interface ViewBox {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export type EquationType = "explicit" | "implicit" | "vertical" | "point" | "inequality" | "slider";

export interface SliderData {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  isPlaying?: boolean;
}

export interface PointData {
  x: number;
  y: number;
  label?: string;
}

export interface Equation {
  id: number;
  text: string;
  color: string;
  visible: boolean;
  type: EquationType;
  fn: ((x: number, y?: number) => number) | null;
  error: string | null;
  inequalityOp?: "<" | "<=" | ">" | ">=";
  xVal?: number; // for vertical line x = c
  point?: PointData; // for (x, y)
  slider?: SliderData; // for a = 2
}

export interface KeyPoint {
  x: number;
  y: number;
  type: "root" | "intercept" | "min" | "max" | "point";
  label: string;
  equationId: number;
  color: string;
}

export const INITIAL_VIEWBOX: ViewBox = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

export const COLORS: string[] = [
  "#38bdf8", // Sky blue / Quantum
  "#ec4899", // Vivid pink / Rose
  "#22c55e", // Emerald green
  "#f59e0b", // Amber orange
  "#a855f7", // Nebula purple
  "#ef4444", // Crimson red
  "#06b6d4", // Cyan
  "#eab308", // Golden yellow
  "#6366f1", // Aurora indigo
  "#14b8a6", // Teal
];

export interface PresetCategory {
  category: string;
  items: { name: string; equation: string; desc?: string }[];
}

export const PRESET_CATEGORIES: PresetCategory[] = [
  {
    category: "Popular & Basics",
    items: [
      { name: "Sine Wave", equation: "sin(x)" },
      { name: "Parabola", equation: "x^2 - 4" },
      { name: "Cubic", equation: "x^3 - 3x" },
      { name: "Circle", equation: "x^2 + y^2 = 25" },
      { name: "Hyperbola", equation: "1/x" },
      { name: "Absolute Value", equation: "abs(x)" },
    ],
  },
  {
    category: "Trigonometry",
    items: [
      { name: "Cosine", equation: "cos(x)" },
      { name: "Tangent", equation: "tan(x)" },
      { name: "Damped Wave", equation: "e^(-0.2x) * sin(3x)" },
      { name: "Sinc Function", equation: "sin(x) / x" },
      { name: "Interference Grid", equation: "sin(x) * cos(y) = 0.5" },
    ],
  },
  {
    category: "Conics & Implicit",
    items: [
      { name: "Ellipse", equation: "x^2/16 + y^2/9 = 1" },
      { name: "Hyperbola", equation: "x^2 - y^2 = 4" },
      { name: "Folium of Descartes", equation: "x^3 + y^3 - 3*x*y = 0" },
      { name: "Circle Region", equation: "x^2 + y^2 <= 16" },
    ],
  },
  {
    category: "Curves & Art",
    items: [
      { name: "Heart Curve", equation: "(x^2 + y^2 - 1)^3 - x^2 * y^3 = 0" },
      { name: "Gaussian Bell", equation: "e^(-x^2)" },
      { name: "Ripple", equation: "sin(x^2 + y^2) = 0.5" },
      { name: "Inequality Wave", equation: "y <= sin(x)" },
      { name: "Point Target", equation: "(3, 4)" },
    ],
  },
];

type MathAst =
  | { kind: "num"; value: number }
  | { kind: "ident"; name: string }
  | { kind: "unary"; op: "+" | "-"; arg: MathAst }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "^"; left: MathAst; right: MathAst }
  | { kind: "call"; name: string; args: MathAst[] };

type Token =
  | { type: "num"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "^" }
  | { type: "lparen" }
  | { type: "rparen" }
  | { type: "comma" };

const MATH_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  arcsin: (v) => Math.asin(v),
  arccos: (v) => Math.acos(v),
  arctan: (v) => Math.atan(v),
  asin: (v) => Math.asin(v),
  acos: (v) => Math.acos(v),
  atan: (v) => Math.atan(v),
  sinh: (v) => Math.sinh(v),
  cosh: (v) => Math.cosh(v),
  tanh: (v) => Math.tanh(v),
  sin: (v) => Math.sin(v),
  cos: (v) => Math.cos(v),
  tan: (v) => Math.tan(v),
  sec: (v) => 1 / Math.cos(v),
  csc: (v) => 1 / Math.sin(v),
  cot: (v) => 1 / Math.tan(v),
  sqrt: (v) => Math.sqrt(v),
  cbrt: (v) => Math.cbrt(v),
  abs: (v) => Math.abs(v),
  exp: (v) => Math.exp(v),
  floor: (v) => Math.floor(v),
  ceil: (v) => Math.ceil(v),
  round: (v) => Math.round(v),
  sign: (v) => Math.sign(v),
  max: (...args) => Math.max(...args),
  min: (...args) => Math.min(...args),
  log10: (v) => Math.log10(v),
  log2: (v) => Math.log2(v),
  log: (v) => Math.log10(v),
  ln: (v) => Math.log(v),
};

const KNOWN_MULTI_CHAR_IDENTS = [
  ...Object.keys(MATH_FUNCTIONS),
  "pi",
].sort((a, b) => b.length - a.length);

function normalizeMathString(raw: string): string {
  return raw
    .trim()
    .replace(/π/g, "pi")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=");
}

/**
 * Pure tokenizer + recursive-descent parser for mathematical expressions.
 * Zero dynamic code execution (`eval` / `Function` is never used).
 */
function tokenizeMath(input: string): Token[] {
  const s = normalizeMathString(input);
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/\d/.test(ch) || (ch === "." && /\d/.test(s[i + 1] ?? ""))) {
      let end = i;
      while (end < s.length && /\d/.test(s[end])) end += 1;
      if (s[end] === ".") {
        end += 1;
        while (end < s.length && /\d/.test(s[end])) end += 1;
      }
      if ((s[end] === "e" || s[end] === "E") && /[+\-\d]/.test(s[end + 1] ?? "")) {
        end += 1;
        if (s[end] === "+" || s[end] === "-") end += 1;
        while (end < s.length && /\d/.test(s[end])) end += 1;
      }
      const num = Number(s.slice(i, end));
      if (!Number.isFinite(num)) throw new Error("Invalid number");
      rawTokens.push({ type: "num", value: num });
      i = end;
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let end = i;
      while (end < s.length && /[a-zA-Z0-9_]/.test(s[end])) end += 1;
      const word = s.slice(i, end);
      const lower = word.toLowerCase();

      if (KNOWN_MULTI_CHAR_IDENTS.includes(lower) || word.length === 1) {
        rawTokens.push({ type: "ident", value: lower === "pi" || lower in MATH_FUNCTIONS ? lower : word });
      } else {
        // Split implicit single-letter products like `ax` or `xy`
        let pos = 0;
        while (pos < word.length) {
          const restLower = word.slice(pos).toLowerCase();
          const matchedFn = KNOWN_MULTI_CHAR_IDENTS.find((k) => restLower.startsWith(k));
          if (matchedFn) {
            rawTokens.push({ type: "ident", value: matchedFn });
            pos += matchedFn.length;
          } else {
            rawTokens.push({ type: "ident", value: word[pos] });
            pos += 1;
          }
        }
      }
      i = end;
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
      rawTokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }
    if (ch === "(") {
      rawTokens.push({ type: "lparen" });
      i += 1;
      continue;
    }
    if (ch === ")") {
      rawTokens.push({ type: "rparen" });
      i += 1;
      continue;
    }
    if (ch === ",") {
      rawTokens.push({ type: "comma" });
      i += 1;
      continue;
    }

    throw new Error(`Unexpected character: ${ch}`);
  }

  // Insert implicit `*` tokens where mathematically valid:
  // e.g. 2x, 2(x), (x+1)(x-1), x(x+1), 2sin(x), x y
  const tokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx += 1) {
    const cur = rawTokens[idx];
    const prev = tokens[tokens.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === "num" ||
        prev.type === "rparen" ||
        (prev.type === "ident" && !(prev.value in MATH_FUNCTIONS));
      const curStartsValue =
        cur.type === "num" || cur.type === "ident" || cur.type === "lparen";
      if (prevEndsValue && curStartsValue) {
        tokens.push({ type: "op", value: "*" });
      }
    }
    tokens.push(cur);
  }
  return tokens;
}

function parseMathAst(input: string, allowedVars: Set<string>): MathAst {
  const tokens = tokenizeMath(input);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): MathAst => parseAddSub();

  const parseAddSub = (): MathAst => {
    let left = parseMulDiv();
    while (peek()?.type === "op" && (peek() as { value: string }).value.match(/^[+-]$/)) {
      const op = (consume() as { type: "op"; value: "+" | "-" }).value;
      const right = parseMulDiv();
      left = { kind: "binary", op, left, right };
    }
    return left;
  };

  const parseMulDiv = (): MathAst => {
    let left = parseUnary();
    while (peek()?.type === "op" && (peek() as { value: string }).value.match(/^[*/]$/)) {
      const op = (consume() as { type: "op"; value: "*" | "/" }).value;
      const right = parseUnary();
      left = { kind: "binary", op, left, right };
    }
    return left;
  };

  const parseUnary = (): MathAst => {
    const tok = peek();
    if (tok?.type === "op" && (tok.value === "+" || tok.value === "-")) {
      consume();
      return { kind: "unary", op: tok.value, arg: parseUnary() };
    }
    return parsePow();
  };

  const parsePow = (): MathAst => {
    const base = parsePrimary();
    const tok = peek();
    if (tok?.type === "op" && tok.value === "^") {
      consume();
      const exp = parseUnary();
      return { kind: "binary", op: "^", left: base, right: exp };
    }
    return base;
  };

  const parsePrimary = (): MathAst => {
    const tok = peek();
    if (!tok) throw new Error("Unexpected end of expression");

    if (tok.type === "num") {
      consume();
      return { kind: "num", value: tok.value };
    }

    if (tok.type === "ident") {
      consume();
      if (tok.value in MATH_FUNCTIONS) {
        if (peek()?.type !== "lparen") {
          throw new Error(`Expected '(' after ${tok.value}`);
        }
        consume();
        const args: MathAst[] = [];
        if (peek()?.type !== "rparen") {
          args.push(parseExpr());
          while (peek()?.type === "comma") {
            consume();
            args.push(parseExpr());
          }
        }
        if (peek()?.type !== "rparen") throw new Error("Missing ')'");
        consume();
        if (args.length === 0) throw new Error("Missing function argument");
        return { kind: "call", name: tok.value, args };
      }

      if (tok.value !== "pi" && tok.value !== "e" && !allowedVars.has(tok.value)) {
        throw new Error(`Unknown identifier: ${tok.value}`);
      }
      return { kind: "ident", name: tok.value };
    }

    if (tok.type === "lparen") {
      consume();
      const inner = parseExpr();
      if (peek()?.type !== "rparen") throw new Error("Missing ')'");
      consume();
      return inner;
    }

    throw new Error("Invalid syntax");
  };

  const ast = parseExpr();
  if (pos < tokens.length) {
    throw new Error("Unexpected trailing tokens");
  }
  return ast;
}

function evalMathAst(
  node: MathAst,
  x: number,
  y: number,
  sliders?: Record<string, number>,
): number {
  switch (node.kind) {
    case "num":
      return node.value;
    case "ident":
      if (node.name === "x") return x;
      if (node.name === "y") return y;
      if (node.name === "pi") return Math.PI;
      if (node.name === "e") return Math.E;
      if (sliders && Object.prototype.hasOwnProperty.call(sliders, node.name)) {
        const v = sliders[node.name];
        return Number.isFinite(v) ? v : NaN;
      }
      return NaN;
    case "unary": {
      const val = evalMathAst(node.arg, x, y, sliders);
      return node.op === "-" ? -val : val;
    }
    case "binary": {
      const l = evalMathAst(node.left, x, y, sliders);
      const r = evalMathAst(node.right, x, y, sliders);
      switch (node.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return l / r;
        case "^":
          return Math.pow(l, r);
      }
    }
    case "call": {
      const fn = MATH_FUNCTIONS[node.name];
      if (!fn) return NaN;
      if (node.args.length === 1) {
        return fn(evalMathAst(node.args[0], x, y, sliders));
      }
      return fn(...node.args.map((a) => evalMathAst(a, x, y, sliders)));
    }
  }
}

function astContainsIdent(node: MathAst, target: string): boolean {
  switch (node.kind) {
    case "num":
      return false;
    case "ident":
      return node.name === target;
    case "unary":
      return astContainsIdent(node.arg, target);
    case "binary":
      return astContainsIdent(node.left, target) || astContainsIdent(node.right, target);
    case "call":
      return node.args.some((a) => astContainsIdent(a, target));
  }
}

/**
 * Parse an equation string into a safe AST-backed evaluator with type detection.
 */
export function parseEquation(
  text: string,
  sliders?: Record<string, number>,
): Pick<Equation, "fn" | "error" | "type" | "inequalityOp" | "xVal" | "point" | "slider"> {
  const trimmed = normalizeMathString(text);
  if (!trimmed) {
    return { fn: null, error: null, type: "explicit" };
  }

  // 1. Check for Point: e.g. (2, 3) or ( -1.5 , 4 )
  const pointMatch = trimmed.match(/^\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)$/);
  if (pointMatch) {
    const px = parseFloat(pointMatch[1]);
    const py = parseFloat(pointMatch[2]);
    return {
      fn: null,
      error: null,
      type: "point",
      point: { x: px, y: py, label: `(${px}, ${py})` },
    };
  }

  // 2. Check for Slider assignment: e.g. a = 2, m = -1.5, k = 5
  const sliderMatch = trimmed.match(/^([a-zA-Z])\s*=\s*(-?\d+(?:\.\d+)?)$/);
  if (sliderMatch && sliderMatch[1] !== "x" && sliderMatch[1] !== "y") {
    const name = sliderMatch[1];
    const val = parseFloat(sliderMatch[2]);
    return {
      fn: null,
      error: null,
      type: "slider",
      slider: {
        name,
        value: val,
        min: -10,
        max: 10,
        step: 0.1,
      },
    };
  }

  // 3. Check for Vertical Line: x = 3 or x = -2.5
  const vertMatch = trimmed.match(/^x\s*=\s*(-?\d+(?:\.\d+)?)$/);
  if (vertMatch) {
    const xVal = parseFloat(vertMatch[1]);
    return {
      fn: null,
      error: null,
      type: "vertical",
      xVal,
    };
  }

  const sliderKeys = Object.keys(sliders ?? {});
  const explicitVars = new Set(["x", ...sliderKeys]);
  const implicitVars = new Set(["x", "y", ...sliderKeys]);
  const sliderSnapshot = sliders ? { ...sliders } : undefined;

  // 4. Check for Inequality: y < expr, y <= expr, y > expr, y >= expr
  const ineqMatch = trimmed.match(/^y\s*(<=|>=|<|>)\s*(.+)$/);
  if (ineqMatch) {
    const op = ineqMatch[1] as "<" | "<=" | ">" | ">=";
    const rhs = ineqMatch[2].trim();
    try {
      const ast = parseMathAst(rhs, explicitVars);
      const fn = (x: number) => evalMathAst(ast, x, 0, sliderSnapshot);
      return {
        fn,
        error: null,
        type: "inequality",
        inequalityOp: op,
      };
    } catch {
      return { fn: null, error: "Invalid inequality expression", type: "inequality" };
    }
  }

  // 5. Implicit or Explicit function
  try {
    const parts = trimmed.split("=");
    if (parts.length > 2) {
      return { fn: null, error: "Multiple '=' signs are not supported", type: "explicit" };
    }

    if (parts.length === 2) {
      const lhs = parts[0].trim();
      const rhs = parts[1].trim();
      if (!lhs || !rhs) {
        return { fn: null, error: "Invalid math expression", type: "explicit" };
      }

      // Explicit y = f(x)
      if (lhs === "y") {
        const rhsAst = parseMathAst(rhs, implicitVars);
        if (!astContainsIdent(rhsAst, "y")) {
          const fn = (x: number) => evalMathAst(rhsAst, x, 0, sliderSnapshot);
          return { fn, error: null, type: "explicit" };
        }
      }

      // Explicit f(x) = ...
      if (/^f\(x\)$/i.test(lhs)) {
        const rhsAst = parseMathAst(rhs, implicitVars);
        if (!astContainsIdent(rhsAst, "y")) {
          const fn = (x: number) => evalMathAst(rhsAst, x, 0, sliderSnapshot);
          return { fn, error: null, type: "explicit" };
        }
      }

      // Implicit f(x, y) = g(x, y)
      const leftAst = parseMathAst(lhs, implicitVars);
      const rightAst = parseMathAst(rhs, implicitVars);
      const combinedAst: MathAst = { kind: "binary", op: "-", left: leftAst, right: rightAst };
      const fn = (x: number, y = 0) => evalMathAst(combinedAst, x, y, sliderSnapshot);
      return { fn, error: null, type: "implicit" };
    }

    // parts.length === 1
    const ast = parseMathAst(trimmed, implicitVars);
    if (astContainsIdent(ast, "y")) {
      const fn = (x: number, y = 0) => evalMathAst(ast, x, y, sliderSnapshot);
      return { fn, error: null, type: "implicit" };
    }

    const fn = (x: number) => evalMathAst(ast, x, 0, sliderSnapshot);
    return { fn, error: null, type: "explicit" };
  } catch {
    return { fn: null, error: "Invalid math expression", type: "explicit" };
  }
}

/** "Nice" grid step for a given axis range. */
export function getNiceStep(range: number): { major: number; minor: number } {
  const exp = Math.floor(Math.log10(range));
  const m = range / Math.pow(10, exp);
  const majorUnit = m < 2 ? 0.2 : m < 5 ? 0.5 : 1;
  const major = majorUnit * Math.pow(10, exp);
  const minor = major / 5;
  return { major, minor };
}

/** Format a number nicely for axis tick labels. */
export function formatCoordinate(n: number): string {
  if (Math.abs(n) < 1e-10) return "0";
  if (Math.abs(n) >= 10000 || (Math.abs(n) < 0.001 && Math.abs(n) > 0)) {
    return n.toExponential(2);
  }
  // Trim trailing zeros from fixed precision
  const rounded = Math.round(n * 10000) / 10000;
  return rounded.toString();
}
