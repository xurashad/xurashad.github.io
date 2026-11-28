export interface SpringState {
  value: number;
  velocity: number;
}

export function createSpring(initial = 0): SpringState {
  return { value: initial, velocity: 0 };
}

/**
 * Second-order spring-damper integrator with automatic substepping so
 * secondary motion (ears, fur locks, squash/stretch, drag swing) stays
 * smooth and unconditionally stable across variable frame times.
 */
export function stepSpring(
  s: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number
): number {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  if (clampedDt <= 0) return s.value;

  const steps = clampedDt > 0.02 ? 2 : 1;
  const h = clampedDt / steps;
  for (let i = 0; i < steps; i++) {
    const acc = (target - s.value) * stiffness - s.velocity * damping;
    s.velocity += acc * h;
    s.value += s.velocity * h;
  }
  return s.value;
}

/**
 * Frame-rate-independent shortest-arc angular damping in [-PI, PI].
 */
export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * Math.min(dt, 0.05)));
}
