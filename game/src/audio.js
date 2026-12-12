// All sound is synthesised in the browser: soft footsteps on stone, a glassy
// chime for each lantern, a low gate-creak, and a slow ambient pad of two
// detuned triangles wandering a pentatonic scale. No audio files, no network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientTimer = 0;
    this.noteIndex = 0;
  }

  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, seconds, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  noise(seconds, { gain = 0.05, lowpass = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t0);
  }

  footstep(hurrying) {
    this.noise(0.07, { gain: hurrying ? 0.035 : 0.022, lowpass: 620 });
  }

  bump() { this.tone(96, 0.09, { type: 'triangle', gain: 0.05 }); }

  lantern(chain) {
    // The chime climbs the scale as the chain grows: you can hear your streak.
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const base = scale[Math.min(chain - 1, scale.length - 1)];
    this.tone(base, 0.5, { gain: 0.1 });
    this.tone(base * 2, 0.32, { gain: 0.045 });
    this.noise(0.12, { gain: 0.015, lowpass: 4200 });
  }

  gateOpen() {
    this.tone(130.81, 1.1, { type: 'triangle', gain: 0.11, slideTo: 196 });
    this.tone(392, 0.9, { gain: 0.06, delay: 0.18 });
    this.tone(587.33, 1.0, { gain: 0.05, delay: 0.34 });
    this.noise(0.7, { gain: 0.03, lowpass: 480 });
  }

  keeperTouch() {
    this.tone(220, 0.45, { type: 'sawtooth', gain: 0.045, slideTo: 110 });
    this.noise(0.3, { gain: 0.05, lowpass: 700 });
  }

  chainBreak() { this.tone(659.25, 0.35, { gain: 0.05, slideTo: 329.63 }); }

  boon() {
    [392, 523.25, 659.25].forEach((f, i) => this.tone(f, 0.55, { gain: 0.07, delay: i * 0.11 }));
  }

  gardenClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.8, { gain: 0.08, delay: i * 0.13 }));
  }

  duskFalls() {
    this.tone(196, 1.6, { type: 'triangle', gain: 0.1, slideTo: 98 });
    this.tone(146.83, 1.8, { gain: 0.07, delay: 0.25, slideTo: 73.42 });
  }

  // Called every frame; keeps a slow two-note pad breathing under the garden.
  ambient(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 3.4;
    const roots = [220, 196, 174.61, 196];
    const root = roots[this.noteIndex % roots.length];
    this.noteIndex++;
    this.tone(root, 3.8, { type: 'triangle', gain: 0.028 });
    this.tone(root * 1.5, 3.8, { type: 'sine', gain: 0.018, delay: 0.4 });
    if (this.noteIndex % 3 === 0) this.tone(root * 2.5, 1.6, { gain: 0.012, delay: 1.6 });
  }
}
