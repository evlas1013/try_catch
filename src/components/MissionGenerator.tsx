import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  History,
  Link2,
  RotateCcw,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import {
  GENRES,
  JOBS,
  PROPS,
  SUB_GENRES,
  THE_CATCHES,
  TRAITS,
  TRAIT_TWOS,
} from '../data/prompts';
import type { LockableSlot, Mission, MissionMode, SlotLocks } from '../types/mission';
import {
  calculateCombinations,
  formatCombinationCount,
  type MissionFilters,
} from '../utils/missionGenerator';
import { SlatePreviewCard } from './SlatePreviewCard';
import { TubeModule } from './TubeModule';

interface MissionGeneratorProps {
  mission: Mission;
  officialMission: Mission | null;
  mode: MissionMode;
  history: Mission[];
  filters: MissionFilters;
  locks: SlotLocks;
  onModeChange: (mode: MissionMode) => void;
  onFiltersChange: (next: MissionFilters) => void;
  onToggleLock: (slot: LockableSlot) => void;
  onDialStep: (slot: LockableSlot, delta: 1 | -1) => void;
  onResetLocks: () => void;
  onRegenerate: () => void;
  onAcceptOfficial: () => void;
  onForfeitOfficial: () => void;
  onSelectHistory: (mission: Mission) => void;
}

const SLOT_ORDER: LockableSlot[] = [
  'subGenre',
  'genre',
  'character',
  'twist',
  'catchRule',
  'prop',
];

const PATCH_CABLES: {
  slot: LockableSlot;
  color: string;
  glow: string;
  jackRatio: number;
}[] = [
  { slot: 'subGenre', color: '#eab308', glow: '#fef08a', jackRatio: 0.14 },
  { slot: 'twist', color: '#22c55e', glow: '#86efac', jackRatio: 0.28 },
  { slot: 'genre', color: '#ef4444', glow: '#fca5a5', jackRatio: 0.43 },
  { slot: 'catchRule', color: '#f97316', glow: '#fdba74', jackRatio: 0.57 },
  { slot: 'prop', color: '#a855f7', glow: '#d8b4fe', jackRatio: 0.72 },
  { slot: 'character', color: '#3b82f6', glow: '#93c5fd', jackRatio: 0.86 },
];

interface CableGeometry {
  slot: LockableSlot;
  color: string;
  glow: string;
  path: string;
  outX: number;
  outY: number;
  outSide: 'left' | 'right' | 'bottom';
  jackX: number;
  jackY: number;
}

const SLOT_CYCLE_STOP_MS: Record<LockableSlot, number> = {
  subGenre: 1000,
  genre: 1960,
  character: 2920,
  twist: 3880,
  catchRule: 4840,
  prop: 5800,
};

const TRANSMIT_DURATION_MS = 1400;

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function getRandomPreviewForSlot(slot: LockableSlot): string {
  switch (slot) {
    case 'subGenre':
      return pickRandom(SUB_GENRES);
    case 'genre':
      return pickRandom(GENRES);
    case 'character':
      return `${pickRandom(TRAITS)} ${pickRandom(JOBS)}`;
    case 'twist':
      return pickRandom(TRAIT_TWOS).replace('[questProp]', pickRandom(PROPS));
    case 'catchRule':
      return pickRandom(THE_CATCHES).replace('[phraseToUse]', '...');
    case 'prop':
      return pickRandom(PROPS);
  }
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}

