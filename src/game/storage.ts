import { DifficultyMode, SaveState, TOTAL_LEVELS } from './types';

const SAVE_KEY = 'subzero_bunker_save_v4';
const LEGACY_SAVE_KEY = 'subzero_bunker_save_v3';

function safeInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function safeFloat(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function createDefaultSave(): SaveState {
  return {
    version: 4,
    currentLevel: 1,
    highestUnlockedLevel: 1,
    completedLevels: [],
    freeAccess: false,
    hp: 100,
    o2: 100,
    battery: 100,
    scrap: 3,
    food: 2,
    fuse: 1,
    medkit: 1,
    keycard: 0,
    o2Level: 1,
    batLevel: 1,
    armorLevel: 1,
    suitLevel: 1,
    totalDeaths: 0,
    totalEmergenciesSurvived: 0,
    audioEnabled: true,
    difficulty: 'normal',
    showTouchControls: null,
  };
}

export function loadSave(): SaveState {
  const base = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveState> | null;
      if (parsed && typeof parsed === 'object') {
        const currentLevel = safeInt(parsed.currentLevel, 1, 1, TOTAL_LEVELS);
        const highestUnlockedLevel = Math.max(
          currentLevel,
          safeInt(parsed.highestUnlockedLevel, 1, 1, TOTAL_LEVELS)
        );
        const completedLevels = Array.isArray(parsed.completedLevels)
          ? parsed.completedLevels.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 1 && x <= TOTAL_LEVELS)
          : [];
        return {
          ...base,
          version: 4,
          currentLevel,
          highestUnlockedLevel,
          completedLevels,
          freeAccess: Boolean(parsed.freeAccess),
          hp: safeFloat(parsed.hp, 100, 1, 500),
          o2: safeFloat(parsed.o2, 100, 0, 100),
          battery: safeFloat(parsed.battery, 100, 0, 100),
          scrap: safeInt(parsed.scrap, 3, 0, 9999),
          food: safeInt(parsed.food, 2, 0, 9999),
          fuse: safeInt(parsed.fuse, 1, 0, 9999),
          medkit: safeInt(parsed.medkit, 1, 0, 999),
          keycard: safeInt(parsed.keycard, 0, 0, 999),
          o2Level: safeInt(parsed.o2Level, 1, 1, 50),
          batLevel: safeInt(parsed.batLevel, 1, 1, 50),
          armorLevel: safeInt(parsed.armorLevel, 1, 1, 50),
          suitLevel: safeInt(parsed.suitLevel, 1, 1, 50),
          totalDeaths: safeInt(parsed.totalDeaths, 0, 0, 999999),
          totalEmergenciesSurvived: safeInt(parsed.totalEmergenciesSurvived, 0, 0, 999999),
          audioEnabled: typeof parsed.audioEnabled === 'boolean' ? parsed.audioEnabled : true,
          difficulty: isValidDifficulty(parsed.difficulty) ? parsed.difficulty : 'normal',
          showTouchControls: typeof parsed.showTouchControls === 'boolean' ? parsed.showTouchControls : null,
        };
      }
    }

    // Attempt migration from legacy v3 save
    const legacyRaw = window.localStorage.getItem(LEGACY_SAVE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && typeof legacy === 'object') {
        const unlockedCount =
          (legacy.metroUnlocked ? 1 : 0) +
          (legacy.pumpFixed ? 1 : 0) +
          (legacy.reactorUnlocked ? 1 : 0);
        return {
          ...base,
          scrap: safeInt(legacy.scrap, 3, 3, 9999),
          food: safeInt(legacy.food, 2, 2, 9999),
          fuse: safeInt(legacy.fuse, 1, 1, 9999),
          o2Level: safeInt(legacy.o2Level, 1, 1, 50),
          batLevel: safeInt(legacy.batLevel, 1, 1, 50),
          highestUnlockedLevel: Math.max(1, 1 + unlockedCount),
        };
      }
    }
  } catch {
    // Ignore storage read errors / restricted webviews
  }
  return base;
}

function isValidDifficulty(d: unknown): d is DifficultyMode {
  return d === 'normal' || d === 'hard' || d === 'extreme';
}

export function persistSave(save: SaveState): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota / security errors
  }
}

export function clearSave(): SaveState {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore errors
  }
  return createDefaultSave();
}
