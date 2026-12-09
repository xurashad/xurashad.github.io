/**
 * Curated Interactive Showcase Scenes & Formula Snippets for Graphing Studio.
 */

import {
  COLORS,
  DEFAULT_GRAPH_SETTINGS,
  createDefaultEquation,
  type Equation,
  type GraphSettings,
  type ViewBox,
} from "./types";

export interface ShowcaseScene {
  id: string;
  title: string;
  badge: string;
  description: string;
  viewBox: ViewBox;
  settingsPatch?: Partial<GraphSettings>;
  buildEquations: () => Equation[];
}

export interface PresetCategory {
  category: string;
  items: { name: string; equation: string; desc?: string }[];
}

export const SHOWCASE_SCENES: ShowcaseScene[] = [
  {
    id: "classic-studio",
    title: "Classic Geometry & Waves",
    badge: "Starter",
    description: "Explicit wave, circle relation, and parabola with automatic roots & intersections.",
    viewBox: { xMin: -10, xMax: 10, yMin: -7.5, yMax: 7.5 },
    settingsPatch: { gridMode: "cartesian", piXAxis: false, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "y = sin(x)", COLORS[0]),
      createDefaultEquation(2, "x^2 + y^2 = 25", COLORS[1]),
      createDefaultEquation(3, "y = x^2 - 4", COLORS[2]),
    ],
  },
  {
    id: "fourier-square",
    title: "Fourier Square Wave",
    badge: "Series",
    description: "Animated N-harmonic Fourier partial sum converging toward a square wave.",
    viewBox: { xMin: -7, xMax: 7, yMin: -2.4, yMax: 2.4 },
    settingsPatch: { gridMode: "cartesian", piXAxis: true, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "N = 5", COLORS[3], {
        slider: {
          name: "N",
          value: 5,
          min: 1,
          max: 25,
          step: 1,
          isPlaying: true,
          playMode: "bounce",
          speed: 0.45,
          direction: 1,
        },
      }),
      createDefaultEquation(
        2,
        "y = (4/pi)*sum(k, 1, N, sin((2k - 1)*x)/(2k - 1))",
        COLORS[0],
        { lineWidth: 2.6 },
      ),
      createDefaultEquation(3, "y = sign(sin(x))", COLORS[4], {
        lineStyle: "dashed",
        lineWidth: 1.5,
      }),
    ],
  },
  {
    id: "damped-oscillator",
    title: "Damped Harmonic Oscillator",
    badge: "Physics",
    description: "Underdamped motion with amplitude A, decay γ, angular frequency ω, and ±envelope bounds.",
    viewBox: { xMin: -1, xMax: 14, yMin: -5.5, yMax: 5.5 },
    settingsPatch: { gridMode: "cartesian", piXAxis: false, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "A = 4", COLORS[3], {
        slider: { name: "A", value: 4, min: 0.5, max: 6, step: 0.1 },
      }),
      createDefaultEquation(2, "gamma = 0.25", COLORS[4], {
        slider: { name: "gamma", value: 0.25, min: 0, max: 1.2, step: 0.02 },
      }),
      createDefaultEquation(3, "omega = 3.5", COLORS[2], {
        slider: {
          name: "omega",
          value: 3.5,
          min: 1,
          max: 10,
          step: 0.05,
          isPlaying: true,
          playMode: "bounce",
          speed: 0.6,
          direction: 1,
        },
      }),
      createDefaultEquation(4, "y = A*e^(-gamma*x)*cos(omega*x) {x >= 0}", COLORS[0], {
        lineWidth: 2.8,
      }),
      createDefaultEquation(5, "y = A*e^(-gamma*x) {x >= 0}", COLORS[1], {
        lineStyle: "dashed",
        lineWidth: 1.5,
      }),
      createDefaultEquation(6, "y = -A*e^(-gamma*x) {x >= 0}", COLORS[1], {
        lineStyle: "dashed",
        lineWidth: 1.5,
      }),
    ],
  },
  {
    id: "polar-rose",
    title: "Polar Rose Observatory",
    badge: "Polar",
    description: "Polar coordinate grid with animated petal frequency k and cardioid companion.",
    viewBox: { xMin: -8, xMax: 8, yMin: -6.5, yMax: 6.5 },
    settingsPatch: { gridMode: "polar", piXAxis: false, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "a = 5.5", COLORS[0], {
        slider: { name: "a", value: 5.5, min: 1, max: 8, step: 0.1 },
      }),
      createDefaultEquation(2, "k = 5", COLORS[1], {
        slider: {
          name: "k",
          value: 5,
          min: 1,
          max: 9,
          step: 0.1,
          isPlaying: true,
          playMode: "bounce",
          speed: 0.35,
          direction: 1,
        },
      }),
      createDefaultEquation(3, "r = a*cos(k*theta)", COLORS[0], {
        domain: { min: 0, max: Math.PI * 4, minText: "0", maxText: "4*pi" },
      }),
      createDefaultEquation(4, "r = 2 + 2*cos(theta)", COLORS[2], {
        lineStyle: "dashed",
        domain: { min: 0, max: Math.PI * 2, minText: "0", maxText: "2*pi" },
      }),
    ],
  },
  {
    id: "lissajous",
    title: "Lissajous Resonance",
    badge: "Parametric",
    description: "Coupled orthogonal harmonic oscillations tracing phase-modulated orbital figures.",
    viewBox: { xMin: -8, xMax: 8, yMin: -8, yMax: 8 },
    settingsPatch: { gridMode: "cartesian", piXAxis: false, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "a = 3", COLORS[0], {
        slider: { name: "a", value: 3, min: 1, max: 8, step: 1 },
      }),
      createDefaultEquation(2, "b = 2", COLORS[1], {
        slider: { name: "b", value: 2, min: 1, max: 8, step: 1 },
      }),
      createDefaultEquation(3, "delta = 0.78", COLORS[4], {
        slider: {
          name: "delta",
          value: 0.78,
          min: 0,
          max: 6.28,
          step: 0.02,
          isPlaying: true,
          playMode: "loop",
          speed: 0.55,
          direction: 1,
        },
      }),
      createDefaultEquation(4, "(6*sin(a*t + delta), 6*sin(b*t))", COLORS[0], {
        lineWidth: 2.8,
        domain: { min: 0, max: Math.PI * 2, minText: "0", maxText: "2*pi" },
      }),
    ],
  },
  {
    id: "calculus-lab",
    title: "Calculus Tangent & Area Lab",
    badge: "Calculus",
    description: "Explore f(x), its derivative f'(x), live definite integral area shading, and sliding tangent line.",
    viewBox: { xMin: -6, xMax: 6, yMin: -5, yMax: 5 },
    settingsPatch: { gridMode: "cartesian", piXAxis: false, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "f(x) = 0.25*x^3 - 2*x", COLORS[0], {
        lineWidth: 2.8,
        integral: { enabled: true, aText: "0", bText: "2.828" },
      }),
      createDefaultEquation(2, "y = f'(x)", COLORS[4], {
        lineStyle: "dashed",
        lineWidth: 2,
      }),
      createDefaultEquation(3, "a = 1.4", COLORS[3], {
        slider: {
          name: "a",
          value: 1.4,
          min: -3.5,
          max: 3.5,
          step: 0.05,
          isPlaying: true,
          playMode: "bounce",
          speed: 0.5,
          direction: 1,
        },
      }),
      createDefaultEquation(4, "P = (a, f(a))", COLORS[1]),
      createDefaultEquation(5, "y = f'(a)*(x - a) + f(a)", COLORS[2], {
        lineWidth: 2,
      }),
    ],
  },
  {
    id: "implicit-art",
    title: "Implicit Curves & Inequality Art",
    badge: "2D Regions",
    description: "2D implicit inequality shading, interference contours, and domain-clipped discs.",
    viewBox: { xMin: -6, xMax: 6, yMin: -5, yMax: 5 },
    settingsPatch: { gridMode: "cartesian", piXAxis: false, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "(x^2 + y^2 - 1)^3 - x^2*y^3 <= 0", COLORS[1], {
        fillOpacity: 0.25,
      }),
      createDefaultEquation(2, "sin(x)*cos(y) = 0.45", COLORS[0]),
      createDefaultEquation(3, "x^2 + y^2 <= 16 {y >= 0}", COLORS[2], {
        fillOpacity: 0.14,
      }),
    ],
  },
  {
    id: "regression-lab",
    title: "Projectile Data & Regression",
    badge: "Data",
    description: "Experimental trajectory dataset fitted with Quadratic Regression (R²) and theoretical curve.",
    viewBox: { xMin: -1, xMax: 11, yMin: -1, yMax: 14 },
    settingsPatch: { gridMode: "cartesian", piXAxis: false, angleMode: "rad" },
    buildEquations: () => [
      createDefaultEquation(1, "", COLORS[3], {
        itemKind: "table",
        tableConnectLines: false,
        regressionModel: "quadratic",
        tableRows: [
          { id: "r1", x: "0", y: "0.2" },
          { id: "r2", x: "1", y: "3.9" },
          { id: "r3", x: "2", y: "6.8" },
          { id: "r4", x: "3", y: "8.9" },
          { id: "r5", x: "4", y: "10.1" },
          { id: "r6", x: "5", y: "10.3" },
          { id: "r7", x: "6", y: "9.4" },
          { id: "r8", x: "7", y: "7.8" },
          { id: "r9", x: "8", y: "5.2" },
          { id: "r10", x: "9", y: "1.7" },
        ],
      }),
      createDefaultEquation(2, "y = -0.45*x^2 + 4.3*x + 0.1 {0 <= x <= 10}", COLORS[0], {
        lineStyle: "dashed",
      }),
    ],
  },
];

