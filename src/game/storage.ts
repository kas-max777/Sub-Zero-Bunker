import { DifficultyMode, SaveState, TOTAL_LEVELS } from './types';

const SAVE_KEY = 'subzero_bunker_save_v4';
const LEGACY_SAVE_KEY = 'subzero_bunker_save_v3';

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
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      const clampedCurrent = Math.max(1, Math.min(TOTAL_LEVELS, parsed.currentLevel ?? 1));
      const clampedHighest = Math.max(
        clampedCurrent,
        Math.min(TOTAL_LEVELS, parsed.highestUnlockedLevel ?? 1)
      );
      return {
        ...base,
        ...parsed,
        version: 4,
        currentLevel: clampedCurrent,
        highestUnlockedLevel: clampedHighest,
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
        difficulty: isValidDifficulty(parsed.difficulty) ? parsed.difficulty : 'normal',
      };
    }

    // Attempt migration from legacy v3 save
    const legacyRaw = localStorage.getItem(LEGACY_SAVE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const unlockedCount =
        (legacy.metroUnlocked ? 1 : 0) +
        (legacy.pumpFixed ? 1 : 0) +
        (legacy.reactorUnlocked ? 1 : 0);
      return {
        ...base,
        scrap: typeof legacy.scrap === 'number' ? Math.max(3, legacy.scrap) : 3,
        food: typeof legacy.food === 'number' ? Math.max(2, legacy.food) : 2,
        fuse: typeof legacy.fuse === 'number' ? Math.max(1, legacy.fuse) : 1,
        o2Level: typeof legacy.o2Level === 'number' ? legacy.o2Level : 1,
        batLevel: typeof legacy.batLevel === 'number' ? legacy.batLevel : 1,
        highestUnlockedLevel: Math.max(1, 1 + unlockedCount),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return base;
}

function isValidDifficulty(d: unknown): d is DifficultyMode {
  return d === 'normal' || d === 'hard' || d === 'extreme';
}

export function persistSave(save: SaveState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota errors
  }
}

export function clearSave(): SaveState {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore errors
  }
  return createDefaultSave();
}
