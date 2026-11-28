export type Expression =
  | "curious"
  | "happy"
  | "playful"
  | "excited"
  | "surprised"
  | "sleepy"
  | "bliss"
  | "mischievous";

export type TrickType =
  | "none"
  | "spiritBallPlay"
  | "spinJump"
  | "foxPounce"
  | "wispPounce"
  | "cuddleRoll"
  | "makingBiscuits"
  | "crystalFlare"
  | "cheekBunt"
  | "playBow"
  | "wingFlutter"
  | "noseBoop"
  | "auroraFlourish";

export type PostureType = "standing" | "sitting" | "loafing" | "curledSleep";

export type IdleActionType =
  | "none"
  | "playSpiritBall"
  | "lazySwat"
  | "earScratch"
  | "sniffInspect"
  | "makingBiscuits"
  | "catFaceWash"
  | "tailGroom"
  | "chaseWisp"
  | "cuddleRoll"
  | "cheekBunt"
  | "stretchYawn"
  | "tailPlay"
  | "tippyTaps"
  | "slowBlink"
  | "dreamTwitch";

export type PetZone =
  | "none"
  | "crown"
  | "ears"
  | "chin"
  | "cheekLeft"
  | "cheekRight"
  | "nose"
  | "belly";

export interface SharedRuntimeRef {
  // Pointer & proximity
  pointerX: number; // normalized -1..1 relative to Azurite center
  pointerY: number; // normalized -1..1 relative to Azurite center
  lastPointerMoveAt: number;
  cursorProximity: number; // 0..1 when cursor calmly approaches Azurite
  cursorStalkEnergy: number; // 0..1 when user wiggles cursor near Azurite like a cat wand
  startleTimer: number; // 0..0.45 brief flinch when cursor swoops unexpectedly

  // Personality & mood (expressed purely through 3D behavior, zero UI clutter)
  affection: number; // 0..1
  energy: number; // 0..1
  curiosity: number; // 0..1

  // Locomotion & drag inertia
  facingYaw: number;
  moveSpeed: number; // 0..1 normalized travel speed
  lateralVelX: number; // -1..1 horizontal velocity inertia
  lateralVelY: number; // -1..1 vertical velocity inertia
  dragAccelX: number; // -1..1 drag acceleration for pendulum swing
  dragAccelY: number; // -1..1 drag acceleration for pendulum swing
  landingTimer: number; // 0..0.55 post-drag / post-walk landing bounce
  landingStrength: number; // 0.3..1.2
  turnAnticipation: number; // 0..1 pre-walk turn anticipation
  isWalking: boolean;
  isDragging: boolean;
  dragHoldDuration: number;

  // Petting & direct interaction
  isPetting: boolean;
  petZone: PetZone;
  petStrokeSpeed: number; // 0..1 gentle vs brisk petting
  pettingDuration: number; // seconds continuously petted
  postPetTimer: number; // brief crisp settle / ear shake after petting ends
  boopTimer: number; // brief muzzle scrunch timer
  wakeUpTimer: number; // 0..0.85 drowsy head-lift/double-blink when woken from nap

  // Environment & reading awareness
  scrollImpulse: number;
  scrollDir: number; // -1..1 scroll direction impulse
  burstEnergy: number;
  flourishEnergy: number;
  isUserReading: boolean;

  // State machine
  posture: PostureType;
  expression: Expression;
  trick: TrickType;
  trickTimer: number;
  trickDuration: number;
  idleAction: IdleActionType;
  idleActionTimer: number;
  idleActionDuration: number;
}

export interface TailConfig {
  pos: [number, number, number];
  fanRoll: number;
  curlYaw: number;
  pitchBack: number;
  scale: number;
  phase: number;
}

export interface ChestLockSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
  tier: "white" | "sky" | "gradient";
}

export interface SpiritMoteSpec {
  radius: number;
  speed: number;
  yBase: number;
  phase: number;
  scale: number;
  bobAmp: number;
  isOrchid: boolean;
}

export const AFFECTION_HEART_COUNT = 5;
export const DREAM_MOTE_COUNT = 4;
export const BURST_SPARK_COUNT = 8;

export const TRICK_SEQUENCE: { trick: TrickType; expression: Expression; duration: number }[] = [
  { trick: "foxPounce", expression: "mischievous", duration: 2.05 },
  { trick: "spiritBallPlay", expression: "playful", duration: 2.65 },
  { trick: "cheekBunt", expression: "bliss", duration: 1.65 },
  { trick: "makingBiscuits", expression: "happy", duration: 1.95 },
  { trick: "cuddleRoll", expression: "playful", duration: 1.9 },
  { trick: "wispPounce", expression: "playful", duration: 1.5 },
  { trick: "spinJump", expression: "excited", duration: 1.12 },
  { trick: "playBow", expression: "playful", duration: 1.2 },
  { trick: "crystalFlare", expression: "excited", duration: 1.2 },
  { trick: "wingFlutter", expression: "happy", duration: 1.18 },
];

