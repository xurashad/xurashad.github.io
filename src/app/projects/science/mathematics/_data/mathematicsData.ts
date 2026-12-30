export type LieAlgebraId = "A2" | "B2" | "C2" | "G2" | "A1xA1";

export interface LieAlgebraDef {
  id: LieAlgebraId;
  name: string;
  dim: number;
  dualCoxeter: number;
  cartanTex: string;
  simpleRoots: [[number, number], [number, number]];
  roots: Array<[number, number]>;
  dynkinBond: 0 | 1 | 2 | 3;
  dynkinArrow?: "right" | "left";
}

function add(a: [number, number], b: [number, number]): [number, number] {
  return [a[0] + b[0], a[1] + b[1]];
}
function neg(a: [number, number]): [number, number] {
  return [-a[0], -a[1]];
}
function scale(a: [number, number], s: number): [number, number] {
  return [a[0] * s, a[1] * s];
}

const SQ3 = Math.sqrt(3);

export const LIE_ALGEBRAS: LieAlgebraDef[] = [
  {
    id: "A2",
    name: "A₂  ≅  𝔰𝔲(3)",
    dim: 8,
    dualCoxeter: 3,
    cartanTex: String.raw`A = \begin{pmatrix} 2 & -1 \\ -1 & 2 \end{pmatrix}`,
    simpleRoots: [[1, 0], [-0.5, SQ3 / 2]],
    roots: [
      [1, 0], [-1, 0],
      [-0.5, SQ3 / 2], [0.5, -SQ3 / 2],
      [0.5, SQ3 / 2], [-0.5, -SQ3 / 2],
    ],
    dynkinBond: 1,
  },
  {
    id: "B2",
    name: "B₂  ≅  𝔰𝔬(5)",
    dim: 10,
    dualCoxeter: 3,
    cartanTex: String.raw`A = \begin{pmatrix} 2 & -1 \\ -2 & 2 \end{pmatrix}`,
    simpleRoots: [[1, -1], [0, 1]],
    roots: [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ],
    dynkinBond: 2,
    dynkinArrow: "right",
  },
  {
    id: "C2",
    name: "C₂  ≅  𝔰𝔭(4)",
    dim: 10,
    dualCoxeter: 3,
    cartanTex: String.raw`A = \begin{pmatrix} 2 & -2 \\ -1 & 2 \end{pmatrix}`,
    simpleRoots: [[1, 0], [-1, 1]],
    roots: [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ],
    dynkinBond: 2,
    dynkinArrow: "left",
  },
  {
    id: "G2",
    name: "G₂  (Exceptional)",
    dim: 14,
    dualCoxeter: 4,
    cartanTex: String.raw`A = \begin{pmatrix} 2 & -1 \\ -3 & 2 \end{pmatrix}`,
    simpleRoots: [[1, 0], [-1.5, SQ3 / 2]],
    roots: (() => {
      const a1: [number, number] = [1, 0];
      const a2: [number, number] = [-1.5, SQ3 / 2];
      const pos: Array<[number, number]> = [
        a1,
        a2,
        add(a1, a2),
        add(scale(a1, 2), a2),
        add(scale(a1, 3), a2),
        add(scale(a1, 3), scale(a2, 2)),
      ];
      return [...pos, ...pos.map(neg)];
    })(),
    dynkinBond: 3,
    dynkinArrow: "left",
  },
  {
    id: "A1xA1",
    name: "A₁ × A₁  ≅  𝔰𝔬(4)",
    dim: 6,
    dualCoxeter: 2,
    cartanTex: String.raw`A = \begin{pmatrix} 2 & 0 \\ 0 & 2 \end{pmatrix}`,
    simpleRoots: [[1, 0], [0, 1]],
    roots: [[1, 0], [-1, 0], [0, 1], [0, -1]],
    dynkinBond: 0,
  },
];

export const RIEMANN_ZEROS = [
  14.134725, 21.022040, 25.010858, 30.424876, 32.935062,
  37.586178, 40.918719, 43.327073, 48.005151, 49.773832,
  52.970321, 56.446248, 59.347044,
];
