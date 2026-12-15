import { AU_M, G_SI, M_EARTH, M_SUN, R_EARTH, createBody } from "./constants";
import { cartesianToKepler, computeHillSphere, computeRocheLimit, findDominantParent, keplerToCartesian } from "./orbitalMath";
import { buildMegastructureAround } from "./civilizations";
import { triggerSupernova, updateStellarPropertiesFromMass } from "./stellarCosmology";
import type { UniverseEngine } from "./physicsEngine";
import type { CelestialBody, ViewSettings } from "./types";

export interface CoPilotContext {
  engine: UniverseEngine;
  selectedBody: CelestialBody | null;
  viewSettings: ViewSettings;
  onUpdateView: (patch: Partial<ViewSettings>) => void;
  onSelectBody: (id: string | null) => void;
}

export function processCoPilotPrompt(
  prompt: string,
  ctx: CoPilotContext,
): { reply: string; actionsTaken: string[] } {
  const q = prompt.toLowerCase().trim();
  const actionsTaken: string[] = [];
  const { engine, selectedBody } = ctx;

  // 1. Direct scene-graph creation & manipulation commands
  if (q.includes("super-earth") || q.includes("super earth") || q.includes("create a") || q.includes("spawn ")) {
    const star = engine.bodies.find((b) => b.alive && b.category === "star") ?? engine.bodies.find((b) => b.alive);
    const parentMass = star ? star.massKg : M_SUN;
    const isRinged = q.includes("ring");
    const isCarbon = q.includes("carbon");
    const massMatch = q.match(/([\d.]+)\s*x?\s*(?:earth|m⊕)/i);
    const massMult = massMatch ? Math.max(0.1, Math.min(20, parseFloat(massMatch[1]))) : 1.8;
    const smaAu = star ? Math.sqrt(Math.max(0.05, star.luminosityW / 3.828e26)) * 1.15 : 1.1;
    const kep = keplerToCartesian(parentMass, massMult * M_EARTH, smaAu * AU_M, 0.04, 2, 0, 0, Math.random() * 360);
    const rad = Math.cbrt(massMult) * R_EARTH;
    const planet = createBody({
      name: isCarbon ? "Carbon Super-Earth" : "Custom Exoplanet",
      category: "planet",
      subtype: "ocean_world",
      massKg: massMult * M_EARTH,
      radiusM: rad,
      pos: star ? [star.pos[0] + kep.pos[0], star.pos[1] + kep.pos[1], star.pos[2] + kep.pos[2]] : kep.pos,
      vel: star ? [star.vel[0] + kep.vel[0], star.vel[1] + kep.vel[1], star.vel[2] + kep.vel[2]] : kep.vel,
      temperatureK: 290,
      colorHex: isCarbon ? "#0ea5e9" : "#2563eb",
      parentId: star?.id ?? null,
      biosphere: { active: true, habitabilityIndex: 0.91, era: "complex_aquatic", floraBiomass: 0.7 },
      rings: isRinged
        ? {
            innerRadiusM: 1.4 * rad,
            outerRadiusM: 2.35 * rad,
            colorHex: "#bae6fd",
            opacity: 0.85,
            tiltDeg: 0,
            gaps: [0.55],
            particleCount: 1100,
          }
        : null,
    });
    engine.bodies.push(planet);

    if (q.includes("shepherd") || q.includes("moon")) {
      for (let m = 0; m < 2; m++) {
        const mKep = keplerToCartesian(planet.massKg, 5e20, (m === 0 ? 1.32 : 2.45) * rad, 0.01, 0, 0, 0, m * 180);
        engine.bodies.push(
          createBody({
            name: `${planet.name} Shepherd ${m + 1}`,
            category: "moon",
            subtype: "icy_moon",
            massKg: 5e20,
            radiusM: rad * 0.09,
            pos: [planet.pos[0] + mKep.pos[0], planet.pos[1] + mKep.pos[1], planet.pos[2] + mKep.pos[2]],
            vel: [planet.vel[0] + mKep.vel[0], planet.vel[1] + mKep.vel[1], planet.vel[2] + mKep.vel[2]],
            parentId: planet.id,
          }),
        );
      }
      actionsTaken.push("Added 2 shepherd moons");
    }

    ctx.onSelectBody(planet.id);
    actionsTaken.push(`Spawned ${planet.name} (${massMult} M⊕) at ${smaAu.toFixed(2)} AU`);
    return {
      reply: `Created **${planet.name}** (${massMult.toFixed(1)} M⊕) in the habitable zone at ${smaAu.toFixed(2)} AU${isRinged ? " with a tilted ring system" : ""}.`,
      actionsTaken,
    };
  }

  if (q.includes("black hole") && (q.includes("turn") || q.includes("convert") || q.includes("sun") || q.includes("star"))) {
    const target = selectedBody ?? engine.bodies.find((b) => b.alive && b.category === "star");
    if (target) {
      target.category = "compact";
      target.subtype = "black_hole";
      target.radiusM = (2 * G_SI * Math.max(M_SUN, target.massKg)) / (2.9979e8 * 2.9979e8);
      target.luminosityW = 0.05 * 3.828e26;
      target.temperatureK = 1e-8;
      target.colorHex = "#080814";
      target.spectralClass = "BH";
      actionsTaken.push(`Collapsed ${target.name} into a Black Hole (mass conserved!)`);
      return {
        reply: `Collapsed **${target.name}** into a Black Hole while conserving its mass (${(target.massKg / M_SUN).toFixed(2)} M☉). Because $M$ is unchanged, planetary orbits stay stable while temperatures plummet!`,
        actionsTaken,
      };
    }
  }

  if (q.includes("dyson")) {
    const star = engine.bodies.find((b) => b.alive && b.category === "star");
    if (star) {
      const ds = buildMegastructureAround(star, "dyson_swarm");
      engine.bodies.push(ds);
      actionsTaken.push(`Constructed Dyson Swarm around ${star.name}`);
      return {
        reply: `Constructed a **Dyson Swarm** around ${star.name}. Visible starlight is dimmed while waste heat radiates strongly in the **Infrared** band—try switching to Infrared view!`,
        actionsTaken,
      };
    }
  }

  if (q.includes("supernova")) {
    const star = (selectedBody?.category === "star" ? selectedBody : null) ?? engine.bodies.find((b) => b.alive && b.category === "star");
    if (star) {
      const sn = triggerSupernova(star, engine.bodies, engine.simTimeS, false);
      engine.shockwaves.push(...sn.shockwaves);
      engine.debris.push(...sn.debris);
      actionsTaken.push(sn.summary);
      return { reply: sn.summary, actionsTaken };
    }
  }

  if (q.includes("terraform")) {
    const target = selectedBody ?? engine.bodies.find((b) => b.alive && b.category === "planet");
    if (target) {
      target.civilization.terraforming.orbitalMirrors += 2;
      target.civilization.terraforming.ghgFactories += 3;
      target.civilization.terraforming.magneticShield = true;
      target.climate.dynamoActive = true;
      target.climate.surfacePressurePa = Math.max(target.climate.surfacePressurePa, 65000);
      target.climate.meanTempK = 287;
      target.climate.oceanCoverage = Math.max(0.35, target.climate.oceanCoverage);
      target.biosphere.active = true;
      target.biosphere.floraBiomass = Math.max(0.35, target.biosphere.floraBiomass);
      actionsTaken.push(`Terraformed ${target.name} with orbital mirrors & magnetic shield`);
      return {
        reply: `Deployed orbital mirrors, greenhouse factories, and an L1 magnetic shield for **${target.name}**. Mean surface temperature stabilized near 287 K with liquid oceans.`,
        actionsTaken,
      };
    }
  }

  if (q.includes("infrared") || q.includes("ir ")) {
    ctx.onUpdateView({ spectralBand: "infrared" });
    actionsTaken.push("Switched viewport to Infrared (Thermal)");
    return { reply: "Switched the Multi-Spectral Telescope Viewport to **Infrared** to highlight thermal emissions and Dyson waste heat.", actionsTaken };
  }

  if (q.includes("relativity") || q.includes("gr")) {
    engine.settings.gravityLaw = "gr_pn";
    ctx.onUpdateView({ showSpacetimeGrid: true });
    actionsTaken.push("Enabled GR 1PN/2.5PN + Spacetime Curvature Grid");
    return { reply: "Enabled **General Relativity (1PN/2.5PN)** corrections and the **Spacetime Curvature Grid**.", actionsTaken };
  }

  if (q.includes("wormhole")) {
    const star = engine.bodies.find((b) => b.alive && b.category === "star");
    const r = star ? 0.8 * AU_M : 1e8;
    const a = createBody({ name: "Wormhole Alpha", category: "exotic", subtype: "wormhole", massKg: 1e22, radiusM: 0.08 * AU_M, pos: [r, 0, 0], pinned: true });
    const b = createBody({ name: "Wormhole Beta", category: "exotic", subtype: "wormhole", massKg: 1e22, radiusM: 0.08 * AU_M, pos: [-r, 0.2 * AU_M, 0], pinned: true, wormholePairId: a.id });
    a.wormholePairId = b.id;
    engine.bodies.push(a, b);
    actionsTaken.push("Spawned paired traversable Wormholes");
    return { reply: "Placed paired traversable **Morris-Thorne Wormholes** (`Alpha ↔ Beta`). Any body crossing one mouth emerges from the other with conserved momentum.", actionsTaken };
  }

  // 2. Scientific diagnostics & explanations on the selected body
  const target = selectedBody ?? engine.bodies.find((b) => b.alive && b.category === "planet") ?? engine.bodies[0];
  if (!target) {
    return { reply: "No active bodies in the simulation. Spawn a star or planet from the catalog to begin!", actionsTaken };
  }

  const parent = findDominantParent(target, engine.bodies);
  const kep = cartesianToKepler(target, parent, engine.settings.gMultiplier);
  const vEsc = Math.sqrt((2 * G_SI * Math.abs(target.massKg)) / Math.max(1, target.radiusM));
  const hill = parent ? computeHillSphere(parent, target) : 0;
  const roche = parent ? computeRocheLimit(parent, target) : 0;

  if (q.includes("boil") || q.includes("hot") || q.includes("temp") || q.includes("cold") || q.includes("freeze") || q.includes("why")) {
    const reasons: string[] = [];
    if (target.climate.greenhouseK > 60) reasons.push(`intense greenhouse trapping (+${target.climate.greenhouseK.toFixed(0)} K)`);
    if (target.climate.tidalHeatingW > 1e13) reasons.push(`strong tidal heating (${target.climate.tidalHeatingW.toExponential(1)} W)`);
    if (target.impactGlow > 0.1) reasons.push("recent hypervelocity impact thermal glow");
    if (target.climate.bondAlbedo > 0.55) reasons.push(`high ice-albedo reflection (${(target.climate.bondAlbedo * 100).toFixed(0)}%)`);
    if (reasons.length === 0) reasons.push("radiative equilibrium against incoming stellar flux");

    return {
      reply: `**${target.name}** currently averages **${target.climate.meanTempK.toFixed(1)} K** (${(target.climate.meanTempK - 273.15).toFixed(1)} °C). Primary drivers: ${reasons.join(", ")}. Surface pressure is **${(target.climate.surfacePressurePa / 101325).toFixed(3)} atm** with **${(target.climate.oceanCoverage * 100).toFixed(0)}%** ocean coverage.`,
      actionsTaken,
    };
  }

  void updateStellarPropertiesFromMass;
  return {
    reply: `**${target.name}** (${target.spectralClass}): Mass ${(target.massKg / M_EARTH).toFixed(3)} M⊕ · Temp ${target.climate.meanTempK.toFixed(1)} K · Escape Velocity ${(vEsc / 1000).toFixed(2)} km/s · Time Dilation ${(target.timeDilationFactor * 100).toFixed(6)}%${parent ? ` · Orbiting ${parent.name} at ${(kep.distanceM / AU_M).toFixed(3)} AU (e=${kep.eccentricity.toFixed(3)}, Hill ${(hill / 1e6).toFixed(0)} km, Roche ${(roche / 1e6).toFixed(0)} km)` : ""}.\n\nTry commands like: *"Create a carbon super-Earth with rings"*, *"Build a Dyson swarm"*, *"Terraform Mars"*, *"Enable General Relativity"*, or *"Switch to infrared view"*.`,
    actionsTaken,
  };
}
