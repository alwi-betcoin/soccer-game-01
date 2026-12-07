// All sound is synthesized with WebAudio — no audio files, no network.
// One job: every noise the game makes (kick, whistle, cheer, horn, click).
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (!this.context) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.context = new AC();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime;
    const len = Math.max(1, Math.floor(this.context.sampleRate * dur));
    const buffer = this.context.createBuffer(1, len, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  kick(power = 0.5) {
    this.ensure();
    this.tone(140 + power * 60, 0.12, 'sine', 0.5 + power * 0.4, 55);
    this.noise(0.06, 0.25, 900);
  }

  pass() {
    this.ensure();
    this.tone(220, 0.08, 'triangle', 0.25, 140);
  }

  click() {
    this.ensure();
    this.tone(660, 0.05, 'square', 0.12, 520);
  }

  whistle(times = 1) {
    this.ensure();
    for (let i = 0; i < times; i++) {
      const delay = i * 0.35;
      setTimeout(() => this.tone(2350, 0.28, 'square', 0.16, 2100), delay * 1000);
    }
  }

  goalHorn() {
    this.ensure();
    this.tone(196, 0.9, 'sawtooth', 0.22, 196);
    this.tone(294, 0.9, 'sawtooth', 0.18, 294);
    this.tone(392, 0.7, 'triangle', 0.14, 392);
  }

  cheer() {
    this.ensure();
    this.noise(1.6, 0.5, 2400);
    this.noise(1.1, 0.3, 3200);
  }

  bounce() {
    this.ensure();
    this.tone(320, 0.06, 'sine', 0.18, 180);
  }
}
