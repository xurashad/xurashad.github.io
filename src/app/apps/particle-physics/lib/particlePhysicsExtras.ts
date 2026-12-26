import type { FundamentalForce, Particle } from "./particles";

export interface QuantumNumbersExtra {
  weakIsospin: string;
  baryonNumber: string;
  leptonNumber: string;
  hypercharge: string;
  parity: string;
}

export interface DecayChannel {
  /** Human-readable process equation, e.g. "b + W⁺" or "e⁻ + ν̄ₑ + νμ" */
  productsLabel: string;
  /** Clickable particle IDs in our catalog corresponding to products/mediators */
  productIds: string[];
  /** Approximate branching ratio 0–100 (null for qualitative interactions/estimates) */
  branchingPct: number | null;
  /** Force mediating this channel */
  force: FundamentalForce;
  /** Short physics note */
  note?: string;
}

export interface InteractionSummary {
  kind: "decay" | "stable" | "virtual";
  headline: string;
  channels: DecayChannel[];
}

const DEFAULT_EXTRA: QuantumNumbersExtra = {
  weakIsospin: "—",
  baryonNumber: "0",
  leptonNumber: "0",
  hypercharge: "—",
  parity: "—",
};

/**
 * Standard Model / SUSY / Hadron quantum numbers for side-by-side comparison.
 * Left-handed weak isospin T₃ is shown for elementary fermions.
 */
export function getQuantumNumbersExtra(p: Particle): QuantumNumbersExtra {
  switch (p.id) {
    case "up":
    case "charm":
    case "top":
      return {
        weakIsospin: "+1/2 (L) / 0 (R)",
        baryonNumber: "+1/3",
        leptonNumber: "0",
        hypercharge: "+1/3 (L) / +4/3 (R)",
        parity: "+1",
      };
    case "down":
    case "strange":
    case "bottom":
      return {
        weakIsospin: "−1/2 (L) / 0 (R)",
        baryonNumber: "+1/3",
        leptonNumber: "0",
        hypercharge: "+1/3 (L) / −2/3 (R)",
        parity: "+1",
      };
    case "electron":
    case "muon":
    case "tau":
      return {
        weakIsospin: "−1/2 (L) / 0 (R)",
        baryonNumber: "0",
        leptonNumber: "+1",
        hypercharge: "−1 (L) / −2 (R)",
        parity: "+1",
      };
    case "electron-neutrino":
    case "muon-neutrino":
    case "tau-neutrino":
      return {
        weakIsospin: "+1/2 (L)",
        baryonNumber: "0",
        leptonNumber: "+1",
        hypercharge: "−1 (L)",
        parity: "−1 (left-chiral)",
      };
    case "photon":
      return {
        weakIsospin: "0 (γ = B cosθW + W³ sinθW)",
        baryonNumber: "0",
        leptonNumber: "0",
        hypercharge: "0",
        parity: "−1",
      };
    case "gluon":
      return {
        weakIsospin: "0",
        baryonNumber: "0",
        leptonNumber: "0",
        hypercharge: "0",
        parity: "−1",
      };
    case "w-boson":
      return {
        weakIsospin: "±1",
        baryonNumber: "0",
        leptonNumber: "0",
        hypercharge: "0",
        parity: "−1 (V−A)",
      };
    case "z-boson":
      return {
        weakIsospin: "0 (W³–B mix)",
        baryonNumber: "0",
        leptonNumber: "0",
        hypercharge: "0",
        parity: "−1 (mixed)",
      };
    case "higgs":
      return {
        weakIsospin: "−1/2 (doublet)",
        baryonNumber: "0",
        leptonNumber: "0",
        hypercharge: "+1",
        parity: "+1 (scalar)",
      };
    default:
      break;
  }

  if (p.family === "Baryon") {
    const isSpin32 = p.spinNum >= 1.5;
    const isospinMap: Record<string, string> = {
      proton: "+1/2",
      neutron: "−1/2",
      lambda: "0",
      "sigma-plus": "+1",
      "xi-zero": "+1/2",
      "delta-plusplus": "+3/2",
      "omega-minus": "0",
    };
    return {
      weakIsospin: isospinMap[p.id] ?? "0",
      baryonNumber: "+1",
      leptonNumber: "0",
      hypercharge: p.id === "proton" || p.id === "neutron" ? "+1" : p.id === "omega-minus" ? "−2" : "0",
      parity: isSpin32 ? "+1 (decuplet)" : "+1 (octet)",
    };
  }

  if (p.family === "Meson") {
    const isVector = p.spinNum === 1;
    const isospinMap: Record<string, string> = {
      "pion-plus": "+1",
      "kaon-plus": "+1/2",
      eta: "0",
      "rho-plus": "+1",
      "d-meson": "+1/2",
      "b-meson": "+1/2",
      "j-psi": "0",
    };
    return {
      weakIsospin: isospinMap[p.id] ?? "0",
      baryonNumber: "0",
      leptonNumber: "0",
      hypercharge: p.id === "kaon-plus" ? "+1" : "0",
      parity: isVector ? "−1 (vector)" : "−1 (pseudoscalar)",
    };
  }

  if (p.tab === "supersymmetry") {
    return {
      weakIsospin:
        p.family === "Squark"
          ? p.chargeNum > 0
            ? "+1/2 (L̃) / 0 (R̃)"
            : "−1/2 (L̃) / 0 (R̃)"
          : p.family === "Slepton"
            ? p.chargeNum === 0
              ? "+1/2 (L̃)"
              : "−1/2 (L̃) / 0 (R̃)"
            : "SUSY Multiplet",
      baryonNumber: p.family === "Squark" ? "+1/3" : "0",
      leptonNumber: p.family === "Slepton" ? "+1" : "0",
      hypercharge: "Matches SM partner",
      parity: "R-parity = −1",
    };
  }

  return DEFAULT_EXTRA;
}

