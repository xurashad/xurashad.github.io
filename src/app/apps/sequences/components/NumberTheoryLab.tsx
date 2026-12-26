"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  checkSpecialMembership,
  computeCollatzTrajectory,
  divisorCount,
  eulerTotient,
  factorizeBigInt,
  isPrimeBigInt,
  nextPrimeBigInt,
  prevPrimeBigInt,
} from "../lib/numberTheory";

const INSPECTOR_PRESETS = [
  { label: "2³¹−1 (Mersenne)", val: "2147483647" },
  { label: "10⁹+7", val: "1000000007" },
  { label: "F(50)", val: "12586269025" },
  { label: "Euler #3", val: "600851475143" },
  { label: "Carmichael 561", val: "561" },
];

const COLLATZ_PRESETS = ["27", "871", "6171", "77031", "837799"];
const COLLATZ_COLORS = ["#fb7185", "#22d3ee", "#a78bfa"];

interface SerializedInspection {
  input: string;
  prime: boolean;
  factors: { prime: string; exp: number }[];
  tau: string;
  phi: string;
  nextP: string;
  prevP: string | null;
  special: {
    isFibonacci: boolean;
    isTriangular: boolean;
    isSquare: boolean;
    isCube: boolean;
    isPowerOfTwo: boolean;
    isPalindrome: boolean;
  };
}

interface SerializedCollatz {
  seed: string;
  steps: number;
  peak: string;
  oddSteps: number;
  evenSteps: number;
  truncated: boolean;
  trajectory: string[];
  logs: number[];
}