export const PRESET_CATEGORIES: PresetCategory[] = [
  {
    category: "Basics",
    items: [
      { name: "Parabola", equation: "y = x^2 - 4" },
      { name: "Cubic", equation: "y = x^3 - 3x" },
      { name: "Hyperbola", equation: "y = 1/x" },
      { name: "Absolute Value", equation: "y = abs(x)" },
      { name: "Square Root", equation: "y = sqrt(x) {x >= 0}" },
      { name: "Gaussian Bell", equation: "y = e^(-x^2)" },
      { name: "Error Function", equation: "y = erf(x)" },
      { name: "Gamma Function", equation: "y = gamma(x) {-3.5 <= x <= 4.5}" },
    ],
  },
  {
    category: "Trig & Waves",
    items: [
      { name: "Sine Wave", equation: "y = sin(x)" },
      { name: "Cosine", equation: "y = cos(x)" },
      { name: "Tangent", equation: "y = tan(x)" },
      { name: "Sinc Function", equation: "y = sin(x)/x" },
      { name: "Damped Wave", equation: "y = 4*e^(-0.2x)*sin(3x)" },
      { name: "Sine Squared", equation: "y = sin^2(x)" },
    ],
  },
  {
    category: "Polar",
    items: [
      { name: "5-Petal Rose", equation: "r = 5*cos(5*theta)" },
      { name: "Cardioid", equation: "r = 2 + 2*cos(theta)" },
      { name: "Archimedean Spiral", equation: "r = 0.5*theta" },
      { name: "Lemniscate", equation: "r = 4*sqrt(max(0, cos(2*theta)))" },
      { name: "Butterfly Polar", equation: "r = e^(sin(theta)) - 2*cos(4*theta)" },
    ],
  },
  {
    category: "Parametric",
    items: [
      { name: "Unit Circle (R=5)", equation: "(5*cos(t), 5*sin(t))" },
      { name: "Lissajous 3:2", equation: "(6*sin(3t), 6*sin(2t))" },
      { name: "Cycloid", equation: "(t - sin(t), 1 - cos(t))" },
      { name: "Astroid", equation: "(5*cos(t)^3, 5*sin(t)^3)" },
      { name: "Butterfly Curve", equation: "(sin(t)*(e^cos(t) - 2*cos(4t)), cos(t)*(e^cos(t) - 2*cos(4t)))" },
    ],
  },
  {
    category: "Implicit & Regions",
    items: [
      { name: "Circle", equation: "x^2 + y^2 = 25" },
      { name: "Ellipse", equation: "x^2/16 + y^2/9 = 1" },
      { name: "Folium of Descartes", equation: "x^3 + y^3 - 3*x*y = 0" },
      { name: "Heart Curve", equation: "(x^2 + y^2 - 1)^3 - x^2*y^3 = 0" },
      { name: "Disc Inequality", equation: "x^2 + y^2 <= 16" },
      { name: "Strip Inequality", equation: "-2 <= x <= 2" },
      { name: "Wave Strip", equation: "0 <= y <= sin(x)" },
      { name: "Inverse Curve", equation: "x = sin(y)" },
    ],
  },
  {
    category: "Calculus & Series",
    items: [
      { name: "d/dx(sin(x))", equation: "y = d/dx(sin(x))" },
      { name: "Gaussian Integral", equation: "y = integral(e^(-t^2), 0, x)" },
      { name: "Taylor sin(x)", equation: "y = sum(k, 0, 5, (-1)^k * x^(2k+1) / (2k+1)!)" },
      { name: "Fourier Sawtooth", equation: "y = (2/pi)*sum(k, 1, 8, (-1)^(k+1)*sin(k*x)/k)" },
    ],
  },
];

export function createInitialWorkspace() {
  const starter = SHOWCASE_SCENES[0];
  return {
    equations: starter.buildEquations(),
    viewBox: { ...starter.viewBox },
    settings: { ...DEFAULT_GRAPH_SETTINGS, ...(starter.settingsPatch ?? {}) },
    nextId: 4,
  };
}
