// Neon Strikers — match state, ball physics, passing, shooting, goals.
// One job: the rules of soccer on this pitch. No drawing, no sound here.

import {
  PITCH, CENTER, GOAL_MOUTH, PLAYER_R, BALL_R, POSSESSION_R,
  TEAMS, DIFFICULTIES, FORMATION, ROLES, MATCH_SECONDS, clamp, dist, angleTo, lerp,
} from './config.js';

export function createPlayer(teamKey, index) {
  const team = TEAMS[teamKey];
  const spot = FORMATION[index];
  const fx = team.attackDir === 1 ? spot.fx : 1 - spot.fx;
  return {
    team: teamKey,
    index,
    role: ROLES[index],
    number: teamKey === 'home' ? index + 1 : index + 11,
    x: PITCH.x + PITCH.w * fx,
    y: PITCH.y + PITCH.h * spot.fy,
    homeX: PITCH.x + PITCH.w * fx,
    homeY: PITCH.y + PITCH.h * spot.fy,
    vx: 0,
    vy: 0,
    speed: 205,
    stamina: 100,
    hasBall: false,
    kickCooldown: 0,
    celebrate: 0,
  };
}

export function createMatch(difficultyIndex = 0) {
  const players = [];
  for (let i = 0; i < 5; i++) players.push(createPlayer('home', i));
  for (let i = 0; i < 5; i++) players.push(createPlayer('away', i));
  const state = {
    phase: 'menu', // menu | playing | goal | paused | fulltime
    difficultyIndex,
    difficulty: DIFFICULTIES[difficultyIndex],
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    ball: { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: 'home' },
    players,
    controlled: 4, // index into home players (the FW starts on the ball)
    passTarget: null,
    passTrail: [],
    shotCharge: 0,
    shotCharging: false,
    goalBanner: 0,
    goalScorer: null,
    crowdEnergy: 0.25,
    crowdJump: 0,
    message: '',
    messageTimer: 0,
    result: null, // 'win' | 'draw' | 'loss' once full time sounds
    kickoffTeam: 'home',
    stats: { passes: 0, shots: 0, goals: 0, tackles: 0 },
    time: 0,
  };
  resetKickoff(state, 'home');
  return state;
}

export function resetKickoff(state, teamWithBall) {
  const { players } = state;
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.celebrate = 0;
  }
  state.ball.x = CENTER.x;
  state.ball.y = CENTER.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.lastTouch = teamWithBall;
  state.kickoffTeam = teamWithBall;
  const taker = players.find(
    (p) => p.team === teamWithBall && p.role === 'FW',
  );
  if (taker) {
    taker.x = CENTER.x - (teamWithBall === 'home' ? 24 : -24);
    taker.y = CENTER.y;
    taker.hasBall = true;
  }
  state.controlled = teamWithBall === 'home'
    ? players.findIndex((p) => p === taker)
    : nearestHomeToBall(state);
  state.passTarget = null;
  state.shotCharge = 0;
  state.shotCharging = false;
}