export const AUTONOMOUS_IDLE_POOL: {
  action: Exclude<IdleActionType, "none" | "dreamTwitch">;
  duration: number;
  seatedOk: boolean;
  calmOk: boolean;
  weight: number;
}[] = [
  { action: "slowBlink", duration: 1.65, seatedOk: true, calmOk: true, weight: 2.2 },
  { action: "sniffInspect", duration: 1.95, seatedOk: true, calmOk: true, weight: 1.6 },
  { action: "earScratch", duration: 2.1, seatedOk: true, calmOk: true, weight: 1.5 },
  { action: "catFaceWash", duration: 2.35, seatedOk: true, calmOk: true, weight: 1.5 },
  { action: "tailGroom", duration: 2.35, seatedOk: true, calmOk: true, weight: 1.4 },
  { action: "lazySwat", duration: 1.65, seatedOk: true, calmOk: false, weight: 1.2 },
  { action: "makingBiscuits", duration: 2.35, seatedOk: true, calmOk: true, weight: 1.3 },
  { action: "tailPlay", duration: 1.9, seatedOk: true, calmOk: false, weight: 1.0 },
  { action: "playSpiritBall", duration: 2.95, seatedOk: false, calmOk: false, weight: 1.2 },
  { action: "stretchYawn", duration: 2.4, seatedOk: false, calmOk: true, weight: 1.1 },
  { action: "cheekBunt", duration: 1.8, seatedOk: false, calmOk: false, weight: 0.9 },
  { action: "cuddleRoll", duration: 2.3, seatedOk: false, calmOk: false, weight: 0.9 },
  { action: "chaseWisp", duration: 2.2, seatedOk: false, calmOk: false, weight: 0.9 },
  { action: "tippyTaps", duration: 1.55, seatedOk: false, calmOk: false, weight: 0.8 },
];

// 3-Segment Articulated Nine-Tails Split Points
export const TAIL_SPLIT_1 = 0.36;
export const TAIL_SPLIT_2 = 0.70;

export const TAIL_PIVOT_1: [number, number, number] = [0, 0.39, -0.14];
export const TAIL_PIVOT_2: [number, number, number] = [0, 0.77, -0.10];

// 9 Tails anchored relative to pelvis ([0, 0.35, -0.12] -> wrapper at [0, -0.27, 0.08] = world [0, 0.08, -0.04])
export const TAIL_CONFIGS: TailConfig[] = [
  { pos: [-0.20, 0.14, -0.14], fanRoll: 2.02, curlYaw: 1.05, pitchBack: -0.14, scale: 0.82, phase: 0.0 },
  { pos: [-0.25, 0.22, -0.20], fanRoll: 1.48, curlYaw: 1.08, pitchBack: -0.20, scale: 0.90, phase: 0.7 },
  { pos: [-0.24, 0.30, -0.26], fanRoll: 0.94, curlYaw: 0.95, pitchBack: -0.24, scale: 0.98, phase: 1.4 },
  { pos: [-0.15, 0.35, -0.30], fanRoll: 0.42, curlYaw: 0.55, pitchBack: -0.22, scale: 1.08, phase: 2.1 },
  { pos: [0.00, 0.38, -0.32], fanRoll: 0.00, curlYaw: 0.04, pitchBack: -0.18, scale: 1.20, phase: 2.8 },
  { pos: [0.15, 0.35, -0.30], fanRoll: -0.42, curlYaw: -0.55, pitchBack: -0.22, scale: 1.08, phase: 3.5 },
  { pos: [0.24, 0.30, -0.26], fanRoll: -0.94, curlYaw: -0.95, pitchBack: -0.24, scale: 0.98, phase: 4.2 },
  { pos: [0.25, 0.22, -0.20], fanRoll: -1.48, curlYaw: -1.08, pitchBack: -0.20, scale: 0.90, phase: 4.9 },
  { pos: [0.20, 0.14, -0.14], fanRoll: -2.02, curlYaw: -1.05, pitchBack: -0.14, scale: 0.82, phase: 5.6 },
];

export interface TailCrystalSlot {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
  highlight?: boolean;
  edged?: boolean;
}

// 2 Crystal clusters mounted on Segment 1 (mid) relative to TAIL_PIVOT_1
export const TAIL_MID_CRYSTAL_SLOTS: TailCrystalSlot[] = [
  {
    pos: [0, 0.68 - TAIL_PIVOT_1[1], -0.13 - TAIL_PIVOT_1[2]],
    rot: [-1.05, 0.1, 0.15],
    scale: [0.68, 0.98, 0.68],
    highlight: true,
  },
  {
    pos: [-0.048, 0.60 - TAIL_PIVOT_1[1], -0.05 - TAIL_PIVOT_1[2]],
    rot: [-0.4, -0.4, 0.35],
    scale: [0.58, 0.86, 0.58],
  },
];

