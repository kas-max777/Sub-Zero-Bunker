import {
  AlertTriangle,
  BatteryCharging,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Cog,
  Flashlight,
  Hand,
  Heart,
  KeyRound,
  Menu,
  Package,
  Plug,
  PlusSquare,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface HudProps {
  hud: HudSnapshot;
  audioEnabled: boolean;
  showTouch: boolean;
  onPause: () => void;
  onToggleAudio: () => void;
  onUseMedkit: () => void;
  onTouchMove: (dir: 'left' | 'right', down: boolean) => void;
  onTouchSprint: (down: boolean) => void;
  onTouchJump: (down: boolean) => void;
  onTouchFlashlight: () => void;
  onTouchInteract: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function Hud({
  hud,
  audioEnabled,
  showTouch,
  onPause,
  onToggleAudio,
  onUseMedkit,
  onTouchMove,
  onTouchSprint,
  onTouchJump,
  onTouchFlashlight,
  onTouchInteract,
}: HudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));

  return (
    <>
      {/* TOP HUD */}
      <div
        className="fixed top-0 inset-x-0 z-20 pointer-events-none px-3 sm:px-4 flex flex-col gap-2"
        style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          {/* Vital bars */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-3 bg-[#0d131d]/90 border border-slate-700/80 rounded-xl px-3 py-2 shadow-lg">
            {/* HP */}
            <div className="flex items-center gap-1.5">
              <Heart className={`w-3.5 h-3.5 ${hpPct <= 30 ? 'text-rose-400 animate-hazard' : 'text-emerald-400'}`} />
              <div className="w-12 sm:w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${hpPct <= 30 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] font-bold text-slate-200 w-7">{hud.hp}</span>
            </div>

            {/* O2 */}
            <div className="flex items-center gap-1.5">
              <Wind className={`w-3.5 h-3.5 ${hud.o2 <= 25 ? 'text-rose-400 animate-hazard' : 'text-sky-400'}`} />
              <div className="w-12 sm:w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${hud.o2 <= 25 ? 'bg-rose-500' : 'bg-sky-400'}`}
                  style={{ width: `${hud.o2}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] font-bold text-slate-200 w-8">{hud.o2}%</span>
            </div>

            {/* Battery */}
            <div className="flex items-center gap-1.5">
              <BatteryCharging className={`w-3.5 h-3.5 ${hud.battery <= 20 ? 'text-rose-400' : 'text-amber-400'}`} />
              <div className="w-10 sm:w-14 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${hud.battery <= 20 ? 'bg-rose-500' : 'bg-amber-400'}`}
                  style={{ width: `${hud.battery}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] font-bold text-slate-200 w-8">{hud.battery}%</span>
            </div>
          </div>

          {/* Right cluster: Resources + Menu */}
          <div className="pointer-events-auto flex items-center gap-2 bg-[#0d131d]/90 border border-slate-700/80 rounded-xl px-3 py-1.5 shadow-lg">
            <div className="hidden sm:flex items-center gap-2.5 text-xs font-mono-num text-slate-200 pr-2 border-r border-slate-700/80">
              <span className="flex items-center gap-1" title="Metallschrott">
                <Cog className="w-3.5 h-3.5 text-slate-400" />
                {hud.scrap}
              </span>
              <span className="flex items-center gap-1" title="Konserven">
                <Package className="w-3.5 h-3.5 text-orange-400" />
                {hud.food}
              </span>
              <span className="flex items-center gap-1" title="Sicherungen">
                <Plug className="w-3.5 h-3.5 text-amber-400" />
                {hud.fuse}
              </span>
              {hud.keycard > 0 && (
                <span className="flex items-center gap-1 text-violet-300" title="Keycards">
                  <KeyRound className="w-3.5 h-3.5" />
                  {hud.keycard}
                </span>
              )}
            </div>

            <button
              onClick={onUseMedkit}
              title="Medkit verwenden (Q)"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono-num font-bold border transition cursor-pointer ${
                hud.medkit > 0
                  ? 'bg-emerald-950/70 border-emerald-600/60 text-emerald-300 hover:bg-emerald-900/70'
                  : 'bg-slate-800/60 border-slate-700 text-slate-500'
              }`}
            >
              <PlusSquare className="w-3.5 h-3.5" />
              <span>{hud.medkit}</span>
            </button>

            <button
              onClick={onToggleAudio}
              aria-label="Ton umschalten"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              {audioEnabled ? <Volume2 className="w-4 h-4 text-sky-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>

            <button
              onClick={onPause}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Menu className="w-3.5 h-3.5" />
              <span>Menü</span>
            </button>
          </div>
        </div>

        {/* Second slim line: Level label, progress, and timer */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 bg-[#0d131d]/82 border border-slate-800 rounded-lg px-3 py-1 text-[11px]">
            <span className="font-mono-num font-bold text-slate-100">
              LVL {hud.levelNumber}/{hud.totalLevels}
            </span>
            <span className="text-slate-400 hidden sm:inline">·</span>
            <span className="text-slate-300 hidden sm:inline">{hud.sectorName}</span>
            <div className="w-16 sm:w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-200"
                style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
              />
            </div>
          </div>

          {hud.levelTimer !== null && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-mono-num text-xs font-bold border ${
                hud.levelTimer <= 15
                  ? 'bg-rose-950/90 border-rose-500 text-rose-200 animate-hazard'
                  : 'bg-amber-950/85 border-amber-500/70 text-amber-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTime(hud.levelTimer)}</span>
            </div>
          )}
        </div>

        {/* Active Emergency Alert Banner */}
        {hud.emergencyActive && !hud.emergencyResolved && (
          <div className="self-center flex items-center gap-2 px-4 py-1.5 rounded-xl bg-rose-950/92 border border-rose-500 text-rose-100 text-xs font-bold shadow-lg animate-hazard">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{hud.emergencyLabel}</span>
          </div>
        )}

        {/* Toast feedback message */}
        {hud.message && (
          <div className="self-center mt-1 px-4 py-1.5 rounded-xl bg-[#0f172a]/92 border border-sky-500/60 text-slate-100 text-xs font-medium shadow-lg text-center max-w-[90vw]">
            {hud.message}
          </div>
        )}
      </div>

      {/* TOUCH CONTROLS (Mobile / Tablet / Toggled) */}
      {showTouch && (
        <div
          className="fixed bottom-0 inset-x-0 z-30 flex items-end justify-between pointer-events-none select-none"
          style={{
            paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
            paddingLeft: 'max(18px, env(safe-area-inset-left))',
            paddingRight: 'max(18px, env(safe-area-inset-right))',
          }}
        >
          {/* Left movement group */}
          <div className="flex items-center gap-2.5 pointer-events-auto">
            <button
              aria-label="Links"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchMove('left', true);
              }}
              onPointerUp={() => onTouchMove('left', false)}
              onPointerCancel={() => onTouchMove('left', false)}
              onPointerLeave={() => onTouchMove('left', false)}
              className="w-14 h-14 rounded-full bg-slate-900/80 border-2 border-slate-400/80 text-white flex items-center justify-center active:bg-sky-500/50 active:border-sky-400"
            >
              <ChevronLeft className="w-7 h-7" />
            </button>
            <button
              aria-label="Rechts"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchMove('right', true);
              }}
              onPointerUp={() => onTouchMove('right', false)}
              onPointerCancel={() => onTouchMove('right', false)}
              onPointerLeave={() => onTouchMove('right', false)}
              className="w-14 h-14 rounded-full bg-slate-900/80 border-2 border-slate-400/80 text-white flex items-center justify-center active:bg-sky-500/50 active:border-sky-400"
            >
              <ChevronRight className="w-7 h-7" />
            </button>
          </div>

          {/* Right action group */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              aria-label="Sprint"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchSprint(true);
              }}
              onPointerUp={() => onTouchSprint(false)}
              onPointerCancel={() => onTouchSprint(false)}
              onPointerLeave={() => onTouchSprint(false)}
              className="w-11 h-11 rounded-full bg-slate-900/80 border border-slate-400/70 text-amber-300 flex items-center justify-center active:bg-amber-500/40"
            >
              <Zap className="w-5 h-5" />
            </button>
            <button
              aria-label="Taschenlampe"
              onClick={onTouchFlashlight}
              className={`w-11 h-11 rounded-full border flex items-center justify-center ${
                hud.flashlight
                  ? 'bg-sky-900/75 border-sky-400 text-sky-200'
                  : 'bg-slate-900/80 border-slate-500 text-slate-400'
              }`}
            >
              <Flashlight className="w-5 h-5" />
            </button>
            <button
              aria-label="Interagieren"
              onClick={onTouchInteract}
              className={`w-12 h-12 rounded-full border-2 flex items-center justify-center ${
                hud.nearPrompt
                  ? 'bg-emerald-700/85 border-emerald-300 text-white'
                  : 'bg-slate-900/80 border-slate-400/80 text-slate-200'
              }`}
            >
              <Hand className="w-5 h-5" />
            </button>
            <button
              aria-label="Springen"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchJump(true);
              }}
              onPointerUp={() => onTouchJump(false)}
              onPointerCancel={() => onTouchJump(false)}
              onPointerLeave={() => onTouchJump(false)}
              className="w-14 h-14 rounded-full bg-slate-900/80 border-2 border-slate-400/80 text-white flex items-center justify-center active:bg-sky-500/50 active:border-sky-400"
            >
              <ChevronUp className="w-7 h-7" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
