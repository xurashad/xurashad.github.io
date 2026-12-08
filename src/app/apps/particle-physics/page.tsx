import type { Metadata } from "next";
import { ParticleVisualizer } from "./ParticleVisualizer";

export const metadata: Metadata = {
  title: "Particle Physics Visualizer",
  description:
    "Explore the fundamental and composite building blocks of the universe in an interactive 3D Quantum Chamber, force-coupling Standard Model matrix, QCD hadron confinement visualizer, and logarithmic mass spectrum.",
  keywords: [
    "particle physics", "standard model", "supersymmetry", "hadrons",
    "quarks", "leptons", "bosons", "fermions", "3D physics visualizer", "QCD confinement",
  ],
};

export default function ParticlePhysicsPage() {
  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-8 sm:py-10 pb-20">
        {/* Header */}
        <div className="mb-10">
          <div className="text-xs font-mono text-quantum/55 tracking-widest uppercase mb-3">
            {"// Science · Physics · 3D Quantum Visualization"}
          </div>
          <h1 className="text-5xl sm:text-6xl font-serif font-bold mb-4">
            <span className="gradient-text-quantum">Particle Physics</span>{" "}
            <span className="text-foreground/60">Visualizer</span>
          </h1>
          <p className="text-foreground/50 max-w-2xl leading-relaxed">
            Explore the fundamental and composite building blocks of the universe in real-time 3D.
            Inspect electromagnetic waves, Mexican-hat scalar fields, live QCD quark confinement,
            force-coupling periodic matrices, and logarithmic mass spectra across 49 particles.
          </p>

          {/* Feature chips */}
          <div className="flex flex-wrap gap-2 mt-6">
            {[
              "3D Quantum Chamber",
              "Standard Model Force Matrix",
              "QCD Quark Confinement",
              "Matter ↔ Antimatter",
              "Logarithmic Mass Spectrum",
              "49 Particles",
            ].map((f) => (
              <span
                key={f}
                className="text-[11px] font-mono px-2.5 py-1 rounded-full border border-quantum/20 bg-quantum/5 text-quantum/60"
              >
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* App */}
        <ParticleVisualizer />
      </div>
    </div>
  );
}
