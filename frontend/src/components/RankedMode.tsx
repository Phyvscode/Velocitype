import { AnimatedCharacter } from './AnimatedCharacter';
import React, { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { useSocket } from '@/contexts/SocketContext';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { LANGUAGES } from '@/lib/languages';
import { THEMES } from '@/lib/themes';
import { loadDictionary, DICTIONARY, applyScrewedEffects } from "@/lib/words";

import { generateSentences } from '@/lib/quotes';
import LiveKeyboard, { getKeyLabel } from '@/components/LiveKeyboard';
import '../trip.css';
import '../ranked.css';
import { FlyingResourceOverlay, FlyingResourceRef, CoinIcon, HeartIcon } from './FlyingResourceOverlay';

export interface RankTierInfo {
  name: string;
  color: string;
  bg: string;
  border: string;
}

export function getRankTier(elo: number): RankTierInfo {
  if (elo >= 1800) {
    return { name: 'Apex', color: '#ffe08a', bg: 'rgba(245, 196, 81, 0.16)', border: 'rgba(245, 196, 81, 0.55)' };
  }
  if (elo >= 1400) {
    return { name: 'Diamond', color: '#67e8f9', bg: 'rgba(34, 211, 238, 0.14)', border: 'rgba(34, 211, 238, 0.5)' };
  }
  if (elo >= 1000) {
    return { name: 'Platinum', color: '#c4b5fd', bg: 'rgba(167, 139, 250, 0.14)', border: 'rgba(167, 139, 250, 0.5)' };
  }
  if (elo >= 600) {
    return { name: 'Gold', color: '#fcd34d', bg: 'rgba(251, 191, 36, 0.14)', border: 'rgba(251, 191, 36, 0.45)' };
  }
  if (elo >= 200) {
    return { name: 'Silver', color: '#e2e8f0', bg: 'rgba(148, 163, 184, 0.14)', border: 'rgba(148, 163, 184, 0.4)' };
  }
  return { name: 'Bronze', color: '#fdba74', bg: 'rgba(234, 88, 12, 0.14)', border: 'rgba(234, 88, 12, 0.42)' };
}

export const RANKED_CHARACTER_ROSTER = [
  { id: 'mushgirl', name: 'Mushgirl', role: 'Psychic · Chaos', accent: '#c084fc', abilities: ['Shrooms', 'Dyslexia', 'Blinking'] },
  { id: 'screwed', name: 'Screwed', role: 'Disruptor · Text', accent: '#ff5263', abilities: ['Scramble', 'Sabotage', 'Spam'] },
  { id: 'joker', name: 'Joker', role: 'Illusion · Mind', accent: '#a3e635', abilities: ['Delusion', 'Blindness', 'Amnesia'] },
  { id: 'gravity', name: 'Gravity', role: 'Control · Time', accent: '#38bdf8', abilities: ['Time Warp', 'Black Hole', 'Event Horizon'] },
  { id: 'moneyguy', name: 'Money Guy', role: 'Economy · Buff', accent: '#f5c451', abilities: ['Bribe', 'Greed', 'Inflation'] },
  { id: 'helper', name: 'Helper', role: 'Support · Tech', accent: '#34d399', abilities: ['Auto-Correct', 'Cleanse', 'Buyout'] },
] as const;

export function getCharacterAccent(charId: string): string {
  return RANKED_CHARACTER_ROSTER.find((c) => c.id === charId)?.accent || '#f5c451';
}

export function computeConsistency(samples: number[]): number {
  if (samples.length < 2) return 100;
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  if (mean === 0) return 100;
  const variance = samples.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / samples.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  return Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
}

interface RankedMatchData {
  matchId: string;
  language: string;
  role: 'host' | 'client';
  opponent: { 
    id: string; 
    username: string; 
    elo: number;
    colorTheme?: any;
    fontFamily?: string;
    bgTheme?: any;
    characters?: string[];
    fullTheme?: any;
  };
}

interface RankedMatchState {
  currentRound: number;
  scores: Record<string, number>;
}

interface Props {
  onBack: () => void;
  onOpenAuth?: () => void;
}

export interface RankedPlayerAreaProps {
  label: string;
  wpm: number;
  progress: number;
  targetText: string;
  typedText: string;
  activeKeys: Set<string>;
  gameState: string;
  isOpponent?: boolean;
  colorTheme?: any;
  fontFamily?: string;
  bgTheme?: any;
  cia?: {c: number, i: number, a: number} | null;
  charge: number;
  dyslexiaActive?: boolean;
  tripActive?: boolean;
  blinkActive?: boolean;
  joker1Active?: boolean;
  joker2Active?: boolean;
  joker3Active?: boolean;
  characters?: string[];
  goldenLetters?: Set<number>;
  buffedAbilities?: string[];
  fullTheme?: any;
  moneyguyActive?: boolean;
  coins?: number;
  hearts?: number;
  coinTargetRef?: React.RefObject<HTMLDivElement>;
  heartTargetRef?: React.RefObject<HTMLDivElement>;
  coinPulse?: boolean;
  heartPulse?: boolean;
  externalLetterRefs?: React.MutableRefObject<(HTMLSpanElement | null)[]>;
}

export function RankedPlayerArea({
  label,
  wpm,
  progress,
  targetText,
  typedText,
  activeKeys,
  gameState,
  isOpponent,
  colorTheme,
  fontFamily,
  bgTheme,
  cia,
  charge,
  dyslexiaActive,
  tripActive,
  blinkActive,
  joker1Active,
  joker2Active,
  joker3Active,
  characters = [],
  goldenLetters = new Set(),
  fullTheme,
  buffedAbilities = [],
  moneyguyActive = false,
  coins = 0,
  hearts = 0,
  coinTargetRef,
  heartTargetRef,
  coinPulse = false,
  heartPulse = false,
  externalLetterRefs,
}: RankedPlayerAreaProps) {
  const localLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const letterRefs = externalLetterRefs || localLetterRefs;
  const [caretLeft, setCaretLeft] = useState(0);
  const [caretTop, setCaretTop] = useState(0);
  const [scrollLines, setScrollLines] = useState(0);
  const [scrollOffsetPx, setScrollOffsetPx] = useState(0);
  const [visibleRange, setVisibleRange] = useState<{ start: number; end: number }>({ start: 0, end: 999999 });
  const [tripLevel, setTripLevel] = useState(0);
  const [splitActive, setSplitActive] = useState(false);
  const [splitOffset, setSplitOffset] = useState<{ x: number; y: number }>({ x: 8, y: 3 });
  const [dyslexiaFlips, setDyslexiaFlips] = useState<Record<number, '--fx' | '--fy'>>({});
  const dyslexiaBusyRef = useRef<Set<number>>(new Set());
  const [blinkStyle, setBlinkStyle] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const updateCaretPosition = useCallback(() => {
    if (letterRefs.current.length === 0 || !targetText) return;
    const totalChars = targetText.length;
    const nextIndex = Math.min(typedText.length, totalChars - 1);
    const firstEl = letterRefs.current[0];
    if (!firstEl) return;

    const getLineTop = (el: HTMLSpanElement) =>
      el.parentElement ? el.parentElement.offsetTop : el.offsetTop;

    const baseTop = getLineTop(firstEl);
    let line = 0;
    let lastTop = baseTop;
    let currentLine = 0;
    let currentLineTop = baseTop;

    const lineStarts: number[] = [0];

    for (let i = 0; i < totalChars; i++) {
      const el = letterRefs.current[i];
      if (!el) continue;
      const elTop = getLineTop(el);
      if (i > 0 && elTop > lastTop + 10) {
        line++;
        lastTop = elTop;
        lineStarts.push(i);
      }
      if (i === nextIndex) {
        currentLine = line;
        currentLineTop = lastTop;
      }
    }

    const vStart = lineStarts[currentLine] ?? 0;
    const vEnd =
      currentLine + 3 < lineStarts.length
        ? lineStarts[currentLine + 3] - 1
        : totalChars - 1;

    setScrollLines(currentLine);
    setScrollOffsetPx(currentLineTop - baseTop);
    setVisibleRange((prev) =>
      prev.start === vStart && prev.end === vEnd ? prev : { start: vStart, end: vEnd }
    );

    const nextEl = letterRefs.current[nextIndex];
    if (nextEl) {
      if (typedText.length >= targetText.length) {
        setCaretLeft(nextEl.offsetLeft + nextEl.offsetWidth);
      } else {
        setCaretLeft(nextEl.offsetLeft);
      }
      setCaretTop(nextEl.offsetTop + nextEl.offsetHeight / 2);
    }
  }, [typedText, targetText, fontFamily]);

  
  
  
  useEffect(() => {
    if (!tripActive) {
      setTripLevel(0);
      return;
    }
    setTripLevel(1); // start at level 1 (or 0 internally, but let's say 1 to match data-level="1")
    let currentLevel = 0;
    
    const rollLevel = () => {
      const r = Math.random();
      if (r < 0.5) currentLevel = Math.min(2, currentLevel + 1);
      else currentLevel = Math.max(0, currentLevel - 1);
      
      setTripLevel(currentLevel + 1); // mapping 0,1,2 to data-level 1,2,3
    };
    
    const interval = setInterval(rollLevel, 3000);
    return () => clearInterval(interval);
  }, [tripActive]);

  useEffect(() => {
    if (!tripActive) {
      setSplitActive(false);
      return;
    }
    let active = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const splitDuration = 3000; // 3s animation at a random position around the text

    const rollSplit = () => {
      if (active) return;
      if (Math.random() < 0.3) {
        active = true;
        const angle = Math.random() * Math.PI * 2;
        const dist = 10 + Math.random() * 8; // 10px to 18px radius in all directions (including on top/above and around)
        setSplitOffset({
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
        });
        setSplitActive(true);
        timeoutId = setTimeout(() => {
          setSplitActive(false);
          active = false;
        }, splitDuration);
      }
    };

    const interval = setInterval(rollSplit, 1000);
    return () => {
      clearInterval(interval);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [tripActive]);

  
  useEffect(() => {
    if (!dyslexiaActive) {
      dyslexiaBusyRef.current.clear();
      setDyslexiaFlips({});
      return;
    }
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    const interval = setInterval(() => {
      if (!containerRef.current) return;
      const letters = Array.from(
        containerRef.current.querySelectorAll('.dyslexia-char[data-char-idx]')
      ) as HTMLElement[];
      if (!letters.length) return;
      
      const n = 8 + Math.floor(Math.random() * 8);
      const updates: Record<number, '--fx' | '--fy'> = {};
      for (let i = 0; i < n; i++) {
        const ch = letters[Math.floor(Math.random() * letters.length)];
        const idx = Number(ch.dataset.charIdx);
        if (Number.isNaN(idx) || dyslexiaBusyRef.current.has(idx)) continue;
        dyslexiaBusyRef.current.add(idx);
        
        const prop: '--fx' | '--fy' = Math.random() < 0.5 ? "--fy" : "--fx";
        updates[idx] = prop;
        
        const tid = setTimeout(() => {
          dyslexiaBusyRef.current.delete(idx);
          setDyslexiaFlips(prev => {
            if (!(idx in prev)) return prev;
            const next = { ...prev };
            delete next[idx];
            return next;
          });
        }, 1200 + Math.random() * 1400); // 1.2s to 2.6s
        timeouts.push(tid);
      }
      if (Object.keys(updates).length > 0) {
        setDyslexiaFlips(prev => ({ ...prev, ...updates }));
      }
    }, 700);
    
    return () => {
      clearInterval(interval);
      timeouts.forEach(clearTimeout);
    };
  }, [dyslexiaActive]);


  useEffect(() => {
    const blinkInterval = buffedAbilities.includes('blinking') ? 2000 : 5000;
    if (!blinkActive) {
      setBlinkStyle('');
      return;
    }
    const STYLES = ['blinking', 'flickering'];
    let active = false;
    
    const rollBlink = () => {
      if (active) return;
      if (Math.random() < 0.3) {
        active = true;
        const style = STYLES[Math.floor(Math.random() * STYLES.length)];
        setBlinkStyle(style);
        setTimeout(() => {
          setBlinkStyle('');
          active = false;
        }, blinkInterval); // Wait enough time for either animation to finish (flicker is 5s, blink is 2s)
      }
    };
    
    const interval = setInterval(rollBlink, 2000);
    return () => clearInterval(interval);
  }, [blinkActive]);



  
  


  useLayoutEffect(() => {
    updateCaretPosition();
  }, [updateCaretPosition]);

  useEffect(() => {
    window.addEventListener('resize', updateCaretPosition);
    let ro: ResizeObserver | null = null;
    if (containerRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateCaretPosition());
      ro.observe(containerRef.current);
    }
    return () => {
      window.removeEventListener('resize', updateCaretPosition);
      if (ro) ro.disconnect();
    };
  }, [updateCaretPosition]);

  // Extract opponent colors if available
  let oppPrimaryHex = '#ef4444';
  let oppStyle = '';
  if (isOpponent && colorTheme) {
    const hexes = colorTheme.value.match(/#[0-9a-fA-F]{6}/g) || ['#f59e0b'];
    oppPrimaryHex = hexes[0];
    
    const oppThemeObj = fullTheme ? THEMES.find(t => t.name === fullTheme) : null;
    const oppSubColor = oppThemeObj ? oppThemeObj.subColor : 'var(--sub, #64748b)';
    
    const cssRules = (colorTheme && colorTheme.isGradient) ? `
      #opponent-area span.text-slate-500 {
        color: ${oppSubColor} !important;
      }
      #opponent-area span:not(.text-slate-500):not(.exclude-theme) {
        background-image: ${colorTheme.value} !important;
        -webkit-background-clip: text !important;
        -webkit-text-fill-color: transparent !important;
        color: transparent !important;
      }
    ` : (colorTheme ? `
      #opponent-area span.text-slate-500 {
        color: ${oppSubColor} !important;
      }
      #opponent-area span:not(.text-slate-500):not(.exclude-theme) {
        color: ${colorTheme.value} !important;
      }
    ` : `
      #opponent-area span.text-slate-500 {
        color: ${oppSubColor} !important;
      }
    `);
    const bgRules = bgTheme ? (bgTheme.isGradient ? `background: ${bgTheme.value} !important; background-attachment: fixed !important;` : `background: ${bgTheme.value} !important;`) : '';
    
    oppStyle = `
      #opponent-area {
        --hot: ${oppPrimaryHex};
        ${bgRules}
      }
      #opponent-area, #opponent-area * {
        font-family: "${fontFamily || 'Inter'}", sans-serif !important;
      }
      ${cssRules}
    `;
  }

  // Inject font stylesheet if needed
  useEffect(() => {
    if (isOpponent && fontFamily) {
      const linkId = `opponent-font-${fontFamily.replace(/\s+/g, '-')}`;
      if (!document.getElementById(linkId)) {
        const linkEl = document.createElement('link');
        linkEl.id = linkId;
        linkEl.rel = 'stylesheet';
        linkEl.href = `https://fonts.googleapis.com/css2?family=${fontFamily.replace(/\s+/g, '+')}:wght@400;500;600;700;800&display=swap`;
        document.head.appendChild(linkEl);
      }
    }
  }, [isOpponent, fontFamily]);

  return (
    <div id={isOpponent ? "opponent-area" : undefined} className={`flex-1 p-4 md:p-8 flex flex-col justify-center items-center relative w-full ${isOpponent ? 'bg-slate-900/20' : ''} ${tripActive ? 'trip-body tripping' : ''} ${blinkActive ? 'view-blink ' + blinkStyle : ''}`} data-level={tripActive ? String(tripLevel) : "0"}>
      {tripActive && (
        <div className="trip-layer">
          <div className="fog fog-1" />
          <div className="fog fog-2" />
          <div className="fog fog-3" />
          <div className="fog fog-4" />
          <div className="fog fog-5" />
          <div className="fog fog-6" />
        </div>
      )}
      {isOpponent && oppStyle && <style>{oppStyle}</style>}

      <div className="flex-1 w-full max-w-4xl mx-auto relative flex flex-col justify-center items-center overflow-visible py-4" ref={containerRef}>
        <div
          className={`ranked-stage-card ${isOpponent ? 'is-opponent' : ''} rounded-2xl px-7 py-6 sm:px-10 sm:py-7 relative w-full select-none font-mono tracking-wide text-center trip-text-target trip-text-glow ${splitActive ? 'splitting' : ''}`}
          style={{
            fontSize: 'clamp(14px, 1.8vw, 24px)',
            fontFamily: fontFamily ? `"${fontFamily}", monospace` : undefined,
            '--split-target-x': `${splitOffset.x.toFixed(2)}px`,
            '--split-target-y': `${splitOffset.y.toFixed(2)}px`,
          } as React.CSSProperties}
        >
          {/* Subtle Arena Corner Accents */}
          <span aria-hidden="true" className={`pointer-events-none absolute top-0 left-0 w-4 h-4 rounded-tl-2xl border-t-2 border-l-2 ${isOpponent ? 'border-[#ff3b5c]/70' : 'border-[#22d3ee]/70'}`} />
          <span aria-hidden="true" className={`pointer-events-none absolute top-0 right-0 w-4 h-4 rounded-tr-2xl border-t-2 border-r-2 ${isOpponent ? 'border-[#ff3b5c]/70' : 'border-[#f5c451]/70'}`} />
          <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 left-0 w-4 h-4 rounded-bl-2xl border-b-2 border-l-2 ${isOpponent ? 'border-[#ff3b5c]/70' : 'border-[#f5c451]/70'}`} />
          <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 right-0 w-4 h-4 rounded-br-2xl border-b-2 border-r-2 ${isOpponent ? 'border-[#ff3b5c]/70' : 'border-[#22d3ee]/70'}`} />
          <div 
            className="overflow-hidden relative py-3 -my-3"
            style={{ 
              height: 'calc(4.8em + 24px)',
              lineHeight: 1.6,
            }}
          >
            <div 
              className="transition-transform duration-200 ease-out relative"
              style={{
                transform: scrollOffsetPx > 0 ? `translateY(-${scrollOffsetPx}px)` : `translateY(calc(-${scrollLines} * 1.6em))`,
                whiteSpace: 'pre-wrap'
              }}
            >
              {/* Caret */}
              <span
                className="absolute -translate-y-1/2 w-[3px] h-[1em] rounded-full pointer-events-none transition-all duration-150 ease-out animate-caret exclude-theme"
                style={{
                  left: `${caretLeft}px`,
                  top: `${caretTop}px`,
                  opacity: gameState === 'playing' && !joker1Active ? 1 : 0,
                  backgroundColor: isOpponent ? oppPrimaryHex : (moneyguyActive ? '#fbbf24' : 'var(--hot)')
                }}
              />

              {(() => {
                const renderWords = (isSplitCopy: boolean) => {
                  const words = targetText.split(' ');
                  let charIndex = 0;
                  return words.map((word, wIdx) => {
                    const charsAndSpace = wIdx < words.length - 1 ? word.split('').concat([' ']) : word.split('');
                    return (
                      <span key={wIdx} className="inline-block whitespace-pre exclude-theme">
                        {charsAndSpace.map((char) => {
                          const i = charIndex++;
                          const isGolden = goldenLetters.has(i);
                          const isHiddenLine = i < visibleRange.start || i > visibleRange.end;

                          // Lines that have scrolled up above the top line or are below the 3 visible lines
                          // must be completely invisible and unaffected by any abilities.
                          if (isHiddenLine) {
                            return (
                              <span
                                key={i}
                                ref={isSplitCopy ? undefined : (el => letterRefs.current[i] = el)}
                                className="opacity-0 pointer-events-none select-none exclude-theme"
                                style={{
                                  opacity: 0,
                                  visibility: 'hidden',
                                  filter: 'none',
                                  textShadow: 'none',
                                  display: isGolden ? 'inline-block' : undefined,
                                  fontWeight: isGolden ? 800 : undefined,
                                }}
                              >
                                {char}
                              </span>
                            );
                          }

                          let color = 'text-slate-500';
                          let isUnTyped = false;

                          if (isGolden) {
                            // The gold letters will only be gold and no other color!
                            if (i < typedText.length && (typedText[i] === char || joker1Active)) {
                              color = 'gold-raised-char gold-typed-correct exclude-theme';
                            } else {
                              color = 'gold-raised-char exclude-theme';
                            }
                          } else if (i < typedText.length) {
                            let isCorrect = typedText[i] === char;
                            if (joker1Active) isCorrect = true; // Joker 1 makes all mistakes look correct
                            
                            if (isCorrect) {
                              color = !isOpponent ? 'text-[var(--hot)]' : (colorTheme ? 'correct-char' : 'text-red-400');
                            } else {
                              color = 'text-red-500 bg-red-500/20 exclude-theme';
                            }
                          } else if (i === typedText.length) {
                            color = 'text-slate-100 exclude-theme';
                          } else {
                            isUnTyped = true;
                          }
                          
                          // Joker 3: Only every 5th letter is colored, the rest are blank/slate (never masks gold letters)
                          if (!isGolden && joker3Active && i < typedText.length && (i + 1) % (buffedAbilities.includes('joker3') ? 3 : 5) !== 0) {
                            color = 'text-slate-500';
                          }

                          let styleObj: React.CSSProperties = isGolden ? { textShadow: 'none' } : {};

                          if (!isGolden && dyslexiaActive && isUnTyped) {
                            color += ' dyslexia-char';
                            const flipProp = dyslexiaFlips[i];
                            if (flipProp) {
                              (styleObj as Record<string, string | number>)[flipProp] = "-1";
                            }
                          }

                          return (
                            <span 
                              key={i} 
                              ref={isSplitCopy ? undefined : (el => letterRefs.current[i] = el)}
                              data-char-idx={isSplitCopy ? undefined : i}
                              className={`${color}`}
                              style={styleObj}
                            >
                              {char}
                            </span>
                          );
                        })}
                      </span>
                    );
                  });
                };

                return (
                  <>
                    {renderWords(false)}
                    {tripActive && splitActive && (
                      <div className="drunk-split-overlay" aria-hidden="true">
                        {renderWords(true)}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
      
      <div 
        className="w-full max-w-[600px] mx-auto mt-0 mb-32 origin-bottom transform-gpu -translate-y-8"
        style={{ transform: 'scale(0.75)' }}
      >
        <LiveKeyboard activeKeys={activeKeys} />
      </div>

      {/* Battery Charge Meter OR Coin & Heart HUD */}
      {moneyguyActive ? (
        <div className="absolute bottom-6 left-6 flex items-center gap-3 select-none">
          {/* Coin Symbol + Count */}
          <div 
            ref={coinTargetRef}
            className={`ranked-glass flex items-center gap-2 px-3 py-1.5 rounded-full border-amber-400/35 transition-transform duration-200 ${coinPulse ? 'resource-hit-pulse-coin' : ''}`}
          >
            <CoinIcon className="w-4 h-4" glow />
            <span className="font-mono text-xs font-bold text-amber-300">
              {joker2Active ? '???' : coins}
            </span>
          </div>

          {/* Heart Symbol + Count */}
          <div 
            ref={heartTargetRef}
            className={`ranked-glass flex items-center gap-2 px-3 py-1.5 rounded-full border-rose-500/35 transition-transform duration-200 ${heartPulse ? 'resource-hit-pulse-heart' : ''}`}
          >
            <HeartIcon className="w-4 h-4" glow />
            <span className="font-mono text-xs font-bold text-rose-400">
              {joker2Active ? '???' : hearts}
            </span>
          </div>
        </div>
      ) : (
        <div className="absolute bottom-6 left-6 ranked-glass px-3 py-1.5 rounded-full flex items-center gap-2.5 select-none">
          <div className="relative flex items-center">
            <div className="w-12 h-3.5 rounded-sm border border-[#f5c451]/45 relative overflow-hidden flex bg-slate-950/80">
              <div 
                className="h-full transition-all duration-200" 
                style={{
                  width: joker2Active ? '0%' : `${charge}%`,
                  background: isOpponent
                    ? 'linear-gradient(90deg, #ff3b5c, #fb7185)'
                    : 'linear-gradient(90deg, #22d3ee, #f5c451)',
                  boxShadow: isOpponent
                    ? '0 0 10px rgba(255, 59, 92, 0.7)'
                    : '0 0 10px rgba(245, 196, 81, 0.7)',
                }}
              />
            </div>
            <div className="w-[3px] h-1.5 bg-[#f5c451]/45 rounded-r-sm" />
          </div>
          <span className="font-mono text-[11px] font-bold tracking-wider" style={{ color: isOpponent ? '#fda4af' : '#ffe08a' }}>
            {joker2Active ? '???' : `${charge}%`}
          </span>
        </div>
      )}
      
      {/* OLD CHARS MOVED */}
    </div>
  );
}

export const RANKED_ABILITY_CATALOG = [
  { id: 'shrooms', name: 'Shrooms', cost: 30, char: 'mushgirl' },
  { id: 'dyslexia', name: 'Dyslexia', cost: 60, char: 'mushgirl' },
  { id: 'blinking', name: 'Blinking', cost: 100, char: 'mushgirl' },
  { id: 'scramble', name: 'Scramble', cost: 30, char: 'screwed' },
  { id: 'sabotage', name: 'Sabotage', cost: 60, char: 'screwed' },
  { id: 'spam', name: 'Spam', cost: 100, char: 'screwed' },
  { id: 'joker1', name: 'Delusion', cost: 30, char: 'joker' },
  { id: 'joker2', name: 'Blindness', cost: 60, char: 'joker' },
  { id: 'joker3', name: 'Amnesia', cost: 100, char: 'joker' },
  { id: 'gravity1', name: 'Time Warp', cost: 40, char: 'gravity' },
  { id: 'gravity2', name: 'Black Hole', cost: 70, char: 'gravity' },
  { id: 'gravity3', name: 'Event Horizon', cost: 110, char: 'gravity' },
  { id: 'moneyguy1', name: 'Bribe', cost: 30, char: 'moneyguy' },
  { id: 'moneyguy2', name: 'Greed', cost: 60, char: 'moneyguy' },
  { id: 'moneyguy3', name: 'Inflation', cost: 100, char: 'moneyguy' },
  { id: 'helper1', name: 'Auto-Correct', cost: 30, char: 'helper' },
  { id: 'helper2', name: 'Cleanse', cost: 60, char: 'helper' },
  { id: 'helper3', name: 'Buyout', cost: 100, char: 'helper' },
];

// Base coin/heart price of an ability, by its charge-cost tier
export const baseCoinHeart = (cost: number) => {
  if (cost <= 40) return { c: 100, h: 20 };
  if (cost <= 70) return { c: 150, h: 10 };
  return { c: 300, h: 30 };
};

export default function RankedMode({ onBack, onOpenAuth }: Props) {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const [language, setLanguage] = useState('english');
  const [queueing, setQueueing] = useState(false);
  const [matchData, setMatchData] = useState<RankedMatchData | null>(null);
  const matchDataRef = useRef<RankedMatchData | null>(null);
  useEffect(() => { matchDataRef.current = matchData; }, [matchData]);
  
  // Game state
  const [sentences, setSentences] = useState<string[]>([]);
  const sentencesRef = useRef<string[]>([]);
  const [gameState, setGameState] = useState<'waiting_ready' | 'playing' | 'round_finished' | 'match_finished'>('waiting_ready');
  const [currentRound, setCurrentRound] = useState(0);
  const [myProgress, setMyProgress] = useState(0);
  const [myCharge, setMyCharge] = useState(0);
  const myChargeRef = useRef(0);
  const [oppCharge, setOppCharge] = useState(0);
  const [myCoins, setMyCoins] = useState(0);
  const [myHearts, setMyHearts] = useState(0);
  const myCoinsRef = useRef(0);
  const myHeartsRef = useRef(0);
  const goldenLettersRef = useRef<Set<number>>(new Set());
  const [goldenLetters, setGoldenLetters] = useState<Set<number>>(new Set());
  const claimedGoldenRef = useRef<Set<number>>(new Set());
  const flyingResourceRef = useRef<FlyingResourceRef>(null);
  const coinTargetRef = useRef<HTMLDivElement>(null);
  const heartTargetRef = useRef<HTMLDivElement>(null);
  const [coinPulse, setCoinPulse] = useState(false);
  const [heartPulse, setHeartPulse] = useState(false);
  const myLetterElementsRef = useRef<(HTMLSpanElement | null)[]>([]);

  const triggerCoinSpawn = useCallback((charIndex: number) => {
    let startX = window.innerWidth / 2;
    let startY = window.innerHeight / 2;
    const letterEl = myLetterElementsRef.current[charIndex];
    if (letterEl) {
      const rect = letterEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const angle = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 22;
      startX = cx + Math.cos(angle) * dist;
      startY = cy + Math.sin(angle) * dist;
    }
    let targetX = 50;
    let targetY = window.innerHeight - 50;
    if (coinTargetRef.current) {
      const tRect = coinTargetRef.current.getBoundingClientRect();
      targetX = tRect.left + tRect.width / 2;
      targetY = tRect.top + tRect.height / 2;
    }
    flyingResourceRef.current?.spawnCoin(startX, startY, targetX, targetY, () => {
      setMyCoins(c => c + 5);
      myCoinsRef.current += 5;
      setGoldCollected(g => g + 1);
      setCoinPulse(true);
      setTimeout(() => setCoinPulse(false), 350);
    });
  }, []);

  const triggerHeartSpawn = useCallback((charIndex: number) => {
    let startX = window.innerWidth / 2;
    let startY = window.innerHeight / 2;
    const letterEl = myLetterElementsRef.current[charIndex];
    if (letterEl) {
      const rect = letterEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const angle = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 22;
      startX = cx + Math.cos(angle) * dist;
      startY = cy + Math.sin(angle) * dist;
    }
    let targetX = 90;
    let targetY = window.innerHeight - 50;
    if (heartTargetRef.current) {
      const tRect = heartTargetRef.current.getBoundingClientRect();
      targetX = tRect.left + tRect.width / 2;
      targetY = tRect.top + tRect.height / 2;
    }
    flyingResourceRef.current?.spawnHeart(startX, startY, targetX, targetY, () => {
      setMyHearts(h => h + 3);
      myHeartsRef.current += 3;
      setHeartPulse(true);
      setTimeout(() => setHeartPulse(false), 350);
    });
  }, []);

  const [myBuffedAbilities, setMyBuffedAbilities] = useState<string[]>([]);
  const prevValLengthRef = useRef(0);
  const [showAbilitySelect, setShowAbilitySelect] = useState<'moneyguy3' | 'helper3' | null>(null);
  const [pickedExternalAbility, setPickedExternalAbility] = useState<string | null>(null);
  const [helperPickedExternalAbility, setHelperPickedExternalAbility] = useState<string | null>(null);
  const [showRemoveAbilitySelect, setShowRemoveAbilitySelect] = useState(false);
  const [removedOppAbility, setRemovedOppAbility] = useState<string | null>(null);
  const [showBuffSelect, setShowBuffSelect] = useState(false);
  const [myCorrectWords, setMyCorrectWords] = useState(0);
  const myCorrectWordsRef = useRef(0);

  const [myBestLetter, setMyBestLetter] = useState<string | null>(null);
  const [myWorstLetter, setMyWorstLetter] = useState<string | null>(null);
  const [oppBestLetter, setOppBestLetter] = useState<string | null>(null);
  const [oppWorstLetter, setOppWorstLetter] = useState<string | null>(null);
  const myLetterStatsRef = useRef<Record<string, {c: number, i: number}>>({});
  const myWorstLetterRef = useRef<string | null>(null);

  const [myCia, setMyCia] = useState({c: 0, i: 0, a: 0});
  const myLetterStatesRef = useRef<number[]>([]);
  const [oppCia, setOppCia] = useState<{c: number, i: number, a: number} | null>(null);
  const [gravity1Count, setGravity1Count] = useState(0);
  const [showGravityPopup, setShowGravityPopup] = useState(false);
  const [gravityNotice, setGravityNotice] = useState<string | null>(null);
  const gravityNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [myWpm, setMyWpm] = useState(0);
  const [myRawWpm, setMyRawWpm] = useState(0);
  const [myAccuracy, setMyAccuracy] = useState(100);
  const [myConsistency, setMyConsistency] = useState(100);
  const mySpeedSamplesRef = useRef<number[]>([]);
  const myLastCharsRef = useRef<number>(0);
  const [startTime, setStartTime] = useState<number | null>(null);

  const [oppProgress, setOppProgress] = useState(0);
  const [oppWpm, setOppWpm] = useState(0);
  const [oppRawWpm, setOppRawWpm] = useState(0);
  const [oppAccuracy, setOppAccuracy] = useState(100);
  const [oppConsistency, setOppConsistency] = useState(100);
  const oppSpeedSamplesRef = useRef<number[]>([]);
  const oppLastCharsRef = useRef<number>(0);
  const [amIReady, setAmIReady] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [matchWinner, setMatchWinner] = useState<string | null>(null);
  const [eloChanges, setEloChanges] = useState<Record<string, number>>({});

  const [myTargetText, setMyTargetText] = useState('');
  const [oppTargetText, setOppTargetText] = useState('');

  const [typedText, setTypedText] = useState('');
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  // Opponent typing state
  const [oppTypedText, setOppTypedText] = useState('');
  const [oppActiveKeys, setOppActiveKeys] = useState<Set<string>>(new Set());

  const [selectedCharacters, setSelectedCharacters] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('velocitype_ranked_chars') || localStorage.getItem('velocitype_sandbox_characters');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 3) return parsed;
      }
    } catch {}
    return [];
  });
  const [myAbilities, setMyAbilities] = useState<string[]>([]);
  const [oppAbilities, setOppAbilities] = useState<string[]>([]);
  const [oppUpgrades, setOppUpgrades] = useState(0);
  const oppAbilitiesRef = useRef<string[]>([]);
  const [eventHorizonUsed, setEventHorizonUsed] = useState(false);
  const [goldCollected, setGoldCollected] = useState(0);
  const [oppCoins, setOppCoins] = useState(0);
  const [oppHearts, setOppHearts] = useState(0);
  const [oppInflation, setOppInflation] = useState({ coinPct: 0, heartPct: 0 });

  // Bribe active on EITHER side: both players get golden letters, coins & hearts
  const bribeActive = myAbilities.includes('moneyguy1') || oppAbilities.includes('moneyguy1');
  // Greed: -1% coin cost per gold letter collected (max 30%), hearts unaffected
  const greedPct = myAbilities.includes('moneyguy2') ? Math.min(30, goldCollected) : 0;
  // Opponent's Inflation raises my coin / heart prices
  const activeInflation = oppAbilities.includes('moneyguy3') ? oppInflation : { coinPct: 0, heartPct: 0 };
  const getAbilityCost = (cost: number) => {
    const b = baseCoinHeart(cost);
    return {
      c: Math.round(b.c * (1 - greedPct / 100) * (1 + activeInflation.coinPct / 100)),
      h: Math.round(b.h * (1 + activeInflation.heartPct / 100)),
    };
  };
  const canAffordAbility = (cost: number) => {
    const m = getAbilityCost(cost);
    return (bribeActive && myCoins >= m.c && myHearts >= m.h) || myCharge >= cost;
  };
  const payForAbility = (cost: number) => {
    const m = getAbilityCost(cost);
    if (bribeActive && myCoinsRef.current >= m.c && myHeartsRef.current >= m.h) {
      setMyCoins(c => c - m.c);
      setMyHearts(h => h - m.h);
      myCoinsRef.current -= m.c;
      myHeartsRef.current -= m.h;
    } else {
      setMyCharge(c => c - cost);
      myChargeRef.current -= cost;
    }
  };

  // Money Guy Inflation: tell the opponent how much their prices rise
  useEffect(() => {
    if (!socket || !matchData?.matchId) return;
    let coinPct = 0, heartPct = 0;
    if (myAbilities.includes('moneyguy3')) {
      const mine = RANKED_ABILITY_CATALOG.filter(a => selectedCharacters.includes(a.char));
      const unact = mine.filter(a => !myAbilities.includes(a.id) && !(a.id === 'gravity3' && eventHorizonUsed));
      if (unact.length === 0) {
        heartPct = 12;
      } else {
        const gp = myAbilities.includes('moneyguy2') ? Math.min(30, goldCollected) : 0;
        const num = unact.reduce((t, a) => t + Math.round(baseCoinHeart(a.cost).c * (1 - gp / 100)), 0);
        const den = unact.reduce((t, a) => t + baseCoinHeart(a.cost).c, 0);
        coinPct = Math.round((num / den) * 100);
      }
    }
    socket.emit('rankedInflation', { matchId: matchData.matchId, coinPct, heartPct });
  }, [myAbilities, goldCollected, eventHorizonUsed, selectedCharacters, matchData?.matchId, socket]);

  const [frame, setFrame] = useState(1);

  useEffect(() => {
    try {
      localStorage.setItem('velocitype_ranked_chars', JSON.stringify(selectedCharacters));
    } catch {}
    if (user && selectedCharacters.length === 3) {
      api.updateSettings({ selectedCharacters }).catch(() => {});
    }
  }, [selectedCharacters, user]);

  useEffect(() => { oppAbilitiesRef.current = oppAbilities; }, [oppAbilities]);
  useEffect(() => { myWorstLetterRef.current = myWorstLetter; }, [myWorstLetter]);

  useEffect(() => {
    if (bribeActive) {
      const newGolden = new Set<number>();
      for (let i = 0; i < myTargetText.length; i++) {
        if (myTargetText[i] !== ' ' && Math.random() < 0.3) {
          newGolden.add(i);
        }
      }
      goldenLettersRef.current = newGolden;
      setGoldenLetters(newGolden);
      claimedGoldenRef.current = new Set();
    } else {
      goldenLettersRef.current = new Set();
      setGoldenLetters(new Set());
      claimedGoldenRef.current = new Set();
    }
  }, [myTargetText, bribeActive]);

  useEffect(() => {
    if (gameState !== 'playing' || !startTime) return;
    const interval = setInterval(() => {
      const timeElapsed = (Date.now() - startTime) / 60000;
      if (timeElapsed > 0) {
        let correctCount = 0;
        for (let i = 0; i < typedText.length; i++) {
          if (typedText[i] === myTargetText[i]) {
            correctCount++;
          }
        }
        const wpm = Math.round((correctCount / 5) / timeElapsed);
        const rawWpm = Math.round((typedText.length / 5) / timeElapsed);
        const accuracy = typedText.length > 0 ? Math.round((correctCount / typedText.length) * 100) : 100;

        if (typedText.length > 0) {
          const charsThisSec = Math.max(0, typedText.length - myLastCharsRef.current);
          myLastCharsRef.current = typedText.length;
          const instantRaw = Math.round((charsThisSec / 5) * 60);
          mySpeedSamplesRef.current.push(instantRaw);
        }
        const consistency = computeConsistency(mySpeedSamplesRef.current);

        setMyWpm(wpm);
        setMyRawWpm(rawWpm);
        setMyAccuracy(accuracy);
        setMyConsistency(consistency);

        if (socket && matchData?.matchId) {
          socket.emit('updateRankedProgress', {
            matchId: matchData.matchId,
            progress: myProgress,
            wpm,
            rawWpm,
            accuracy,
            consistency,
            typedText,
            targetText: myTargetText,
            charge: myChargeRef.current,
            coins: myCoinsRef.current,
            hearts: myHeartsRef.current
          });
        }

        // Fallback for opponent in case socket didn't deliver them
        if (oppTypedText.length > 0) {
          let oppCorrect = 0;
          for (let i = 0; i < oppTypedText.length; i++) {
            if (oppTypedText[i] === (oppTargetText[i] || '')) oppCorrect++;
          }
          const oRaw = Math.round((oppTypedText.length / 5) / timeElapsed);
          const oAcc = Math.round((oppCorrect / oppTypedText.length) * 100);
          const oppCharsThisSec = Math.max(0, oppTypedText.length - oppLastCharsRef.current);
          oppLastCharsRef.current = oppTypedText.length;
          const oppInstantRaw = Math.round((oppCharsThisSec / 5) * 60);
          oppSpeedSamplesRef.current.push(oppInstantRaw);
          const oCons = computeConsistency(oppSpeedSamplesRef.current);

          setOppRawWpm(prev => prev || oRaw);
          setOppAccuracy(prev => prev !== 100 ? prev : oAcc);
          setOppConsistency(prev => prev !== 100 ? prev : oCons);
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [gameState, startTime, typedText, myTargetText, oppTargetText, oppTypedText]);

  useEffect(() => {
    if (gameState !== 'playing') return;
    const interval = setInterval(() => {
      setFrame(f => (f % 8) + 1);
    }, 100);
    return () => clearInterval(interval);
  }, [gameState]);

  useEffect(() => {
    if (!user || !socket || !isConnected) return;

    const onQueueJoined = () => setQueueing(true);
    const onMatchFound = async (data: RankedMatchData) => {
      setQueueing(false);
      setMatchData(data);
      setEventHorizonUsed(false);
      setGoldCollected(0);
      setOppCoins(0);
      setOppHearts(0);
      setOppInflation({ coinPct: 0, heartPct: 0 });
      myCorrectWordsRef.current = 0;
      setMyCorrectWords(0);
      setPickedExternalAbility(null);
      setHelperPickedExternalAbility(null);
      setRemovedOppAbility(null);
      
      // If host, generate payload
      if (data.role === 'host') {
        const langObj = LANGUAGES.find(l => l.id === data.language);
        if (langObj) {
          // Preload language dictionary
          await loadDictionary();
          // Generate 9 massive blocks of text (one for each round)
          const s = [];
          for (let i = 0; i < 9; i++) {
             // Generate enough text for a 60 second round (around 30 sentences ~ 150-200 words)
             const res = await generateSentences('', ['top', 'home', 'bottom'], 3, 12, 30, '');
             s.push(res.join(' ')); 
          }
          socket.emit('rankedMatchPayload', { matchId: data.matchId, sentences: s });
        }
      }
    };

    const onMatchReady = (data: { sentences: string[] }) => {
      setSentences(data.sentences);
      sentencesRef.current = data.sentences;
      setGameState('waiting_ready');
      setCurrentRound(0);
      setAmIReady(false);
    };

    const onRoundStart = (data: { round: number }) => {
      setGameState('playing');
      setCurrentRound(data.round);
      setTimeLeft(60);
      setTypedText('');
      setStartTime(Date.now());
      setMyProgress(0);
      setMyWpm(0);
      setMyRawWpm(0);
      setMyAccuracy(100);
      setMyConsistency(100);
      mySpeedSamplesRef.current = [];
      myLastCharsRef.current = 0;
      setMyCia({c: 0, i: 0, a: 0});
      myLetterStatesRef.current = [];
      setOppCia(null);
      setOppProgress(0);
      setOppWpm(0);
      setOppRawWpm(0);
      setOppAccuracy(100);
      setOppConsistency(100);
      oppSpeedSamplesRef.current = [];
      oppLastCharsRef.current = 0;
      setGravity1Count(0);
      setShowGravityPopup(false);
      
      let newTargetText = sentencesRef.current[data.round] || sentencesRef.current[0] || "Hello world.";
      if (matchDataRef.current?.opponent.characters?.includes("screwed")) {
        newTargetText = applyScrewedEffects(newTargetText, oppAbilitiesRef.current, myWorstLetterRef.current);
      }

      setMyTargetText(newTargetText);

      setTimeout(() => inputRef.current?.focus(), 100);
    };

    const onOpponentProgress = (data: { progress: number; wpm: number; typedText?: string; activeKeys?: string[]; targetText?: string; cia?: {c: number, i: number, a: number}; charge?: number; bestLetter?: string; worstLetter?: string; rawWpm?: number; accuracy?: number; consistency?: number; coins?: number; hearts?: number; }) => {
      if (data.coins !== undefined) setOppCoins(data.coins);
      if (data.hearts !== undefined) setOppHearts(data.hearts);
      setOppProgress(data.progress);
      setOppWpm(data.wpm);
      if (data.rawWpm !== undefined) setOppRawWpm(data.rawWpm);
      if (data.accuracy !== undefined) setOppAccuracy(data.accuracy);
      if (data.consistency !== undefined) setOppConsistency(data.consistency);
      if (data.cia) setOppCia(data.cia);
      if (data.charge !== undefined) setOppCharge(data.charge);
      if (data.bestLetter !== undefined) setOppBestLetter(data.bestLetter);
      if (data.worstLetter !== undefined) setOppWorstLetter(data.worstLetter);

      if (data.activeKeys) setOppActiveKeys(new Set(data.activeKeys));
      if (data.targetText !== undefined) setOppTargetText(data.targetText);
      if (data.typedText !== undefined) {
        setOppTypedText(data.typedText);
        
      }
    };

    const onRoundEnd = (data: { winnerId: string; scores: Record<string, number> }) => {
      setGameState('round_finished');
      setScores(data.scores);
      // Event Horizon is 1-time only for that round: consume it when the round finishes
      setMyAbilities(prev => {
        if (prev.includes('gravity3') || prev.includes('gravity3_buffed')) {
          setEventHorizonUsed(true);
          return prev.filter(a => a !== 'gravity3' && a !== 'gravity3_buffed');
        }
        return prev;
      });
      setOppAbilities(prev => {
        const next = prev.filter(a => a !== 'gravity3' && a !== 'gravity3_buffed');
        oppAbilitiesRef.current = next;
        return next;
      });
    };

    const onNextRound = (data: { round: number }) => {
      setGameState('waiting_ready');
      setCurrentRound(data.round);
      setAmIReady(false);
      setOppTypedText('');
      setOppActiveKeys(new Set());
    };

    const onMatchFinished = (data: { winnerId: string; scores: Record<string, number>; eloChanges: Record<string, number> }) => {
      setGameState('match_finished');
      setMatchWinner(data.winnerId);
      setScores(data.scores);
      setEloChanges(data.eloChanges);
    };

    const onOpponentDisconnected = () => {
      alert('Opponent disconnected. You win by default!');
    };

    const onOpponentUpgrades = (data: { upgrades: string[] | number }) => {
      if (Array.isArray(data.upgrades)) {
        setOppAbilities(data.upgrades);
        oppAbilitiesRef.current = data.upgrades;
        setOppUpgrades(data.upgrades.length);
      } else if (typeof data.upgrades === 'number') {
        setOppUpgrades(data.upgrades);
      }
    };

    const showGravityNotice = (msg: string) => {
      setGravityNotice(msg);
      if (gravityNoticeTimerRef.current) clearTimeout(gravityNoticeTimerRef.current);
      gravityNoticeTimerRef.current = setTimeout(() => setGravityNotice(null), 3500);
    };

    // Time Warp: when timer hits 0, server adds +10s (+20s if buffed) for BOTH players when the caster is slower (max 3 per match)
    const onGravityTimeSync = (data: { amountSec: number; casterId?: string; usesLeft?: number }) => {
      setTimeLeft(data.amountSec);
      showGravityNotice(`TIME WARP! +${data.amountSec}s for both players${data.usesLeft !== undefined ? ` (${data.usesLeft} left)` : ''}`);
    };

    // Event Horizon: server ends the round instantly (round end itself arrives via rankedRoundEnd)
    const onGravityEventHorizon = () => {
      showGravityNotice('EVENT HORIZON! Round ended early');
    };

    const onGravitySabotage = () => {
      setShowGravityPopup(true);
    };

    const onAbilityRemoved = (data: { abilityId: string }) => {
      if (!data?.abilityId) return;
      setMyAbilities(prev => prev.filter(a => a !== data.abilityId && a !== `${data.abilityId}_buffed`));
      setMyBuffedAbilities(prev => prev.filter(a => a !== data.abilityId));
      setPickedExternalAbility(prev => (prev === data.abilityId ? null : prev));
      setHelperPickedExternalAbility(prev => (prev === data.abilityId ? null : prev));
      showGravityNotice(`CLEANSED! Opponent removed your ${data.abilityId.toUpperCase()} ability!`);
    };

    const onInflation = (data: { coinPct: number; heartPct: number }) => {
      setOppInflation({ coinPct: Number(data?.coinPct) || 0, heartPct: Number(data?.heartPct) || 0 });
    };

    socket.on('rankedQueueJoined', onQueueJoined);
    socket.on('rankedGravityTimeSync', onGravityTimeSync);
    socket.on('rankedGravityEventHorizon', onGravityEventHorizon);
    socket.on('rankedGravitySabotage', onGravitySabotage);
    socket.on('rankedAbilityRemoved', onAbilityRemoved);
    socket.on('rankedInflation', onInflation);
    socket.on('rankedMatchFound', onMatchFound);
    socket.on('rankedMatchReady', onMatchReady);
    socket.on('rankedRoundStart', onRoundStart);
    socket.on('rankedOpponentProgress', onOpponentProgress);
    socket.on('rankedOpponentUpgrades', onOpponentUpgrades);
    socket.on('rankedRoundEnd', onRoundEnd);
    socket.on('rankedNextRound', onNextRound);
    socket.on('rankedMatchFinished', onMatchFinished);
    socket.on('rankedOpponentDisconnected', onOpponentDisconnected);

    return () => {
      if (matchDataRef.current) {
        socket.emit('leaveRankedMatch', { matchId: matchDataRef.current.matchId });
      }
      socket.emit('leaveRankedQueue', { language: 'english' }); // just in case they leave while queueing
      socket.off('rankedQueueJoined', onQueueJoined);
      socket.off('rankedGravityTimeSync', onGravityTimeSync);
      socket.off('rankedGravityEventHorizon', onGravityEventHorizon);
      socket.off('rankedGravitySabotage', onGravitySabotage);
      socket.off('rankedAbilityRemoved', onAbilityRemoved);
      socket.off('rankedInflation', onInflation);
      socket.off('rankedMatchFound', onMatchFound);
      socket.off('rankedMatchReady', onMatchReady);
      socket.off('rankedRoundStart', onRoundStart);
      socket.off('rankedOpponentProgress', onOpponentProgress);
      socket.off('rankedOpponentUpgrades', onOpponentUpgrades);
      socket.off('rankedRoundEnd', onRoundEnd);
      socket.off('rankedNextRound', onNextRound);
      socket.off('rankedMatchFinished', onMatchFinished);
      socket.off('rankedOpponentDisconnected', onOpponentDisconnected);
    };
  }, [user, socket, isConnected]);

  const handleJoinQueue = () => {
    if (!socket || !user) return;
    setQueueing(true);
    socket.emit('joinRankedQueue', { 
      userId: user.id, 
      username: user.username, 
      elo: (user as any).elo || 10,
      language,
      colorTheme: user.colorTheme,
      fontFamily: user.fontFamily,
      characters: selectedCharacters,
      fullTheme: localStorage.getItem('velocitype_full_theme')
    });
  };

  const handleLeaveQueue = () => {
    if (!socket) return;
    socket.emit('leaveRankedQueue', { language });
    setQueueing(false);
  };

  const handleReady = () => {
    if (!socket || !matchData) return;
    setAmIReady(true);
    socket.emit('rankedReady', { matchId: matchData.matchId });
  };

  // Timer state
  const [timeLeft, setTimeLeft] = useState(60);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (gameState === 'playing' && timeLeft > 0 ) {
      const hasOppBlackHole = oppAbilities.includes('gravity2') || oppAbilities.includes('gravity2_buffed');
      const isBuffedBlackHole = oppAbilities.includes('gravity2_buffed');
      if (hasOppBlackHole && (timeLeft === 40 || timeLeft === 20 || (isBuffedBlackHole && timeLeft === 30))) {
        setShowGravityPopup(true);
      }
      timerRef.current = setTimeout(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (gameState !== 'playing') {
      if (timerRef.current) clearTimeout(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [timeLeft, gameState, oppAbilities]);

  useEffect(() => {
    if (!showGravityPopup) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        setShowGravityPopup(false);
        setTimeout(() => inputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGravityPopup]);

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (gameState !== 'playing' || !matchData || !socket || timeLeft <= 0 || showGravityPopup) return;
    let val = e.target.value;
    let target = myTargetText;
    
    if (val.length > target.length) {
      val = val.slice(0, target.length);
    }
    
    // Check spacebar completion (and count words written right for Helper ability 1)
    if (val.length > typedText.length && val[val.length - 1] === ' ') {
      const wordStart = val.lastIndexOf(' ', val.length - 2) + 1;
      const wordTyped = val.slice(wordStart, val.length - 1);
      const wordTarget = target.slice(wordStart, val.length - 1);
      
      let wordCorrectCount = 0;
      for (let i = 0; i < wordTyped.length; i++) {
        if (wordTyped[i] === wordTarget[i]) wordCorrectCount++;
      }
      const accuracy = wordTarget.length > 0 ? wordCorrectCount / wordTarget.length : 0;
      if (wordTarget.length > 0 && wordTyped === wordTarget) {
        myCorrectWordsRef.current += 1;
        setMyCorrectWords(myCorrectWordsRef.current);
      }
    }

    // Helper Ability 1: 5% base chance to correct any one of the letters you wrote wrong (+0.5% per right word, max 50%)
    const hasHelper1 = myAbilities.includes('helper1') || myAbilities.includes('helper1_buffed');
    if (hasHelper1 && val.length > typedText.length) {
      const lastIdx = val.length - 1;
      if (val[lastIdx] !== target[lastIdx]) {
        const isBuffedHelper = myAbilities.includes('helper1_buffed') || myBuffedAbilities.includes('helper1');
        const baseChance = isBuffedHelper ? 0.10 : 0.05;
        const stepChance = isBuffedHelper ? 0.01 : 0.005;
        const helperChance = Math.min(0.50, baseChance + myCorrectWordsRef.current * stepChance);
        if (Math.random() < helperChance) {
          const wrongIndices: number[] = [];
          for (let k = 0; k < val.length; k++) {
            if (val[k] !== target[k]) wrongIndices.push(k);
          }
          if (wrongIndices.length > 0) {
            const fixIdx = wrongIndices[Math.floor(Math.random() * wrongIndices.length)];
            val = val.slice(0, fixIdx) + target[fixIdx] + val.slice(fixIdx + 1);
            myLetterStatesRef.current[fixIdx] = 0;
          }
        }
      }
    }

    setTypedText(val);
    
    // CIA Tracking
    const prevC = myLetterStatesRef.current.filter(x => x === 1).length;
    let tempC = 0, tempI = 0, tempA = 0;
    for (let i = 0; i < val.length; i++) {
      const isMatch = val[i] === target[i];
      const currState = myLetterStatesRef.current[i] || 0;
      if (isMatch) {
        if (currState === 0) {
          myLetterStatesRef.current[i] = 1;
          if (goldenLettersRef.current.has(i) && !claimedGoldenRef.current.has(i)) {
            claimedGoldenRef.current.add(i);
            triggerCoinSpawn(i);
          }
        }
        else if (currState === 2) myLetterStatesRef.current[i] = 3;
      } else {
        if ((currState === 0 || currState === 1) && bribeActive) {
          triggerHeartSpawn(i);
        }
        myLetterStatesRef.current[i] = 2;
      }
    }
    
    for (let i = 0; i < val.length; i++) {
      const state = myLetterStatesRef.current[i] || 0;
      if (state === 1) tempC++;
      else if (state === 3) tempA++;
      else tempI++;
    }
    
    const newCia = { c: tempC, i: tempI, a: tempA };
    setMyCia(newCia);
    
    if (tempC > prevC) {
      const newCharge = Math.min(100, myChargeRef.current + (tempC - prevC));
      setMyCharge(newCharge);
      myChargeRef.current = newCharge;
    }
    
    // Only count correct characters for progress and WPM
    let correctCount = 0;
    for (let i = 0; i < val.length; i++) {
      if (val[i] === target[i]) correctCount++;
    }

    const progress = (correctCount / target.length) * 100;
    let maxI = -1, worstChar = null, maxC = -1, bestChar = null;
    for (const char in myLetterStatsRef.current) {
      if (myLetterStatsRef.current[char].i > maxI) { maxI = myLetterStatsRef.current[char].i; worstChar = char; }
      if (myLetterStatsRef.current[char].c > maxC) { maxC = myLetterStatsRef.current[char].c; bestChar = char; }
    }
    setMyBestLetter(bestChar);
    setMyWorstLetter(worstChar);

    const timeElapsed = (Date.now() - (startTime || Date.now())) / 60000;
    const words = correctCount / 5;
    const wpm = timeElapsed > 0 ? Math.round(words / timeElapsed) : 0;
    const rawWpm = timeElapsed > 0 ? Math.round((val.length / 5) / timeElapsed) : 0;
    const accuracy = val.length > 0 ? Math.round((correctCount / val.length) * 100) : 100;
    const consistency = computeConsistency(mySpeedSamplesRef.current);
    
    setMyProgress(progress);
    setMyWpm(wpm);
    setMyRawWpm(rawWpm);
    setMyAccuracy(accuracy);
    setMyConsistency(consistency);
    
    socket.emit('updateRankedProgress', { 
      matchId: matchData.matchId, 
      progress, 
      wpm, 
      rawWpm,
      accuracy,
      consistency,
      typedText: val, 
      activeKeys: Array.from(activeKeys),
      targetText: target,
      cia: newCia,
      bestLetter: bestChar,
      worstLetter: worstChar,

      charge: myChargeRef.current,
      coins: myCoinsRef.current,
      hearts: myHeartsRef.current
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (timeLeft <= 0) return;
    const key = getKeyLabel(e);
    setActiveKeys(prev => {
      const next = new Set(prev);
      next.add(key);
      socket?.emit('updateRankedProgress', { matchId: matchData?.matchId, progress: myProgress, wpm: myWpm, rawWpm: myRawWpm, accuracy: myAccuracy, consistency: myConsistency, typedText, activeKeys: Array.from(next), targetText: myTargetText });
      return next;
    });
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (timeLeft <= 0) return;
    const key = getKeyLabel(e);
    setActiveKeys(prev => {
      const next = new Set(prev);
      next.delete(key);
      socket?.emit('updateRankedProgress', { matchId: matchData?.matchId, progress: myProgress, wpm: myWpm, rawWpm: myRawWpm, accuracy: myAccuracy, consistency: myConsistency, typedText, activeKeys: Array.from(next), targetText: myTargetText });
      return next;
    });
  };

  if (!user) {
    return (
      <div className="ranked-arena min-h-[100dvh] w-full flex flex-col items-center justify-center p-6">
        <div className="ranked-scanline-accent fixed top-0 left-0 right-0 z-50" />
        <div className="ranked-glass-gold w-full max-w-lg p-10 rounded-2xl flex flex-col items-center gap-6 text-center">
          <button
            onClick={onBack}
            className="self-start text-slate-400 hover:text-[#ffe08a] uppercase tracking-widest text-xs font-mono transition-colors flex items-center gap-2 cursor-pointer"
          >
            <span>&larr;</span> Back
          </button>
          <span className="px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-widest font-bold border border-[#f5c451]/45 bg-[#f5c451]/10 text-[#ffe08a]">
            Ranked Arena · Season 1
          </span>
          <h2 className="font-display text-4xl uppercase tracking-widest ranked-gold-text">
            Enter The Arena
          </h2>
          <p className="font-mono text-xs text-slate-300 leading-relaxed max-w-sm">
            Sign in to draft champions, challenge rival typists, earn ELO, and climb the global leaderboard.
          </p>
          {onOpenAuth && (
            <button
              onClick={onOpenAuth}
              className="ranked-cta w-full py-4 rounded-xl font-mono text-xs uppercase tracking-widest cursor-pointer"
            >
              Sign In / Create Account
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="ranked-arena min-h-[100dvh] w-full flex flex-col items-center justify-center p-6">
        <div className="ranked-scanline-accent fixed top-0 left-0 right-0 z-50" />
        <div className="ranked-glass w-full max-w-md p-10 rounded-2xl flex flex-col items-center gap-5 text-center">
          <button
            onClick={onBack}
            className="self-start text-slate-400 hover:text-[#ffe08a] uppercase tracking-widest text-xs font-mono transition-colors flex items-center gap-2 cursor-pointer"
          >
            <span>&larr;</span> Back
          </button>
          <div className="relative w-14 h-14 flex items-center justify-center my-2">
            <span className="absolute inset-0 rounded-full border border-[#f5c451]/60 ranked-radar-ring" />
            <span className="w-3.5 h-3.5 rounded-full bg-[#f5c451] shadow-[0_0_16px_#f5c451]" />
          </div>
          <div className="text-[#ffe08a] font-mono text-xs uppercase tracking-widest">
            Connecting to Ranked Arena...
          </div>
        </div>
      </div>
    );
  }

  // 1. Setup / Queueing Screen — Championship Draft Lobby
  if (!matchData) {
    const myElo = (user as any).elo || 10;
    const myTier = getRankTier(myElo);

    return (
      <div className="ranked-arena min-h-[100dvh] w-full flex flex-col overflow-x-hidden">
        <div className="ranked-scanline-accent sticky top-0 z-40" />

        {/* Top Arena Header */}
        <header className="w-full max-w-[1440px] mx-auto px-6 md:px-10 py-5 flex items-center justify-between gap-4">
          <button
            onClick={onBack}
            className="ranked-glass px-4 py-2 rounded-lg text-slate-300 hover:text-[#ffe08a] hover:border-[#f5c451]/45 uppercase tracking-widest text-xs font-mono transition-all flex items-center gap-2 cursor-pointer"
          >
            <span>&larr;</span> Back
          </button>

          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#f5c451] shadow-[0_0_10px_#f5c451] animate-pulse" />
              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#ffe08a]">
                Ranked Arena · Season 1
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl tracking-widest uppercase ranked-gold-text leading-none mt-1">
              Draft Your Squad
            </h1>
          </div>

          <div
            className="px-3.5 py-2 rounded-xl flex items-center gap-2.5 font-mono text-xs"
            style={{
              background: myTier.bg,
              border: `1px solid ${myTier.border}`,
            }}
          >
            <span className="uppercase tracking-widest font-bold" style={{ color: myTier.color }}>
              {myTier.name}
            </span>
            <span className="w-px h-3.5 bg-white/15" />
            <span className="text-white font-bold tabular-nums">{myElo} ELO</span>
          </div>
        </header>

        {/* Main 2-Column Draft Layout */}
        <div className="flex-1 w-full max-w-[1440px] mx-auto px-6 md:px-10 pb-12 pt-4 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 items-start">
          {/* Left: Matchmaking Console */}
          <aside className="ranked-glass-gold rounded-2xl p-6 md:p-7 flex flex-col gap-6 lg:sticky lg:top-8">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ffe08a]/80">
                  1v1 Competitive
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Live
                </span>
              </div>
              <h2 className="font-display text-2xl tracking-widest uppercase text-white">
                Matchmaking
              </h2>
            </div>

            {/* Active 3-Slot Squad Preview */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
                  Active Squad
                </label>
                <span className={`text-[10px] font-mono font-bold uppercase tracking-widest ${selectedCharacters.length === 3 ? 'text-emerald-400' : 'text-[#f5c451]'}`}>
                  {selectedCharacters.length} / 3 Ready
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[0, 1, 2].map((slotIdx) => {
                  const charId = selectedCharacters[slotIdx];
                  const meta = RANKED_CHARACTER_ROSTER.find((c) => c.id === charId);
                  return (
                    <div
                      key={slotIdx}
                      onClick={() => {
                        if (!queueing && charId) {
                          setSelectedCharacters((prev) => prev.filter((c) => c !== charId));
                        }
                      }}
                      className={`h-24 rounded-xl flex flex-col items-center justify-center relative overflow-hidden transition-all ${
                        meta
                          ? 'cursor-pointer hover:brightness-110'
                          : 'border border-dashed border-white/15 bg-slate-950/50'
                      }`}
                      style={
                        meta
                          ? {
                              background: `radial-gradient(circle at 50% 35%, ${meta.accent}33, rgba(8,10,18,0.92))`,
                              border: `1px solid ${meta.accent}88`,
                            }
                          : undefined
                      }
                      title={meta ? `Click to remove ${meta.name}` : `Slot ${slotIdx + 1}`}
                    >
                      {meta ? (
                        <>
                          <span
                            className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full text-[9px] font-mono font-bold flex items-center justify-center text-black"
                            style={{ backgroundColor: meta.accent }}
                          >
                            {slotIdx + 1}
                          </span>
                          <AnimatedCharacter
                            id={meta.id}
                            className="h-16 object-contain"
                            style={meta.id === 'screwed' ? { transform: 'scaleX(-1)' } : undefined}
                            staticMode
                          />
                          <span className="font-mono text-[9px] uppercase tracking-wider text-slate-200 truncate max-w-[90%]">
                            {meta.name}
                          </span>
                        </>
                      ) : (
                        <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                          Slot {slotIdx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Language Selector */}
            <div className="space-y-2">
              <label className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block">
                Arena Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={queueing}
                className="w-full px-4 py-3.5 bg-[#090c16] border border-white/15 text-white font-mono text-xs uppercase tracking-wider focus:border-[#f5c451] focus:outline-none rounded-xl cursor-pointer disabled:opacity-50"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id} className="bg-[#090c16] text-white">
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Queue Action */}
            {queueing ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#22d3ee]/35 bg-[#22d3ee]/10 p-4 flex items-center gap-4">
                  <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                    <span className="absolute inset-0 rounded-full border border-[#22d3ee]/70 ranked-radar-ring" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#22d3ee] shadow-[0_0_12px_#22d3ee]" />
                  </div>
                  <div className="text-left">
                    <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#67e8f9]">
                      Searching...
                    </div>
                    <div className="font-mono text-[10px] text-slate-300 mt-0.5">
                      Matching rival in {LANGUAGES.find((l) => l.id === language)?.label || language}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleLeaveQueue}
                  className="w-full py-3.5 border border-[#ff3b5c]/60 text-[#fda4af] bg-[#ff3b5c]/15 font-mono text-xs uppercase tracking-widest font-bold hover:bg-[#ff3b5c] hover:text-white transition-all rounded-xl cursor-pointer"
                >
                  Cancel Matchmaking
                </button>
              </div>
            ) : (
              <button
                onClick={handleJoinQueue}
                disabled={selectedCharacters.length !== 3}
                className="ranked-cta w-full py-4 rounded-xl font-mono text-sm uppercase tracking-[0.18em] cursor-pointer disabled:cursor-not-allowed"
              >
                {selectedCharacters.length === 3
                  ? 'Find Match'
                  : `Select ${3 - selectedCharacters.length} More Champion${3 - selectedCharacters.length === 1 ? '' : 's'}`}
              </button>
            )}

            {/* Quick Format Rules */}
            <div className="pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-center font-mono">
              <div className="rounded-lg bg-white/[0.03] py-2 px-1">
                <div className="text-xs font-bold text-white">60s</div>
                <div className="text-[9px] text-slate-400 uppercase tracking-wider">Rounds</div>
              </div>
              <div className="rounded-lg bg-white/[0.03] py-2 px-1">
                <div className="text-xs font-bold text-[#ffe08a]">+15</div>
                <div className="text-[9px] text-slate-400 uppercase tracking-wider">Win ELO</div>
              </div>
              <div className="rounded-lg bg-white/[0.03] py-2 px-1">
                <div className="text-xs font-bold text-[#22d3ee]">3</div>
                <div className="text-[9px] text-slate-400 uppercase tracking-wider">Champions</div>
              </div>
            </div>
          </aside>

          {/* Right: Collectible Champion Roster Grid */}
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-slate-300 uppercase tracking-[0.2em]">
                Champion Roster <span className="text-slate-500">· Pick 3</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400 uppercase tracking-widest">
                Click card to toggle
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {RANKED_CHARACTER_ROSTER.map((char) => {
                const isSelected = selectedCharacters.includes(char.id);
                const slotNum = selectedCharacters.indexOf(char.id) + 1;
                return (
                  <button
                    key={char.id}
                    type="button"
                    disabled={queueing}
                    onClick={() => {
                      if (queueing) return;
                      if (isSelected) {
                        setSelectedCharacters((prev) => prev.filter((c) => c !== char.id));
                      } else if (selectedCharacters.length < 3) {
                        setSelectedCharacters((prev) => [...prev, char.id]);
                      }
                    }}
                    className={`ranked-champion-card ${isSelected ? 'is-selected' : ''} rounded-2xl p-5 text-left flex flex-col gap-3 overflow-hidden cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
                    style={{ '--char-accent': char.accent } as React.CSSProperties}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-widest font-semibold"
                        style={{
                          color: char.accent,
                          backgroundColor: `${char.accent}1f`,
                          border: `1px solid ${char.accent}44`,
                        }}
                      >
                        {char.role}
                      </span>
                      {isSelected ? (
                        <span className="w-6 h-6 rounded-full bg-[#f5c451] text-[#120c02] font-mono text-xs font-extrabold flex items-center justify-center shadow-[0_0_12px_rgba(245,196,81,0.75)]">
                          {slotNum}
                        </span>
                      ) : (
                        <span className="w-6 h-6 rounded-full border border-white/15 bg-white/[0.03]" />
                      )}
                    </div>

                    <div className="h-36 flex items-center justify-center relative">
                      <AnimatedCharacter
                        id={char.id}
                        className="h-36 object-contain transform-gpu transition-transform duration-300"
                        style={
                          char.id === 'screwed'
                            ? { transform: 'scale(-1.25, 1.25)' }
                            : { transform: 'scale(1.15)' }
                        }
                        staticMode
                      />
                    </div>

                    <div>
                      <h3 className="font-display text-2xl tracking-wider uppercase text-white leading-tight">
                        {char.name}
                      </h3>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {char.abilities.map((abName) => (
                          <span
                            key={abName}
                            className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 font-mono text-[9px] uppercase tracking-wider text-slate-300"
                          >
                            {abName}
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // 2. Match Screen (Championship Arena)
  const myScore = scores[socket?.id || ''] || 0;
  const oppScore = scores[matchData.opponent.id] || 0;
  const myElo = (user as any).elo || 10;
  const myTier = getRankTier(myElo);
  const oppTier = getRankTier(matchData.opponent.elo || 10);
  const timerPct = Math.max(0, Math.min(1, timeLeft / 60));
  const timerRadius = 42;
  const timerCircumference = 2 * Math.PI * timerRadius;
  const timerDashOffset = timerCircumference * (1 - timerPct);
  const isTimerDanger = timeLeft <= 10;

  // Glowing Round Win Pips
  const renderDots = (score: number, side: 'you' | 'opp') => {
    return (
      <div className="flex gap-2">
        {[0, 1, 2, 3, 4].map(i => (
          <div
            key={i}
            className={`w-3.5 h-3.5 rounded-full border transition-all duration-300 ${
              i < score
                ? side === 'you'
                  ? 'ranked-pip-active-you'
                  : 'ranked-pip-active-opp'
                : 'border-white/20 bg-slate-950/60'
            }`}
          />
        ))}
      </div>
    );
  };

  return (
    <div 
      className={`ranked-arena w-screen h-[100dvh] flex flex-col overflow-hidden relative`}
      data-level={oppUpgrades > 3 ? 3 : oppUpgrades}
      onMouseDown={(e) => {
        const t = e.target as HTMLElement;
        if (t.closest('button, select')) return;
        e.preventDefault();
        inputRef.current?.focus();
      }}
    >
      <div className="ranked-scanline-accent flex-none z-40" />
      <FlyingResourceOverlay ref={flyingResourceRef} />
      
      {/* Top Broadcast Scoreboard */}
      <div className="relative z-30 flex justify-between items-center px-6 md:px-10 py-4 border-b border-white/10 bg-[#070a14]/75 backdrop-blur-xl">
        <div className="flex items-center gap-5">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#22d3ee] shadow-[0_0_8px_#22d3ee]" />
              <div className="font-mono text-base sm:text-lg font-bold text-white uppercase tracking-widest">
                {user.username}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-0.5 font-mono text-[10px] uppercase tracking-widest">
              <span style={{ color: myTier.color }}>{myTier.name}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">{myElo} ELO</span>
            </div>
          </div>
          {renderDots(myScore, 'you')}
        </div>
        
        <div className="flex flex-col items-center text-center">
          <span className="font-mono text-[9px] uppercase tracking-[0.28em] text-[#ffe08a]/80">
            Ranked Arena
          </span>
          <div className="font-display text-2xl sm:text-3xl ranked-gold-text uppercase tracking-widest leading-none mt-0.5">
            Round {currentRound + 1}
          </div>
        </div>

        <div className="flex items-center gap-5 text-right">
          {renderDots(oppScore, 'opp')}
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-2">
              <div className="font-mono text-base sm:text-lg font-bold text-white uppercase tracking-widest">
                {matchData.opponent.username}
              </div>
              <span className="w-2 h-2 rounded-full bg-[#ff3b5c] shadow-[0_0_8px_#ff3b5c]" />
            </div>
            <div className="flex items-center gap-2 mt-0.5 font-mono text-[10px] uppercase tracking-widest">
              <span className="text-slate-400">{matchData.opponent.elo} ELO</span>
              <span className="text-slate-600">·</span>
              <span style={{ color: oppTier.color }}>{oppTier.name}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Match Screen Area */}
      <div className="flex-1 flex flex-col relative w-full max-w-5xl mx-auto px-4 md:px-8 justify-center items-center">
        {/* Playing Area */}
        <div className="flex-1 w-full flex flex-col min-h-0 justify-center items-center">
          <RankedPlayerArea
            label="Your Area"
            wpm={myWpm}
            progress={myProgress}
            targetText={myTargetText}
            typedText={typedText}
            activeKeys={activeKeys}
            gameState={gameState}
            cia={myCia}
            charge={myCharge}
            dyslexiaActive={oppAbilities.includes('dyslexia') || oppAbilities.includes('dyslexia_buffed')}
            tripActive={oppAbilities.includes('shrooms') || oppAbilities.includes('shrooms_buffed')}
            blinkActive={oppAbilities.includes('blinking') || oppAbilities.includes('blinking_buffed')}
            joker1Active={oppAbilities.includes('joker1') || oppAbilities.includes('joker1_buffed')}
            joker2Active={oppAbilities.includes('joker2') || oppAbilities.includes('joker2_buffed')}
            joker3Active={oppAbilities.includes('joker3') || oppAbilities.includes('joker3_buffed')}
            buffedAbilities={oppAbilities.filter(a => a.endsWith('_buffed')).map(a => a.replace('_buffed', ''))}
            characters={selectedCharacters}
            goldenLetters={goldenLetters}
            moneyguyActive={bribeActive}
            coins={myCoins}
            hearts={myHearts}
            coinTargetRef={coinTargetRef}
            heartTargetRef={heartTargetRef}
            coinPulse={coinPulse}
            heartPulse={heartPulse}
            externalLetterRefs={myLetterElementsRef}
          />
        </div>
        
        {/* Hidden Input for me */}
        <input 
          ref={inputRef}
          type="text"
          value={typedText}
          onChange={handleTyping}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          disabled={gameState !== 'playing'}
          className="absolute opacity-0 -z-10"
          autoFocus
        />

        {/* Center Countdown Timer Ring */}
        <div className="absolute left-1/2 top-4 -translate-x-1/2 z-30 pointer-events-none flex flex-col justify-start">
          {gameState === 'playing' && (
            <div className={`ranked-timer-ring ${isTimerDanger ? 'is-danger' : ''} rounded-full w-24 h-24 flex flex-col items-center justify-center relative pointer-events-auto`}>
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={timerRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="4"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={timerRadius}
                  fill="none"
                  stroke={isTimerDanger ? '#ff3b5c' : '#f5c451'}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={timerCircumference}
                  strokeDashoffset={oppAbilities.includes('joker3') ? 0 : timerDashOffset}
                  style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s ease' }}
                />
              </svg>
              {oppAbilities.includes('joker3') ? (
                <div className="font-display text-3xl text-slate-400 relative z-10">???</div>
              ) : (
                <div className="relative z-10 flex flex-col items-center leading-none">
                  <span className={`font-display text-3xl tabular-nums ${isTimerDanger ? 'text-[#ff5c77]' : 'text-white'}`}>
                    {timeLeft}
                  </span>
                  <span className={`text-[9px] font-mono uppercase tracking-widest mt-1 ${isTimerDanger ? 'text-[#ff3b5c]' : 'text-[#ffe08a]'}`}>
                    SEC
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>


      {/* Modals for Money Guy & Helper */}
      {showAbilitySelect && (() => {
        const sourceAbilityId = showAbilitySelect;
        const unselectedPool = [
          { id: 'shrooms', name: 'Shrooms', cost: 30, char: 'mushgirl', desc: 'Split double-vision & trippy fog' },
          { id: 'dyslexia', name: 'Dyslexia', cost: 60, char: 'mushgirl', desc: 'Inverts upcoming letters in place' },
          { id: 'blinking', name: 'Blinking', cost: 100, char: 'mushgirl', desc: 'Periodic screen blackout blink' },
          { id: 'scramble', name: 'Scramble', cost: 30, char: 'screwed', desc: 'Shuffles letters within words' },
          { id: 'sabotage', name: 'Sabotage', cost: 60, char: 'screwed', desc: 'Inserts worst letter every 3rd word' },
          { id: 'spam', name: 'Spam', cost: 100, char: 'screwed', desc: 'Inserts random 5-letter word every 10th word' },
          { id: 'joker1', name: 'Delusion', cost: 30, char: 'joker', desc: 'All mistakes appear correct' },
          { id: 'joker2', name: 'Blindness', cost: 60, char: 'joker', desc: 'Masks WPM and raw stats as ???' },
          { id: 'joker3', name: 'Amnesia', cost: 100, char: 'joker', desc: 'Only reveals every 5th letter, timer as ???' },
          { id: 'gravity1', name: 'Time Warp', cost: 40, char: 'gravity', desc: '+10s when timer hits 0 if your WPM is lower' },
          { id: 'gravity2', name: 'Black Hole', cost: 70, char: 'gravity', desc: 'Black Hole Sabotage popup (Ctrl+X)' },
          { id: 'gravity3', name: 'Event Horizon', cost: 110, char: 'gravity', desc: 'After 30s, ends round if your WPM is higher (1 round only)' },
          { id: 'moneyguy1', name: 'Bribe', cost: 30, char: 'moneyguy', desc: 'Both players get coins/hearts: golden letters (+5 coins) & mistakes grant +3 hearts' },
          { id: 'helper1', name: 'Auto-Correct', cost: 30, char: 'helper', desc: '5% chance to fix a wrong letter (+0.5% per right word, max 50%)' },
        ].filter(a => !selectedCharacters.includes(a.char) && !myAbilities.includes(a.id) && !(a.id === 'gravity3' && eventHorizonUsed));

        const selectExternalAbility = (abilityId: string) => {
          payForAbility(100);

          const newAbilities = [...myAbilities, sourceAbilityId, abilityId];
          setMyAbilities(newAbilities);
          if (sourceAbilityId === 'moneyguy3') {
            setPickedExternalAbility(abilityId);
          } else {
            setHelperPickedExternalAbility(abilityId);
          }
          if (typeof socket !== 'undefined' && socket) {
            socket.emit('rankedUpgrades', { matchId: matchData?.matchId, upgrades: newAbilities });
          }
          setShowAbilitySelect(null);
        };

        return (
          <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 border border-[var(--hot)] p-8 rounded-xl max-w-2xl w-full shadow-2xl">
              <div className="flex items-center justify-between gap-4 mb-2">
                <h3 className="font-display text-2xl text-[var(--hot)] uppercase tracking-widest">
                  Select Unselected Character Ability
                </h3>
                {unselectedPool.length > 0 && (
                  <button
                    onClick={() => {
                      const rand = unselectedPool[Math.floor(Math.random() * unselectedPool.length)];
                      selectExternalAbility(rand.id);
                    }}
                    className="px-3 py-1.5 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-400 hover:text-black text-amber-300 font-mono text-xs uppercase tracking-wider font-bold transition-all cursor-pointer"
                  >
                    🎲 Pick Random
                  </button>
                )}
              </div>
              <p className="text-slate-400 font-mono text-xs mb-6">
                Choose one ability from the characters not selected by you.
              </p>
              {unselectedPool.length === 0 ? (
                <div className="text-slate-400 font-mono text-xs py-6 text-center">
                  No unselected character abilities remaining.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pr-1">
                  {unselectedPool.map(ability => (
                    <button
                      key={ability.id}
                      onClick={() => selectExternalAbility(ability.id)}
                      className="p-3 border border-slate-700 bg-slate-800/90 hover:border-[var(--hot)] hover:bg-slate-700 transition-all text-left rounded-lg cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono text-xs uppercase tracking-widest text-white font-bold">
                          {ability.name}
                        </div>
                        <div className="text-[10px] font-mono text-[var(--hot)] uppercase mt-0.5">
                          {ability.char}
                        </div>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 leading-snug">
                        {ability.desc}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <button
                onClick={() => setShowAbilitySelect(null)}
                className="mt-6 text-xs font-mono text-slate-500 hover:text-white uppercase tracking-widest cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        );
      })()}

      {showRemoveAbilitySelect && (() => {
        const ABILITY_META: Record<string, { name: string; char: string }> = {
          shrooms: { name: 'Shrooms', char: 'mushgirl' },
          dyslexia: { name: 'Dyslexia', char: 'mushgirl' },
          blinking: { name: 'Blinking', char: 'mushgirl' },
          scramble: { name: 'Scramble', char: 'screwed' },
          sabotage: { name: 'Sabotage', char: 'screwed' },
          spam: { name: 'Spam', char: 'screwed' },
          joker1: { name: 'Delusion', char: 'joker' },
          joker2: { name: 'Blindness', char: 'joker' },
          joker3: { name: 'Amnesia', char: 'joker' },
          gravity1: { name: 'Time Warp', char: 'gravity' },
          gravity2: { name: 'Black Hole', char: 'gravity' },
          gravity3: { name: 'Event Horizon', char: 'gravity' },
          moneyguy1: { name: 'Bribe', char: 'moneyguy' },
          helper1: { name: 'Auto-Correct', char: 'helper' },
        };
        const oppActiveRemovable = oppAbilities.filter(
          a => !a.endsWith('_buffed') && !['moneyguy2', 'moneyguy3', 'helper2', 'helper3'].includes(a)
        );

        const removeOpponentAbility = (targetAbilityId: string) => {
          payForAbility(60);

          setOppAbilities(prev => {
            const next = prev.filter(a => a !== targetAbilityId && a !== `${targetAbilityId}_buffed`);
            oppAbilitiesRef.current = next;
            return next;
          });
          setRemovedOppAbility(targetAbilityId);

          const newAbilities = [...myAbilities, 'helper2'];
          setMyAbilities(newAbilities);
          if (typeof socket !== 'undefined' && socket) {
            socket.emit('rankedUpgrades', { matchId: matchData?.matchId, upgrades: newAbilities });
            socket.emit('rankedRemoveOpponentAbility', { matchId: matchData?.matchId, abilityId: targetAbilityId });
          }
          setShowRemoveAbilitySelect(false);
        };

        return (
          <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 border border-emerald-500 p-8 rounded-xl max-w-md w-full shadow-2xl">
              <div className="flex items-center justify-between gap-4 mb-2">
                <h3 className="font-display text-2xl text-emerald-400 uppercase tracking-widest">
                  Cleanse: Remove Ability
                </h3>
                {oppActiveRemovable.length > 0 && (
                  <button
                    onClick={() => {
                      const rand = oppActiveRemovable[Math.floor(Math.random() * oppActiveRemovable.length)];
                      removeOpponentAbility(rand);
                    }}
                    className="px-3 py-1 rounded border border-emerald-400/70 bg-emerald-500/20 hover:bg-emerald-400 hover:text-black text-emerald-300 font-mono text-xs uppercase tracking-wider font-bold transition-all cursor-pointer"
                  >
                    🎲 Random
                  </button>
                )}
              </div>
              <p className="text-slate-400 font-mono text-xs mb-6">
                Select one of your opponent's currently active abilities to remove it!
              </p>
              <div className="flex flex-col gap-3">
                {oppActiveRemovable.length === 0 ? (
                  <div className="text-red-400 text-xs font-mono">
                    Opponent has no active abilities to remove right now!
                  </div>
                ) : (
                  oppActiveRemovable.map(abilityId => {
                    const meta = ABILITY_META[abilityId] || { name: abilityId, char: 'ability' };
                    const isBuffed = oppAbilities.includes(`${abilityId}_buffed`);
                    return (
                      <button
                        key={abilityId}
                        onClick={() => removeOpponentAbility(abilityId)}
                        className="py-3 px-4 border border-slate-700 bg-slate-800 hover:bg-emerald-500 hover:text-black font-mono text-xs uppercase tracking-widest transition-colors cursor-pointer rounded flex justify-between items-center"
                      >
                        <span className="font-bold">
                          {meta.name} {isBuffed ? '(BUFFED)' : ''}
                        </span>
                        <span className="text-[10px] opacity-75">{meta.char}</span>
                      </button>
                    );
                  })
                )}
              </div>
              <button
                onClick={() => setShowRemoveAbilitySelect(false)}
                className="mt-6 text-xs font-mono text-slate-500 hover:text-white uppercase tracking-widest cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        );
      })()}

      {showBuffSelect && (
        <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-yellow-500 p-8 rounded max-w-md w-full">
            <h3 className="font-display text-2xl text-yellow-500 uppercase tracking-widest mb-2">Invest: Double Effect</h3>
            <p className="text-slate-400 font-mono text-xs mb-6">Select an active ability to double its effect permanently!</p>
            <div className="flex flex-col gap-4">
              {myAbilities.filter(a => !a.startsWith('moneyguy') && a !== 'helper2' && a !== 'helper3' && !a.endsWith('_buffed')).length === 0 ? (
                <div className="text-red-400 text-xs font-mono">You have no active abilities to buff!</div>
              ) : myAbilities.filter(a => !a.startsWith('moneyguy') && a !== 'helper2' && a !== 'helper3' && !a.endsWith('_buffed')).map(abilityId => {
                 const name = [
                    { id: 'shrooms', name: 'Shrooms' }, { id: 'dyslexia', name: 'Dyslexia' }, { id: 'blinking', name: 'Blinking' },
                    { id: 'scramble', name: 'Scramble' }, { id: 'sabotage', name: 'Sabotage' }, { id: 'spam', name: 'Spam' },
                    { id: 'joker1', name: 'Delusion' }, { id: 'joker2', name: 'Blindness' }, { id: 'joker3', name: 'Amnesia' },
                    { id: 'gravity1', name: 'Time Warp' }, { id: 'gravity2', name: 'Black Hole' }, { id: 'gravity3', name: 'Event Horizon' },
                    { id: 'helper1', name: 'Auto-Correct' }
                 ].find(x => x.id === abilityId)?.name || abilityId;
                 
                 const isBuffed = myBuffedAbilities.includes(abilityId);

                 return (
                  <button
                    key={abilityId}
                    disabled={isBuffed}
                    onClick={() => {
                      const mgCost = { c: 150, h: 10 }; // Invest cost (Tier 2)
                      if (myCharge >= 60) {
                        setMyCharge(c => c - 60);
                        myChargeRef.current -= 60;
                      } else {
                        setMyCoins(c => c - mgCost.c);
                        setMyHearts(h => h - mgCost.h);
                        myCoinsRef.current -= mgCost.c;
                        myHeartsRef.current -= mgCost.h;
                      }
                      
                      const newBuffs = [...myBuffedAbilities, abilityId];
                      setMyBuffedAbilities(newBuffs);
                      const newAbilities = [...myAbilities, 'moneyguy2', abilityId + '_buffed'];
                      setMyAbilities(newAbilities);
                      
                      if (typeof socket !== 'undefined' && socket) {
                         socket.emit('rankedUpgrades', { matchId: matchData?.matchId, upgrades: newAbilities });
                      }
                      setShowBuffSelect(false);
                    }}
                    className={`py-3 px-2 border border-slate-700 bg-slate-800 font-mono text-xs uppercase tracking-widest ${isBuffed ? 'opacity-50' : 'hover:bg-yellow-500 hover:text-black cursor-pointer'} transition-colors`}
                  >
                    {name} {isBuffed ? '(Already Buffed)' : ''}
                  </button>
                 );
              })}
            </div>
            <button onClick={() => setShowBuffSelect(false)} className="mt-6 text-xs font-mono text-slate-500 hover:text-white uppercase tracking-widest">Cancel</button>
          </div>
        </div>
      )}
  
      {gravityNotice && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-full border border-purple-400/70 bg-purple-950/90 text-purple-200 font-mono text-sm uppercase tracking-widest shadow-[0_0_30px_rgba(168,85,247,0.5)] pointer-events-none">
          🪐 {gravityNotice}
        </div>
      )}

      {showGravityPopup && gameState === 'playing' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm pointer-events-auto">
           <div className="bg-red-950 border border-red-500 p-8 rounded-xl shadow-[0_0_50px_rgba(239,68,68,0.5)] text-center animate-bounce">
              <h2 className="text-3xl text-red-500 font-display uppercase tracking-widest mb-4">Black Hole Sabotage!</h2>
              <p className="text-red-200 font-mono text-sm tracking-widest mb-4">You have been sucked into a gravity well!</p>
              <p className="text-white font-mono font-bold tracking-widest bg-red-900/50 p-4 rounded">Press CTRL + X to escape</p>
           </div>
        </div>
      )}
      
      
      {/* Bottom Stats & Right Side Characters */}
      {gameState === 'playing' && (
        <>
          {/* Bottom Bar: Esports Telemetry HUD Cards */}
          <div className="fixed bottom-0 left-0 w-full px-6 md:px-10 py-5 flex justify-between items-end pointer-events-none z-30 bg-gradient-to-t from-[#05060c] via-[#05060c]/60 to-transparent">
            {(() => {
              const isBlindMasked = oppAbilities.includes('joker2') || oppAbilities.includes('joker2_buffed');

              return (
                <>
                  <div className="ranked-glass-cyan rounded-2xl p-4 min-w-[210px] flex flex-col gap-2 pointer-events-auto">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-lg text-[#67e8f9] tracking-widest uppercase">You</h3>
                      <span className="font-mono text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#22d3ee]/15 text-[#67e8f9] border border-[#22d3ee]/30">
                        {myTier.name}
                      </span>
                    </div>
                    <div className="font-mono text-3xl font-bold text-white tracking-wider leading-none">
                      {isBlindMasked ? '???' : myWpm} <span className="text-xs text-[#67e8f9]/80 font-normal">WPM</span>
                    </div>
                    {myCia && (
                      <div className="font-mono text-xs text-slate-400 tracking-widest">
                        {isBlindMasked ? (
                          <span className="text-slate-500">??? / ??? / ???</span>
                        ) : (
                          <>
                            <span className="text-emerald-400">{myCia.c}</span>/
                            <span className="text-[#ff5c77]">{myCia.i}</span>/
                            <span className="text-amber-300">{myCia.a}</span>
                          </>
                        )}
                      </div>
                    )}
                    {bribeActive ? (
                      <div className="font-mono text-[11px] text-slate-300 flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <CoinIcon className="w-3.5 h-3.5" glow />
                          <span className="text-amber-300 font-bold">{isBlindMasked ? '???' : myCoins}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <HeartIcon className="w-3.5 h-3.5" glow />
                          <span className="text-rose-400 font-bold">{isBlindMasked ? '???' : myHearts}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="font-mono text-[11px] text-[#ffe08a]">{isBlindMasked ? '???' : `${myCharge}%`} Charge</div>
                    )}
                    {myAbilities.includes('moneyguy2') && (
                      <div className="font-mono text-[10px] text-amber-300">Greed: -{greedPct}% coins ({goldCollected} gold)</div>
                    )}
                    {oppAbilities.includes('moneyguy3') && (activeInflation.coinPct > 0 || activeInflation.heartPct > 0) && (
                      <div className="font-mono text-[10px] text-[#ff5c77]">Inflation: +{activeInflation.coinPct}% coins{activeInflation.heartPct > 0 ? `, +${activeInflation.heartPct}% hearts` : ''}</div>
                    )}
                    {(myAbilities.includes('helper1') || myAbilities.includes('helper1_buffed')) && (() => {
                      const isBuffedHelper = myAbilities.includes('helper1_buffed') || myBuffedAbilities.includes('helper1');
                      const pct = Math.min(50, (isBuffedHelper ? 10 : 5) + myCorrectWords * (isBuffedHelper ? 1 : 0.5));
                      return (
                        <div className="font-mono text-[10px] text-emerald-400">
                          Auto-Correct: {isBlindMasked ? '???' : `${pct.toFixed(1)}%`} ({myCorrectWords})
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono text-center">
                      <div>
                        <div className="text-xs font-bold text-white">{isBlindMasked ? '???' : myRawWpm}</div>
                        <div className="text-[8px] text-slate-400 uppercase">Raw</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{isBlindMasked ? '???' : `${myAccuracy}%`}</div>
                        <div className="text-[8px] text-slate-400 uppercase">Acc</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{isBlindMasked ? '???' : `${myConsistency}%`}</div>
                        <div className="text-[8px] text-slate-400 uppercase">Con</div>
                      </div>
                    </div>
                  </div>

                  {/* Opponent Stats */}
                  <div className="ranked-glass-crimson rounded-2xl p-4 min-w-[210px] flex flex-col gap-2 text-right pointer-events-auto items-end">
                    <div className="flex items-center justify-between w-full gap-3">
                      <span className="font-mono text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff3b5c]/15 text-[#fda4af] border border-[#ff3b5c]/30">
                        {oppTier.name}
                      </span>
                      <h3 className="font-display text-lg text-[#ff5c77] tracking-widest uppercase">Opponent</h3>
                    </div>
                    <div className="font-mono text-3xl font-bold text-white tracking-wider leading-none">
                      {isBlindMasked ? '???' : oppWpm} <span className="text-xs text-[#fda4af]/80 font-normal">WPM</span>
                    </div>
                    {oppCia && (
                      <div className="font-mono text-xs text-slate-400 tracking-widest">
                        {isBlindMasked ? (
                          <span className="text-slate-500">??? / ??? / ???</span>
                        ) : (
                          <>
                            <span className="text-emerald-400">{oppCia.c}</span>/
                            <span className="text-[#ff5c77]">{oppCia.i}</span>/
                            <span className="text-amber-300">{oppCia.a}</span>
                          </>
                        )}
                      </div>
                    )}
                    {bribeActive ? (
                      <div className="font-mono text-[11px] text-slate-300 flex items-center gap-3 justify-end">
                        <div className="flex items-center gap-1">
                          <CoinIcon className="w-3.5 h-3.5" glow />
                          <span className="text-amber-300 font-bold">{isBlindMasked ? '???' : oppCoins}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <HeartIcon className="w-3.5 h-3.5" glow />
                          <span className="text-rose-400 font-bold">{isBlindMasked ? '???' : oppHearts}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="font-mono text-[11px] text-[#fda4af]">{isBlindMasked ? '???' : `${oppCharge}%`} Charge</div>
                    )}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono text-center w-full">
                      <div>
                        <div className="text-xs font-bold text-white">{isBlindMasked ? '???' : oppRawWpm}</div>
                        <div className="text-[8px] text-slate-400 uppercase">Raw</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{isBlindMasked ? '???' : `${oppAccuracy}%`}</div>
                        <div className="text-[8px] text-slate-400 uppercase">Acc</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{isBlindMasked ? '???' : `${oppConsistency}%`}</div>
                        <div className="text-[8px] text-slate-400 uppercase">Con</div>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>

          {/* Right Side Character Medallions */}
          <div 
            className="fixed right-5 top-[88px] bottom-[230px] flex flex-col justify-between items-end z-40 pointer-events-none"
          >
            {selectedCharacters.map((charId, idx) => {
              const accent = getCharacterAccent(charId);
              const charStyle: React.CSSProperties | undefined = 
                charId === 'screwed'
                  ? { transform: 'scale(-2, 2)' }
                  : charId === 'mushgirl'
                    ? { transform: 'scale(2)' }
                    : charId === 'joker'
                      ? { transform: 'scale(1.65)' }
                      : charId === 'moneyguy'
                        ? { transform: 'scale(1.3)' }
                        : undefined;

              return (
                <div 
                  key={'my-'+idx} 
                  className="w-[calc((100dvh-360px)/3)] h-[calc((100dvh-360px)/3)] shrink-0 rounded-full overflow-hidden flex items-center justify-center"
                  style={{
                    border: `2px solid ${accent}aa`,
                    background: `radial-gradient(circle at 50% 45%, ${accent}2e, rgba(7,10,20,0.92))`,
                    boxShadow: `0 0 28px -4px ${accent}66, inset 0 0 18px ${accent}22`,
                  }}
                >
                  <AnimatedCharacter 
                    id={charId} 
                    className="h-[82%] object-cover mt-2 transform-gpu" 
                    style={charStyle}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Overlays */}
      {gameState === 'waiting_ready' && (
        <div className="absolute inset-0 bg-[#05060c]/82 backdrop-blur-md flex items-center justify-center z-20 p-4">
          <div className="ranked-glass-gold rounded-2xl p-8 sm:p-10 max-w-lg w-full text-center space-y-6">
            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.26em] border border-[#f5c451]/45 bg-[#f5c451]/10 text-[#ffe08a]">
              Round {currentRound + 1} · Ready Check
            </span>
            <div className="flex items-center justify-center gap-6">
              <div className="flex-1 text-right">
                <div className="font-display text-2xl text-[#67e8f9] uppercase tracking-wider truncate">{user.username}</div>
                <div className="font-mono text-[10px] text-slate-400 uppercase tracking-widest">{myElo} ELO</div>
              </div>
              <span className="font-display text-3xl ranked-gold-text px-2">VS</span>
              <div className="flex-1 text-left">
                <div className="font-display text-2xl text-[#ff5c77] uppercase tracking-wider truncate">{matchData.opponent.username}</div>
                <div className="font-mono text-[10px] text-slate-400 uppercase tracking-widest">{matchData.opponent.elo} ELO</div>
              </div>
            </div>
            {amIReady ? (
              <div className="flex items-center justify-center gap-3 py-3">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f5c451] animate-ping" />
                <p className="font-mono text-xs text-[#ffe08a] uppercase tracking-widest">Waiting for opponent...</p>
              </div>
            ) : (
              <button 
                onClick={handleReady}
                className="ranked-cta px-14 py-4 rounded-xl font-mono text-sm uppercase tracking-[0.2em] cursor-pointer"
              >
                Ready Up
              </button>
            )}
          </div>
        </div>
      )}



      {gameState === 'round_finished' && (
        <div className="absolute inset-0 bg-[#05060c]/84 backdrop-blur-md flex items-center justify-center z-20 p-4">
          <div className="ranked-glass-gold rounded-2xl p-7 sm:p-8 flex flex-col items-center gap-5 max-w-xl w-full">
            <div className="text-center">
              <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#ffe08a]/80">
                Between Rounds
              </span>
              <h3 className="font-display text-3xl sm:text-4xl ranked-gold-text uppercase tracking-widest mt-0.5">
                Arena Armory
              </h3>
            </div>
            {bribeActive ? (
              <div className="font-mono text-xs text-slate-200 flex items-center flex-wrap justify-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/35">
                  <CoinIcon className="w-4 h-4" glow />
                  <span className="text-amber-300 font-bold">{myCoins}</span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/35">
                  <HeartIcon className="w-4 h-4" glow />
                  <span className="text-rose-400 font-bold">{myHearts}</span>
                </div>
                <div className="px-3 py-1.5 rounded-full bg-[#22d3ee]/10 border border-[#22d3ee]/35 text-[#67e8f9] font-bold">
                  {myCharge}% Charge
                </div>
              </div>
            ) : (
              <div className="px-4 py-1.5 rounded-full bg-[#f5c451]/10 border border-[#f5c451]/35 font-mono text-xs text-slate-200">
                Available Charge: <span className="text-[#ffe08a] font-bold">{myCharge}%</span>
              </div>
            )}
            <div className="grid grid-cols-2 w-full gap-3">
              <div className="ranked-glass-cyan p-3.5 rounded-xl">
                <div className="text-[#67e8f9] text-[10px] font-mono uppercase tracking-widest mb-1.5">You</div>
                <div className="flex justify-between text-xs font-mono text-slate-300">
                  <span>Best: <span className="text-emerald-400 font-bold">{myBestLetter || "-"}</span></span>
                  <span>Worst: <span className="text-[#ff5c77] font-bold">{myWorstLetter || "-"}</span></span>
                </div>
              </div>
              <div className="ranked-glass-crimson p-3.5 rounded-xl">
                <div className="text-[#ff5c77] text-[10px] font-mono uppercase tracking-widest mb-1.5">Opponent</div>
                <div className="flex justify-between text-xs font-mono text-slate-300">
                  <span>Best: <span className="text-emerald-400 font-bold">{oppBestLetter || "-"}</span></span>
                  <span>Worst: <span className="text-[#ff5c77] font-bold">{oppWorstLetter || "-"}</span></span>
                </div>
              </div>
            </div>

            
            <div className="w-full space-y-4">
              
              
{(() => {
  const ALL_ABILITIES = RANKED_ABILITY_CATALOG;
  const shopAbilities = ALL_ABILITIES.filter(a => selectedCharacters.includes(a.char));
  const DESCS: Record<string, string> = {
    moneyguy1: 'Both players get coins/hearts & golden letters',
    moneyguy2: 'Your coin costs -1% per gold letter collected (max 30%)',
    moneyguy3: "Raises opponent's coin costs (or hearts +12% if all your abilities are active)",
  };

  return (
    <div className="grid grid-cols-3 gap-2.5 mb-2">
      {shopAbilities.map(ability => {
        const hasIt = myAbilities.includes(ability.id) || (ability.id === 'gravity3' && eventHorizonUsed);
        const mgCost = getAbilityCost(ability.cost);
        const canAfford = canAffordAbility(ability.cost);
        const accent = getCharacterAccent(ability.char);

        return (
          <button
            key={ability.id}
            title={DESCS[ability.id]}
            onClick={() => {
              if (!canAfford || hasIt) return;
              if (ability.id === 'helper2') {
                setShowRemoveAbilitySelect(true);
                return;
              }
              if (ability.id === 'helper3') {
                setShowAbilitySelect('helper3');
                return;
              }
              payForAbility(ability.cost);
              const newAbilities = [...myAbilities, ability.id];
              setMyAbilities(newAbilities);
              if (typeof socket !== 'undefined' && socket) {
                socket.emit('rankedUpgrades', { matchId: matchData?.matchId, upgrades: newAbilities });
              }
            }}
            disabled={!canAfford || hasIt}
            className={`w-full py-3 px-2.5 rounded-xl font-mono text-[11px] uppercase tracking-wider transition-all flex flex-col items-center justify-center gap-1.5 relative ${
              hasIt
                ? 'bg-emerald-500/15 border border-emerald-400/50 text-emerald-300'
                : !canAfford
                  ? 'bg-slate-950/60 border border-white/10 text-slate-500 opacity-55 cursor-not-allowed'
                  : 'bg-slate-900/90 border hover:-translate-y-0.5 cursor-pointer text-white'
            }`}
            style={
              !hasIt && canAfford
                ? { borderColor: `${accent}88`, boxShadow: `0 6px 20px -10px ${accent}99` }
                : undefined
            }
          >
            <span className="font-bold text-center leading-tight">
              {ability.id === 'helper3' && helperPickedExternalAbility
                ? `Buyout (${ALL_ABILITIES.find(x => x.id === helperPickedExternalAbility)?.name || helperPickedExternalAbility})`
                : ability.id === 'helper2' && removedOppAbility
                  ? `Cleanse (-${ALL_ABILITIES.find(x => x.id === removedOppAbility)?.name || removedOppAbility})`
                  : ability.name}
            </span>
            {hasIt ? (
              <span className="text-[9px] text-emerald-400 font-bold tracking-widest">Owned</span>
            ) : bribeActive ? (
              <div className="flex gap-1.5 text-[9px] flex-wrap justify-center">
                <span className="text-amber-300">{mgCost.c}c</span>
                <span className="text-rose-400">{mgCost.h}h</span>
                <span className="text-[#ffe08a]">/{ability.cost}</span>
              </div>
            ) : (
              <span className="text-[10px]" style={{ color: canAfford ? '#ffe08a' : undefined }}>{ability.cost} Charge</span>
            )}
          </button>
        );
      })}
    </div>
  );
})()}
              {myAbilities.length >= 3 && (
                <div className="text-center font-mono text-xs text-emerald-400 uppercase tracking-widest">
                  Max Upgrades Reached!
                </div>
              )}
            </div>

            <p className="font-mono text-[10px] text-slate-400 uppercase tracking-[0.22em] animate-pulse">
              Next round starting soon...
            </p>
          </div>
        </div>
      )}

      {gameState === 'match_finished' && (() => {
        const didWin = matchWinner === (socket?.id || '');
        const myDelta = eloChanges[socket?.id || ''] || 0;
        const oppDelta = eloChanges[matchData.opponent.id] || 0;
        return (
          <div className="absolute inset-0 bg-[#05060c]/92 backdrop-blur-lg flex flex-col items-center justify-center z-30 p-6 gap-7">
            <div className="text-center space-y-2">
              <span className="inline-block px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.26em] border border-white/15 bg-white/[0.04] text-slate-300">
                Match Complete
              </span>
              <h2 className={`font-display text-6xl sm:text-7xl uppercase tracking-widest leading-none ${didWin ? 'ranked-gold-text' : 'ranked-crimson-text'}`}>
                {didWin ? 'Victory' : 'Defeat'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full max-w-2xl font-mono">
              <div className="ranked-glass-cyan rounded-2xl p-6 text-center space-y-2">
                <div className="text-[#67e8f9] text-xs uppercase tracking-widest font-bold">You · {user.username}</div>
                <div className="font-display text-5xl text-white">{scores[socket?.id || ''] || 0}</div>
                <div className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${myDelta >= 0 ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/40' : 'bg-[#ff3b5c]/15 text-[#ff5c77] border border-[#ff3b5c]/40'}`}>
                  {myDelta > 0 ? '+' : ''}{myDelta} ELO
                </div>
                <div className="text-xs tracking-widest pt-2 border-t border-white/10">
                  <span className="text-emerald-400">{myCia.c}</span>/
                  <span className="text-[#ff5c77]">{myCia.i}</span>/
                  <span className="text-amber-300">{myCia.a}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {myRawWpm} RAW WPM · {myAccuracy}% ACC · {myConsistency}% CON
                </div>
              </div>

              <div className="ranked-glass-crimson rounded-2xl p-6 text-center space-y-2">
                <div className="text-[#ff5c77] text-xs uppercase tracking-widest font-bold">{matchData.opponent.username}</div>
                <div className="font-display text-5xl text-white">{scores[matchData.opponent.id] || 0}</div>
                <div className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${oppDelta >= 0 ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/40' : 'bg-[#ff3b5c]/15 text-[#ff5c77] border border-[#ff3b5c]/40'}`}>
                  {oppDelta > 0 ? '+' : ''}{oppDelta} ELO
                </div>
                <div className="text-xs tracking-widest pt-2 border-t border-white/10">
                  <span className="text-emerald-400">{oppCia?.c ?? 0}</span>/
                  <span className="text-[#ff5c77]">{oppCia?.i ?? 0}</span>/
                  <span className="text-amber-300">{oppCia?.a ?? 0}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {oppRawWpm} RAW WPM · {oppAccuracy}% ACC · {oppConsistency}% CON
                </div>
              </div>
            </div>

            <button 
              onClick={() => {
                setMatchData(null);
                setScores({});
                setMatchWinner(null);
                setEloChanges({});
              }}
              className="ranked-cta px-10 py-3.5 rounded-xl font-mono text-xs uppercase tracking-[0.2em] cursor-pointer"
            >
              Back to Arena Lobby
            </button>
          </div>
        );
      })()}
    </div>
  );
}
