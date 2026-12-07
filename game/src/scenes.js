// Neon Strikers — screenshot scenes.
// One job: put a real match into a fixed, photogenic state for ?scene= shots.
// Every scene is the game's own state rendered by the normal draw path.

import { CENTER, PITCH, MATCH_SECONDS } from './config.js';
import { createMatch, resetKickoff } from './world.js';

function placePlayersForPlay(state) {
  // Mid-attack frame: home FW has the ball on the edge of the box,
  // a mate makes a run, two Rovers press.
  const p = state.players;
  const fw = p.find((q) => q.team === 'home' && q.role === 'FW');
  const mf = p.find((q) => q.team === 'home' && q.role === 'MF');
  const df1 = p.find((q) => q.team === 'away' && q.role === 'DF');
  const df2 = p.find((q) => q.team === 'away' && q.role === 'DF');
  fw.x = PITCH.x + PITCH.w * 0.72;
  fw.y = CENTER.y - 60;
  fw.hasBall = true;
  mf.x = PITCH.x + PITCH.w * 0.6;
  mf.y = CENTER.y + 120;
  mf.vx = 120;
  df1.x = fw.x + 70;
  df1.y = fw.y + 40;
  df2.x = fw.x - 30;
  df2.y = fw.y + 110;
  state.ball.x = fw.x + 20;
  state.ball.y = fw.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.controlled = p.indexOf(fw);
  state.passTrail = [
    { x: PITCH.x + PITCH.w * 0.5, y: CENTER.y + 40 },
    { x: PITCH.x + PITCH.w * 0.58, y: CENTER.y + 10 },
    { x: PITCH.x + PITCH.w * 0.66, y: CENTER.y - 30 },
    { x: fw.x, y: fw.y },
  ];
  state.stats.passes = 6;
  state.stats.shots = 2;
}

export function applyScene(state, name) {
  if (!name) return state;
  if (name === 'kickoff') {
    state.phase = 'playing';
    state.clock = MATCH_SECONDS - 8; // 04' on the clock, still 0-0
    state.message = '';
    state.messageTimer = 0;
    return state;
  }
  if (name === 'play') {
    state.phase = 'playing';
    state.clock = MATCH_SECONDS - 52; // 40' — deep in the first half
    state.message = '';
    state.messageTimer = 0;
    placePlayersForPlay(state);
    return state;
  }
  if (name === 'goal') {
    state.phase = 'goal';
    state.score.home = 1;
    state.score.away = 0;
    state.clock = MATCH_SECONDS - 61; // 46' — just after the opener
    state.goalBanner = 999;
    state.goalScorer = 'home';
    state.message = 'GOAL! NEON STRIKERS SCORE!';
    state.messageTimer = 999;
    state.crowdEnergy = 1;
    state.crowdJump = 1.6; // same jump as a real goal (world.js), not 999: the crowd must stay on screen
    state.ball.x = PITCH.x + PITCH.w + 12;
    state.ball.y = CENTER.y + 10;
    state.ball.z = 0;
    for (const p of state.players) {
      p.celebrate = p.team === 'home' ? 999 : 0;
      p.hasBall = false;
    }
    return state;
  }
  if (name === 'fulltime') {
    state.phase = 'fulltime';
    state.score.home = 2;
    state.score.away = 1;
    state.clock = 0;
    state.result = 'win';
    state.message = 'FULL TIME — YOU WIN!';
    state.messageTimer = 999;
    state.stats.passes = 24;
    state.stats.shots = 9;
    state.stats.tackles = 11;
    state.difficultyIndex = 0;
    return state;
  }
  return state;
}

export function stateForScene(name) {
  const state = createMatch(0);
  resetKickoff(state, 'home');
  return applyScene(state, name);
}