// 3 Crystal clusters mounted on Segment 2 (tip) relative to TAIL_PIVOT_2
export const TAIL_TIP_CRYSTAL_SLOTS: TailCrystalSlot[] = [
  {
    pos: [0, 0.88 - TAIL_PIVOT_2[1], 0.05 - TAIL_PIVOT_2[2]],
    rot: [0.35, 0.2, 0.05],
    scale: [1.0, 1.35, 0.95],
    edged: true,
  },
  {
    pos: [0.055, 0.81 - TAIL_PIVOT_2[1], 0.02 - TAIL_PIVOT_2[2]],
    rot: [-0.15, 0.45, -0.42],
    scale: [0.7, 1.0, 0.7],
    highlight: true,
  },
  {
    pos: [0, 0.91 - TAIL_PIVOT_2[1], 0.16 - TAIL_PIVOT_2[2]],
    rot: [1.1, -0.15, -0.1],
    scale: [0.62, 0.92, 0.62],
  },
];

// 19-Lock 3-Tier Sculpted Chest Mane relative to chestRef ([0, 0.36, 0.04])
export const CHEST_LOCKS: ChestLockSpec[] = [
  { pos: [-0.21, 0.25, 0.13], rot: [-0.28, -0.38, -0.58], scale: [0.92, 0.78, 0.85], tier: "white" },
  { pos: [-0.14, 0.23, 0.19], rot: [-0.36, -0.22, -0.34], scale: [0.98, 0.84, 0.9], tier: "white" },
  { pos: [-0.06, 0.22, 0.23], rot: [-0.4, -0.08, -0.12], scale: [1.04, 0.9, 0.95], tier: "white" },
  { pos: [0.0, 0.22, 0.25], rot: [-0.42, 0, 0], scale: [1.08, 0.94, 1.0], tier: "white" },
  { pos: [0.06, 0.22, 0.23], rot: [-0.4, 0.08, 0.12], scale: [1.04, 0.9, 0.95], tier: "white" },
  { pos: [0.14, 0.23, 0.19], rot: [-0.36, 0.22, 0.34], scale: [0.98, 0.84, 0.9], tier: "white" },
  { pos: [0.21, 0.25, 0.13], rot: [-0.28, 0.38, 0.58], scale: [0.92, 0.78, 0.85], tier: "white" },

  { pos: [-0.22, 0.15, 0.14], rot: [-0.16, -0.45, -0.5], scale: [1.05, 1.08, 0.95], tier: "sky" },
  { pos: [-0.14, 0.13, 0.21], rot: [-0.22, -0.26, -0.26], scale: [1.15, 1.15, 1.02], tier: "sky" },
  { pos: [-0.06, 0.12, 0.25], rot: [-0.26, -0.1, -0.08], scale: [1.18, 1.22, 1.05], tier: "sky" },
  { pos: [0.0, 0.12, 0.27], rot: [-0.26, 0, 0], scale: [1.22, 1.26, 1.08], tier: "sky" },
  { pos: [0.06, 0.12, 0.25], rot: [-0.26, 0.1, 0.08], scale: [1.18, 1.22, 1.05], tier: "sky" },
  { pos: [0.14, 0.13, 0.21], rot: [-0.22, 0.26, 0.26], scale: [1.15, 1.15, 1.02], tier: "sky" },
  { pos: [0.22, 0.15, 0.14], rot: [-0.16, 0.45, 0.5], scale: [1.05, 1.08, 0.95], tier: "sky" },

  { pos: [-0.15, 0.02, 0.21], rot: [-0.08, -0.22, 0.16], scale: [1.05, 1.18, 0.95], tier: "gradient" },
  { pos: [-0.075, 0.0, 0.24], rot: [-0.1, -0.08, 0.08], scale: [1.12, 1.28, 1.02], tier: "gradient" },
  { pos: [0.0, -0.01, 0.255], rot: [-0.12, 0, 0], scale: [1.18, 1.36, 1.05], tier: "gradient" },
  { pos: [0.075, 0.0, 0.24], rot: [-0.1, 0.08, -0.08], scale: [1.12, 1.28, 1.02], tier: "gradient" },
  { pos: [0.15, 0.02, 0.21], rot: [-0.08, 0.22, -0.16], scale: [1.05, 1.18, 0.95], tier: "gradient" },
];

