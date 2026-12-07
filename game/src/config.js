// Tropika Kickoff — shared constants: pitch geometry, teams, formations, tuning.

export const VIEW = { width: 1280, height: 800 };

export const PITCH = {
  left: 72,
  right: 1208,
  top: 150,
  bottom: 738,
  goalHalf: 64, // half the goal mouth, in pixels
  goalDepth: 30, // how far the net box sticks out past the goal line
};
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;

export const TEAMS = [
  {
    id: 0,
    name: "TROPIKA",
    short: "TRO",
    shirt: "#0fb5a8",
    shirtDark: "#07776f",
    shorts: "#07332f",
    trim: "#d9fff7",
    attackDir: 1, // Tropika attacks the right-hand goal
  },
  {
    id: 1,
    name: "KARANG",
    short: "KAR",
    shirt: "#ff5a4e",
    shirtDark: "#c73327",
    shorts: "#3d0f0c",
    trim: "#ffe9e4",
    attackDir: -1, // Karang attacks the left-hand goal
  },
];

// Home spots as fractions of the pitch, from each team's own goal outward.
// role: GK guards the net, DF holds the line, MF links play, FW hunts goals.
export const FORMATION = [
  { role: "GK", fx: 0.035, fy: 0.5, number: 1 },
  { role: "DF", fx: 0.2, fy: 0.26, number: 4 },
  { role: "DF", fx: 0.2, fy: 0.74, number: 5 },
  { role: "MF", fx: 0.38, fy: 0.5, number: 8 },
  { role: "FW", fx: 0.47, fy: 0.42, number: 9 },
];

export const TUNING = {
  playerRadius: 17,
  ballRadius: 10,
  walkSpeed: 235,
  sprintSpeed: 355,
  aiSpeed: 218,
  aiSprintSpeed: 322,
  keeperSpeed: 305,
  ballFriction: 0.55, // velocity kept per second while rolling free
  dribbleOffset: 24, // ball sits this far ahead of the dribbler's boots
  stealRange: 30,
  passPower: 520,
  shotPower: 880,
  aiShotPower: 760,
  staminaDrain: 0.34, // per second of sprinting
  staminaRegen: 0.2,
  goalCelebrationSeconds: 2.4,
  kickoffFreezeSeconds: 0.9,
  keeperReach: 34, // keepers pluck balls from a little further away
  outfieldReach: 24,
};

export const MATCH_LENGTHS = [60, 120, 180]; // selectable match clocks, seconds
export const DEFAULT_MATCH_INDEX = 1;

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

// Deterministic PRNG so screenshot scenes and confetti repeat exactly.
export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
