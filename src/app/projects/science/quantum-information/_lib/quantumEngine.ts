export interface Complex {
  re: number;
  im: number;
}

export const c = (re: number, im = 0): Complex => ({ re, im });
export const cAdd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
export const cSub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
export const cMul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
export const cConj = (a: Complex): Complex => ({ re: a.re, im: -a.im });
export const cAbs2 = (a: Complex): number => a.re * a.re + a.im * a.im;
export const cAbs = (a: Complex): number => Math.sqrt(cAbs2(a));
export const cArg = (a: Complex): number => Math.atan2(a.im, a.re);

export type Gate1Name = "H" | "X" | "Y" | "Z" | "S" | "T" | "Rx" | "Ry" | "Rz";
export type CircuitGateType =
  | "I"
  | "H"
  | "X"
  | "Y"
  | "Z"
  | "S"
  | "T"
  | "Ry4"
  | "CNOT"
  | "CZ"
  | "SWAP";

export type Mat2 = [[Complex, Complex], [Complex, Complex]];

const INV_SQRT2 = 1 / Math.sqrt(2);

export function getGateMatrix(name: Gate1Name, angle = Math.PI / 4): Mat2 {
  switch (name) {
    case "H":
      return [
        [c(INV_SQRT2), c(INV_SQRT2)],
        [c(INV_SQRT2), c(-INV_SQRT2)],
      ];
    case "X":
      return [
        [c(0), c(1)],
        [c(1), c(0)],
      ];
    case "Y":
      return [
        [c(0), c(0, -1)],
        [c(0, 1), c(0)],
      ];
    case "Z":
      return [
        [c(1), c(0)],
        [c(0), c(-1)],
      ];
    case "S":
      return [
        [c(1), c(0)],
        [c(0), c(0, 1)],
      ];
    case "T":
      return [
        [c(1), c(0)],
        [c(0), c(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4))],
      ];
    case "Rx": {
      const ca = Math.cos(angle / 2);
      const sa = Math.sin(angle / 2);
      return [
        [c(ca), c(0, -sa)],
        [c(0, -sa), c(ca)],
      ];
    }
    case "Ry": {
      const ca = Math.cos(angle / 2);
      const sa = Math.sin(angle / 2);
      return [
        [c(ca), c(-sa)],
        [c(sa), c(ca)],
      ];
    }
    case "Rz":
      return [
        [c(Math.cos(-angle / 2), Math.sin(-angle / 2)), c(0)],
        [c(0), c(Math.cos(angle / 2), Math.sin(angle / 2))],
      ];
  }
}

export function applyMat2ToState(state: [Complex, Complex], U: Mat2): [Complex, Complex] {
  return [
    cAdd(cMul(U[0][0], state[0]), cMul(U[0][1], state[1])),
    cAdd(cMul(U[1][0], state[0]), cMul(U[1][1], state[1])),
  ];
}

export interface BlochInfo {
  x: number;
  y: number;
  z: number;
  r: number;
  purity: number;
  entropyBits: number;
  rho: Mat2;
}

export function stateToBlochWithNoise(
  theta: number,
  phi: number,
  depolarizing: number,
  dephasing: number,
  ampDamping: number,
): BlochInfo {
  let x = Math.sin(theta) * Math.cos(phi);
  let y = Math.sin(theta) * Math.sin(phi);
  let z = Math.cos(theta);

  // 1. Amplitude damping (gamma1)
  const g1 = Math.max(0, Math.min(1, ampDamping));
  const sq1 = Math.sqrt(1 - g1);
  x *= sq1;
  y *= sq1;
  z = z * (1 - g1) + g1;

  // 2. Phase damping (gamma_phi)
  const gp = Math.max(0, Math.min(1, dephasing));
  const sqp = Math.sqrt(1 - gp);
  x *= sqp;
  y *= sqp;

  // 3. Depolarizing channel (p)
  const p = Math.max(0, Math.min(1, depolarizing));
  x *= 1 - p;
  y *= 1 - p;
  z *= 1 - p;

  const r = Math.min(1, Math.sqrt(x * x + y * y + z * z));
  const purity = 0.5 * (1 + r * r);
  const l1 = Math.max(0, Math.min(1, 0.5 * (1 + r)));
  const l2 = Math.max(0, Math.min(1, 0.5 * (1 - r)));
  const h = (val: number) => (val <= 1e-12 ? 0 : -val * Math.log2(val));
  const entropyBits = h(l1) + h(l2);

  const rho: Mat2 = [
    [c(0.5 * (1 + z)), c(0.5 * x, -0.5 * y)],
    [c(0.5 * x, 0.5 * y), c(0.5 * (1 - z))],
  ];

  return { x, y, z, r, purity, entropyBits, rho };
}

