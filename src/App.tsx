import { useCallback, useEffect, useRef, useState } from 'react';
import { Hud } from './components/Hud';
import { LevelSelectModal } from './components/LevelSelectModal';
import { MainMenu } from './components/MainMenu';
import {
  ExitedScreen,
  GameOverModal,
  LevelCompleteModal,
  PuzzleModal,
  TerminalModal,
} from './components/Modals';
import { audio } from './game/audio';
import { BunkerGameEngine } from './game/engine';
import { ActivePuzzle, DifficultyMode, HudSnapshot, SaveState } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BunkerGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [saveSnapshot, setSaveSnapshot] = useState<SaveState | null>(null);
  const [showTerminal, setShowTerminal] = useState(false);
  const [activePuzzle, setActivePuzzle] = useState<ActivePuzzle | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  const syncSave = useCallback(() => {
    if (engineRef.current) {
      setSaveSnapshot(engineRef.current.getSave());
    }
  }, []);

  useEffect(() => {
    try {
      const touch =
        typeof window !== 'undefined' &&
        ('ontouchstart' in window ||
          navigator.maxTouchPoints > 0 ||
          (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches));
      setIsTouchDevice(touch);
    } catch {
      setIsTouchDevice(true);
    }

    // Register service worker safely after load (relative path works on GitHub Pages subpaths)
    if ('serviceWorker' in navigator) {
      window.setTimeout(() => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
      }, 300);
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      setInitError('Canvas-Element nicht gefunden.');
      return;
    }

    let engine: BunkerGameEngine;
    try {
      engine = new BunkerGameEngine(canvas, {
        onHudUpdate: (snapshot, save) => {
          setHud(snapshot);
          setSaveSnapshot(save);
        },
        onOpenTerminal: () => {
          if (engineRef.current) setSaveSnapshot(engineRef.current.getSave());
          setShowTerminal(true);
        },
        onOpenPuzzle: (puzzle) => {
          setActivePuzzle(puzzle);
        },
      });
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Spiel konnte nicht gestartet werden.');
      return;
    }

    engineRef.current = engine;
    setSaveSnapshot(engine.getSave());
    engine.start();

    // Handle PWA manifest shortcut deep links
    try {
      const action = new URLSearchParams(window.location.search).get('action');
      if (action === 'play') {
        engine.startGame();
        window.history.replaceState({}, '', window.location.pathname);
      } else if (action === 'levels') {
        engine.openLevelSelect();
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // ignore invalid URLs in restricted webviews
    }

    const handleResize = () => engine.resize();
    const handleOrientation = () => window.setTimeout(handleResize, 150);
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientation);
    document.addEventListener('fullscreenchange', handleFsChange);

    // Ensure proper dimensions after Android TWA edge-to-edge layout settles
    const settleTimer1 = window.setTimeout(handleResize, 120);
    const settleTimer2 = window.setTimeout(handleResize, 450);

    return () => {
      window.clearTimeout(settleTimer1);
      window.clearTimeout(settleTimer2);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientation);
      document.removeEventListener('fullscreenchange', handleFsChange);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;

      // Don't hijack keys when typing in keypad or level input
      if (activePuzzle || showTerminal) {
        if (e.key === 'Escape') {
          setShowTerminal(false);
          setActivePuzzle(null);
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a') {
        eng.setInput({ left: true });
      } else if (key === 'arrowright' || key === 'd') {
        eng.setInput({ right: true });
      } else if (key === 'shift') {
        eng.setInput({ sprint: true });
      } else if (key === 'arrowup' || key === 'w' || key === ' ') {
        if (e.key === ' ') e.preventDefault();
        eng.setInput({ jumpHeld: true });
        eng.triggerJump();
      } else if (key === 'f') {
        eng.toggleFlashlight();
      } else if (key === 'e' || key === 'enter') {
        if (hud?.screen === 'playing') eng.triggerInteract();
      } else if (key === 'q') {
        eng.useMedkit();
      } else if (key === 'escape') {
        if (hud?.screen === 'playing') eng.pauseGame();
        else if (hud?.screen === 'paused') eng.resumeGame();
        else if (hud?.screen === 'level_select') eng.openMenu();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a') eng.setInput({ left: false });
      else if (key === 'arrowright' || key === 'd') eng.setInput({ right: false });
      else if (key === 'shift') eng.setInput({ sprint: false });
      else if (key === 'arrowup' || key === 'w' || key === ' ') eng.setInput({ jumpHeld: false });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activePuzzle, showTerminal, hud?.screen]);

  const handleToggleFullscreen = () => {
    const docEl = document.documentElement;
    if (!document.fullscreenElement) {
      docEl.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
    window.setTimeout(() => engineRef.current?.resize(), 150);
  };

  const handleChangeDifficulty = (mode: DifficultyMode) => {
    engineRef.current?.setDifficulty(mode);
    syncSave();
  };

  const showTouch =
    saveSnapshot?.showTouchControls !== null && saveSnapshot?.showTouchControls !== undefined
      ? saveSnapshot.showTouchControls
      : isTouchDevice;

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#0c1018]">
      <canvas ref={canvasRef} className="block w-full h-full" />

      {initError && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0c1018] p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-slate-100 mb-2">Startfehler</h2>
          <p className="text-sm text-rose-300 mb-4 max-w-sm">{initError}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold cursor-pointer"
          >
            Neu laden
          </button>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {hud && saveSnapshot && hud.screen === 'playing' && (
        <Hud
          hud={hud}
          audioEnabled={saveSnapshot.audioEnabled}
          showTouch={showTouch}
          onPause={() => engineRef.current?.pauseGame()}
          onToggleAudio={() => {
            engineRef.current?.toggleAudio();
            syncSave();
          }}
          onUseMedkit={() => engineRef.current?.useMedkit()}
          onTouchMove={(dir, down) => {
            engineRef.current?.setInput(dir === 'left' ? { left: down } : { right: down });
          }}
          onTouchSprint={(down) => engineRef.current?.setInput({ sprint: down })}
          onTouchJump={(down) => {
            engineRef.current?.setInput({ jumpHeld: down });
            if (down) engineRef.current?.triggerJump();
          }}
          onTouchFlashlight={() => engineRef.current?.toggleFlashlight()}
          onTouchInteract={() => engineRef.current?.triggerInteract()}
        />
      )}

      {/* Main Menu / Pause Menu */}
      {hud && saveSnapshot && (hud.screen === 'menu' || hud.screen === 'paused') && !showTerminal && !activePuzzle && (
        <MainMenu
          isPause={hud.screen === 'paused'}
          save={saveSnapshot}
          isFullscreen={isFullscreen}
          onStartOrResume={() => {
            if (hud.screen === 'paused') engineRef.current?.resumeGame();
            else engineRef.current?.startGame();
          }}
          onOpenLevelSelect={() => engineRef.current?.openLevelSelect()}
          onOpenTerminal={() => {
            syncSave();
            setShowTerminal(true);
          }}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleAudio={() => {
            engineRef.current?.toggleAudio();
            syncSave();
          }}
          onChangeDifficulty={handleChangeDifficulty}
          onResetSave={() => {
            engineRef.current?.resetProgress();
            syncSave();
          }}
          onExitGame={() => engineRef.current?.exitGame()}
          onReturnToTitle={hud.screen === 'paused' ? () => engineRef.current?.openMenu() : undefined}
        />
      )}

      {/* 220-Level Selector */}
      {hud && saveSnapshot && hud.screen === 'level_select' && (
        <LevelSelectModal
          save={saveSnapshot}
          onSelectLevel={(num) => engineRef.current?.startGame(num)}
          onToggleFreeAccess={(enabled) => {
            engineRef.current?.toggleFreeAccess(enabled);
            syncSave();
          }}
          onClose={() => engineRef.current?.openMenu()}
        />
      )}

      {/* Upgrade Terminal */}
      {showTerminal && saveSnapshot && (
        <TerminalModal
          save={saveSnapshot}
          onUpgrade={(kind) => {
            engineRef.current?.applyUpgrade(kind);
            syncSave();
          }}
          onClose={() => setShowTerminal(false)}
        />
      )}

      {/* Keypad Puzzle Modal */}
      {activePuzzle && (
        <PuzzleModal
          puzzle={activePuzzle}
          onKeyTone={(k) => audio.playKeypad(k)}
          onSubmit={(code) => engineRef.current?.submitPuzzleCode(activePuzzle.doorId, code) ?? false}
          onClose={() => setActivePuzzle(null)}
        />
      )}

      {/* Level Complete Modal */}
      {hud && hud.screen === 'level_complete' && (
        <LevelCompleteModal
          hud={hud}
          onNext={() => engineRef.current?.nextLevel()}
          onMenu={() => engineRef.current?.openMenu()}
        />
      )}

      {/* Game Over Modal */}
      {hud && hud.screen === 'game_over' && (
        <GameOverModal
          hud={hud}
          onRetry={() => engineRef.current?.retryLevel()}
          onMenu={() => engineRef.current?.openMenu()}
        />
      )}

      {/* Exited / Shutdown Screen */}
      {hud && saveSnapshot && hud.screen === 'exited' && (
        <ExitedScreen
          levelNumber={saveSnapshot.currentLevel}
          completedCount={saveSnapshot.completedLevels.length}
          onRelaunch={() => engineRef.current?.relaunchFromExit()}
        />
      )}
    </div>
  );
}
