import { audio } from './audio';
import { generateLevel } from './levels';
import { clearSave, loadSave, persistSave } from './storage';
import {
  ActivePuzzle,
  DifficultyMode,
  FloatingText,
  GameScreen,
  HudSnapshot,
  Interactable,
  LevelData,
  LootType,
  Particle,
  PHYSICS,
  SaveState,
  TOTAL_LEVELS,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot, save: SaveState) => void;
  onOpenTerminal: () => void;
  onOpenPuzzle: (puzzle: ActivePuzzle) => void;
}

interface InputState {
  left: boolean;
  right: boolean;
  sprint: boolean;
  jumpHeld: boolean;
}

const LOOT_NAMES: Record<LootType, string> = {
  scrap: 'Metallschrott',
  food: 'Konserve',
  fuse: 'Sicherung',
  medkit: 'Medkit',
  keycard: 'Keycard',
  o2can: 'O₂-Kapsel',
};

export class BunkerGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private darkCanvas: HTMLCanvasElement;
  private darkCtx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private worldTime = 0;
  private hudAccum = 0;

  private save: SaveState;
  private screen: GameScreen = 'menu';
  private level: LevelData;

  private player = {
    x: 165,
    y: 386,
    vx: 0,
    vy: 0,
    w: PHYSICS.PLAYER_W,
    h: PHYSICS.PLAYER_H,
    grounded: false,
    facing: 1 as 1 | -1,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    invulnTimer: 0,
    stepTimer: 0,
    walkCycle: 0,
    squashX: 1,
    squashY: 1,
    flashlight: true,
    stamina: 100,
    inWater: false,
    inGas: false,
    onIce: false,
    prevVy: 0,
  };

  private input: InputState = {
    left: false,
    right: false,
    sprint: false,
    jumpHeld: false,
  };

  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private dustMotes: Array<{ x: number; y: number; r: number; s: number; p: number }> = [];

  private camX = 0;
  private camY = 0;
  private shakeMag = 0;
  private hitstopTimer = 0;
  private damageFlash = 0;
  private levelTransitionTimer = 0;
  private pendingLevelComplete = false;

  private emergencyActive = false;
  private emergencyResolved = false;
  private emergencyTimer: number | null = null;
  private blackoutActive = false;
  private blackoutFlicker = 0;
  private collapseTremorTimer = 4;

  private levelTimer: number | null = null;
  private elapsedSeconds = 0;
  private hitsTaken = 0;
  private gameOverReason = '';

  private message: string | null = null;
  private messageTimer = 0;
  private nearPrompt: string | null = null;

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  private lastHeartbeatCheck = false;
  private saveTimer = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D nicht verfügbar');
    this.ctx = context;

    this.darkCanvas = document.createElement('canvas');
    const dCtx = this.darkCanvas.getContext('2d');
    if (!dCtx) throw new Error('Darkness Canvas 2D nicht verfügbar');
    this.darkCtx = dCtx;

    this.callbacks = callbacks;
    this.save = loadSave();
    audio.setEnabled(this.save.audioEnabled);

    this.level = generateLevel(this.save.currentLevel, this.save.difficulty);
    this.resetLevelEntities();
    this.initDustMotes();
    this.resize();
    this.emitHud();
  }

  private initDustMotes(): void {
    this.dustMotes = [];
    for (let i = 0; i < 42; i++) {
      this.dustMotes.push({
        x: Math.random() * 1400,
        y: PHYSICS.CEILING_Y + Math.random() * (PHYSICS.FLOOR_Y - PHYSICS.CEILING_Y),
        r: 1 + Math.random() * 2,
        s: 8 + Math.random() * 18,
        p: Math.random() * Math.PI * 2,
      });
    }
  }

  getSave(): SaveState {
    return { ...this.save };
  }

  getMaxHp(): number {
    return 100 + (this.save.armorLevel - 1) * 25;
  }

  start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      try {
        const rawDt = (now - this.lastTime) / 1000;
        this.lastTime = now;
        const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0.001, rawDt)) : 0.016;

        this.update(dt);
        this.render();
      } catch (err) {
        console.error('Bunker frame error:', err);
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    audio.setEmergency(false);
    audio.setCritical(false);
  }

  resize(): void {
    this.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(
      320,
      Math.round(rect?.width || window.innerWidth || document.documentElement.clientWidth || 360)
    );
    const h = Math.max(
      320,
      Math.round(rect?.height || window.innerHeight || document.documentElement.clientHeight || 640)
    );
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.darkCanvas.width = w;
    this.darkCanvas.height = h;
  }

  private getZoom(): number {
    // Fit world cleanly while showing plenty of horizontal corridor ahead
    const targetVisibleHeight = this.viewW < 640 ? 640 : 540;
    const z = this.viewH / targetVisibleHeight;
    return Math.max(0.72, Math.min(1.55, z));
  }

  // ========== PUBLIC CONTROL METHODS ==========
  startGame(levelNumber?: number): void {
    audio.unlock();
    audio.playUiClick();
    if (typeof levelNumber === 'number') {
      this.loadLevel(levelNumber);
    } else if (this.screen === 'menu' || this.screen === 'game_over' || this.screen === 'exited') {
      this.loadLevel(this.save.currentLevel);
    }
    this.screen = 'playing';
    audio.setPaused(false);
    audio.setEmergency(this.emergencyActive && !this.emergencyResolved);
    this.showMessage(`Level ${this.level.number}: ${this.level.name}`);
    this.emitHud();
  }

  resumeGame(): void {
    audio.unlock();
    audio.playUiClick();
    this.screen = 'playing';
    audio.setPaused(false);
    audio.setEmergency(this.emergencyActive && !this.emergencyResolved);
    this.emitHud();
  }

  pauseGame(): void {
    if (this.screen === 'playing') {
      audio.playUiClick();
      this.screen = 'paused';
      audio.setPaused(true);
      this.clearInputs();
      persistSave(this.save);
      this.emitHud();
    }
  }

  openMenu(): void {
    audio.playUiClick();
    this.screen = 'menu';
    audio.setPaused(true);
    this.clearInputs();
    persistSave(this.save);
    this.emitHud();
  }

  openLevelSelect(): void {
    audio.unlock();
    audio.playUiClick();
    this.screen = 'level_select';
    audio.setPaused(true);
    this.clearInputs();
    this.emitHud();
  }

  exitGame(): void {
    audio.playExitGame();
    persistSave(this.save);
    this.clearInputs();
    this.screen = 'exited';
    audio.setEmergency(false);
    audio.setCritical(false);
    audio.setPaused(true);
    this.emitHud();
    // Attempt native window close (works in installed PWA or standalone popup)
    window.setTimeout(() => {
      try {
        window.close();
      } catch {
        // Browsers block window.close() for normal tabs; shutdown screen remains cleanly visible
      }
    }, 320);
  }

  relaunchFromExit(): void {
    audio.unlock();
    audio.playPowerRestore();
    this.screen = 'menu';
    this.emitHud();
  }

  nextLevel(): void {
    audio.unlock();
    audio.playUiClick();
    const next = Math.min(TOTAL_LEVELS, this.level.number + 1);
    this.loadLevel(next);
    this.screen = 'playing';
    audio.setPaused(false);
    this.showMessage(`Level ${this.level.number}: ${this.level.name}`);
    this.emitHud();
  }

  retryLevel(): void {
    audio.unlock();
    audio.playUiClick();
    this.save.hp = this.getMaxHp();
    this.save.o2 = 100;
    this.save.battery = 100;
    this.loadLevel(this.level.number);
    this.screen = 'playing';
    audio.setPaused(false);
    this.emitHud();
  }

  loadLevel(levelNumber: number): void {
    const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
    this.save.currentLevel = clamped;
    this.level = generateLevel(clamped, this.save.difficulty);
    this.resetLevelEntities();
    persistSave(this.save);
    this.emitHud();
  }

  private resetLevelEntities(): void {
    this.player.x = this.level.spawnX;
    this.player.y = this.level.spawnY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = false;
    this.player.facing = 1;
    this.player.coyoteTimer = 0;
    this.player.jumpBufferTimer = 0;
    this.player.invulnTimer = 0;
    this.player.stamina = 100;
    this.player.flashlight = true;
    this.player.squashX = 1;
    this.player.squashY = 1;

    this.save.hp = Math.max(Math.round(this.getMaxHp() * 0.6), Math.min(this.getMaxHp(), this.save.hp));
    this.save.o2 = Math.max(70, Math.min(100, this.save.o2));
    this.save.battery = Math.max(60, Math.min(100, this.save.battery));

    this.particles = [];
    this.floatingTexts = [];
    this.shakeMag = 0;
    this.damageFlash = 0;
    this.pendingLevelComplete = false;
    this.levelTransitionTimer = 0;

    this.emergencyActive = false;
    this.emergencyResolved = false;
    this.emergencyTimer = null;
    this.blackoutActive = false;
    this.blackoutFlicker = 0;
    this.collapseTremorTimer = 3.5;

    this.levelTimer = this.level.timeLimit;
    this.elapsedSeconds = 0;
    this.hitsTaken = 0;
    this.gameOverReason = '';
    this.nearPrompt = null;

    audio.setEmergency(false);
    audio.setCritical(false);

    // Initialize camera immediately at spawn
    this.camX = 0;
    this.camY = 0;
  }

  setDifficulty(mode: DifficultyMode): void {
    audio.playUiClick();
    this.save.difficulty = mode;
    persistSave(this.save);
    this.loadLevel(this.level.number);
  }

  toggleFreeAccess(enabled: boolean): void {
    audio.playUiClick();
    this.save.freeAccess = enabled;
    persistSave(this.save);
    this.emitHud();
  }

  toggleAudio(): boolean {
    this.save.audioEnabled = !this.save.audioEnabled;
    audio.setEnabled(this.save.audioEnabled);
    if (this.save.audioEnabled) {
      audio.unlock();
      audio.playUiClick();
      if (this.screen === 'playing') {
        audio.setPaused(false);
      }
    }
    persistSave(this.save);
    this.emitHud();
    return this.save.audioEnabled;
  }

  toggleTouchControls(): void {
    audio.playUiClick();
    this.save.showTouchControls = this.save.showTouchControls === true ? false : true;
    persistSave(this.save);
    this.emitHud();
  }

  resetProgress(): void {
    audio.playUiClick();
    this.save = clearSave();
    audio.setEnabled(this.save.audioEnabled);
    this.loadLevel(1);
    this.showMessage('Spielstand wurde vollständig zurückgesetzt.');
    this.emitHud();
  }

  setInput(patch: Partial<InputState>): void {
    Object.assign(this.input, patch);
    if (patch.left) this.player.facing = -1;
    if (patch.right) this.player.facing = 1;
  }

  private clearInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.sprint = false;
    this.input.jumpHeld = false;
  }

  triggerJump(): void {
    audio.unlock();
    if (this.screen !== 'playing') return;
    this.player.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
  }

  toggleFlashlight(): void {
    audio.unlock();
    if (this.screen !== 'playing') return;
    if (!this.player.flashlight && this.save.battery <= 0.5) {
      this.showMessage('Akku leer! Sammle Vorräte oder nutze das Terminal.');
      audio.playDoorLocked();
      return;
    }
    this.player.flashlight = !this.player.flashlight;
    audio.playFlashlight(this.player.flashlight);
    this.showMessage(this.player.flashlight ? 'Taschenlampe EIN' : 'Taschenlampe AUS (Tarnmodus)');
    this.emitHud();
  }

  useMedkit(): void {
    audio.unlock();
    if (this.screen !== 'playing') return;
    if (this.save.medkit <= 0) {
      this.showMessage('Keine Medkits mehr!');
      audio.playDoorLocked();
      return;
    }
    const maxHp = this.getMaxHp();
    if (this.save.hp >= maxHp) {
      this.showMessage('Gesundheit bereits bei 100%.');
      return;
    }
    this.save.medkit--;
    this.save.hp = Math.min(maxHp, this.save.hp + 45);
    audio.playLoot('medkit');
    this.spawnFloatingText(this.player.x, this.player.y - 10, '+45 HP', '#34d399');
    persistSave(this.save);
    this.emitHud();
  }

  triggerInteract(): void {
    audio.unlock();
    if (this.screen !== 'playing' || this.pendingLevelComplete) return;
    const obj = this.findNearestInteractable();
    if (!obj) return;
    this.interactWith(obj);
  }

  submitPuzzleCode(doorId: string, code: string): boolean {
    const door = this.level.interactables.find((i) => i.id === doorId);
    if (!door || door.requires !== 'code' || !door.code) return false;
    if (code === door.code) {
      door.activated = true;
      audio.playAccessGranted();
      this.unlockDoorEffects(door);
      this.showMessage('Zugang gewährt! Sicherheits-Schott öffnet sich.');
      this.emitHud();
      return true;
    } else {
      audio.playAccessDenied();
      this.showMessage('Falscher Code! Sieh dir die Ziffern an den Wänden an.');
      this.shakeMag = Math.max(this.shakeMag, 4);
      return false;
    }
  }

  applyUpgrade(kind: 'o2' | 'bat' | 'armor' | 'suit' | 'refill' | 'medkit_buy' | 'fuse_buy'): boolean {
    audio.unlock();
    let ok = false;
    if (kind === 'o2' && this.save.scrap >= 3 && this.save.food >= 1) {
      this.save.scrap -= 3;
      this.save.food -= 1;
      this.save.o2Level++;
      ok = true;
      this.showMessage(`O₂-Filter auf Stufe ${this.save.o2Level} verbessert!`);
    } else if (kind === 'bat' && this.save.scrap >= 3 && this.save.fuse >= 1) {
      this.save.scrap -= 3;
      this.save.fuse -= 1;
      this.save.batLevel++;
      ok = true;
      this.showMessage(`Akku-System auf Stufe ${this.save.batLevel} verbessert!`);
    } else if (kind === 'armor' && this.save.scrap >= 4 && this.save.food >= 1) {
      this.save.scrap -= 4;
      this.save.food -= 1;
      this.save.armorLevel++;
      this.save.hp = this.getMaxHp();
      ok = true;
      this.showMessage(`Anzug-Panzerung auf Stufe ${this.save.armorLevel} verstärkt!`);
    } else if (kind === 'suit' && this.save.scrap >= 3 && this.save.fuse >= 1) {
      this.save.scrap -= 3;
      this.save.fuse -= 1;
      this.save.suitLevel++;
      ok = true;
      this.showMessage(`Sprint-Antrieb auf Stufe ${this.save.suitLevel} verbessert!`);
    } else if (kind === 'refill' && this.save.food >= 1) {
      this.save.food -= 1;
      this.save.o2 = 100;
      this.save.battery = 100;
      this.save.hp = Math.min(this.getMaxHp(), this.save.hp + 30);
      ok = true;
      this.showMessage('O₂, Akku und +30 HP aufgefüllt.');
    } else if (kind === 'medkit_buy' && this.save.food >= 2) {
      this.save.food -= 2;
      this.save.medkit++;
      ok = true;
      this.showMessage('1 Medkit hergestellt.');
    } else if (kind === 'fuse_buy' && this.save.scrap >= 4) {
      this.save.scrap -= 4;
      this.save.fuse++;
      ok = true;
      this.showMessage('1 Sicherung gebaut.');
    }

    if (ok) {
      audio.playRepair();
      persistSave(this.save);
      this.emitHud();
    } else {
      audio.playAccessDenied();
    }
    return ok;
  }

  private findNearestInteractable(): Interactable | null {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h * 0.5;
    let best: Interactable | null = null;
    let bestDist = 86;

    for (const obj of this.level.interactables) {
      if ((obj.kind === 'security_door' || obj.kind === 'exit_door') && obj.activated) continue;
      if (obj.kind === 'generator' && obj.activated) continue;
      if (obj.kind === 'water_pump' && obj.activated) continue;
      if ((obj.kind === 'valve' || obj.kind === 'breaker' || obj.kind === 'emergency_seal') && obj.activated) continue;

      const ox = obj.x + obj.w * 0.5;
      const oy = obj.y + obj.h * 0.5;
      const dist = Math.hypot(px - ox, py - oy);
      if (dist < bestDist) {
        bestDist = dist;
        best = obj;
      }
    }
    return best;
  }

  private unlockDoorEffects(door: Interactable): void {
    audio.playDoorOpen();
    this.shakeMag = Math.max(this.shakeMag, 6.5);
    // Emit pressurized steam & sparks around the heavy door frame
    for (let i = 0; i < 18; i++) {
      this.particles.push({
        x: door.x + door.w * 0.5 + (Math.random() - 0.5) * 28,
        y: door.y + door.h - Math.random() * 20,
        vx: (Math.random() - 0.5) * 120,
        vy: -40 - Math.random() * 90,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.5,
        size: 6 + Math.random() * 10,
        color: '#cbd5e1',
        alpha: 0.55,
        gravity: -25,
        kind: 'steam',
      });
    }
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: door.x + door.w * 0.5,
        y: door.y + door.h * 0.5 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 190,
        vy: -60 - Math.random() * 120,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
        size: 2.5,
        color: '#facc15',
        alpha: 1,
        gravity: 340,
        kind: 'spark',
      });
    }
  }

  private interactWith(obj: Interactable): void {
    if (obj.kind === 'terminal') {
      audio.playUiClick();
      this.clearInputs();
      this.callbacks.onOpenTerminal();
      return;
    }

    if (obj.kind === 'o2_station') {
      this.save.o2 = 100;
      this.save.battery = Math.min(100, this.save.battery + 35);
      obj.activated = true;
      audio.playO2Refill();
      this.spawnFloatingText(obj.x + 12, obj.y - 12, 'O₂ 100% / Akku +35%', '#38bdf8');
      this.showMessage('O₂-Notstation genutzt! Tank vollständig gefüllt.');
      this.emitHud();
      return;
    }

    if (obj.kind === 'generator') {
      if (this.save.fuse <= 0) {
        audio.playDoorLocked();
        this.showMessage('Generator benötigt 1 Sicherung! Suche in den Tunneln danach.');
        return;
      }
      this.save.fuse--;
      obj.activated = true;
      audio.playRepair();
      this.spawnSparks(obj.x + obj.w * 0.5, obj.y + 16, '#facc15', 14);
      this.showMessage('Notstrom-Generator läuft! Druck-Schott wird entriegelt.');
      if (obj.unlocksDoorId) {
        const door = this.level.interactables.find((i) => i.id === obj.unlocksDoorId);
        if (door && !door.activated) {
          door.activated = true;
          this.unlockDoorEffects(door);
        }
      }
      persistSave(this.save);
      this.emitHud();
      return;
    }

    if (obj.kind === 'water_pump') {
      obj.activated = true;
      audio.playRepair();
      audio.playValve();
      this.shakeMag = Math.max(this.shakeMag, 4.5);
      this.spawnFloatingText(obj.x, obj.y - 10, 'Wasser wird abgepumpt', '#22d3ee');
      this.showMessage('Haupt-Wasserpumpe aktiviert! Stromgefahr im Becken gestoppt.');
      this.emitHud();
      return;
    }

    if (obj.kind === 'valve' || obj.kind === 'breaker' || obj.kind === 'emergency_seal') {
      obj.activated = true;
      this.emergencyResolved = true;
      this.emergencyActive = false;
      this.blackoutActive = false;
      this.save.totalEmergenciesSurvived++;
      audio.setEmergency(false);
      if (obj.kind === 'breaker') audio.playPowerRestore();
      else audio.playValve();
      this.spawnFloatingText(obj.x, obj.y - 10, 'NOTFALL BEHOBEN!', '#34d399');
      this.showMessage('Notsituation unter Kontrolle! Gute Arbeit.');
      persistSave(this.save);
      this.emitHud();
      return;
    }

    if (obj.kind === 'security_door') {
      if (obj.requires === 'code' && obj.code) {
        this.clearInputs();
        audio.playKeypad('1');
        this.callbacks.onOpenPuzzle({
          doorId: obj.id,
          title: `Sicherheits-Schott (Level ${this.level.number})`,
          desc: obj.clueText || 'Gib den 3-stelligen Sicherheitscode ein.',
          targetCode: obj.code,
        });
      } else if (obj.requires === 'generator') {
        audio.playDoorLocked();
        this.showMessage('Schott stromlos! Repariere zuerst den Notstrom-Generator.');
      } else if (obj.requires === 'keycard') {
        if (this.save.keycard > 0) {
          this.save.keycard--;
          obj.activated = true;
          this.unlockDoorEffects(obj);
          this.showMessage('Keycard akzeptiert! Sicherheits-Schott öffnet sich.');
          persistSave(this.save);
          this.emitHud();
        } else {
          audio.playDoorLocked();
          this.showMessage('Du benötigst eine Sicherheits-Keycard für dieses Schott.');
        }
      }
      return;
    }

    if (obj.kind === 'exit_door' || obj.kind === 'reactor_core') {
      obj.activated = true;
      this.pendingLevelComplete = true;
      this.levelTransitionTimer = 1.05;
      audio.setEmergency(false);
      if (obj.kind === 'reactor_core') {
        audio.playPowerRestore();
        audio.playLevelComplete();
        this.showMessage('GEOTHERMIE-REAKTOR STABILISIERT! Alle Bunker gerettet!');
      } else {
        this.unlockDoorEffects(obj);
        this.showMessage(`Schleuse zu Level ${this.level.number + 1} öffnet sich...`);
      }
      this.clearInputs();
      this.emitHud();
    }
  }

  private completeLevel(): void {
    this.pendingLevelComplete = false;
    audio.playLevelComplete();
    audio.setPaused(true);

    // Track progression & award survival bonus
    if (!this.save.completedLevels.includes(this.level.number)) {
      this.save.completedLevels.push(this.level.number);
    }
    const nextNum = Math.min(TOTAL_LEVELS, this.level.number + 1);
    if (nextNum > this.save.highestUnlockedLevel) {
      this.save.highestUnlockedLevel = nextNum;
    }
    this.save.currentLevel = nextNum;
    this.save.scrap += this.level.isBoss ? 3 : 1;
    if (this.level.isCritical) this.save.food += 1;

    // Slight recovery between levels
    this.save.o2 = Math.min(100, this.save.o2 + 25);
    this.save.battery = Math.min(100, this.save.battery + 25);
    this.save.hp = Math.min(this.getMaxHp(), this.save.hp + 15);
    persistSave(this.save);

    this.screen = 'level_complete';
    this.emitHud();
  }

  private triggerGameOver(reason: string): void {
    this.gameOverReason = reason;
    this.save.totalDeaths++;
    this.screen = 'game_over';
    audio.setEmergency(false);
    audio.setCritical(false);
    audio.playGameOver();
    audio.setPaused(true);
    this.clearInputs();
    persistSave(this.save);
    this.emitHud();
  }

  private showMessage(text: string): void {
    this.message = text;
    this.messageTimer = 3.2;
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({ x, y, vy: -42, text, color, life: 0, maxLife: 1.25 });
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 200,
        vy: -50 - Math.random() * 140,
        life: 0,
        maxLife: 0.3 + Math.random() * 0.25,
        size: 2.2 + Math.random() * 1.5,
        color,
        alpha: 1,
        gravity: 380,
        kind: 'spark',
      });
    }
  }

  private applyDamage(amount: number, reason: string, knockDir = 0): void {
    if (this.player.invulnTimer > 0 || this.pendingLevelComplete) return;
    const mitigated = Math.max(2, Math.round(amount * (1 - (this.save.armorLevel - 1) * 0.08)));
    this.save.hp = Math.max(0, this.save.hp - mitigated);
    this.player.invulnTimer = 0.85;
    this.hitsTaken++;
    this.damageFlash = 0.7;
    this.shakeMag = Math.max(this.shakeMag, 9);
    this.hitstopTimer = 0.045;
    if (knockDir !== 0) {
      this.player.vx = knockDir * 4.8;
      this.player.vy = -5.5;
    }
    audio.playDamage();
    this.spawnFloatingText(this.player.x, this.player.y - 12, `-${mitigated} HP`, '#f87171');
    this.spawnSparks(this.player.x + this.player.w * 0.5, this.player.y + 20, '#ef4444', 10);

    if (this.save.hp <= 0) {
      this.triggerGameOver(reason);
    }
  }

  // ========== MAIN UPDATE LOOP ==========
  private update(dt: number): void {
    this.worldTime += dt;

    // Gentle dust drift & door animations even on title screen
    this.updateDustMotes(dt);

    if (this.screen === 'menu' || this.screen === 'level_select' || this.screen === 'exited') {
      // Slow cinematic panning camera on background
      const maxCam = Math.max(0, this.level.worldWidth - this.viewW / this.getZoom());
      this.camX = maxCam * 0.18 + Math.sin(this.worldTime * 0.18) * Math.min(260, maxCam * 0.18);
      this.camY = 0;
      this.updateAmbientParticles(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.screen !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.message = null;
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    if (this.shakeMag > 0) this.shakeMag = Math.max(0, this.shakeMag - dt * 22);

    // Door animations
    for (const obj of this.level.interactables) {
      if ((obj.kind === 'security_door' || obj.kind === 'exit_door') && obj.activated && obj.openProgress < 1) {
        obj.openProgress = Math.min(1, obj.openProgress + dt * 1.15);
      }
    }

    if (this.pendingLevelComplete) {
      this.levelTransitionTimer -= dt;
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      if (this.levelTransitionTimer <= 0) {
        this.completeLevel();
      }
      return;
    }

    const scale = dt * 60;
    this.elapsedSeconds += dt;

    // Timers
    if (this.levelTimer !== null) {
      this.levelTimer -= dt;
      if (this.levelTimer <= 0) {
        this.levelTimer = 0;
        this.triggerGameOver('Zeit abgelaufen! Der Reaktor ist überhitzt.');
        return;
      }
    }

    // Trigger dynamic emergency when player progresses deep enough
    if (this.level.hasEmergency && !this.emergencyActive && !this.emergencyResolved) {
      if (this.player.x >= this.level.emergencyTriggerX) {
        this.emergencyActive = true;
        audio.setEmergency(true);
        if (this.level.emergencyType === 'blackout') {
          this.blackoutActive = true;
          this.blackoutFlicker = 0.6;
          audio.playBlackout();
        } else {
          this.shakeMag = Math.max(this.shakeMag, 6);
        }
        this.showMessage(`NOTFALL: ${this.level.emergencyLabel}`);
      }
    }

    // Active emergency continuous effects
    if (this.emergencyActive && !this.emergencyResolved) {
      if (this.level.emergencyType === 'decompression') {
        // Wind pull toward exit + streaking air particles
        this.player.x += 0.55 * scale;
        if (Math.random() < 0.45) {
          this.particles.push({
            x: this.camX - 20,
            y: PHYSICS.CEILING_Y + Math.random() * (PHYSICS.FLOOR_Y - PHYSICS.CEILING_Y),
            vx: 420 + Math.random() * 200,
            vy: (Math.random() - 0.5) * 30,
            life: 0,
            maxLife: 0.9,
            size: 1.5,
            color: '#bae6fd',
            alpha: 0.45,
            gravity: 0,
            kind: 'dust',
          });
        }
      } else if (this.level.emergencyType === 'collapse') {
        this.collapseTremorTimer -= dt;
        if (this.collapseTremorTimer <= 0) {
          this.collapseTremorTimer = 2.6 + Math.random() * 2.2;
          this.shakeMag = Math.max(this.shakeMag, 7.5);
          audio.playDebrisWarning();
          for (let i = 0; i < 8; i++) {
            this.particles.push({
              x: this.player.x + (Math.random() - 0.5) * 520,
              y: PHYSICS.CEILING_Y + 4,
              vx: (Math.random() - 0.5) * 35,
              vy: 40 + Math.random() * 80,
              life: 0,
              maxLife: 0.9,
              size: 3 + Math.random() * 4,
              color: '#94a3b8',
              alpha: 0.9,
              gravity: 340,
              kind: 'debris',
            });
          }
        }
      } else if (this.level.emergencyType === 'overheat' && Math.random() < 0.35) {
        this.particles.push({
          x: this.camX + Math.random() * (this.viewW / this.getZoom()),
          y: PHYSICS.FLOOR_Y - 2,
          vx: (Math.random() - 0.5) * 30,
          vy: -40 - Math.random() * 80,
          life: 0,
          maxLife: 1.1,
          size: 2 + Math.random() * 2,
          color: Math.random() < 0.5 ? '#f97316' : '#facc15',
          alpha: 0.85,
          gravity: -15,
          kind: 'ember',
        });
      }
      if (this.blackoutFlicker > 0) this.blackoutFlicker = Math.max(0, this.blackoutFlicker - dt);
    }

    // Player horizontal movement + ice + water + sprint
    const suitBonus = 1 + (this.save.suitLevel - 1) * 0.08;
    const isSprinting = this.input.sprint && this.player.stamina > 6 && (this.input.left || this.input.right);
    const speedFactor = (this.player.inWater ? 0.68 : 1.0) * (isSprinting ? PHYSICS.SPRINT_MULT : 1.0) * suitBonus;
    const maxSpeed = PHYSICS.BASE_SPEED * speedFactor;

    const accel = this.player.onIce ? 0.22 : 0.72;
    const friction = this.player.onIce ? 0.955 : 0.78;

    if (this.input.left) {
      this.player.vx = Math.max(-maxSpeed, this.player.vx - accel * scale);
      this.player.facing = -1;
    } else if (this.input.right) {
      this.player.vx = Math.min(maxSpeed, this.player.vx + accel * scale);
      this.player.facing = 1;
    } else {
      this.player.vx *= Math.pow(friction, scale);
      if (Math.abs(this.player.vx) < 0.05) this.player.vx = 0;
    }

    if (isSprinting) {
      this.player.stamina = Math.max(0, this.player.stamina - dt * 28);
    } else {
      this.player.stamina = Math.min(100, this.player.stamina + dt * 18);
    }

    // Coyote time & jump buffer
    if (this.player.grounded) {
      this.player.coyoteTimer = PHYSICS.COYOTE_TIME;
    } else {
      this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
    }
    if (this.player.jumpBufferTimer > 0) {
      this.player.jumpBufferTimer = Math.max(0, this.player.jumpBufferTimer - dt);
    }
    if (this.player.jumpBufferTimer > 0 && this.player.coyoteTimer > 0) {
      this.player.vy = PHYSICS.JUMP_POWER * (this.player.inWater ? 0.84 : 1);
      this.player.grounded = false;
      this.player.coyoteTimer = 0;
      this.player.jumpBufferTimer = 0;
      this.player.squashX = 0.78;
      this.player.squashY = 1.24;
      audio.playJump();
    }

    // Variable jump height (short hop when releasing early)
    if (!this.input.jumpHeld && this.player.vy < -4.2) {
      this.player.vy += 0.38 * scale;
    }

    // Gravity
    this.player.prevVy = this.player.vy;
    this.player.vy = Math.min(15, this.player.vy + PHYSICS.GRAVITY * scale);

    // Move & collide X
    this.player.x += this.player.vx * scale;
    this.resolveCollisions(true);

    // Move & collide Y
    const wasGrounded = this.player.grounded;
    this.player.y += this.player.vy * scale;
    this.player.grounded = false;
    this.player.onIce = false;
    this.resolveCollisions(false);

    // Landing feedback
    if (!wasGrounded && this.player.grounded && this.player.prevVy > 2.5) {
      const intensity = Math.min(1.4, this.player.prevVy / 9.5);
      this.player.squashX = 1.22;
      this.player.squashY = 0.8;
      audio.playLand(intensity);
      if (intensity > 0.9) this.shakeMag = Math.max(this.shakeMag, 2.5);
      for (let i = 0; i < 4; i++) {
        this.particles.push({
          x: this.player.x + this.player.w * 0.5 + (Math.random() - 0.5) * 16,
          y: this.player.y + this.player.h,
          vx: (Math.random() - 0.5) * 90,
          vy: -15 - Math.random() * 30,
          life: 0,
          maxLife: 0.35,
          size: 3,
          color: '#94a3b8',
          alpha: 0.65,
          gravity: 100,
          kind: 'dust',
        });
      }
    }

    // Squash & stretch relax
    this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 14);
    this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 14);

    // Footsteps & walk animation
    if (this.player.grounded && Math.abs(this.player.vx) > 0.5) {
      const stepRate = isSprinting ? 0.22 : 0.34;
      this.player.walkCycle += dt * (isSprinting ? 14 : 9.5);
      this.player.stepTimer -= dt;
      if (this.player.stepTimer <= 0) {
        this.player.stepTimer = stepRate;
        const surf = this.player.inWater ? 'water' : this.player.onIce ? 'ice' : this.level.sector.surface;
        audio.playFootstep(surf);
      }
    } else {
      this.player.stepTimer = 0.08;
    }

    if (this.player.invulnTimer > 0) this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);

    // Update hazards & check collisions
    this.updateHazards(dt);
    this.updateDrones(dt);
    this.updateLoot();
    this.updateAmbientParticles(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Survival resources: O2 & Battery
    const diffDrain = this.save.difficulty === 'extreme' ? 1.4 : this.save.difficulty === 'hard' ? 1.18 : 1.0;
    const o2LeakMult = this.emergencyActive && this.level.emergencyType === 'o2_leak' ? 2.3 : 1.0;
    const waterMult = this.player.inWater ? 1.65 : 1.0;
    const gasMult = this.player.inGas ? 2.8 : 1.0;
    const o2SafeZone = this.player.x < 190;

    if (o2SafeZone) {
      this.save.o2 = Math.min(100, this.save.o2 + dt * 14);
    } else {
      const o2Drain = ((0.65 * diffDrain * o2LeakMult * waterMult * gasMult) / (1 + (this.save.o2Level - 1) * 0.24));
      this.save.o2 = Math.max(0, this.save.o2 - dt * o2Drain);
    }

    if (this.player.flashlight) {
      const batDrain = (1.15 * diffDrain) / (1 + (this.save.batLevel - 1) * 0.26);
      this.save.battery = Math.max(0, this.save.battery - dt * batDrain);
      if (this.save.battery <= 0) {
        this.player.flashlight = false;
        audio.playFlashlight(false);
        this.showMessage('Batterie erschöpft! Taschenlampe ausgegangen.');
      }
    }

    if (this.save.o2 <= 0) {
      this.applyDamage(12 * dt * 8, 'Erstickt! Dein Sauerstoff ist vollständig aufgebraucht.');
      this.save.o2 = 0;
    }

    // Critical heartbeat warning when HP <= 30 or O2 <= 22
    const critical = this.save.hp <= 30 || this.save.o2 <= 22;
    if (critical !== this.lastHeartbeatCheck) {
      this.lastHeartbeatCheck = critical;
      audio.setCritical(critical);
    }

    // Near interactable prompt
    const nearObj = this.findNearestInteractable();
    if (nearObj) {
      let extra = '';
      if (nearObj.kind === 'generator') extra = this.save.fuse > 0 ? ' [E]' : ' (Sicherung fehlt)';
      else if (nearObj.kind === 'security_door' && nearObj.requires === 'keycard') {
        extra = this.save.keycard > 0 ? ' [E]' : ' (Keycard fehlt)';
      } else {
        extra = ' [E]';
      }
      this.nearPrompt = `${nearObj.label}${extra}`;
    } else {
      this.nearPrompt = null;
    }

    // Smooth camera follow
    const zoom = this.getZoom();
    const visibleW = this.viewW / zoom;
    const lookAhead = this.player.facing * Math.min(90, visibleW * 0.1);
    const targetCamX = Math.max(0, Math.min(Math.max(0, this.level.worldWidth - visibleW), this.player.x + lookAhead - visibleW * 0.38));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 6.5);
    this.camY = 0;

    // Auto-save every 8s
    this.saveTimer += dt;
    if (this.saveTimer >= 8) {
      this.saveTimer = 0;
      persistSave(this.save);
    }

    // Push HUD snapshot ~12fps
    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private resolveCollisions(horizontal: boolean): void {
    const solids: Array<{ x: number; y: number; w: number; h: number; slippery?: boolean }> = [...this.level.platforms];

    // Closed doors act as solid walls
    for (const obj of this.level.interactables) {
      if ((obj.kind === 'security_door' || obj.kind === 'exit_door') && obj.openProgress < 0.72) {
        const closedH = obj.h * (1 - obj.openProgress);
        solids.push({ x: obj.x, y: obj.y, w: obj.w, h: closedH });
      }
    }

    for (const p of solids) {
      if (
        this.player.x < p.x + p.w &&
        this.player.x + this.player.w > p.x &&
        this.player.y < p.y + p.h &&
        this.player.y + this.player.h > p.y
      ) {
        if (horizontal) {
          if (this.player.vx > 0) this.player.x = p.x - this.player.w;
          else if (this.player.vx < 0) this.player.x = p.x + p.w;
          this.player.vx = 0;
        } else {
          if (this.player.vy > 0) {
            this.player.y = p.y - this.player.h;
            this.player.vy = 0;
            this.player.grounded = true;
            if (p.slippery) this.player.onIce = true;
          } else if (this.player.vy < 0) {
            this.player.y = p.y + p.h;
            this.player.vy = 0;
          }
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    this.player.inWater = false;
    this.player.inGas = false;

    const px = this.player.x;
    const py = this.player.y;
    const pw = this.player.w;
    const ph = this.player.h;

    for (const h of this.level.hazards) {
      // Check if disabled by pump/breaker
      if (h.disabledBy) {
        const ctrl = this.level.interactables.find((i) => i.id === h.disabledBy);
        if (ctrl && ctrl.activated) {
          h.active = false;
          h.warning = false;
          continue;
        }
      }

      if (h.kind === 'water') {
        h.active = true;
        if (px < h.x + h.w && px + pw > h.x && py + ph > h.y) {
          this.player.inWater = true;
        }
        continue;
      }

      const cycleT = ((this.worldTime + h.phase) % h.period) / h.period;
      const wasActive = !!h.active;

      if (h.kind === 'debris_zone') {
        if (cycleT > 0.55 && cycleT < 0.72) {
          h.warning = true;
          if (!h.debrisWarned) {
            h.debrisWarned = true;
            h.debrisY = PHYSICS.CEILING_Y + 4;
            h.debrisVy = 0;
            h.debrisFalling = false;
            if (Math.abs(px - h.x) < 420) {
              audio.playDebrisWarning();
            }
          }
          // Falling dust warning
          if (Math.random() < 0.45) {
            this.particles.push({
              x: h.x + Math.random() * h.w,
              y: PHYSICS.CEILING_Y + 4,
              vx: (Math.random() - 0.5) * 18,
              vy: 45 + Math.random() * 60,
              life: 0,
              maxLife: 0.7,
              size: 2.5,
              color: '#94a3b8',
              alpha: 0.7,
              gravity: 220,
              kind: 'dust',
            });
          }
        } else if (cycleT >= 0.72) {
          h.warning = false;
          if (!h.debrisFalling) {
            h.debrisFalling = true;
            h.debrisVy = 60;
          }
          h.debrisVy = (h.debrisVy ?? 60) + 980 * dt;
          h.debrisY = (h.debrisY ?? PHYSICS.CEILING_Y) + h.debrisVy * dt;

          // Impact floor
          if (h.debrisY >= PHYSICS.FLOOR_Y - 26) {
            h.debrisY = PHYSICS.FLOOR_Y - 26;
            if (h.debrisVy > 100) {
              h.debrisVy = 0;
              if (Math.abs(px - h.x) < 480) {
                audio.playDebrisCrash();
                this.shakeMag = Math.max(this.shakeMag, 4.5);
              }
              for (let k = 0; k < 8; k++) {
                this.particles.push({
                  x: h.x + h.w * 0.5 + (Math.random() - 0.5) * 24,
                  y: PHYSICS.FLOOR_Y - 4,
                  vx: (Math.random() - 0.5) * 140,
                  vy: -40 - Math.random() * 90,
                  life: 0,
                  maxLife: 0.5,
                  size: 3.5,
                  color: '#64748b',
                  alpha: 0.85,
                  gravity: 340,
                  kind: 'debris',
                });
              }
            }
          } else {
            // Check player hit while rock falls
            if (px < h.x + h.w - 6 && px + pw > h.x + 6 && py < h.debrisY + 26 && py + ph > h.debrisY) {
              this.applyDamage(h.damage, 'Von herabstürzenden Trümmern getroffen!');
            }
          }
        } else {
          h.warning = false;
          h.debrisWarned = false;
          h.debrisFalling = false;
        }
        continue;
      }

      const activeEnd = h.activeRatio;
      const warnStart = Math.max(0.75, 1 - 0.16);
      h.active = cycleT < activeEnd;
      h.warning = !h.active && cycleT >= warnStart;

      // Audio cues near player
      if (!wasActive && h.active && Math.abs(px - h.x) < 380) {
        if (h.kind === 'steam') audio.playSteamHiss();
        else if (h.kind === 'electric') audio.playElectricZap();
      }

      if (h.active) {
        if (h.kind === 'steam' && Math.random() < 0.7) {
          this.particles.push({
            x: h.x + 6 + Math.random() * (h.w - 12),
            y: PHYSICS.FLOOR_Y - 4,
            vx: (Math.random() - 0.5) * 26,
            vy: -180 - Math.random() * 90,
            life: 0,
            maxLife: 0.45,
            size: 6 + Math.random() * 8,
            color: '#e2e8f0',
            alpha: 0.48,
            gravity: -60,
            kind: 'steam',
          });
        } else if (h.kind === 'electric' && Math.random() < 0.45) {
          this.particles.push({
            x: h.x + Math.random() * h.w,
            y: PHYSICS.FLOOR_Y - 4,
            vx: (Math.random() - 0.5) * 140,
            vy: -40 - Math.random() * 80,
            life: 0,
            maxLife: 0.24,
            size: 2,
            color: '#7dd3fc',
            alpha: 1,
            gravity: 240,
            kind: 'spark',
          });
        } else if (h.kind === 'gas' && Math.random() < 0.35) {
          this.particles.push({
            x: h.x + Math.random() * h.w,
            y: h.y + h.h - Math.random() * 20,
            vx: (Math.random() - 0.5) * 24,
            vy: -20 - Math.random() * 30,
            life: 0,
            maxLife: 1.0,
            size: 12 + Math.random() * 14,
            color: this.level.sector.id === 4 ? '#67e8f9' : '#84cc16',
            alpha: 0.16,
            gravity: -10,
            kind: 'gas',
          });
        }

        // Player overlap check
        if (px < h.x + h.w && px + pw > h.x && py < h.y + h.h && py + ph > h.y) {
          if (h.kind === 'steam') {
            this.applyDamage(h.damage, 'Schwer verbrüht durch defektes Dampfrohr!', px < h.x + h.w * 0.5 ? -1 : 1);
          } else if (h.kind === 'electric') {
            const mult = this.player.inWater ? 1.5 : 1.0;
            this.applyDamage(Math.round(h.damage * mult), 'Tödlicher Stromschlag durch Hochspannungskabel!', -this.player.facing);
          } else if (h.kind === 'gas') {
            this.player.inGas = true;
            if (Math.random() < 0.08) {
              this.applyDamage(h.damage, this.level.sector.id === 4 ? 'Erfroren im Cryo-Frostgas!' : 'Vergiftet durch toxisches Leck!');
            }
          }
        }
      }
    }
  }

  private updateDrones(dt: number): void {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h * 0.5;

    for (const d of this.level.drones) {
      d.bobPhase += dt * 3.2;
      d.cooldown = Math.max(0, d.cooldown - dt);

      // Patrol
      d.x += d.dir * d.speed * dt * 60;
      if (d.x <= d.patrolMinX) {
        d.x = d.patrolMinX;
        d.dir = 1;
      } else if (d.x >= d.patrolMaxX) {
        d.x = d.patrolMaxX;
        d.dir = -1;
      }

      const dy = d.homeY + Math.sin(d.bobPhase) * 9;
      d.y = dy;

      // Detection cone: shorter if player's flashlight is OFF (stealth reward!)
      const effectiveRange = this.player.flashlight ? d.visionRange : d.visionRange * 0.58;
      const dxToP = px - d.x;
      const dyToP = py - d.y;
      const inFront = d.dir === 1 ? dxToP > -18 : dxToP < 18;
      const dist = Math.hypot(dxToP, dyToP);
      const seesPlayer = inFront && dist < effectiveRange && dyToP > -20 && dyToP < 195;

      const prevAlert = d.alertLevel;
      if (seesPlayer) {
        d.alertLevel = Math.min(1, d.alertLevel + dt * (this.player.flashlight ? 1.85 : 1.05));
        if (prevAlert < 0.35 && d.alertLevel >= 0.35) {
          audio.playDroneAlert();
        }
      } else {
        d.alertLevel = Math.max(0, d.alertLevel - dt * 0.8);
      }

      if (d.alertLevel >= 1 && d.cooldown <= 0 && seesPlayer) {
        d.cooldown = 1.4;
        audio.playElectricZap();
        this.applyDamage(16, 'Von einer Sicherheitsdrohne ausgeschaltet!', Math.sign(dxToP) || 1);
      }
    }
  }

  private updateLoot(): void {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h * 0.5;

    for (const item of this.level.loot) {
      if (item.collected) continue;
      if (Math.hypot(px - item.x, py - item.y) < 36) {
        item.collected = true;
        audio.playLoot(item.type);

        if (item.type === 'o2can') {
          this.save.o2 = Math.min(100, this.save.o2 + 40);
          this.spawnFloatingText(item.x, item.y - 10, '+40% O₂', '#38bdf8');
        } else if (item.type === 'medkit') {
          this.save.medkit++;
          this.spawnFloatingText(item.x, item.y - 10, '+1 Medkit', '#34d399');
        } else if (item.type === 'scrap') {
          this.save.scrap++;
          this.spawnFloatingText(item.x, item.y - 10, '+1 Schrott', '#cbd5e1');
        } else if (item.type === 'food') {
          this.save.food++;
          this.spawnFloatingText(item.x, item.y - 10, '+1 Konserve', '#fb923c');
        } else if (item.type === 'fuse') {
          this.save.fuse++;
          this.spawnFloatingText(item.x, item.y - 10, '+1 Sicherung', '#facc15');
        } else if (item.type === 'keycard') {
          this.save.keycard++;
          this.spawnFloatingText(item.x, item.y - 10, '+1 Keycard!', '#a78bfa');
        }

        this.showMessage(`Eingesammelt: ${LOOT_NAMES[item.type]}`);
        persistSave(this.save);
        this.emitHud();
      }
    }
  }

  private updateDustMotes(dt: number): void {
    for (const m of this.dustMotes) {
      m.x += Math.sin(this.worldTime * 0.6 + m.p) * m.s * dt * 0.5;
      m.y += Math.cos(this.worldTime * 0.5 + m.p) * m.s * dt * 0.35;
      if (m.y > PHYSICS.FLOOR_Y) m.y = PHYSICS.CEILING_Y + 6;
      if (m.y < PHYSICS.CEILING_Y) m.y = PHYSICS.FLOOR_Y - 6;
    }
  }

  private updateAmbientParticles(dt: number): void {
    // Occasional water/frost drips
    if (Math.random() < dt * 2.5 && this.level.dripPoints.length > 0) {
      const dx = this.level.dripPoints[Math.floor(Math.random() * this.level.dripPoints.length)];
      this.particles.push({
        x: dx + (Math.random() - 0.5) * 18,
        y: PHYSICS.CEILING_Y + 2,
        vx: 0,
        vy: 15,
        life: 0,
        maxLife: 1.5,
        size: 2.2,
        color: this.level.sector.id === 6 ? '#fb923c' : '#7dd3fc',
        alpha: 0.7,
        gravity: 340,
        kind: 'water',
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life += dt;
      t.y += t.vy * dt;
      if (t.life >= t.maxLife) this.floatingTexts.splice(i, 1);
    }
  }

  private emitHud(): void {
    const lootCollected = this.level.loot.filter((l) => l.collected).length;
    const progressRatio = Math.max(0, Math.min(1, (this.player.x - this.level.spawnX) / Math.max(1, this.level.worldWidth - 320)));

    this.callbacks.onHudUpdate(
      {
        screen: this.screen,
        levelNumber: this.level.number,
        totalLevels: TOTAL_LEVELS,
        levelName: this.level.name,
        sectorId: this.level.sector.id,
        sectorName: this.level.sector.shortName,
        sectorAccent: this.level.sector.accent,
        isCritical: this.level.isCritical,
        isBoss: this.level.isBoss,
        hp: Math.round(this.save.hp),
        maxHp: this.getMaxHp(),
        o2: Math.round(this.save.o2),
        battery: Math.round(this.save.battery),
        stamina: Math.round(this.player.stamina),
        flashlight: this.player.flashlight,
        scrap: this.save.scrap,
        food: this.save.food,
        fuse: this.save.fuse,
        medkit: this.save.medkit,
        keycard: this.save.keycard,
        o2Level: this.save.o2Level,
        batLevel: this.save.batLevel,
        armorLevel: this.save.armorLevel,
        suitLevel: this.save.suitLevel,
        emergencyActive: this.emergencyActive,
        emergencyType: this.level.emergencyType,
        emergencyLabel: this.level.emergencyLabel,
        emergencyTimer: this.emergencyTimer,
        emergencyResolved: this.emergencyResolved,
        levelTimer: this.levelTimer,
        blackoutActive: this.blackoutActive,
        objectiveHint: this.level.objectiveHint,
        message: this.message,
        nearPrompt: this.nearPrompt,
        progressRatio,
        lootCollected,
        lootTotal: this.level.loot.length,
        elapsedSeconds: Math.round(this.elapsedSeconds),
        hitsTaken: this.hitsTaken,
        gameOverReason: this.gameOverReason,
      },
      { ...this.save }
    );
  }

  // ========== ATMOSPHERIC RENDERER ==========
  private render(): void {
    const ctx = this.ctx;
    const zoom = this.getZoom();
    const w = this.viewW;
    const h = this.viewH;
    const sector = this.level.sector;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, sector.bgTop);
    bgGrad.addColorStop(1, sector.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Vertically center the bunker corridor in viewport
    const corridorH = 540;
    const offsetY = (h - corridorH * zoom) * 0.5;
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    ctx.save();
    ctx.translate(shakeX, offsetY + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.camX, -this.camY);

    // Distant parallax ribs & pipes
    const visLeft = this.camX - 100;
    const visRight = this.camX + w / zoom + 100;

    // Industrial back wall panels
    for (let x = Math.floor(visLeft / 180) * 180; x < visRight; x += 180) {
      if (x < 40 || x > this.level.worldWidth - 40) continue;
      ctx.fillStyle = sector.wallColor;
      ctx.fillRect(x, PHYSICS.CEILING_Y, 174, PHYSICS.FLOOR_Y - PHYSICS.CEILING_Y);
      // Rivet line
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x + 12, PHYSICS.CEILING_Y + 40, 150, 2);
      ctx.fillRect(x + 12, PHYSICS.FLOOR_Y - 56, 150, 2);
    }

    // Horizontal overhead conduit pipes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(40, PHYSICS.CEILING_Y + 14, this.level.worldWidth - 80, 12);
    ctx.fillStyle = sector.pillarColor;
    ctx.fillRect(40, PHYSICS.CEILING_Y + 16, this.level.worldWidth - 80, 4);

    // Spinning ventilation fans
    for (const fx of this.level.fanPoints) {
      if (fx < visLeft - 60 || fx > visRight + 60) continue;
      const fy = 148;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.rotate(this.worldTime * (this.blackoutActive ? 0.35 : 2.8));
      ctx.fillStyle = '#475569';
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(-4, 2, 8, 22);
      }
      ctx.restore();
    }

    // Vertical structural pillars + overhead lamps
    for (const lx of this.level.lights) {
      if (lx < visLeft - 80 || lx > visRight + 80) continue;
      ctx.fillStyle = sector.pillarColor;
      ctx.fillRect(lx - 14, PHYSICS.CEILING_Y, 28, PHYSICS.FLOOR_Y - PHYSICS.CEILING_Y);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(lx + 10, PHYSICS.CEILING_Y, 4, PHYSICS.FLOOR_Y - PHYSICS.CEILING_Y);

      const lightOn = !this.blackoutActive || (this.blackoutFlicker > 0 && Math.random() < 0.35);
      const emergencyBlink = this.emergencyActive && Math.sin(this.worldTime * 8 + lx * 0.01) > 0;

      // Lamp fixture
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(lx - 22, PHYSICS.CEILING_Y, 44, 9);
      ctx.fillStyle = emergencyBlink ? '#ef4444' : lightOn ? (this.level.isBoss ? '#fb923c' : sector.accent) : '#334155';
      ctx.fillRect(lx - 16, PHYSICS.CEILING_Y + 6, 32, 4);

      if (lightOn || emergencyBlink) {
        const cone = ctx.createRadialGradient(lx, PHYSICS.CEILING_Y + 12, 8, lx, PHYSICS.CEILING_Y + 160, 175);
        const col = emergencyBlink ? 'rgba(239,68,68,0.16)' : this.level.sector.id === 6 ? 'rgba(249,115,22,0.14)' : 'rgba(56,189,248,0.11)';
        cone.addColorStop(0, col);
        cone.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lx - 20, PHYSICS.CEILING_Y + 10);
        ctx.lineTo(lx - 130, PHYSICS.FLOOR_Y);
        ctx.lineTo(lx + 130, PHYSICS.FLOOR_Y);
        ctx.lineTo(lx + 20, PHYSICS.CEILING_Y + 10);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Sector signage painted on back wall
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(240, 108, 290, 44);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(240, 108, 290, 44);
    ctx.fillStyle = sector.accent;
    ctx.font = 'bold 13px "Barlow Condensed", sans-serif';
    ctx.fillText(`LEVEL ${String(this.level.number).padStart(3, '0')} · ${sector.shortName.toUpperCase()}`, 254, 127);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 12px "Manrope", sans-serif';
    ctx.fillText(this.level.name, 254, 144);

    // Diegetic wall clues for code doors
    for (const clue of this.level.clues) {
      ctx.fillStyle = '#0d141f';
      ctx.fillRect(clue.x - 24, clue.y - 26, 48, 54);
      ctx.strokeStyle = clue.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(clue.x - 24, clue.y - 26, 48, 54);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`POS ${clue.index}`, clue.x, clue.y - 10);
      ctx.fillStyle = clue.color;
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.fillText(clue.digit, clue.x, clue.y + 18);
      ctx.textAlign = 'left';
    }

    // Sub-floor magma glow for Sector 6
    if (sector.id === 6) {
      const magmaGrad = ctx.createLinearGradient(0, PHYSICS.FLOOR_Y, 0, PHYSICS.FLOOR_Y + 90);
      magmaGrad.addColorStop(0, 'rgba(239,68,68,0.45)');
      magmaGrad.addColorStop(1, 'rgba(127,29,29,0.95)');
      ctx.fillStyle = magmaGrad;
      ctx.fillRect(visLeft, PHYSICS.FLOOR_Y + 4, visRight - visLeft, 180);
    }

    // Platforms
    for (const p of this.level.platforms) {
      if (p.x + p.w < visLeft || p.x > visRight) continue;
      if (p.style === 'ice') ctx.fillStyle = '#3b6480';
      else if (p.style === 'metro') ctx.fillStyle = '#2d3f54';
      else if (p.style === 'lab') ctx.fillStyle = '#3a4258';
      else if (p.style === 'grate') ctx.fillStyle = '#4a3238';
      else ctx.fillStyle = sector.platformColor;

      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Top highlight strip
      ctx.fillStyle = p.slippery ? '#bae6fd' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(p.x, p.y, p.w, 3);

      // Hazard diagonal stripe on floor edges of boss levels
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }

    // Hazards (background layer: water, gas, electric base, vents)
    this.renderHazards(ctx, visLeft, visRight);

    // Interactables & animated sliding bulkhead doors
    this.renderInteractables(ctx, visLeft, visRight);

    // Loot items
    this.renderLoot(ctx, visLeft, visRight);

    // Patrolling drones + searchlight cones
    this.renderDrones(ctx, visLeft, visRight);

    // Player character
    this.renderPlayer(ctx);

    // Dust motes & active particles
    for (const m of this.dustMotes) {
      const worldX = this.camX + m.x;
      ctx.fillStyle = 'rgba(226,232,240,0.16)';
      ctx.beginPath();
      ctx.arc(worldX, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, p.alpha * (1 - t));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'steam' || p.kind === 'gas' ? 1 + t * 0.8 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating feedback numbers
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const a = 1 - ft.life / ft.maxLife;
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Diegetic interaction prompt directly above object
    const nearObj = this.screen === 'playing' ? this.findNearestInteractable() : null;
    if (nearObj) {
      const cx = nearObj.x + nearObj.w * 0.5;
      const cy = nearObj.y - 20 + Math.sin(this.worldTime * 6) * 2;
      ctx.fillStyle = 'rgba(11, 15, 22, 0.92)';
      ctx.font = 'bold 12px "Manrope", sans-serif';
      const label = nearObj.label;
      const tw = ctx.measureText(label).width + 20;
      ctx.fillRect(cx - tw * 0.5, cy - 16, tw, 24);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - tw * 0.5, cy - 16, tw, 24);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy);
      ctx.textAlign = 'left';
    }

    ctx.restore(); // end world transform

    // Lighting / Darkness overlay (uses pre-allocated offscreen canvas!)
    this.renderLighting(ctx, zoom, offsetY);

    // Damage red vignette & low O2 frost vignette
    if (this.damageFlash > 0) {
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      vg.addColorStop(0, 'rgba(239,68,68,0)');
      vg.addColorStop(1, `rgba(220,38,38,${this.damageFlash * 0.62})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }

    if (this.screen === 'playing' && this.save.o2 < 30) {
      const pulse = 0.2 + 0.14 * Math.sin(this.worldTime * 6);
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      vg.addColorStop(0, 'rgba(56,189,248,0)');
      vg.addColorStop(1, `rgba(14,165,233,${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }

    if (this.screen === 'playing' && this.emergencyActive && !this.emergencyResolved) {
      const strobe = 0.08 + 0.07 * Math.sin(this.worldTime * 7);
      ctx.fillStyle = this.level.emergencyType === 'overheat' ? `rgba(249,115,22,${strobe})` : `rgba(239,68,68,${strobe})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  private renderHazards(ctx: CanvasRenderingContext2D, visLeft: number, visRight: number): void {
    for (const h of this.level.hazards) {
      if (h.x + h.w < visLeft - 40 || h.x > visRight + 40) continue;

      if (h.kind === 'water') {
        const ctrl = h.disabledBy ? this.level.interactables.find((i) => i.id === h.disabledBy) : null;
        if (ctrl && ctrl.activated) continue;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
        ctx.fillRect(h.x, h.y, h.w, h.h);
        // Shimmer surface wave
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let wx = h.x; wx <= h.x + h.w; wx += 14) {
          const wy = h.y + Math.sin(this.worldTime * 4 + wx * 0.06) * 2.5;
          if (wx === h.x) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      } else if (h.kind === 'steam') {
        // Floor nozzle pipe
        ctx.fillStyle = '#475569';
        ctx.fillRect(h.x + 4, PHYSICS.FLOOR_Y - 8, h.w - 8, 8);
        ctx.fillStyle = h.warning ? '#f59e0b' : h.active ? '#ef4444' : '#334155';
        ctx.fillRect(h.x + 10, PHYSICS.FLOOR_Y - 4, h.w - 20, 3);
        if (h.active) {
          const g = ctx.createLinearGradient(0, PHYSICS.FLOOR_Y, 0, h.y);
          g.addColorStop(0, 'rgba(241,245,249,0.72)');
          g.addColorStop(1, 'rgba(241,245,249,0)');
          ctx.fillStyle = g;
          ctx.fillRect(h.x + 2, h.y, h.w - 4, h.h);
        }
      } else if (h.kind === 'electric') {
        const ctrl = h.disabledBy ? this.level.interactables.find((i) => i.id === h.disabledBy) : null;
        const disabled = ctrl && ctrl.activated;
        // Metal cable plates
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(h.x, PHYSICS.FLOOR_Y - 5, h.w, 6);
        ctx.fillStyle = disabled ? '#334155' : h.warning ? '#facc15' : h.active ? '#38bdf8' : '#475569';
        ctx.fillRect(h.x + 4, PHYSICS.FLOOR_Y - 3, h.w - 8, 2);

        if (h.active && !disabled) {
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          const segs = 7;
          for (let s = 0; s <= segs; s++) {
            const ax = h.x + (s / segs) * h.w;
            const ay = PHYSICS.FLOOR_Y - 6 - (s === 0 || s === segs ? 0 : Math.random() * 18);
            if (s === 0) ctx.moveTo(ax, ay);
            else ctx.lineTo(ax, ay);
          }
          ctx.stroke();
        }
      } else if (h.kind === 'gas') {
        if (h.active || h.warning) {
          const col = this.level.sector.id === 4 ? 'rgba(103,232,249,0.22)' : 'rgba(132,204,22,0.2)';
          ctx.fillStyle = h.active ? col : 'rgba(148,163,184,0.08)';
          ctx.fillRect(h.x, h.y, h.w, h.h);
        }
      } else if (h.kind === 'debris_zone') {
        // Warning crack strip on ceiling
        ctx.fillStyle = h.warning ? '#f59e0b' : '#475569';
        ctx.fillRect(h.x + 6, PHYSICS.CEILING_Y - 2, h.w - 12, 5);
        if (h.debrisFalling && typeof h.debrisY === 'number') {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(h.x + 6, h.debrisY, h.w - 12, 26);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(h.x + 6, h.debrisY, h.w - 12, 26);
        }
      }
    }
  }

  private renderInteractables(ctx: CanvasRenderingContext2D, visLeft: number, visRight: number): void {
    for (const obj of this.level.interactables) {
      if (obj.x + obj.w < visLeft - 40 || obj.x > visRight + 40) continue;

      if (obj.kind === 'terminal') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(obj.x + 6, obj.y + 8, obj.w - 12, 20);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(obj.x + 10, obj.y + 13, obj.w - 22, 3);
        ctx.fillRect(obj.x + 10, obj.y + 19, obj.w - 28, 3);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
      } else if (obj.kind === 'generator') {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        ctx.fillStyle = obj.activated ? '#10b981' : '#f59e0b';
        ctx.fillRect(obj.x + 8, obj.y + 10, obj.w - 16, 14);
        ctx.strokeStyle = '#94a3b8';
        ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
      } else if (obj.kind === 'water_pump') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        ctx.fillStyle = obj.activated ? '#10b981' : '#22d3ee';
        ctx.beginPath();
        ctx.arc(obj.x + obj.w * 0.5, obj.y + 24, 14, 0, Math.PI * 2);
        ctx.fill();
      } else if (obj.kind === 'o2_station') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        ctx.fillStyle = obj.activated ? '#334155' : '#38bdf8';
        ctx.fillRect(obj.x + 7, obj.y + 8, obj.w - 14, obj.h - 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('O₂', obj.x + obj.w * 0.5, obj.y + 30);
        ctx.textAlign = 'left';
      } else if (obj.kind === 'valve' || obj.kind === 'breaker' || obj.kind === 'emergency_seal') {
        const pulse = !obj.activated && Math.sin(this.worldTime * 8) > 0;
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        ctx.fillStyle = obj.activated ? '#10b981' : pulse ? '#ef4444' : '#f59e0b';
        ctx.fillRect(obj.x + 6, obj.y + 8, obj.w - 12, obj.h - 16);
        ctx.strokeStyle = '#f8fafc';
        ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
      } else if (obj.kind === 'security_door' || obj.kind === 'exit_door') {
        // Doorframe back recess (glows green when open!)
        const isExit = obj.kind === 'exit_door';
        ctx.fillStyle = obj.activated ? (isExit ? '#064e3b' : '#0f2940') : '#0b0f16';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);

        // Sliding steel bulkhead panel moving UPWARD as openProgress goes 0 -> 1
        const panelH = obj.h * (1 - obj.openProgress);
        if (panelH > 2) {
          ctx.fillStyle = isExit ? '#1e3a4c' : '#334155';
          ctx.fillRect(obj.x, obj.y, obj.w, panelH);
          // Industrial warning chevron bar at bottom of bulkhead
          ctx.fillStyle = obj.activated ? '#10b981' : isExit ? '#38bdf8' : '#ef4444';
          ctx.fillRect(obj.x + 2, obj.y + panelH - 12, obj.w - 4, 8);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(obj.x, obj.y, obj.w, panelH);
        }

        // Beacon lamp above door
        ctx.fillStyle = obj.activated ? '#10b981' : isExit ? '#38bdf8' : '#ef4444';
        ctx.fillRect(obj.x + obj.w * 0.5 - 8, obj.y - 10, 16, 6);
      } else if (obj.kind === 'reactor_core') {
        const glow = ctx.createRadialGradient(obj.x + obj.w * 0.5, obj.y + obj.h * 0.5, 8, obj.x + obj.w * 0.5, obj.y + obj.h * 0.5, 90);
        glow.addColorStop(0, obj.activated ? 'rgba(52,211,153,0.75)' : 'rgba(249,115,22,0.7)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(obj.x + obj.w * 0.5, obj.y + obj.h * 0.5, 90, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = obj.activated ? '#10b981' : '#f97316';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2;
        ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
      }
    }
  }

  private renderLoot(ctx: CanvasRenderingContext2D, visLeft: number, visRight: number): void {
    for (const item of this.level.loot) {
      if (item.collected || item.x < visLeft - 24 || item.x > visRight + 24) continue;
      const by = item.y + Math.sin(this.worldTime * 3.5 + item.bobOffset) * 3.5;

      const color =
        item.type === 'scrap' ? '#cbd5e1'
        : item.type === 'food' ? '#fb923c'
        : item.type === 'fuse' ? '#facc15'
        : item.type === 'medkit' ? '#34d399'
        : item.type === 'keycard' ? '#a78bfa'
        : '#38bdf8';

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(item.x, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0b0f16';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const sym =
        item.type === 'scrap' ? 'S'
        : item.type === 'food' ? 'N'
        : item.type === 'fuse' ? '⚡'
        : item.type === 'medkit' ? '+'
        : item.type === 'keycard' ? 'K'
        : 'O';
      ctx.fillText(sym, item.x, by + 3.5);
      ctx.textAlign = 'left';
    }
  }

  private renderDrones(ctx: CanvasRenderingContext2D, visLeft: number, visRight: number): void {
    for (const d of this.level.drones) {
      if (d.x < visLeft - 220 || d.x > visRight + 220) continue;

      const alerted = d.alertLevel > 0.25;
      const range = this.player.flashlight ? d.visionRange : d.visionRange * 0.58;

      // Searchlight cone
      const coneGrad = ctx.createRadialGradient(d.x, d.y + 6, 8, d.x + d.dir * range * 0.55, d.y + 90, range);
      coneGrad.addColorStop(0, alerted ? 'rgba(239,68,68,0.42)' : 'rgba(245,158,11,0.28)');
      coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y + 6);
      ctx.lineTo(d.x + d.dir * range, d.y + 150);
      ctx.lineTo(d.x + d.dir * (range * 0.35), d.y + 175);
      ctx.closePath();
      ctx.fill();

      // Drone body
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(d.x - 16, d.y - 8, 32, 16);
      ctx.strokeStyle = alerted ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(d.x - 16, d.y - 8, 32, 16);

      // Scanner eye
      ctx.fillStyle = alerted ? '#ef4444' : '#facc15';
      ctx.beginPath();
      ctx.arc(d.x + d.dir * 9, d.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Top rotor shimmer
      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.fillRect(d.x - 20 + Math.sin(this.worldTime * 35) * 4, d.y - 13, 40, 3);
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    if (p.invulnTimer > 0 && Math.floor(this.worldTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const cx = p.x + p.w * 0.5;
    const bottomY = p.y + p.h;
    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(p.squashX * p.facing, p.squashY);

    // Legs with walk swing
    const legSwing = p.grounded && Math.abs(p.vx) > 0.4 ? Math.sin(p.walkCycle) * 5.5 : 0;
    ctx.fillStyle = '#334155';
    ctx.fillRect(-7 + legSwing, -16, 6, 16);
    ctx.fillRect(1 - legSwing, -16, 6, 16);

    // O2 Backpack tank with live gauge!
    ctx.fillStyle = '#475569';
    ctx.fillRect(-13, -38, 7, 20);
    const o2Ratio = Math.max(0, Math.min(1, this.save.o2 / 100));
    ctx.fillStyle = o2Ratio < 0.25 ? '#ef4444' : '#38bdf8';
    ctx.fillRect(-12, -19 - 16 * o2Ratio, 5, 16 * o2Ratio);

    // Torso suit
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-8, -38, 16, 23);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-5, -34, 10, 4);

    // Helmet & glowing visor
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, -45, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.flashlight ? '#38bdf8' : '#1e293b';
    ctx.fillRect(2, -48, 7, 5);

    // Flashlight arm
    ctx.fillStyle = '#334155';
    ctx.fillRect(4, -31, 9, 4);
    if (p.flashlight && this.save.battery > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(12, -32, 3, 5);
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private renderLighting(ctx: CanvasRenderingContext2D, zoom: number, offsetY: number): void {
    const dCtx = this.darkCtx;
    const w = this.viewW;
    const h = this.viewH;
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0 || !Number.isFinite(zoom) || zoom <= 0) {
      return;
    }

    dCtx.globalCompositeOperation = 'source-over';
    dCtx.clearRect(0, 0, w, h);

    const baseDark = this.blackoutActive ? 0.88 : this.level.sector.ambientDarkness;
    dCtx.fillStyle = `rgba(6, 10, 16, ${baseDark})`;
    dCtx.fillRect(0, 0, w, h);

    const screenPX = (this.player.x + this.player.w * 0.5 - this.camX) * zoom;
    const screenPY = (this.player.y + 18 - this.camY) * zoom + offsetY;
    if (!Number.isFinite(screenPX) || !Number.isFinite(screenPY)) {
      ctx.drawImage(this.darkCanvas, 0, 0);
      return;
    }

    dCtx.globalCompositeOperation = 'destination-out';

    // Soft ambient aura around player
    const ambR = (this.blackoutActive ? 105 : 190) * zoom;
    const ambGrad = dCtx.createRadialGradient(screenPX, screenPY, 12 * zoom, screenPX, screenPY, ambR);
    ambGrad.addColorStop(0, 'rgba(0,0,0,1)');
    ambGrad.addColorStop(1, 'rgba(0,0,0,0)');
    dCtx.fillStyle = ambGrad;
    dCtx.beginPath();
    dCtx.arc(screenPX, screenPY, ambR, 0, Math.PI * 2);
    dCtx.fill();

    // Directional flashlight beam
    if (this.player.flashlight && this.save.battery > 0 && this.screen !== 'exited') {
      const dir = this.player.facing;
      const len = 460 * zoom;
      const cone = dCtx.createRadialGradient(screenPX, screenPY, 10 * zoom, screenPX + dir * len * 0.45, screenPY, len);
      cone.addColorStop(0, 'rgba(0,0,0,1)');
      cone.addColorStop(0.7, 'rgba(0,0,0,0.88)');
      cone.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.fillStyle = cone;
      dCtx.beginPath();
      dCtx.moveTo(screenPX, screenPY - 4 * zoom);
      dCtx.lineTo(screenPX + dir * len, screenPY - 165 * zoom);
      dCtx.lineTo(screenPX + dir * len, screenPY + 165 * zoom);
      dCtx.lineTo(screenPX, screenPY + 4 * zoom);
      dCtx.closePath();
      dCtx.fill();
    }

    // Punch subtle light around exit door & reactor core so goal glows in darkness!
    for (const obj of this.level.interactables) {
      if (obj.kind === 'exit_door' || obj.kind === 'reactor_core' || obj.kind === 'terminal') {
        const sx = (obj.x + obj.w * 0.5 - this.camX) * zoom;
        const sy = (obj.y + obj.h * 0.5 - this.camY) * zoom + offsetY;
        const r = 110 * zoom;
        const g = dCtx.createRadialGradient(sx, sy, 8, sx, sy, r);
        g.addColorStop(0, 'rgba(0,0,0,0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dCtx.fillStyle = g;
        dCtx.beginPath();
        dCtx.arc(sx, sy, r, 0, Math.PI * 2);
        dCtx.fill();
      }
    }

    ctx.drawImage(this.darkCanvas, 0, 0);
  }
}
