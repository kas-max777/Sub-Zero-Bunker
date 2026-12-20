import { useState } from 'react';
import {
  Download,
  Layers,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { DifficultyMode, SaveState, TOTAL_LEVELS } from '../game/types';
import { usePWAInstall } from './usePWAInstall';

interface MainMenuProps {
  isPause: boolean;
  save: SaveState;
  isFullscreen: boolean;
  onStartOrResume: () => void;
  onOpenLevelSelect: () => void;
  onOpenTerminal: () => void;
  onToggleFullscreen: () => void;
  onToggleAudio: () => void;
  onChangeDifficulty: (mode: DifficultyMode) => void;
  onResetSave: () => void;
  onExitGame: () => void;
  onReturnToTitle?: () => void;
}

const DIFFICULTIES: Array<{ id: DifficultyMode; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hart' },
  { id: 'extreme', label: 'Extrem' },
];

export function MainMenu({
  isPause,
  save,
  isFullscreen,
  onStartOrResume,
  onOpenLevelSelect,
  onOpenTerminal,
  onToggleFullscreen,
  onToggleAudio,
  onChangeDifficulty,
  onResetSave,
  onExitGame,
  onReturnToTitle,
}: MainMenuProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const completedCount = save.completedLevels.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b11]/78 backdrop-blur-[3px] p-4">
      <div className="w-full max-w-[440px] max-h-[94vh] overflow-y-auto bunker-scroll bg-[#101722]/96 border border-slate-700/90 rounded-2xl p-6 shadow-2xl shadow-black/70">
        {/* Header with official icon */}
        <div className="flex items-center gap-4 mb-5">
          <img
            src="./icon-192.png"
            alt="Sub-Zero Bunker Logo"
            className="w-14 h-14 rounded-xl shrink-0 border border-sky-500/40"
          />
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold tracking-wide text-slate-50 leading-none">
              SUB-ZERO BUNKER
            </h1>
            <p className="mt-1.5 text-xs text-slate-400 font-mono-num">
              {isPause ? 'Pause' : 'Survival'} · Level {save.currentLevel} / {TOTAL_LEVELS} · {completedCount} geschafft
            </p>
          </div>
        </div>

        {/* Difficulty segmented selector */}
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-400 mb-1.5">Schwierigkeitsgrad</div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#0b0f16] rounded-lg border border-slate-800">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                onClick={() => onChangeDifficulty(d.id)}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  save.difficulty === d.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Action */}
        <div className="space-y-2.5">
          <button
            onClick={onStartOrResume}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 active:scale-[0.99] text-white font-semibold text-sm transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isPause ? 'Weiterspielen' : save.currentLevel > 1 ? `Fortsetzen (Level ${save.currentLevel})` : 'Spiel starten'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onOpenLevelSelect}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold border border-slate-700 transition cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-4 h-4 text-sky-400 shrink-0" />
              <span>220 Levels</span>
            </button>
            <button
              onClick={onOpenTerminal}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold border border-slate-700 transition cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Upgrades</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onToggleAudio}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700/80 transition cursor-pointer whitespace-nowrap"
            >
              {save.audioEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span>Ton: {save.audioEnabled ? 'AN' : 'AUS'}</span>
            </button>

            <button
              onClick={onToggleFullscreen}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700/80 transition cursor-pointer whitespace-nowrap"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-slate-300 shrink-0" />
              ) : (
                <Maximize2 className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span>{isFullscreen ? 'Fenster' : 'Vollbild'}</span>
            </button>
          </div>

          {!isInstalled && isInstallable && (
            <button
              onClick={() => void install()}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800/70 hover:bg-slate-700 text-sky-300 text-xs font-semibold border border-sky-500/35 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Als App installieren</span>
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              onClick={() => setShowIOSGuide((v) => !v)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800/60 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700/70 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Auf iPhone / iPad installieren</span>
            </button>
          )}

          {showIOSGuide && (
            <p className="text-xs text-slate-300 bg-[#0b0f16] border border-slate-700 rounded-lg p-3 leading-relaxed">
              Tippe in Safari auf Teilen und wähle „Zum Home-Bildschirm“.
            </p>
          )}

          {isPause && onReturnToTitle && (
            <button
              onClick={onReturnToTitle}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-800 transition cursor-pointer"
            >
              Zum Hauptmenü
            </button>
          )}
        </div>

        {/* Bottom row: Reset + Quit Game */}
        <div className="mt-4 pt-4 border-t border-slate-800 space-y-2.5">
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-transparent hover:bg-slate-800/80 text-slate-400 hover:text-slate-200 text-xs font-medium transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Spielstand zurücksetzen</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-rose-950/50 border border-rose-800/70 rounded-xl p-2">
              <span className="text-xs text-rose-200 flex-1 pl-1">Wirklich alles löschen?</span>
              <button
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Ja
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-semibold cursor-pointer"
              >
                Nein
              </button>
            </div>
          )}

          {/* Requested "Spiel verlassen" menu entry */}
          <button
            onClick={onExitGame}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-950/65 hover:bg-rose-900/80 border border-rose-700/70 text-rose-200 text-sm font-semibold transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Spiel verlassen</span>
          </button>
        </div>

        {/* Short control line */}
        <p className="mt-4 text-center text-[11px] text-slate-500">
          A/D oder Pfeile: Laufen · W/Leertaste: Sprung · Shift: Sprint · F: Lampe · E: Aktion · Q: Medkit
        </p>
      </div>
    </div>
  );
}
