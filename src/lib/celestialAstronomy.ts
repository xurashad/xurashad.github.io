export interface LunarPhaseInfo {
  /** Normalized cycle progress 0..1 (0 = New Moon, 0.5 = Full Moon) */
  phase: number;
  /** Illuminated percentage 0..100 */
  illumination: number;
  /** Human-readable phase name */
  name: string;
  /** Minimalist astronomical glyph */
  emoji: string;
}

const SYNODIC_MONTH_DAYS = 29.53058867;
const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
const MS_PER_DAY = 86_400_000;

const PHASE_NAMES: { max: number; name: string; emoji: string }[] = [
  { max: 0.0625, name: "New Moon", emoji: "🌑" },
  { max: 0.1875, name: "Waxing Crescent", emoji: "🌒" },
  { max: 0.3125, name: "First Quarter", emoji: "🌓" },
  { max: 0.4375, name: "Waxing Gibbous", emoji: "🌔" },
  { max: 0.5625, name: "Full Moon", emoji: "🌕" },
  { max: 0.6875, name: "Waning Gibbous", emoji: "🌖" },
  { max: 0.8125, name: "Last Quarter", emoji: "🌗" },
  { max: 0.9375, name: "Waning Crescent", emoji: "🌘" },
];

/**
 * Computes the deterministic lunar phase from synodic orbital period math.
 * Zero network or external API calls.
 */
export function getLunarPhase(date: Date = new Date()): LunarPhaseInfo {
  const daysSinceRef = (date.getTime() - REFERENCE_NEW_MOON_MS) / MS_PER_DAY;
  const cycles = daysSinceRef / SYNODIC_MONTH_DAYS;
  const phase = ((cycles % 1) + 1) % 1;
  const illumination = Math.round(((1 - Math.cos(phase * Math.PI * 2)) * 0.5) * 100);

  let name = "New Moon";
  let emoji = "🌑";
  for (const entry of PHASE_NAMES) {
    if (phase < entry.max) {
      name = entry.name;
      emoji = entry.emoji;
      break;
    }
  }

  return { phase, illumination, name, emoji };
}

/**
 * Returns the diurnal solar meridian angle in radians (0..2π) from UTC time.
 */
export function getSolarMeridianAngle(date: Date = new Date()): number {
  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600;
  return ((utcHours / 24) * Math.PI * 2) % (Math.PI * 2);
}
