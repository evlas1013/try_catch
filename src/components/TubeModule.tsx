import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Lock, Unlock } from 'lucide-react';
import type { LockableSlot } from '../types/mission';

interface TubeModuleProps {
  slot: LockableSlot;
  moduleCode: string;
  label: string;
  value: string;
  counterText: string;
  dialAngle: number;
  isLocked: boolean;
  isCycling: boolean;
  isTransmitting: boolean;
  onToggleLock: (slot: LockableSlot) => void;
  onDialStep: (slot: LockableSlot, delta: 1 | -1) => void;
}

export function TubeModule({
  slot,
  moduleCode,
  label,
  value,
  counterText,
  dialAngle,
  isLocked,
  isCycling,
  isTransmitting,
  onToggleLock,
  onDialStep,
}: TubeModuleProps) {
  const dialStationRef = useRef<HTMLDivElement | null>(null);
  const readoutRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const targets = [dialStationRef.current, readoutRef.current].filter(
      (el): el is HTMLDivElement => el !== null,
    );
    if (targets.length === 0) return;

    const handleWheel = (event: WheelEvent) => {
      const raw =
        Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (raw === 0) return;
      event.preventDefault();
      event.stopPropagation();
      const delta: 1 | -1 = raw > 0 ? 1 : -1;
      onDialStep(slot, delta);
    };

    for (const el of targets) {
      el.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => {
      for (const el of targets) {
        el.removeEventListener('wheel', handleWheel);
      }
    };
  }, [onDialStep, slot]);

  const statusText = isCycling
    ? 'CYCLING'
    : isTransmitting
      ? 'XMIT'
      : isLocked
        ? 'LOCKED'
        : 'FREE';

  return (
    <div
      className={`tube-module ${isLocked ? 'is-locked' : ''} ${
        isCycling ? 'is-cycling' : ''
      } ${isTransmitting ? 'is-transmitting' : ''}`}
    >
      <span className="chassis-screw tl" aria-hidden="true" />
      <span className="chassis-screw tr" aria-hidden="true" />
      <span className="chassis-screw bl" aria-hidden="true" />
      <span className="chassis-screw br" aria-hidden="true" />

      <div className="tube-module-header">
        <div className="tube-module-id">
          <span className="module-code">{moduleCode}</span>
          <span className="module-name">{label}</span>
        </div>

        <div className="vacuum-tubes" aria-hidden="true">
          <span className="vacuum-tube">
            <span className="tube-glass" />
            <span className="tube-filament" />
          </span>
          <span className="vacuum-tube">
            <span className="tube-glass" />
            <span className="tube-filament" />
          </span>
        </div>
      </div>

      <div
        ref={readoutRef}
        className="module-readout"
        title="Scroll mouse wheel here to cycle options"
      >
        <span className="module-readout-text" title={value}>
          {value}
        </span>
      </div>

      <div className="tube-module-controls">
        <div ref={dialStationRef} className="dial-station">
          <button
            type="button"
            className="dial-step-btn"
            onClick={() => onDialStep(slot, -1)}
            aria-label={`Previous ${label}`}
            title="Previous option"
          >
            <ChevronLeft size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="analog-dial"
            onClick={() => onToggleLock(slot)}
            aria-pressed={isLocked}
            aria-label={`${label} analog dial. Scroll to tune, click to ${
              isLocked ? 'unlock' : 'lock'
            }.`}
            title="Scroll wheel to dial in value · Click to toggle lock"
          >
            <span className="dial-ticks" aria-hidden="true" />
            <span
              className="dial-knob"
              style={{ transform: `rotate(${dialAngle}deg)` }}
              aria-hidden="true"
            >
              <span className="dial-pointer" />
            </span>
          </button>

          <button
            type="button"
            className="dial-step-btn"
            onClick={() => onDialStep(slot, 1)}
            aria-label={`Next ${label}`}
            title="Next option"
          >
            <ChevronRight size={13} aria-hidden="true" />
          </button>

          <div
            className={`nixie-tube-counter ${isCycling ? 'is-cycling' : ''}`}
            title={`Index ${counterText}`}
            aria-label={`Option ${counterText}`}
          >
            <span className="nixie-glass" aria-hidden="true" />
            <span className="nixie-digits">{counterText}</span>
          </div>
        </div>

        <button
          type="button"
          className={`module-lock-switch ${isLocked ? 'is-locked' : ''}`}
          onClick={() => onToggleLock(slot)}
          aria-pressed={isLocked}
        >
          <span className="pilot-lamp" aria-hidden="true" />
          {isLocked ? (
            <Lock size={12} aria-hidden="true" />
          ) : (
            <Unlock size={12} aria-hidden="true" />
          )}
          <span>{statusText}</span>
        </button>
      </div>
    </div>
  );
}
