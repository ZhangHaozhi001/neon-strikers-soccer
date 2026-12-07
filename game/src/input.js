// Neon Strikers — keyboard and mouse input.
// One job: turn raw DOM events into one clean per-frame intent object.

import { PITCH } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    this.passQueued = false;
    this.shootHeld = false;
    this.shootReleased = false;
    this.mouse = { x: 0, y: 0, moved: false, clicked: false, clickX: 0, clickY: 0 };
    this.anyKey = false;
    this._shootWasDown = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      this.anyKey = true;
      if (e.key === 'x' || e.key === 'X') this.passQueued = true;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') this.pauseQueued = true;
      if (e.key === 'Enter') this.confirmQueued = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouse.moved = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouse.clicked = true;
      this.anyKey = true;
    });
    this.pauseQueued = false;
    this.confirmQueued = false;
  }

  // Read once per frame; edge-triggered flags are consumed here.
  poll() {
    let mx = 0;
    let my = 0;
    if (this.keys.has('a') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('w') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('s') || this.keys.has('ArrowDown')) my += 1;
    const len = Math.hypot(mx, my) || 1;
    this.moveX = mx / len;
    this.moveY = my / len;
    this.sprint = this.keys.has('Shift');
    this.shootHeld = this.keys.has(' ');
    this.shootReleased = this._shootWasDown && !this.shootHeld;
    this._shootWasDown = this.shootHeld;
    const out = {
      moveX: this.moveX,
      moveY: this.moveY,
      sprint: this.sprint,
      pass: this.passQueued,
      shootHeld: this.shootHeld,
      shootReleased: this.shootReleased,
      mouseClick: this.mouse.clicked
        ? { x: this.mouse.clickX, y: this.mouse.clickY }
        : null,
      mouseX: this.mouse.x,
      mouseY: this.mouse.y,
      pause: this.pauseQueued,
      confirm: this.confirmQueued,
    };
    this.passQueued = false;
    this.mouse.clicked = false;
    this.pauseQueued = false;
    this.confirmQueued = false;
    return out;
  }

  // Direction the player is aiming: movement keys win, else the mouse
  // position relative to the controlled player (once the mouse has moved),
  // else the team's attacking direction.
  aimDirection(player, fallbackAngle) {
    if (this.moveX !== 0 || this.moveY !== 0) {
      return Math.atan2(this.moveY, this.moveX);
    }
    if (this.mouse.moved) {
      const dx = this.mouse.x - player.x;
      const dy = this.mouse.y - player.y;
      if (Math.hypot(dx, dy) > 40) return Math.atan2(dy, dx);
    }
    return fallbackAngle;
  }

  isInsidePitch(x, y) {
    return x >= PITCH.x && x <= PITCH.x + PITCH.w && y >= PITCH.y && y <= PITCH.y + PITCH.h;
  }
}
