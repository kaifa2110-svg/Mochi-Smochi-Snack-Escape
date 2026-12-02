class SnackEscapeAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  // Reusable noise buffers generated ONCE at startup
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;

  // Permanent master audio graph
  private sfxBus: GainNode | null = null;
  private sfxComp: DynamicsCompressorNode | null = null;
  private musicMasterGain: GainNode | null = null;
  private normalBus: GainNode | null = null;
  private spookyBus: GainNode | null = null;
  private skyBus: GainNode | null = null;
  private basementBus: GainNode | null = null;
  private normalDelaySend: GainNode | null = null;
  private spookyDelaySend: GainNode | null = null;
  private skyDelaySend: GainNode | null = null;
  private basementDelaySend: GainNode | null = null;

  // Continuous 20s Jetpack Thruster Hum state
  private thrusterSource: AudioBufferSourceNode | null = null;
  private thrusterFilter: BiquadFilterNode | null = null;
  private thrusterGain: GainNode | null = null;

  // Look-ahead scheduler state
  private musicPlaying: boolean = false;
  private musicTimerId: number | null = null;
  private musicStep: number = 0;
  private nextNoteTime: number = 0;
  private musicSpeedLevel: number = 1;
  private musicMode: 'normal' | 'spooky' | 'sky' | 'basement' = 'normal';
  private activeVoiceNodes: AudioScheduledSourceNode[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = localStorage.getItem('mochi_smochi_muted') === 'true';
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    const ctx = this.ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    // Generate reusable white & pink noise buffers ONCE
    if (!this.whiteNoiseBuf || !this.pinkNoiseBuf) {
      const wLen = Math.floor(ctx.sampleRate * 0.5);
      const wBuf = ctx.createBuffer(1, wLen, ctx.sampleRate);
      const wData = wBuf.getChannelData(0);
      for (let i = 0; i < wLen; i++) {
        wData[i] = Math.random() * 2 - 1;
      }
      this.whiteNoiseBuf = wBuf;

      // Voss-style filtered pink noise (1.0s) for silky shakers & eerie wind
      const pLen = Math.floor(ctx.sampleRate * 1.0);
      const pBuf = ctx.createBuffer(1, pLen, ctx.sampleRate);
      const pData = pBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < pLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuf = pBuf;
    }

    // Build permanent SFX bus
    if (!this.sfxBus) {
      const sfxComp = ctx.createDynamicsCompressor();
      sfxComp.threshold.setValueAtTime(-14, ctx.currentTime);
      sfxComp.knee.setValueAtTime(10, ctx.currentTime);
      sfxComp.ratio.setValueAtTime(4, ctx.currentTime);
      sfxComp.attack.setValueAtTime(0.003, ctx.currentTime);
      sfxComp.release.setValueAtTime(0.12, ctx.currentTime);

      const sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(0.88, ctx.currentTime);
      sfxGain.connect(sfxComp);
      sfxComp.connect(ctx.destination);
      this.sfxComp = sfxComp;
      this.sfxBus = sfxGain;
    }

    // Build permanent Music Master Graph: [normalBus, spookyBus, skyBus] -> Compressor -> Master Gain (0.78) -> destination
    if (!this.musicMasterGain) {
      const musicComp = ctx.createDynamicsCompressor();
      musicComp.threshold.setValueAtTime(-14, ctx.currentTime);
      musicComp.knee.setValueAtTime(10, ctx.currentTime);
      musicComp.ratio.setValueAtTime(4, ctx.currentTime);
      musicComp.attack.setValueAtTime(0.005, ctx.currentTime);
      musicComp.release.setValueAtTime(0.15, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(this.muted ? 0 : 0.78, ctx.currentTime);
      musicComp.connect(master);
      master.connect(ctx.destination);
      this.musicMasterGain = master;

      // Crossfade sub-buses
      const nBus = ctx.createGain();
      nBus.gain.setValueAtTime(this.musicMode === 'normal' ? 1 : 0, ctx.currentTime);
      nBus.connect(musicComp);
      this.normalBus = nBus;

      const sBus = ctx.createGain();
      sBus.gain.setValueAtTime(this.musicMode === 'spooky' ? 1 : 0, ctx.currentTime);
      sBus.connect(musicComp);
      this.spookyBus = sBus;

      const skBus = ctx.createGain();
      skBus.gain.setValueAtTime(this.musicMode === 'sky' ? 1 : 0, ctx.currentTime);
      skBus.connect(musicComp);
      this.skyBus = skBus;

      const bBus = ctx.createGain();
      bBus.gain.setValueAtTime(this.musicMode === 'basement' ? 1 : 0, ctx.currentTime);
      bBus.connect(musicComp);
      this.basementBus = bBus;

      // Warm echo delay for Normal Cozy Bell-Marimba melody
      const nDelay = ctx.createDelay(0.6);
      nDelay.delayTime.setValueAtTime(0.268, ctx.currentTime); // dotted-8th feel at 112 BPM
      const nFb = ctx.createGain();
      nFb.gain.setValueAtTime(0.24, ctx.currentTime);
      const nTone = ctx.createBiquadFilter();
      nTone.type = 'lowpass';
      nTone.frequency.setValueAtTime(2600, ctx.currentTime);
      const nWet = ctx.createGain();
      nWet.gain.setValueAtTime(0.28, ctx.currentTime);
      const nSend = ctx.createGain();
      nSend.gain.setValueAtTime(1.0, ctx.currentTime);

      nSend.connect(nDelay);
      nDelay.connect(nTone);
      nTone.connect(nFb);
      nFb.connect(nDelay);
      nTone.connect(nWet);
      nWet.connect(nBus);
      this.normalDelaySend = nSend;

      // Haunting spacious echo delay for Spooky Store Room Celesta
      const sDelay = ctx.createDelay(0.7);
      sDelay.delayTime.setValueAtTime(0.36, ctx.currentTime);
      const sFb = ctx.createGain();
      sFb.gain.setValueAtTime(0.38, ctx.currentTime);
      const sTone = ctx.createBiquadFilter();
      sTone.type = 'lowpass';
      sTone.frequency.setValueAtTime(2100, ctx.currentTime);
      const sWet = ctx.createGain();
      sWet.gain.setValueAtTime(0.4, ctx.currentTime);
      const sSend = ctx.createGain();
      sSend.gain.setValueAtTime(1.0, ctx.currentTime);

      sSend.connect(sDelay);
      sDelay.connect(sTone);
      sTone.connect(sFb);
      sFb.connect(sDelay);
      sTone.connect(sWet);
      sWet.connect(sBus);
      this.spookyDelaySend = sSend;

      // Sparkling hero echo delay for 136 BPM Sky-Flight Lead Bell
      const skDelay = ctx.createDelay(0.6);
      skDelay.delayTime.setValueAtTime(0.33, ctx.currentTime); // dotted-8th feel at 136 BPM
      const skFb = ctx.createGain();
      skFb.gain.setValueAtTime(0.28, ctx.currentTime);
      const skTone = ctx.createBiquadFilter();
      skTone.type = 'lowpass';
      skTone.frequency.setValueAtTime(3400, ctx.currentTime);
      const skWet = ctx.createGain();
      skWet.gain.setValueAtTime(0.32, ctx.currentTime);
      const skSend = ctx.createGain();
      skSend.gain.setValueAtTime(1.0, ctx.currentTime);

      skSend.connect(skDelay);
      skDelay.connect(skTone);
      skTone.connect(skFb);
      skFb.connect(skDelay);
      skTone.connect(skWet);
      skWet.connect(skBus);
      this.skyDelaySend = skSend;

      // Deep Cavernous Ambient Echo Delay for Dark Basement & Aquarium
      const bDelay = ctx.createDelay(0.8);
      bDelay.delayTime.setValueAtTime(0.42, ctx.currentTime);
      const bFb = ctx.createGain();
      bFb.gain.setValueAtTime(0.42, ctx.currentTime);
      const bTone = ctx.createBiquadFilter();
      bTone.type = 'lowpass';
      bTone.frequency.setValueAtTime(1900, ctx.currentTime);
      const bWet = ctx.createGain();
      bWet.gain.setValueAtTime(0.44, ctx.currentTime);
      const bSend = ctx.createGain();
      bSend.gain.setValueAtTime(1.0, ctx.currentTime);

      bSend.connect(bDelay);
      bDelay.connect(bTone);
      bTone.connect(bFb);
      bFb.connect(bDelay);
      bTone.connect(bWet);
      bWet.connect(bBus);
      this.basementDelaySend = bSend;
    }

    return ctx;
  }

  private getActiveContext(): AudioContext | null {
    if (this.muted) return null;
    return this.ensureContext();
  }

  private cleanupOnEnd(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    source.onended = () => {
      try {
        source.disconnect();
      } catch {
        // ignore already disconnected
      }
      for (let i = 0; i < nodes.length; i++) {
        try {
          nodes[i].disconnect();
        } catch {
          // ignore already disconnected
        }
      }
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      localStorage.setItem('mochi_smochi_muted', String(this.muted));
    }
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(this.musicMasterGain.gain.value, now);
      this.musicMasterGain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.78, now + 0.06);
    }
    if (this.ctx && this.thrusterGain) {
      const now = this.ctx.currentTime;
      this.thrusterGain.gain.cancelScheduledValues(now);
      this.thrusterGain.gain.setValueAtTime(this.thrusterGain.gain.value, now);
      this.thrusterGain.gain.linearRampToValueAtTime(
        this.muted || this.musicMode !== 'sky' || !this.musicPlaying ? 0 : 0.12,
        now + 0.06,
      );
    }
    if (!this.muted && this.musicPlaying && this.musicTimerId === null) {
      this.beginScheduler();
    }
    if (!this.muted && this.musicPlaying && this.musicMode === 'sky' && !this.thrusterSource) {
      this.startJetpackThruster();
    }
    return this.muted;
  }

  public setMusicSpeed(speedLevel: number): void {
    const clamped = Math.max(1, Math.min(8, speedLevel));
    if (this.musicSpeedLevel === clamped) return;
    this.musicSpeedLevel = clamped;
  }

  public setMusicMode(mode: 'normal' | 'spooky' | 'sky' | 'basement'): void {
    if (this.musicMode === mode) return;
    const prevMode = this.musicMode;
    this.musicMode = mode;

    if (mode !== 'sky') {
      this.stopJetpackThruster();
    }

    if (this.ctx && this.normalBus && this.spookyBus && this.skyBus && this.basementBus) {
      const now = this.ctx.currentTime;
      const fadeDur = mode === 'sky' || prevMode === 'sky' ? 0.4 : 0.5;
      this.normalBus.gain.cancelScheduledValues(now);
      this.spookyBus.gain.cancelScheduledValues(now);
      this.skyBus.gain.cancelScheduledValues(now);
      this.basementBus.gain.cancelScheduledValues(now);
      this.normalBus.gain.setValueAtTime(this.normalBus.gain.value, now);
      this.spookyBus.gain.setValueAtTime(this.spookyBus.gain.value, now);
      this.skyBus.gain.setValueAtTime(this.skyBus.gain.value, now);
      this.basementBus.gain.setValueAtTime(this.basementBus.gain.value, now);
      // Smooth crossfade across Normal, Spooky, Sky Hero & Deep Ambient Basement tracks
      this.normalBus.gain.linearRampToValueAtTime(mode === 'normal' ? 1 : 0, now + fadeDur);
      this.spookyBus.gain.linearRampToValueAtTime(mode === 'spooky' ? 1 : 0, now + fadeDur);
      this.skyBus.gain.linearRampToValueAtTime(mode === 'sky' ? 1 : 0, now + fadeDur);
      this.basementBus.gain.linearRampToValueAtTime(mode === 'basement' ? 1 : 0, now + fadeDur);
    }
  }

  public startJetpackThruster(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.pinkNoiseBuf || !this.sfxComp) return;

    if (this.thrusterSource && this.thrusterGain) {
      const now = ctx.currentTime;
      this.thrusterGain.gain.cancelScheduledValues(now);
      this.thrusterGain.gain.setValueAtTime(this.thrusterGain.gain.value, now);
      this.thrusterGain.gain.linearRampToValueAtTime(0.12, now + 0.25);
      return;
    }

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(285, now);
    bp.Q.setValueAtTime(1.15, now);

    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.12, now + 0.35);

    src.connect(bp);
    bp.connect(tGain);
    tGain.connect(this.sfxComp);
    src.onended = () => {
      try {
        src.disconnect();
        bp.disconnect();
        tGain.disconnect();
      } catch {
        // ignore disconnected nodes
      }
    };
    src.start(now);

    this.thrusterSource = src;
    this.thrusterFilter = bp;
    this.thrusterGain = tGain;
  }

  public stopJetpackThruster(): void {
    const src = this.thrusterSource;
    const bp = this.thrusterFilter;
    const tGain = this.thrusterGain;
    this.thrusterSource = null;
    this.thrusterFilter = null;
    this.thrusterGain = null;

    if (!src || !tGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      tGain.gain.cancelScheduledValues(now);
      tGain.gain.setValueAtTime(tGain.gain.value, now);
      tGain.gain.linearRampToValueAtTime(0.0001, now + 0.16);
      src.stop(now + 0.18);
    } catch {
      try {
        src.disconnect();
        bp?.disconnect();
        tGain.disconnect();
      } catch {
        // ignore
      }
    }
  }

  public startMusic(): void {
    this.musicPlaying = true;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.musicMasterGain) {
      const now = ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(this.musicMasterGain.gain.value, now);
      this.musicMasterGain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.78, now + 0.08);
    }
    if (this.musicMode === 'sky' && !this.muted) {
      this.startJetpackThruster();
    }
    this.beginScheduler();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    this.stopJetpackThruster();
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(this.musicMasterGain.gain.value, now);
      this.musicMasterGain.gain.linearRampToValueAtTime(0, now + 0.12);
    }
  }

  private beginScheduler(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.normalBus || !this.spookyBus || !this.skyBus || !this.basementBus) return;

    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }

    this.musicStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;

    const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

    // ==================== NORMAL COZY-ADVENTURE MUSIC (112 BPM) ====================
    // Progression: Fmaj7 -> Em7 -> Dm7 -> Cmaj7
    const cozyChords: number[][] = [
      [65, 69, 72, 76], // Fmaj7
      [64, 67, 71, 74], // Em7
      [62, 65, 69, 72], // Dm7
      [60, 64, 67, 71], // Cmaj7
    ];
    // Deep warm bass notes (root + gentle 5th pickup)
    const cozyBassBars: number[][] = [
      [41, 0, 0, 0, 0, 0, 48, 0, 41, 0, 0, 0, 45, 0, 48, 0], // F2 -> C3 -> F2 -> A2 C3
      [40, 0, 0, 0, 0, 0, 47, 0, 40, 0, 0, 0, 43, 0, 47, 0], // E2 -> B2 -> E2 -> G2 B2
      [38, 0, 0, 0, 0, 0, 45, 0, 38, 0, 0, 0, 41, 0, 45, 0], // D2 -> A2 -> D2 -> F2 A2
      [36, 0, 0, 0, 0, 0, 43, 0, 36, 0, 0, 0, 40, 0, 43, 0], // C2 -> G2 -> C2 -> E2 G2
    ];
    // Sweet singing Bell-Marimba melody (8 bars = 128 sixteenth steps)
    const cozyMelodyBars: number[][] = [
      // Phrase A (Bars 1-4)
      [76, 0, 77, 0, 81, 0, 79, 0, 0, 0, 76, 0, 72, 0, 0, 0], // Fmaj7: E5 F5 A5 G5 .. E5 C5
      [74, 0, 76, 0, 79, 0, 76, 0, 0, 0, 74, 0, 71, 0, 0, 0], // Em7:   D5 E5 G5 E5 .. D5 B4
      [72, 0, 74, 0, 77, 0, 76, 0, 74, 0, 72, 0, 69, 0, 72, 0], // Dm7:   C5 D5 F5 E5 D5 C5 A4 C5
      [71, 0, 72, 0, 76, 0, 79, 0, 0, 0, 76, 0, 72, 0, 0, 0], // Cmaj7: B4 C5 E5 G5 .. E5 C5
      // Phrase B (Bars 5-8)
      [81, 0, 0, 79, 77, 0, 76, 0, 74, 0, 76, 0, 77, 0, 81, 0], // Fmaj7: A5 . G5 F5 E5 D5 E5 F5 A5
      [79, 0, 0, 76, 74, 0, 71, 0, 72, 0, 74, 0, 76, 0, 79, 0], // Em7:   G5 . E5 D5 B4 C5 D5 E5 G5
      [77, 0, 76, 0, 74, 0, 72, 0, 69, 0, 72, 0, 74, 0, 76, 0], // Dm7:   F5 E5 D5 C5 A4 C5 D5 E5
      [79, 0, 0, 76, 72, 0, 74, 0, 76, 0, 0, 0, 72, 0, 0, 0], // Cmaj7: G5 . E5 C5 D5 E5 .. C5
    ];
    const cozyMelody = cozyMelodyBars.flat();

    // ==================== SPOOKY HORROR MUSIC (Old Store Room) ====================
    // Deep D1/A1 rumbling roots + eerie D minor / diminished celesta
    const spookyDroneRoots = [26, 26, 29, 33]; // D1, D1, F1, A1
    const spookyCelestaBars: number[][] = [
      [74, 0, 0, 0, 81, 0, 0, 0, 82, 0, 0, 0, 80, 0, 0, 0], // D5 ... A5 ... Bb5 ... G#5
      [74, 0, 0, 81, 0, 0, 86, 0, 85, 0, 0, 0, 80, 0, 0, 0], // D5 .. A5 .. D6 C#6 ... G#5
      [77, 0, 0, 0, 80, 0, 0, 0, 81, 0, 0, 86, 0, 0, 74, 0], // F5 ... G#5 ... A5 .. D6 .. D5
      [86, 0, 0, 85, 0, 0, 82, 0, 80, 0, 0, 0, 74, 0, 0, 0], // D6 .. C#6 .. Bb5 G#5 ... D5
    ];

    const scheduleNormalStep = (stepIdx: number, time: number, stepDur: number) => {
      if (!this.normalBus || !this.normalDelaySend || !this.pinkNoiseBuf) return;
      const barIdx = Math.floor(stepIdx / 16) % 4;
      const stepInBar = stepIdx % 16;

      // 1A. Warm Soft Kick on beats 1, 3, and gentle syncopated pickup on step 10
      if (stepInBar === 0 || stepInBar === 8 || stepInBar === 10) {
        const kickAmp = stepInBar === 10 ? 0.34 : 0.56;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(112, time);
        osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(kickAmp, time + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
        osc.connect(gain);
        gain.connect(this.normalBus);
        this.cleanupOnEnd(osc, [gain]);
        osc.start(time);
        osc.stop(time + 0.21);
      }

      // 1B. Soft Wooden Rimshot on beats 2 & 4 (step 4 & 12)
      if (stepInBar === 4 || stepInBar === 12) {
        const rim = ctx.createOscillator();
        const rGain = ctx.createGain();
        rim.type = 'triangle';
        rim.frequency.setValueAtTime(840, time);
        rim.frequency.exponentialRampToValueAtTime(430, time + 0.032);
        rGain.gain.setValueAtTime(0.001, time);
        rGain.gain.linearRampToValueAtTime(0.24, time + 0.003);
        rGain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
        rim.connect(rGain);
        rGain.connect(this.normalBus);
        this.cleanupOnEnd(rim, [rGain]);
        rim.start(time);
        rim.stop(time + 0.06);
      }

      // 1C. Soft Silky Shaker on 8th notes (reusing pre-generated pinkNoiseBuf!)
      if (stepInBar % 2 === 0) {
        const sSrc = ctx.createBufferSource();
        sSrc.buffer = this.pinkNoiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(5600, time);
        bp.Q.setValueAtTime(1.8, time);
        const sGain = ctx.createGain();
        const amp = stepInBar % 4 === 2 ? 0.14 : 0.08;
        sGain.gain.setValueAtTime(0.001, time);
        sGain.gain.linearRampToValueAtTime(amp, time + 0.005);
        sGain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
        sSrc.connect(bp);
        bp.connect(sGain);
        sGain.connect(this.normalBus);
        this.cleanupOnEnd(sSrc, [bp, sGain]);
        sSrc.start(time, (stepInBar * 0.05) % 0.5, 0.06);
        sSrc.stop(time + 0.06);
      }

      // 2. Deep Warm Sub-Bass (Sine + warm Triangle harmonic)
      const bassNote = cozyBassBars[barIdx][stepInBar];
      if (bassNote > 0) {
        const bHz = midiToHz(bassNote);
        const dur = stepInBar === 0 || stepInBar === 8 ? stepDur * 5.2 : stepDur * 1.8;
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(bHz, time);

        const warm = ctx.createOscillator();
        warm.type = 'triangle';
        warm.frequency.setValueAtTime(bHz * 2, time);

        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.001, time);
        bGain.gain.linearRampToValueAtTime(0.42, time + 0.015);
        bGain.gain.exponentialRampToValueAtTime(0.001, time + dur);

        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(0.16, time);

        sub.connect(bGain);
        warm.connect(wGain);
        wGain.connect(bGain);
        bGain.connect(this.normalBus);

        this.cleanupOnEnd(sub, [wGain, bGain]);
        this.cleanupOnEnd(warm, []);
        sub.start(time);
        warm.start(time);
        sub.stop(time + dur + 0.02);
        warm.stop(time + dur + 0.02);
      }

      // 3. Warm Rhodes / Electric-Piano Chords (Fmaj7 -> Em7 -> Dm7 -> Cmaj7) on beat 1 and 3-and
      if (stepInBar === 0 || stepInBar === 10) {
        const chord = cozyChords[barIdx];
        const chordDur = stepInBar === 0 ? stepDur * 8.5 : stepDur * 5.2;
        const chordFilter = ctx.createBiquadFilter();
        chordFilter.type = 'lowpass';
        chordFilter.frequency.setValueAtTime(1750, time);
        chordFilter.frequency.exponentialRampToValueAtTime(920, time + chordDur);

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.001, time);
        cGain.gain.linearRampToValueAtTime(stepInBar === 0 ? 0.14 : 0.11, time + 0.028);
        cGain.gain.exponentialRampToValueAtTime(0.001, time + chordDur);

        chordFilter.connect(cGain);
        cGain.connect(this.normalBus);

        chord.forEach((midi, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(midiToHz(midi), time);
          osc.connect(chordFilter);
          if (idx === chord.length - 1) {
            this.cleanupOnEnd(osc, [chordFilter, cGain]);
          } else {
            this.cleanupOnEnd(osc, []);
          }
          osc.start(time);
          osc.stop(time + chordDur + 0.02);
        });
      }

      // 4. Sweet Singing Bell-Marimba Melody (Sine + gentle 2x harmonic + warm echo)
      const melNote = cozyMelody[stepIdx % cozyMelody.length];
      if (melNote > 0) {
        const mHz = midiToHz(melNote);
        const melDur = stepDur * 3.1;

        const body = ctx.createOscillator();
        body.type = 'sine';
        body.frequency.setValueAtTime(mHz, time);

        const chime = ctx.createOscillator();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(mHz * 2, time);

        const mGain = ctx.createGain();
        mGain.gain.setValueAtTime(0.001, time);
        mGain.gain.linearRampToValueAtTime(0.26, time + 0.008);
        mGain.gain.exponentialRampToValueAtTime(0.001, time + melDur);

        const cOver = ctx.createGain();
        cOver.gain.setValueAtTime(0.24, time);
        cOver.gain.exponentialRampToValueAtTime(0.001, time + melDur * 0.42);

        body.connect(mGain);
        chime.connect(cOver);
        cOver.connect(mGain);
        mGain.connect(this.normalBus);
        mGain.connect(this.normalDelaySend);

        this.cleanupOnEnd(body, [cOver, mGain]);
        this.cleanupOnEnd(chime, []);
        body.start(time);
        chime.start(time);
        body.stop(time + melDur + 0.02);
        chime.stop(time + melDur + 0.02);
      }
    };

    const scheduleSpookyStep = (stepIdx: number, time: number, stepDur: number) => {
      if (!this.spookyBus || !this.spookyDelaySend || !this.pinkNoiseBuf) return;
      const barIdx = Math.floor(stepIdx / 16) % 4;
      const stepInBar = stepIdx % 16;

      // 1. Slow Cinematic Deep Heartbeat Pulse (beats 1 & 3)
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 8 || stepInBar === 11) {
        const isSecond = stepInBar === 3 || stepInBar === 11;
        const hb = ctx.createOscillator();
        const hbGain = ctx.createGain();
        hb.type = 'sine';
        hb.frequency.setValueAtTime(isSecond ? 68 : 58, time);
        hb.frequency.exponentialRampToValueAtTime(30, time + 0.16);
        hbGain.gain.setValueAtTime(0.001, time);
        hbGain.gain.linearRampToValueAtTime(isSecond ? 0.46 : 0.62, time + 0.014);
        hbGain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
        hb.connect(hbGain);
        hbGain.connect(this.spookyBus);
        this.cleanupOnEnd(hb, [hbGain]);
        hb.start(time);
        hb.stop(time + 0.25);
      }

      // 2. Deep Low-Frequency Rumbling Bass Drone (D1 / A1 sustained cleanly per bar)
      if (stepInBar === 0) {
        const rootHz = midiToHz(spookyDroneRoots[barIdx]);
        const fifthHz = midiToHz(33); // A1
        const droneDur = stepDur * 15.8;

        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(rootHz, time);

        const grit = ctx.createOscillator();
        grit.type = 'triangle';
        grit.frequency.setValueAtTime(rootHz * 2, time);

        const fifth = ctx.createOscillator();
        fifth.type = 'sine';
        fifth.frequency.setValueAtTime(fifthHz, time);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(210, time);

        const dGain = ctx.createGain();
        dGain.gain.setValueAtTime(0.001, time);
        dGain.gain.linearRampToValueAtTime(0.42, time + 0.15);
        dGain.gain.setValueAtTime(0.4, time + droneDur - 0.18);
        dGain.gain.linearRampToValueAtTime(0.001, time + droneDur);

        const fGain = ctx.createGain();
        fGain.gain.setValueAtTime(0.24, time);

        sub.connect(dGain);
        grit.connect(lp);
        lp.connect(dGain);
        fifth.connect(fGain);
        fGain.connect(dGain);
        dGain.connect(this.spookyBus);

        this.cleanupOnEnd(sub, [lp, fGain, dGain]);
        this.cleanupOnEnd(grit, []);
        this.cleanupOnEnd(fifth, []);
        sub.start(time);
        grit.start(time);
        fifth.start(time);
        sub.stop(time + droneDur + 0.02);
        grit.stop(time + droneDur + 0.02);
        fifth.stop(time + droneDur + 0.02);
      }

      // 3. Eerie Echoing Minor-Key Celesta / Music-Box Notes (D minor / diminished)
      const celNote = spookyCelestaBars[barIdx][stepInBar];
      if (celNote > 0) {
        const cHz = midiToHz(celNote);
        const celDur = stepDur * 4.2;

        const bell = ctx.createOscillator();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(cHz, time);

        const glass = ctx.createOscillator();
        glass.type = 'sine';
        glass.frequency.setValueAtTime(cHz * 3.004, time);

        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.001, time);
        bGain.gain.linearRampToValueAtTime(0.26, time + 0.008);
        bGain.gain.exponentialRampToValueAtTime(0.001, time + celDur);

        const gGain = ctx.createGain();
        gGain.gain.setValueAtTime(0.12, time);
        gGain.gain.exponentialRampToValueAtTime(0.001, time + celDur * 0.35);

        bell.connect(bGain);
        glass.connect(gGain);
        gGain.connect(bGain);
        bGain.connect(this.spookyBus);
        bGain.connect(this.spookyDelaySend);

        this.cleanupOnEnd(bell, [gGain, bGain]);
        this.cleanupOnEnd(glass, []);
        bell.start(time);
        glass.start(time);
        bell.stop(time + celDur + 0.02);
        glass.stop(time + celDur + 0.02);
      }

      // 4. Subtle Ghostly Wind Sweep every 2 bars (using 1.0s pinkNoiseBuf cleanly)
      if (stepInBar === 0 && barIdx % 2 === 0) {
        const wDur = 0.95;
        const wSrc = ctx.createBufferSource();
        wSrc.buffer = this.pinkNoiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.setValueAtTime(3.0, time);
        bp.frequency.setValueAtTime(240, time);
        bp.frequency.exponentialRampToValueAtTime(720, time + 0.45);
        bp.frequency.exponentialRampToValueAtTime(220, time + wDur);

        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(0.001, time);
        wGain.gain.linearRampToValueAtTime(0.2, time + 0.35);
        wGain.gain.exponentialRampToValueAtTime(0.001, time + wDur);

        wSrc.connect(bp);
        bp.connect(wGain);
        wGain.connect(this.spookyBus);
        this.cleanupOnEnd(wSrc, [bp, wGain]);
        wSrc.start(time, 0, wDur);
        wSrc.stop(time + wDur + 0.02);
      }
    };

    // ==================== UPLIFTING SKY-FLIGHT HERO MUSIC (136 BPM) ====================
    // Bright Heroic Major Progression: Cmaj7 -> G6 -> Am7 -> Fmaj7
    const skyArpChords: number[][] = [
      [60, 64, 67, 72], // C4 E4 G4 C5
      [55, 59, 62, 67], // G3 B3 D4 G4
      [57, 60, 64, 69], // A3 C4 E4 A4
      [53, 57, 60, 65], // F3 A3 C4 F4
    ];
    const skyBassRoots = [36, 43, 45, 41]; // C2, G2, A2, F2
    // Soaring Sparkling Bell Lead Melody (8 bars = 128 sixteenth steps)
    const skyMelodyBars: number[][] = [
      [79, 0, 84, 0, 83, 0, 79, 0, 84, 0, 0, 0, 88, 0, 86, 0], // G5 C6 B5 G5 C6 .. E6 D6
      [83, 0, 86, 0, 84, 0, 83, 0, 79, 0, 0, 0, 83, 0, 86, 0], // B5 D6 C6 B5 G5 .. B5 D6
      [84, 0, 88, 0, 91, 0, 88, 0, 84, 0, 0, 0, 86, 0, 84, 0], // C6 E6 G6 E6 C6 .. D6 C6
      [81, 0, 84, 0, 86, 0, 88, 0, 86, 0, 0, 0, 83, 0, 0, 0], // A5 C6 D6 E6 D6 .. B5
      [84, 0, 88, 0, 91, 0, 89, 0, 88, 0, 0, 0, 84, 0, 86, 0], // C6 E6 G6 F6 E6 .. C6 D6
      [86, 0, 91, 0, 88, 0, 86, 0, 83, 0, 0, 0, 86, 0, 88, 0], // D6 G6 E6 D6 B5 .. D6 E6
      [88, 0, 91, 0, 96, 0, 91, 0, 88, 0, 86, 0, 84, 0, 81, 0], // E6 G6 C7 G6 E6 D6 C6 A5
      [86, 0, 88, 0, 91, 0, 96, 0, 0, 0, 91, 0, 88, 0, 0, 0], // D6 E6 G6 C7 .. G6 E6
    ];
    const skyMelody = skyMelodyBars.flat();

    const scheduleSkyStep = (stepIdx: number, time: number, stepDur: number) => {
      if (!this.skyBus || !this.skyDelaySend || !this.pinkNoiseBuf) return;
      const barIdx = Math.floor(stepIdx / 16) % 4;
      const stepInBar = stepIdx % 16;

      // 1A. Energetic 4-on-the-floor Hero Pop Kick
      if (stepInBar % 4 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(128, time);
        kick.frequency.exponentialRampToValueAtTime(48, time + 0.095);
        kGain.gain.setValueAtTime(0.001, time);
        kGain.gain.linearRampToValueAtTime(0.54, time + 0.006);
        kGain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);
        kick.connect(kGain);
        kGain.connect(this.skyBus);
        this.cleanupOnEnd(kick, [kGain]);
        kick.start(time);
        kick.stop(time + 0.18);
      }

      // 1B. Crisp Sky Snare Clap on beats 2 & 4 (step 4 & 12) + Bright Off-Beat Hi-Hat
      if (stepInBar === 4 || stepInBar === 12) {
        const snSrc = ctx.createBufferSource();
        snSrc.buffer = this.pinkNoiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(2600, time);
        hp.Q.setValueAtTime(1.1, time);
        const snGain = ctx.createGain();
        snGain.gain.setValueAtTime(0.001, time);
        snGain.gain.linearRampToValueAtTime(0.24, time + 0.004);
        snGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
        snSrc.connect(hp);
        hp.connect(snGain);
        snGain.connect(this.skyBus);
        this.cleanupOnEnd(snSrc, [hp, snGain]);
        snSrc.start(time, 0, 0.095);
        snSrc.stop(time + 0.1);
      } else if (stepInBar % 2 === 1) {
        const hatSrc = ctx.createBufferSource();
        hatSrc.buffer = this.pinkNoiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6200, time);
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0.001, time);
        hGain.gain.linearRampToValueAtTime(0.11, time + 0.003);
        hGain.gain.exponentialRampToValueAtTime(0.001, time + 0.042);
        hatSrc.connect(hp);
        hp.connect(hGain);
        hGain.connect(this.skyBus);
        this.cleanupOnEnd(hatSrc, [hp, hGain]);
        hatSrc.start(time, 0.1, 0.045);
        hatSrc.stop(time + 0.05);
      }

      // 2. Driving Octave Hero Bass (root on downbeat, +12 octave bounce on offbeats)
      if (stepInBar % 2 === 0) {
        const isOff = stepInBar % 4 === 2;
        const bassMidi = skyBassRoots[barIdx] + (isOff ? 12 : 0);
        const bHz = midiToHz(bassMidi);
        const bDur = stepDur * 1.65;
        const bass = ctx.createOscillator();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bHz, time);
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(bHz * 0.5, time);

        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.001, time);
        bGain.gain.linearRampToValueAtTime(isOff ? 0.28 : 0.36, time + 0.008);
        bGain.gain.exponentialRampToValueAtTime(0.001, time + bDur);

        bass.connect(bGain);
        sub.connect(bGain);
        bGain.connect(this.skyBus);
        this.cleanupOnEnd(bass, [bGain]);
        this.cleanupOnEnd(sub, []);
        bass.start(time);
        sub.start(time);
        bass.stop(time + bDur + 0.02);
        sub.stop(time + bDur + 0.02);
      }

      // 3. Soaring Major-Key 16th-Note Synth Arpeggios
      const arpChord = skyArpChords[barIdx];
      const arpPattern = [0, 1, 2, 3, 2, 1, 2, 3];
      const arpMidi = arpChord[arpPattern[stepInBar % arpPattern.length]];
      const arpHz = midiToHz(arpMidi);
      const arpDur = stepDur * 1.15;
      const arpOsc = ctx.createOscillator();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(arpHz, time);
      const arpFilter = ctx.createBiquadFilter();
      arpFilter.type = 'lowpass';
      arpFilter.frequency.setValueAtTime(3200, time);
      const arpGain = ctx.createGain();
      arpGain.gain.setValueAtTime(0.001, time);
      arpGain.gain.linearRampToValueAtTime(0.14, time + 0.006);
      arpGain.gain.exponentialRampToValueAtTime(0.001, time + arpDur);
      arpOsc.connect(arpFilter);
      arpFilter.connect(arpGain);
      arpGain.connect(this.skyBus);
      this.cleanupOnEnd(arpOsc, [arpFilter, arpGain]);
      arpOsc.start(time);
      arpOsc.stop(time + arpDur + 0.02);

      // 4. Sparkling Sky-Hero Bell Lead
      const melNote = skyMelody[stepIdx % skyMelody.length];
      if (melNote > 0) {
        const mHz = midiToHz(melNote);
        const melDur = stepDur * 3.2;

        const lead = ctx.createOscillator();
        lead.type = 'sine';
        lead.frequency.setValueAtTime(mHz, time);

        const sparkle = ctx.createOscillator();
        sparkle.type = 'sine';
        sparkle.frequency.setValueAtTime(mHz * 2, time);

        const mGain = ctx.createGain();
        mGain.gain.setValueAtTime(0.001, time);
        mGain.gain.linearRampToValueAtTime(0.28, time + 0.006);
        mGain.gain.exponentialRampToValueAtTime(0.001, time + melDur);

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.26, time);
        sGain.gain.exponentialRampToValueAtTime(0.001, time + melDur * 0.48);

        lead.connect(mGain);
        sparkle.connect(sGain);
        sGain.connect(mGain);
        mGain.connect(this.skyBus);
        mGain.connect(this.skyDelaySend);

        this.cleanupOnEnd(lead, [sGain, mGain]);
        this.cleanupOnEnd(sparkle, []);
        lead.start(time);
        sparkle.start(time);
        lead.stop(time + melDur + 0.02);
        sparkle.stop(time + melDur + 0.02);
      }
    };

    // ==================== DEEP MYSTERIOUS AMBIENT BASEMENT MUSIC (88 BPM) ====================
    // Mysterious subterranean Cm9 -> Abmaj7 -> Fm9 -> G7sus4 progression
    const basementRoots = [36, 32, 29, 31]; // C2, Ab1, F1, G1
    const basementPadChords: number[][] = [
      [48, 55, 58, 62], // C3 G3 Bb3 D4 (Cm9)
      [44, 51, 55, 60], // Ab2 Eb3 G3 C4
      [41, 48, 51, 56], // F2 C3 Eb3 Ab3
      [43, 50, 53, 55], // G2 D3 F3 G3
    ];
    const basementDripBars: number[][] = [
      [72, 0, 0, 79, 0, 0, 75, 0, 74, 0, 0, 79, 0, 72, 0, 0],
      [75, 0, 0, 80, 0, 0, 79, 0, 72, 0, 0, 75, 0, 79, 0, 0],
      [77, 0, 0, 75, 0, 0, 72, 0, 68, 0, 0, 72, 0, 75, 0, 0],
      [74, 0, 0, 79, 0, 0, 77, 0, 74, 0, 0, 71, 0, 74, 0, 0],
    ];
    const basementDrips = basementDripBars.flat();

    const scheduleBasementStep = (stepIdx: number, time: number, stepDur: number) => {
      if (!this.basementBus || !this.basementDelaySend || !this.pinkNoiseBuf) return;
      const barIdx = Math.floor(stepIdx / 16) % 4;
      const stepInBar = stepIdx % 16;

      // 1. Deep Subterranean Warm Bass Drone + Pad Chord per Bar
      if (stepInBar === 0) {
        const rootHz = midiToHz(basementRoots[barIdx]);
        const padDur = stepDur * 15.8;

        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(rootHz, time);

        const warmSub = ctx.createOscillator();
        warmSub.type = 'triangle';
        warmSub.frequency.setValueAtTime(rootHz * 2, time);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(190, time);

        const dGain = ctx.createGain();
        dGain.gain.setValueAtTime(0.001, time);
        dGain.gain.linearRampToValueAtTime(0.38, time + 0.18);
        dGain.gain.setValueAtTime(0.35, time + padDur - 0.25);
        dGain.gain.linearRampToValueAtTime(0.001, time + padDur);

        sub.connect(dGain);
        warmSub.connect(lp);
        lp.connect(dGain);
        dGain.connect(this.basementBus);
        this.cleanupOnEnd(sub, [lp, dGain]);
        this.cleanupOnEnd(warmSub, []);
        sub.start(time);
        warmSub.start(time);
        sub.stop(time + padDur + 0.02);
        warmSub.stop(time + padDur + 0.02);

        // Soft velvet ambient minor-9 pad chord
        basementPadChords[barIdx].forEach((mNote) => {
          const pOsc = ctx.createOscillator();
          pOsc.type = 'sine';
          pOsc.frequency.setValueAtTime(midiToHz(mNote), time);
          const pGain = ctx.createGain();
          pGain.gain.setValueAtTime(0.001, time);
          pGain.gain.linearRampToValueAtTime(0.075, time + 0.32);
          pGain.gain.setValueAtTime(0.07, time + padDur - 0.35);
          pGain.gain.linearRampToValueAtTime(0.001, time + padDur);
          pOsc.connect(pGain);
          pGain.connect(this.basementBus!);
          this.cleanupOnEnd(pOsc, [pGain]);
          pOsc.start(time);
          pOsc.stop(time + padDur + 0.02);
        });
      }

      // 2. Gentle Deep Pulse on beats 1 & 3 (mysterious echo throb)
      if (stepInBar === 0 || stepInBar === 8) {
        const pulse = ctx.createOscillator();
        const pGain = ctx.createGain();
        pulse.type = 'sine';
        pulse.frequency.setValueAtTime(64, time);
        pulse.frequency.exponentialRampToValueAtTime(34, time + 0.18);
        pGain.gain.setValueAtTime(0.001, time);
        pGain.gain.linearRampToValueAtTime(0.34, time + 0.015);
        pGain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
        pulse.connect(pGain);
        pGain.connect(this.basementBus);
        this.cleanupOnEnd(pulse, [pGain]);
        pulse.start(time);
        pulse.stop(time + 0.3);
      }

      // 3. Echoing Water-Crystal / Mysterious Glass Plucks
      const dripNote = basementDrips[stepIdx % basementDrips.length];
      if (dripNote > 0) {
        const dHz = midiToHz(dripNote);
        const dDur = stepDur * 4.5;
        const crystal = ctx.createOscillator();
        crystal.type = 'sine';
        crystal.frequency.setValueAtTime(dHz, time);

        const shimmer = ctx.createOscillator();
        shimmer.type = 'triangle';
        shimmer.frequency.setValueAtTime(dHz * 2, time);

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.001, time);
        cGain.gain.linearRampToValueAtTime(0.18, time + 0.01);
        cGain.gain.exponentialRampToValueAtTime(0.001, time + dDur);

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.05, time);
        sGain.gain.exponentialRampToValueAtTime(0.001, time + dDur * 0.4);

        crystal.connect(cGain);
        shimmer.connect(sGain);
        sGain.connect(cGain);
        cGain.connect(this.basementBus);
        cGain.connect(this.basementDelaySend);
        this.cleanupOnEnd(crystal, [sGain, cGain]);
        this.cleanupOnEnd(shimmer, []);
        crystal.start(time);
        shimmer.start(time);
        crystal.stop(time + dDur + 0.02);
        shimmer.stop(time + dDur + 0.02);
      }
    };

    const scheduleStep = (stepIdx: number, time: number, stepDur: number) => {
      if (this.muted) return;
      if (this.musicMode === 'spooky') {
        scheduleSpookyStep(stepIdx, time, stepDur);
      } else if (this.musicMode === 'sky') {
        scheduleSkyStep(stepIdx, time, stepDur);
      } else if (this.musicMode === 'basement') {
        scheduleBasementStep(stepIdx, time, stepDur);
      } else {
        scheduleNormalStep(stepIdx, time, stepDur);
      }
    };

    // Clean 50ms look-ahead scheduler (scheduling 0.15s ahead using ctx.currentTime)
    this.musicTimerId = window.setInterval(() => {
      if (!this.musicPlaying || this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Prevent massive note burst when resuming from a backgrounded browser tab
      if (this.nextNoteTime < now - 0.15) {
        this.nextNoteTime = now + 0.02;
      }
      const bpm =
        this.musicMode === 'spooky'
          ? 96
          : this.musicMode === 'sky'
            ? 136
            : this.musicMode === 'basement'
              ? 88
              : 112 + Math.min(6, (this.musicSpeedLevel - 1) * 1.0);
      const stepDur = 60 / bpm / 4; // 16th-note duration
      while (this.nextNoteTime < now + 0.15) {
        scheduleStep(this.musicStep, this.nextNoteTime, stepDur);
        this.nextNoteTime += stepDur;
        this.musicStep = (this.musicStep + 1) % 128;
      }
    }, 50);
  }

  public playAquariumShimmer(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playClick(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(1020, now + 0.06);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playSqueak(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.exponentialRampToValueAtTime(1450, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(1020, now + 0.16);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playLaneSwipe(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1200, now);
    bp.frequency.exponentialRampToValueAtTime(3400, now + 0.07);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxBus);
    this.cleanupOnEnd(nSrc, [bp, nGain]);
    nSrc.start(now, 0, 0.08);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playJump(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.14);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.18);

    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(560, now + 0.03);
    ping.frequency.exponentialRampToValueAtTime(1180, now + 0.16);
    pingGain.gain.setValueAtTime(0.18, now + 0.03);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    ping.connect(pingGain);
    pingGain.connect(this.sfxBus);
    this.cleanupOnEnd(ping, [pingGain]);
    ping.start(now + 0.03);
    ping.stop(now + 0.19);
  }

  public playSlide(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.whiteNoiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(600, now + 0.12);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    nSrc.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.sfxBus);
    this.cleanupOnEnd(nSrc, [lp, nGain]);
    nSrc.start(now, 0, 0.13);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playEatCrunch(combo = 1): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const comboLift = Math.min(80, Math.max(0, combo - 1) * 16);

    // Part 1: Soft, rounded bubble-pop (sine 280Hz -> 520Hz over 65ms at low 0.18 gain)
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(280, now);
    popOsc.frequency.exponentialRampToValueAtTime(520, now + 0.065);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.18, now + 0.008);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    popOsc.connect(popGain);
    popGain.connect(this.sfxBus);
    this.cleanupOnEnd(popOsc, [popGain]);
    popOsc.start(now);
    popOsc.stop(now + 0.07);

    // Part 2: Tiny, warm muffled nibble/chime (triangle 660Hz through 1200Hz low-pass, 80ms at 0.15 gain)
    const chimeStart = now + 0.04;
    const chimeOsc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const chimeGain = ctx.createGain();
    chimeOsc.type = 'triangle';
    chimeOsc.frequency.setValueAtTime(660 + comboLift, chimeStart);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, chimeStart);
    chimeGain.gain.setValueAtTime(0.001, chimeStart);
    chimeGain.gain.linearRampToValueAtTime(0.15, chimeStart + 0.008);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, chimeStart + 0.08);
    chimeOsc.connect(lp);
    lp.connect(chimeGain);
    chimeGain.connect(this.sfxBus);
    this.cleanupOnEnd(chimeOsc, [lp, chimeGain]);
    chimeOsc.start(chimeStart);
    chimeOsc.stop(chimeStart + 0.085);
  }

  public playSlurp(combo = 1): void {
    this.playEatCrunch(combo);
  }

  public playStumble(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.2);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playBatBonk(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = this.whiteNoiseBuf;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1600, now);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.55, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.sfxBus);
    this.cleanupOnEnd(crackSrc, [crackFilter, crackGain]);
    crackSrc.start(now, 0, 0.085);

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(340, now);
    thud.frequency.exponentialRampToValueAtTime(75, now + 0.11);
    thud.frequency.exponentialRampToValueAtTime(330, now + 0.29);
    thudGain.gain.setValueAtTime(0.6, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    thud.connect(thudGain);
    thudGain.connect(this.sfxBus);
    this.cleanupOnEnd(thud, [thudGain]);
    thud.start(now);
    thud.stop(now + 0.37);

    const squeak = ctx.createOscillator();
    const squeakGain = ctx.createGain();
    squeak.type = 'sine';
    squeak.frequency.setValueAtTime(1240, now + 0.04);
    squeak.frequency.exponentialRampToValueAtTime(1750, now + 0.14);
    squeak.frequency.exponentialRampToValueAtTime(920, now + 0.27);
    squeakGain.gain.setValueAtTime(0.32, now + 0.04);
    squeakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    squeak.connect(squeakGain);
    squeakGain.connect(this.sfxBus);
    this.cleanupOnEnd(squeak, [squeakGain]);
    squeak.start(now + 0.04);
    squeak.stop(now + 0.29);
  }

  public playChime(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    [659.25, 880, 1046.5, 1318.5].forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playHammerPickup(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    [880, 1174.66, 1567.98].forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.29);
    });
  }

  public playHammerSmash(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(220, now);
    boom.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    boomGain.gain.setValueAtTime(0.65, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    boom.connect(boomGain);
    boomGain.connect(this.sfxBus);
    this.cleanupOnEnd(boom, [boomGain]);
    boom.start(now);
    boom.stop(now + 0.3);

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxBus);
    this.cleanupOnEnd(nSrc, [bp, nGain]);
    nSrc.start(now, 0, 0.24);

    [783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      const t = now + 0.08 + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playRideSummon(kind: 'cart' | 'train'): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    if (kind === 'train') {
      [0, 0.16].forEach((offset, idx) => {
        [587.33, 739.99].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq * (idx === 1 ? 1.06 : 1), now + offset);
          gain.gain.setValueAtTime(0.22, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
          osc.connect(gain);
          gain.connect(this.sfxBus!);
          this.cleanupOnEnd(osc, [gain]);
          osc.start(now + offset);
          osc.stop(now + offset + 0.15);
        });
      });
    } else {
      [987.77, 1318.5, 1567.98].forEach((freq, i) => {
        const t = now + i * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.26, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(this.sfxBus!);
        this.cleanupOnEnd(osc, [gain]);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }
  }

  public playShieldBreak(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.4, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxBus);
    this.cleanupOnEnd(src, [bp, nGain]);
    src.start(now, 0, 0.16);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
    gain.gain.setValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now + 0.04);
    osc.stop(now + 0.21);
  }

  public playSpookyStinger(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.pinkNoiseBuf) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(2.5, now);
    bp.frequency.setValueAtTime(240, now);
    bp.frequency.exponentialRampToValueAtTime(920, now + 0.35);
    bp.frequency.exponentialRampToValueAtTime(220, now + 0.72);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.001, now);
    wGain.gain.linearRampToValueAtTime(0.32, now + 0.22);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    src.connect(bp);
    bp.connect(wGain);
    wGain.connect(this.sfxBus);
    this.cleanupOnEnd(src, [bp, wGain]);
    src.start(now, 0, 0.74);

    [880, 830.61, 698.46, 587.33].forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  public playJetpackLaunch(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    // 1. Punchy Rocket Ignition Sub Thump (120Hz -> 38Hz)
    const subThump = ctx.createOscillator();
    const subGain = ctx.createGain();
    subThump.type = 'sine';
    subThump.frequency.setValueAtTime(120, now);
    subThump.frequency.exponentialRampToValueAtTime(38, now + 0.34);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.68, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    subThump.connect(subGain);
    subGain.connect(this.sfxBus);
    this.cleanupOnEnd(subThump, [subGain]);
    subThump.start(now);
    subThump.stop(now + 0.4);

    // 2. Filtered White-Noise Rocket Blast-Off Whoosh
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(1.1, now);
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(2600, now + 0.46);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.5, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxBus);
    this.cleanupOnEnd(nSrc, [bp, nGain]);
    nSrc.start(now, 0, 0.54);

    // 3. Rising rocket thruster ignition tone
    const sweep = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweep.type = 'triangle';
    sweep.frequency.setValueAtTime(140, now);
    sweep.frequency.exponentialRampToValueAtTime(880, now + 0.42);
    sweepGain.gain.setValueAtTime(0.32, now);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    sweep.connect(sweepGain);
    sweepGain.connect(this.sfxBus);
    this.cleanupOnEnd(sweep, [sweepGain]);
    sweep.start(now);
    sweep.stop(now + 0.47);

    // 4. Bright hero launch arpeggio
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t = now + 0.06 + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [gain]);
      osc.start(t);
      osc.stop(t + 0.3);
    });

    // 5. Start continuous 20s soft bandpass pink-noise jet-thruster hum (gain 0.12)
    this.startJetpackThruster();
  }

  public playRoofBreakLand(): void {
    this.stopJetpackThruster();
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    // Playful roof-tile smash clatter
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1350, now);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.28);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxBus);
    this.cleanupOnEnd(nSrc, [bp, nGain]);
    nSrc.start(now, 0, 0.32);

    // Playful roof-landing thud (soft sub thump + cartoon drop)
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(145, now + 0.18);
    thud.frequency.exponentialRampToValueAtTime(46, now + 0.36);
    thudGain.gain.setValueAtTime(0.001, now + 0.18);
    thudGain.gain.linearRampToValueAtTime(0.5, now + 0.195);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    thud.connect(thudGain);
    thudGain.connect(this.sfxBus);
    this.cleanupOnEnd(thud, [thudGain]);
    thud.start(now + 0.18);
    thud.stop(now + 0.4);

    // Cartoon drop whoosh
    const drop = ctx.createOscillator();
    const dropGain = ctx.createGain();
    drop.type = 'triangle';
    drop.frequency.setValueAtTime(620, now);
    drop.frequency.exponentialRampToValueAtTime(95, now + 0.24);
    dropGain.gain.setValueAtTime(0.38, now);
    dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    drop.connect(dropGain);
    dropGain.connect(this.sfxBus);
    this.cleanupOnEnd(drop, [dropGain]);
    drop.start(now);
    drop.stop(now + 0.3);

    // Safe landing pop chime
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(340, now + 0.22);
    pop.frequency.exponentialRampToValueAtTime(680, now + 0.36);
    popGain.gain.setValueAtTime(0.24, now + 0.22);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    pop.connect(popGain);
    popGain.connect(this.sfxBus);
    this.cleanupOnEnd(pop, [popGain]);
    pop.start(now + 0.22);
    pop.stop(now + 0.42);
  }

  public cancelCutsceneVoice(): void {
    for (let i = 0; i < this.activeVoiceNodes.length; i++) {
      try {
        this.activeVoiceNodes[i].stop();
        this.activeVoiceNodes[i].disconnect();
      } catch {
        // ignore stopped nodes
      }
    }
    this.activeVoiceNodes = [];
  }

  public playTipToeStep(stepIdx = 0): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const baseHz = stepIdx % 2 === 0 ? 440 : 523.25;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.45, now + 0.05);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    this.cleanupOnEnd(osc, [gain]);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playFridgeDoorOpen(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // Gentle rubber seal pop
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(220, now);
    pop.frequency.exponentialRampToValueAtTime(480, now + 0.07);
    popGain.gain.setValueAtTime(0.24, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    pop.connect(popGain);
    popGain.connect(this.sfxBus);
    this.cleanupOnEnd(pop, [popGain]);
    pop.start(now);
    pop.stop(now + 0.1);

    // Heavenly fridge snack sparkle chord
    [659.25, 830.61, 987.77, 1318.5].forEach((freq, i) => {
      const t = now + 0.06 + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [g]);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playHappyMunch(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // Two cheerful cartoon "*Nom nom!*" chews
    [0, 0.16].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const f0 = idx === 0 ? 340 : 410;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.55, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.11);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxBus!);
      this.cleanupOnEnd(osc, [lp, gain]);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playCartoonAngryShout(chaser: 'mochi' | 'smochi'): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus) return;
    this.cancelCutsceneVoice();
    const now = ctx.currentTime;

    // Comedic "!" discovery alert sting right when chaser catches the thief
    const alertOsc = ctx.createOscillator();
    const alertGain = ctx.createGain();
    alertOsc.type = 'triangle';
    alertOsc.frequency.setValueAtTime(chaser === 'smochi' ? 740 : 420, now);
    alertOsc.frequency.exponentialRampToValueAtTime(chaser === 'smochi' ? 1420 : 880, now + 0.13);
    alertGain.gain.setValueAtTime(0.32, now);
    alertGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    alertOsc.connect(alertGain);
    alertGain.connect(this.sfxBus);
    this.cleanupOnEnd(alertOsc, [alertGain]);
    this.activeVoiceNodes.push(alertOsc);
    alertOsc.start(now);
    alertOsc.stop(now + 0.18);

    // 100% Pure Cartoon Character Chatter (Zero human speechSynthesis!):
    // - Smochi: Fast, expressive 12-syllable high-pitched chibi squeaks (620Hz -> 980Hz -> 740Hz via 1400Hz bandpass)
    // - Mochi: Warm, bouncy low-pitched cartoon bear chatter (180Hz -> 310Hz -> 210Hz)
    const syllables =
      chaser === 'smochi'
        ? [
            { dt: 0.2, dur: 0.19, fStart: 620, fPeak: 980, fEnd: 740, formant: 1400, amp: 0.34 },
            { dt: 0.43, dur: 0.14, fStart: 640, fPeak: 910, fEnd: 700, formant: 1400, amp: 0.29 },
            { dt: 0.61, dur: 0.15, fStart: 680, fPeak: 960, fEnd: 740, formant: 1450, amp: 0.3 },
            { dt: 0.8, dur: 0.14, fStart: 620, fPeak: 880, fEnd: 710, formant: 1380, amp: 0.29 },
            { dt: 0.98, dur: 0.16, fStart: 700, fPeak: 980, fEnd: 760, formant: 1450, amp: 0.32 },
            { dt: 1.18, dur: 0.14, fStart: 650, fPeak: 920, fEnd: 720, formant: 1400, amp: 0.3 },
            { dt: 1.36, dur: 0.24, fStart: 710, fPeak: 990, fEnd: 750, formant: 1480, amp: 0.35 },
            { dt: 1.72, dur: 0.14, fStart: 620, fPeak: 900, fEnd: 730, formant: 1400, amp: 0.3 },
            { dt: 1.9, dur: 0.15, fStart: 660, fPeak: 950, fEnd: 740, formant: 1420, amp: 0.31 },
            { dt: 2.09, dur: 0.15, fStart: 680, fPeak: 960, fEnd: 750, formant: 1440, amp: 0.32 },
            { dt: 2.28, dur: 0.2, fStart: 700, fPeak: 980, fEnd: 760, formant: 1460, amp: 0.35 },
            { dt: 2.54, dur: 0.26, fStart: 720, fPeak: 980, fEnd: 740, formant: 1400, amp: 0.33 },
          ]
        : [
            { dt: 0.2, dur: 0.22, fStart: 180, fPeak: 310, fEnd: 210, formant: 760, amp: 0.38 },
            { dt: 0.48, dur: 0.15, fStart: 185, fPeak: 280, fEnd: 200, formant: 720, amp: 0.32 },
            { dt: 0.67, dur: 0.17, fStart: 195, fPeak: 305, fEnd: 215, formant: 790, amp: 0.34 },
            { dt: 0.89, dur: 0.16, fStart: 180, fPeak: 275, fEnd: 195, formant: 710, amp: 0.32 },
            { dt: 1.1, dur: 0.17, fStart: 190, fPeak: 295, fEnd: 210, formant: 760, amp: 0.33 },
            { dt: 1.32, dur: 0.17, fStart: 200, fPeak: 310, fEnd: 215, formant: 820, amp: 0.35 },
            { dt: 1.54, dur: 0.26, fStart: 205, fPeak: 315, fEnd: 210, formant: 850, amp: 0.38 },
            { dt: 1.94, dur: 0.16, fStart: 185, fPeak: 285, fEnd: 205, formant: 740, amp: 0.33 },
            { dt: 2.15, dur: 0.18, fStart: 195, fPeak: 300, fEnd: 210, formant: 780, amp: 0.35 },
            { dt: 2.38, dur: 0.2, fStart: 205, fPeak: 310, fEnd: 215, formant: 820, amp: 0.36 },
            { dt: 2.64, dur: 0.26, fStart: 215, fPeak: 310, fEnd: 195, formant: 750, amp: 0.35 },
          ];

    syllables.forEach((s) => {
      const start = now + s.dt;
      const mid = start + s.dur * 0.45;
      const end = start + s.dur;

      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const formant = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      overtone.type = 'sine';

      // Smooth 3-point cartoon pitch contour: start -> peak -> falloff
      osc.frequency.setValueAtTime(s.fStart, start);
      osc.frequency.exponentialRampToValueAtTime(s.fPeak, mid);
      osc.frequency.exponentialRampToValueAtTime(s.fEnd, end);

      const overMult = chaser === 'smochi' ? 1.5 : 0.5;
      overtone.frequency.setValueAtTime(s.fStart * overMult, start);
      overtone.frequency.exponentialRampToValueAtTime(s.fPeak * overMult, mid);
      overtone.frequency.exponentialRampToValueAtTime(s.fEnd * overMult, end);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(chaser === 'smochi' ? 24 : 13, start);
      vibGain.gain.setValueAtTime(chaser === 'smochi' ? 22 : 10, start);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      formant.type = 'bandpass';
      formant.Q.setValueAtTime(chaser === 'smochi' ? 1.65 : 1.5, start);
      formant.frequency.setValueAtTime(s.formant, start);
      formant.frequency.linearRampToValueAtTime(s.formant * 1.12, mid);
      formant.frequency.linearRampToValueAtTime(s.formant * 0.95, end);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(chaser === 'smochi' ? 0.52 : 0.48, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(s.amp, start + 0.015);
      gain.gain.setValueAtTime(s.amp * 0.88, start + s.dur * 0.68);
      gain.gain.exponentialRampToValueAtTime(0.001, end);

      osc.connect(formant);
      overtone.connect(overGain);
      overGain.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxBus!);

      this.cleanupOnEnd(osc, [vibGain, overGain, formant, gain]);
      this.cleanupOnEnd(overtone, []);
      this.cleanupOnEnd(vib, []);
      this.activeVoiceNodes.push(osc, overtone, vib);

      osc.start(start);
      overtone.start(start);
      vib.start(start);
      osc.stop(end + 0.02);
      overtone.stop(end + 0.02);
      vib.stop(end + 0.02);
    });
  }

  public playShockGaspAndDash(): void {
    const ctx = this.getActiveContext();
    if (!ctx || !this.sfxBus || !this.whiteNoiseBuf) return;
    const now = ctx.currentTime;

    // Cartoon gasp squeak ("😱")
    const gasp = ctx.createOscillator();
    const gaspGain = ctx.createGain();
    gasp.type = 'sine';
    gasp.frequency.setValueAtTime(420, now);
    gasp.frequency.exponentialRampToValueAtTime(1260, now + 0.14);
    gaspGain.gain.setValueAtTime(0.001, now);
    gaspGain.gain.linearRampToValueAtTime(0.32, now + 0.02);
    gaspGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    gasp.connect(gaspGain);
    gaspGain.connect(this.sfxBus);
    this.cleanupOnEnd(gasp, [gaspGain]);
    gasp.start(now);
    gasp.stop(now + 0.21);

    // Zip dash whoosh forward into 3D chase
    const dashTime = now + 0.18;
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750, dashTime);
    bp.frequency.exponentialRampToValueAtTime(3400, dashTime + 0.34);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, dashTime);
    nGain.gain.linearRampToValueAtTime(0.36, dashTime + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, dashTime + 0.42);
    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxBus);
    this.cleanupOnEnd(nSrc, [bp, nGain]);
    nSrc.start(dashTime, 0, 0.44);
  }
}

export const soundEngine = new SnackEscapeAudio();
