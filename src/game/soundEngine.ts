class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted: boolean = false;

  public init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime);
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ready(): boolean {
    if (this.muted) return false;
    if (!this.ctx || !this.masterGain) {
      this.init();
    }
    return Boolean(this.ctx && this.masterGain && this.ctx.state === 'running');
  }

  public playEat(tier: number) {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Two quick "chomp-chomp" pops followed by a rising cartoon gulp
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = Math.max(150, 320 - tier * 24 + i * 40);
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.6, t + 0.045);

      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.065);
    }

    // Juicy gulp / belly bloop
    const gTime = now + 0.13;
    const gulp = this.ctx.createOscillator();
    const gGain = this.ctx.createGain();
    gulp.type = 'sine';
    const gulpStart = Math.max(95, 220 - tier * 18);
    gulp.frequency.setValueAtTime(gulpStart, gTime);
    gulp.frequency.exponentialRampToValueAtTime(gulpStart * 2.1, gTime + 0.09);
    gGain.gain.setValueAtTime(0.32, gTime);
    gGain.gain.exponentialRampToValueAtTime(0.001, gTime + 0.11);
    gulp.connect(gGain);
    gGain.connect(this.masterGain);
    gulp.start(gTime);
    gulp.stop(gTime + 0.12);
  }

  public playBurp() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.28);

    lfo.frequency.setValueAtTime(28, now);
    lfoGain.gain.setValueAtTime(22, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.31);
    osc.stop(now + 0.31);
  }

  public playJump(fatRatio: number) {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Rubbery cartoon "boioioing" that deepens as you get fatter
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    const startFreq = 260 - fatRatio * 135;
    const endFreq = 540 - fatRatio * 230;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.18);

    lfo.frequency.setValueAtTime(22 - fatRatio * 8, now);
    lfoGain.gain.setValueAtTime(28, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.23);
    osc.stop(now + 0.23);
  }

  public playSlamStart() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Fast descending slide-whistle
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playGroundThud(fatRatio: number, isSlam: boolean) {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Sub-bass impact
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = isSlam ? 140 - fatRatio * 40 : 110 - fatRatio * 30;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + (isSlam ? 0.28 : 0.14));

    const vol = (isSlam ? 0.55 : 0.24) * (0.65 + fatRatio * 0.5);
    gain.gain.setValueAtTime(Math.min(0.65, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isSlam ? 0.3 : 0.15));

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);

    // Belly wobble boing on slam
    if (isSlam) {
      const wob = this.ctx.createOscillator();
      const wGain = this.ctx.createGain();
      wob.type = 'triangle';
      wob.frequency.setValueAtTime(95, now + 0.04);
      wob.frequency.linearRampToValueAtTime(145, now + 0.12);
      wob.frequency.linearRampToValueAtTime(85, now + 0.22);
      wGain.gain.setValueAtTime(0.22, now + 0.04);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      wob.connect(wGain);
      wGain.connect(this.masterGain);
      wob.start(now + 0.04);
      wob.stop(now + 0.26);
    }
  }

  public playStomp(combo: number) {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // 1. Rubber-duck / cartoon squish squeak
    const sq = this.ctx.createOscillator();
    const sqGain = this.ctx.createGain();
    sq.type = 'sawtooth';
    const pitchScale = Math.min(2.0, 1 + (combo - 1) * 0.12);
    sq.frequency.setValueAtTime(520 * pitchScale, now);
    sq.frequency.exponentialRampToValueAtTime(240 * pitchScale, now + 0.09);

    const sqFilter = this.ctx.createBiquadFilter();
    sqFilter.type = 'bandpass';
    sqFilter.frequency.setValueAtTime(900 * pitchScale, now);
    sqFilter.Q.setValueAtTime(4, now);

    sqGain.gain.setValueAtTime(0.32, now);
    sqGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    sq.connect(sqFilter);
    sqFilter.connect(sqGain);
    sqGain.connect(this.masterGain);
    sq.start(now);
    sq.stop(now + 0.11);

    // 2. Bouncy rising comic marimba pop
    const pop = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    pop.type = 'sine';
    const scaleNotes = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];
    const note = scaleNotes[Math.min(scaleNotes.length - 1, Math.max(0, combo - 1))];
    pop.frequency.setValueAtTime(note * 0.75, now + 0.03);
    pop.frequency.exponentialRampToValueAtTime(note * 1.5, now + 0.17);

    pGain.gain.setValueAtTime(0.34, now + 0.03);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    pop.connect(pGain);
    pGain.connect(this.masterGain);
    pop.start(now + 0.03);
    pop.stop(now + 0.23);
  }

  public playMultiStomp(count: number) {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    const steps = Math.min(notes.length, Math.max(2, count));
    for (let i = 0; i < steps; i++) {
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], t);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.19);
    }
  }

  public playRejected() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Hollow bonk + sad descending whistle
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.24);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playTierUnlock() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Belt-buckle pop + joyful arpeggio
    const notes = [329.63, 440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playSaladHit() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.16);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playDoofTaunt() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Quirky nasal cartoon speech blips
    const freqs = [240, 310, 215, 340, 275];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.Q.setValueAtTime(3.5, t);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.05);
    });
  }

  public playVictory() {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Massive anvil belly slam
    this.playGroundThud(1, true);

    // Comical descending "wah-wah-wah-waaaah" trombone for Doof
    const sadNotes = [
      { freq: 311.13, start: 0.18, dur: 0.22 },
      { freq: 293.66, start: 0.42, dur: 0.22 },
      { freq: 277.18, start: 0.66, dur: 0.22 },
      { freq: 261.63, start: 0.90, dur: 0.55 },
    ];
    sadNotes.forEach((n) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      if (n.dur > 0.4) {
        osc.frequency.linearRampToValueAtTime(n.freq * 0.91, now + n.start + n.dur);
      }
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now + n.start);
      gain.gain.setValueAtTime(0.24, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });

    // Triumphant major fanfare chord after the sad trombone
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + 1.5 + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }
}

export const soundEngine = new SoundEngine();
