import { ParticleType, type DiagramState, type Particle, type Vertex } from "./types";

export interface QuantumNumbers {
  /** Electric charge in units of e (exact thirds avoided with rounding) */
  Q: number;
  /** Lepton number */
  L: number;
  /** Baryon number (in units of 1/3 per quark) */
  B: number;
  /** Whether the particle species was recognized */
  known: boolean;
  /** Whether it's an antiparticle (for display/debugging) */
  isAnti: boolean;
  /** Normalized display name */
  symbol: string;
}

export interface VertexCheckResult {
  vertexId: number;
  connectedCount: number;
  knownCount: number;
  deltaQ: number; // incoming - outgoing
  deltaL: number;
  deltaB: number;
  qConserved: boolean;
  lConserved: boolean;
  bConserved: boolean;
  status: "conserved" | "mismatch" | "incomplete";
  details: string;
}

/** Round to 2 decimal places so 1/3 + 2/3 === 1 cleanly */
function cleanNum(n: number): number {
  const r = Math.round(n * 100) / 100;
  return Math.abs(r) < 0.02 ? 0 : r;
}

function fmtNum(n: number): string {
  const c = cleanNum(n);
  if (c === 0) return "0";
  const sign = c > 0 ? "+" : "-";
  const abs = Math.abs(c);
  if (Math.abs(abs - 1 / 3) < 0.03) return `${sign}1/3`;
  if (Math.abs(abs - 2 / 3) < 0.03) return `${sign}2/3`;
  if (Math.abs(abs - 4 / 3) < 0.03) return `${sign}4/3`;
  return `${sign}${Number.isInteger(abs) ? abs : abs.toFixed(2)}`;
}

/** Strip whitespace/off-shell asterisks for lookup */
function normalizeLabel(raw?: string): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/\s+/g, "")
    .replace(/\*/g, "")
    .replace(/′/g, "'");
}