function buildLabWorkerSource(): string {
  return `
"use strict";
function isqrt(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}
function icbrt(n) {
  if (n < 0n) return -icbrt(-n);
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 3));
  while (true) {
    const y = (2n * x + n / (x * x)) / 3n;
    if (y >= x) return x;
    x = y;
  }
}
function gcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) { const t = x % y; x = y; y = t; }
  return x;
}
function modPow(base, exp, mod) {
  let res = 1n, b = ((base % mod) + mod) % mod, e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return res;
}
const BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
function isPrime(n) {
  if (n < 2n) return false;
  for (const p of BASES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  if (n < 1681n) return true;
  let d = n - 1n, s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  for (const a of BASES) {
    if (a >= n) break;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let comp = true;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) { comp = false; break; }
    }
    if (comp) return false;
  }
  return true;
}
function brent(n) {
  if ((n & 1n) === 0n) return 2n;
  for (let c = 1n; c < 32n; c++) {
    let y = 2n, r = 1n, q = 1n, g = 1n, ys = 2n, x = 2n;
    const m = 128n;
    const f = (v) => (v * v + c) % n;
    while (g === 1n) {
      x = y;
      for (let i = 0n; i < r; i++) y = f(y);
      let k = 0n;
      while (k < r && g === 1n) {
        ys = y;
        const lim = m < r - k ? m : r - k;
        for (let i = 0n; i < lim; i++) {
          y = f(y);
          q = (q * (x > y ? x - y : y - x)) % n;
        }
        g = gcd(q, n);
        k += m;
      }
      r <<= 1n;
    }
    if (g === n) {
      while (true) {
        ys = f(ys);
        g = gcd(x > ys ? x - ys : ys - x, n);
        if (g > 1n) break;
      }
    }
    if (g < n) return g;
  }
  return n;
}
function factorize(n) {
  if (n < 2n) return [];
  const counts = new Map();
  const add = (p) => counts.set(p, (counts.get(p) || 0) + 1);
  let rem = n;
  while ((rem & 1n) === 0n) { add(2n); rem >>= 1n; }
  for (let d = 3n; d * d <= rem && d <= 10000n; d += 2n) {
    while (rem % d === 0n) { add(d); rem /= d; }
  }
  const stack = rem > 1n ? [rem] : [];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur <= 1n) continue;
    if (isPrime(cur)) { add(cur); continue; }
    const f = brent(cur);
    if (f === cur) add(cur);
    else stack.push(f, cur / f);
  }
  return Array.from(counts.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([p, exp]) => ({ prime: p, exp }));
}
function nextPrime(n) {
  if (n < 2n) return 2n;
  let cur = n + 1n;
  if ((cur & 1n) === 0n && cur > 2n) cur += 1n;
  while (!isPrime(cur)) cur += 2n;
  return cur;
}
function prevPrime(n) {
  if (n <= 2n) return null;
  if (n === 3n) return 2n;
  let cur = n - 1n;
  if ((cur & 1n) === 0n) cur -= 1n;
  while (cur >= 3n && !isPrime(cur)) cur -= 2n;
  return cur >= 2n ? cur : 2n;
}
function isSq(n) { if (n < 0n) return false; const r = isqrt(n); return r * r === n; }
function bigLog10(s) {
  const head = s.slice(0, 15);
  const num = Number(head);
  if (!num || num <= 0) return 0;
  return Math.max(0, s.length - head.length + Math.log10(num));
}
self.onmessage = function(ev) {
  const { id, kind, value, seeds } = ev.data;
  try {
    if (kind === "inspect") {
      const n = BigInt(value);
      const prime = isPrime(n);
      const factors = n >= 2n ? factorize(n) : [];
      const tau = n === 1n ? 1n : factors.reduce((a, f) => a * BigInt(f.exp + 1), 1n);
      const phi = n === 1n ? 1n : factors.reduce((a, f) => a * (f.prime - 1n) * (f.prime ** BigInt(f.exp - 1)), 1n);
      const nextP = nextPrime(n).toString();
      const prev = prevPrime(n);
      const s = n.toString();
      const c = icbrt(n);
      const fiveN2 = 5n * n * n;
      const result = {
        input: s,
        prime,
        factors: factors.map((f) => ({ prime: f.prime.toString(), exp: f.exp })),
        tau: tau.toString(),
        phi: phi.toString(),
        nextP,
        prevP: prev ? prev.toString() : null,
        special: {
          isFibonacci: n >= 0n && (isSq(fiveN2 + 4n) || isSq(fiveN2 - 4n)),
          isTriangular: n >= 0n && isSq(8n * n + 1n),
          isSquare: isSq(n),
          isCube: c * c * c === n,
          isPowerOfTwo: n > 0n && (n & (n - 1n)) === 0n,
          isPalindrome: s === s.split("").reverse().join(""),
        },
      };
      self.postMessage({ id, ok: true, result });
    } else if (kind === "collatz") {
      const out = seeds.map((seedStr) => {
        let cur = BigInt(seedStr);
        if (cur < 1n) cur = 1n;
        let peak = cur, oddSteps = 0, evenSteps = 0, steps = 0;
        const trajectory = [cur.toString()];
        const logs = [bigLog10(cur.toString())];
        while (cur !== 1n && steps < 1200) {
          if ((cur & 1n) === 0n) { cur >>= 1n; evenSteps++; }
          else { cur = 3n * cur + 1n; oddSteps++; }
          if (cur > peak) peak = cur;
          const s = cur.toString();
          trajectory.push(s);
          logs.push(bigLog10(s));
          steps++;
        }
        return {
          seed: seedStr,
          steps,
          peak: peak.toString(),
          oddSteps,
          evenSteps,
          truncated: cur !== 1n,
          trajectory,
          logs,
        };
      });
      self.postMessage({ id, ok: true, result: out });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : String(err) });
  }
};
`;
}

function bigStrLog10Sync(s: string): number {
  const head = s.slice(0, 15);
  const num = Number(head);
  if (!num || num <= 0) return 0;
  return Math.max(0, s.length - head.length + Math.log10(num));
}

function runInspectSync(clean: string): SerializedInspection {
  const n = BigInt(clean);
  const prime = isPrimeBigInt(n);
  const factors = n >= 2n ? factorizeBigInt(n) : [];
  const tau = n === 1n ? 1n : divisorCount(factors);
  const phi = n === 1n ? 1n : eulerTotient(factors);
  const nextP = nextPrimeBigInt(n).toString();
  const prevP = prevPrimeBigInt(n);
  return {
    input: n.toString(),
    prime,
    factors: factors.map((f) => ({ prime: f.prime.toString(), exp: f.exp })),
    tau: tau.toString(),
    phi: phi.toString(),
    nextP,
    prevP: prevP ? prevP.toString() : null,
    special: checkSpecialMembership(n),
  };
}

