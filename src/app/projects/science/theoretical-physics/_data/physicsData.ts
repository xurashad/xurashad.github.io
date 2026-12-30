export interface NoetherSymmetry {
  id: string;
  symmetry: string;
  transformation: string;
  currentTex: string;
  charge: string;
  domain: string;
}

export const NOETHER_SYMMETRIES: NoetherSymmetry[] = [
  {
    id: "time-trans",
    symmetry: "Time Translation",
    transformation: "t → t + ε",
    currentTex: String.raw`T^{0}{}_{0} = \frac{\partial\mathcal{L}}{\partial\dot\phi}\dot\phi - \mathcal{L}`,
    charge: "Energy (H)",
    domain: "Mechanics & Field Theory",
  },
  {
    id: "space-trans",
    symmetry: "Space Translation",
    transformation: "xⁱ → xⁱ + εⁱ",
    currentTex: String.raw`T^{\mu}{}_{\nu} = \frac{\partial\mathcal{L}}{\partial(\partial_\mu\phi)}\partial_\nu\phi - \delta^{\mu}_{\nu}\mathcal{L}`,
    charge: "Momentum (Pᵢ)",
    domain: "Spacetime Poincaré",
  },
  {
    id: "rotation",
    symmetry: "Rotational SO(3)",
    transformation: "xⁱ → Rⁱⱼ xʲ",
    currentTex: String.raw`M^{\mu\nu\rho} = x^\nu T^{\mu\rho} - x^\rho T^{\mu\nu}`,
    charge: "Angular Momentum (Lᵢ)",
    domain: "Isotropic Space",
  },
  {
    id: "u1-phase",
    symmetry: "Global U(1) Phase",
    transformation: "ψ → e^{iα} ψ",
    currentTex: String.raw`j^\mu = i\left(\phi^*\partial^\mu\phi - \phi\partial^\mu\phi^*\right)`,
    charge: "Electric / Particle Charge (Q)",
    domain: "QED & Complex Scalars",
  },
  {
    id: "scale",
    symmetry: "Scale (Dilation)",
    transformation: "x → λx, ϕ → λ^{-Δ}ϕ",
    currentTex: String.raw`D^\mu = x_\nu T^{\mu\nu}, \quad T^\mu{}_\mu = 0`,
    charge: "Dilatation Charge (D)",
    domain: "Conformal Field Theory",
  },
];

// 1-loop SM & MSSM gauge beta coefficients (SU(5) normalized b_1)
export const RG_BASELINE = {
  mzLog10: Math.log10(91.1876),
  alphaInvMZ: [59.0, 29.58, 8.46] as const, // alpha1^-1, alpha2^-1, alpha3^-1 at M_Z
  smB: (nf: number): [number, number, number] => [
    (4 / 3) * (nf / 2) + 0.1,
    -22 / 3 + (4 / 3) * (nf / 2) + 1 / 6,
    -11 + (4 / 3) * (nf / 2),
  ],
  mssmB: (nf: number): [number, number, number] => [
    nf + 0.6,
    -6 + nf + 1,
    -9 + nf,
  ],
};