const PARTICLE_MAP: Record<string, Omit<QuantumNumbers, "known" | "symbol">> = {
  // Charged leptons
  "e⁻": { Q: -1, L: 1, B: 0, isAnti: false },
  "e-": { Q: -1, L: 1, B: 0, isAnti: false },
  "e⁺": { Q: 1, L: -1, B: 0, isAnti: true },
  "e+": { Q: 1, L: -1, B: 0, isAnti: true },
  "μ⁻": { Q: -1, L: 1, B: 0, isAnti: false },
  "μ-": { Q: -1, L: 1, B: 0, isAnti: false },
  "mu-": { Q: -1, L: 1, B: 0, isAnti: false },
  "μ⁺": { Q: 1, L: -1, B: 0, isAnti: true },
  "μ+": { Q: 1, L: -1, B: 0, isAnti: true },
  "mu+": { Q: 1, L: -1, B: 0, isAnti: true },
  "τ⁻": { Q: -1, L: 1, B: 0, isAnti: false },
  "τ-": { Q: -1, L: 1, B: 0, isAnti: false },
  "τ⁺": { Q: 1, L: -1, B: 0, isAnti: true },
  "τ+": { Q: 1, L: -1, B: 0, isAnti: true },
  "ℓ⁻": { Q: -1, L: 1, B: 0, isAnti: false },
  "ℓ-": { Q: -1, L: 1, B: 0, isAnti: false },
  "l⁻": { Q: -1, L: 1, B: 0, isAnti: false },
  "l-": { Q: -1, L: 1, B: 0, isAnti: false },
  "ℓ⁺": { Q: 1, L: -1, B: 0, isAnti: true },
  "ℓ+": { Q: 1, L: -1, B: 0, isAnti: true },
  "l⁺": { Q: 1, L: -1, B: 0, isAnti: true },
  "l+": { Q: 1, L: -1, B: 0, isAnti: true },

  // Neutrinos
  "ν": { Q: 0, L: 1, B: 0, isAnti: false },
  "νₑ": { Q: 0, L: 1, B: 0, isAnti: false },
  "νe": { Q: 0, L: 1, B: 0, isAnti: false },
  "νμ": { Q: 0, L: 1, B: 0, isAnti: false },
  "ντ": { Q: 0, L: 1, B: 0, isAnti: false },
  "νℓ": { Q: 0, L: 1, B: 0, isAnti: false },
  "ν̄": { Q: 0, L: -1, B: 0, isAnti: true },
  "ν̄ₑ": { Q: 0, L: -1, B: 0, isAnti: true },
  "ν̄e": { Q: 0, L: -1, B: 0, isAnti: true },
  "ν̄μ": { Q: 0, L: -1, B: 0, isAnti: true },
  "ν̄τ": { Q: 0, L: -1, B: 0, isAnti: true },
  "ν̄ℓ": { Q: 0, L: -1, B: 0, isAnti: true },

  // Quarks (up-type: +2/3, down-type: -1/3)
  "u": { Q: 2 / 3, L: 0, B: 1 / 3, isAnti: false },
  "c": { Q: 2 / 3, L: 0, B: 1 / 3, isAnti: false },
  "t": { Q: 2 / 3, L: 0, B: 1 / 3, isAnti: false },
  "q": { Q: 2 / 3, L: 0, B: 1 / 3, isAnti: false },
  "d": { Q: -1 / 3, L: 0, B: 1 / 3, isAnti: false },
  "s": { Q: -1 / 3, L: 0, B: 1 / 3, isAnti: false },
  "b": { Q: -1 / 3, L: 0, B: 1 / 3, isAnti: false },

  // Antiquarks
  "ū": { Q: -2 / 3, L: 0, B: -1 / 3, isAnti: true },
  "ū": { Q: -2 / 3, L: 0, B: -1 / 3, isAnti: true },
  "c̄": { Q: -2 / 3, L: 0, B: -1 / 3, isAnti: true },
  "t̄": { Q: -2 / 3, L: 0, B: -1 / 3, isAnti: true },
  "q̄": { Q: -2 / 3, L: 0, B: -1 / 3, isAnti: true },
  "d̄": { Q: 1 / 3, L: 0, B: -1 / 3, isAnti: true },
  "s̄": { Q: 1 / 3, L: 0, B: -1 / 3, isAnti: true },
  "b̄": { Q: 1 / 3, L: 0, B: -1 / 3, isAnti: true },

  // Bosons & neutral fields
  "γ": { Q: 0, L: 0, B: 0, isAnti: false },
  "g": { Q: 0, L: 0, B: 0, isAnti: false },
  "Z": { Q: 0, L: 0, B: 0, isAnti: false },
  "Z⁰": { Q: 0, L: 0, B: 0, isAnti: false },
  "Z0": { Q: 0, L: 0, B: 0, isAnti: false },
  "H": { Q: 0, L: 0, B: 0, isAnti: false },
  "H⁰": { Q: 0, L: 0, B: 0, isAnti: false },
  "H0": { Q: 0, L: 0, B: 0, isAnti: false },
  "W⁺": { Q: 1, L: 0, B: 0, isAnti: false },
  "W+": { Q: 1, L: 0, B: 0, isAnti: false },
  "W⁻": { Q: -1, L: 0, B: 0, isAnti: false },
  "W-": { Q: -1, L: 0, B: 0, isAnti: false },

  // Common hadrons
  "p": { Q: 1, L: 0, B: 1, isAnti: false },
  "n": { Q: 0, L: 0, B: 1, isAnti: false },
  "π⁺": { Q: 1, L: 0, B: 0, isAnti: false },
  "π+": { Q: 1, L: 0, B: 0, isAnti: false },
  "π⁻": { Q: -1, L: 0, B: 0, isAnti: false },
  "π-": { Q: -1, L: 0, B: 0, isAnti: false },
  "π⁰": { Q: 0, L: 0, B: 0, isAnti: false },
  "π0": { Q: 0, L: 0, B: 0, isAnti: false },
};

export function getParticleQuantumNumbers(p: Particle): QuantumNumbers {
  const norm = normalizeLabel(p.label);
  const direct = PARTICLE_MAP[norm];
  if (direct) {
    return { ...direct, known: true, symbol: norm };
  }

  // Fallback by propagator type for neutral gauge/scalar bosons
  if (
    p.type === ParticleType.Photon ||
    p.type === ParticleType.Gluon ||
    p.type === ParticleType.ZBoson ||
    p.type === ParticleType.Higgs ||
    p.type === ParticleType.Ghost
  ) {
    const sym =
      norm ||
      (p.type === ParticleType.Photon
        ? "γ"
        : p.type === ParticleType.Gluon
        ? "g"
        : p.type === ParticleType.ZBoson
        ? "Z⁰"
        : p.type === ParticleType.Higgs
        ? "H⁰"
        : "c");
    return { Q: 0, L: 0, B: 0, known: true, isAnti: false, symbol: sym };
  }

  return { Q: 0, L: 0, B: 0, known: false, isAnti: false, symbol: norm || "?" };
}