/** Dominant decay channels or canonical interaction vertices for the particle detail view. */
export function getInteractionChannels(p: Particle): InteractionSummary {
  const byId: Record<string, InteractionSummary> = {
    higgs: {
      kind: "decay",
      headline: "Primary Higgs Decay Channels (mH = 125.1 GeV)",
      channels: [
        { productsLabel: "b + b̄", productIds: ["bottom"], branchingPct: 58.2, force: "Higgs", note: "Dominant Yukawa decay" },
        { productsLabel: "W⁺ + W⁻*", productIds: ["w-boson"], branchingPct: 21.4, force: "Weak", note: "One off-shell W*" },
        { productsLabel: "g + g", productIds: ["gluon"], branchingPct: 8.2, force: "Strong", note: "Top-quark loop induced" },
        { productsLabel: "τ⁺ + τ⁻", productIds: ["tau"], branchingPct: 6.3, force: "Higgs", note: "Heaviest charged lepton" },
        { productsLabel: "Z + Z*", productIds: ["z-boson"], branchingPct: 2.6, force: "Weak", note: "Golden 4-lepton channel" },
        { productsLabel: "γ + γ", productIds: ["photon"], branchingPct: 0.23, force: "Electromagnetic", note: "Discovery loop channel" },
      ],
    },
    "w-boson": {
      kind: "decay",
      headline: "W± Boson Decay Channels (mW = 80.4 GeV)",
      channels: [
        { productsLabel: "q + q̄′ (hadrons)", productIds: ["up", "down", "charm", "strange"], branchingPct: 67.4, force: "Weak", note: "Color factor ×3" },
        { productsLabel: "e± + νₑ", productIds: ["electron", "electron-neutrino"], branchingPct: 10.7, force: "Weak" },
        { productsLabel: "μ± + νμ", productIds: ["muon", "muon-neutrino"], branchingPct: 10.6, force: "Weak" },
        { productsLabel: "τ± + ντ", productIds: ["tau", "tau-neutrino"], branchingPct: 11.4, force: "Weak" },
      ],
    },
    "z-boson": {
      kind: "decay",
      headline: "Z⁰ Boson Decay Channels (mZ = 91.2 GeV)",
      channels: [
        { productsLabel: "q + q̄ (hadrons)", productIds: ["up", "down", "charm", "strange", "bottom"], branchingPct: 69.9, force: "Weak", note: "All 5 kinematically open quarks" },
        { productsLabel: "ν + ν̄ (3 flavors)", productIds: ["electron-neutrino", "muon-neutrino", "tau-neutrino"], branchingPct: 20.0, force: "Weak", note: "Invisible width proves Nν = 3" },
        { productsLabel: "e⁺ + e⁻ / μ⁺ + μ⁻ / τ⁺ + τ⁻", productIds: ["electron", "muon", "tau"], branchingPct: 10.1, force: "Weak", note: "~3.36% per charged lepton" },
      ],
    },
    top: {
      kind: "decay",
      headline: "Top Quark Decay (decays before hadronizing!)",
      channels: [
        { productsLabel: "b + W⁺", productIds: ["bottom", "w-boson"], branchingPct: 95.7, force: "Weak", note: "|Vtb| ≈ 0.999" },
        { productsLabel: "s + W⁺", productIds: ["strange", "w-boson"], branchingPct: 0.17, force: "Weak", note: "CKM-suppressed" },
        { productsLabel: "d + W⁺", productIds: ["down", "w-boson"], branchingPct: 0.01, force: "Weak", note: "Rare flavor hop" },
      ],
    },
    muon: {
      kind: "decay",
      headline: "Muon Weak Decay (τ = 2.2 µs)",
      channels: [
        { productsLabel: "e⁻ + ν̄ₑ + νμ", productIds: ["electron", "electron-neutrino", "muon-neutrino"], branchingPct: 99.9, force: "Weak", note: "Classic 3-body W-mediated decay" },
        { productsLabel: "e⁻ + ν̄ₑ + νμ + γ", productIds: ["electron", "photon"], branchingPct: 0.1, force: "Electromagnetic", note: "Radiative QED correction" },
      ],
    },
    tau: {
      kind: "decay",
      headline: "Tau Lepton Decay Channels (τ = 290 fs)",
      channels: [
        { productsLabel: "Hadrons (π/ρ) + ντ", productIds: ["pion-plus", "rho-plus", "tau-neutrino"], branchingPct: 64.8, force: "Weak", note: "Only lepton heavy enough for hadrons" },
        { productsLabel: "e⁻ + ν̄ₑ + ντ", productIds: ["electron", "electron-neutrino", "tau-neutrino"], branchingPct: 17.8, force: "Weak" },
        { productsLabel: "μ⁻ + ν̄μ + ντ", productIds: ["muon", "muon-neutrino", "tau-neutrino"], branchingPct: 17.4, force: "Weak" },
      ],
    },
    neutron: {
      kind: "decay",
      headline: "Free Neutron Beta Decay (τ ≈ 878 s)",
      channels: [
        { productsLabel: "p + e⁻ + ν̄ₑ", productIds: ["proton", "electron", "electron-neutrino"], branchingPct: 100, force: "Weak", note: "d → u + W⁻ → u + e⁻ + ν̄ₑ" },
      ],
    },
    "pion-plus": {
      kind: "decay",
      headline: "Charged Pion Decay (τ = 26 ns)",
      channels: [
        { productsLabel: "μ⁺ + νμ", productIds: ["muon", "muon-neutrino"], branchingPct: 99.99, force: "Weak", note: "Helicity favors heavy muon over e⁺" },
        { productsLabel: "e⁺ + νₑ", productIds: ["electron", "electron-neutrino"], branchingPct: 0.01, force: "Weak", note: "Helicity-suppressed" },
      ],
    },
    "kaon-plus": {
      kind: "decay",
      headline: "Charged Kaon Decay (τ = 12.4 ns)",
      channels: [
        { productsLabel: "μ⁺ + νμ", productIds: ["muon", "muon-neutrino"], branchingPct: 63.6, force: "Weak" },
        { productsLabel: "π⁺ + π⁰", productIds: ["pion-plus"], branchingPct: 20.7, force: "Weak" },
        { productsLabel: "π⁺ + π⁺ + π⁻", productIds: ["pion-plus"], branchingPct: 5.6, force: "Weak" },
      ],
    },
    "delta-plusplus": {
      kind: "decay",
      headline: "Δ⁺⁺ Strong Resonance Decay (τ ~ 5×10⁻²⁴ s)",
      channels: [
        { productsLabel: "p + π⁺", productIds: ["proton", "pion-plus"], branchingPct: 99.4, force: "Strong", note: "Ultra-fast QCD decay" },
      ],
    },
    "rho-plus": {
      kind: "decay",
      headline: "ρ⁺ Vector Meson Decay (τ ~ 4×10⁻²⁴ s)",
      channels: [
        { productsLabel: "π⁺ + π⁰", productIds: ["pion-plus"], branchingPct: 100, force: "Strong" },
      ],
    },
    "j-psi": {
      kind: "decay",
      headline: "J/ψ Charmonium Decay (OZI-suppressed)",
      channels: [
        { productsLabel: "g + g + g → hadrons", productIds: ["gluon"], branchingPct: 64.1, force: "Strong", note: "Narrow width from OZI rule" },
        { productsLabel: "γ* → hadrons", productIds: ["photon"], branchingPct: 13.5, force: "Electromagnetic" },
        { productsLabel: "e⁺ + e⁻", productIds: ["electron"], branchingPct: 5.97, force: "Electromagnetic", note: "Clean dilepton peak" },
        { productsLabel: "μ⁺ + μ⁻", productIds: ["muon"], branchingPct: 5.96, force: "Electromagnetic" },
      ],
    },
    lambda: {
      kind: "decay",
      headline: "Λ⁰ Strange Baryon Weak Decay (τ = 263 ps)",
      channels: [
        { productsLabel: "p + π⁻", productIds: ["proton", "pion-plus"], branchingPct: 63.9, force: "Weak", note: "s → u + W⁻" },
        { productsLabel: "n + π⁰", productIds: ["neutron", "pion-plus"], branchingPct: 35.8, force: "Weak" },
      ],
    },
    "sigma-plus": {
      kind: "decay",
      headline: "Σ⁺ Baryon Weak Decay (τ = 80 ps)",
      channels: [
        { productsLabel: "p + π⁰", productIds: ["proton", "pion-plus"], branchingPct: 51.6, force: "Weak" },
        { productsLabel: "n + π⁺", productIds: ["neutron", "pion-plus"], branchingPct: 48.3, force: "Weak" },
      ],
    },
    "xi-zero": {
      kind: "decay",
      headline: "Ξ⁰ Cascade Baryon Decay (τ = 290 ps)",
      channels: [
        { productsLabel: "Λ⁰ + π⁰", productIds: ["lambda", "pion-plus"], branchingPct: 99.5, force: "Weak" },
      ],
    },
    "omega-minus": {
      kind: "decay",
      headline: "Ω⁻ Baryon Decay (τ = 82 ps)",
      channels: [
        { productsLabel: "Λ⁰ + K⁻", productIds: ["lambda", "kaon-plus"], branchingPct: 67.8, force: "Weak" },
        { productsLabel: "Ξ⁰ + π⁻", productIds: ["xi-zero", "pion-plus"], branchingPct: 23.6, force: "Weak" },
        { productsLabel: "Ξ⁻ + π⁰", productIds: ["xi-zero", "pion-plus"], branchingPct: 8.6, force: "Weak" },
      ],
    },
    photon: {
      kind: "virtual",
      headline: "Canonical QED Interaction Vertices (Stable Mediator)",
      channels: [
        { productsLabel: "e⁻ + e⁺ ↔ γ", productIds: ["electron"], branchingPct: null, force: "Electromagnetic", note: "Pair production & annihilation" },
        { productsLabel: "q + q̄ ↔ γ", productIds: ["up", "down", "charm"], branchingPct: null, force: "Electromagnetic", note: "Couples proportional to quark charge Q" },
        { productsLabel: "W⁺ + W⁻ ↔ γ", productIds: ["w-boson"], branchingPct: null, force: "Electromagnetic", note: "Non-Abelian electroweak vertex" },
      ],
    },
    gluon: {
      kind: "virtual",
      headline: "Canonical QCD Interaction Vertices (Confined Mediator)",
      channels: [
        { productsLabel: "q(color) → q(color′) + g", productIds: ["up", "down", "strange"], branchingPct: null, force: "Strong", note: "Color-charge exchange" },
        { productsLabel: "g + g ↔ g / g + g + g", productIds: ["gluon"], branchingPct: null, force: "Strong", note: "Self-coupling drives asymptotic freedom" },
      ],
    },
    electron: {
      kind: "stable",
      headline: "Stable Elementary Lepton — Key QED & Weak Vertices",
      channels: [
        { productsLabel: "e⁻ → e⁻ + γ", productIds: ["photon"], branchingPct: null, force: "Electromagnetic", note: "Fundamental QED scattering vertex" },
        { productsLabel: "e⁻ + e⁺ → Z⁰ / γ*", productIds: ["z-boson", "photon"], branchingPct: null, force: "Weak", note: "Resonant collider annihilation" },
        { productsLabel: "e⁻ → νₑ + W⁻*", productIds: ["electron-neutrino", "w-boson"], branchingPct: null, force: "Weak", note: "Charged-current transition" },
      ],
    },
    proton: {
      kind: "stable",
      headline: "Stable Hadron (τ > 10³⁴ yr) — Key Processes",
      channels: [
        { productsLabel: "p + p → X + H (LHC)", productIds: ["higgs", "gluon"], branchingPct: null, force: "Strong", note: "Gluon-gluon fusion dominates Higgs production" },
        { productsLabel: "p + e⁻ → n + νₑ", productIds: ["neutron", "electron-neutrino"], branchingPct: null, force: "Weak", note: "Electron capture in nuclei" },
        { productsLabel: "p + γ → Δ⁺ → p/n + π", productIds: ["photon", "delta-plusplus", "pion-plus"], branchingPct: null, force: "Electromagnetic", note: "GZK cosmic-ray photoproduction" },
      ],
    },
  };

  if (byId[p.id]) return byId[p.id];

  // Sensible physics fallbacks for remaining quarks, neutrinos, mesons, and SUSY particles
  if (p.family === "Quark") {
    return {
      kind: "virtual",
      headline: `${p.name} Quark Interaction Vertices`,
      channels: [
        { productsLabel: `${p.symbol} → ${p.symbol} + g`, productIds: ["gluon"], branchingPct: null, force: "Strong", note: "QCD confinement binding" },
        { productsLabel: `${p.symbol} → ${p.symbol} + γ`, productIds: ["photon"], branchingPct: null, force: "Electromagnetic", note: `Couples to charge ${p.charge}` },
        {
          productsLabel: p.chargeNum > 0 ? `${p.symbol} → q(−1/3) + W⁺*` : `${p.symbol} → q(+2/3) + W⁻*`,
          productIds: ["w-boson"],
          branchingPct: null,
          force: "Weak",
          note: "CKM flavor-changing transition",
        },
      ],
    };
  }

  if (p.family === "Lepton") {
    return {
      kind: "stable",
      headline: `${p.name} Weak Interaction Vertices`,
      channels: [
        { productsLabel: `${p.symbol} + W⁻ ↔ ℓ⁻`, productIds: ["w-boson", "electron"], branchingPct: null, force: "Weak", note: "Charged-current detection" },
        { productsLabel: `${p.symbol} + Z⁰ ↔ ${p.symbol}`, productIds: ["z-boson"], branchingPct: null, force: "Weak", note: "Neutral-current elastic scattering" },
      ],
    };
  }

  if (p.tab === "supersymmetry") {
    const partnerIds = p.superpartnerId ? [p.superpartnerId] : [];
    return {
      kind: "decay",
      headline: "Hypothetical R-Parity Conserving Decay",
      channels: [
        {
          productsLabel: `${p.superpartnerId ? p.superpartnerId : "SM partner"} + χ⁰₁ (LSP)`,
          productIds: [...partnerIds, "photino"],
          branchingPct: null,
          force: p.family === "Squark" || p.id === "gluino" ? "Strong" : "Weak",
          note: "Ends in stable lightest neutralino dark-matter candidate",
        },
      ],
    };
  }

  return {
    kind: "decay",
    headline: "Dominant Decay & Interaction Channels",
    channels: [
      {
        productsLabel: "Lighter hadrons + leptons / γ",
        productIds: ["pion-plus", "photon", "w-boson"],
        branchingPct: null,
        force: p.forces[0] ?? "Weak",
        note: `Mean lifetime: ${p.meanLifetime}`,
      },
    ],
  };
}
