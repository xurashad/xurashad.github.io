export type TwistModelId =
  | "pcm"
  | "pcm-wz"
  | "eta"
  | "lambda"
  | "z2-twisted-eta"
  | "coupled-2site";

export interface ComplexPoint {
  re: number;
  im: number;
}

export interface TwistModelDef {
  id: TwistModelId;
  name: string;
  shortName: string;
  equationTex: string;
  summary: string;
  symmetry: string;
  reference?: string;
}

export const TWIST_MODELS: TwistModelDef[] = [
  {
    id: "pcm",
    name: "Principal Chiral Model (PCM)",
    shortName: "PCM",
    equationTex: String.raw`\varphi_{\text{PCM}}(z) = K\,\frac{1 - z^2}{z^2}`,
    summary:
      "The canonical 2D integrable sigma model on a Lie group G, featuring two simple zeros at z = ±1 and a double pole at the origin (plus infinity).",
    symmetry: "G_L × G_R (global)",
  },
  {
    id: "pcm-wz",
    name: "PCM + Wess-Zumino Term",
    shortName: "PCM + WZ",
    equationTex: String.raw`\varphi_{\text{WZ}}(z) = K\,\frac{1 - z^2}{(z - k)^2}`,
    summary:
      "Adding a topological Wess-Zumino term at level k shifts the double pole along the real axis, breaking parity z → −z while preserving classical integrability.",
    symmetry: "G_L × G_R with WZ level k",
  },
  {
    id: "eta",
    name: "η-Deformed (Yang-Baxter) Model",
    shortName: "η-Model",
    equationTex: String.raw`\varphi_{\eta}(z) = \frac{K}{1+\eta^2}\,\frac{1 - z^2}{z^2 + \eta^2}`,
    summary:
      "Splitting the double pole at z = 0 into a complex-conjugate pair at z = ±iη deforms one global symmetry copy into the quantum group U_q(g).",
    symmetry: "G_L × U_q(g)_R",
  },
  {
    id: "lambda",
    name: "λ-Deformed Model",
    shortName: "λ-Model",
    equationTex: String.raw`\varphi_{\lambda}(z) = K\,\frac{1 - z^2}{(z - \lambda)(z - \lambda^{-1})}`,
    summary:
      "Poisson-Lie dual to the η-model: splits the double pole into two real simple poles at z = λ and z = 1/λ, interpolating between the WZW model and non-abelian T-duality.",
    symmetry: "G_diag + affine deformation",
  },
  {
    id: "z2-twisted-eta",
    name: "ℤ₂-Twisted η-Model",
    shortName: "ℤ₂-Twisted η",
    equationTex: String.raw`\varphi_{\mathbb{Z}_2}(z) = K\,\frac{z^2(1-z^2)}{(z^2 - e^{2i\alpha}\eta^2)(z^2 - e^{-2i\alpha}\eta^{-2})}`,
    summary:
      "Trigonometric ℤ₂-equivariant twist function from 4d Chern-Simons theory, illustrating symmetric pole quartets on the spectral curve whose residues encode twisted quantum affine symmetry.",
    symmetry: "Twisted quantum affine U_q(ĝ^(2))",
    reference: "Hamidi & Hoare, JHEP 08 (2025) 090",
  },
  {
    id: "coupled-2site",
    name: "2-Site Coupled Sigma Model",
    shortName: "2-Site Coupled",
    equationTex: String.raw`\varphi_{2}(z) = K\,\frac{(z-z_1)(z-z_2)(z-z_3)}{(z-a)^2(z-b)^2}`,
    summary:
      "Coupling two PCM copies along the real spectral axis merges their 4d Chern-Simons defect structures into an integrable interacting two-field theory.",
    symmetry: "G₁ × G₂ (coupled integrable)",
  },
];

export const INTEGRABILITY_NOTEBOOKS = [
  {
    title: "Defect Sum Calculator",
    file: "defect.nb",
    href: "/documents/defect.nb",
    desc: "Computes zeros, poles, levels, and the defect sum directly from an arbitrary twist function.",
  },
  {
    title: "SU(2) η-Deformed ℤ₂-Twisted η-Model",
    file: "eta_model_eta_def.nb",
    href: "/documents/eta_model_eta_def.nb",
    desc: "Verifies currents, Lax connection, zero-curvature flatness, metric, and B-field for JHEP 2025.",
  },
  {
    title: "SU(2) λ-Deformed ℤ₂-Twisted η-Model",
    file: "lambda_model_eta_def.nb",
    href: "/documents/lambda_model_eta_def.nb",
    desc: "Symbolic derivation of the λ-deformed ℤ₂-twisted model with full equations of motion.",
  },
  {
    title: "SU(2) η-Deformed ℤ₂-Twisted λ-Model",
    file: "eta_model_lambda_def.nb",
    href: "/documents/eta_model_lambda_def.nb",
    desc: "Companion notebook verifying dual Lax flatness and target-space geometry.",
  },
];

export const CORE_INTEGRABILITY_EQUATIONS = [
  {
    label: "Zero-Curvature (Lax)",
    tex: String.raw`\partial_+ \mathcal{L}_-(z) - \partial_- \mathcal{L}_+(z) + \left[\mathcal{L}_+(z),\, \mathcal{L}_-(z)\right] = 0`,
    desc: "Generates an infinite tower of conserved charges via the path-ordered monodromy matrix.",
  },
  {
    label: "Modified Classical Yang-Baxter",
    tex: String.raw`[R X, R Y] - R\big([R X, Y] + [X, R Y]\big) = -c^2 [X, Y]`,
    desc: "Algebraic condition enabling homogeneous (c=0) and inhomogeneous (c=1,i) integrable deformations.",
  },
  {
    label: "Quantum Yang-Baxter",
    tex: String.raw`R_{12}(u-v)\,R_{13}(u)\,R_{23}(v) = R_{23}(v)\,R_{13}(u)\,R_{12}(u-v)`,
    desc: "Factorizes multi-body quantum scattering amplitudes into exact sequences of two-body exchanges.",
  },
];
