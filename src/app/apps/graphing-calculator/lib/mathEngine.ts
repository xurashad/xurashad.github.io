/**
 * Zero-eval AST Math Compiler, Evaluator & LaTeX Formatter.
 * Supports explicit, x=f(y), implicit, 2D implicit & chained inequalities,
 * polar r=f(theta), parametric (x(t), y(t)), dynamic points, named functions f(x),
 * numerical derivatives f'(x) & d/dx, definite integrals, sum/prod series,
 * domain restrictions {...}, Greek variables, RAD/DEG angle mode, and KaTeX output.
 */

import type { AngleMode, EquationType, InequalityOp } from "./types";

export type MathAst =
  | { kind: "num"; value: number }
  | { kind: "ident"; name: string }
  | { kind: "unary"; op: "+" | "-"; arg: MathAst }
  | { kind: "postfix"; op: "!"; arg: MathAst }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "^" | "%"; left: MathAst; right: MathAst }
  | { kind: "call"; name: string; args: MathAst[]; derivOrder?: 0 | 1 | 2 }
  | { kind: "deriv"; body: MathAst; varName: string; order: 1 | 2 }
  | { kind: "integral"; body: MathAst; lower: MathAst; upper: MathAst; dummyVar: string }
  | { kind: "series"; op: "sum" | "prod"; idxVar: string; lower: MathAst; upper: MathAst; body: MathAst };

export interface EvalContext {
  x: number;
  y: number;
  t: number;
  theta: number;
  sliders: Record<string, number>;
  locals?: Record<string, number>;
  functions: Record<string, { param: string; ast: MathAst }>;
  angleMode: AngleMode;
  depth?: number;
}

export interface DomainCondition {
  evalSatisfied: (ctx: EvalContext) => boolean;
  ast: MathAst; // satisfied when evalAst(ast) >= 0 (or > 0 if strict)
  isStrict: boolean;
}

export interface CompiledExpression {
  type: EquationType;
  error: string | null;
  missingParams: string[];
  ast?: MathAst;
  astX?: MathAst;
  astY?: MathAst;
  fnName?: string;
  fnParam?: string;
  inequalityOp?: InequalityOp;
  isStrict?: boolean;
  domainConditions?: DomainCondition[];
  sliderInit?: { name: string; value: number };
  pointLabel?: string;
  isChainedInequality?: boolean;
}

type Token =
  | { type: "num"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "^" | "%" }
  | { type: "bang" }
  | { type: "prime"; count: 1 | 2 }
  | { type: "lparen" }
  | { type: "rparen" }
  | { type: "comma" };

export const GREEK_NAMES = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
  "eta",
  "theta",
  "kappa",
  "lambda",
  "mu",
  "nu",
  "xi",
  "rho",
  "sigma",
  "tau",
  "phi",
  "chi",
  "psi",
  "omega",
] as const;

const RESERVED_CONSTANTS = new Set(["pi", "tau", "e", "phi", "inf"]);
const PLOTTING_VARS = new Set(["x", "y", "t", "theta", "r"]);

/** Built-in scalar/math functions (angle-aware trig resolved at eval time). */
const DIRECT_FUNCTIONS = new Set([
  "sin",
  "cos",
  "tan",
  "sec",
  "csc",
  "cot",
  "asin",
  "acos",
  "atan",
  "arcsin",
  "arccos",
  "arctan",
  "atan2",
  "sinh",
  "cosh",
  "tanh",
  "asinh",
  "acosh",
  "atanh",
  "sqrt",
  "cbrt",
  "abs",
  "exp",
  "ln",
  "log",
  "log2",
  "log10",
  "floor",
  "ceil",
  "round",
  "sign",
  "max",
  "min",
  "mod",
  "hypot",
  "erf",
  "gamma",
  "ncr",
  "npr",
  "clamp",
  "frac",
]);

const SPECIAL_FORMS = new Set(["deriv", "integral", "int", "sum", "prod"]);

const ALL_BUILTIN_FUNCS = new Set([...DIRECT_FUNCTIONS, ...SPECIAL_FORMS]);

const KNOWN_MULTI_CHAR_IDENTS = [
  ...ALL_BUILTIN_FUNCS,
  ...GREEK_NAMES,
  "pi",
  "inf",
].sort((a, b) => b.length - a.length);

// 16-point Gauss-Legendre quadrature nodes and weights on [-1, 1]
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

function gammaFn(z: number): number {
  if (!Number.isFinite(z)) return NaN;
  if (z < 0.5) {
    const s = Math.sin(Math.PI * z);
    if (Math.abs(s) < 1e-15) return NaN;
    return Math.PI / (s * gammaFn(1 - z));
  }
  const p = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406,
    12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  const z1 = z - 1;
  let x = 0.9999999999998099;
  for (let i = 0; i < p.length; i += 1) {
    x += p[i] / (z1 + i + 1);
  }
  const t = z1 + p.length - 0.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, z1 + 0.5) * Math.exp(-t) * x;
}

function factorialFn(n: number): number {
  if (!Number.isFinite(n)) return NaN;
  if (n >= 0 && Math.abs(n - Math.round(n)) < 1e-10) {
    const k = Math.round(n);
    if (k > 170) return Infinity;
    let res = 1;
    for (let i = 2; i <= k; i += 1) res *= i;
    return res;
  }
  if (n < 0 && Math.abs(n - Math.round(n)) < 1e-10) return NaN;
  return gammaFn(n + 1);
}

