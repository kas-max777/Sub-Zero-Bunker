import { LootType } from './types';

/**
 * Procedural Web Audio API sound & dynamic ambient music engine.
 * Synthesizes heavy pneumatic doors, footsteps, hazards, sirens, drones,
 * pickups, repairs, blackouts, heartbeat tension, and adaptive bunker ambience.
 */
class BunkerAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private musicTimer: number | null = null;
  private sirenTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private step = 0;
  private enabled = true;
  private paused = true;
  private emergencyActive = false;
  private criticalState = false;
  private started = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopLoops();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.started && this.ctx) {
      this.ctx.resume().catch(() => {});
      if (!this.paused) this.startMusicLoop();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      if (this.sirenTimer !== null) {
        window.clearInterval(this.sirenTimer);
        this.sirenTimer = null;
      }
      if (this.heartbeatTimer !== null) {
        window.clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      if (this.droneGain && this.ctx) {
        this.droneGain.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.25);
      }
    } else if (this.enabled && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.droneGain) {
        this.droneGain.gain.setTargetAtTime(this.emergencyActive ? 0.22 : 0.16, this.ctx.currentTime, 0.25);
      }
      this.startMusicLoop();
      if (this.emergencyActive) this.startSirenLoop();
      if (this.criticalState) this.startHeartbeatLoop();
    }
  }

  setEmergency(active: boolean): void {
    if (this.emergencyActive === active) return;
    this.emergencyActive = active;
    if (!this.ctx || !this.droneFilter || !this.droneGain) return;
    const now = this.ctx.currentTime;
    if (active) {
      this.droneFilter.frequency.setTargetAtTime(520, now, 0.4);
      this.droneGain.gain.setTargetAtTime(0.22, now, 0.3);
      if (this.enabled && !this.paused) {
        this.playEmergencySirenBurst();
        this.startSirenLoop();
      }
    } else {
      this.droneFilter.frequency.setTargetAtTime(260, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.16, now, 0.3);
      if (this.sirenTimer !== null) {
        window.clearInterval(this.sirenTimer);
        this.sirenTimer = null;
      }
    }
  }

  setCritical(critical: boolean): void {
    if (this.criticalState === critical) return;
    this.criticalState = critical;
    if (critical && this.enabled && !this.paused) {
      this.startHeartbeatLoop();
    } else if (!critical && this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Build reusable white noise buffer (2.5s)
      const bufferSize = Math.floor(this.ctx.sampleRate * 2.5);
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Deep subterranean bunker drone
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneGain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.value = 46.25; // F#1 deep bunker hum
      osc2.frequency.value = 69.3;  // C#2 fifth
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 260;
      this.droneGain.gain.value = 0.14;

      osc1.connect(this.droneFilter);
      osc2.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);
      osc1.start();
      osc2.start();
      this.started = true;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startMusicLoop();
  }

  shutdown(): void {
    this.stopLoops();
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch {
        // Ignore
      }
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.droneGain = null;
      this.droneFilter = null;
      this.started = false;
    }
  }

  private stopLoops(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.sirenTimer !== null) {
      window.clearInterval(this.sirenTimer);
      this.sirenTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const calmNotes = [110, 130.81, 164.81, 146.83, 110, 98.0, 130.81, 146.83];
    const tenseNotes = [92.5, 98.0, 110, 92.5, 87.31, 110, 123.47, 92.5];

    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || this.paused || !this.ctx || this.ctx.state !== 'running' || !this.masterGain) {
        return;
      }
      const notes = this.emergencyActive ? tenseNotes : calmNotes;
      const freq = notes[this.step % notes.length];
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.emergencyActive ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.emergencyActive ? 0.12 : 0.08, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (this.emergencyActive ? 0.7 : 1.35));

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.4);

      this.step++;
    }, 1050);
  }

  private startSirenLoop(): void {
    if (this.sirenTimer !== null) return;
    this.sirenTimer = window.setInterval(() => {
      if (!this.enabled || this.paused || !this.emergencyActive) return;
      this.playEmergencySirenBurst();
    }, 3600);
  }

  private startHeartbeatLoop(): void {
    if (this.heartbeatTimer !== null) return;
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.enabled || this.paused || !this.criticalState) return;
      this.playHeartbeat();
    }, 920);
  }

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return null;
    }
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playNoise(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number,
    delay = 0,
    q = 1.0
  ): void {
    const r = this.ready();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const now = ctx.currentTime + delay;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.03, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  // ========== HEAVY BUNKER DOOR SOUNDS ==========
  playDoorOpen(): void {
    // 1. Electronic lock release chirp
    this.playTone(620, 880, 0.09, 'square', 0.14, 0);
    // 2. Heavy steel bolt unlatch clank
    this.playTone(135, 58, 0.16, 'triangle', 0.36, 0.08);
    this.playNoise(0.14, 'bandpass', 720, 280, 0.28, 0.08, 2.2);
    // 3. Pneumatic hydraulic hiss
    this.playNoise(0.95, 'bandpass', 2600, 900, 0.34, 0.14, 1.4);
    // 4. Heavy metal door grinding slide rumble
    this.playNoise(0.9, 'lowpass', 260, 150, 0.42, 0.18, 0.9);
    this.playTone(72, 48, 0.85, 'sawtooth', 0.14, 0.18);
    // 5. Final upper stop thud
    this.playTone(110, 42, 0.22, 'sine', 0.42, 1.0);
    this.playNoise(0.18, 'lowpass', 420, 120, 0.3, 1.0);
  }

  playDoorClose(): void {
    this.playNoise(0.65, 'bandpass', 1800, 500, 0.28, 0, 1.5);
    this.playNoise(0.55, 'lowpass', 220, 90, 0.36, 0.05);
    // Heavy slam impact
    this.playTone(95, 34, 0.28, 'sine', 0.5, 0.55);
    this.playNoise(0.22, 'lowpass', 580, 140, 0.4, 0.55);
    // Locking bolt snap
    this.playTone(320, 160, 0.08, 'square', 0.18, 0.72);
  }

  playDoorLocked(): void {
    this.playTone(150, 82, 0.11, 'square', 0.16, 0);
    this.playNoise(0.09, 'bandpass', 450, 220, 0.22, 0, 2.5);
    this.playTone(118, 70, 0.12, 'sawtooth', 0.15, 0.13);
  }

  // ========== MOVEMENT ==========
  playFootstep(surface: 'concrete' | 'metal' | 'water' | 'ice' | 'lab'): void {
    if (surface === 'water') {
      this.playNoise(0.14, 'bandpass', 1100 + Math.random() * 400, 380, 0.16, 0, 1.2);
      this.playTone(190 + Math.random() * 50, 95, 0.09, 'sine', 0.08);
    } else if (surface === 'metal') {
      this.playNoise(0.07, 'bandpass', 900 + Math.random() * 250, 350, 0.14, 0, 3.0);
      this.playTone(165 + Math.random() * 25, 80, 0.08, 'triangle', 0.12);
    } else if (surface === 'ice') {
      this.playNoise(0.09, 'highpass', 2400 + Math.random() * 600, 1800, 0.1, 0, 1.8);
    } else {
      this.playNoise(0.06, 'lowpass', 380 + Math.random() * 90, 120, 0.15);
      this.playTone(95 + Math.random() * 20, 48, 0.06, 'sine', 0.1);
    }
  }

  playJump(): void {
    this.playTone(150, 310, 0.12, 'triangle', 0.16);
    this.playNoise(0.08, 'bandpass', 600, 1200, 0.09);
  }

  playLand(intensity = 1): void {
    const v = Math.min(1.4, Math.max(0.4, intensity));
    this.playTone(105, 42, 0.14, 'sine', 0.24 * v);
    this.playNoise(0.12, 'lowpass', 420, 120, 0.2 * v);
  }

  playFlashlight(on: boolean): void {
    this.playTone(on ? 880 : 620, on ? 1240 : 410, 0.045, 'square', 0.11);
    this.playNoise(0.03, 'highpass', 2200, 1800, 0.12);
  }

  // ========== UI & PUZZLES ==========
  playUiClick(): void {
    this.playTone(540, 680, 0.045, 'sine', 0.11);
  }

  playKeypad(key: string): void {
    const map: Record<string, number> = {
      '1': 697, '2': 740, '3': 784,
      '4': 831, '5': 880, '6': 932,
      '7': 988, '8': 1047, '9': 1109,
      '0': 659, 'C': 420, 'OK': 1175,
    };
    this.playTone(map[key] ?? 720, map[key] ?? 720, 0.065, 'sine', 0.14);
  }

  playAccessGranted(): void {
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.2, 0);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.2, 0.09);
    this.playTone(783.99, 783.99, 0.22, 'triangle', 0.24, 0.18);
  }

  playAccessDenied(): void {
    this.playTone(190, 145, 0.16, 'sawtooth', 0.22, 0);
    this.playTone(150, 110, 0.22, 'sawtooth', 0.22, 0.17);
  }

  // ========== LOOT & INTERACTIONS ==========
  playLoot(type: LootType): void {
    switch (type) {
      case 'scrap':
        this.playTone(420, 560, 0.08, 'triangle', 0.16);
        this.playNoise(0.08, 'bandpass', 1800, 900, 0.12, 0.02, 4);
        break;
      case 'food':
        this.playTone(380, 620, 0.11, 'sine', 0.16);
        this.playTone(620, 740, 0.1, 'sine', 0.14, 0.07);
        break;
      case 'fuse':
        this.playTone(580, 980, 0.1, 'square', 0.12);
        this.playTone(880, 1180, 0.14, 'triangle', 0.16, 0.06);
        break;
      case 'medkit':
        this.playTone(523, 659, 0.12, 'sine', 0.18);
        this.playTone(659, 880, 0.18, 'sine', 0.18, 0.1);
        break;
      case 'keycard':
        this.playTone(740, 1047, 0.09, 'square', 0.14);
        this.playTone(1047, 1318, 0.14, 'sine', 0.18, 0.08);
        break;
      case 'o2can':
        this.playNoise(0.18, 'bandpass', 2800, 1200, 0.2);
        this.playTone(520, 780, 0.12, 'sine', 0.16, 0.05);
        break;
    }
  }

  playRepair(): void {
    // Power tool clank + turbine spin-up
    this.playNoise(0.12, 'bandpass', 1400, 600, 0.25, 0, 2);
    this.playTone(110, 440, 0.65, 'sawtooth', 0.14, 0.1);
    this.playTone(220, 580, 0.55, 'triangle', 0.16, 0.18);
    this.playTone(660, 880, 0.18, 'sine', 0.2, 0.62);
  }

  playValve(): void {
    this.playTone(180, 130, 0.12, 'sawtooth', 0.14, 0);
    this.playTone(165, 115, 0.12, 'sawtooth', 0.14, 0.14);
    this.playNoise(0.55, 'bandpass', 2400, 900, 0.28, 0.2, 1.3);
  }

  playO2Refill(): void {
    this.playNoise(0.5, 'bandpass', 2600, 1100, 0.26, 0, 1.2);
    this.playTone(440, 660, 0.18, 'sine', 0.15, 0.1);
  }

  // ========== HAZARDS & EMERGENCIES ==========
  playSteamHiss(): void {
    this.playNoise(0.55, 'bandpass', 3200, 1200, 0.22, 0, 1.1);
  }

  playElectricZap(): void {
    this.playNoise(0.16, 'highpass', 1800, 3200, 0.22);
    this.playTone(140, 58, 0.14, 'sawtooth', 0.2);
    this.playTone(1240, 320, 0.08, 'square', 0.1, 0.02);
  }

  playDroneAlert(): void {
    this.playTone(620, 960, 0.09, 'sawtooth', 0.15, 0);
    this.playTone(840, 1280, 0.12, 'sawtooth', 0.15, 0.1);
  }

  playDebrisWarning(): void {
    this.playNoise(0.35, 'lowpass', 240, 100, 0.22);
    this.playTone(68, 46, 0.3, 'triangle', 0.14);
  }

  playDebrisCrash(): void {
    this.playNoise(0.38, 'lowpass', 520, 85, 0.42);
    this.playTone(92, 30, 0.32, 'sine', 0.42);
  }

  playEmergencySirenBurst(): void {
    this.playTone(440, 740, 0.42, 'sawtooth', 0.16, 0);
    this.playTone(740, 440, 0.48, 'sawtooth', 0.14, 0.42);
  }

  playBlackout(): void {
    this.playTone(480, 55, 0.75, 'sawtooth', 0.22, 0);
    this.playNoise(0.14, 'bandpass', 900, 220, 0.24, 0.1);
  }

  playPowerRestore(): void {
    this.playTone(65, 520, 0.55, 'triangle', 0.2, 0);
    this.playTone(440, 660, 0.16, 'sine', 0.18, 0.45);
  }

  playDamage(): void {
    this.playNoise(0.16, 'bandpass', 720, 200, 0.32);
    this.playTone(170, 62, 0.22, 'sawtooth', 0.28);
    this.playTone(300, 220, 0.08, 'square', 0.14, 0.08);
  }

  playHeartbeat(): void {
    this.playTone(62, 36, 0.14, 'sine', 0.36, 0);
    this.playTone(58, 32, 0.16, 'sine', 0.26, 0.22);
  }

  playLevelComplete(): void {
    const chord = [329.63, 440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      this.playTone(f, f, 0.38, 'triangle', 0.18, i * 0.09);
    });
  }

  playGameOver(): void {
    this.playTone(260, 72, 0.7, 'sawtooth', 0.22, 0);
    this.playNoise(0.5, 'lowpass', 360, 80, 0.26, 0.15);
  }

  playExitGame(): void {
    this.playTone(440, 220, 0.2, 'sine', 0.2, 0);
    this.playTone(220, 82, 0.35, 'triangle', 0.2, 0.16);
  }
}

export const audio = new BunkerAudioEngine();
