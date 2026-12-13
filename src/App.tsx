import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BEST_RECORDS_STORAGE_KEY,
  DOOF_REQUIRED_MASS,
  FOOD_TIERS,
  START_MASS,
} from './game/constants';
import { createInitialWorld, stepWorld } from './game/engine';
import { renderWorld } from './game/renderer';
import { soundEngine } from './game/soundEngine';
import { BestRecords, GamePhase, GameWorld, InputState, RunStats } from './game/types';

function loadBestRecords(): BestRecords {
  try {
    const raw = localStorage.getItem(BEST_RECORDS_STORAGE_KEY);
    if (!raw) {
      return { fastestVictorySec: null, mostPeopleStomped: 0, heaviestMass: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<BestRecords>;
    return {
      fastestVictorySec:
        typeof parsed.fastestVictorySec === 'number' ? parsed.fastestVictorySec : null,
      mostPeopleStomped:
        typeof parsed.mostPeopleStomped === 'number' ? parsed.mostPeopleStomped : 0,
      heaviestMass: typeof parsed.heaviestMass === 'number' ? parsed.heaviestMass : 0,
    };
  } catch {
    return { fastestVictorySec: null, mostPeopleStomped: 0, heaviestMass: 0 };
  }
}

function saveBestRecords(records: BestRecords): void {
  try {
    localStorage.setItem(BEST_RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

function formatDuration(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<GameWorld>(createInitialWorld('TITLE_MENU'));
  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    jumpPressed: false,
    jumpHeld: false,
    slamPressed: false,
  });

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [muted, setMuted] = useState<boolean>(false);
  const [hudStats, setHudStats] = useState<RunStats>(worldRef.current.stats);
  const [banner, setBanner] = useState<{ title: string; sub: string | null } | null>(null);
  const [bestRecords, setBestRecords] = useState<BestRecords>(() => loadBestRecords());

  const startNewRun = useCallback(() => {
    soundEngine.init();
    const fresh = createInitialWorld('PLAYING');
    worldRef.current = fresh;
    inputRef.current = {
      left: false,
      right: false,
      jumpPressed: false,
      jumpHeld: false,
      slamPressed: false,
    };
    setHudStats({ ...fresh.stats });
    setBanner(
      fresh.bannerText
        ? { title: fresh.bannerText, sub: fresh.bannerSubtext }
        : null
    );
    setPhase('PLAYING');
  }, []);

  const togglePause = useCallback(() => {
    const w = worldRef.current;
    if (w.phase === 'PLAYING') {
      w.phase = 'PAUSED';
      setPhase('PAUSED');
    } else if (w.phase === 'PAUSED') {
      w.phase = 'PLAYING';
      setPhase('PLAYING');
    }
  }, []);

  const toggleMute = useCallback(() => {
    soundEngine.init();
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    setMuted(next);
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      soundEngine.init();

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (worldRef.current.phase === 'PLAYING' || worldRef.current.phase === 'PAUSED') {
          togglePause();
        }
        return;
      }

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') inputRef.current.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') inputRef.current.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        if (!e.repeat) inputRef.current.jumpPressed = true;
        inputRef.current.jumpHeld = true;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (!e.repeat) inputRef.current.slamPressed = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') inputRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') inputRef.current.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        inputRef.current.jumpHeld = false;
      }
    };

    const onBlur = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.jumpHeld = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [togglePause]);

  // Main animation & simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let victoryRecorded = false;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const world = worldRef.current;
      if (world.phase === 'PLAYING') {
        const updatedPhase = stepWorld(world, dt, inputRef.current);
        // Clear one-shot edge triggers after step
        inputRef.current.jumpPressed = false;
        inputRef.current.slamPressed = false;

        if (updatedPhase === 'VICTORY' && !victoryRecorded) {
          victoryRecorded = true;
          setPhase('VICTORY');
          setHudStats({ ...world.stats });
          setBestRecords((prev) => {
            const next: BestRecords = {
              fastestVictorySec:
                prev.fastestVictorySec === null
                  ? world.stats.elapsedSeconds
                  : Math.min(prev.fastestVictorySec, world.stats.elapsedSeconds),
              mostPeopleStomped: Math.max(prev.mostPeopleStomped, world.stats.peopleStomped),
              heaviestMass: Math.max(prev.heaviestMass, Math.round(world.stats.mass)),
            };
            saveBestRecords(next);
            return next;
          });
        }
      } else if (world.phase === 'TITLE_MENU') {
        victoryRecorded = false;
      }

      if (world.phase === 'PLAYING' && victoryRecorded) {
        victoryRecorded = false;
      }

      // Render canvas at crisp DPR
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(1, Math.round(rect.width * dpr));
        const targetH = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderWorld(ctx, world, rect.width, rect.height, now / 1000);
        }
      }

      // Throttle React HUD updates (~15Hz) so canvas stays 60fps smooth
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.065) {
        hudSyncAccum = 0;
        if (world.phase === 'PLAYING') {
          setHudStats({ ...world.stats });
          if (world.bannerText && world.bannerTimer > 0) {
            setBanner({ title: world.bannerText, sub: world.bannerSubtext });
          } else {
            setBanner(null);
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const massProgress = Math.min(
    100,
    Math.max(
      0,
      ((hudStats.mass - START_MASS) / (DOOF_REQUIRED_MASS - START_MASS)) * 100
    )
  );
  const currentFoodDef =
    FOOD_TIERS[Math.min(FOOD_TIERS.length - 1, Math.max(0, hudStats.unlockedFoodCount - 1))];
  const doofReady = hudStats.mass >= DOOF_REQUIRED_MASS;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Live 2D Physics Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Top HUD Bar (Clean, single-row, tabular-nums, zero pill clutter) */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 bg-slate-950/80 px-4 py-2.5 text-slate-50 backdrop-blur-sm border-b border-slate-800/80">
        {/* Left: Game title + Mass / Weight Class */}
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-amber-400 whitespace-nowrap shrink-0">
            Belly Bounce
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">
            /
          </span>
          <div className="flex items-baseline gap-2 text-xs sm:text-sm whitespace-nowrap truncate">
            <span className="font-mono-nums font-bold text-white">
              {Math.round(hudStats.mass)} kg
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-200 font-medium truncate">
              {hudStats.currentTierName}
            </span>
          </div>
        </div>

        {/* Center: Progress bar toward Doofenshmirtz Stomp Mass */}
        <div className="hidden md:flex flex-col gap-1 w-full max-w-sm">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-300">
            <span>Food Tier: {currentFoodDef.name}</span>
            <span className="font-mono-nums text-amber-300">
              {doofReady
                ? 'DOOF VULNERABLE!'
                : `${Math.round(hudStats.mass)} / ${DOOF_REQUIRED_MASS} kg`}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-150 ${
                doofReady ? 'bg-purple-400' : 'bg-amber-400'
              }`}
              style={{ width: `${massProgress}%` }}
            />
          </div>
        </div>

        {/* Right: Stomped counter + Audio & Pause controls */}
        <div className="pointer-events-auto flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
            <span>Pancaked:</span>
            <span className="font-mono-nums font-bold text-emerald-400">
              {hudStats.peopleStomped}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <>
              <button
                type="button"
                onClick={togglePause}
                aria-label={phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                {phase === 'PAUSED' ? (
                  <Play className="h-4 w-4" />
                ) : (
                  <Pause className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={startNewRun}
                aria-label="Restart game"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Unlock / Milestone Notification Toast below HUD */}
      {phase === 'PLAYING' && banner && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-10 text-center px-5 py-2.5 rounded-xl bg-slate-950/90 border border-amber-400/40 shadow-lg">
          <div className="font-display text-base sm:text-lg font-extrabold text-amber-300 whitespace-nowrap">
            {banner.title}
          </div>
          {banner.sub && (
            <div className="text-xs text-slate-200 mt-0.5">{banner.sub}</div>
          )}
        </div>
      )}

      {/* Touch / On-Screen Movement Controls (shown during active play for mobile/tablet) */}
      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-20 flex items-end justify-between md:hidden">
          <div className="pointer-events-auto flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={() => {
                soundEngine.init();
                inputRef.current.left = true;
              }}
              onPointerUp={() => {
                inputRef.current.left = false;
              }}
              onPointerLeave={() => {
                inputRef.current.left = false;
              }}
              onPointerCancel={() => {
                inputRef.current.left = false;
              }}
              className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-900/80 border border-slate-700 text-white active:bg-amber-500 active:text-slate-950"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={() => {
                soundEngine.init();
                inputRef.current.right = true;
              }}
              onPointerUp={() => {
                inputRef.current.right = false;
              }}
              onPointerLeave={() => {
                inputRef.current.right = false;
              }}
              onPointerCancel={() => {
                inputRef.current.right = false;
              }}
              className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-900/80 border border-slate-700 text-white active:bg-amber-500 active:text-slate-950"
            >
              <ArrowRight className="h-6 w-6" />
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Belly Slam"
              onPointerDown={() => {
                soundEngine.init();
                inputRef.current.slamPressed = true;
              }}
              className="flex h-14 w-14 items-center justify-center rounded-xl bg-rose-600/90 border border-rose-400/50 text-white active:bg-rose-400 active:text-slate-950"
            >
              <ArrowDown className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Jump"
              onPointerDown={() => {
                soundEngine.init();
                inputRef.current.jumpPressed = true;
                inputRef.current.jumpHeld = true;
              }}
              onPointerUp={() => {
                inputRef.current.jumpHeld = false;
              }}
              onPointerLeave={() => {
                inputRef.current.jumpHeld = false;
              }}
              onPointerCancel={() => {
                inputRef.current.jumpHeld = false;
              }}
              className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500 border border-amber-300 text-slate-950 active:bg-amber-300"
            >
              <ArrowUp className="h-6 w-6" />
            </button>
          </div>
        </div>
      )}

      {/* Title Menu Overlay */}
      {phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-700/80 p-7 sm:p-9 shadow-2xl">
            <div className="text-xs font-medium text-amber-400">
              Danville Physics Arcade · Operation Doof
            </div>
            <h1 className="font-display mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-white [text-wrap:balance]">
              Start with Pizza. Crush Doofenshmirtz.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              Begin as a skinny pizza nibbler, unlock wilder foods with every bite,
              wobble heavier across town to pancake bigger crowds, and reach{' '}
              <span className="font-mono-nums font-bold text-amber-300">
                {DOOF_REQUIRED_MASS} kg
              </span>{' '}
              to belly-slam Dr. Heinz Doofenshmirtz himself.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 text-xs sm:text-sm text-slate-300 border-t border-b border-slate-800 py-4">
              <div>
                <span className="font-semibold text-white">Move:</span> A / D or Arrow
                Keys
              </div>
              <div>
                <span className="font-semibold text-white">Jump:</span> W / Up / Space
              </div>
              <div>
                <span className="font-semibold text-white">Belly Slam:</span> S or Down
                in mid-air
              </div>
              <div>
                <span className="font-semibold text-white">Goal:</span> Dodging Salad,
                Stomp Doof
              </div>
            </div>

            {bestRecords.heaviestMass > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono-nums">
                <span>Best Mass: {bestRecords.heaviestMass} kg</span>
                <span aria-hidden="true">·</span>
                <span>Most Pancaked: {bestRecords.mostPeopleStomped}</span>
                {bestRecords.fastestVictorySec !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Fastest Win: {formatDuration(bestRecords.fastestVictorySec)}</span>
                  </>
                )}
              </div>
            )}

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={startNewRun}
                className="inline-flex items-center justify-center rounded-xl bg-amber-400 px-6 py-3 font-display text-base font-extrabold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
              >
                Start Game
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{muted ? 'Sound Off' : 'Sound On'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-7 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-white">
              Snack Break
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Current Mass:{' '}
              <span className="font-mono-nums font-bold text-amber-300">
                {Math.round(hudStats.mass)} kg
              </span>{' '}
              · Pancaked:{' '}
              <span className="font-mono-nums font-bold text-emerald-400">
                {hudStats.peopleStomped}
              </span>
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={togglePause}
                className="rounded-xl bg-amber-400 px-5 py-2.5 font-display text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={startNewRun}
                className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Restart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Modal */}
      {phase === 'VICTORY' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-purple-400/50 p-7 sm:p-8 shadow-2xl">
            <div className="text-xs font-semibold text-purple-300">
              Dr. Heinz Doofenshmirtz Pancaked!
            </div>
            <h2 className="font-display mt-1 text-3xl font-extrabold text-white [text-wrap:balance]">
              Curse You, Mega-Chonk!
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              You ate your way from a humble slice of pizza to flatten Evil Inc. in
              record wobbling style.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-b border-slate-800 py-4 text-sm">
              <div>
                <div className="text-xs text-slate-400">Final Mass</div>
                <div className="font-mono-nums text-xl font-bold text-amber-300">
                  {Math.round(hudStats.mass)} kg
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">People Pancaked</div>
                <div className="font-mono-nums text-xl font-bold text-emerald-400">
                  {hudStats.peopleStomped}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Bites Devoured</div>
                <div className="font-mono-nums text-lg font-bold text-white">
                  {hudStats.bitesTaken}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Clear Time</div>
                <div className="font-mono-nums text-lg font-bold text-white">
                  {formatDuration(hudStats.elapsedSeconds)}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={startNewRun}
                className="inline-flex items-center justify-center rounded-xl bg-amber-400 px-6 py-3 font-display text-base font-extrabold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
