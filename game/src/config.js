// Neon Strikers — shared tuning constants and tiny math helpers.
// One job: every number the rest of the game agrees on lives here.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Pitch rectangle inside the canvas (crowd ring sits around it).
export const PITCH = { x: 90, y: 110, w: 1100, h: 560 };
export const GOAL_W = 26; // goal depth drawn outside the pitch line
export const GOAL_MOUTH = 170; // goal mouth height
export const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

export const MATCH_SECONDS = 120; // 2 real minutes stand in for a 90' match
export const PLAYER_R = 15;
export const BALL_R = 9;
export const POSSESSION_R = 26;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Neon Strikers',
    short: 'NEO',
    kit: '#19d3ff',
    trim: '#ffffff',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Solar Rovers',
    short: 'SOL',
    kit: '#ff9a1f',
    trim: '#2b1a00',
    attackDir: -1, // attacks the left-hand goal
  },
};

export const DIFFICULTIES = [
  { key: 'amateur', label: 'Amateur', aiSpeed: 0.82, aiReact: 0.55, gkReach: 0.85, shotError: 26 },
  { key: 'pro', label: 'Pro', aiSpeed: 1.0, aiReact: 0.8, gkReach: 1.0, shotError: 16 },
  { key: 'world', label: 'World Class', aiSpeed: 1.16, aiReact: 1.0, gkReach: 1.15, shotError: 9 },
];

export const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];

// Base formation spots, in pitch fractions from the team's own goal.
// Each side mirrors the other; x flips by attack direction.
export const FORMATION = [
  { fx: 0.06, fy: 0.5 }, // GK
  { fx: 0.26, fy: 0.24 }, // DF
  { fx: 0.26, fy: 0.76 }, // DF
  { fx: 0.4, fy: 0.62 }, // MF (off the centre line, clear of the kickoff taker)
  { fx: 0.68, fy: 0.5 }, // FW
];

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function formatClock(remainingSeconds) {
  const elapsed = MATCH_SECONDS - Math.max(0, remainingSeconds);
  const minute = Math.min(90, Math.floor((elapsed / MATCH_SECONDS) * 90) + 1);
  return `${String(minute).padStart(2, '0')}'`;
}

export function formatTimeLeft(remainingSeconds) {
  const s = Math.max(0, Math.ceil(remainingSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