export function initZeroState(nQubits: number): Complex[] {
  const size = 1 << nQubits;
  const st: Complex[] = Array.from({ length: size }, () => c(0));
  st[0] = c(1);
  return st;
}

export function apply1QubitGate(state: Complex[], nQubits: number, target: number, U: Mat2): Complex[] {
  const out = state.map((v) => ({ ...v }));
  const bit = 1 << (nQubits - 1 - target);
  for (let i = 0; i < state.length; i++) {
    if ((i & bit) !== 0) continue;
    const j = i | bit;
    const a = state[i];
    const b = state[j];
    out[i] = cAdd(cMul(U[0][0], a), cMul(U[0][1], b));
    out[j] = cAdd(cMul(U[1][0], a), cMul(U[1][1], b));
  }
  return out;
}

export function applyCNOT(state: Complex[], nQubits: number, control: number, target: number): Complex[] {
  if (control === target) return state;
  const out = state.map((v) => ({ ...v }));
  const cBit = 1 << (nQubits - 1 - control);
  const tBit = 1 << (nQubits - 1 - target);
  for (let i = 0; i < state.length; i++) {
    if ((i & cBit) !== 0 && (i & tBit) === 0) {
      const j = i | tBit;
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
  }
  return out;
}

export function applyCZ(state: Complex[], nQubits: number, control: number, target: number): Complex[] {
  if (control === target) return state;
  const out = state.map((v) => ({ ...v }));
  const cBit = 1 << (nQubits - 1 - control);
  const tBit = 1 << (nQubits - 1 - target);
  for (let i = 0; i < state.length; i++) {
    if ((i & cBit) !== 0 && (i & tBit) !== 0) {
      out[i] = c(-out[i].re, -out[i].im);
    }
  }
  return out;
}

export function applySWAP(state: Complex[], nQubits: number, q1: number, q2: number): Complex[] {
  if (q1 === q2) return state;
  const out = state.map((v) => ({ ...v }));
  const b1 = 1 << (nQubits - 1 - q1);
  const b2 = 1 << (nQubits - 1 - q2);
  for (let i = 0; i < state.length; i++) {
    const v1 = (i & b1) !== 0;
    const v2 = (i & b2) !== 0;
    if (!v1 && v2) {
      const j = (i | b1) & ~b2;
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
  }
  return out;
}

export function reducedQubitEntropy(state: Complex[], nQubits: number, qubit: number): number {
  const bit = 1 << (nQubits - 1 - qubit);
  let r00 = 0;
  let r11 = 0;
  let r01 = c(0);
  for (let i = 0; i < state.length; i++) {
    if ((i & bit) !== 0) continue;
    const j = i | bit;
    r00 += cAbs2(state[i]);
    r11 += cAbs2(state[j]);
    r01 = cAdd(r01, cMul(state[i], cConj(state[j])));
  }
  const diff = r00 - r11;
  const rad = Math.sqrt(Math.max(0, diff * diff + 4 * cAbs2(r01)));
  const l1 = Math.max(0, Math.min(1, 0.5 * (1 + rad)));
  const l2 = Math.max(0, Math.min(1, 0.5 * (1 - rad)));
  const h = (v: number) => (v <= 1e-12 ? 0 : -v * Math.log2(v));
  return h(l1) + h(l2);
}

export function sampleShots(probs: number[], shots: number): number[] {
  const counts = Array.from({ length: probs.length }, () => 0);
  for (let s = 0; s < shots; s++) {
    const r = Math.random();
    let acc = 0;
    let chosen = probs.length - 1;
    for (let i = 0; i < probs.length; i++) {
      acc += probs[i];
      if (r <= acc) {
        chosen = i;
        break;
      }
    }
    counts[chosen]++;
  }
  return counts;
}
