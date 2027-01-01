import { useEffect, useMemo, useRef, useState, useCallback, useLayoutEffect } from 'react';

import { filterWords } from '@/lib/words';
import type { RowKey } from '@/lib/words';
import type { GameConfig } from './SetupScreen';
import LiveKeyboard, { getKeyLabel } from './LiveKeyboard';
import HourglassAnimation from './HourglassAnimation';
import VirtualKeyboardConnector from './VirtualKeyboardConnector';
import { getLayoutConfig, LayoutConfig } from '@/lib/layoutConfig';
import type { TimelinePoint } from '@/lib/api';

export interface TypedWord {
  word: string;
  correct: boolean;
}

export interface GameTelemetry {
  rawWpm: number;
  consistency: number;
  timeline: TimelinePoint[];
}

interface Props {
  config: GameConfig;
  onFinish: (
    typed: TypedWord[],
    finalTimeElapsed?: number,
    cia?: { c: number; i: number; a: number },
    telemetry?: GameTelemetry
  ) => void;
  onQuit: () => void;
  onProgress?: (progress: number, wpm: number, cia?: {c: number, i: number, a: number}) => void;
  hideHeader?: boolean;
}

// Fisher-Yates shuffle
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function GameScreen({ config, onFinish, onQuit, onProgress, hideHeader }: Props) {
  const { rows, duration, minLen, maxLen, customSentences, customLetters, extraInitial, extraMiddle, extraFinal } = config;
  const [layoutConfig, setLayoutConfig] = useState<LayoutConfig>(getLayoutConfig());
  
  useEffect(() => {
    const handleLayoutChange = () => setLayoutConfig(getLayoutConfig());
    window.addEventListener('layoutConfigChanged', handleLayoutChange);
    return () => window.removeEventListener('layoutConfigChanged', handleLayoutChange);
  }, []);

  const pool = useMemo(() => customSentences && customSentences.length > 0 ? customSentences : filterWords(rows as RowKey[], minLen, maxLen, customLetters, extraInitial, extraMiddle, extraFinal), [rows, minLen, maxLen, customSentences, customLetters, extraInitial, extraMiddle, extraFinal]);

  // A shuffled queue of all pool words; when exhausted, reshuffle for a fresh cycle.
  // If sequential is true (for file mode), we just use the sentences in their original order.
  const queueRef = useRef<string[]>((config as any).sequential || config.customLetters || config.extraInitial || config.extraMiddle || config.extraFinal ? [...pool] : shuffle(pool));
  const [currentWord, setCurrentWord] = useState<string>(() => {
    let nextStr = queueRef.current[0] ?? '';
    if ((config as any).limitMode === 'words' && (config as any).limitValue) {
      const words = nextStr.trim().split(/\s+/);
      if (words.length > (config as any).limitValue) {
        nextStr = words.slice(0, (config as any).limitValue).join(' ');
      }
    }
    return nextStr;
  });

  const [timeLeft, setTimeLeft] = useState<number>(() => (config as any).limitMode === 'words' ? 0 : duration);
  const timeLeftRef = useRef<number>((config as any).limitMode === 'words' ? 0 : duration);
  const [typed, setTyped] = useState<string>('');
  const [, setCompleted] = useState<TypedWord[]>([]);
  const [started, setStarted] = useState<boolean>(false);
  const [flash, setFlash] = useState<'none' | 'correct' | 'wrong'>('none');
  const finishedRef = useRef<boolean>(false);
  const completedRef = useRef<TypedWord[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());

  // Caret positioning refs & state
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [caretLeft, setCaretLeft] = useState(0);
  const [caretTop, setCaretTop] = useState(0);

  const [scrollLines, setScrollLines] = useState(0);
  const [scrollX, setScrollX] = useState(0);

  const updateCaretPosition = useCallback(() => {
    const nextIndex = Math.min(typed.length, currentWord.length - 1);
    
    if (layoutConfig.numLines > 1) {
      // Compute line index accurately by tracking offsetTop changes up to the NEXT character
      let currentLine = 0;
      let lastTop = letterRefs.current[0]?.offsetTop || 0;
      for (let i = 1; i <= nextIndex; i++) {
        const el = letterRefs.current[i];
        if (el && el.offsetTop > lastTop + 10) { // +10 threshold to ignore sub-pixel rounding
          currentLine++;
          lastTop = el.offsetTop;
        }
      }
      setScrollLines(currentLine);
    }

    const nextEl = letterRefs.current[nextIndex];
    if (nextEl) {
      // Position caret at the left edge of the character we are ABOUT to type.
      // This ensures it wraps to the next line immediately when a word wraps.
      // If we've typed everything, position it at the right edge of the last character.
      const targetLeft = typed.length >= currentWord.length ? nextEl.offsetLeft + nextEl.offsetWidth : nextEl.offsetLeft;
      setCaretLeft(targetLeft);
      setCaretTop(nextEl.offsetTop + nextEl.offsetHeight / 2);

      if (layoutConfig.numLines === 1) {
        const maskDiv = nextEl.parentElement?.parentElement;
        const containerWidth = maskDiv ? maskDiv.clientWidth : 800;
        setScrollX(prev => {
          const thresholdRight = prev + containerWidth * 0.7;
          if (targetLeft > thresholdRight) {
            return targetLeft - containerWidth * 0.7;
          }
          const thresholdLeft = prev + containerWidth * 0.1;
          if (targetLeft < thresholdLeft) {
            return Math.max(0, targetLeft - containerWidth * 0.1);
          }
          return prev;
        });
      }
    }
  }, [typed, currentWord, layoutConfig.numLines]);

  useLayoutEffect(() => {
    updateCaretPosition();
  }, [typed, currentWord, updateCaretPosition]);

  useEffect(() => {
    window.addEventListener('resize', updateCaretPosition);
    return () => window.removeEventListener('resize', updateCaretPosition);
  }, [updateCaretPosition]);

  const nextWord = useCallback(() => {
    queueRef.current.shift();
    if (queueRef.current.length === 0) {
      queueRef.current = (config as any).sequential || config.customLetters || config.extraInitial || config.extraMiddle || config.extraFinal ? [...pool] : shuffle(pool);
    }
    let nextStr = queueRef.current[0] ?? '';
    if ((config as any).limitMode === 'words' && (config as any).limitValue) {
      const wordsTyped = completedRef.current.reduce((acc, curr) => acc + curr.word.trim().split(/\s+/).length, 0);
      const remaining = (config as any).limitValue - wordsTyped;
      if (remaining > 0) {
        const words = nextStr.trim().split(/\s+/);
        if (words.length > remaining) {
          nextStr = words.slice(0, remaining).join(' ');
        }
      }
    }
    setCurrentWord(nextStr);
  }, [pool, config]);

  const startTimeRef = useRef<number | null>(null);
  const letterStatesRef = useRef<number[]>([]);
  const globalCiaRef = useRef({ c: 0, i: 0, a: 0 });
  const lastCiaRef = useRef({ c: 0, i: 0, a: 0 });
  const [ciaState, setCiaState] = useState({ c: 0, i: 0, a: 0 });

  // Per-second Monkeytype-style telemetry refs
  const rawKeystrokesRef = useRef(0);
  const prevTypedLenRef = useRef(0);
  const errorsInSecRef = useRef(0);
  const prevRawAtSecRef = useRef(0);
  const timelineRef = useRef<TimelinePoint[]>([]);
  const lastRecordedSecRef = useRef(0);

  const calcNetWpmAt = useCallback((elapsedSec: number) => {
    if (elapsedSec <= 0) return 0;
    const completedCorrectChars = completedRef.current
      .filter((w) => w.correct)
      .reduce((s, w) => s + w.word.length, 0);
    const activeCorrectChars = letterStatesRef.current.filter((st) => st === 1 || st === 3).length;
    return Math.min(350, Math.round(((completedCorrectChars + activeCorrectChars) / 5) / (elapsedSec / 60)));
  }, []);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const isWordsMode = (config as any).limitMode === 'words';
    const elapsed = Math.max(0.1, isWordsMode ? timeLeftRef.current : duration - timeLeftRef.current);

    if (timelineRef.current.length === 0 || elapsed - lastRecordedSecRef.current >= 0.4) {
      const sec = Math.max(1, Math.round(elapsed));
      const lastPt = timelineRef.current[timelineRef.current.length - 1];
      const deltaSec = Math.max(0.4, elapsed - lastRecordedSecRef.current);
      const deltaRaw = Math.max(0, rawKeystrokesRef.current - prevRawAtSecRef.current);
      const instantRaw = Math.min(450, Math.round((deltaRaw / 5) / (deltaSec / 60)));
      const point: TimelinePoint = {
        sec: lastPt && sec <= lastPt.sec ? lastPt.sec + 1 : sec,
        wpm: calcNetWpmAt(elapsed),
        raw: instantRaw,
        errors: errorsInSecRef.current,
      };
      if (!lastPt || timelineRef.current.length === 0 || elapsed - lastRecordedSecRef.current >= 0.4) {
        timelineRef.current.push(point);
      }
      prevRawAtSecRef.current = rawKeystrokesRef.current;
      errorsInSecRef.current = 0;
      lastRecordedSecRef.current = elapsed;
    }

    const rawWpm = Math.min(450, Math.round((rawKeystrokesRef.current / 5) / (elapsed / 60)));
    const raws = timelineRef.current.map((p) => p.raw);
    let consistency = 100;
    if (raws.length > 1) {
      const mean = raws.reduce((a, b) => a + b, 0) / raws.length;
      if (mean > 0) {
        const variance = raws.reduce((sum, v) => sum + (v - mean) ** 2, 0) / raws.length;
        const sd = Math.sqrt(variance);
        consistency = Math.max(0, Math.min(100, Math.round((1 - sd / mean) * 100)));
      }
    }

    onFinish(completedRef.current, elapsed, { ...globalCiaRef.current }, {
      rawWpm,
      consistency,
      timeline: [...timelineRef.current],
    });
  }, [onFinish, config, duration, calcNetWpmAt]);

  // Timer starts on first keystroke.
  useEffect(() => {
    if (!started) return;
    startTimeRef.current = performance.now();
    let animFrameId: number;
    let lastUiTick = 0;
    const isWordsMode = (config as any).limitMode === 'words';
    
    const update = () => {
      if (finishedRef.current) return;
      const now = performance.now();
      const elapsedMs = now - (startTimeRef.current || now);
      const elapsedSec = elapsedMs / 1000;
      
      let newT = 0;
      let shouldFinish = false;
      
      if (isWordsMode) {
        newT = elapsedSec;
      } else {
        newT = Math.max(0, duration - elapsedSec);
        if (newT <= 0) {
          shouldFinish = true;
          newT = 0;
        }
      }
      
      timeLeftRef.current = newT;
      // Throttle timer state updates to ~12 Hz to avoid 60fps full-screen re-renders during typing
      if (shouldFinish || now - lastUiTick >= 80) {
        lastUiTick = now;
        setTimeLeft(newT);
      }
      
      // Calculate WPM
      const timeElapsed = isWordsMode ? newT : duration - newT;
      const correctWords = completedRef.current.filter(w => w.correct).length;
      const currentWpm = timeElapsed > 0 ? (correctWords / timeElapsed) * 60 : 0;

      // Record per-second timeline point(s)
      const currentSec = Math.floor(timeElapsed);
      if (currentSec > lastRecordedSecRef.current) {
        for (let sec = lastRecordedSecRef.current + 1; sec <= currentSec; sec++) {
          const isLatest = sec === currentSec;
          const deltaRaw = isLatest ? Math.max(0, rawKeystrokesRef.current - prevRawAtSecRef.current) : 0;
          const instantRaw = Math.min(450, Math.round((deltaRaw / 5) * 60));
          const errors = isLatest ? errorsInSecRef.current : 0;
          timelineRef.current.push({
            sec,
            wpm: calcNetWpmAt(sec),
            raw: instantRaw,
            errors,
          });
        }
        prevRawAtSecRef.current = rawKeystrokesRef.current;
        errorsInSecRef.current = 0;
        lastRecordedSecRef.current = currentSec;
      }
      
      if (onProgress) {
        const lastProg = (startTimeRef as any).lastProgressTime || 0;
        if (now - lastProg >= 1000) {
          (startTimeRef as any).lastProgressTime = now;
          const limit = (config as any).limitValue || 20;
          const progressPct = isWordsMode ? (completedRef.current.length / limit) * 100 : (timeElapsed / duration) * 100;
          onProgress(progressPct, currentWpm, { ...globalCiaRef.current });
        }
      }
      
      const cia = globalCiaRef.current;
      const prevCia = lastCiaRef.current;
      if (cia.c !== prevCia.c || cia.i !== prevCia.i || cia.a !== prevCia.a) {
        lastCiaRef.current = { c: cia.c, i: cia.i, a: cia.a };
        setCiaState({ c: cia.c, i: cia.i, a: cia.a });
      }

      if (shouldFinish) {
        finish();
      } else {
        animFrameId = requestAnimationFrame(update);
      }
    };
    
    animFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animFrameId);
  }, [started, finish, duration, onProgress, config, calcNetWpmAt]);

  // Focus input on mount.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Submits the current word (called from the auto-advance effect below,
  // and as an Enter-key fallback for keyboards/IMEs that delay firing
  // onChange until a key like Enter commits the composition).
  const submitWord = useCallback(
    (value: string) => {
      let tempC = 0, tempI = 0, tempA = 0;
      for (let i = 0; i < currentWord.length; i++) {
        if (i >= value.length) {
          tempI++; // Missed/Skipped letter
        } else {
          const state = letterStatesRef.current[i] || 0;
          if (state === 1) tempC++;
          else if (state === 3) tempA++;
          else tempI++; // Incorrect
        }
      }
      globalCiaRef.current.c += tempC;
      globalCiaRef.current.i += tempI;
      globalCiaRef.current.a += tempA;
      letterStatesRef.current = [];

      const word = value.slice(0, currentWord.length);
      const isCorrect = word === currentWord && value.length >= currentWord.length;
      const entry: TypedWord = { word: currentWord, correct: isCorrect };
      const newCompleted = [...completedRef.current, entry];
      completedRef.current = newCompleted;
      setCompleted(newCompleted);
      setFlash(isCorrect ? 'correct' : 'wrong');
      setTimeout(() => setFlash('none'), 200);

      const wordsTyped = newCompleted.reduce((acc, curr) => acc + curr.word.trim().split(/\s+/).length, 0);
      if ((config as any).limitMode === 'words' && wordsTyped >= ((config as any).limitValue || 20)) {
        finish();
        return;
      }

      nextWord();
      setTyped('');
      prevTypedLenRef.current = 0;
    },
    [currentWord, nextWord, finish, config]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (!started && value.length > 0) setStarted(true);

    if (value.length > prevTypedLenRef.current) {
      rawKeystrokesRef.current += value.length - prevTypedLenRef.current;
      for (let i = prevTypedLenRef.current; i < value.length; i++) {
        if (value[i] !== currentWord[i]) {
          errorsInSecRef.current += 1;
        }
      }
    }
    prevTypedLenRef.current = value.length;

    setTyped(value);
    
    // Update letter states for c/i/a tracking
    for (let i = 0; i < value.length; i++) {
      const isMatch = value[i] === currentWord[i];
      const currState = letterStatesRef.current[i] || 0;
      if (isMatch) {
        if (currState === 0) letterStatesRef.current[i] = 1; // Correct
        else if (currState === 2) letterStatesRef.current[i] = 3; // Almost correct
      } else {
        letterStatesRef.current[i] = 2; // Incorrect
      }
    }
  };

  // Auto-advance: reacts directly to state rather than the onChange event,
  // so it still fires correctly even on mobile keyboards/IMEs that batch
  // keystrokes and only flush the input's value on a delay.
  useEffect(() => {
    if (currentWord.length === 0) return;
    if (typed.length >= currentWord.length) {
      submitWord(typed);
    }
  }, [typed, currentWord, submitWord]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Visual keyboard capture
    const key = getKeyLabel(e);
    setActiveKeys(prev => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });

    if (e.key === 'Backspace' && typed === '') {
      e.preventDefault();
    }
    // Fallback: some mobile keyboards only flush composed text on Enter.
    // If the word hasn't auto-advanced yet, force it through on Enter.
    if (e.key === 'Enter' && typed.length > 0) {
      submitWord(typed);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const key = getKeyLabel(e);
    setActiveKeys(prev => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  return (
    <div
      className="h-full min-h-0 w-full bg-transparent text-slate-100 flex flex-col overflow-hidden"
      onMouseDown={(e) => {
        const t = e.target as HTMLElement;
        // Don't steal focus if clicking a real interactive element
        if (t.closest('button, a, input, select, textarea, [tabindex]')) return;
        e.preventDefault();
        inputRef.current?.focus();
      }}
    >
      {/* Top bar */}
      {!hideHeader && (
        <header className="w-full flex-none px-4 sm:px-8 py-[clamp(8px,2vh,24px)] flex items-center justify-between pointer-events-auto">
          <div className="w-full max-w-7xl mx-auto flex items-center justify-between">
            <button
              onClick={onQuit}
              className="text-sm font-mono text-slate-400 hover:text-[var(--hot)] transition-colors uppercase tracking-widest z-50 relative"
              style={{ transform: `translate(${layoutConfig.quitOffsetX || 0}px, ${layoutConfig.quitOffsetY || 0}px)` }}
            >
              &larr; Quit
            </button>
            <div 
              className="flex items-center gap-4 text-[clamp(18px,2vw,24px)] font-bold tabular-nums z-50 relative"
              style={{ transform: `translate(${layoutConfig.ciaOffsetX || 0}px, ${layoutConfig.ciaOffsetY || 0}px)` }}
            >
              <div className="text-slate-400 text-sm font-mono tracking-widest flex items-center gap-2">
                <span className="text-emerald-400">{ciaState.c}</span>/
                <span className="text-red-500">{ciaState.i}</span>/
                <span className="text-amber-400">{ciaState.a}</span>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Centered single word / Paragraph box */}
      <main className={`flex-1 min-h-0 w-full flex flex-col ${(config as any).mode !== 'words' ? (layoutConfig.boxAlign === 'left' ? 'items-start' : layoutConfig.boxAlign === 'right' ? 'items-end' : 'items-center') : 'items-center'} justify-center overflow-visible`}>
        <div
          className={`relative w-full transition-colors duration-150 select-none font-mono tracking-wide px-8 py-8 md:px-12 md:py-10 ${
            (config as any).mode === 'words' 
              ? 'translate-y-12 max-w-5xl text-center' 
              : `${layoutConfig.textAlign === 'center' ? 'text-center' : layoutConfig.textAlign === 'right' ? 'text-right' : 'text-left'} ${layoutConfig.showBox ? 'bg-[#15171e]/50 border border-slate-800/80 rounded-2xl shadow-xl' : 'border border-transparent'}`
          } ${
            flash === 'correct'
              ? 'text-emerald-400'
              : flash === 'wrong'
              ? 'text-red-500'
              : 'text-slate-100'
          }`}
          style={{ 
            fontSize: (config as any).mode !== 'words' ? `${layoutConfig.fontSize}px` : 'clamp(20px, 2.5vw, 32px)',
            maxWidth: (config as any).mode !== 'words' ? `min(100%, ${layoutConfig.maxChars}ch)` : undefined,
            transform: (config as any).mode !== 'words' ? `translate(${layoutConfig.boxOffsetX || 0}px, ${layoutConfig.boxOffsetY || 0}px)` : undefined
          }}
        >
          {/* Inner scroll window with fade mask to hide clipped ascenders/descenders */}
          <div 
            className="overflow-hidden relative"
            style={{ 
              height: (config as any).mode !== 'words' ? `${layoutConfig.numLines * 1.6}em` : '3.2em', 
              lineHeight: 1.6,
              WebkitMaskImage: layoutConfig.numLines === 1 
                ? 'linear-gradient(to right, black 0%, black 90%, transparent 100%)' 
                : 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
              maskImage: layoutConfig.numLines === 1 
                ? 'linear-gradient(to right, black 0%, black 90%, transparent 100%)' 
                : 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)'
            }}
          >
            <div 
              className="transition-transform duration-200 ease-out relative"
              style={{
                transform: layoutConfig.numLines === 1 
                  ? `translateX(-${scrollX}px)` 
                  : `translateY(calc(-${scrollLines} * 1.6em))`,
                whiteSpace: layoutConfig.numLines === 1 ? 'nowrap' : 'pre-wrap'
              }}
            >
              {/* Smooth Fluid Caret Bar */}
              <span
                className="absolute -translate-y-1/2 w-[3px] h-[1em] bg-[var(--theme-caret)] rounded-full pointer-events-none transition-all duration-150 ease-out animate-caret exclude-theme"
                style={{
                  left: `${caretLeft}px`,
                  top: `${caretTop}px`,
                  backgroundColor: 'var(--theme-caret)'
                }}
              />

              {currentWord.split('').map((ch, ci) => {
                let colorVar = '#64748b';
                let extraCls = 'exclude-theme';
                if (ci < typed.length) {
                  if (typed[ci] === ch) {
                    colorVar = 'var(--theme-text)';
                    extraCls = 'theme-text-override';
                  } else {
                    colorVar = '#ef4444';
                    extraCls = 'underline exclude-theme';
                  }
                } else if (ci === typed.length) {
                  colorVar = 'var(--foreground, white)';
                  extraCls = 'exclude-theme';
                }
                return (
                  <span
                    key={ci}
                    ref={(el) => { letterRefs.current[ci] = el; }}
                    className={`transition-colors ${extraCls}`}
                    style={{ color: colorVar }}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

      </main>

      {/* Hidden input captures keystrokes */}
      <input
        ref={inputRef}
        type="text"
        value={typed}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onCompositionEnd={(e) => setTyped(e.currentTarget.value)}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        className="absolute opacity-0 pointer-events-none"
        aria-label="Typing input"
      />

      <footer className="w-full max-w-7xl mx-auto flex-none px-4 sm:px-12 pb-8 pt-4 flex items-center justify-between min-h-0">
        {layoutConfig.showKeyboard !== false ? (
          <div 
            className="w-full max-w-[800px] perspective-[1200px] transition-transform duration-300"
            style={{ 
              transform: `translate(calc(-6rem + ${layoutConfig.keyboardOffsetX || 0}px), calc(120px + ${layoutConfig.keyboardOffsetY || 0}px)) scale(${layoutConfig.keyboardScale})`, 
              transformOrigin: 'bottom left' 
            }}
          >
            <LiveKeyboard activeKeys={activeKeys} />
          </div>
        ) : <div className="w-full max-w-[800px]" />}
        <div className="flex flex-col items-center gap-2 flex-none translate-y-[40px] ml-auto translate-x-24">
          <HourglassAnimation 
            durationVal={(config as any).limitMode === 'words' ? ((config as any).limitValue || 20) : config.duration} 
            timeLeft={(config as any).limitMode === 'words' ? Math.max(0, ((config as any).limitValue || 20) - completedRef.current.length) : timeLeft} 
            isTyping={started} 
          >
            <span className={`text-3xl font-bold tabular-nums tracking-widest ${!(config as any).limitMode || (config as any).limitMode === 'time' ? (timeLeft <= 5 ? 'text-red-500' : 'text-white') : 'text-white'}`}>{timeLeft.toFixed(2)}s</span>
          </HourglassAnimation>
        </div>
      </footer>


      {/* Virtual Keyboard Overlay */}
      {/* Handled globally by App.tsx, GameScreen listens to virtual_keydown */}
    </div>
  );
}