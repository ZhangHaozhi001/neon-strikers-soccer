// Neon Strikers — synthesized sound effects via WebAudio.
// One job: every sound the game makes, built from oscillators, no audio files.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._cheerNodes = [];
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch (e) {
        this.enabled = false;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  _tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, gain, filterFreq) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t0);
  }

  click() {
    this._tone(660, 0.07, 'triangle', 0.12);
  }

  kick(power = 0.5) {
    this._noise(0.09, 0.15 + power * 0.25, 900);
    this._tone(140, 0.1, 'sine', 0.2, 0, 60);
  }

  pass() {
    this._tone(520, 0.08, 'triangle', 0.14, 0, 760);
  }

  whistle(long = false) {
    const blasts = long ? [0, 0.35, 0.7] : [0];
    for (const w of blasts) this._tone(2350, 0.28, 'square', 0.06, w);
  }

  cheer() {
    // Crowd roar: filtered noise swell plus a rising whistle of voices.
    this._noise(1.6, 0.5, 1100);
    this._tone(520, 0.5, 'sine', 0.05, 0.05, 880);
    this._tone(660, 0.5, 'sine', 0.04, 0.15, 990);
  }

  goalSting() {
    this._tone(523, 0.16, 'triangle', 0.18);
    this._tone(659, 0.16, 'triangle', 0.18, 0.14);
    this._tone(784, 0.3, 'triangle', 0.2, 0.28);
  }
}
