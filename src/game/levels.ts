import {
  DifficultyMode,
  Drone,
  EmergencyType,
  Hazard,
  Interactable,
  LevelData,
  LootItem,
  LootType,
  PHYSICS,
  Platform,
  SectorInfo,
  TOTAL_LEVELS,
  WallClue,
} from './types';

export const SECTORS: SectorInfo[] = [
  {
    id: 1,
    name: 'Sektor 01: Wohn-Bunker',
    shortName: 'Wohn-Bunker',
    range: [1, 35],
    bgTop: '#101722',
    bgBottom: '#1a2330',
    wallColor: '#1b2431',
    pillarColor: '#253142',
    platformColor: '#374659',
    accent: '#38bdf8',
    ambientDarkness: 0.28,
    surface: 'concrete',
    description: 'Notunterkünfte, Dampflecks und alte Versorgungsschleusen.',
  },
  {
    id: 2,
    name: 'Sektor 02: Verlassene Metrotunnel',
    shortName: 'Metrotunnel',
    range: [36, 70],
    bgTop: '#0d131c',
    bgBottom: '#18212e',
    wallColor: '#161f2b',
    pillarColor: '#222f40',
    platformColor: '#34475e',
    accent: '#f59e0b',
    ambientDarkness: 0.44,
    surface: 'metal',
    description: 'Dunkle Gleisbögen, Patrouillendrohnen und Stromausfälle.',
  },
  {
    id: 3,
    name: 'Sektor 03: Überflutetes Pumpwerk',
    shortName: 'Pumpwerk',
    range: [71, 110],
    bgTop: '#0b1821',
    bgBottom: '#132836',
    wallColor: '#122634',
    pillarColor: '#1d3749',
    platformColor: '#2e4e63',
    accent: '#22d3ee',
    ambientDarkness: 0.4,
    surface: 'water',
    description: 'Hochwasser, defekte Hochspannungskabel und O₂-Lecks.',
  },
  {
    id: 4,
    name: 'Sektor 04: Cryo-Kühltrakt',
    shortName: 'Cryo-Trakt',
    range: [111, 150],
    bgTop: '#0e1926',
    bgBottom: '#1c2f42',
    wallColor: '#162838',
    pillarColor: '#263f54',
    platformColor: '#486882',
    accent: '#7dd3fc',
    ambientDarkness: 0.36,
    surface: 'ice',
    description: 'Vereiste Laufstege, Kältegas und gefährlicher Druckverlust.',
  },
  {
    id: 5,
    name: 'Sektor 05: Sicherheits-Archiv',
    shortName: 'Sicherheits-Archiv',
    range: [151, 190],
    bgTop: '#12131c',
    bgBottom: '#1e2130',
    wallColor: '#1a1d2b',
    pillarColor: '#292e42',
    platformColor: '#3f465e',
    accent: '#f97316',
    ambientDarkness: 0.46,
    surface: 'lab',
    description: 'Gepanzerte Tresore, Drohnen-Trupps und doppelte Verriegelungen.',
  },
  {
    id: 6,
    name: 'Sektor 06: Geothermie-Reaktorkern',
    shortName: 'Reaktorkern',
    range: [191, 220],
    bgTop: '#1b1114',
    bgBottom: '#2d181c',
    wallColor: '#25171b',
    pillarColor: '#3a2228',
    platformColor: '#52343b',
    accent: '#ef4444',
    ambientDarkness: 0.38,
    surface: 'metal',
    description: 'Überhitzter Tiefenkern, Einsturzgefahr und Zeitdruck.',
  },
];

