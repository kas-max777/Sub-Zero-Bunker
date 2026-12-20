import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Power,
  RotateCcw,
  Wrench,
  X,
} from 'lucide-react';
import { ActivePuzzle, HudSnapshot, SaveState, TOTAL_LEVELS } from '../game/types';

/* ================= BUNKER UPGRADE TERMINAL ================= */
interface TerminalModalProps {
  save: SaveState;
  onUpgrade: (kind: 'o2' | 'bat' | 'armor' | 'suit' | 'refill' | 'medkit_buy' | 'fuse_buy') => void;
  onClose: () => void;
}

export function TerminalModal({ save, onUpgrade, onClose }: TerminalModalProps) {
  const rows: Array<{
    key: 'o2' | 'bat' | 'armor' | 'suit' | 'refill' | 'medkit_buy' | 'fuse_buy';
    title: string;
    desc: string;
    cost: string;
    canAfford: boolean;
  }> = [
    {
      key: 'o2',
      title: `O₂-Filter-System (Stufe ${save.o2Level})`,
      desc: 'Senkt den Sauerstoffverbrauch dauerhaft.',
      cost: '3 Schrott · 1 Konserve',
      canAfford: save.scrap >= 3 && save.food >= 1,
    },
    {
      key: 'bat',
      title: `Hochleistungs-Akku (Stufe ${save.batLevel})`,
      desc: 'Verlängert die Laufzeit deiner Taschenlampe.',
      cost: '3 Schrott · 1 Sicherung',
      canAfford: save.scrap >= 3 && save.fuse >= 1,
    },
    {
      key: 'armor',
      title: `Anzug-Panzerung (Stufe ${save.armorLevel})`,
      desc: '+25 max. Gesundheit und weniger Schaden.',
      cost: '4 Schrott · 1 Konserve',
      canAfford: save.scrap >= 4 && save.food >= 1,
    },
    {
      key: 'suit',
      title: `Sprint-Antrieb (Stufe ${save.suitLevel})`,
      desc: 'Höheres Lauftempo gegen Gefahren & Zeitdruck.',
      cost: '3 Schrott · 1 Sicherung',
      canAfford: save.scrap >= 3 && save.fuse >= 1,
    },
    {
      key: 'refill',
      title: 'Sofort-Versorgung',
      desc: 'Füllt O₂ & Akku auf 100% sowie +30 HP.',
      cost: '1 Konserve',
      canAfford: save.food >= 1,
    },
    {
      key: 'medkit_buy',
      title: 'Medkit herstellen',
      desc: 'Legt +1 Notfall-Medkit (Taste Q) ins Inventar.',
      cost: '2 Konserven',
      canAfford: save.food >= 2,
    },
    {
      key: 'fuse_buy',
      title: 'Sicherung fertigen',
      desc: 'Legt +1 Sicherung für Generatoren bereit.',
      cost: '4 Schrott',
      canAfford: save.scrap >= 4,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a10]/88 backdrop-blur-sm p-4">
      <div className="w-full max-w-md max-h-[88vh] overflow-y-auto bunker-scroll bg-[#101722] border border-slate-700 rounded-2xl p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-2xl font-bold text-slate-50 leading-none">
              Bunker-Terminal
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Schließen"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400 mb-4 font-mono-num">
          Bestand: {save.scrap} Schrott · {save.food} Konserven · {save.fuse} Sicherungen · {save.medkit} Medkits
        </p>

        <div className="space-y-2.5">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 bg-[#16202e] border border-slate-700/80 rounded-xl p-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-100">{row.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{row.desc}</div>
              </div>
              <button
                disabled={!row.canAfford}
                onClick={() => onUpgrade(row.key)}
                className={`px-3 py-2 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                  row.canAfford
                    ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {row.cost}
              </button>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold cursor-pointer"
        >
          Schließen
        </button>
      </div>
    </div>
  );
}

/* ================= KEYPAD PUZZLE MODAL ================= */
interface PuzzleModalProps {
  puzzle: ActivePuzzle;
  onKeyTone: (k: string) => void;
  onSubmit: (code: string) => boolean;
  onClose: () => void;
}

export function PuzzleModal({ puzzle, onKeyTone, onSubmit, onClose }: PuzzleModalProps) {
  const [input, setInput] = useState('');
  const [errorFlash, setErrorFlash] = useState(false);

  const pressKey = (k: string) => {
    onKeyTone(k);
    if (k === 'C') {
      setInput('');
      setErrorFlash(false);
    } else if (k === 'OK') {
      const ok = onSubmit(input);
      if (ok) {
        onClose();
      } else {
        setInput('');
        setErrorFlash(true);
        window.setTimeout(() => setErrorFlash(false), 500);
      }
    } else if (input.length < 3) {
      setInput((prev) => prev + k);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') pressKey(e.key);
      else if (e.key === 'Backspace') {
        setInput((p) => p.slice(0, -1));
      } else if (e.key === 'Enter') {
        pressKey('OK');
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a10]/88 backdrop-blur-sm p-4">
      <div className="w-full max-w-xs bg-[#101722] border border-slate-700 rounded-2xl p-5 shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-slate-50 leading-none mb-2">
          {puzzle.title}
        </h2>
        <p className="text-xs text-slate-400 mb-4 leading-relaxed">{puzzle.desc}</p>

        <div
          className={`mb-4 py-3 text-center font-mono-num text-3xl tracking-[0.45em] rounded-xl border transition ${
            errorFlash
              ? 'bg-rose-950/70 border-rose-500 text-rose-200'
              : 'bg-[#090d14] border-slate-700 text-sky-300'
          }`}
        >
          {input.padEnd(3, '-')}
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          {keys.map((k) => (
            <button
              key={k}
              onClick={() => pressKey(k)}
              className={`py-3.5 rounded-xl font-mono-num text-lg font-bold border transition active:scale-95 cursor-pointer ${
                k === 'OK'
                  ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-500 text-white'
                  : k === 'C'
                  ? 'bg-rose-950/70 hover:bg-rose-900 border-rose-700/70 text-rose-200'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold cursor-pointer"
        >
          Abbrechen
        </button>
      </div>
    </div>
  );
}

/* ================= LEVEL COMPLETE MODAL ================= */
interface LevelCompleteProps {
  hud: HudSnapshot;
  onNext: () => void;
  onMenu: () => void;
}

export function LevelCompleteModal({ hud, onNext, onMenu }: LevelCompleteProps) {
  const isFinal = hud.levelNumber >= TOTAL_LEVELS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a10]/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-[#101722] border border-emerald-600/70 rounded-2xl p-6 text-center shadow-2xl">
        <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
        <h2 className="font-display text-3xl font-bold text-slate-50 leading-none">
          {isFinal ? 'Bunker gerettet!' : `Level ${hud.levelNumber} geschafft!`}
        </h2>
        <p className="text-xs text-slate-400 mt-1.5 mb-5">{hud.levelName}</p>

        <div className="grid grid-cols-3 gap-2 mb-5 bg-[#0b0f16] border border-slate-800 rounded-xl p-3 font-mono-num">
          <div>
            <div className="text-[10px] text-slate-400">Zeit</div>
            <div className="text-sm font-bold text-slate-100">{hud.elapsedSeconds}s</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Vorräte</div>
            <div className="text-sm font-bold text-amber-300">{hud.lootCollected}/{hud.lootTotal}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Treffer</div>
            <div className="text-sm font-bold text-sky-300">{hud.hitsTaken}</div>
          </div>
        </div>

        <button
          onClick={isFinal ? onMenu : onNext}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold mb-2.5 cursor-pointer"
        >
          <span>{isFinal ? 'Zurück zum Menü' : `Weiter zu Level ${hud.levelNumber + 1}`}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          onClick={onMenu}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
        >
          Hauptmenü
        </button>
      </div>
    </div>
  );
}

/* ================= GAME OVER MODAL ================= */
interface GameOverProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onMenu: () => void;
}

export function GameOverModal({ hud, onRetry, onMenu }: GameOverProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090507]/88 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-[#141016] border border-rose-700/80 rounded-2xl p-6 text-center shadow-2xl">
        <AlertOctagon className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="font-display text-3xl font-bold text-slate-50 leading-none">
          Notfall-Abbruch
        </h2>
        <p className="text-sm text-rose-200 mt-2 mb-5 leading-relaxed">
          {hud.gameOverReason || 'Deine Lebenserhaltung ist ausgefallen.'}
        </p>

        <button
          onClick={onRetry}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold mb-2.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Level {hud.levelNumber} neu starten</span>
        </button>

        <button
          onClick={onMenu}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
        >
          Zurück zum Menü
        </button>
      </div>
    </div>
  );
}

/* ================= EXIT / SHUTDOWN SCREEN ================= */
interface ExitedScreenProps {
  levelNumber: number;
  completedCount: number;
  onRelaunch: () => void;
}

export function ExitedScreen({ levelNumber, completedCount, onRelaunch }: ExitedScreenProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070b] p-6 text-center">
      <div className="w-full max-w-sm">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center">
          <Power className="w-7 h-7 text-slate-400" />
        </div>
        <h1 className="font-display text-3xl font-bold text-slate-100 tracking-wide">
          Spiel beendet
        </h1>
        <p className="mt-2 text-sm text-slate-400 leading-relaxed">
          Dein Fortschritt wurde sicher gespeichert (Level {levelNumber} · {completedCount}/{TOTAL_LEVELS} abgeschlossen). Du kannst dieses Fenster jetzt schließen.
        </p>
        <button
          onClick={onRelaunch}
          className="mt-6 px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-sm font-semibold transition cursor-pointer"
        >
          Spiel erneut öffnen
        </button>
      </div>
    </div>
  );
}