export function MissionGenerator({
  mission,
  officialMission,
  mode,
  history,
  filters,
  locks,
  onModeChange,
  onFiltersChange: _onFiltersChange,
  onToggleLock,
  onDialStep,
  onResetLocks,
  onRegenerate,
  onAcceptOfficial,
  onForfeitOfficial,
  onSelectHistory,
}: MissionGeneratorProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmForfeit, setConfirmForfeit] = useState(false);

  const [phase, setPhase] = useState<'idle' | 'cycling' | 'transmitting'>('idle');
  const [cyclingSlots, setCyclingSlots] = useState<Partial<Record<LockableSlot, boolean>>>({});
  const [transmittingSlots, setTransmittingSlots] = useState<Partial<Record<LockableSlot, boolean>>>(
    {},
  );
  const [assembledCount, setAssembledCount] = useState<number>(6);
  const [moduleReadouts, setModuleReadouts] = useState<Partial<Record<LockableSlot, string>>>({});
  const [dialAngles, setDialAngles] = useState<Record<LockableSlot, number>>({
    subGenre: 0,
    genre: 24,
    character: -36,
    twist: 48,
    catchRule: -18,
    prop: 60,
  });

  const timersRef = useRef<number[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const moduleRefs = useRef<Partial<Record<LockableSlot, HTMLDivElement | null>>>({});
  const [stageSize, setStageSize] = useState({ width: 840, height: 420 });
  const [cableGeometries, setCableGeometries] = useState<CableGeometry[]>([]);

  const activeDisplayMission = mode === 'official' ? officialMission : mission;
  const prevCodeRef = useRef<string | undefined>(activeDisplayMission?.code);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const computeCables = () => {
      const stageRect = stage.getBoundingClientRect();
      const width = stageRect.width;
      const height = stageRect.height;
      if (width === 0 || height === 0) return;

      setStageSize({ width, height });
      const jackY = height;
      const next: CableGeometry[] = [];

      for (const cfg of PATCH_CABLES) {
        const el = moduleRefs.current[cfg.slot];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const left = r.left - stageRect.left;
        const right = r.right - stageRect.left;
        const bottom = r.bottom - stageRect.top;
        const midY = (r.top + r.bottom) / 2 - stageRect.top;
        const centerX = (left + right) / 2;
        const jackX = width * cfg.jackRatio;

        if (cfg.slot === 'subGenre') {
          // Upper-left module: exit left side, sweep down left gutter to Jack 1
          const outX = left;
          const outY = midY + 12;
          const gutterX = Math.max(10, left - 18);
          const path = `M ${outX} ${outY} C ${gutterX - 8} ${outY}, ${gutterX} ${outY + 40}, ${gutterX} ${
            height - 76
          } C ${gutterX} ${height - 26}, ${jackX} ${height - 44}, ${jackX} ${jackY - 12}`;
          next.push({
            slot: cfg.slot,
            color: cfg.color,
            glow: cfg.glow,
            path,
            outX,
            outY,
            outSide: 'left',
            jackX,
            jackY,
          });
        } else if (cfg.slot === 'character') {
          // Upper-right module: exit right side, sweep down right gutter to Jack 6
          const outX = right;
          const outY = midY + 12;
          const gutterX = Math.min(width - 10, right + 18);
          const path = `M ${outX} ${outY} C ${gutterX + 8} ${outY}, ${gutterX} ${outY + 40}, ${gutterX} ${
            height - 76
          } C ${gutterX} ${height - 26}, ${jackX} ${height - 44}, ${jackX} ${jackY - 12}`;
          next.push({
            slot: cfg.slot,
            color: cfg.color,
            glow: cfg.glow,
            path,
            outX,
            outY,
            outSide: 'right',
            jackX,
            jackY,
          });
        } else if (cfg.slot === 'genre') {
          // Upper-center module: exit bottom, route cleanly through gap between MOD-04 & MOD-05
          const mod4 = moduleRefs.current.twist?.getBoundingClientRect();
          const mod5 = moduleRefs.current.catchRule?.getBoundingClientRect();
          const gapX =
            mod4 && mod5
              ? (mod4.right + mod5.left) / 2 - stageRect.left
              : centerX - 42;
          const outX = centerX - 18;
          const outY = bottom;
          const path = `M ${outX} ${outY} C ${outX} ${outY + 14}, ${gapX} ${outY + 4}, ${gapX} ${
            outY + 28
          } L ${gapX} ${height - 64} C ${gapX} ${height - 24}, ${jackX} ${height - 42}, ${jackX} ${
            jackY - 12
          }`;
          next.push({
            slot: cfg.slot,
            color: cfg.color,
            glow: cfg.glow,
            path,
            outX,
            outY,
            outSide: 'bottom',
            jackX,
            jackY,
          });
        } else {
          // Lower row modules (MOD-04, MOD-05, MOD-06): exit bottom straight into mainframe jacks
          const outX = centerX;
          const outY = bottom;
          const sagY = outY + 34;
          const path = `M ${outX} ${outY} C ${outX} ${sagY}, ${jackX} ${jackY - 46}, ${jackX} ${
            jackY - 12
          }`;
          next.push({
            slot: cfg.slot,
            color: cfg.color,
            glow: cfg.glow,
            path,
            outX,
            outY,
            outSide: 'bottom',
            jackX,
            jackY,
          });
        }
      }

      setCableGeometries(next);
    };

    computeCables();
    const observer = new ResizeObserver(computeCables);
    observer.observe(stage);
    window.addEventListener('resize', computeCables);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', computeCables);
    };
  }, [mode]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const startTubeSequence = useCallback(
    (respectLocks: boolean) => {
      clearTimers();

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return;

      const unlocked = SLOT_ORDER.filter((slot) => !(respectLocks && locks[slot]));

      setPhase('cycling');
      setAssembledCount(0);
      const initCycle: Partial<Record<LockableSlot, boolean>> = {};
      for (const slot of unlocked) {
        initCycle[slot] = true;
      }
      setCyclingSlots(initCycle);
      setTransmittingSlots({});

      const tickId = window.setInterval(() => {
        const nextValues: Partial<Record<LockableSlot, string>> = {};
        for (const slot of unlocked) {
          nextValues[slot] = getRandomPreviewForSlot(slot);
        }
        setModuleReadouts(nextValues);
        setDialAngles((prev) => {
          const updated = { ...prev };
          for (const slot of unlocked) {
            updated[slot] = (updated[slot] + 35) % 360;
          }
          return updated;
        });
      }, 65);
      timersRef.current.push(tickId);

      let maxStop = 0;
      SLOT_ORDER.forEach((slot, index) => {
        const stopAt = SLOT_CYCLE_STOP_MS[slot];
        if (stopAt > maxStop) maxStop = stopAt;

        const stopTimer = window.setTimeout(() => {
          setCyclingSlots((prev) => ({ ...prev, [slot]: false }));
          setTransmittingSlots((prev) => ({ ...prev, [slot]: true }));
          setAssembledCount(index + 1);
        }, stopAt);
        timersRef.current.push(stopTimer);
      });

      const allTransmitTimer = window.setTimeout(() => {
        window.clearInterval(tickId);
        setPhase('transmitting');
      }, maxStop);
      timersRef.current.push(allTransmitTimer);

      const finishTimer = window.setTimeout(() => {
        setPhase('idle');
        setCyclingSlots({});
        setTransmittingSlots({});
        setModuleReadouts({});
        setAssembledCount(6);
      }, maxStop + TRANSMIT_DURATION_MS);
      timersRef.current.push(finishTimer);
    },
    [clearTimers, locks],
  );

  // Run tube sequence when mission code changes (unless user just tuned a single analog dial)
  const skipNextSequenceRef = useRef(false);
  useEffect(() => {
    const nextCode = activeDisplayMission?.code;
    if (nextCode && prevCodeRef.current && nextCode !== prevCodeRef.current) {
      if (skipNextSequenceRef.current) {
        skipNextSequenceRef.current = false;
      } else {
        startTubeSequence(mode === 'freeplay');
      }
    }
    prevCodeRef.current = nextCode;
  }, [activeDisplayMission?.code, mode, startTubeSequence]);

  const handleAnalogDialStep = useCallback(
    (slot: LockableSlot, delta: 1 | -1) => {
      skipNextSequenceRef.current = true;
      setDialAngles((prev) => ({
        ...prev,
        [slot]: prev[slot] + delta * 24,
      }));
      onDialStep(slot, delta);
    },
    [onDialStep],
  );

  const lockedCount = Object.values(locks).filter(Boolean).length;
  const combinations = calculateCombinations(
    mode === 'official' ? { subGenre: null, genre: null } : filters,
  );
  const combinationLabel = formatCombinationCount(combinations);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || mode !== 'freeplay') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
        return;
      }
      event.preventDefault();
      onRegenerate();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onRegenerate]);

  const handleCopyPrompt = async () => {
    if (!activeDisplayMission) return;
    await copyText(activeDisplayMission.fullPrompt);
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 1800);
  };

  const handleCopyShareLink = async () => {
    if (!activeDisplayMission) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?m=${encodeURIComponent(
      activeDisplayMission.code,
    )}`;
    await copyText(shareUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const rackMission = activeDisplayMission ?? mission;
  const moduleConfigs: {
    slot: LockableSlot;
    moduleCode: string;
    label: string;
    value: string;
    counterText: string;
  }[] = [
    {
      slot: 'subGenre',
      moduleCode: 'MOD-01',
      label: 'Sub-Genre',
      value: activeDisplayMission ? rackMission.subGenre : '---',
      counterText: activeDisplayMission
        ? `${rackMission.indices.subGenreIndex + 1}/${SUB_GENRES.length}`
        : `--/${SUB_GENRES.length}`,
    },
    {
      slot: 'genre',
      moduleCode: 'MOD-02',
      label: 'Genre',
      value: activeDisplayMission ? rackMission.genre : '---',
      counterText: activeDisplayMission
        ? `${rackMission.indices.genreIndex + 1}/${GENRES.length}`
        : `--/${GENRES.length}`,
    },
    {
      slot: 'character',
      moduleCode: 'MOD-03',
      label: 'Character',
      value: activeDisplayMission ? rackMission.character : '---',
      counterText: activeDisplayMission
        ? `${rackMission.indices.jobIndex + 1}/${JOBS.length}`
        : `--/${JOBS.length}`,
    },
    {
      slot: 'twist',
      moduleCode: 'MOD-04',
      label: 'Backstory Twist',
      value: activeDisplayMission ? rackMission.twist : '---',
      counterText: activeDisplayMission
        ? `${rackMission.indices.traitTwoIndex + 1}/${TRAIT_TWOS.length}`
        : `--/${TRAIT_TWOS.length}`,
    },
    {
      slot: 'catchRule',
      moduleCode: 'MOD-05',
      label: 'The Catch',
      value: activeDisplayMission ? rackMission.catchRule : '---',
      counterText: activeDisplayMission
        ? `${rackMission.indices.catchIndex + 1}/${THE_CATCHES.length}`
        : `--/${THE_CATCHES.length}`,
    },
    {
      slot: 'prop',
      moduleCode: 'MOD-06',
      label: 'Mandatory Prop',
      value: activeDisplayMission ? rackMission.prop : '---',
      counterText: activeDisplayMission
        ? `${rackMission.indices.propIndex + 1}/${PROPS.length}`
        : `--/${PROPS.length}`,
    },
  ];

  const isBusy = phase !== 'idle';
  const canCrunch = mode === 'freeplay' || !officialMission;

  const handleCrunch = () => {
    if (mode === 'freeplay') {
      onRegenerate();
    } else if (!officialMission) {
      onAcceptOfficial();
    }
  };

  return (
    <div className="generator-layout">
      <section className="hero-banner">
        <div className="hero-badge">
          <Sparkles size={14} aria-hidden="true" />
          <span>{combinationLabel}+ Possible Combinations</span>
        </div>
        <h1>THE PLOT CRUNCHER™</h1>
        <p className="hero-subtitle">
          Six vacuum-tube randomization modules patched into the McGuffinator-828™ bus, driving
          The Plot Cruncher™ mainframe.
        </p>

        {/* Big Analog Industrial Mode Switch */}
        <div className="analog-mode-deck" role="group" aria-label="Generator mode switch">
          <button
            type="button"
            className={`analog-mode-label ${mode === 'freeplay' ? 'is-active' : ''}`}
            onClick={() => {
              setConfirmForfeit(false);
              onModeChange('freeplay');
            }}
          >
            <Zap size={15} aria-hidden="true" />
            <span>MANUAL PATCH</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={mode === 'official'}
            aria-label="Toggle between Manual Patch and Official Challenge mode"
            className={`analog-toggle-switch ${mode === 'official' ? 'is-official' : ''}`}
            onClick={() => {
              setConfirmForfeit(false);
              onModeChange(mode === 'freeplay' ? 'official' : 'freeplay');
            }}
          >
            <span className="toggle-plate-screw left" aria-hidden="true" />
            <span className="toggle-plate-screw right" aria-hidden="true" />
            <span className="toggle-slot">
              <span className="toggle-lever" />
            </span>
          </button>

          <button
            type="button"
            className={`analog-mode-label is-official-side ${
              mode === 'official' ? 'is-active' : ''
            }`}
            onClick={() => onModeChange('official')}
          >
            <Award size={15} aria-hidden="true" />
            <span>OFFICIAL CHALLENGE</span>
          </button>
        </div>
      </section>

      <section className="rack-bay" aria-labelledby="custom-selections-heading">
        <div className="rack-header-bar">
          <h2 id="custom-selections-heading" className="rack-heading">
            {mode === 'official'
              ? 'Vacuum-Tube Modules (Auto-Bypassed — Blind Official Roll)'
              : 'Vacuum-Tube Randomization Modules'}
          </h2>
          {mode === 'freeplay' && lockedCount > 0 && (
            <button type="button" className="btn-ghost btn-sm" onClick={onResetLocks}>
              <Unlock size={14} aria-hidden="true" />
              <span>Unlock All ({lockedCount})</span>
            </button>
          )}
        </div>

          <div ref={stageRef} className="rack-wiring-stage">
            <div className="pedalboard-rail rail-top" aria-hidden="true" />
            <div className="pedalboard-rail rail-bottom" aria-hidden="true" />
            <svg
              viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
              className="patch-cables-overlay"
              aria-hidden="true"
            >
              {cableGeometries.map((cable) => {
                const active = Boolean(transmittingSlots[cable.slot]);
                return (
                  <g key={cable.slot} className={active ? 'cable-group is-active' : 'cable-group'}>
                    <path d={cable.path} className="patch-cable-shadow" />
                    <path
                      d={cable.path}
                      className="patch-cable-jacket"
                      style={{ stroke: cable.color }}
                    />
                    <path d={cable.path} className="patch-cable-braid" />
                    <path d={cable.path} className="patch-cable-sheen" />
                    {active && (
                      <path
                        d={cable.path}
                        className="patch-cable-pulse"
                        style={{ stroke: cable.glow }}
                      />
                    )}
                    {/* Right-angle 1/4" metal plug on side exits, straight boot on bottom exits */}
                    {cable.outSide === 'left' && (
                      <g>
                        <rect
                          x={cable.outX - 16}
                          y={cable.outY - 9}
                          width={16}
                          height={18}
                          rx={2}
                          className="plug-barrel"
                        />
                        <rect
                          x={cable.outX - 24}
                          y={cable.outY - 6}
                          width={8}
                          height={12}
                          rx={2}
                          className="plug-boot"
                        />
                      </g>
                    )}
                    {cable.outSide === 'right' && (
                      <g>
                        <rect
                          x={cable.outX}
                          y={cable.outY - 9}
                          width={16}
                          height={18}
                          rx={2}
                          className="plug-barrel"
                        />
                        <rect
                          x={cable.outX + 16}
                          y={cable.outY - 6}
                          width={8}
                          height={12}
                          rx={2}
                          className="plug-boot"
                        />
                      </g>
                    )}
                    {cable.outSide === 'bottom' && (
                      <g>
                        <rect
                          x={cable.outX - 7}
                          y={cable.outY}
                          width={14}
                          height={8}
                          rx={1.5}
                          className="plug-barrel"
                        />
                        <rect
                          x={cable.outX - 8}
                          y={cable.outY + 7}
                          width={16}
                          height={8}
                          rx={2}
                          className="plug-boot"
                        />
                      </g>
                    )}
                    {/* 1/4" Plug & Mainframe Input Jack flush on top of Plot Cruncher */}
                    <rect
                      x={cable.jackX - 8}
                      y={cable.jackY - 26}
                      width={16}
                      height={14}
                      rx={3}
                      className="plug-boot"
                    />
                    <rect
                      x={cable.jackX - 6}
                      y={cable.jackY - 13}
                      width={12}
                      height={8}
                      rx={1.5}
                      className="plug-barrel"
                    />
                    <rect
                      x={cable.jackX - 10}
                      y={cable.jackY - 6}
                      width={20}
                      height={6}
                      rx={2}
                      className="jack-nut"
                    />
                  </g>
                );
              })}
            </svg>

            <div className="modules-rack-grid" aria-label="Vacuum tube randomization modules">
              {moduleConfigs.map((cfg) => {
                const isCycling = Boolean(cyclingSlots[cfg.slot]);
                const isTransmitting = Boolean(transmittingSlots[cfg.slot]);
                const displayValue = isCycling
                  ? moduleReadouts[cfg.slot] ?? cfg.value
                  : cfg.value;

                return (
                  <div
                    key={cfg.slot}
                    ref={(el) => {
                      moduleRefs.current[cfg.slot] = el;
                    }}
                  >
                    <TubeModule
                      slot={cfg.slot}
                      moduleCode={cfg.moduleCode}
                      label={cfg.label}
                      value={displayValue}
                      counterText={isCycling ? '--/--' : cfg.counterText}
                      dialAngle={dialAngles[cfg.slot]}
                      isLocked={locks[cfg.slot]}
                      isDisabled={mode === 'official'}
                      isCycling={isCycling}
                      isTransmitting={isTransmitting}
                      onToggleLock={onToggleLock}
                      onDialStep={handleAnalogDialStep}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* MCGUFFINATOR-828™ 6-Channel Summing Bus + Big CRUNCH Button */}
          <div className={`mcguffinator-bus ${phase !== 'idle' ? `is-${phase}` : ''}`}>
            <span className="chassis-screw tl" aria-hidden="true" />
            <span className="chassis-screw tr" aria-hidden="true" />
            <span className="chassis-screw bl" aria-hidden="true" />
            <span className="chassis-screw br" aria-hidden="true" />

            <div className="mcguffinator-left">
              <div className="mcguffinator-leds" aria-hidden="true">
                {PATCH_CABLES.map((cable, idx) => {
                  const isHot = Boolean(transmittingSlots[cable.slot]);
                  return (
                    <span
                      key={cable.slot}
                      className={`mcguffinator-ch-led ${isHot ? 'is-hot' : ''}`}
                      style={
                        {
                          '--ch-color': cable.color,
                          '--led-delay': `${idx * 0.28}s`,
                        } as React.CSSProperties
                      }
                      title={`CH-${idx + 1}`}
                    />
                  );
                })}
              </div>

              <div className="mcguffinator-title">
                <span className="mcguffinator-model">MCGUFFINATOR-828™</span>
                <span className="mcguffinator-sub">6-CH ANALOG SUMMING BUS</span>
              </div>
            </div>

            <button
              type="button"
              className={`crunch-master-btn ${isBusy ? 'is-running' : ''}`}
              disabled={!canCrunch}
              onClick={handleCrunch}
              title={
                canCrunch
                  ? 'Run all modules sequentially into The Plot Cruncher™'
                  : 'Official Mission already locked in'
              }
            >
              <Zap size={16} className={isBusy ? 'spin' : ''} aria-hidden="true" />
              <span>
                {isBusy
                  ? 'CRUNCHING...'
                  : mode === 'official' && officialMission
                    ? 'LOCKED IN'
                    : 'CRUNCH'}
              </span>
            </button>
          </div>

          {/* Big Beefy Mega Trunk Cable into The Plot Cruncher™ */}
          <div className="mega-cable-drop" aria-hidden="true">
            <svg viewBox="0 0 240 64" className="mega-cable-svg">
              <rect x="92" y="0" width="56" height="14" rx="2" className="mega-collar" />
              <rect x="98" y="12" width="44" height="10" rx="2" className="mega-boot" />
              <path d="M 120 18 L 120 46" className="mega-cable-shadow" />
              <path d="M 120 18 L 120 46" className="mega-cable-jacket" />
              <path d="M 120 18 L 120 46" className="mega-cable-armor" />
              <path d="M 114 18 L 114 46" className="mega-cable-sheen" />
              {phase === 'transmitting' && (
                <path d="M 120 18 L 120 46" className="mega-cable-pulse" />
              )}
              <rect x="98" y="42" width="44" height="10" rx="2" className="mega-boot" />
              <rect x="90" y="50" width="60" height="14" rx="2" className="mega-collar" />
            </svg>
          </div>
        </section>

      {mode === 'official' && !officialMission && (
        <section className="card official-intro-card">
          <div className="slate-stripe" aria-hidden="true" />
          <div className="official-intro-body">
            <span className="official-badge">OFFICIAL CHALLENGE PROTOCOL</span>
            <h2>One Blind Mainframe Roll. Make What You Get.</h2>
            <p>
              All six module locks and analog dials are deactivated. Hit{' '}
              <strong>CRUNCH</strong> on the McGuffinator-828™ (or below) to fire one blind
              Official Assignment (10 minutes max + 10s head slate).
            </p>
            <button type="button" className="btn-primary" onClick={onAcceptOfficial}>
              <Award size={18} aria-hidden="true" />
              <span>Engage Official Roll</span>
            </button>
          </div>
        </section>
      )}

      {activeDisplayMission && (
        <>
          <section
            className={`card mission-card mainframe-console ${
              phase === 'cycling'
                ? 'is-cycling'
                : phase === 'transmitting'
                  ? 'is-transmitting'
                  : ''
            }`}
            aria-labelledby="mission-heading"
          >
            <div className="mainframe-bezel-top">
              <span className="mainframe-badge">
                <span className={`mainframe-led ${isBusy ? 'is-busy' : ''}`} aria-hidden="true" />
                THE PLOT CRUNCHER™ // MAIN OSCILLOSCOPE
              </span>
              <span className="mono-code-chip">#{activeDisplayMission.code}</span>
            </div>

            <div className="mission-card-body">
              <div className="mission-top-row">
                <div className="mission-title-wrap">
                  <h2 id="mission-heading">
                    {activeDisplayMission.mode === 'official'
                      ? 'Official Assignment Output'
                      : 'Assembled Plot Output'}
                  </h2>
                </div>
                <div className="mission-tags">
                  {activeDisplayMission.mode === 'official' && (
                    <span className="tag tag-official">OFFICIAL</span>
                  )}
                  <span className="tag">{activeDisplayMission.subGenre}</span>
                  <span className="tag">{activeDisplayMission.genre}</span>
                  <span className="tag tag-accent">Prop: {activeDisplayMission.prop}</span>
                </div>
              </div>

              <div className="oscilloscope-screen">
                {isBusy ? (
                  <div className="osc-live-assembly">
                    <span className="osc-assembly-header">
                      [ ASSEMBLING FROM MCGUFFINATOR-828™ BUS — STEP {Math.min(assembledCount + 1, 6)}/6 ]
                    </span>
                    <div className="mission-block">
                      <span className="mission-label syntax-try-label">
                        try &#123; // PREMISE
                      </span>
                      <p className="mission-text" id="task">
                        Try to write{' '}
                        <span className={assembledCount >= 1 ? 'osc-seg-ready' : 'osc-seg-wait'}>
                          {assembledCount >= 1 ? activeDisplayMission.subGenre : '[MOD-01...]'}
                        </span>{' '}
                        <span className={assembledCount >= 2 ? 'osc-seg-ready' : 'osc-seg-wait'}>
                          {assembledCount >= 2 ? activeDisplayMission.genre : '[MOD-02...]'}
                        </span>{' '}
                        starring{' '}
                        <span className={assembledCount >= 3 ? 'osc-seg-ready' : 'osc-seg-wait'}>
                          {assembledCount >= 3 ? activeDisplayMission.character : '[MOD-03...]'}
                        </span>{' '}
                        who is{' '}
                        <span className={assembledCount >= 4 ? 'osc-seg-ready' : 'osc-seg-wait'}>
                          {assembledCount >= 4 ? activeDisplayMission.twist : '[MOD-04...]'}
                        </span>
                        .
                      </p>
                      <span className="mission-brace">&#125;</span>
                    </div>

                    <div className="mission-divider" role="separator" />

                    <div className="mission-block">
                      <span className="mission-label mission-label-catch">
                        catch (constraint) &#123; // THE CATCH
                      </span>
                      <p className="mission-text mission-catch" id="catch">
                        The catch is,{' '}
                        <span className={assembledCount >= 5 ? 'osc-seg-ready' : 'osc-seg-wait'}>
                          {assembledCount >= 5 ? activeDisplayMission.catchRule : '[MOD-05...]'}
                        </span>{' '}
                        and your film must include{' '}
                        <span className={assembledCount >= 6 ? 'osc-seg-ready' : 'osc-seg-wait'}>
                          {assembledCount >= 6 ? activeDisplayMission.prop : '[MOD-06...]'}
                        </span>
                        .
                      </p>
                      <span className="mission-brace">&#125;;</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mission-block">
                      <span className="mission-label syntax-try-label">
                        try &#123; // PREMISE
                      </span>
                      <p className="mission-text" id="task">
                        {activeDisplayMission.task}
                      </p>
                      <span className="mission-brace">&#125;</span>
                    </div>

                    <div className="mission-divider" role="separator" />

                    <div className="mission-block">
                      <span className="mission-label mission-label-catch">
                        catch (constraint) &#123; // THE CATCH
                      </span>
                      <p className="mission-text mission-catch" id="catch">
                        {activeDisplayMission.catchText}
                      </p>
                      <span className="mission-brace">&#125;;</span>
                    </div>
                  </>
                )}
              </div>

              <div className="mission-actions">
                {mode === 'freeplay' ? (
                  <button
                    type="button"
                    className={`btn-primary ${isBusy ? 'is-spinning-btn' : ''}`}
                    onClick={onRegenerate}
                  >
                    <Zap size={18} className={isBusy ? 'spin' : ''} aria-hidden="true" />
                    <span>
                      {isBusy
                        ? 'Crunching Plot...'
                        : lockedCount > 0
                          ? 'Crunch Unlocked Modules'
                          : 'Engage Plot Cruncher™'}
                    </span>
                  </button>
                ) : !confirmForfeit ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setConfirmForfeit(true)}
                  >
                    <RotateCcw size={16} aria-hidden="true" />
                    <span>Forfeit &amp; Start New Official Roll</span>
                  </button>
                ) : (
                  <div className="confirm-forfeit-row">
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => {
                        setConfirmForfeit(false);
                        onForfeitOfficial();
                      }}
                    >
                      Confirm Forfeit
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setConfirmForfeit(false)}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className={`btn-secondary ${copiedPrompt ? 'is-copied' : ''}`}
                  onClick={handleCopyPrompt}
                >
                  {copiedPrompt ? (
                    <>
                      <Check size={16} aria-hidden="true" />
                      <span>Prompt Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={16} aria-hidden="true" />
                      <span>Copy Prompt</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className={`btn-secondary ${copiedLink ? 'is-copied' : ''}`}
                  onClick={handleCopyShareLink}
                >
                  {copiedLink ? (
                    <>
                      <Check size={16} aria-hidden="true" />
                      <span>Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Link2 size={16} aria-hidden="true" />
                      <span>Share Link</span>
                    </>
                  )}
                </button>
              </div>

              {mode === 'freeplay' && (
                <p className="keyboard-hint">
                  Tip: Scroll any module&apos;s analog dial to tune &amp; lock it, or press{' '}
                  <kbd>Space</kbd> to engage The Plot Cruncher™.
                </p>
              )}
            </div>
          </section>

          <SlatePreviewCard mission={activeDisplayMission} />
        </>
      )}

      {mode === 'freeplay' && history.length > 1 && (
        <section className="card history-card" aria-labelledby="recent-rolls-heading">
          <div className="card-header-row">
            <div className="card-title-group">
              <History size={18} className="accent-icon" aria-hidden="true" />
              <h2 id="recent-rolls-heading">Tape Memory (Recent Rolls)</h2>
            </div>
            <span className="muted-caption">Click any entry to reload</span>
          </div>

          <ul className="history-list">
            {history.slice(1, 6).map((item) => (
              <li key={`${item.code}-${item.createdAt}`}>
                <button
                  type="button"
                  className="history-item"
                  onClick={() => onSelectHistory(item)}
                >
                  <span className="history-item-meta">
                    #{item.code} · {item.subGenre} {item.genre} · {item.prop}
                  </span>
                  <span className="history-item-text">{item.fullPrompt}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