const ROOM_NAMES: Record<number, string[]> = {
  1: [
    'Zentrale Schleuse', 'Schlaftrakt A', 'Versorgungsgang', 'Kantinen-Etage',
    'Luftfilter-Kammer', 'Notstrom-Raum', 'Lagerhalle Süd', 'Wartungsbrücke',
    'Sanitäts-Flur', 'Schutzraum Nord', 'Wasser-Reservoir', 'Alte Leitwarte',
  ],
  2: [
    'Gleisbogen 7', 'Bahnsteig Ost', 'Rangier-Tunnel', 'U-Bahn-Depot',
    'Schaltkasten-Sektion', 'Notausstieg B', 'Lüftungsschacht', 'Kabelbrücke',
    'Signal-Zentrale', 'Wagon-Friedhof', 'Abzweigung West', 'Tunnel-Barrikade',
  ],
  3: [
    'Haupt-Sammelbecken', 'Turbinenhalle', 'Überlauf-Kanal', 'Druckkammer',
    'Rohrleitungs-Kreuz', 'Kühlwasser-Schacht', 'Schleusen-Graben', 'Filter-Dock',
    'Tiefen-Drainage', 'Zulauf-Ventil', 'Pumpen-Galerie', 'Abwasser-Schott',
  ],
  4: [
    'Kälte-Schleuse', 'Frost-Korridor', 'Stickstoff-Depot', 'Eis-Brücke',
    'Kühlrippen-Trakt', 'Cryo-Stasis-Flur', 'Kondensat-Kammer', 'Glatteis-Zone',
    'Tiefkühl-Silo', 'Polar-Schacht', 'Thermo-Barriere', 'Kälte-Zentrale',
  ],
  5: [
    'Tresor-Vorraum', 'Daten-Korridor', 'Drohnen-Hangar', 'Laser-Archiv',
    'Karten-Kontrolle', 'Bunker-Krypta', 'Server-Brücke', 'Sektor-Zitadelle',
    'Überwachungs-Deck', 'Code-Kammer', 'Sperrzone Omega', 'Kommando-Brücke',
  ],
  6: [
    'Magma-Schacht', 'Hitze-Schild', 'Tiefen-Turbine', 'Kühlstab-Halle',
    'Überdruck-Kern', 'Reaktor-Steg', 'Brennkammer-Vorhof', 'Ventil-Labyrinth',
    'Lava-Kanal', 'Notkühlungs-Trakt', 'Kern-Zugang', 'Geothermie-Herz',
  ],
};

export function getSectorForLevel(levelNumber: number): SectorInfo {
  const n = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
  for (const s of SECTORS) {
    if (n >= s.range[0] && n <= s.range[1]) return s;
  }
  return SECTORS[SECTORS.length - 1];
}

/** Deterministic PRNG (Mulberry32) so every level 1..220 is identical on replay */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function getEmergencyLabel(type: EmergencyType): string {
  switch (type) {
    case 'o2_leak': return 'SAUERSTOFF-LECK — O₂ fällt rapide!';
    case 'blackout': return 'STROMAUSFALL — Notlicht ausgefallen!';
    case 'decompression': return 'DRUCKVERLUST — Sog zum Ausgang!';
    case 'overheat': return 'REAKTOR-ÜBERHITZUNG — Sofort fliehen!';
    case 'collapse': return 'EINSTURZ-ALARM — Decke bricht ein!';
    default: return '';
  }
}

