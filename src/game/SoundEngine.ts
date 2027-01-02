class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  private adMuted = false;
  private bgMuted = false;
  public masterVolume = 0.8;
  public sfxVolume = 1.0;

  public setAdMute(flag: boolean): void {
    this.adMuted = flag;
    this.syncAudioContextState();
  }

  public setBackgroundMute(flag: boolean): void {
    this.bgMuted = flag;
    this.syncAudioContextState();
  }

  private syncAudioContextState(): void {
    if (!this.ctx) return;
    try {
      if (this.muted || this.adMuted || this.bgMuted) {
        if (this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } else if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
  }
  private lastPlayTime: Record<string, number> = {};
  private activeVoices = 0;
  private readonly maxVoices = 16;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.adMuted || this.bgMuted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private throttle(tag: string, minIntervalMs: number): boolean {
    const now = performance.now();
    if (now - (this.lastPlayTime[tag] ?? 0) < minIntervalMs) {
      return false;
    }
    this.lastPlayTime[tag] = now;
    return true;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const effVol = volume * this.masterVolume * this.sfxVolume;
    if (this.muted || this.adMuted || this.bgMuted || effVol <= 0.001 || this.activeVoices >= this.maxVoices) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      this.activeVoices += 1;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);

      gain.gain.setValueAtTime(effVol, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(start);
      osc.stop(start + duration + 0.01);
    } catch {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }
  }

  public swing(): void {
    if (!this.throttle('swing', 75)) return;
    this.playTone(320, 115, 0.09, 'triangle', 0.06);
  }

  public dash(): void {
    if (!this.throttle('dash', 90)) return;
    this.playTone(540, 210, 0.1, 'triangle', 0.065);
    this.playTone(760, 380, 0.08, 'sine', 0.045, 0.03);
  }

  public shoot(): void {
    if (!this.throttle('shoot', 65)) return;
    this.playTone(640, 270, 0.07, 'square', 0.038);
  }

  public magic(): void {
    if (!this.throttle('magic', 85)) return;
    this.playTone(460, 820, 0.11, 'sine', 0.052);
  }

  public hit(crit = false): void {
    if (!this.throttle(crit ? 'crit' : 'hit', crit ? 55 : 50)) return;
    if (crit) {
      this.playTone(900, 460, 0.09, 'sawtooth', 0.065);
      this.playTone(1360, 680, 0.08, 'triangle', 0.045, 0.02);
    } else {
      this.playTone(195, 88, 0.05, 'square', 0.035);
    }
  }

  public explosion(): void {
    if (!this.throttle('boom', 85)) return;
    this.playTone(150, 34, 0.22, 'sawtooth', 0.08);
    this.playTone(98, 26, 0.25, 'triangle', 0.07, 0.02);
  }

  public playerHurt(): void {
    if (!this.throttle('hurt', 140)) return;
    this.playTone(175, 62, 0.18, 'sawtooth', 0.1);
  }

  public pickupXp(): void {
    if (!this.throttle('xp', 50)) return;
    this.playTone(720, 1080, 0.055, 'sine', 0.04);
  }

  public pickupMana(): void {
    if (!this.throttle('mp', 55)) return;
    this.playTone(580, 1160, 0.075, 'sine', 0.052);
  }

  public pickupGold(): void {
    if (!this.throttle('gold', 55)) return;
    this.playTone(980, 1460, 0.065, 'triangle', 0.05);
  }

  public levelUp(): void {
    this.playTone(523, 523, 0.1, 'triangle', 0.075, 0);
    this.playTone(659, 659, 0.1, 'triangle', 0.075, 0.08);
    this.playTone(784, 1046, 0.22, 'triangle', 0.085, 0.16);
  }

  public skill(): void {
    this.playTone(280, 820, 0.18, 'sawtooth', 0.075, 0);
    this.playTone(540, 1020, 0.16, 'triangle', 0.065, 0.06);
  }

  public ultimate(): void {
    this.playTone(160, 620, 0.26, 'sawtooth', 0.09, 0);
    this.playTone(320, 960, 0.28, 'triangle', 0.08, 0.08);
    this.playTone(640, 1280, 0.3, 'sine', 0.07, 0.16);
  }

  public noMana(): void {
    if (!this.throttle('nomp', 220)) return;
    this.playTone(180, 130, 0.09, 'square', 0.05);
  }

  public shrine(): void {
    this.playTone(440, 660, 0.14, 'sine', 0.07, 0);
    this.playTone(660, 880, 0.16, 'triangle', 0.075, 0.1);
    this.playTone(880, 1320, 0.26, 'sine', 0.08, 0.2);
  }

  public eliteAlert(): void {
    this.playTone(220, 165, 0.24, 'sawtooth', 0.085, 0);
    this.playTone(196, 130, 0.34, 'sawtooth', 0.095, 0.22);
  }

  public buy(): void {
    this.playTone(660, 990, 0.08, 'triangle', 0.065, 0);
    this.playTone(880, 1320, 0.11, 'triangle', 0.065, 0.06);
  }

  public merge(): void {
    this.playTone(440, 660, 0.1, 'triangle', 0.075, 0);
    this.playTone(660, 880, 0.1, 'triangle', 0.075, 0.08);
    this.playTone(880, 1320, 0.2, 'sawtooth', 0.065, 0.16);
  }

  public waveClear(): void {
    this.playTone(440, 554, 0.12, 'triangle', 0.075, 0);
    this.playTone(554, 659, 0.12, 'triangle', 0.075, 0.1);
    this.playTone(659, 880, 0.25, 'triangle', 0.085, 0.2);
  }

  public gameOver(): void {
    this.playTone(340, 220, 0.24, 'sawtooth', 0.075, 0);
    this.playTone(220, 120, 0.36, 'sawtooth', 0.075, 0.2);
  }
}

export const sound = new SoundEngine();
