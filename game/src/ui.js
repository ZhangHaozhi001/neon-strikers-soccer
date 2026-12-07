// Neon Strikers — menu, pause and full-time flow plus per-frame actions.
// One job: what a button press or a phase change does to the match.

import { DIFFICULTIES } from './config.js';
import { createMatch, resetKickoff, ballOwner, tryPass, tryShoot, nearestHomeToBall } from './world.js';

export function startMatch(state) {
  state.phase = 'playing';
  state.message = 'KICK OFF!';
  state.messageTimer = 1.4;
}

export function togglePause(state) {
  if (state.phase === 'playing') {
    state.phase = 'paused';
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
  }
}

export function advanceDifficulty(state) {
  // A win climbs one rung; a loss or a draw replays the same rung.
  if (state.result === 'win' && state.difficultyIndex < DIFFICULTIES.length - 1) {
    return createMatch(state.difficultyIndex + 1);
  }
  return createMatch(state.difficultyIndex);
}

// Handle one frame of player intent while the match is live.
// Returns sound cues for main.js to play ('pass' | 'shoot' | 'kickoff').
export function handlePlayingIntent(state, intent, input, sfx) {
  const cues = [];
  const me = state.players[state.controlled];
  if (!me) return cues;
  const owner = ballOwner(state);

  if (intent.pause) {
    togglePause(state);
    return cues;
  }

  if (owner === me) {
    if (intent.pass) {
      const aim = input.aimDirection(me, me.team === 'home' ? 0 : Math.PI);
      if (tryPass(state, me, aim)) {
        cues.push('pass');
        sfx.pass();
      }
      return cues;
    }
    if (intent.mouseClick && input.isInsidePitch(intent.mouseClick.x, intent.mouseClick.y)) {
      // Click-to-pass: aim the pass at the clicked spot on the pitch.
      const aim = Math.atan2(
        intent.mouseClick.y - me.y,
        intent.mouseClick.x - me.x,
      );
      if (tryPass(state, me, aim)) {
        cues.push('pass');
        sfx.pass();
      }
      return cues;
    }
    if (intent.shootHeld) {
      state.shotCharging = true;
      state.shotCharge = Math.min(1, state.shotCharge + 0.016);
    } else if (intent.shootReleased && state.shotCharging) {
      const aim = input.aimDirection(me, me.team === 'home' ? 0 : Math.PI);
      tryShoot(state, me, aim, Math.max(0.25, state.shotCharge));
      state.shotCharging = false;
      state.shotCharge = 0;
      cues.push('shoot');
      sfx.kick(0.4 + state.shotCharge);
    } else if (!intent.shootHeld) {
      state.shotCharging = false;
      state.shotCharge = 0;
    }
  } else {
    state.shotCharging = false;
    state.shotCharge = 0;
  }
  return cues;
}

export function handleMenuIntent(state, intent, sfx) {
  if (intent.confirm || intent.mouseClick) {
    sfx.ensure();
    sfx.click();
    startMatch(state);
    return true;
  }
  return false;
}

export function handleFulltimeIntent(state, intent, sfx) {
  if (intent.confirm || intent.mouseClick) {
    sfx.click();
    return advanceDifficulty(state);
  }
  return null;
}

export function ensureControl(state) {
  // After a tackle or a loose ball, make sure the human drives someone near play.
  const owner = ballOwner(state);
  if (owner && owner.team === 'home') {
    state.controlled = state.players.indexOf(owner);
  } else if (!owner) {
    state.controlled = nearestHomeToBall(state);
  }
}

export { resetKickoff };
