export type GameScreen =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'level_select'
  | 'level_complete'
  | 'game_over'
  | 'exited';

export type DifficultyMode = 'normal' | 'hard' | 'extreme';

export type SectorId = 1 | 2 | 3 | 4 | 5 | 6;

export interface SectorInfo {
  id: SectorId;
  name: string;
  shortName: string;
  range: [number, number];
  bgTop: string;
  bgBottom: string;
  wallColor: string;
  pillarColor: string;
  platformColor: string;
  accent: string;
  ambientDarkness: number;
  surface: 'concrete' | 'metal' | 'water' | 'ice' | 'lab';
  description: string;
}

export type EmergencyType =
  | 'none'
  | 'o2_leak'
  | 'blackout'
  | 'decompression'
  | 'overheat'
  | 'collapse';

export type LootType = 'scrap' | 'food' | 'fuse' | 'medkit' | 'keycard' | 'o2can';

export type InteractableKind =
  | 'terminal'
  | 'generator'
  | 'water_pump'
  | 'valve'
  | 'o2_station'
  | 'security_door'
  | 'exit_door'
  | 'reactor_core'
  | 'breaker'
  | 'emergency_seal';

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  style: 'concrete' | 'metal' | 'metro' | 'lab' | 'ice' | 'grate';
  slippery?: boolean;
}

export interface Hazard {
  id: string;
  kind: 'steam' | 'electric' | 'gas' | 'debris_zone' | 'water';
  x: number;
  y: number;
  w: number;
  h: number;
  period: number;      // Cycle duration in seconds
  activeRatio: number; // Fraction of cycle active
  phase: number;       // Initial phase offset in seconds
  damage: number;
  disabledBy?: string; // Interactable ID that disables this hazard (e.g. pump or breaker)
  // Runtime state (mutated by engine)
  active?: boolean;
  warning?: boolean;
  timer?: number;
  debrisY?: number;
  debrisVy?: number;
  debrisFalling?: boolean;
  debrisWarned?: boolean;
  direction?: 'up' | 'down' | 'left' | 'right';
}

export interface Drone {
  id: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  patrolMinX: number;
  patrolMaxX: number;
  speed: number;
  dir: 1 | -1;
  visionRange: number;
  alertLevel: number; // 0..1
  cooldown: number;
  bobPhase: number;
  disabledBy?: string;
  disabled?: boolean;
}

export interface Interactable {
  id: string;
  kind: InteractableKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  requires?: 'fuse' | 'keycard' | 'code' | 'pump' | 'generator' | 'none';
  code?: string;
  clueText?: string;
  activated: boolean;
  openProgress: number; // 0 = closed, 1 = fully open (for animated doors)
  unlocksDoorId?: string;
  disablesEmergency?: boolean;
}

export interface LootItem {
  id: string;
  x: number;
  y: number;
  type: LootType;
  collected: boolean;
  bobOffset: number;
}

export interface WallClue {
  x: number;
  y: number;
  digit: string;
  index: number; // 1, 2, 3
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
  gravity: number;
  kind: 'dust' | 'spark' | 'steam' | 'gas' | 'water' | 'ember' | 'frost' | 'smoke' | 'debris';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface LevelData {
  number: number; // 1..220
  name: string;
  sector: SectorInfo;
  worldWidth: number;
  isCritical: boolean;
  isBoss: boolean;
  hasEmergency: boolean;
  emergencyType: EmergencyType;
  emergencyTriggerX: number;
  emergencyLabel: string;
  timeLimit: number | null; // Seconds if timed emergency
  codeDigits: string | null;
  platforms: Platform[];
  hazards: Hazard[];
  drones: Drone[];
  interactables: Interactable[];
  loot: LootItem[];
  clues: WallClue[];
  spawnX: number;
  spawnY: number;
  lights: number[];
  dripPoints: number[];
  fanPoints: number[];
  ambientTint: string;
  objectiveHint: string;
}

export interface SaveState {
  version: number;
  currentLevel: number;
  highestUnlockedLevel: number;
  completedLevels: number[];
  freeAccess: boolean;
  hp: number;
  o2: number;
  battery: number;
  scrap: number;
  food: number;
  fuse: number;
  medkit: number;
  keycard: number;
  o2Level: number;
  batLevel: number;
  armorLevel: number;
  suitLevel: number;
  totalDeaths: number;
  totalEmergenciesSurvived: number;
  audioEnabled: boolean;
  difficulty: DifficultyMode;
  showTouchControls: boolean | null; // null = auto detect
}

export interface ActivePuzzle {
  doorId: string;
  title: string;
  desc: string;
  targetCode: string;
}

export interface HudSnapshot {
  screen: GameScreen;
  levelNumber: number;
  totalLevels: number;
  levelName: string;
  sectorId: SectorId;
  sectorName: string;
  sectorAccent: string;
  isCritical: boolean;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  o2: number;
  battery: number;
  stamina: number;
  flashlight: boolean;
  scrap: number;
  food: number;
  fuse: number;
  medkit: number;
  keycard: number;
  o2Level: number;
  batLevel: number;
  armorLevel: number;
  suitLevel: number;
  emergencyActive: boolean;
  emergencyType: EmergencyType;
  emergencyLabel: string;
  emergencyTimer: number | null;
  emergencyResolved: boolean;
  levelTimer: number | null;
  blackoutActive: boolean;
  objectiveHint: string;
  message: string | null;
  nearPrompt: string | null;
  progressRatio: number; // 0..1 toward exit
  lootCollected: number;
  lootTotal: number;
  elapsedSeconds: number;
  hitsTaken: number;
  gameOverReason: string;
}

export const TOTAL_LEVELS = 220;

export const PHYSICS = {
  GRAVITY: 0.54,
  PLAYER_W: 26,
  PLAYER_H: 52,
  FLOOR_Y: 440,
  CEILING_Y: 60,
  WORLD_BOTTOM: 620,
  BASE_SPEED: 4.0,
  SPRINT_MULT: 1.5,
  JUMP_POWER: -11.9,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.12,
};
