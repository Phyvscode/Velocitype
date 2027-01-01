import React, { useRef } from 'react';

interface Props {
  durationVal: number;
  durationRawInput?: string;
  setDurationInput: (val: string) => void;
  mode?: 'time' | 'words';
  limitToggle?: React.ReactNode;
}

export const HOURS = [
  { label: '12', val: 30 },
  { label: '1', val: 40 },
  { label: '2', val: 50 },
  { label: '3', val: 60 },
  { label: '4', val: 120 },
  { label: '5', val: 180 },
  { label: '6', val: 240 },
  { label: '7', val: 300 },
  { label: '8', val: 360 },
  { label: '9', val: 420 },
  { label: '10', val: 480 },
  { label: '11', val: 600 },
];

export function getAngleFromDuration(dur: number) {
  if (dur <= HOURS[0].val) return 0;
  if (dur >= HOURS[HOURS.length - 1].val) return (HOURS.length - 1) * 30;

  for (let i = 0; i < HOURS.length - 1; i++) {
    if (dur >= HOURS[i].val && dur <= HOURS[i + 1].val) {
      const range = HOURS[i + 1].val - HOURS[i].val;
      const pct = (dur - HOURS[i].val) / range;
      return i * 30 + pct * 30;
    }
  }
  return 0;
}

const TIME_PRESETS = [
  { label: '15s', val: 15 },
  { label: '30s', val: 30 },
  { label: '60s', val: 60 },
  { label: '120s', val: 120 },
  { label: '300s', val: 300 },
];

const WORD_PRESETS = [
  { label: '10w', val: 10 },
  { label: '25w', val: 25 },
  { label: '50w', val: 50 },
  { label: '100w', val: 100 },
];