export const CHEEK_RUFF_LOCKS: { pos: [number, number, number]; rot: [number, number, number]; scale: number; sky?: boolean }[] = [
  { pos: [0.0, 0.04, 0.02], rot: [0.1, 0.1, -1.18], scale: 0.72 },
  { pos: [-0.03, -0.02, 0.03], rot: [0.12, 0.18, -1.42], scale: 0.84, sky: true },
  { pos: [-0.04, -0.09, 0.02], rot: [0.06, 0.22, -1.68], scale: 0.78, sky: true },
  { pos: [-0.01, -0.15, -0.02], rot: [-0.05, 0.25, -1.95], scale: 0.68 },
];

export const CROWN_LOCKS: { pos: [number, number, number]; rot: [number, number, number]; scale: number }[] = [
  { pos: [0.0, 0.34, 0.04], rot: [-0.3, 0, Math.PI], scale: 0.76 },
  { pos: [-0.06, 0.33, 0.05], rot: [-0.25, 0, Math.PI + 0.32], scale: 0.68 },
  { pos: [0.06, 0.33, 0.05], rot: [-0.25, 0, Math.PI - 0.32], scale: 0.68 },
  { pos: [-0.04, 0.36, -0.03], rot: [-0.5, 0, Math.PI + 0.18], scale: 0.72 },
  { pos: [0.04, 0.36, -0.03], rot: [-0.5, 0, Math.PI - 0.18], scale: 0.72 },
];

export const INNER_EAR_TUFTS: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [
  { pos: [0.045, 0.14, 0.068], rot: [-0.22, 0.05, -0.28], scale: [0.48, 0.38, 0.42] },
  { pos: [0.02, 0.19, 0.062], rot: [-0.18, 0.08, -0.14], scale: [0.4, 0.34, 0.38] },
  { pos: [0.055, 0.09, 0.065], rot: [-0.25, 0.04, -0.45], scale: [0.34, 0.3, 0.34] },
];

export const WING_FINGER_SPARS: { pos: [number, number, number]; rotZ: number; radTop: number; len: number }[] = [
  { pos: [-0.41, 0.21, -0.05], rotZ: 1.54, radTop: 0.011, len: 0.34 },
  { pos: [-0.34, 0.11, -0.04], rotZ: 2.15, radTop: 0.01, len: 0.29 },
  { pos: [-0.22, 0.04, -0.025], rotZ: 2.55, radTop: 0.009, len: 0.22 },
];

export const WING_CRYSTALS: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number]; highlight?: boolean }[] = [
  { pos: [-0.14, 0.16, -0.01], rot: [0.1, 0.1, 0.75], scale: [0.7, 1.35, 0.45], highlight: true },
  { pos: [-0.33, 0.29, -0.045], rot: [0.08, 0.08, 1.05], scale: [0.9, 1.75, 0.5] },
  { pos: [-0.45, 0.37, -0.065], rot: [0.05, 0.08, 0.96], scale: [0.58, 1.15, 0.42], highlight: true },
  { pos: [-0.35, 0.15, -0.04], rot: [0.1, 0.05, 1.48], scale: [0.85, 1.65, 0.48], highlight: true },
  { pos: [-0.22, 0.06, -0.025], rot: [0.12, 0.05, 1.85], scale: [0.72, 1.45, 0.45] },
  { pos: [-0.46, 0.25, -0.06], rot: [0.08, 0.05, 1.25], scale: [0.52, 1.05, 0.4] },
  { pos: [-0.29, 0.21, -0.035], rot: [0.06, 0.08, 1.22], scale: [0.55, 1.1, 0.4], highlight: true },
];

export const LEG_CRYSTALS: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [
  { pos: [0.052, -0.02, 0.015], rot: [0.2, 0.4, -0.35], scale: [0.46, 0.85, 0.34] },
  { pos: [0.056, -0.055, -0.02], rot: [-0.15, 0.5, -0.5], scale: [0.38, 0.68, 0.3] },
  { pos: [0.046, 0.015, -0.015], rot: [0.1, 0.3, -0.25], scale: [0.35, 0.64, 0.28] },
  { pos: [0.048, -0.075, 0.018], rot: [0.3, 0.4, -0.6], scale: [0.3, 0.55, 0.26] },
];

export const ANKLE_CUFF_ANGLES = [-0.5, 0, 0.5];

export const PAW_TOE_X = [-0.036, -0.012, 0.012, 0.036];
export const PAW_TOE_Z = [0.064, 0.078, 0.078, 0.064];

export const SPIRIT_MOTE_SPECS: SpiritMoteSpec[] = Array.from({ length: 8 }, (_, i) => ({
  radius: 0.74 + ((i * 29) % 7) * 0.045,
  speed: (i % 2 === 0 ? 1 : -1) * (0.22 + (i % 4) * 0.055),
  yBase: 0.16 + ((i * 19) % 8) * 0.085,
  phase: i * 1.35,
  scale: 0.78 + (i % 3) * 0.22,
  bobAmp: 0.045 + (i % 3) * 0.018,
  isOrchid: i % 2 === 1,
}));

export const SPIRIT_BALL_WISP_PHASES = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