/**
 * Checks electric charge (Q), lepton number (L), and baryon number (B)
 * conservation at a single vertex using the Feynman-Stückelberg arrow rule:
 * - For fermions: arrow pointing INTO vertex contributes +Q_p, +L_p, +B_p
 *   (Wait: for antiparticle labels e⁺, ν̄ₑ, q̄, the arrow in Feynman diagrams
 *    is drawn opposite to time flow, so an arrow pointing OUT of the vertex
 *    means an INCOMING antiparticle, and arrow IN means OUTGOING antiparticle.
 *    Either way, sign = (arrowIn ? +1 : -1) * (isAnti ? -1 : +1).)
 * - For charged bosons (W⁺/W⁻): flow follows startVertex → endVertex (flipped if reversed).
 * - For neutral bosons: Q=L=B=0.
 */
export function checkVertexConservation(
  vertex: Vertex,
  particles: Particle[]
): VertexCheckResult {
  const connected = particles.filter(
    (p) => p.startVertex === vertex.id || p.endVertex === vertex.id
  );

  if (connected.length === 0) {
    return {
      vertexId: vertex.id,
      connectedCount: 0,
      knownCount: 0,
      deltaQ: 0,
      deltaL: 0,
      deltaB: 0,
      qConserved: true,
      lConserved: true,
      bConserved: true,
      status: "incomplete",
      details: "No particles connected to this vertex.",
    };
  }

  let knownCount = 0;
  let sumQ = 0;
  let sumL = 0;
  let sumB = 0;

  for (const p of connected) {
    const qn = getParticleQuantumNumbers(p);
    if (!qn.known) continue;
    knownCount++;

    // Handle self-loop connected to the same vertex at both ends
    if (p.startVertex === vertex.id && p.endVertex === vertex.id) {
      continue;
    }

    const isStart = p.startVertex === vertex.id;
    // Direction of the drawn line arrow relative to this vertex
    const lineArrowIntoVertex = isStart ? Boolean(p.reversed) : !p.reversed;

    if (p.type === ParticleType.Fermion) {
      // Feynman-Stückelberg rule:
      // particle (isAnti=false): arrow IN => incoming (+qn), arrow OUT => outgoing (-qn)
      // antiparticle (isAnti=true): arrow OUT => incoming (+qn), arrow IN => outgoing (-qn)
      const sign = (lineArrowIntoVertex ? 1 : -1) * (qn.isAnti ? -1 : 1);
      sumQ += sign * qn.Q;
      sumL += sign * qn.L;
      sumB += sign * qn.B;
    } else {
      // Bosons/scalars: start -> end (flipped by reversed)
      const sign = lineArrowIntoVertex ? 1 : -1;
      sumQ += sign * qn.Q;
      sumL += sign * qn.L;
      sumB += sign * qn.B;
    }
  }

  const deltaQ = cleanNum(sumQ);
  const deltaL = cleanNum(sumL);
  const deltaB = cleanNum(sumB);
  const qConserved = deltaQ === 0;
  const lConserved = deltaL === 0;
  const bConserved = deltaB === 0;

  if (knownCount < connected.length || connected.length < 2) {
    return {
      vertexId: vertex.id,
      connectedCount: connected.length,
      knownCount,
      deltaQ,
      deltaL,
      deltaB,
      qConserved,
      lConserved,
      bConserved,
      status: "incomplete",
      details:
        connected.length < 2
          ? "Attach at least 2 particles to check conservation."
          : `Label remaining particles (${knownCount}/${connected.length} identified).`,
    };
  }

  const allOk = qConserved && lConserved && bConserved;
  const parts: string[] = [];
  parts.push(`ΔQ = ${fmtNum(deltaQ)}`);
  parts.push(`ΔL = ${fmtNum(deltaL)}`);
  parts.push(`ΔB = ${fmtNum(deltaB)}`);

  return {
    vertexId: vertex.id,
    connectedCount: connected.length,
    knownCount,
    deltaQ,
    deltaL,
    deltaB,
    qConserved,
    lConserved,
    bConserved,
    status: allOk ? "conserved" : "mismatch",
    details: allOk
      ? `Conserved (${parts.join(", ")})`
      : `Violation! ${parts.join(", ")}`,
  };
}

export function checkAllVertices(state: DiagramState): Map<number, VertexCheckResult> {
  const map = new Map<number, VertexCheckResult>();
  for (const v of state.vertices) {
    map.set(v.id, checkVertexConservation(v, state.particles));
  }
  return map;
}