export function generateLevel(levelNumber: number, difficulty: DifficultyMode): LevelData {
  const num = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  const sector = getSectorForLevel(num);
  const rng = createRng(num * 7919 + sector.id * 13337 + 42);
  const diffMult = difficulty === 'extreme' ? 1.35 : difficulty === 'hard' ? 1.16 : 1.0;

  const progress = (num - 1) / (TOTAL_LEVELS - 1); // 0..1
  const isBoss = num % 10 === 0 || num === TOTAL_LEVELS;
  const isCritical = isBoss || num % 5 === 0;

  const names = ROOM_NAMES[sector.id];
  const baseName =
    num === 1
      ? 'Start-Bunker & Schleuse'
      : num === TOTAL_LEVELS
      ? 'Finale: Kern-Stabilisierung'
      : isBoss
      ? `Notfall-Sektion: ${names[(num - 1) % names.length]}`
      : names[(num - 1) % names.length];

  // World length scales steadily from 1700px up to 3500px
  const worldWidth =
    num === 1
      ? 1900
      : Math.round((1750 + progress * 1250 + (isBoss ? 500 : 0) + randInt(rng, 0, 260)) / 100) * 100;

  const { FLOOR_Y, CEILING_Y, WORLD_BOTTOM } = PHYSICS;

  const platforms: Platform[] = [
    // Outer floor, ceiling, left/right walls
    { x: 0, y: FLOOR_Y, w: worldWidth, h: WORLD_BOTTOM - FLOOR_Y, style: sector.id === 4 ? 'ice' : sector.id === 2 ? 'metro' : sector.id === 5 ? 'lab' : 'concrete', slippery: sector.id === 4 },
    { x: 0, y: 0, w: worldWidth, h: CEILING_Y, style: 'concrete' },
    { x: 0, y: 0, w: 40, h: WORLD_BOTTOM, style: 'concrete' },
    { x: worldWidth - 40, y: 0, w: 40, h: WORLD_BOTTOM, style: 'concrete' },
  ];

  const hazards: Hazard[] = [];
  const drones: Drone[] = [];
  const interactables: Interactable[] = [];
  const loot: LootItem[] = [];
  const clues: WallClue[] = [];

  // Always place bunker upgrade terminal near start
  interactables.push({
    id: 'terminal',
    kind: 'terminal',
    x: 96,
    y: FLOOR_Y - 56,
    w: 44,
    h: 56,
    label: 'Bunker-Terminal',
    requires: 'none',
    activated: false,
    openProgress: 0,
  });

  // Determine door / objective type
  let codeDigits: string | null = null;
  let midDoorType: 'none' | 'code' | 'fuse' | 'keycard' = 'none';

  if (num === 1) {
    midDoorType = 'fuse';
  } else if (isBoss || num >= 10) {
    const r = rng();
    if (r < 0.36) midDoorType = 'code';
    else if (r < 0.68) midDoorType = 'fuse';
    else midDoorType = 'keycard';
  } else if (num % 2 === 0) {
    midDoorType = num % 4 === 0 ? 'code' : 'fuse';
  }

  // Emergency decision
  let hasEmergency = false;
  let emergencyType: EmergencyType = 'none';
  if (num >= 3 && (isCritical || rng() < 0.32 + progress * 0.48)) {
    hasEmergency = true;
    const pool: EmergencyType[] =
      sector.id === 1
        ? ['o2_leak', 'blackout', 'collapse']
        : sector.id === 2
        ? ['blackout', 'o2_leak', 'decompression']
        : sector.id === 3
        ? ['o2_leak', 'blackout', 'collapse']
        : sector.id === 4
        ? ['decompression', 'o2_leak', 'collapse']
        : sector.id === 5
        ? ['blackout', 'decompression', 'overheat', 'o2_leak']
        : ['overheat', 'collapse', 'blackout', 'decompression'];
    emergencyType = pick(rng, pool);
  }
  const emergencyTriggerX = Math.round(worldWidth * (0.28 + rng() * 0.24));

  // Timed level countdown for critical/boss/overheat levels
  let timeLimit: number | null = null;
  if (isBoss || emergencyType === 'overheat' || (isCritical && num >= 15)) {
    const baseSec = Math.round((worldWidth / 72) + (midDoorType === 'code' ? 28 : 16));
    timeLimit = Math.max(42, Math.round(baseSec / (difficulty === 'extreme' ? 1.2 : difficulty === 'hard' ? 1.08 : 1)));
  }

  // Build modular elevated platform segments along the corridor
  const platStyle = sector.id === 4 ? 'ice' : sector.id === 2 ? 'metro' : sector.id === 5 ? 'lab' : sector.id === 6 ? 'grate' : 'metal';
  const startBuildX = 270;
  const endBuildX = worldWidth - 280;
  const midDoorX = Math.round(worldWidth * (0.56 + rng() * 0.1));

  // Upper wall divider when there's a security door so player can't jump over it!
  if (midDoorType !== 'none') {
    platforms.push({
      x: midDoorX,
      y: CEILING_Y,
      w: 36,
      h: FLOOR_Y - 122 - CEILING_Y,
      style: 'concrete',
    });

    if (midDoorType === 'code') {
      codeDigits = `${randInt(rng, 1, 9)}${randInt(rng, 0, 9)}${randInt(rng, 1, 9)}`;
      interactables.push({
        id: 'sec_door',
        kind: 'security_door',
        x: midDoorX,
        y: FLOOR_Y - 122,
        w: 36,
        h: 122,
        label: 'Sicherheits-Schott (Code)',
        requires: 'code',
        code: codeDigits,
        clueText: 'Die 3 Ziffern sind an den Bunkerwänden markiert.',
        activated: false,
        openProgress: 0,
      });
    } else if (midDoorType === 'fuse') {
      interactables.push({
        id: 'sec_door',
        kind: 'security_door',
        x: midDoorX,
        y: FLOOR_Y - 122,
        w: 36,
        h: 122,
        label: 'Druck-Schott (Generator)',
        requires: 'generator',
        activated: false,
        openProgress: 0,
      });
    } else {
      interactables.push({
        id: 'sec_door',
        kind: 'security_door',
        x: midDoorX,
        y: FLOOR_Y - 122,
        w: 36,
        h: 122,
        label: 'Sicherheits-Schott (Keycard)',
        requires: 'keycard',
        activated: false,
        openProgress: 0,
      });
    }
  }

  // Exit bulkhead wall + animated exit door
  const exitX = worldWidth - 138;
  platforms.push({
    x: exitX,
    y: CEILING_Y,
    w: 38,
    h: FLOOR_Y - 128 - CEILING_Y,
    style: 'concrete',
  });
  const isFinalCore = num === TOTAL_LEVELS;
  interactables.push({
    id: 'exit_door',
    kind: isFinalCore ? 'reactor_core' : 'exit_door',
    x: exitX,
    y: FLOOR_Y - 128,
    w: 38,
    h: 128,
    label: isFinalCore ? 'Geothermie-Reaktor stabilisieren' : `Schleuse zu Level ${num + 1}`,
    requires: 'none',
    activated: false,
    openProgress: 0,
  });

  // Scatter multi-tier reachable platforms
  const platSlots: Platform[] = [];
  let cursorX = startBuildX;
  while (cursorX < endBuildX - 180) {
    // Skip placing platforms overlapping the midDoor wall
    if (midDoorType !== 'none' && cursorX > midDoorX - 190 && cursorX < midDoorX + 90) {
      cursorX = midDoorX + 100;
      continue;
    }

    const w = randInt(rng, 145, 225);
    const tier = rng() < 0.6 ? 1 : 2;
    const y = tier === 1 ? FLOOR_Y - randInt(rng, 82, 98) : FLOOR_Y - randInt(rng, 162, 180);

    // Ensure tier-2 always has a lower stepping platform near it
    if (tier === 2) {
      const stepW = randInt(rng, 110, 145);
      const stepX = Math.max(startBuildX, cursorX - 70);
      const stepP: Platform = {
        x: stepX,
        y: FLOOR_Y - 88,
        w: stepW,
        h: 18,
        style: platStyle,
        slippery: sector.id === 4,
      };
      platforms.push(stepP);
      platSlots.push(stepP);
      cursorX += 55;
    }

    if (cursorX + w < endBuildX && !(midDoorType !== 'none' && cursorX + w > midDoorX - 24 && cursorX < midDoorX + 60)) {
      const p: Platform = {
        x: cursorX,
        y,
        w,
        h: 18,
        style: platStyle,
        slippery: sector.id === 4,
      };
      platforms.push(p);
      platSlots.push(p);
    }

    cursorX += w + randInt(rng, 95, 195);
  }

  // Place generator / pump / valve / O2 station / emergency seal
  const preDoorSlots = platSlots.filter((p) => p.x + p.w < midDoorX - 40);
  const postDoorSlots = platSlots.filter((p) => p.x > midDoorX + 70);

  if (midDoorType === 'fuse') {
    const genPlat = preDoorSlots.length > 0 ? pick(rng, preDoorSlots) : null;
    const gx = genPlat ? genPlat.x + genPlat.w * 0.5 - 24 : Math.max(360, midDoorX - 220);
    const gy = genPlat ? genPlat.y - 48 : FLOOR_Y - 48;
    interactables.push({
      id: 'generator',
      kind: 'generator',
      x: gx,
      y: gy,
      w: 48,
      h: 48,
      label: 'Notstrom-Generator (1 Sicherung)',
      requires: 'fuse',
      activated: false,
      openProgress: 0,
      unlocksDoorId: 'sec_door',
    });

    // Guarantee a fuse loot before the door!
    loot.push({
      id: `l_req_fuse_${num}`,
      x: preDoorSlots.length > 1 ? preDoorSlots[0].x + 30 : Math.max(240, midDoorX - 360),
      y: preDoorSlots.length > 1 ? preDoorSlots[0].y - 26 : FLOOR_Y - 26,
      type: 'fuse',
      collected: false,
      bobOffset: rng() * Math.PI * 2,
    });
  }

  if (midDoorType === 'keycard') {
    const cardPlat = preDoorSlots.length > 0 ? preDoorSlots[preDoorSlots.length - 1] : null;
    loot.push({
      id: `l_req_card_${num}`,
      x: cardPlat ? cardPlat.x + cardPlat.w * 0.5 : Math.max(320, midDoorX - 280),
      y: cardPlat ? cardPlat.y - 26 : FLOOR_Y - 26,
      type: 'keycard',
      collected: false,
      bobOffset: rng() * Math.PI * 2,
    });
  }

  // Water zone + pump in Sector 3 (and occasionally higher sectors)
  let pumpId: string | undefined;
  if (sector.id === 3 || (num > 70 && rng() < 0.28)) {
    const wStart = Math.round(worldWidth * 0.24);
    const wWidth = Math.round(worldWidth * 0.34);
    pumpId = 'water_pump';
    hazards.push({
      id: `hz_water_${num}`,
      kind: 'water',
      x: wStart,
      y: FLOOR_Y - 36,
      w: wWidth,
      h: 38,
      period: 99,
      activeRatio: 1,
      phase: 0,
      damage: 0,
      disabledBy: pumpId,
    });
    const pumpX = Math.max(wStart + 80, midDoorType !== 'none' ? Math.min(wStart + wWidth - 70, midDoorX - 110) : wStart + wWidth * 0.55);
    interactables.push({
      id: pumpId,
      kind: 'water_pump',
      x: pumpX,
      y: FLOOR_Y - 50,
      w: 46,
      h: 50,
      label: 'Wasserpumpe aktivieren',
      requires: 'none',
      activated: false,
      openProgress: 0,
    });
  }

  // Wall clues for code doors (always before the door!)
  if (midDoorType === 'code' && codeDigits) {
    const maxClueX = midDoorX - 140;
    const minClueX = 290;
    const span = Math.max(200, maxClueX - minClueX);
    for (let i = 0; i < 3; i++) {
      clues.push({
        x: Math.round(minClueX + (span / 3) * i + span * 0.14),
        y: 165 + (i % 2) * 38,
        digit: codeDigits[i],
        index: i + 1,
        color: i === 0 ? '#38bdf8' : i === 1 ? '#facc15' : '#f87171',
      });
    }
  }

  // O2 Refill Station mid-level (helps survive O2 leaks and longer sectors)
  const o2StationX = Math.round(midDoorType !== 'none' ? midDoorX + 120 : worldWidth * 0.48);
  interactables.push({
    id: 'o2_station',
    kind: 'o2_station',
    x: Math.min(worldWidth - 280, o2StationX),
    y: FLOOR_Y - 52,
    w: 38,
    h: 52,
    label: 'O₂-Notstation (+100%)',
    requires: 'none',
    activated: false,
    openProgress: 0,
  });

  // Emergency Seal / Breaker to resolve active emergency!
  if (hasEmergency) {
    const sealPlat = postDoorSlots.length > 0 ? pick(rng, postDoorSlots) : preDoorSlots.length > 0 ? pick(rng, preDoorSlots) : null;
    const sx = sealPlat ? sealPlat.x + sealPlat.w * 0.5 - 20 : Math.min(worldWidth - 320, emergencyTriggerX + 380);
    const sy = sealPlat ? sealPlat.y - 48 : FLOOR_Y - 48;
    const kind =
      emergencyType === 'blackout'
        ? 'breaker'
        : emergencyType === 'o2_leak'
        ? 'valve'
        : 'emergency_seal';
    interactables.push({
      id: 'emergency_control',
      kind,
      x: sx,
      y: sy,
      w: 42,
      h: 48,
      label:
        kind === 'breaker'
          ? 'Notstrom-Schalter umlegen'
          : kind === 'valve'
          ? 'O₂-Absperrventil schließen'
          : 'Not-Schott verriegeln',
      requires: 'none',
      activated: false,
      openProgress: 0,
      disablesEmergency: true,
    });
  }

  // Populate hazards scaling with level & sector
  const hazardBudget = Math.min(18, Math.round(2 + progress * 11 + (isBoss ? 3 : 0)));
  let hzCount = 0;
  for (let i = 0; i < hazardBudget * 2 && hzCount < hazardBudget; i++) {
    const hx = randInt(rng, 320, worldWidth - 300);
    if (midDoorType !== 'none' && Math.abs(hx - midDoorX) < 85) continue;
    if (Math.abs(hx - o2StationX) < 70) continue;
    // Prevent overlapping hazards of exact same spot
    if (hazards.some((h) => h.kind !== 'water' && Math.abs(h.x - hx) < 130)) continue;

    const r = rng();
    const periodBase = Math.max(2.1, 4.4 - progress * 1.7) / Math.sqrt(diffMult);

    if (num === 1 && hzCount >= 2) break;

    if (r < 0.3) {
      // Steam vent from floor or ceiling
      hazards.push({
        id: `hz_steam_${hzCount}`,
        kind: 'steam',
        x: hx,
        y: FLOOR_Y - 96,
        w: 36,
        h: 96,
        period: periodBase + rng() * 0.8,
        activeRatio: 0.36 + progress * 0.14,
        phase: rng() * periodBase,
        damage: Math.round(11 * diffMult),
        direction: 'up',
      });
    } else if (r < 0.56 && num >= 2) {
      // High-voltage electric arc strip
      hazards.push({
        id: `hz_elec_${hzCount}`,
        kind: 'electric',
        x: hx,
        y: FLOOR_Y - 22,
        w: randInt(rng, 72, 118),
        h: 22,
        period: periodBase * 0.92 + rng() * 0.7,
        activeRatio: 0.34 + progress * 0.18,
        phase: rng() * periodBase,
        damage: Math.round(14 * diffMult),
        disabledBy: pumpId && hx > worldWidth * 0.24 && hx < worldWidth * 0.58 ? pumpId : undefined,
      });
    } else if (r < 0.78 && (sector.id >= 3 || num >= 8)) {
      // Toxic / Cryo gas cloud
      hazards.push({
        id: `hz_gas_${hzCount}`,
        kind: 'gas',
        x: hx,
        y: FLOOR_Y - 115,
        w: randInt(rng, 90, 145),
        h: 112,
        period: periodBase * 1.35,
        activeRatio: 0.55,
        phase: rng() * periodBase,
        damage: Math.round(7 * diffMult),
      });
    } else if (num >= 4) {
      // Falling ceiling debris zone
      hazards.push({
        id: `hz_debris_${hzCount}`,
        kind: 'debris_zone',
        x: hx,
        y: CEILING_Y,
        w: 58,
        h: FLOOR_Y - CEILING_Y,
        period: Math.max(2.4, 4.6 - progress * 1.4),
        activeRatio: 0.4,
        phase: rng() * 3.5,
        damage: Math.round(18 * diffMult),
        debrisY: CEILING_Y + 6,
        debrisVy: 0,
        debrisFalling: false,
        debrisWarned: false,
      });
    } else {
      continue;
    }
    hzCount++;
  }

  // Patrolling security drones (introduced from level 6 onward!)
  const droneCount =
    num < 6
      ? 0
      : Math.min(6, Math.floor((num - 2) / 28) + (sector.id === 2 || sector.id === 5 ? 1 : 0) + (isBoss ? 1 : 0));

  for (let d = 0; d < droneCount; d++) {
    const segStart = 420 + (d / Math.max(1, droneCount)) * (worldWidth - 760);
    const patrolW = randInt(rng, 220, 380);
    const minX = Math.max(260, Math.round(segStart));
    const maxX = Math.min(worldWidth - 260, Math.round(segStart + patrolW));
    const dy = FLOOR_Y - randInt(rng, 145, 220);
    if (midDoorType !== 'none' && minX < midDoorX + 40 && maxX > midDoorX - 40) continue;

    drones.push({
      id: `drone_${d}`,
      x: (minX + maxX) * 0.5,
      y: dy,
      homeX: (minX + maxX) * 0.5,
      homeY: dy,
      patrolMinX: minX,
      patrolMaxX: maxX,
      speed: (1.45 + progress * 1.35) * Math.sqrt(diffMult),
      dir: d % 2 === 0 ? 1 : -1,
      visionRange: 165 + progress * 65,
      alertLevel: 0,
      cooldown: 0,
      bobPhase: rng() * Math.PI * 2,
    });
  }

  // Scatter collectible loot across floor & elevated platforms
  const lootPool: LootType[] = ['scrap', 'food', 'scrap', 'o2can', 'medkit', 'fuse'];
  const extraLoot = 6 + Math.min(8, Math.floor(worldWidth / 420));
  for (let i = 0; i < extraLoot; i++) {
    const onPlat = platSlots.length > 0 && rng() < 0.68;
    let lx: number;
    let ly: number;
    if (onPlat) {
      const p = pick(rng, platSlots);
      lx = p.x + 28 + rng() * Math.max(10, p.w - 56);
      ly = p.y - 26;
    } else {
      lx = randInt(rng, 240, worldWidth - 260);
      ly = FLOOR_Y - 26;
    }
    if (midDoorType !== 'none' && Math.abs(lx - midDoorX) < 55) continue;
    if (loot.some((item) => Math.abs(item.x - lx) < 55 && Math.abs(item.y - ly) < 40)) continue;

    loot.push({
      id: `l_${num}_${i}`,
      x: Math.round(lx),
      y: Math.round(ly),
      type: pick(rng, lootPool),
      collected: false,
      bobOffset: rng() * Math.PI * 2,
    });
  }

  // Ambient overhead light positions
  const lights: number[] = [];
  for (let x = 140; x < worldWidth - 100; x += 240) {
    lights.push(x);
  }
  const dripPoints: number[] = [];
  for (let x = 180; x < worldWidth - 180; x += randInt(rng, 220, 380)) {
    dripPoints.push(x);
  }
  const fanPoints: number[] = [];
  for (let x = 260; x < worldWidth - 240; x += randInt(rng, 420, 620)) {
    fanPoints.push(x);
  }

  const objectiveHint =
    midDoorType === 'code'
      ? `Finde den 3-stelligen Code an den Wänden und öffne das Schott.`
      : midDoorType === 'fuse'
      ? `Sammle eine Sicherung, starte den Generator und erreiche die Schleuse.`
      : midDoorType === 'keycard'
      ? `Finde die Keycard für das Sicherheits-Schott.`
      : isFinalCore
      ? `Aktiviere den Geothermie-Reaktorkern!`
      : `Erreiche die Schleuse am Ende des Sektors.`;

  return {
    number: num,
    name: baseName,
    sector,
    worldWidth,
    isCritical,
    isBoss,
    hasEmergency,
    emergencyType,
    emergencyTriggerX,
    emergencyLabel: getEmergencyLabel(emergencyType),
    timeLimit,
    codeDigits,
    platforms,
    hazards,
    drones,
    interactables,
    loot,
    clues,
    spawnX: 165,
    spawnY: FLOOR_Y - PHYSICS.PLAYER_H - 2,
    lights,
    dripPoints,
    fanPoints,
    ambientTint: sector.accent,
    objectiveHint,
  };
}

export function getLevelMetaList(): Array<{
  number: number;
  name: string;
  sectorId: number;
  isCritical: boolean;
  isBoss: boolean;
  hasEmergency: boolean;
  emergencyType: EmergencyType;
}> {
  const list = [];
  for (let i = 1; i <= TOTAL_LEVELS; i++) {
    const lv = generateLevel(i, 'normal');
    list.push({
      number: lv.number,
      name: lv.name,
      sectorId: lv.sector.id,
      isCritical: lv.isCritical,
      isBoss: lv.isBoss,
      hasEmergency: lv.hasEmergency,
      emergencyType: lv.emergencyType,
    });
  }
  return list;
}