export default function ClockTimeSelector({
  durationVal,
  durationRawInput,
  setDurationInput,
  mode = 'time',
  limitToggle,
}: Props) {
  const spinnerTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const spinnerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const displayVal =
    durationRawInput !== undefined ? durationRawInput : durationVal.toString();

  const displayValRef = useRef(displayVal);
  React.useEffect(() => {
    displayValRef.current = displayVal;
  }, [displayVal]);

  const startSpin = (fn: () => void) => {
    fn();
    spinnerTimeoutRef.current = setTimeout(() => {
      spinnerTimerRef.current = setInterval(fn, 80);
    }, 400);
  };

  const stopSpin = () => {
    if (spinnerTimeoutRef.current) clearTimeout(spinnerTimeoutRef.current);
    if (spinnerTimerRef.current) clearInterval(spinnerTimerRef.current);
  };

  const handleInc = () => {
    let v = parseInt((displayValRef.current || '0').toString(), 10) + (mode === 'words' ? 5 : 5);
    if (mode === 'words' && v > 1000) v = 1000;
    if (mode === 'time' && v > 3600) v = 3600;
    setDurationInput(v.toString());
  };

  const handleDec = () => {
    let v = parseInt((displayValRef.current || '0').toString(), 10) - (mode === 'words' ? 5 : 5);
    if (mode === 'words' && v < 5) v = 5;
    if (mode === 'time' && v < 10) v = 10;
    setDurationInput(v.toString());
  };

  const handAngle =
    mode === 'time'
      ? getAngleFromDuration(Math.max(10, durationVal || 30))
      : ((durationVal || 0) % 120) * 3;

  const presets = mode === 'words' ? WORD_PRESETS : TIME_PRESETS;

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      <style>{`
        .hg-scene {
          position: relative;
          width: 176px;
          height: 176px;
        }

        .hg-clock {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 162px;
          height: 162px;
          transform: translate(-50%, -50%);
        }

        .hg-face-content {
          position: absolute;
          inset: 0;
          border-radius: 50%;
        }

        .hg-ticks-container {
          position: absolute;
          inset: 0;
        }

        .hg-face {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: radial-gradient(
            circle at 35% 28%,
            color-mix(in srgb, var(--panel) 88%, var(--foreground) 12%) 0%,
            color-mix(in srgb, var(--secondary) 94%, var(--background) 6%) 100%
          );
          border: 3px solid var(--hot);
          box-shadow:
            0 0 36px -6px color-mix(in srgb, var(--hot) 55%, transparent),
            inset 0 0 22px color-mix(in srgb, var(--background) 60%, transparent),
            0 10px 26px rgba(0, 0, 0, 0.35);
        }

        .hg-inner-ring {
          position: absolute;
          inset: 14px;
          border-radius: 50%;
          border: 1px dashed color-mix(in srgb, var(--theme-sub) 35%, transparent);
          pointer-events: none;
        }

        .hg-tick-wrap {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .hg-tick-line {
          width: 2px;
          height: 6px;
          background-color: var(--theme-sub);
          opacity: 0.7;
          margin-top: 7px;
          border-radius: 2px;
        }

        .hg-tick-line.is-cardinal {
          width: 2.5px;
          height: 10px;
          background-color: var(--hot);
          opacity: 1;
          box-shadow: 0 0 8px color-mix(in srgb, var(--hot) 65%, transparent);
        }

        .hg-pivot {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: var(--hot);
          box-shadow: 0 0 12px color-mix(in srgb, var(--hot) 80%, transparent);
          transform: translate(-50%, -50%);
          z-index: 5;
        }

        .hg-minute-hand {
          position: absolute;
          left: 50%;
          top: 50%;
          transform-origin: 50% 100%;
          background: linear-gradient(180deg, var(--hot), var(--ember, var(--hot)));
          border-radius: 9999px;
          z-index: 4;
          width: 3.5px;
          height: 54px;
          box-shadow: 0 0 10px color-mix(in srgb, var(--hot) 60%, transparent);
          transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        }
      `}</style>

      {/* Chronometer Dial (keeps viewTransitionName for Hourglass transition) */}
      <div
        className="flex-shrink-0 hg-scene"
        style={{ viewTransitionName: 'hourglass-clock' }}
      >
        <div className="hg-clock">
          <div className="hg-face-content">
            <div className="hg-face" />
            <div className="hg-inner-ring" />
            <div className="hg-ticks-container">
              {HOURS.map((_h, i) => (
                <div
                  key={i}
                  className="hg-tick-wrap"
                  style={{ transform: `rotate(${i * 30}deg)` }}
                >
                  <div
                    className={`hg-tick-line ${i % 3 === 0 ? 'is-cardinal' : ''}`}
                  />
                </div>
              ))}
            </div>
            <div
              className="hg-minute-hand"
              style={{
                transform: `translate(-50%, -100%) rotate(${handAngle.toFixed(1)}deg)`,
              }}
            />
            <div className="hg-pivot" />
            <div className="absolute inset-x-0 bottom-8 text-center pointer-events-none">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {durationVal || 0}
                {mode === 'words' ? 'w' : 's'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Toggle (Time | Words) */}
      {limitToggle && <div className="w-full">{limitToggle}</div>}

      {/* Numeric Stepper */}
      <div className="w-full flex flex-col items-center gap-2.5">
        <label className="text-[10px] font-mono text-slate-400 uppercase tracking-[0.22em]">
          {mode === 'words' ? 'Target Word Count' : 'Duration (Seconds)'}
        </label>

        <div className="flex items-center w-full rounded-xl border border-[var(--border)] bg-slate-950/40 overflow-hidden focus-within:border-[var(--hot)] transition-colors">
          <button
            type="button"
            onMouseDown={() => startSpin(handleDec)}
            onMouseUp={stopSpin}
            onMouseLeave={stopSpin}
            onTouchStart={(e) => {
              e.preventDefault();
              startSpin(handleDec);
            }}
            onTouchEnd={stopSpin}
            aria-label={mode === 'words' ? 'Decrease words' : 'Decrease seconds'}
            className="w-11 h-12 flex items-center justify-center text-slate-300 hover:text-[var(--hot)] hover:bg-[var(--hot)]/10 transition-colors cursor-pointer select-none font-mono text-lg font-bold shrink-0"
          >
            −
          </button>

          <div className="flex-1 flex items-center justify-center gap-1 h-12 px-1">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="w-16 text-right bg-transparent text-2xl font-display tracking-wider text-slate-100 border-none outline-none focus:ring-0 p-0"
              value={displayVal}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '');
                setDurationInput(val);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              onBlur={() => {
                let val = parseInt(displayVal, 10);
                if (isNaN(val)) val = mode === 'words' ? 5 : 10;
                if (mode === 'words' && val < 5) val = 5;
                if (mode === 'time' && val < 10) val = 10;
                if (mode === 'words' && val > 1000) val = 1000;
                if (mode === 'time' && val > 3600) val = 3600;
                setDurationInput(val.toString());
              }}
            />
            <span className="text-[var(--hot)] font-mono text-sm font-bold pointer-events-none">
              {mode === 'words' ? 'words' : 'sec'}
            </span>
          </div>

          <button
            type="button"
            onMouseDown={() => startSpin(handleInc)}
            onMouseUp={stopSpin}
            onMouseLeave={stopSpin}
            onTouchStart={(e) => {
              e.preventDefault();
              startSpin(handleInc);
            }}
            onTouchEnd={stopSpin}
            aria-label={mode === 'words' ? 'Increase words' : 'Increase seconds'}
            className="w-11 h-12 flex items-center justify-center text-slate-300 hover:text-[var(--hot)] hover:bg-[var(--hot)]/10 transition-colors cursor-pointer select-none font-mono text-lg font-bold shrink-0"
          >
            +
          </button>
        </div>

        {/* Quick Preset Chips */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 w-full">
          {presets.map((p) => {
            const isActive = durationVal === p.val;
            return (
              <button
                key={p.val}
                type="button"
                onClick={() => setDurationInput(String(p.val))}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] uppercase tracking-wider border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[var(--hot)] border-[var(--hot)] font-bold exclude-theme'
                    : 'border-[var(--border)] text-slate-400 hover:text-slate-100 hover:border-[var(--hot)]/50'
                }`}
                style={
                  isActive
                    ? { color: 'var(--key-text)', boxShadow: '0 0 14px var(--hot-soft)' }
                    : undefined
                }
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
