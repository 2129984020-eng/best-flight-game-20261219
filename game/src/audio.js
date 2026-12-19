// WebAudio synth: wind bed, kite chimes, ring bells, storm rumble. No audio files.
export class SoundBank {
  constructor() { this.ctx = null; this.windGain = null; }
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3; }
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 520; filter.Q.value = 0.6;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0.0;
    src.connect(filter).connect(this.windGain).connect(this.ctx.destination); src.start();
  }
  setWind(speed, storm) {
    if (!this.ctx) return;
    const g = Math.min(0.16, 0.02 + speed * 0.0011 + storm * 0.05);
    this.windGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.2);
  }
  tone(freq, dur, type = 'sine', vol = 0.14, slide = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination); osc.start(t); osc.stop(t + dur + 0.02);
  }
  kite(n) { const base = 660 * Math.pow(1.059, n % 12); this.tone(base, 0.28, 'triangle', 0.16); this.tone(base * 2, 0.18, 'sine', 0.07); }
  ring() { [880, 1174, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'sine', 0.12), i * 70)); }
  thermal() { this.tone(392, 0.5, 'sine', 0.08, 392); }
  thunder() { this.tone(64, 0.7, 'sawtooth', 0.16, -30); this.tone(48, 0.9, 'triangle', 0.14, -12); }
  crash() { this.tone(140, 0.45, 'square', 0.12, -90); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.42, 'triangle', 0.14), i * 110)); }
}
