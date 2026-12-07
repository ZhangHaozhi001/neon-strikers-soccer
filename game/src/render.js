// Neon Strikers — all canvas drawing: pitch, crowd, players, ball, HUD.
// One job: turn match state into a readable picture. No rules live here.

import {
  CANVAS_W, CANVAS_H, PITCH, CENTER, GOAL_W, GOAL_MOUTH,
  PLAYER_R, BALL_R, TEAMS, formatClock, formatTimeLeft, clamp,
} from './config.js';
import { ballOwner } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state) {
  // Ring of spectator dots around the pitch; they bounce when the crowd jumps.
  // Positions come from a seeded hash of the dot index so the ring looks
  // scattered instead of lining up in columns.
  const jump = state.crowdJump > 0 ? Math.sin(state.time * 22) * 5 * state.crowdJump : 0;
  const energy = state.crowdEnergy;
  const palette = ['#ff5d8f', '#ffd23f', '#4fc3f7', '#a5ff6e', '#ff8a5c', '#c77dff'];
  const hash = (i, salt) => {
    const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.save();
  for (let i = 0; i < 260; i++) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) { x = 14 + hash(i, 1) * (CANVAS_W - 28); y = 16 + hash(i, 2) * 46; }
    else if (side === 1) { x = 14 + hash(i, 3) * (CANVAS_W - 28); y = CANVAS_H - 62 + hash(i, 4) * 46; }
    else if (side === 2) { x = 12 + hash(i, 5) * 52; y = 90 + hash(i, 6) * (CANVAS_H - 180); }
    else { x = CANVAS_W - 64 + hash(i, 7) * 52; y = 90 + hash(i, 8) * (CANVAS_H - 180); }
    const bounce = jump * (0.4 + hash(i, 9) * 0.7);
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.55 + energy * 0.45;
    ctx.beginPath();
    ctx.arc(x, y - bounce, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPitch(ctx) {
  ctx.save();
  // Grass with mowing stripes.
  ctx.fillStyle = '#1f9d4d';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(PITCH.x + (PITCH.w / 10) * i, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(CENTER.x, PITCH.y);
  ctx.lineTo(CENTER.x, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const dir of [1, -1]) {
    const ex = dir === 1 ? PITCH.x : PITCH.x + PITCH.w;
    const s = dir === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(ex, ex + s * 150), CENTER.y - 150, 150, 300);
    ctx.strokeRect(Math.min(ex, ex + s * 62), CENTER.y - 92, 62, 184);
    ctx.beginPath();
    ctx.arc(ex + s * 108, CENTER.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cyTop = dir === 1 ? PITCH.y : PITCH.y;
    ctx.beginPath();
    ctx.arc(ex, PITCH.y, 14, dir === 1 ? 0 : Math.PI / 2, dir === 1 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, PITCH.y + PITCH.h, 14, dir === 1 ? -Math.PI / 2 : Math.PI, dir === 1 ? 0 : Math.PI * 1.5);
    ctx.stroke();
    void cyTop;
  }
  ctx.restore();
}

function drawGoals(ctx) {
  ctx.save();
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH.x - GOAL_W : PITCH.x + PITCH.w;
    const gy = CENTER.y - GOAL_MOUTH / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(gx, gy, GOAL_W, GOAL_MOUTH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, gy, GOAL_W, GOAL_MOUTH);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (GOAL_MOUTH / 6) * i);
      ctx.lineTo(gx + GOAL_W, gy + (GOAL_MOUTH / 6) * i);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL_W / 3) * i, gy);
      ctx.lineTo(gx + (GOAL_W / 3) * i, gy + GOAL_MOUTH);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPassTrail(ctx, state) {
  const trail = state.passTrail;
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (const pt of trail) ctx.lineTo(pt.x, pt.y);
  ctx.stroke();
  ctx.restore();
}

function drawPlayers(ctx, state) {
  const owner = ballOwner(state);
  const controlled = state.players[state.controlled];
  for (const p of state.players) {
    const team = TEAMS[p.team];
    const hop = p.celebrate > 0 ? Math.abs(Math.sin(state.time * 10)) * 10 : 0;
    const y = p.y - hop;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (p === controlled && state.phase === 'playing') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, y, PLAYER_R + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, y - PLAYER_R - 16);
      ctx.lineTo(p.x - 7, y - PLAYER_R - 26);
      ctx.lineTo(p.x + 7, y - PLAYER_R - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Body: kit circle with trim ring and shirt number.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = team.trim === '#ffffff' ? '#06283a' : '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, y + 0.5);
    // Stamina tick under AI players who are gassed.
    if (p.stamina < 35 && p !== controlled) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 14, p.y + PLAYER_R + 5, 28, 4);
      ctx.fillStyle = '#ffb020';
      ctx.fillRect(p.x - 14, p.y + PLAYER_R + 5, 28 * (p.stamina / 100), 4);
    }
    void owner;
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  const speed = Math.hypot(b.vx, b.vy);
  // Shadow stays on the grass; the ball lifts with z.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL_R * (1 - b.z / 400), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z * 0.55;
  const scale = 1 + b.z / 500;
  ctx.save();
  ctx.translate(b.x, by);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + state.time * (speed > 60 ? 0.25 : 0.02);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 6.4, Math.sin(a) * 6.4, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Speed streak when the ball flies.
  if (speed > 480) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 34, by - (b.vy / speed) * 34);
    ctx.lineTo(b.x - (b.vx / speed) * 8, by - (b.vy / speed) * 8);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  ctx.save();
  // Scoreboard: big, centred, always on screen.
  const bw = 560;
  const bx = (CANVAS_W - bw) / 2;
  ctx.fillStyle = 'rgba(8,18,32,0.92)';
  roundRect(ctx, bx, 18, bw, 62, 12);
  ctx.fill();
  ctx.strokeStyle = '#19d3ff';
  ctx.lineWidth = 2;
  roundRect(ctx, bx, 18, bw, 62, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#19d3ff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('NEO', bx + 92, 50);
  ctx.fillStyle = '#ff9a1f';
  ctx.fillText('SOL', bx + bw - 92, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, bx + bw / 2, 40);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#cfe8ff';
  const clockLabel = state.phase === 'fulltime' ? 'FT' : formatClock(state.clock);
  ctx.fillText(`${clockLabel}   •   ${state.difficulty.label}   •   ${formatTimeLeft(state.clock)} left`, bx + bw / 2, 66);
  // Difficulty tag, top-left; controls hint, top-right.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,18,32,0.85)';
  roundRect(ctx, 14, 18, 196, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('NEON STRIKERS', 26, 42);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('5 v 5 arcade soccer', 26, 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(8,18,32,0.85)';
  roundRect(ctx, CANVAS_W - 262, 18, 248, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD move • X pass • Space shoot', CANVAS_W - 26, 42);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('Shift sprint • Click to pass • P pause', CANVAS_W - 26, 64);
  // Stamina + shot-power bars, bottom-left.
  const me = state.players[state.controlled];
  if (me && state.phase === 'playing') {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(8,18,32,0.85)';
    roundRect(ctx, 14, CANVAS_H - 62, 300, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`STAMINA  #${me.number}`, 26, CANVAS_H - 42);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(120, CANVAS_H - 48, 180, 10);
    ctx.fillStyle = me.stamina > 35 ? '#37e08b' : '#ffb020';
    ctx.fillRect(120, CANVAS_H - 48, 180 * clamp(me.stamina / 100, 0, 1), 10);
    if (state.shotCharging) {
      ctx.fillStyle = '#ffffff';
      ctx.fillText('SHOT POWER', 26, CANVAS_H - 22);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(120, CANVAS_H - 28, 180, 10);
      ctx.fillStyle = state.shotCharge > 0.8 ? '#ff5252' : '#ffd23f';
      ctx.fillRect(120, CANVAS_H - 28, 180 * clamp(state.shotCharge, 0, 1), 10);
    }
  }
  ctx.restore();
}

function drawBanner(ctx, state) {
  // Banners only belong to live play and goal celebrations: the full-time
  // overlay already carries its own headline, so never draw over it.
  if (state.phase === 'fulltime' || state.phase === 'menu') return;
  if (state.messageTimer <= 0 || !state.message) return;
  ctx.save();
  ctx.globalAlpha = clamp(state.messageTimer, 0, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px sans-serif';
  const tw = ctx.measureText(state.message).width;
  ctx.fillStyle = 'rgba(8,18,32,0.88)';
  roundRect(ctx, CANVAS_W / 2 - tw / 2 - 28, 300, tw + 56, 76, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  roundRect(ctx, CANVAS_W / 2 - tw / 2 - 28, 300, tw + 56, 76, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(state.message, CANVAS_W / 2, 339);
  ctx.restore();
}

function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#19d3ff';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('NEON STRIKERS', CANVAS_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('5 v 5 arcade soccer — beat the Solar Rovers', CANVAS_W / 2, 306);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText('Move with WASD or arrows — X passes, hold Space to charge a shot,', CANVAS_W / 2, 380);
  ctx.fillText('Shift sprints (watch stamina), click the pitch to pass that way.', CANVAS_W / 2, 410);
  ctx.fillText('Win the match to climb: Amateur → Pro → World Class.', CANVAS_W / 2, 440);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px sans-serif';
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) ctx.fillText('Press ENTER or click to kick off', CANVAS_W / 2, 510);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('2 real minutes = 90 match minutes. First to the final whistle wins.', CANVAS_W / 2, 560);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,20,0.7)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('PAUSED', CANVAS_W / 2, 380);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText('Press P or Escape to resume', CANVAS_W / 2, 430);
  ctx.restore();
}

function drawFulltime(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,20,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  const headline = state.result === 'win'
    ? 'YOU WIN!'
    : state.result === 'draw' ? 'DRAW' : 'YOU LOSE';
  ctx.fillStyle = state.result === 'win' ? '#37e08b' : state.result === 'draw' ? '#ffd23f' : '#ff6b6b';
  ctx.font = 'bold 68px sans-serif';
  ctx.fillText(headline, CANVAS_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`Neon Strikers ${state.score.home} — ${state.score.away} Solar Rovers`, CANVAS_W / 2, 330);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#cfe8ff';
  const statsLine = `Passes ${state.stats.passes}   •   Shots ${state.stats.shots}   •   Tackles ${state.stats.tackles}`;
  const sw = ctx.measureText(statsLine).width;
  ctx.fillStyle = 'rgba(8,18,32,0.8)';
  roundRect(ctx, CANVAS_W / 2 - sw / 2 - 18, 368, sw + 36, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText(statsLine, CANVAS_W / 2, 390);
  if (state.result === 'win' && state.difficultyIndex < 2) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`Press ENTER for the next test: ${['Amateur', 'Pro', 'World Class'][state.difficultyIndex + 1]}`, CANVAS_W / 2, 460);
  } else if (state.result === 'win') {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('World Class champions — press ENTER to play again', CANVAS_W / 2, 460);
  } else {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press ENTER to run it back', CANVAS_W / 2, 460);
  }
  ctx.restore();
}

export function drawGame(ctx, state) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#0a1420';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPassTrail(ctx, state);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'paused') drawPause(ctx);
  if (state.phase === 'fulltime') drawFulltime(ctx, state);
}