function runCollatzSync(seeds: string[]): SerializedCollatz[] {
  return seeds.map((seedStr) => {
    const res = computeCollatzTrajectory(BigInt(seedStr), 1200);
    return {
      seed: seedStr,
      steps: res.steps,
      peak: res.peak.toString(),
      oddSteps: res.oddSteps,
      evenSteps: res.evenSteps,
      truncated: res.truncated,
      trajectory: res.trajectory,
      logs: res.trajectory.map(bigStrLog10Sync),
    };
  });
}

export function NumberTheoryLab() {
  const [numInput, setNumInput] = useState("600851475143");
  const [inspection, setInspection] = useState<SerializedInspection | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  // Up to 3 Collatz seeds overlaid simultaneously
  const [collatzSeeds, setCollatzSeeds] = useState<string[]>(["27", "871"]);
  const [collatzDraft, setCollatzDraft] = useState("6171");
  const [collatzResults, setCollatzResults] = useState<SerializedCollatz[]>([]);
  const [collatzLoading, setCollatzLoading] = useState(false);
  const [scrubStep, setScrubStep] = useState<number | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const reqIdRef = useRef(0);
  const callbacksRef = useRef(
    new Map<number, (payload: { ok: boolean; result?: unknown }) => void>()
  );

  // Lazily spawn & clean up pooled worker for NumberTheoryLab
  const postToWorker = (
    msg: Record<string, unknown>,
    cb: (payload: { ok: boolean; result?: unknown }) => void
  ): boolean => {
    if (typeof Worker === "undefined" || typeof Blob === "undefined") return false;
    try {
      if (!workerRef.current) {
        const src = buildLabWorkerSource();
        blobUrlRef.current = URL.createObjectURL(
          new Blob([src], { type: "application/javascript" })
        );
        const w = new Worker(blobUrlRef.current);
        w.onmessage = (ev) => {
          const { id, ok, result } = ev.data;
          const handler = callbacksRef.current.get(id);
          if (handler) {
            callbacksRef.current.delete(id);
            handler({ ok, result });
          }
        };
        w.onerror = () => {
          callbacksRef.current.clear();
          w.terminate();
          workerRef.current = null;
          if (blobUrlRef.current) {
            URL.revokeObjectURL(blobUrlRef.current);
            blobUrlRef.current = null;
          }
        };
        workerRef.current = w;
      }
      const id = ++reqIdRef.current;
      callbacksRef.current.set(id, cb);
      workerRef.current.postMessage({ ...msg, id });
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const callbacks = callbacksRef.current;
    return () => {
      callbacks.clear();
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  // Validated integer string
  const cleanNum = useMemo(() => {
    const c = numInput.replace(/[^\d]/g, "");
    if (!c || c.length > 26) return null;
    try {
      return BigInt(c) >= 1n ? c : null;
    } catch {
      return null;
    }
  }, [numInput]);

  // Debounced async factorization / primality check
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cleanNum) {
        if (!cancelled) {
          setInspection(null);
          setInspectLoading(false);
        }
        return;
      }
      if (!cancelled) setInspectLoading(true);
      const sent = postToWorker({ kind: "inspect", value: cleanNum }, (res) => {
        if (cancelled) return;
        setInspectLoading(false);
        if (res.ok && res.result) {
          setInspection(res.result as SerializedInspection);
        }
      });
      if (!sent && !cancelled) {
        try {
          setInspection(runInspectSync(cleanNum));
        } catch {
          setInspection(null);
        }
        setInspectLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanNum]);

  // Debounced async multi-seed Collatz trajectories
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (collatzSeeds.length === 0) {
        if (!cancelled) {
          setCollatzResults([]);
          setCollatzLoading(false);
        }
        return;
      }
      if (!cancelled) setCollatzLoading(true);
      const sent = postToWorker(
        { kind: "collatz", seeds: collatzSeeds },
        (res) => {
          if (cancelled) return;
          setCollatzLoading(false);
          if (res.ok && Array.isArray(res.result)) {
            setCollatzResults(res.result as SerializedCollatz[]);
          }
        }
      );
      if (!sent && !cancelled) {
        try {
          setCollatzResults(runCollatzSync(collatzSeeds));
        } catch {
          setCollatzResults([]);
        }
        setCollatzLoading(false);
      }
    }, 140);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [collatzSeeds]);

  const handleAddCollatzSeed = (raw: string) => {
    const clean = raw.replace(/[^\d]/g, "");
    if (!clean || clean.length > 18) return;
    try {
      const normalized = BigInt(clean).toString();
      if (BigInt(normalized) < 1n) return;
      setCollatzSeeds((prev) => {
        if (prev.includes(normalized)) return prev;
        if (prev.length >= 3) return [...prev.slice(1), normalized];
        return [...prev, normalized];
      });
      setCollatzDraft("");
    } catch {
      // ignore invalid
    }
  };

  const handleRemoveCollatzSeed = (seed: string) => {
    setCollatzSeeds((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s !== seed)));
  };

  const maxSteps = useMemo(
    () => Math.max(1, ...collatzResults.map((c) => c.logs.length - 1)),
    [collatzResults]
  );
  const maxLog = useMemo(
    () => Math.max(0.5, ...collatzResults.flatMap((c) => c.logs)),
    [collatzResults]
  );

  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      {/* LEFT: Primality, Factorization & Special Properties */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#0b0f1c]/90 backdrop-blur-md p-5 space-y-4">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shrink-0">
              <FlaskConical size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Primality &amp; Factorization Inspector
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Async Web Worker Miller–Rabin + Brent Pollard&apos;s Rho (up to 26 digits)
              </p>
            </div>
          </div>
          {inspectLoading && (
            <Loader2 size={16} className="animate-spin text-cyan-500 shrink-0" />
          )}
        </div>

        <input
          type="text"
          inputMode="numeric"
          value={numInput}
          onChange={(e) => setNumInput(e.target.value)}
          placeholder="Enter a positive integer…"
          aria-label="Integer to inspect"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/80 dark:bg-black/30 text-slate-900 dark:text-white font-mono text-base focus:outline-none focus:border-cyan-500/50"
        />

        <div className="flex flex-wrap gap-1.5">
          {INSPECTOR_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setNumInput(p.val)}
              className="min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-lg text-[10.5px] sm:text-[10px] font-mono border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              {p.label}
            </button>
          ))}
        </div>

        {!cleanNum ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enter a positive integer up to 26 digits to inspect its arithmetic structure.
          </p>
        ) : !inspection ? (
          <p className="text-xs font-mono text-slate-400 flex items-center gap-2">
            <Loader2 size={13} className="animate-spin" />
            Factorizing in background worker…
          </p>
        ) : (
          <div className="space-y-4">
            {/* Verdict banner */}
            <div
              className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                inspection.input === "1"
                  ? "border-slate-300 dark:border-white/15 bg-slate-100/70 dark:bg-white/[0.04]"
                  : inspection.prime
                    ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                {inspection.prime ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <ShieldAlert size={16} />
                )}
                {inspection.input === "1"
                  ? "1 is the Multiplicative Unit"
                  : inspection.prime
                    ? "Prime Number"
                    : "Composite Number"}
              </div>
              <span className="text-[11px] font-mono opacity-80">
                {inspection.input.length} digits
              </span>
            </div>

            {/* Prime factorization */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-white/[0.03] space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Prime Factorization
              </div>
              <div className="font-mono text-sm text-slate-900 dark:text-white break-all">
                {inspection.input === "1"
                  ? "1 (empty product)"
                  : inspection.factors
                      .map((f) => (f.exp === 1 ? f.prime : `${f.prime}^${f.exp}`))
                      .join(" × ")}
              </div>
            </div>

            {/* Arithmetic metrics */}
            <div className="grid grid-cols-2 gap-2.5 font-mono">
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-white/[0.03]">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Divisor Count τ(n)
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 break-all">
                  {inspection.tau}
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-white/[0.03]">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Euler&apos;s Totient φ(n)
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 break-all">
                  {inspection.phi}
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-white/[0.03]">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Previous Prime
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 break-all">
                  {inspection.prevP ?? "—"}
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-white/[0.03]">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Next Prime
                </div>
                <div className="text-xs font-bold text-cyan-700 dark:text-cyan-300 mt-0.5 break-all">
                  {inspection.nextP}
                </div>
              </div>
            </div>

            {/* Special memberships */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Sequence &amp; Structural Badges
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Fibonacci", hit: inspection.special.isFibonacci },
                  { label: "Triangular", hit: inspection.special.isTriangular },
                  { label: "Perfect Square", hit: inspection.special.isSquare },
                  { label: "Perfect Cube", hit: inspection.special.isCube },
                  { label: "Power of 2", hit: inspection.special.isPowerOfTwo },
                  { label: "Palindrome", hit: inspection.special.isPalindrome },
                ].map((b) => (
                  <span
                    key={b.label}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${
                      b.hit
                        ? "border-cyan-500/45 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold"
                        : "border-slate-200 dark:border-white/8 bg-slate-100/60 dark:bg-white/[0.02] text-slate-400 dark:text-slate-500 line-through"
                    }`}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Multi-Seed Collatz 3n + 1 Trajectory Comparison */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#0b0f1c]/90 backdrop-blur-md p-5 space-y-4">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0">
              <Activity size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Collatz (3n + 1) Multi-Seed Explorer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compare up to 3 BigInt hailstone trajectories overlaid on log₁₀ scale
              </p>
            </div>
          </div>
          {collatzLoading && (
            <Loader2 size={16} className="animate-spin text-rose-500 shrink-0" />
          )}
        </div>

        {/* Add Seed Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddCollatzSeed(collatzDraft);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            value={collatzDraft}
            onChange={(e) => setCollatzDraft(e.target.value)}
            placeholder="Add seed n ≥ 1 (max 3)…"
            aria-label="Add Collatz seed"
            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/80 dark:bg-black/30 text-slate-900 dark:text-white font-mono text-base focus:outline-none focus:border-rose-500/50"
          />
          <button
            type="submit"
            className="min-h-[40px] px-3.5 rounded-xl border border-rose-500/45 bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-500/25 inline-flex items-center gap-1 shrink-0"
          >
            <Plus size={14} />
            Compare
          </button>
        </form>

        {/* Active Seeds Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {collatzSeeds.map((seed, idx) => {
            const color = COLLATZ_COLORS[idx % COLLATZ_COLORS.length];
            return (
              <span
                key={seed}
                className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-mono border bg-slate-50 dark:bg-white/[0.04] text-slate-800 dark:text-slate-100"
                style={{ borderColor: `${color}88` }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span>n = {seed}</span>
                {collatzSeeds.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCollatzSeed(seed)}
                    aria-label={`Remove seed ${seed}`}
                    className="opacity-60 hover:opacity-100 ml-0.5"
                  >
                    <X size={12} />
                  </button>
                )}
              </span>
            );
          })}
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5">
          {COLLATZ_PRESETS.map((s) => {
            const active = collatzSeeds.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() =>
                  active ? handleRemoveCollatzSeed(s) : handleAddCollatzSeed(s)
                }
                className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-lg text-[10.5px] sm:text-[10px] font-mono border ${
                  active
                    ? "border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold"
                    : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300"
                }`}
              >
                {active ? "✓ " : "+ "}n = {Number(s).toLocaleString()}
              </button>
            );
          })}
        </div>

        {/* Overlay Comparison SVG Chart with Axes & Pointer Scrubbing */}
        {collatzResults.length > 0 && (() => {
          const W = 540;
          const H = 220;
          const padL = 38;
          const padR = 14;
          const padT = 16;
          const padB = 28;
          const pW = W - padL - padR;
          const pH = H - padT - padB;
          const xFor = (step: number) => padL + (step / Math.max(1, maxSteps)) * pW;
          const yFor = (lv: number) => padT + (1 - lv / maxLog) * pH;
          const activeStep = scrubStep !== null ? Math.min(maxSteps, Math.max(0, scrubStep)) : null;

          const handleScrub = (e: React.PointerEvent<SVGRectElement>) => {
            const svg = e.currentTarget.ownerSVGElement;
            if (!svg) return;
            const rect = svg.getBoundingClientRect();
            if (rect.width <= 0) return;
            const sx = ((e.clientX - rect.left) / rect.width) * W;
            const t = Math.max(0, Math.min(1, (sx - padL) / pW));
            setScrubStep(Math.round(t * maxSteps));
          };

          return (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-black/25 p-2">
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
                  {/* Y Gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = padT + (1 - t) * pH;
                    const lv = t * maxLog;
                    return (
                      <g key={t}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={W - padR}
                          y2={y}
                          className="stroke-slate-200 dark:stroke-white/[0.08]"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={padL - 5}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-slate-400 font-mono text-[9px]"
                        >
                          10^{lv.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}

                  {/* X Axis Ticks */}
                  {[0, 0.5, 1].map((t) => {
                    const s = Math.round(t * maxSteps);
                    return (
                      <text
                        key={t}
                        x={xFor(s)}
                        y={H - 8}
                        textAnchor={t === 0 ? "start" : t === 1 ? "end" : "middle"}
                        className="fill-slate-400 font-mono text-[9px]"
                      >
                        step {s}
                      </text>
                    );
                  })}

                  {/* Trajectory Paths */}
                  {collatzResults.map((res, idx) => {
                    const color = COLLATZ_COLORS[idx % COLLATZ_COLORS.length];
                    const d = res.logs
                      .map((lv, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(lv).toFixed(1)}`)
                      .join(" ");
                    return (
                      <path
                        key={res.seed}
                        d={d}
                        fill="none"
                        stroke={color}
                        strokeWidth={1.8}
                        strokeOpacity={0.92}
                      />
                    );
                  })}

                  {/* Scrubbing Crosshair + Dots */}
                  {activeStep !== null && (
                    <g className="pointer-events-none">
                      <line
                        x1={xFor(activeStep)}
                        y1={padT}
                        x2={xFor(activeStep)}
                        y2={padT + pH}
                        className="stroke-slate-400"
                        strokeDasharray="3 3"
                      />
                      {collatzResults.map((res, idx) => {
                        if (activeStep >= res.logs.length) return null;
                        const color = COLLATZ_COLORS[idx % COLLATZ_COLORS.length];
                        return (
                          <circle
                            key={res.seed}
                            cx={xFor(activeStep)}
                            cy={yFor(res.logs[activeStep])}
                            r={4}
                            fill={color}
                            stroke="#ffffff"
                            strokeWidth={1.4}
                          />
                        );
                      })}
                    </g>
                  )}

                  <rect
                    x={padL}
                    y={padT}
                    width={pW}
                    height={pH}
                    fill="transparent"
                    className="cursor-crosshair touch-none"
                    onPointerDown={handleScrub}
                    onPointerMove={(e) => {
                      if (e.pointerType === "mouse" || e.buttons > 0) handleScrub(e);
                    }}
                    onPointerLeave={() => setScrubStep(null)}
                  />
                </svg>

                {activeStep !== null && (
                  <div className="mt-1.5 px-2 py-1 rounded-lg bg-slate-200/70 dark:bg-white/[0.06] text-[10.5px] font-mono flex flex-wrap gap-x-3 gap-y-1">
                    <span className="font-semibold text-slate-800 dark:text-white">
                      Step {activeStep}:
                    </span>
                    {collatzResults.map((res, idx) => {
                      const val =
                        activeStep < res.trajectory.length
                          ? res.trajectory[activeStep]
                          : "1 (done)";
                      return (
                        <span
                          key={res.seed}
                          style={{ color: COLLATZ_COLORS[idx % COLLATZ_COLORS.length] }}
                        >
                          n={res.seed} → {val.length > 14 ? `${val.slice(0, 12)}…` : val}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Per-Seed Summary Metrics Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                <table className="w-full min-w-[340px] text-xs font-mono">
                  <thead className="bg-slate-100/80 dark:bg-white/[0.04] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="text-left py-2 px-2.5">Seed</th>
                      <th className="text-left py-2 px-2.5">Steps</th>
                      <th className="text-left py-2 px-2.5">Peak</th>
                      <th className="text-left py-2 px-2.5">Odd/Even</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                    {collatzResults.map((res, idx) => (
                      <tr key={res.seed}>
                        <td className="py-1.5 px-2.5 font-semibold whitespace-nowrap">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5"
                            style={{
                              backgroundColor: COLLATZ_COLORS[idx % COLLATZ_COLORS.length],
                            }}
                          />
                          {res.seed}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-800 dark:text-slate-100 whitespace-nowrap">
                          {res.steps}
                          {res.truncated ? "+" : ""}
                        </td>
                        <td className="py-1.5 px-2.5 text-rose-600 dark:text-rose-300 break-all max-w-[160px]">
                          {res.peak}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {res.oddSteps}/{res.evenSteps}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Primary seed trajectory preview */}
              <div className="max-h-24 overflow-y-auto p-3 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-black/25 text-xs font-mono text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                <span className="font-semibold text-slate-800 dark:text-white mr-1">
                  n={collatzResults[0].seed}:
                </span>
                {collatzResults[0].trajectory.slice(0, 80).join(" → ")}
                {collatzResults[0].trajectory.length > 80 && " → … → 1"}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