export function nearestHomeToBall(state) {
  let best = 0;
  let bestD = Infinity;
  state.players.forEach((p, i) => {
    if (p.team !== 'home') return;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

export function ballOwner(state) {
  return state.players.find((p) => p.hasBall) || null;
}

function goalLineX(teamKey) {
  // The goal a team defends: home defends the left line.
  return teamKey === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

export function opponentGoalCenter(state, teamKey) {
  const dir = TEAMS[teamKey].attackDir;
  return {
    x: dir === 1 ? PITCH.x + PITCH.w : PITCH.x,
    y: CENTER.y,
  };
}

export function kickBall(state, player, angle, power, lift) {
  const b = state.ball;
  b.vx = Math.cos(angle) * power;
  b.vy = Math.sin(angle) * power;
  b.vz = lift;
  b.lastTouch = player.team;
  player.hasBall = false;
  player.kickCooldown = 0.25;
}

export function tryPass(state, fromPlayer, aimAngle) {
  const mates = state.players.filter(
    (p) => p.team === fromPlayer.team && p !== fromPlayer && p.role !== 'GK',
  );
  if (mates.length === 0) return false;
  // Best mate: most aligned with the aim, weighted toward forward runs.
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const a = angleTo(fromPlayer.x, fromPlayer.y, m.x, m.y);
    let diff = Math.abs(a - aimAngle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const d = dist(fromPlayer.x, fromPlayer.y, m.x, m.y);
    const score = Math.cos(diff) * 2 - d / 900 + (m.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return false;
  const d = dist(fromPlayer.x, fromPlayer.y, best.x, best.y);
  const lead = 0.35; // pass ahead of the runner
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const a = angleTo(fromPlayer.x, fromPlayer.y, tx, ty);
  const power = clamp(320 + d * 0.85, 340, 720);
  state.passTarget = best;
  state.passTrail = [{ x: fromPlayer.x, y: fromPlayer.y }];
  kickBall(state, fromPlayer, a, power, 0);
  state.stats.passes += 1;
  return true;
}

export function tryShoot(state, fromPlayer, aimAngle, charge) {
  // charge 0..1: power and lift grow with it; wild when overcooked.
  const goal = opponentGoalCenter(state, fromPlayer.team);
  const spread = (1 - charge) * 0.35 + charge * 0.12;
  const a = aimAngle + (Math.random() - 0.5) * spread * 2 * 0.4;
  const power = 520 + charge * 520;
  const lift = 140 + charge * 260;
  kickBall(state, fromPlayer, a, power, lift);
  state.stats.shots += 1;
  // Aim slightly inside the posts so most charged shots test the keeper.
  const gy = goal.y + (Math.random() - 0.5) * (GOAL_MOUTH * 0.55);
  const ga = angleTo(fromPlayer.x, fromPlayer.y, goal.x, gy);
  state.ball.vx = Math.cos(ga) * power;
  state.ball.vy = Math.sin(ga) * power;
  return true;
}

function checkGoal(state) {
  const b = state.ball;
  const inMouth = Math.abs(b.y - CENTER.y) < GOAL_MOUTH / 2;
  if (!inMouth || b.z > 26) return null;
  if (b.x < PITCH.x - 4) return 'away'; // ball crossed home's line: away scores
  if (b.x > PITCH.x + PITCH.w + 4) return 'home';
  return null;
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.phase = 'goal';
  state.goalBanner = 2.4;
  state.goalScorer = scoringTeam;
  state.crowdEnergy = 1;
  state.crowdJump = 1.6;
  state.stats.goals += scoringTeam === 'home' ? 1 : 0;
  state.message = scoringTeam === 'home' ? 'GOAL! NEON STRIKERS SCORE!' : 'GOAL — Solar Rovers score';
  state.messageTimer = 2.4;
  for (const p of state.players) {
    p.celebrate = p.team === scoringTeam ? 2.4 : 0;
    p.hasBall = false;
  }
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
}

function endMatch(state) {
  state.phase = 'fulltime';
  state.clock = 0;
  const { home, away } = state.score;
  state.result = home > away ? 'win' : home === away ? 'draw' : 'loss';
  state.message = state.result === 'win'
    ? 'FULL TIME — YOU WIN!'
    : state.result === 'draw' ? 'FULL TIME — DRAW' : 'FULL TIME — YOU LOSE';
  state.messageTimer = 999;
}

function updateBall(state, dt) {
  const b = state.ball;
  const owner = ballOwner(state);
  if (owner) {
    // Dribble: ball rides just ahead of its owner's run.
    const dir = Math.hypot(owner.vx, owner.vy) > 10
      ? Math.atan2(owner.vy, owner.vx)
      : TEAMS[owner.team].attackDir === 1 ? 0 : Math.PI;
    b.x = owner.x + Math.cos(dir) * 20;
    b.y = owner.y + Math.sin(dir) * 20;
    b.vx = 0;
    b.vy = 0;
    b.z = 0;
    b.vz = 0;
    state.passTrail = [];
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z > 0) b.vz -= 900 * dt; // gravity pulls the lifted ball back down
  if (b.z <= 0) { b.z = 0; b.vz = 0; } // landed: never sink below the pitch
  const friction = b.z > 0 ? 0.55 : 1.6;
  b.vx -= b.vx * friction * dt;
  b.vy -= b.vy * friction * dt;
  if (Math.hypot(b.vx, b.vy) < 8) { b.vx = 0; b.vy = 0; }

  // Bounce off the pitch walls, except through an open goal mouth.
  const inMouth = Math.abs(b.y - CENTER.y) < GOAL_MOUTH / 2;
  if (b.y < PITCH.y + BALL_R) { b.y = PITCH.y + BALL_R; b.vy = Math.abs(b.vy) * 0.55; }
  if (b.y > PITCH.y + PITCH.h - BALL_R) { b.y = PITCH.y + PITCH.h - BALL_R; b.vy = -Math.abs(b.vy) * 0.55; }
  if (!inMouth) {
    if (b.x < PITCH.x + BALL_R) { b.x = PITCH.x + BALL_R; b.vx = Math.abs(b.vx) * 0.55; }
    if (b.x > PITCH.x + PITCH.w - BALL_R) { b.x = PITCH.x + PITCH.w - BALL_R; b.vx = -Math.abs(b.vx) * 0.55; }
  }
  if (state.passTarget) {
    state.passTrail.push({ x: b.x, y: b.y });
    if (state.passTrail.length > 14) state.passTrail.shift();
  }

  // A loose ball is won by the first player who reaches it.
  if (Math.hypot(b.vx, b.vy) < 560 && b.z < 24) {
    for (const p of state.players) {
      if (p.kickCooldown > 0) continue;
      if (dist(p.x, p.y, b.x, b.y) < POSSESSION_R) {
        p.hasBall = true;
        b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
        if (p.team === 'home') state.controlled = state.players.indexOf(p);
        state.passTarget = null;
        break;
      }
    }
  }
}

function updatePlayers(state, dt, intent) {
  for (const p of state.players) {
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.celebrate > 0) p.celebrate -= dt;
  }
  // Controlled home player follows the intent; everyone else is AI-driven
  // (see ai.js). Sprint drains stamina, standing still refills it.
  const me = state.players[state.controlled];
  if (me && state.phase === 'playing') {
    const wantSprint = intent.sprint && me.stamina > 5 && (intent.moveX !== 0 || intent.moveY !== 0);
    const speed = me.speed * (wantSprint ? 1.45 : 1);
    me.vx = intent.moveX * speed;
    me.vy = intent.moveY * speed;
    me.x = clamp(me.x + me.vx * dt, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
    me.y = clamp(me.y + me.vy * dt, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
    if (wantSprint) me.stamina = Math.max(0, me.stamina - 26 * dt);
    else me.stamina = Math.min(100, me.stamina + 14 * dt);
    if (me.stamina <= 0) me.stamina = 2; // gassed: walk it off, never stuck at 0
  }
}

function separatePlayers(state) {
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

export function updateMatch(state, dt, intent, aiStep) {
  state.time += dt;
  if (state.goalBanner > 0) state.goalBanner -= dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  state.crowdEnergy = lerp(state.crowdEnergy, state.phase === 'playing' ? 0.3 : 0.6, dt * 0.5);
  if (state.crowdJump > 0) state.crowdJump -= dt;

  if (state.phase === 'goal') {
    updateBall(state, dt);
    if (state.goalBanner <= 0) {
      resetKickoff(state, state.goalScorer === 'home' ? 'away' : 'home');
      state.phase = 'playing';
    }
    return;
  }
  if (state.phase !== 'playing') return;

  state.clock -= dt;
  if (state.clock <= 0) { endMatch(state); return; }

  updatePlayers(state, dt, intent);
  if (aiStep) aiStep(state, dt);
  updateBall(state, dt);
  separatePlayers(state);

  // Auto-switch control to the home player nearest the ball when the
  // current one is far away and the ball is loose or ours.
  const owner = ballOwner(state);
  if (!owner || owner.team === 'home') {
    const near = nearestHomeToBall(state);
    const me = state.players[state.controlled];
    if (near !== state.controlled && me) {
      const dMe = dist(me.x, me.y, state.ball.x, state.ball.y);
      const dNear = dist(state.players[near].x, state.players[near].y, state.ball.x, state.ball.y);
      if (dNear + 40 < dMe) state.controlled = near;
    }
  }

  const scorer = checkGoal(state);
  if (scorer) onGoal(state, scorer);
}

export function goalLineInfo() {
  return { leftX: PITCH.x, rightX: PITCH.x + PITCH.w, mouth: GOAL_MOUTH, cy: CENTER.y };
}
export { goalLineX };
