// Ember Isle — sound, synthesized with WebAudio. No audio files, no network: every
// effect is a few oscillators and noise shaped in code. Silent until the first user
// gesture (browsers require it), and M toggles mute. All methods are safe no-ops
// when audio is unavailable.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    ensure() {
      if (this.ctx) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
      } catch {
        return false;
      }
      return true;
    },
    resume() {
      if (this.ensure() && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },
    tone(freq, dur, type, vol, slideTo) {
      if (this.muted || !this.ensure()) return;
      try {
        const t0 = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
        gain.gain.setValueAtTime(vol || 0.12, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch {
        // Audio is decoration; never let it break the game.
      }
    },
    noise(dur, vol, lowpass) {
      if (this.muted || !this.ensure()) return;
      try {
        const t0 = this.ctx.currentTime;
        const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        // Deterministic noise (xorshift) — no Math.random anywhere in game code.
        let s = (this.noiseSeed = ((this.noiseSeed || 0x12345678) ^ 0x9e3779b9) >>> 0);
        for (let i = 0; i < len; i += 1) {
          s ^= s << 13;
          s ^= s >>> 17;
          s ^= s << 5;
          s >>>= 0;
          data[i] = (s / 4294967296) * 2 - 1;
          data[i] *= 1 - i / len;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol || 0.15, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lowpass || 1200;
        src.connect(filter).connect(gain).connect(this.ctx.destination);
        src.start(t0);
      } catch {
        // Audio is decoration; never let it break the game.
      }
    },
    chop() { this.noise(0.09, 0.2, 900); this.tone(180, 0.08, 'triangle', 0.1, 90); },
    pickup() { this.tone(660, 0.09, 'sine', 0.1, 990); },
    swing() { this.noise(0.12, 0.12, 2400); },
    hurt() { this.tone(220, 0.22, 'sawtooth', 0.12, 70); },
    eat() { this.tone(520, 0.08, 'sine', 0.1, 700); this.tone(780, 0.1, 'sine', 0.08, 900); },
    cook() { this.noise(0.3, 0.1, 500); this.tone(330, 0.18, 'triangle', 0.08, 440); },
    build() {
      this.tone(392, 0.1, 'triangle', 0.12);
      setTimeout(() => this.tone(523, 0.14, 'triangle', 0.12), 90);
    },
    deny() { this.tone(160, 0.16, 'square', 0.07, 110); },
    howl() {
      this.tone(520, 0.9, 'sine', 0.05, 880);
      setTimeout(() => this.tone(660, 0.7, 'sine', 0.04, 990), 250);
    },
    rest() {
      this.tone(440, 0.25, 'sine', 0.08, 660);
      setTimeout(() => this.tone(660, 0.3, 'sine', 0.07, 880), 200);
    },
    gameover() {
      this.tone(392, 0.4, 'triangle', 0.1, 196);
      setTimeout(() => this.tone(262, 0.7, 'triangle', 0.1, 131), 350);
    },
  };
  return audio;
}