function erfFn(x: number): number {
  if (!Number.isFinite(x)) return NaN;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function nCrFn(n: number, r: number): number {
  const ni = Math.round(n);
  const ri = Math.round(r);
  if (ri < 0 || ni < 0 || ri > ni) return 0;
  const k = Math.min(ri, ni - ri);
  let res = 1;
  for (let i = 1; i <= k; i += 1) {
    res = (res * (ni - k + i)) / i;
  }
  return Math.round(res);
}

function nPrFn(n: number, r: number): number {
  const ni = Math.round(n);
  const ri = Math.round(r);
  if (ri < 0 || ni < 0 || ri > ni) return 0;
  let res = 1;
  for (let i = 0; i < ri; i += 1) res *= ni - i;
  return res;
}

/** Rewrite balanced `fn^exp(arg)` into `(fn(arg))^exp` cleanly. */
function rewriteTrigPowers(input: string): string {
  const regex =
    /\b(arcsin|arccos|arctan|asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|sec|csc|cot|ln|log)\s*\^\s*(\(?-?\d+(?:\.\d+)?\)?)\s*\(/gi;
  let out = input;
  let match: RegExpExecArray | null;
  let guard = 0;
  while ((match = regex.exec(out)) !== null && guard < 32) {
    guard += 1;
    const start = match.index;
    const fnName = match[1];
    const expStr = match[2];
    const openParenIdx = start + match[0].length - 1;
    let depth = 1;
    let endIdx = openParenIdx + 1;
    while (endIdx < out.length && depth > 0) {
      if (out[endIdx] === "(") depth += 1;
      else if (out[endIdx] === ")") depth -= 1;
      endIdx += 1;
    }
    if (depth !== 0) break;
    const inner = out.slice(openParenIdx + 1, endIdx - 1);
    const replacement = `(${fnName}(${inner}))^${expStr}`;
    out = out.slice(0, start) + replacement + out.slice(endIdx);
    regex.lastIndex = 0;
  }
  return out;
}

export function normalizeMathString(raw: string): string {
  let s = raw
    .trim()
    .replace(/π/g, "pi")
    .replace(/θ/g, "theta")
    .replace(/τ/g, "tau")
    .replace(/φ/g, "phi")
    .replace(/α/g, "alpha")
    .replace(/β/g, "beta")
    .replace(/γ/g, "gamma")
    .replace(/δ/g, "delta")
    .replace(/λ/g, "lambda")
    .replace(/ω/g, "omega")
    .replace(/×|·/g, "*")
    .replace(/÷/g, "/")
    .replace(/−|–/g, "-")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/√\(/g, "sqrt(")
    .replace(/√([a-zA-Z0-9.]+)/g, "sqrt($1)");

  // Rewrite d/dx(...) -> deriv(...)
  s = s.replace(/\bd\s*\/\s*d([a-zA-Z])\s*\(/g, "deriv(");
  s = rewriteTrigPowers(s);
  return s;
}

function tokenizeMath(
  input: string,
  definedFunctions: Set<string>,
): Token[] {
  const s = normalizeMathString(input);
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    // Number literal (fixes scientific notation: only consume `e`/`E` when matching /^[eE][+-]?\d/)
    if (/\d/.test(ch) || (ch === "." && /\d/.test(s[i + 1] ?? ""))) {
      let end = i;
      while (end < s.length && /\d/.test(s[end])) end += 1;
      if (s[end] === ".") {
        end += 1;
        while (end < s.length && /\d/.test(s[end])) end += 1;
      }
      if (/^[eE][+-]?\d/.test(s.slice(end))) {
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

    // Identifier / Function / Greek / Subscripted variable / Implicit product
    if (/[a-zA-Z]/.test(ch)) {
      let end = i;
      while (end < s.length && /[a-zA-Z0-9_]/.test(s[end])) end += 1;
      const word = s.slice(i, end);
      const lower = word.toLowerCase();

      if (
        ALL_BUILTIN_FUNCS.has(lower) ||
        RESERVED_CONSTANTS.has(lower) ||
        GREEK_NAMES.includes(lower as (typeof GREEK_NAMES)[number]) ||
        lower === "theta"
      ) {
        rawTokens.push({ type: "ident", value: lower });
      } else if (
        definedFunctions.has(word) ||
        word.length === 1 ||
        /^[a-zA-Z]_[a-zA-Z0-9]+$/.test(word)
      ) {
        rawTokens.push({ type: "ident", value: word });
      } else {
        // Greedily split implicit products like `ax`, `2xy`, `sinx`, `cos(theta)`
        let pos = 0;
        while (pos < word.length) {
          const rest = word.slice(pos);
          const restLower = rest.toLowerCase();
          const matchedBuiltin = KNOWN_MULTI_CHAR_IDENTS.find((k) =>
            restLower.startsWith(k),
          );
          if (matchedBuiltin) {
            rawTokens.push({ type: "ident", value: matchedBuiltin });
            pos += matchedBuiltin.length;
          } else {
            rawTokens.push({ type: "ident", value: word[pos] });
            pos += 1;
          }
        }
      }
      i = end;

      // Capture immediate prime notation f'(x) or f''(x)
      if (s[i] === "'") {
        if (s[i + 1] === "'") {
          rawTokens.push({ type: "prime", count: 2 });
          i += 2;
        } else {
          rawTokens.push({ type: "prime", count: 1 });
          i += 1;
        }
      }
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^" || ch === "%") {
      rawTokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }
    if (ch === "!") {
      rawTokens.push({ type: "bang" });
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

  // Insert implicit `*` where mathematically valid
  const tokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx += 1) {
    const cur = rawTokens[idx];
    const prev = tokens[tokens.length - 1];
    if (prev) {
      const prevIsFuncName =
        prev.type === "ident" &&
        ((ALL_BUILTIN_FUNCS.has(prev.value) &&
          !(prev.value === "gamma" && cur.type !== "lparen")) ||
          definedFunctions.has(prev.value));
      const prevEndsValue =
        prev.type === "num" ||
        prev.type === "rparen" ||
        prev.type === "bang" ||
        (prev.type === "ident" && !prevIsFuncName);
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

function parseMathAst(
  input: string,
  definedFunctions: Set<string>,
): MathAst {
  const tokens = tokenizeMath(input, definedFunctions);
  if (tokens.length === 0) throw new Error("Empty expression");
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): MathAst => parseAddSub();

  const parseAddSub = (): MathAst => {
    let left = parseMulDiv();
    while (peek()?.type === "op" && ((peek() as { value: string }).value === "+" || (peek() as { value: string }).value === "-")) {
      const op = (consume() as { type: "op"; value: "+" | "-" }).value;
      const right = parseMulDiv();
      left = { kind: "binary", op, left, right };
    }
    return left;
  };

  const parseMulDiv = (): MathAst => {
    let left = parseUnary();
    while (
      peek()?.type === "op" &&
      ((peek() as { value: string }).value === "*" ||
        (peek() as { value: string }).value === "/" ||
        (peek() as { value: string }).value === "%")
    ) {
      const op = (consume() as { type: "op"; value: "*" | "/" | "%" }).value;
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
    const base = parsePostfix();
    const tok = peek();
    if (tok?.type === "op" && tok.value === "^") {
      consume();
      const exp = parseUnary();
      return { kind: "binary", op: "^", left: base, right: exp };
    }
    return base;
  };

  const parsePostfix = (): MathAst => {
    let node = parsePrimary();
    while (peek()?.type === "bang") {
      consume();
      node = { kind: "postfix", op: "!", arg: node };
    }
    return node;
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

      let primeCount: 0 | 1 | 2 = 0;
      if (peek()?.type === "prime") {
        primeCount = (consume() as { type: "prime"; count: 1 | 2 }).count;
      }

      const isUserFn = definedFunctions.has(tok.value);
      const isBuiltin =
        ALL_BUILTIN_FUNCS.has(tok.value) &&
        !(tok.value === "gamma" && peek()?.type !== "lparen");

      if (primeCount > 0 && !isUserFn) {
        throw new Error(`'${tok.value}' is not a defined function`);
      }

      if (isBuiltin || isUserFn) {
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

        if (tok.value === "deriv") {
          if (args.length < 1 || args.length > 2) {
            throw new Error("deriv(expr [, var]) expects 1 or 2 arguments");
          }
          const varName =
            args[1]?.kind === "ident" ? args[1].name : "x";
          return { kind: "deriv", body: args[0], varName, order: 1 };
        }

        if (tok.value === "integral" || tok.value === "int") {
          if (args.length < 3 || args.length > 4) {
            throw new Error("integral(expr, a, b [, var]) expects 3 or 4 arguments");
          }
          let dummyVar = "t";
          if (args[3]?.kind === "ident") {
            dummyVar = args[3].name;
          } else {
            const used = collectIdents(args[0]);
            if (used.has("t") && !used.has("x")) dummyVar = "t";
            else if (used.has("u") && !used.has("x")) dummyVar = "u";
            else dummyVar = "x";
          }
          return {
            kind: "integral",
            body: args[0],
            lower: args[1],
            upper: args[2],
            dummyVar,
          };
        }

        if (tok.value === "sum" || tok.value === "prod") {
          if (args.length !== 4 || args[0].kind !== "ident") {
            throw new Error(`${tok.value}(k, start, end, expr) expects 4 arguments`);
          }
          return {
            kind: "series",
            op: tok.value,
            idxVar: args[0].name,
            lower: args[1],
            upper: args[2],
            body: args[3],
          };
        }

        if (args.length === 0) throw new Error("Missing function argument");
        return {
          kind: "call",
          name: tok.value,
          args,
          derivOrder: primeCount,
        };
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

function collectIdents(node: MathAst, bound = new Set<string>(), out = new Set<string>()): Set<string> {
  switch (node.kind) {
    case "num":
      return out;
    case "ident":
      if (!bound.has(node.name)) out.add(node.name);
      return out;
    case "unary":
    case "postfix":
      return collectIdents(node.arg, bound, out);
    case "binary":
      collectIdents(node.left, bound, out);
      collectIdents(node.right, bound, out);
      return out;
    case "call":
      for (const a of node.args) collectIdents(a, bound, out);
      return out;
    case "deriv": {
      const next = new Set(bound);
      next.add(node.varName);
      return collectIdents(node.body, next, out);
    }
    case "integral": {
      collectIdents(node.lower, bound, out);
      collectIdents(node.upper, bound, out);
      const next = new Set(bound);
      next.add(node.dummyVar);
      return collectIdents(node.body, next, out);
    }
    case "series": {
      collectIdents(node.lower, bound, out);
      collectIdents(node.upper, bound, out);
      const next = new Set(bound);
      next.add(node.idxVar);
      return collectIdents(node.body, next, out);
    }
  }
}

function evalBuiltinCall(name: string, args: number[], angleMode: AngleMode): number {
  const toRad = angleMode === "deg" ? Math.PI / 180 : 1;
  const fromRad = angleMode === "deg" ? 180 / Math.PI : 1;
  const v = args[0];

  switch (name) {
    case "sin":
      return Math.sin(v * toRad);
    case "cos":
      return Math.cos(v * toRad);
    case "tan":
      return Math.tan(v * toRad);
    case "sec":
      return 1 / Math.cos(v * toRad);
    case "csc":
      return 1 / Math.sin(v * toRad);
    case "cot":
      return 1 / Math.tan(v * toRad);
    case "asin":
    case "arcsin":
      return Math.asin(v) * fromRad;
    case "acos":
    case "arccos":
      return Math.acos(v) * fromRad;
    case "atan":
    case "arctan":
      return Math.atan(v) * fromRad;
    case "atan2":
      return Math.atan2(v, args[1] ?? 0) * fromRad;
    case "sinh":
      return Math.sinh(v);
    case "cosh":
      return Math.cosh(v);
    case "tanh":
      return Math.tanh(v);
    case "asinh":
      return Math.asinh(v);
    case "acosh":
      return Math.acosh(v);
    case "atanh":
      return Math.atanh(v);
    case "sqrt":
      return Math.sqrt(v);
    case "cbrt":
      return Math.cbrt(v);
    case "abs":
      return Math.abs(v);
    case "exp":
      return Math.exp(v);
    case "ln":
      return Math.log(v);
    case "log":
    case "log10":
      return Math.log10(v);
    case "log2":
      return Math.log2(v);
    case "floor":
      return Math.floor(v);
    case "ceil":
      return Math.ceil(v);
    case "round":
      return Math.round(v);
    case "sign":
      return Math.sign(v);
    case "max":
      return Math.max(...args);
    case "min":
      return Math.min(...args);
    case "mod": {
      const m = args[1];
      if (!Number.isFinite(m) || m === 0) return NaN;
      return ((v % m) + m) % m;
    }
    case "hypot":
      return Math.hypot(...args);
    case "erf":
      return erfFn(v);
    case "gamma":
      return gammaFn(v);
    case "ncr":
      return nCrFn(v, args[1] ?? 0);
    case "npr":
      return nPrFn(v, args[1] ?? 0);
    case "clamp":
      return Math.max(args[1] ?? 0, Math.min(args[2] ?? 1, v));
    case "frac":
      return v - Math.floor(v);
    default:
      return NaN;
  }
}

export function evalAst(node: MathAst, ctx: EvalContext): number {
  const depth = ctx.depth ?? 0;
  if (depth > 12) return NaN;

  switch (node.kind) {
    case "num":
      return node.value;
    case "ident": {
      if (ctx.locals && Object.prototype.hasOwnProperty.call(ctx.locals, node.name)) {
        return ctx.locals[node.name];
      }
      if (node.name === "x") return ctx.x;
      if (node.name === "y") return ctx.y;
      if (node.name === "t") return ctx.t;
      if (node.name === "theta") return ctx.theta;
      if (node.name === "pi") return Math.PI;
      if (node.name === "tau") return Math.PI * 2;
      if (node.name === "e") return Math.E;
      if (node.name === "phi") return (1 + Math.sqrt(5)) / 2;
      if (node.name === "inf") return Infinity;
      if (Object.prototype.hasOwnProperty.call(ctx.sliders, node.name)) {
        const val = ctx.sliders[node.name];
        return Number.isFinite(val) ? val : NaN;
      }
      return NaN;
    }
    case "unary": {
      const val = evalAst(node.arg, ctx);
      return node.op === "-" ? -val : val;
    }
    case "postfix": {
      const val = evalAst(node.arg, ctx);
      return factorialFn(val);
    }
    case "binary": {
      const l = evalAst(node.left, ctx);
      const r = evalAst(node.right, ctx);
      switch (node.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return l / r;
        case "%":
          return r === 0 ? NaN : ((l % r) + r) % r;
        case "^":
          return Math.pow(l, r);
      }
    }
    case "call": {
      const argVals = node.args.map((a) => evalAst(a, ctx));
      if (argVals.some((v) => !Number.isFinite(v))) return NaN;

      const userFn = ctx.functions[node.name];
      if (userFn) {
        const val = argVals[0];
        const callAt = (paramVal: number) =>
          evalAst(userFn.ast, {
            ...ctx,
            depth: depth + 1,
            locals: { ...ctx.locals, [userFn.param]: paramVal },
          });

        if (!node.derivOrder) {
          return callAt(val);
        }
        if (node.derivOrder === 1) {
          const h = Math.max(1e-4, Math.abs(val) * 1e-4);
          const d1 = (callAt(val + h) - callAt(val - h)) / (2 * h);
          const d2 = (callAt(val + h / 2) - callAt(val - h / 2)) / h;
          return (4 * d2 - d1) / 3;
        }
        // 2nd derivative
        const h = Math.max(1e-3, Math.abs(val) * 1e-3);
        return (callAt(val + h) - 2 * callAt(val) + callAt(val - h)) / (h * h);
      }

      return evalBuiltinCall(node.name, argVals, ctx.angleMode);
    }
    case "deriv": {
      const baseVal =
        node.varName === "x"
          ? ctx.x
          : node.varName === "t"
            ? ctx.t
            : node.varName === "theta"
              ? ctx.theta
              : ctx.locals?.[node.varName] ?? ctx.x;
      const h = Math.max(1e-4, Math.abs(baseVal) * 1e-4);
      const evalAt = (v: number) =>
        evalAst(node.body, {
          ...ctx,
          depth: depth + 1,
          x: node.varName === "x" ? v : ctx.x,
          t: node.varName === "t" ? v : ctx.t,
          theta: node.varName === "theta" ? v : ctx.theta,
          locals: { ...ctx.locals, [node.varName]: v },
        });
      const d1 = (evalAt(baseVal + h) - evalAt(baseVal - h)) / (2 * h);
      const d2 = (evalAt(baseVal + h / 2) - evalAt(baseVal - h / 2)) / h;
      return (4 * d2 - d1) / 3;
    }
    case "integral": {
      const a = evalAst(node.lower, ctx);
      const b = evalAst(node.upper, ctx);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
      if (Math.abs(b - a) < 1e-14) return 0;
      const sign = b < a ? -1 : 1;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const subintervals = 8;
      const dx = (hi - lo) / subintervals;
      let total = 0;

      for (let s = 0; s < subintervals; s += 1) {
        const subA = lo + s * dx;
        const subB = subA + dx;
        const half = 0.5 * (subB - subA);
        const mid = 0.5 * (subA + subB);
        let sum = 0;
        for (let k = 0; k < 16; k += 1) {
          const sample = mid + half * GL16_NODES[k];
          const val = evalAst(node.body, {
            ...ctx,
            depth: depth + 1,
            x: node.dummyVar === "x" ? sample : ctx.x,
            t: node.dummyVar === "t" ? sample : ctx.t,
            locals: { ...ctx.locals, [node.dummyVar]: sample },
          });
          if (!Number.isFinite(val)) return NaN;
          sum += GL16_WEIGHTS[k] * val;
        }
        total += half * sum;
      }
      return sign * total;
    }
    case "series": {
      const loRaw = evalAst(node.lower, ctx);
      const hiRaw = evalAst(node.upper, ctx);
      if (!Number.isFinite(loRaw) || !Number.isFinite(hiRaw)) return NaN;
      const lo = Math.round(loRaw);
      const hi = Math.round(hiRaw);
      if (hi < lo) return node.op === "sum" ? 0 : 1;
      const count = Math.min(400, hi - lo + 1);
      let acc = node.op === "sum" ? 0 : 1;
      for (let i = 0; i < count; i += 1) {
        const kVal = lo + i;
        const term = evalAst(node.body, {
          ...ctx,
          depth: depth + 1,
          locals: { ...ctx.locals, [node.idxVar]: kVal },
        });
        if (!Number.isFinite(term)) return NaN;
        if (node.op === "sum") acc += term;
        else acc *= term;
      }
      return acc;
    }
  }
}

/** Split a string on top-level delimiter (outside parentheses). */
function splitTopLevel(input: string, delimiter: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < input.length; i += 1) {
    const c = input[i];
    if (c === "(") depth += 1;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0 && c === delimiter) {
      parts.push(input.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(input.slice(start));
  return parts;
}

interface RelationSegment {
  lhs: string;
  op: InequalityOp;
  rhs: string;
}

/** Parse single or chained top-level inequalities like `a <= x <= b` or `y <= sin(x)`. */
function parseTopLevelInequalities(input: string): RelationSegment[] | null {
  const matches: { index: number; len: number; op: InequalityOp }[] = [];
  let depth = 0;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      const two = input.slice(i, i + 2);
      if (two === "<=" || two === ">=") {
        matches.push({ index: i, len: 2, op: two });
        i += 1;
      } else if (ch === "<" || ch === ">") {
        matches.push({ index: i, len: 1, op: ch });
      }
    }
  }
  if (matches.length === 0) return null;

  const segments: RelationSegment[] = [];
  for (let i = 0; i < matches.length; i += 1) {
    const prevEnd = i === 0 ? 0 : matches[i - 1].index + matches[i - 1].len;
    const nextStart =
      i === matches.length - 1 ? input.length : matches[i + 1].index;
    const lhs = input.slice(prevEnd, matches[i].index).trim();
    const rhs = input.slice(matches[i].index + matches[i].len, nextStart).trim();
    segments.push({ lhs, op: matches[i].op, rhs });
  }
  return segments;
}

function relationToPositiveAst(
  lhsAst: MathAst,
  op: InequalityOp,
  rhsAst: MathAst,
): { ast: MathAst; isStrict: boolean } {
  // Region is satisfied when result >= 0 (or > 0 if strict)
  if (op === "<" || op === "<=") {
    return {
      ast: { kind: "binary", op: "-", left: rhsAst, right: lhsAst },
      isStrict: op === "<",
    };
  }
  return {
    ast: { kind: "binary", op: "-", left: lhsAst, right: rhsAst },
    isStrict: op === ">",
  };
}

function parseDomainRestriction(
  domainRaw: string,
  definedFunctions: Set<string>,
): { conditions: DomainCondition[]; idents: Set<string> } {
  const clauses = splitTopLevel(domainRaw, ",").map((c) => c.trim()).filter(Boolean);
  const conditions: DomainCondition[] = [];
  const idents = new Set<string>();

  for (const clause of clauses) {
    const rels = parseTopLevelInequalities(clause);
    if (!rels) throw new Error("Invalid domain condition");
    for (const rel of rels) {
      if (!rel.lhs || !rel.rhs) throw new Error("Invalid domain condition");
      const lAst = parseMathAst(rel.lhs, definedFunctions);
      const rAst = parseMathAst(rel.rhs, definedFunctions);
      collectIdents(lAst, new Set(), idents);
      collectIdents(rAst, new Set(), idents);
      const { ast, isStrict } = relationToPositiveAst(lAst, rel.op, rAst);
      conditions.push({
        ast,
        isStrict,
        evalSatisfied: (ctx: EvalContext) => {
          const val = evalAst(ast, ctx);
          if (!Number.isFinite(val)) return false;
          return isStrict ? val > 0 : val >= 0;
        },
      });
    }
  }
  return { conditions, idents };
}

function findMissingParams(
  usedIdents: Set<string>,
  definedFunctions: Set<string>,
  definedSliders: Set<string>,
): string[] {
  const missing: string[] = [];
  for (const id of usedIdents) {
    if (
      PLOTTING_VARS.has(id) ||
      RESERVED_CONSTANTS.has(id) ||
      (ALL_BUILTIN_FUNCS.has(id) &&
        !GREEK_NAMES.includes(id as (typeof GREEK_NAMES)[number])) ||
      definedFunctions.has(id) ||
      definedSliders.has(id)
    ) {
      continue;
    }
    missing.push(id);
  }
  return missing;
}

export function extractDefinedFunctionSignature(
  rawText: string,
): { name: string; param: string } | null {
  const normalized = normalizeMathString(rawText);
  const stripped = normalized.replace(/\{[^{}]*\}\s*$/, "").trim();
  const match = stripped.match(/^([a-zA-Z][a-zA-Z0-9_]*)\(\s*([a-zA-Z])\s*\)\s*=/);
  if (!match) return null;
  const fnName = match[1];
  const param = match[2];
  if (
    ALL_BUILTIN_FUNCS.has(fnName.toLowerCase()) ||
    RESERVED_CONSTANTS.has(fnName.toLowerCase()) ||
    fnName === "x" ||
    fnName === "y" ||
    fnName === "r"
  ) {
    return null;
  }
  return { name: fnName, param };
}

export function extractDefinedSliderName(rawText: string): string | null {
  const normalized = normalizeMathString(rawText);
  const match = normalized.match(/^([a-zA-Z][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
  if (!match) return null;
  const name = match[1];
  const rhs = match[2].trim();
  const lower = name.toLowerCase();
  if (
    PLOTTING_VARS.has(lower) ||
    RESERVED_CONSTANTS.has(lower) ||
    (ALL_BUILTIN_FUNCS.has(lower) &&
      !GREEK_NAMES.includes(lower as (typeof GREEK_NAMES)[number]))
  ) {
    return null;
  }
  // Ensure it's a valid slider name (single letter, Greek name, or subscripted) and RHS doesn't use x/y/t/theta/r
  const isValidName =
    name.length === 1 ||
    GREEK_NAMES.includes(lower as (typeof GREEK_NAMES)[number]) ||
    /^[a-zA-Z]_[a-zA-Z0-9]+$/.test(name);
  if (!isValidName) return null;
  if (/\b(x|y|t|theta|r)\b/.test(rhs)) return null;
  return name;
}

export function compileScalarExpression(
  rawText: string,
  definedFunctions: Set<string>,
  definedSliders: Set<string>,
): { ast: MathAst | null; error: string | null } {
  try {
    const ast = parseMathAst(rawText, definedFunctions);
    const idents = collectIdents(ast);
    const missing = findMissingParams(idents, definedFunctions, definedSliders);
    if (missing.length > 0) {
      return { ast: null, error: `Unknown: ${missing.join(", ")}` };
    }
    return { ast, error: null };
  } catch (err) {
    return {
      ast: null,
      error: err instanceof Error ? err.message : "Invalid scalar expression",
    };
  }
}

export function compileExpression(
  rawText: string,
  definedFunctions: Set<string>,
  definedSliders: Set<string>,
): CompiledExpression {
  const normalized = normalizeMathString(rawText);
  if (!normalized) {
    return { type: "explicit", error: null, missingParams: [] };
  }

  try {
    // 1. Extract trailing domain restriction {...}
    let body = normalized;
    let domainConditions: DomainCondition[] | undefined;
    const domainIdents = new Set<string>();

    if (body.endsWith("}")) {
      const openBrace = body.lastIndexOf("{");
      if (openBrace > 0) {
        const domainStr = body.slice(openBrace + 1, -1).trim();
        body = body.slice(0, openBrace).trim();
        if (domainStr) {
          const parsedDomain = parseDomainRestriction(domainStr, definedFunctions);
          domainConditions = parsedDomain.conditions;
          for (const id of parsedDomain.idents) domainIdents.add(id);
        }
      }
    }

    if (!body) {
      return { type: "explicit", error: "Empty expression before domain", missingParams: [] };
    }

    // 2. Check for Point or Parametric: `(exprA, exprB)` or `P = (exprA, exprB)`
    let tupleRaw = body;
    let customPointLabel: string | undefined;
    const labeledTupleMatch = body.match(/^([A-Z][a-zA-Z0-9_]*)\s*=\s*(\(.+\))$/);
    if (labeledTupleMatch) {
      customPointLabel = labeledTupleMatch[1];
      tupleRaw = labeledTupleMatch[2];
    }

    if (tupleRaw.startsWith("(") && tupleRaw.endsWith(")")) {
      // Verify outer parens wrap the entire tuple
      let depth = 0;
      let wrapsWhole = true;
      for (let i = 0; i < tupleRaw.length - 1; i += 1) {
        if (tupleRaw[i] === "(") depth += 1;
        else if (tupleRaw[i] === ")") {
          depth -= 1;
          if (depth === 0) {
            wrapsWhole = false;
            break;
          }
        }
      }
      if (wrapsWhole) {
        const inner = tupleRaw.slice(1, -1);
        const tupleParts = splitTopLevel(inner, ",");
        if (tupleParts.length === 2) {
          const astX = parseMathAst(tupleParts[0], definedFunctions);
          const astY = parseMathAst(tupleParts[1], definedFunctions);
          const idents = new Set([
            ...collectIdents(astX),
            ...collectIdents(astY),
            ...domainIdents,
          ]);
          const missingParams = findMissingParams(idents, definedFunctions, definedSliders);
          if (idents.has("t")) {
            return {
              type: "parametric",
              error: null,
              missingParams,
              astX,
              astY,
              domainConditions,
            };
          }
          return {
            type: "point",
            error: null,
            missingParams,
            astX,
            astY,
            pointLabel: customPointLabel,
            domainConditions,
          };
        }
      }
    }

    // 3. Named function definition: `f(x) = ...`
    const fnSig = extractDefinedFunctionSignature(body);
    if (fnSig) {
      const eqIdx = body.indexOf("=");
      const rhs = body.slice(eqIdx + 1).trim();
      if (!rhs) return { type: "function", error: "Missing function body", missingParams: [] };
      const ast = parseMathAst(rhs, definedFunctions);
      const idents = new Set([...collectIdents(ast), ...domainIdents]);
      idents.delete(fnSig.param);
      const missingParams = findMissingParams(idents, definedFunctions, definedSliders);
      return {
        type: "function",
        error: null,
        missingParams,
        ast,
        fnName: fnSig.name,
        fnParam: fnSig.param,
        domainConditions,
      };
    }

    // 4. Inequalities (single or chained)
    const rels = parseTopLevelInequalities(body);
    if (rels) {
      if (rels.some((r) => !r.lhs || !r.rhs)) {
        return { type: "inequality", error: "Invalid inequality", missingParams: [] };
      }

      if (rels.length === 1) {
        const { lhs, op, rhs } = rels[0];
        const rAst = parseMathAst(rhs, definedFunctions);
        const rIdents = collectIdents(rAst);

        if (lhs === "y" && !rIdents.has("y")) {
          const idents = new Set([...rIdents, ...domainIdents]);
          return {
            type: "inequality",
            error: null,
            missingParams: findMissingParams(idents, definedFunctions, definedSliders),
            ast: rAst,
            inequalityOp: op,
            isStrict: op === "<" || op === ">",
            domainConditions,
          };
        }

        if (lhs === "x" && !rIdents.has("x")) {
          const idents = new Set([...rIdents, ...domainIdents]);
          return {
            type: "inequality-y",
            error: null,
            missingParams: findMissingParams(idents, definedFunctions, definedSliders),
            ast: rAst,
            inequalityOp: op,
            isStrict: op === "<" || op === ">",
            domainConditions,
          };
        }
      }

      // General 2D implicit or chained inequality: convert to min(F1, F2, ...) >= 0
      const parsedTerms: { ast: MathAst; isStrict: boolean }[] = [];
      const allIdents = new Set([...domainIdents]);
      for (const rel of rels) {
        const lAst = parseMathAst(rel.lhs, definedFunctions);
        const rAst = parseMathAst(rel.rhs, definedFunctions);
        collectIdents(lAst, new Set(), allIdents);
        collectIdents(rAst, new Set(), allIdents);
        parsedTerms.push(relationToPositiveAst(lAst, rel.op, rAst));
      }
      const combinedAst: MathAst =
        parsedTerms.length === 1
          ? parsedTerms[0].ast
          : {
              kind: "call",
              name: "min",
              args: parsedTerms.map((t) => t.ast),
            };
      return {
        type: "implicit-inequality",
        error: null,
        missingParams: findMissingParams(allIdents, definedFunctions, definedSliders),
        ast: combinedAst,
        isStrict: parsedTerms.some((t) => t.isStrict),
        isChainedInequality: parsedTerms.length > 1,
        domainConditions,
      };
    }

    // 5. Equations with `=`
    const eqParts = splitTopLevel(body, "=");
    if (eqParts.length > 2) {
      return { type: "explicit", error: "Multiple '=' signs are not supported", missingParams: [] };
    }

    if (eqParts.length === 2) {
      const lhs = eqParts[0].trim();
      const rhs = eqParts[1].trim();
      if (!lhs || !rhs) {
        return { type: "explicit", error: "Invalid equation", missingParams: [] };
      }

      // Polar: r = f(theta)
      if (lhs === "r") {
        const rAst = parseMathAst(rhs, definedFunctions);
        const idents = new Set([...collectIdents(rAst), ...domainIdents]);
        return {
          type: "polar",
          error: null,
          missingParams: findMissingParams(idents, definedFunctions, definedSliders),
          ast: rAst,
          domainConditions,
        };
      }

      // Slider check: `a = 2`, `omega = pi/2` (no free x, y, t, theta, r)
      const sliderName = extractDefinedSliderName(body);
      if (sliderName && !domainConditions) {
        const rAst = parseMathAst(rhs, definedFunctions);
        const rIdents = collectIdents(rAst);
        const hasPlotVar = [...PLOTTING_VARS].some((v) => rIdents.has(v));
        const missing = findMissingParams(rIdents, definedFunctions, definedSliders);
        if (!hasPlotVar && missing.length === 0) {
          const val = evalAst(rAst, {
            x: 0,
            y: 0,
            t: 0,
            theta: 0,
            sliders: {},
            functions: {},
            angleMode: "rad",
          });
          if (Number.isFinite(val)) {
            return {
              type: "slider",
              error: null,
              missingParams: [],
              ast: rAst,
              sliderInit: { name: sliderName, value: val },
            };
          }
        }
      }

      const lAst = parseMathAst(lhs, definedFunctions);
      const rAst = parseMathAst(rhs, definedFunctions);
      const lIdents = collectIdents(lAst);
      const rIdents = collectIdents(rAst);

      // Explicit y = f(x)
      if (lhs === "y" && !rIdents.has("y")) {
        const idents = new Set([...rIdents, ...domainIdents]);
        return {
          type: rIdents.has("x") ? "explicit" : "horizontal",
          error: null,
          missingParams: findMissingParams(idents, definedFunctions, definedSliders),
          ast: rAst,
          domainConditions,
        };
      }

      // Vertical x = c or Inverse Explicit x = f(y)
      if (lhs === "x" && !rIdents.has("x")) {
        const idents = new Set([...rIdents, ...domainIdents]);
        const missingParams = findMissingParams(idents, definedFunctions, definedSliders);
        const isConst = !rIdents.has("y") && missingParams.length === 0;
        return {
          type: isConst ? "vertical" : "explicit-y",
          error: null,
          missingParams,
          ast: rAst,
          domainConditions,
        };
      }

      // General Implicit f(x, y) = g(x, y)
      const allIdents = new Set([...lIdents, ...rIdents, ...domainIdents]);
      return {
        type: "implicit",
        error: null,
        missingParams: findMissingParams(allIdents, definedFunctions, definedSliders),
        ast: { kind: "binary", op: "-", left: lAst, right: rAst },
        domainConditions,
      };
    }

    // 6. Standalone expression (no `=`)
    const ast = parseMathAst(body, definedFunctions);
    const idents = new Set([...collectIdents(ast), ...domainIdents]);
    const missingParams = findMissingParams(idents, definedFunctions, definedSliders);

    if (idents.has("y")) {
      return {
        type: "implicit",
        error: null,
        missingParams,
        ast,
        domainConditions,
      };
    }

    if (idents.has("theta") && !idents.has("x")) {
      return {
        type: "polar",
        error: null,
        missingParams,
        ast,
        domainConditions,
      };
    }

    if (idents.has("x") || domainConditions) {
      return {
        type: "explicit",
        error: null,
        missingParams,
        ast,
        domainConditions,
      };
    }

    // Pure scalar / constant calculation (e.g., `2+2`, `integral(sin(x), 0, pi)`, `f(2)`)
    return {
      type: "constant",
      error: null,
      missingParams,
      ast,
    };
  } catch (err) {
    return {
      type: "explicit",
      error: err instanceof Error ? err.message : "Invalid syntax",
      missingParams: [],
    };
  }
}

/** Convert user expression text into clean LaTeX for KaTeX preview. Never throws. */
export function expressionToLatex(rawText: string): string {
  try {
    let s = rawText.trim();
    if (!s) return "";

    // Separate trailing domain restriction {...}
    let domainPart = "";
    if (s.endsWith("}")) {
      const idx = s.lastIndexOf("{");
      if (idx > 0) {
        domainPart = s.slice(idx + 1, -1).trim();
        s = s.slice(0, idx).trim();
      }
    }

    const formatFragment = (frag: string): string => {
      let f = frag
        .replace(/≤|<=/g, " \\le ")
        .replace(/≥|>=/g, " \\ge ")
        .replace(/!=/g, " \\ne ")
        .replace(/\*/g, " \\cdot ")
        .replace(/π|\bpi\b/g, "\\pi ")
        .replace(/θ|\btheta\b/g, "\\theta ")
        .replace(/τ|\btau\b/g, "\\tau ")
        .replace(/φ|\bphi\b/g, "\\phi ")
        .replace(/α|\balpha\b/g, "\\alpha ")
        .replace(/β|\bbeta\b/g, "\\beta ")
        .replace(/γ|\bgamma\b/g, "\\gamma ")
        .replace(/δ|\bdelta\b/g, "\\delta ")
        .replace(/λ|\blambda\b/g, "\\lambda ")
        .replace(/ω|\bomega\b/g, "\\omega ")
        .replace(/σ|\bsigma\b/g, "\\sigma ")
        .replace(/μ|\bmu\b/g, "\\mu ")
        .replace(/∞|\binf\b/g, "\\infty ");

      // Replace simple sqrt(...)
      f = f.replace(/\bsqrt\(([^()]+)\)/g, "\\sqrt{$1}");
      // Replace abs(...)
      f = f.replace(/\babs\(([^()]+)\)/g, "\\left|$1\\right|");
      // Replace d/dx(...)
      f = f.replace(/\bd\s*\/\s*d([a-zA-Z])\s*\(([^()]+)\)/g, "\\frac{d}{d$1}\\left($2\\right)");
      // Replace integral(expr, a, b)
      f = f.replace(
        /\bintegral\(([^,()]+),\s*([^,()]+),\s*([^,()]+)\)/g,
        "\\int_{$2}^{$3} $1\\,dx",
      );
      // Replace sum(k, a, b, body) & prod(k, a, b, body)
      f = f.replace(
        /\bsum\(\s*([a-zA-Z])\s*,\s*([^,()]+),\s*([^,()]+),\s*([^)]+)\)/g,
        "\\sum_{$1=$2}^{$3} $4",
      );
      f = f.replace(
        /\bprod\(\s*([a-zA-Z])\s*,\s*([^,()]+),\s*([^,()]+),\s*([^)]+)\)/g,
        "\\prod_{$1=$2}^{$3} $4",
      );

      // Standard trig & log functions
      f = f.replace(
        /\b(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|sec|csc|cot|ln|log)\b/g,
        "\\$1",
      );

      // Parenthesized exponents ^(expr) -> ^{expr}
      f = f.replace(/\^\(([^()]+)\)/g, "^{$1}");
      f = f.replace(/\^(-?\d+(?:\.\d+)?|-?[a-zA-Z])/g, "^{$1}");

      // Simple fractions a/b -> \frac{a}{b}
      f = f.replace(
        /(\\[a-zA-Z]+(?:\{[^}]+\})?|[a-zA-Z0-9.]+(?:\^\{[^}]+\})?)\s*\/\s*(\\[a-zA-Z]+(?:\{[^}]+\})?|\([^()]+\)|[a-zA-Z0-9.]+(?:\^\{[^}]+\})?)/g,
        (_, num, den) => {
          const cleanDen =
            den.startsWith("(") && den.endsWith(")") ? den.slice(1, -1) : den;
          return `\\frac{${num}}{${cleanDen}}`;
        },
      );

      return f;
    };

    const mainLatex = formatFragment(s);
    if (domainPart) {
      return `${mainLatex}\\;\\left\\{\\,${formatFragment(domainPart)}\\,\\right\\}`;
    }
    return mainLatex;
  } catch {
    return rawText;
  }
}
