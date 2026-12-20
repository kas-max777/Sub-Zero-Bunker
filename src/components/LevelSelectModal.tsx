import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flame, Lock, X } from 'lucide-react';
import { getLevelMetaList, SECTORS } from '../game/levels';
import { SaveState, TOTAL_LEVELS } from '../game/types';

interface LevelSelectModalProps {
  save: SaveState;
  onSelectLevel: (levelNumber: number) => void;
  onToggleFreeAccess: (enabled: boolean) => void;
  onClose: () => void;
}

export function LevelSelectModal({
  save,
  onSelectLevel,
  onToggleFreeAccess,
  onClose,
}: LevelSelectModalProps) {
  const initialSector = useMemo(() => {
    const found = SECTORS.find((s) => save.currentLevel >= s.range[0] && save.currentLevel <= s.range[1]);
    return found?.id ?? 1;
  }, [save.currentLevel]);

  const [selectedSector, setSelectedSector] = useState<number>(initialSector);
  const [jumpInput, setJumpInput] = useState('');

  const allLevels = useMemo(() => getLevelMetaList(), []);
  const sectorInfo = SECTORS.find((s) => s.id === selectedSector) ?? SECTORS[0];
  const visibleLevels = useMemo(
    () => allLevels.filter((lv) => lv.sectorId === selectedSector),
    [allLevels, selectedSector]
  );

  const completedSet = useMemo(() => new Set(save.completedLevels), [save.completedLevels]);

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(jumpInput, 10);
    if (!Number.isNaN(num) && num >= 1 && num <= TOTAL_LEVELS) {
      if (save.freeAccess || num <= save.highestUnlockedLevel) {
        onSelectLevel(num);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a10]/88 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#101722] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-slate-50 leading-none">
              Level-Auswahl (1–{TOTAL_LEVELS})
            </h2>
            <p className="text-xs text-slate-400 mt-1 font-mono-num">
              Freigeschaltet bis Level {save.highestUnlockedLevel} · Abgeschlossen: {save.completedLevels.length} / {TOTAL_LEVELS}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Schließen"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sector tabs */}
        <div className="flex gap-1.5 overflow-x-auto bunker-scroll px-5 py-3 border-b border-slate-800/80 bg-[#0d131d]">
          {SECTORS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedSector(s.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                selectedSector === s.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Sektor {s.id}: {s.shortName} ({s.range[0]}–{s.range[1]})
            </button>
          ))}
        </div>

        {/* Sector description & controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#101722] border-b border-slate-800/60">
          <p className="text-xs text-slate-300">{sectorInfo.description}</p>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={save.freeAccess}
                onChange={(e) => onToggleFreeAccess(e.target.checked)}
                className="accent-sky-500 w-4 h-4 rounded"
              />
              <span>Alle 220 Levels öffnen</span>
            </label>
            <form onSubmit={handleQuickJump} className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={TOTAL_LEVELS}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                placeholder="Nr."
                className="w-16 px-2 py-1 text-xs rounded-md bg-[#0b0f16] border border-slate-700 text-slate-100 font-mono-num focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-700 hover:bg-slate-600 text-slate-100 cursor-pointer"
              >
                Start
              </button>
            </form>
          </div>
        </div>

        {/* Level grid */}
        <div className="flex-1 overflow-y-auto bunker-scroll p-5">
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2.5">
            {visibleLevels.map((lv) => {
              const unlocked = save.freeAccess || lv.number <= save.highestUnlockedLevel;
              const completed = completedSet.has(lv.number);
              const isCurrent = lv.number === save.currentLevel;

              return (
                <button
                  key={lv.number}
                  disabled={!unlocked}
                  onClick={() => unlocked && onSelectLevel(lv.number)}
                  title={`Level ${lv.number}: ${lv.name}`}
                  className={`relative flex flex-col items-start justify-between min-h-[68px] p-2.5 rounded-xl border text-left transition ${
                    !unlocked
                      ? 'bg-[#0b0f16] border-slate-800/70 text-slate-600 cursor-not-allowed'
                      : isCurrent
                      ? 'bg-sky-950/70 border-sky-400 text-sky-50 cursor-pointer'
                      : completed
                      ? 'bg-emerald-950/35 border-emerald-700/70 text-slate-100 hover:bg-emerald-950/60 cursor-pointer'
                      : lv.isBoss
                      ? 'bg-rose-950/40 border-rose-700/70 text-rose-100 hover:bg-rose-950/65 cursor-pointer'
                      : 'bg-slate-800/70 border-slate-700 text-slate-100 hover:bg-slate-700/90 cursor-pointer'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span className="font-mono-num text-sm font-bold">{lv.number}</span>
                    {!unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-600" />
                    ) : completed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : lv.isBoss ? (
                      <Flame className="w-3.5 h-3.5 text-rose-400" />
                    ) : lv.hasEmergency ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    ) : null}
                  </div>
                  <div className="text-[10px] leading-tight text-slate-400 truncate w-full mt-1">
                    {lv.isBoss ? 'Notfall-Sektor' : lv.isCritical ? 'Kritisch' : lv.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
