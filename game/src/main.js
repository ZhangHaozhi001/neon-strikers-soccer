// Neon Strikers — bootstrap and game loop.
// One job: wire input, world, AI, render and sound together and run the loop.

import { CANVAS_W, CANVAS_H } from './config.js';
import { Input } from './input.js';
import { createMatch, updateMatch, ballOwner } from './world.js';
import { updateAI } from './ai.js';
import { drawGame } from './render.js';
import { SoundFX } from './audio.js';
import {
  startMatch, togglePause, handlePlayingIntent, handleMenuIntent,
  handleFulltimeIntent, ensureControl,
} from './ui.js';
import { stateForScene } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const errlog = document.getElementById('errlog');

window.__gameErrors = [];
window.addEventListener('error', (e) => {
  window.__gameErrors.push(String(e.message || e.error || 'error'));
  if (errlog) errlog.textContent = window.__gameErrors.join(' | ');
});

const params = new URLSearchParams(window.location.search);
const sceneName = params.get('scene');
const frozen = params.has('scene');

let state = sceneName ? stateForScene(sceneName) : createMatch(0);
// Test hook: lets automated play-tests read (and stage) the live match.
window.__getMatch = () => state;
const input = new Input(canvas);
const sfx = new SoundFX();

canvas.addEventListener('pointerdown', () => sfx.ensure(), { once: true });
window.addEventListener('keydown', () => sfx.ensure(), { once: true });

let last = performance.now();
let prevScoreHome = state.score.home;
let prevScoreAway = state.score.away;
let prevPhase = state.phase;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const intent = input.poll();

  if (frozen) {
    // Screenshot mode: render the staged scene exactly once per frame
    // without advancing the clock or the AI, so the shot is stable.
    state.time += dt;
    drawGame(ctx, state);
    requestAnimationFrame(frame);
    return;
  }

  if (state.phase === 'menu') {
    handleMenuIntent(state, intent, sfx);
  } else if (state.phase === 'paused') {
    if (intent.pause) togglePause(state);
  } else if (state.phase === 'fulltime') {
    const next = handleFulltimeIntent(state, intent, sfx);
    if (next) {
      state = next;
      startMatch(state);
      prevScoreHome = 0;
      prevScoreAway = 0;
      prevPhase = state.phase;
    }
  } else if (state.phase === 'playing' || state.phase === 'goal') {
    if (state.phase === 'playing') {
      handlePlayingIntent(state, intent, input, sfx);
    }
    const ownerBefore = ballOwner(state);
    updateMatch(state, dt, intent, updateAI);
    ensureControl(state);
    const ownerAfter = ballOwner(state);
    // Sound cues from what just happened on the pitch.
    if (state.score.home !== prevScoreHome || state.score.away !== prevScoreAway) {
      sfx.cheer();
      sfx.goalSting();
      sfx.whistle();
    }
    if (ownerBefore !== ownerAfter && ownerAfter && ownerAfter.team === 'away') {
      sfx.kick(0.3);
    }
    if (prevPhase === 'playing' && state.phase === 'fulltime') {
      sfx.whistle(true);
    }
    prevScoreHome = state.score.home;
    prevScoreAway = state.score.away;
    prevPhase = state.phase;
  }

  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

drawGame(ctx, state);
requestAnimationFrame(frame);
void CANVAS_W;
void CANVAS_H;
