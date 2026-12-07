// Neon Strikers — team AI: support runs, pressing, tackling, goalkeeping.
// One job: move every player the human is not controlling.

import { PITCH, CENTER, PLAYER_R, TEAMS, clamp, dist, angleTo, lerp } from './config.js';
import { ballOwner, opponentGoalCenter, kickBall, tryPass } from './world.js';

function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) { p.vx = 0; p.vy = 0; return; }
  const s = Math.min(speed, d / Math.max(dt, 0.001) * 0.9);
  p.vx = ((tx - p.x) / d) * s;
  p.vy = ((ty - p.y) / d) * s;
  p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

function driftHome(p, dt, speed) {
  // Ease back toward the formation spot, keeping some shape.
  const hx = p.homeX + Math.sin(p.index * 2.1 + p.team.length) * 0;
  moveToward(p, hx, p.homeY, speed * 0.55, dt);
}

function goalkeeperStep(state, p, dt, diff) {
  const b = state.ball;
  const defendX = p.team === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  // Shuffle along the line to cover the angle; charge a slow roller.
  const targetY = clamp(b.y, CENTER.y - 95, CENTER.y + 95);
  const ballClose = dist(p.x, p.y, b.x, b.y) < 190 * diff.gkReach;
  const ballSlow = Math.hypot(b.vx, b.vy) < 420;
  if (ballClose && ballSlow && !ballOwner(state)) {
    moveToward(p, b.x, b.y, p.speed * 1.05 * diff.aiSpeed, dt);
  } else {
    moveToward(p, defendX, targetY, p.speed * 0.9, dt);
  }
  // A keeper smothers a loose ball on contact.
  if (!ballOwner(state) && dist(p.x, p.y, b.x, b.y) < 30) {
    p.hasBall = true;
    b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
  }
}

function outfieldStep(state, p, dt, diff, isHome) {
  const b = state.ball;
  const owner = ballOwner(state);
  const myTeamHasIt = owner && owner.team === p.team;
  const oppHasIt = owner && owner.team !== p.team;
  const attackDir = TEAMS[p.team].attackDir;

  if (p.role === 'GK') { goalkeeperStep(state, p, dt, diff); return; }

  if (owner === p) {
    // Dribbling AI: push upfield, veer away from the nearest presser.
    const goal = opponentGoalCenter(state, p.team);
    let tx = p.x + attackDir * 90;
    let ty = goal.y + (p.y - goal.y) * 0.4;
    let nearest = null;
    let nd = Infinity;
    for (const q of state.players) {
      if (q.team === p.team) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < nd) { nd = d; nearest = q; }
    }
    if (nearest && nd < 90) {
      ty += p.y < nearest.y ? -70 : 70; // sidestep the press
      tx += attackDir * 40;
    }
    // AI shoots when close and central, passes when crowded.
    const gd = dist(p.x, p.y, goal.x, goal.y);
    if (gd < 260 && Math.abs(p.y - CENTER.y) < 150 && p.kickCooldown <= 0) {
      const ga = angleTo(p.x, p.y, goal.x, goal.y + (Math.random() - 0.5) * 60);
      kickBall(state, p, ga, 620 + Math.random() * 200, 160 + Math.random() * 120);
      state.stats.shots += 1;
      return;
    }
    if (nearest && nd < 55 && Math.random() < dt * diff.aiReact * 2.2 && p.kickCooldown <= 0) {
      tryPass(state, p, angleTo(p.x, p.y, goal.x, goal.y));
      return;
    }
    moveToward(p, tx, ty, p.speed * 0.92 * diff.aiSpeed, dt);
    return;
  }

  if (myTeamHasIt) {
    // Support: push into space ahead of the ball, stay onside of the play.
    const ahead = owner.x + attackDir * 130;
    const lane = p.homeY + (owner.y - CENTER.y) * 0.25;
    const tx = clamp(ahead + (p.index - 2) * 46, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const ty = clamp(lane, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    moveToward(p, tx, ty, p.speed * 0.8 * diff.aiSpeed, dt);
    return;
  }

  if (oppHasIt) {
    // Press: closest two close down the carrier, the rest mark and cover.
    const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
    const sorted = [...mates].sort(
      (a, c) => dist(a.x, a.y, owner.x, owner.y) - dist(c.x, c.y, owner.x, owner.y),
    );
    const rank = sorted.indexOf(p);
    if (rank === 0) {
      moveToward(p, owner.x, owner.y, p.speed * 1.02 * diff.aiSpeed, dt);
      // Tackle: win a loose-enough ball on contact.
      if (dist(p.x, p.y, owner.x, owner.y) < PLAYER_R * 2 + 4 && Math.random() < dt * 2.4 * diff.aiReact) {
        owner.hasBall = false;
        p.hasBall = true;
        state.stats.tackles += 1;
        if (isHome) state.controlled = state.players.indexOf(p);
      }
    } else if (rank === 1) {
      moveToward(p, owner.x - attackDir * 60, owner.y + (p.index % 2 === 0 ? -70 : 70), p.speed * 0.95 * diff.aiSpeed, dt);
    } else {
      // Drop goal-side between the ball and our own goal.
      const defendX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
      const gx = lerp(owner.x, defendX, 0.45);
      const gy = lerp(owner.y, CENTER.y, 0.45);
      moveToward(p, gx, gy, p.speed * 0.8 * diff.aiSpeed, dt);
    }
    return;
  }

  // Loose ball: nearest chases it, the rest hold shape.
  const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
  const sorted = [...mates].sort(
    (a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y),
  );
  if (sorted[0] === p) {
    moveToward(p, b.x, b.y, p.speed * 1.05 * diff.aiSpeed, dt);
  } else {
    driftHome(p, dt, p.speed);
  }
}

export function updateAI(state, dt) {
  const diff = state.difficulty;
  const controlled = state.players[state.controlled];
  for (const p of state.players) {
    if (p === controlled && p.team === 'home') continue;
    if (p.celebrate > 0) {
      // Celebrating players hop on the spot instead of playing.
      p.vx = 0; p.vy = 0;
      continue;
    }
    // Stamina: AI sprints fade the same way the human's does.
    if (Math.hypot(p.vx, p.vy) > p.speed * 1.05) {
      p.stamina = Math.max(20, p.stamina - 10 * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + 10 * dt);
    }
    outfieldStep(state, p, dt, diff, p.team === 'home');
  }
}
