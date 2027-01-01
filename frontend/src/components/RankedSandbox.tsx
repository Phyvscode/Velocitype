import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RankedPlayerArea, computeConsistency, RANKED_CHARACTER_ROSTER, getCharacterAccent } from './RankedMode';
import { generateSentences } from "@/lib/quotes";
import { applyScrewedEffects } from "@/lib/words";
import { AnimatedCharacter } from './AnimatedCharacter';
import { useAuth } from '../contexts/AuthContext';
import { FlyingResourceOverlay, FlyingResourceRef, CoinIcon, HeartIcon } from './FlyingResourceOverlay';
import '../ranked.css';

interface RankedSandboxProps {
  onBack: () => void;
}

interface KeystrokeAction {
  type: 'char' | 'backspace';
  char?: string;
}

export const ALL_SANDBOX_ABILITIES = [
  { id: 'shrooms', name: 'Shrooms', cost: 30, char: 'mushgirl', desc: 'Warp & trippy visual distortion' },
  { id: 'dyslexia', name: 'Dyslexia', cost: 60, char: 'mushgirl', desc: 'Letter swaps and visual dyslexia' },
  { id: 'blinking', name: 'Blinking', cost: 100, char: 'mushgirl', desc: 'Screen periodic blackout blink' },
  { id: 'scramble', name: 'Scramble', cost: 30, char: 'screwed', desc: 'Shuffles letters within words' },
  { id: 'sabotage', name: 'Sabotage', cost: 60, char: 'screwed', desc: 'Inserts worst letter every 3rd word' },
  { id: 'spam', name: 'Spam', cost: 100, char: 'screwed', desc: 'Inserts random 5-letter word every 10th word' },
  { id: 'joker1', name: 'Delusion', cost: 30, char: 'joker', desc: 'All mistakes appear correct/green' },
  { id: 'joker2', name: 'Blindness', cost: 60, char: 'joker', desc: 'Masks WPM and raw stats as ???' },
  { id: 'joker3', name: 'Amnesia', cost: 100, char: 'joker', desc: 'Only reveals every 5th letter, timer as ???' },
  { id: 'gravity1', name: 'Time Warp', cost: 40, char: 'gravity', desc: '+10s when timer hits 0 if your WPM is lower (max 3/match)' },
  { id: 'gravity2', name: 'Black Hole', cost: 70, char: 'gravity', desc: 'Black Hole Sabotage popup (Ctrl+X to escape)' },
  { id: 'gravity3', name: 'Event Horizon', cost: 110, char: 'gravity', desc: 'After 30s, ends the round if your WPM is higher (1 round only)' },
  { id: 'moneyguy1', name: 'Bribe', cost: 30, char: 'moneyguy', desc: 'Both players get coins/hearts: golden letters (+5 coins) & mistakes grant +3 hearts' },
  { id: 'moneyguy2', name: 'Greed', cost: 60, char: 'moneyguy', desc: 'Your coin costs -1% per gold letter collected (max 30%), hearts unchanged' },
  { id: 'moneyguy3', name: 'Inflation', cost: 100, char: 'moneyguy', desc: "Raises opponent's coin costs by (your unactivated ability costs / their base costs) x100%; +12% hearts if all your abilities are active" },
  { id: 'helper1', name: 'Auto-Correct', cost: 30, char: 'helper', desc: '5% chance to fix a wrong letter (+0.5% per right word, max 50%)' },
  { id: 'helper2', name: 'Cleanse', cost: 60, char: 'helper', desc: 'Removes any one currently active ability of the opponent' },
  { id: 'helper3', name: 'Buyout', cost: 100, char: 'helper', desc: 'Choose an ability from unselected characters' },
];

/**
 * Builds word keystrokes with:
 * - 60% chance to type correctly
 * - 20% chance to type incorrectly (leaves error without fixing)
 * - 20% chance to rewrite the correct word (makes typo, backspaces, types correct letters)
 */
function buildWordActions(word: string, isLastWord: boolean): KeystrokeAction[] {
  const actions: KeystrokeAction[] = [];
  if (!word) {
    if (!isLastWord) actions.push({ type: 'char', char: ' ' });
    return actions;
  }

  const fullTarget = isLastWord ? word : word + ' ';
  const roll = Math.random();

  if (roll < 0.60) {
    // 60% chance: Type correctly
    for (let i = 0; i < fullTarget.length; i++) {
      actions.push({ type: 'char', char: fullTarget[i] });
    }
  } else if (roll < 0.80) {
    // 20% chance: Type incorrectly (leave typo without fixing)
    const typoIdx = Math.min(Math.floor(Math.random() * Math.max(1, word.length)), word.length - 1);
    for (let i = 0; i < fullTarget.length; i++) {
      if (i === typoIdx && fullTarget[i] !== ' ') {
        let wrong = String.fromCharCode(97 + Math.floor(Math.random() * 26));
        if (wrong === fullTarget[i]) wrong = wrong === 'x' ? 'z' : 'x';
        actions.push({ type: 'char', char: wrong });
      } else {
        actions.push({ type: 'char', char: fullTarget[i] });
      }
    }
  } else {
    // 20% chance: Rewrite the correct word
    // Type up to typoIdx, make an error, backspace it, then type the correct characters!
    const typoIdx = Math.min(Math.floor(Math.random() * Math.max(1, word.length - 1)), word.length - 1);
    
    // Type correct up to typoIdx
    for (let i = 0; i < typoIdx; i++) {
      actions.push({ type: 'char', char: word[i] });
    }

    // Type typo
    let wrong = String.fromCharCode(97 + Math.floor(Math.random() * 26));
    if (wrong === word[typoIdx]) wrong = wrong === 'x' ? 'z' : 'x';
    actions.push({ type: 'char', char: wrong });

    // Maybe type 1 additional letter before realizing
    const extra = (typoIdx + 1 < word.length && Math.random() < 0.5) ? 1 : 0;
    if (extra === 1) {
      actions.push({ type: 'char', char: word[typoIdx + 1] });
    }

    // Backspace to erase extra + typo
    for (let b = 0; b <= extra; b++) {
      actions.push({ type: 'backspace' });
    }

    // Now type the correct letter at typoIdx and all remaining characters
    for (let i = typoIdx; i < fullTarget.length; i++) {
      actions.push({ type: 'char', char: fullTarget[i] });
    }
  }

  return actions;
}

function buildFullActionQueue(text: string): KeystrokeAction[] {
  const words = text.trim().split(/\s+/);
  const queue: KeystrokeAction[] = [];
  for (let i = 0; i < words.length; i++) {
    queue.push(...buildWordActions(words[i], i === words.length - 1));
  }
  return queue;
}

export default function RankedSandbox({ onBack }: RankedSandboxProps) {
  const { user } = useAuth();
  const [selectedCharacters, setSelectedCharacters] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('velocitype_sandbox_characters');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 1 && parsed.length <= 3) return parsed;
      }
    } catch {}
    return ['mushgirl', 'screwed', 'joker'];
  });

  const [isSandboxReady, setIsSandboxReady] = useState(false);
  const [gameState, setGameState] = useState<'playing' | 'round_finished' | 'match_finished'>('playing');
  const [currentRound, setCurrentRound] = useState(0);
  const [myScore, setMyScore] = useState(0);
  const [oppScore, setOppScore] = useState(0);
  const [roundWinner, setRoundWinner] = useState<'You' | 'Opponent' | 'Tie' | null>(null);
  const [matchWinner, setMatchWinner] = useState<'You' | 'Opponent' | null>(null);

  // Target winner decision for upcoming round & higher WPM
  const [targetWinner, setTargetWinner] = useState<'you' | 'opp' | 'auto'>('you');
  const [winnerWpm, setWinnerWpm] = useState<number>(120);
  const [loserWpm, setLoserWpm] = useState<number>(65);
  const targetWinnerRef = useRef<'you' | 'opp' | 'auto'>('you');
  const winnerWpmRef = useRef<number>(120);
  const loserWpmRef = useRef<number>(65);
  useEffect(() => { targetWinnerRef.current = targetWinner; }, [targetWinner]);
  useEffect(() => { winnerWpmRef.current = winnerWpm; }, [winnerWpm]);
  useEffect(() => { loserWpmRef.current = loserWpm; }, [loserWpm]);

  const [autoPlay, setAutoPlay] = useState(true);
  const autoPlayRef = useRef(true);
  useEffect(() => { autoPlayRef.current = autoPlay; }, [autoPlay]);

  // Speed multiplier: 1x, 2x, 4x in a loop (Sandbox only)
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const speedRef = useRef<1 | 2 | 4>(1);
  useEffect(() => { speedRef.current = speed; }, [speed]);

  const toggleSpeed = () => {
    setSpeed(prev => (prev === 1 ? 2 : prev === 2 ? 4 : 1));
  };

  const virtualTimeRef = useRef<{ lastRealTime: number; accumulatedMs: number }>({ lastRealTime: Date.now(), accumulatedMs: 0 });

  const getVirtualTimeElapsedMinutes = useCallback(() => {
    const now = Date.now();
    const delta = now - virtualTimeRef.current.lastRealTime;
    virtualTimeRef.current.lastRealTime = now;
    virtualTimeRef.current.accumulatedMs += delta * speedRef.current;
    return Math.max(0.005, virtualTimeRef.current.accumulatedMs / 60000);
  }, []);

  // Abilities
  const [myAbilities, setMyAbilities] = useState<string[]>([]);
  const [oppAbilities, setOppAbilities] = useState<string[]>([]);
  const myAbilitiesRef = useRef<string[]>([]);
  const oppAbilitiesRef = useRef<string[]>([]);
  useEffect(() => { myAbilitiesRef.current = myAbilities; }, [myAbilities]);
  useEffect(() => { oppAbilitiesRef.current = oppAbilities; }, [oppAbilities]);

  const [myPickedExternalAbility, setMyPickedExternalAbility] = useState<string | null>(null);
  const [oppPickedExternalAbility, setOppPickedExternalAbility] = useState<string | null>(null);
  const [myHelperPickedAbility, setMyHelperPickedAbility] = useState<string | null>(null);
  const [oppHelperPickedAbility, setOppHelperPickedAbility] = useState<string | null>(null);

  // Ensure active abilities always match currently selected characters (preserving Buyout external picks)
  useEffect(() => {
    setMyAbilities(prev => prev.filter(id => {
      if (id === myPickedExternalAbility && selectedCharacters.includes('moneyguy')) return true;
      if (id === myHelperPickedAbility && selectedCharacters.includes('helper')) return true;
      const ab = ALL_SANDBOX_ABILITIES.find(a => a.id === id);
      return ab ? selectedCharacters.includes(ab.char) : true;
    }));
    setOppAbilities(prev => prev.filter(id => {
      if (id === oppPickedExternalAbility && selectedCharacters.includes('moneyguy')) return true;
      if (id === oppHelperPickedAbility && selectedCharacters.includes('helper')) return true;
      const ab = ALL_SANDBOX_ABILITIES.find(a => a.id === id);
      return ab ? selectedCharacters.includes(ab.char) : true;
    }));
  }, [selectedCharacters, myPickedExternalAbility, myHelperPickedAbility, oppPickedExternalAbility, oppHelperPickedAbility]);

  // Timer state
  const [timeLeft, setTimeLeft] = useState(60);
  const [startTime, setStartTime] = useState<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const gameStateRef = useRef<'playing' | 'round_finished' | 'match_finished'>('playing');
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);

  // Target texts
  const [baseTargetText, setBaseTargetText] = useState('generating text please wait... ');
  const [myTargetText, setMyTargetText] = useState('generating text please wait... ');
  const [oppTargetText, setOppTargetText] = useState('generating text please wait... ');
  const myTargetTextRef = useRef('');
  const oppTargetTextRef = useRef('');
  useEffect(() => { myTargetTextRef.current = myTargetText; }, [myTargetText]);
  useEffect(() => { oppTargetTextRef.current = oppTargetText; }, [oppTargetText]);

  // Typing and Stats for You
  const [typedText, setTypedText] = useState('');
  const typedTextRef = useRef('');
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [myWpm, setMyWpm] = useState(0);
  const [myRawWpm, setMyRawWpm] = useState(0);
  const [myAccuracy, setMyAccuracy] = useState(100);
  const [myConsistency, setMyConsistency] = useState(100);
  const [myCia, setMyCia] = useState<{ c: number; i: number; a: number }>({ c: 0, i: 0, a: 0 });
  const [myCharge, setMyCharge] = useState(0);
  const [myCoins, setMyCoins] = useState(0);
  const [myGold, setMyGold] = useState(0);
  const [oppGold, setOppGold] = useState(0);
  const [myHearts, setMyHearts] = useState(0);
  const myLetterStatesRef = useRef<number[]>([]);
  const mySpeedSamplesRef = useRef<number[]>([]);
  const myLastCharsRef = useRef<number>(0);
  const goldenLettersRef = useRef<Set<number>>(new Set());
  const claimedGoldenRef = useRef<Set<number>>(new Set());
  const myWorstLetterRef = useRef<string | null>('e');

  // Typing and Stats for Opponent
  const [oppTypedText, setOppTypedText] = useState('');
  const oppTypedTextRef = useRef('');
  const [oppActiveKeys, setOppActiveKeys] = useState<Set<string>>(new Set());
  const [oppWpm, setOppWpm] = useState(0);
  const [oppRawWpm, setOppRawWpm] = useState(0);
  const [oppAccuracy, setOppAccuracy] = useState(100);
  const [oppConsistency, setOppConsistency] = useState(100);
  const [oppCia, setOppCia] = useState<{ c: number; i: number; a: number }>({ c: 0, i: 0, a: 0 });
  const [oppCharge, setOppCharge] = useState(0);
  const [oppCoins, setOppCoins] = useState(0);
  const [oppHearts, setOppHearts] = useState(0);
  const oppLetterStatesRef = useRef<number[]>([]);
  const oppSpeedSamplesRef = useRef<number[]>([]);
  const oppLastCharsRef = useRef<number>(0);
  const oppWorstLetterRef = useRef<string | null>('a');
  const oppGoldenLettersRef = useRef<Set<number>>(new Set());
  const oppClaimedGoldenRef = useRef<Set<number>>(new Set());

  // Flying resource overlay refs & HUD targets
  const flyingResourceRef = useRef<FlyingResourceRef>(null);
  const coinTargetRef = useRef<HTMLDivElement>(null);
  const heartTargetRef = useRef<HTMLDivElement>(null);
  const [coinPulse, setCoinPulse] = useState(false);
  const [heartPulse, setHeartPulse] = useState(false);
  const letterElementsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const [goldVersion, setGoldVersion] = useState(0);

  // Active POV: 'you' or 'opp'
  const [activePov, setActivePov] = useState<'you' | 'opp'>('you');

  const triggerSandboxCoinSpawn = useCallback((charIndex: number, forOpponent: boolean = false) => {
    const isVisibleInPov = (forOpponent && activePov === 'opp') || (!forOpponent && activePov === 'you');
    
    if (isVisibleInPov && flyingResourceRef.current) {
      let startX = window.innerWidth / 2;
      let startY = window.innerHeight / 2;
      const letterEl = letterElementsRef.current[charIndex];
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
      flyingResourceRef.current.spawnCoin(startX, startY, targetX, targetY, () => {
        if (forOpponent) {
          setOppCoins(c => c + 5);
          setOppGold(g => g + 1);
        } else {
          setMyCoins(c => c + 5);
          setMyGold(g => g + 1);
        }
        setCoinPulse(true);
        setTimeout(() => setCoinPulse(false), 350);
      });
    } else {
      if (forOpponent) {
        setOppCoins(c => c + 5);
        setOppGold(g => g + 1);
      } else {
        setMyCoins(c => c + 5);
        setMyGold(g => g + 1);
      }
    }
  }, [activePov]);

  const triggerSandboxHeartSpawn = useCallback((charIndex: number, forOpponent: boolean = false) => {
    const isVisibleInPov = (forOpponent && activePov === 'opp') || (!forOpponent && activePov === 'you');
    
    if (isVisibleInPov && flyingResourceRef.current) {
      let startX = window.innerWidth / 2;
      let startY = window.innerHeight / 2;
      const letterEl = letterElementsRef.current[charIndex];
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
      flyingResourceRef.current.spawnHeart(startX, startY, targetX, targetY, () => {
        if (forOpponent) {
          setOppHearts(h => h + 3);
        } else {
          setMyHearts(h => h + 3);
        }
        setHeartPulse(true);
        setTimeout(() => setHeartPulse(false), 350);
      });
    } else {
      if (forOpponent) {
        setOppHearts(h => h + 3);
      } else {
        setMyHearts(h => h + 3);
      }
    }
  }, [activePov]);

  // Gravity abilities (Time Warp / Event Horizon) bookkeeping
  const timeLeftRef = useRef(60);
  const roundElapsedRef = useRef(0);
  const myWarpUsesRef = useRef(0);
  const oppWarpUsesRef = useRef(0);
  const myWpmRef = useRef(0);
  const oppWpmRef = useRef(0);
  useEffect(() => { myWpmRef.current = myWpm; }, [myWpm]);
  useEffect(() => { oppWpmRef.current = oppWpm; }, [oppWpm]);
  const [gravityNotice, setGravityNotice] = useState<string | null>(null);
  const gravityNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showSandboxGravityNotice = (msg: string) => {
    setGravityNotice(msg);
    if (gravityNoticeTimerRef.current) clearTimeout(gravityNoticeTimerRef.current);
    gravityNoticeTimerRef.current = setTimeout(() => setGravityNotice(null), 3500);
  };

  // Gravity Sabotage Popup
  const [showGravityPopup, setShowGravityPopup] = useState(false);
  const showGravityPopupRef = useRef(false);
  const [showOppGravityPopup, setShowOppGravityPopup] = useState(false);
  const showOppGravityPopupRef = useRef(false);
  useEffect(() => { showOppGravityPopupRef.current = showOppGravityPopup; }, [showOppGravityPopup]);
  const oppGravityEscapingRef = useRef(false);
  const [sandboxAbilityModalTarget, setSandboxAbilityModalTarget] = useState<{ player: 'you' | 'opp'; source: 'moneyguy3' | 'helper3' } | null>(null);
  const [sandboxBuffModalTarget, setSandboxBuffModalTarget] = useState<'you' | 'opp' | null>(null);
  const [sandboxRemoveModalTarget, setSandboxRemoveModalTarget] = useState<'you' | 'opp' | null>(null);
  const [myRemovedOppAbility, setMyRemovedOppAbility] = useState<string | null>(null);
  const [oppRemovedMyAbility, setOppRemovedMyAbility] = useState<string | null>(null);
  const [myCorrectWords, setMyCorrectWords] = useState(0);
  const myCorrectWordsRef = useRef(0);
  const [oppCorrectWords, setOppCorrectWords] = useState(0);
  const oppCorrectWordsRef = useRef(0);
  useEffect(() => { showGravityPopupRef.current = showGravityPopup; }, [showGravityPopup]);
  const gravityEscapingRef = useRef(false);

  // Auto-typer queues
  const myActionQueueRef = useRef<KeystrokeAction[]>([]);
  const myActionIndexRef = useRef(0);
  const oppActionQueueRef = useRef<KeystrokeAction[]>([]);
  const oppActionIndexRef = useRef(0);
  const myTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const oppTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Generate target text on start
  const generateNewRoundText = useCallback(async () => {
    const words = await generateSentences('', ['top', 'home', 'bottom'], 3, 12, 30, '');
    const text = words.join(' ') + ' ';
    setBaseTargetText(text);

    // Apply screwed effects:
    // If Opponent has screwed abilities, apply to myTargetText
    const myText = applyScrewedEffects(text, oppAbilitiesRef.current, myWorstLetterRef.current);
    // If You have screwed abilities, apply to oppTargetText
    const oppText = applyScrewedEffects(text, myAbilitiesRef.current, oppWorstLetterRef.current);

    setMyTargetText(myText);
    setOppTargetText(oppText);
    myTargetTextRef.current = myText;
    oppTargetTextRef.current = oppText;

    // Bribe active on EITHER side: both players get golden letters, coins & hearts
    const bribeOnRound = myAbilitiesRef.current.includes('moneyguy1') || oppAbilitiesRef.current.includes('moneyguy1');
    const makeGold = (text: string) => {
      const g = new Set<number>();
      for (let i = 0; i < text.length; i++) {
        if (text[i] !== ' ' && Math.random() < 0.30) g.add(i);
      }
      return g;
    };
    goldenLettersRef.current = bribeOnRound ? makeGold(myText) : new Set();
    claimedGoldenRef.current = new Set();
    oppGoldenLettersRef.current = bribeOnRound ? makeGold(oppText) : new Set();
    oppClaimedGoldenRef.current = new Set();
    setGoldVersion(v => v + 1);

    // Build queues for both auto-typers with 60% / 20% / 20% logic
    myActionQueueRef.current = buildFullActionQueue(myText);
    myActionIndexRef.current = 0;
    oppActionQueueRef.current = buildFullActionQueue(oppText);
    oppActionIndexRef.current = 0;
  }, [selectedCharacters]);

  // Start new round
  const startNewRound = useCallback(async (roundNum: number) => {
    setCurrentRound(roundNum);
    setTimeLeft(60);
    timeLeftRef.current = 60;
    roundElapsedRef.current = 0;
    setTypedText('');
    setOppTypedText('');
    typedTextRef.current = '';
    oppTypedTextRef.current = '';
    myLetterStatesRef.current = [];
    oppLetterStatesRef.current = [];
    claimedGoldenRef.current = new Set();
    oppClaimedGoldenRef.current = new Set();
    mySpeedSamplesRef.current = [];
    oppSpeedSamplesRef.current = [];
    myLastCharsRef.current = 0;
    oppLastCharsRef.current = 0;
    setMyWpm(0);
    setMyRawWpm(0);
    setMyAccuracy(100);
    setMyConsistency(100);
    setOppWpm(0);
    setOppRawWpm(0);
    setOppAccuracy(100);
    setOppConsistency(100);
    setMyCia({ c: 0, i: 0, a: 0 });
    setOppCia({ c: 0, i: 0, a: 0 });
    setShowGravityPopup(false);
    showGravityPopupRef.current = false;
    gravityEscapingRef.current = false;
    setShowOppGravityPopup(false);
    showOppGravityPopupRef.current = false;
    oppGravityEscapingRef.current = false;

    const now = Date.now();
    setStartTime(now);
    startTimeRef.current = now;
    virtualTimeRef.current = { lastRealTime: now, accumulatedMs: 0 };

    await generateNewRoundText();
    setGameState('playing');
    gameStateRef.current = 'playing';
  }, [generateNewRoundText]);

  // Enter sandbox
  const handleEnterSandbox = () => {
    if (selectedCharacters.length >= 1 && selectedCharacters.length <= 3) {
      try {
        localStorage.setItem('velocitype_sandbox_characters', JSON.stringify(selectedCharacters));
      } catch {}
      setMyScore(0);
      setOppScore(0);
      myWarpUsesRef.current = 0;
      oppWarpUsesRef.current = 0;
      myCorrectWordsRef.current = 0;
      setMyCorrectWords(0);
      oppCorrectWordsRef.current = 0;
      setOppCorrectWords(0);
      setMyPickedExternalAbility(null);
      setOppPickedExternalAbility(null);
      setMyHelperPickedAbility(null);
      setOppHelperPickedAbility(null);
      setMyRemovedOppAbility(null);
      setOppRemovedMyAbility(null);
      setMyAbilities([]);
      setOppAbilities([]);
      setIsSandboxReady(true);
      startNewRound(0);
    }
  };

  // Handle manual/override setting of round winner on round finished screen
  const handleSetRoundWinner = useCallback((winner: 'You' | 'Opponent' | 'Tie') => {
    if (winner === roundWinner) return;
    let newMyScore = myScore;
    let newOppScore = oppScore;

    if (roundWinner === 'You') newMyScore = Math.max(0, newMyScore - 1);
    else if (roundWinner === 'Opponent') newOppScore = Math.max(0, newOppScore - 1);

    if (winner === 'You') newMyScore += 1;
    else if (winner === 'Opponent') newOppScore += 1;

    setMyScore(newMyScore);
    setOppScore(newOppScore);
    setRoundWinner(winner);

    if (newMyScore >= 5 || newOppScore >= 5) {
      setMatchWinner(newMyScore >= 5 ? 'You' : 'Opponent');
      setGameState('match_finished');
      gameStateRef.current = 'match_finished';
    }
  }, [roundWinner, myScore, oppScore]);

  // WPM delay scaling for auto-typers
  const getDelayForWpm = useCallback((targetWpm: number, isSpace: boolean, isBackspace: boolean = false) => {
    const scale = 85 / Math.max(30, targetWpm);
    if (isBackspace) {
      return Math.round((60 + Math.random() * 25) * scale);
    }
    if (isSpace) {
      return Math.round((115 + Math.random() * 40) * scale);
    }
    return Math.round((75 + Math.random() * 30) * scale);
  }, []);

  const getMyTargetWpm = useCallback(() => {
    if (targetWinnerRef.current === 'you') return winnerWpmRef.current;
    if (targetWinnerRef.current === 'opp') return loserWpmRef.current;
    return 85;
  }, []);

  const getOppTargetWpm = useCallback(() => {
    if (targetWinnerRef.current === 'opp') return winnerWpmRef.current;
    if (targetWinnerRef.current === 'you') return loserWpmRef.current;
    return 85;
  }, []);

  // End Round logic
  const handleEndRound = useCallback((forcedWinner?: 'You' | 'Opponent') => {
    if (gameStateRef.current !== 'playing') return;
    if (myTimeoutRef.current) clearTimeout(myTimeoutRef.current);
    if (oppTimeoutRef.current) clearTimeout(oppTimeoutRef.current);

    // Event Horizon is 1-time only for that round: consume it when the round ends
    setMyAbilities(prev => {
      const next = prev.filter(a => a !== 'gravity3' && a !== 'gravity3_buffed');
      myAbilitiesRef.current = next;
      return next;
    });
    setOppAbilities(prev => {
      const next = prev.filter(a => a !== 'gravity3' && a !== 'gravity3_buffed');
      oppAbilitiesRef.current = next;
      return next;
    });

    // Determine round winner: if forcedWinner (e.g. Event Horizon) or targetWinner was chosen, award to them
    const myCorrect = myLetterStatesRef.current.filter(x => x === 1 || x === 3).length;
    const oppCorrect = oppLetterStatesRef.current.filter(x => x === 1 || x === 3).length;

    let winner: 'You' | 'Opponent' | 'Tie' = 'Tie';
    let nextMyScore = myScore;
    let nextOppScore = oppScore;

    if (forcedWinner === 'You') {
      winner = 'You';
      nextMyScore = myScore + 1;
      setMyScore(nextMyScore);
    } else if (forcedWinner === 'Opponent') {
      winner = 'Opponent';
      nextOppScore = oppScore + 1;
      setOppScore(nextOppScore);
    } else if (targetWinnerRef.current === 'you') {
      winner = 'You';
      nextMyScore = myScore + 1;
      setMyScore(nextMyScore);
    } else if (targetWinnerRef.current === 'opp') {
      winner = 'Opponent';
      nextOppScore = oppScore + 1;
      setOppScore(nextOppScore);
    } else {
      if (myCorrect > oppCorrect) {
        winner = 'You';
        nextMyScore = myScore + 1;
        setMyScore(nextMyScore);
      } else if (oppCorrect > myCorrect) {
        winner = 'Opponent';
        nextOppScore = oppScore + 1;
        setOppScore(nextOppScore);
      } else {
        winner = 'Tie';
      }
    }
    setRoundWinner(winner);

    // Check if either player reached 5 round wins
    if (nextMyScore >= 5 || nextOppScore >= 5) {
      setMatchWinner(nextMyScore >= 5 ? 'You' : 'Opponent');
      setGameState('match_finished');
      gameStateRef.current = 'match_finished';
    } else {
      setGameState('round_finished');
      gameStateRef.current = 'round_finished';
    }
  }, [myScore, oppScore]);

  // Round countdown timer and speed sampler (Runs like Ranked, scaled by speed)
  useEffect(() => {
    if (gameState !== 'playing' || !startTime) return;

    const interval = setInterval(() => {
      roundElapsedRef.current += 1;
      const t = timeLeftRef.current;

      // Trigger Gravity Sabotage popup if Opponent has gravity2 (Black Hole)
      const oppHasBH = oppAbilitiesRef.current.includes('gravity2') || oppAbilitiesRef.current.includes('gravity2_buffed');
      const oppBHBuffed = oppAbilitiesRef.current.includes('gravity2_buffed');
      if (oppHasBH && (t === 40 || t === 20 || (oppBHBuffed && t === 30))) {
        setShowGravityPopup(true);
        showGravityPopupRef.current = true;
      }

      // Trigger Gravity Sabotage popup on Opponent if You have gravity2 (Black Hole)
      const myHasBH = myAbilitiesRef.current.includes('gravity2') || myAbilitiesRef.current.includes('gravity2_buffed');
      const myBHBuffed = myAbilitiesRef.current.includes('gravity2_buffed');
      if (myHasBH && (t === 40 || t === 20 || (myBHBuffed && t === 30))) {
        setShowOppGravityPopup(true);
        showOppGravityPopupRef.current = true;
      }

      const casters: Array<{ abilities: string[]; wpm: number; otherWpm: number; usesRef: React.MutableRefObject<number>; name: 'You' | 'Opponent' }> = [
        { abilities: myAbilitiesRef.current, wpm: myWpmRef.current, otherWpm: oppWpmRef.current, usesRef: myWarpUsesRef, name: 'You' },
        { abilities: oppAbilitiesRef.current, wpm: oppWpmRef.current, otherWpm: myWpmRef.current, usesRef: oppWarpUsesRef, name: 'Opponent' },
      ];

      // Event Horizon: 1-time only for that round — after 30s, if the caster's WPM beats the other player's, end the round instantly
      const horizon = casters.find(
        c => (c.abilities.includes('gravity3') || c.abilities.includes('gravity3_buffed')) && roundElapsedRef.current >= 30 && c.wpm > c.otherWpm
      );
      if (horizon) {
        showSandboxGravityNotice(`EVENT HORIZON! ${horizon.name} ended the round early`);
        handleEndRound(horizon.name);
        return;
      }

      let next = t - 1;

      // Time Warp: when the timer hits 0, a slower caster adds +10s (+20s if buffed) for BOTH players (max 3 per match)
      if (next <= 0) {
        const warp = casters.find(
          c => (c.abilities.includes('gravity1') || c.abilities.includes('gravity1_buffed')) && c.usesRef.current < 3 && c.wpm < c.otherWpm
        );
        if (warp) {
          warp.usesRef.current += 1;
          const bonusSec = warp.abilities.includes('gravity1_buffed') ? 20 : 10;
          next = bonusSec;
          showSandboxGravityNotice(`TIME WARP! +${bonusSec}s for both players (${warp.name}: ${3 - warp.usesRef.current} left)`);
        } else {
          timeLeftRef.current = 0;
          setTimeLeft(0);
          handleEndRound();
          return;
        }
      }

      timeLeftRef.current = next;
      setTimeLeft(next);

      // Sample speed deltas for consistency
      const timeElapsed = getVirtualTimeElapsedMinutes();
      if (timeElapsed > 0) {
        // Player consistency sample
        const myCharsThisSec = Math.max(0, typedTextRef.current.length - myLastCharsRef.current);
        myLastCharsRef.current = typedTextRef.current.length;
        const myInstantRaw = Math.round((myCharsThisSec / 5) * 60);
        mySpeedSamplesRef.current.push(myInstantRaw);
        setMyConsistency(computeConsistency(mySpeedSamplesRef.current));

        // Opponent consistency sample
        const oppCharsThisSec = Math.max(0, oppTypedTextRef.current.length - oppLastCharsRef.current);
        oppLastCharsRef.current = oppTypedTextRef.current.length;
        const oppInstantRaw = Math.round((oppCharsThisSec / 5) * 60);
        oppSpeedSamplesRef.current.push(oppInstantRaw);
        setOppConsistency(computeConsistency(oppSpeedSamplesRef.current));
      }
    }, Math.round(1000 / speed));

    return () => clearInterval(interval);
  }, [gameState, startTime, handleEndRound, speed, getVirtualTimeElapsedMinutes]);

  // --- AUTO-TYPER FOR YOU ---
  const scheduleMyNextStep = useCallback((delay: number) => {
    if (myTimeoutRef.current) clearTimeout(myTimeoutRef.current);
    const actualDelay = Math.max(8, Math.round(delay / speedRef.current));
    myTimeoutRef.current = setTimeout(() => {
      if (!autoPlayRef.current || gameStateRef.current !== 'playing') return;

      // Handle Gravity Sabotage pause
      if (showGravityPopupRef.current) {
        if (!gravityEscapingRef.current) {
          gravityEscapingRef.current = true;
          setTimeout(() => {
            setShowGravityPopup(false);
            showGravityPopupRef.current = false;
            gravityEscapingRef.current = false;
            scheduleMyNextStep(100);
          }, Math.max(40, Math.round(1200 / speedRef.current)));
        }
        return;
      }

      const queue = myActionQueueRef.current;
      const idx = myActionIndexRef.current;
      if (idx >= queue.length) return;

      const action = queue[idx];
      myActionIndexRef.current++;

      let nextDelay = 80;
      if (action.type === 'char') {
        let ch = action.char!;
        const prev = typedTextRef.current;
        const target = myTargetTextRef.current;

        if (prev.length < target.length) {
          const charIdx = prev.length;
          let isMatch = ch === target[charIdx];

          // Helper 1st ability: Auto-Correct (5% base + 0.5% per right word, max 50%; 2x if buffed)
          if (!isMatch && myAbilitiesRef.current.includes('helper1')) {
            const isBuffed = myAbilitiesRef.current.includes('helper1_buffed');
            const baseChance = isBuffed ? 0.10 : 0.05;
            const perWordBonus = isBuffed ? 0.01 : 0.005;
            const chance = Math.min(0.50, baseChance + myCorrectWordsRef.current * perWordBonus);
            if (Math.random() < chance) {
              ch = target[charIdx];
              isMatch = true;
              const nextIdx = myActionIndexRef.current;
              if (queue[nextIdx]?.type === 'backspace') {
                queue.splice(nextIdx, 2);
              } else if (queue[nextIdx + 1]?.type === 'backspace' && queue[nextIdx + 2]?.type === 'backspace') {
                queue.splice(nextIdx + 1, 4);
              }
            }
          }

          const next = prev + ch;
          typedTextRef.current = next;
          setTypedText(next);

          const currState = myLetterStatesRef.current[charIdx] || 0;
          if (isMatch) {
            if (currState === 0) {
              myLetterStatesRef.current[charIdx] = 1; // Correct
              if (goldenLettersRef.current.has(charIdx) && !claimedGoldenRef.current.has(charIdx)) {
                claimedGoldenRef.current.add(charIdx);
                triggerSandboxCoinSpawn(charIdx, false);
              }
            } else if (currState === 2) {
              myLetterStatesRef.current[charIdx] = 3; // Amended!
            }
            if (target[charIdx] === ' ' || charIdx === target.length - 1) {
              let wStart = charIdx === target.length - 1 ? charIdx : charIdx - 1;
              while (wStart > 0 && target[wStart - 1] !== ' ') wStart--;
              const wEnd = target[charIdx] === ' ' ? charIdx : charIdx + 1;
              if (wEnd > wStart && next.slice(wStart, wEnd) === target.slice(wStart, wEnd)) {
                myCorrectWordsRef.current += 1;
                setMyCorrectWords(myCorrectWordsRef.current);
              }
            }
          } else {
            if ((currState === 0 || currState === 1) && (myAbilitiesRef.current.includes('moneyguy1') || oppAbilitiesRef.current.includes('moneyguy1'))) {
              triggerSandboxHeartSpawn(charIdx, false);
            }
            myLetterStatesRef.current[charIdx] = 2; // Incorrect
          }

          let tempC = 0, tempI = 0, tempA = 0;
          for (let k = 0; k < next.length; k++) {
            const s = myLetterStatesRef.current[k] || 0;
            if (s === 1) tempC++;
            else if (s === 3) tempA++;
            else tempI++;
          }
          setMyCia({ c: tempC, i: tempI, a: tempA });
          setMyCharge(c => Math.min(100, c + 1));

          const timeElapsed = getVirtualTimeElapsedMinutes();
          if (timeElapsed > 0) {
            setMyWpm(Math.round((tempC / 5) / timeElapsed));
            setMyRawWpm(Math.round((next.length / 5) / timeElapsed));
            setMyAccuracy(Math.round((tempC / next.length) * 100));
          }

          setActiveKeys(new Set([ch.toUpperCase()]));
          setTimeout(() => setActiveKeys(new Set()), Math.max(15, Math.round(40 / speedRef.current)));
        }
        nextDelay = getDelayForWpm(getMyTargetWpm(), ch === ' ', false);
      } else if (action.type === 'backspace') {
        const prev = typedTextRef.current;
        if (prev.length > 0) {
          const next = prev.slice(0, -1);
          typedTextRef.current = next;
          setTypedText(next);

          let tempC = 0, tempI = 0, tempA = 0;
          for (let k = 0; k < next.length; k++) {
            const s = myLetterStatesRef.current[k] || 0;
            if (s === 1) tempC++;
            else if (s === 3) tempA++;
            else tempI++;
          }
          setMyCia({ c: tempC, i: tempI, a: tempA });
          setActiveKeys(new Set(['BACKSPACE']));
          setTimeout(() => setActiveKeys(new Set()), Math.max(15, Math.round(40 / speedRef.current)));
        }
        nextDelay = getDelayForWpm(getMyTargetWpm(), false, true);
      }

      scheduleMyNextStep(nextDelay);
    }, actualDelay);
  }, [getVirtualTimeElapsedMinutes, getDelayForWpm, getMyTargetWpm]);

  // --- AUTO-TYPER FOR OPPONENT ---
  const scheduleOppNextStep = useCallback((delay: number) => {
    if (oppTimeoutRef.current) clearTimeout(oppTimeoutRef.current);
    const actualDelay = Math.max(8, Math.round(delay / speedRef.current));
    oppTimeoutRef.current = setTimeout(() => {
      if (gameStateRef.current !== 'playing') return;

      // Handle Gravity Sabotage pause on Opponent
      if (showOppGravityPopupRef.current) {
        if (!oppGravityEscapingRef.current) {
          oppGravityEscapingRef.current = true;
          setTimeout(() => {
            setShowOppGravityPopup(false);
            showOppGravityPopupRef.current = false;
            oppGravityEscapingRef.current = false;
            scheduleOppNextStep(100);
          }, Math.max(40, Math.round(1200 / speedRef.current)));
        }
        return;
      }

      const queue = oppActionQueueRef.current;
      const idx = oppActionIndexRef.current;
      if (idx >= queue.length) return;

      const action = queue[idx];
      oppActionIndexRef.current++;

      let nextDelay = 80;
      if (action.type === 'char') {
        let ch = action.char!;
        const prev = oppTypedTextRef.current;
        const target = oppTargetTextRef.current;

        if (prev.length < target.length) {
          const charIdx = prev.length;
          let isMatch = ch === target[charIdx];

          // Helper 1st ability: Auto-Correct for Opponent
          if (!isMatch && oppAbilitiesRef.current.includes('helper1')) {
            const isBuffed = oppAbilitiesRef.current.includes('helper1_buffed');
            const baseChance = isBuffed ? 0.10 : 0.05;
            const perWordBonus = isBuffed ? 0.01 : 0.005;
            const chance = Math.min(0.50, baseChance + oppCorrectWordsRef.current * perWordBonus);
            if (Math.random() < chance) {
              ch = target[charIdx];
              isMatch = true;
              const nextIdx = oppActionIndexRef.current;
              if (queue[nextIdx]?.type === 'backspace') {
                queue.splice(nextIdx, 2);
              } else if (queue[nextIdx + 1]?.type === 'backspace' && queue[nextIdx + 2]?.type === 'backspace') {
                queue.splice(nextIdx + 1, 4);
              }
            }
          }

          const next = prev + ch;
          oppTypedTextRef.current = next;
          setOppTypedText(next);

          const currState = oppLetterStatesRef.current[charIdx] || 0;
          if (isMatch) {
            if (currState === 0) {
              oppLetterStatesRef.current[charIdx] = 1;
              if (oppGoldenLettersRef.current.has(charIdx) && !oppClaimedGoldenRef.current.has(charIdx)) {
                oppClaimedGoldenRef.current.add(charIdx);
                triggerSandboxCoinSpawn(charIdx, true);
              }
            } else if (currState === 2) {
              oppLetterStatesRef.current[charIdx] = 3;
            }
            if (target[charIdx] === ' ' || charIdx === target.length - 1) {
              let wStart = charIdx === target.length - 1 ? charIdx : charIdx - 1;
              while (wStart > 0 && target[wStart - 1] !== ' ') wStart--;
              const wEnd = target[charIdx] === ' ' ? charIdx : charIdx + 1;
              if (wEnd > wStart && next.slice(wStart, wEnd) === target.slice(wStart, wEnd)) {
                oppCorrectWordsRef.current += 1;
                setOppCorrectWords(oppCorrectWordsRef.current);
              }
            }
          } else {
            if ((currState === 0 || currState === 1) && (myAbilitiesRef.current.includes('moneyguy1') || oppAbilitiesRef.current.includes('moneyguy1'))) {
              triggerSandboxHeartSpawn(charIdx, true);
            }
            oppLetterStatesRef.current[charIdx] = 2;
          }

          let bC = 0, bI = 0, bA = 0;
          for (let k = 0; k < next.length; k++) {
            const s = oppLetterStatesRef.current[k] || 0;
            if (s === 1) bC++;
            else if (s === 3) bA++;
            else bI++;
          }
          setOppCia({ c: bC, i: bI, a: bA });
          setOppCharge(c => Math.min(100, c + 1));

          const timeElapsed = getVirtualTimeElapsedMinutes();
          if (timeElapsed > 0) {
            setOppWpm(Math.round((bC / 5) / timeElapsed));
            setOppRawWpm(Math.round((next.length / 5) / timeElapsed));
            setOppAccuracy(Math.round((bC / next.length) * 100));
          }
          setOppActiveKeys(new Set([ch.toUpperCase()]));
          setTimeout(() => setOppActiveKeys(new Set()), Math.max(15, Math.round(40 / speedRef.current)));
        }
        nextDelay = getDelayForWpm(getOppTargetWpm(), ch === ' ', false);
      } else if (action.type === 'backspace') {
        const prev = oppTypedTextRef.current;
        if (prev.length > 0) {
          const next = prev.slice(0, -1);
          oppTypedTextRef.current = next;
          setOppTypedText(next);

          let bC = 0, bI = 0, bA = 0;
          for (let k = 0; k < next.length; k++) {
            const s = oppLetterStatesRef.current[k] || 0;
            if (s === 1) bC++;
            else if (s === 3) bA++;
            else bI++;
          }
          setOppCia({ c: bC, i: bI, a: bA });
          setOppActiveKeys(new Set(['BACKSPACE']));
          setTimeout(() => setOppActiveKeys(new Set()), Math.max(15, Math.round(40 / speedRef.current)));
        }
        nextDelay = getDelayForWpm(getOppTargetWpm(), false, true);
      }

      scheduleOppNextStep(nextDelay);
    }, actualDelay);
  }, [getVirtualTimeElapsedMinutes, getDelayForWpm, getOppTargetWpm]);

  // Immediately apply speed or target winner change to running auto-typers
  useEffect(() => {
    if (gameState === 'playing' && isSandboxReady) {
      if (myTimeoutRef.current) {
        clearTimeout(myTimeoutRef.current);
        scheduleMyNextStep(20);
      }
      if (oppTimeoutRef.current) {
        clearTimeout(oppTimeoutRef.current);
        scheduleOppNextStep(20);
      }
    }
  }, [speed, targetWinner, winnerWpm, loserWpm, gameState, isSandboxReady, scheduleMyNextStep, scheduleOppNextStep]);

  // Launch auto-typers when playing
  useEffect(() => {
    if (gameState === 'playing' && isSandboxReady && myTargetText.length > 30) {
      scheduleMyNextStep(300);
      scheduleOppNextStep(350);
    }
    return () => {
      if (myTimeoutRef.current) clearTimeout(myTimeoutRef.current);
      if (oppTimeoutRef.current) clearTimeout(oppTimeoutRef.current);
    };
  }, [gameState, isSandboxReady, myTargetText, scheduleMyNextStep, scheduleOppNextStep]);

  // Optional manual keyboard listener for You
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showGravityPopup) {
        if (e.ctrlKey && e.key.toLowerCase() === 'x') {
          e.preventDefault();
          setShowGravityPopup(false);
          showGravityPopupRef.current = false;
        }
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        setActivePov(p => p === 'you' ? 'opp' : 'you');
        return;
      }
      if (gameState !== 'playing') return;
      if (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.length === 1) {
        e.preventDefault();
        setTypedText(prev => {
          const charIdx = prev.length;
          let typedChar = e.key;
          if (charIdx < myTargetText.length && typedChar !== myTargetText[charIdx] && myAbilitiesRef.current.includes('helper1')) {
            const isBuffed = myAbilitiesRef.current.includes('helper1_buffed');
            const baseChance = isBuffed ? 0.10 : 0.05;
            const perWordBonus = isBuffed ? 0.01 : 0.005;
            const chance = Math.min(0.50, baseChance + myCorrectWordsRef.current * perWordBonus);
            if (Math.random() < chance) {
              typedChar = myTargetText[charIdx];
            }
          }

          let next = prev + typedChar;
          if (next.length > myTargetText.length) next = next.slice(0, myTargetText.length);
          typedTextRef.current = next;

          if (charIdx < myTargetText.length) {
            const isMatch = typedChar === myTargetText[charIdx];
            const currState = myLetterStatesRef.current[charIdx] || 0;
            if (isMatch) {
              if (currState === 0) {
                myLetterStatesRef.current[charIdx] = 1;
                if (goldenLettersRef.current.has(charIdx) && !claimedGoldenRef.current.has(charIdx)) {
                  claimedGoldenRef.current.add(charIdx);
                  triggerSandboxCoinSpawn(charIdx, false);
                }
              } else if (currState === 2) {
                myLetterStatesRef.current[charIdx] = 3;
              }
              if (myTargetText[charIdx] === ' ' || charIdx === myTargetText.length - 1) {
                let wStart = charIdx === myTargetText.length - 1 ? charIdx : charIdx - 1;
                while (wStart > 0 && myTargetText[wStart - 1] !== ' ') wStart--;
                const wEnd = myTargetText[charIdx] === ' ' ? charIdx : charIdx + 1;
                if (wEnd > wStart && next.slice(wStart, wEnd) === myTargetText.slice(wStart, wEnd)) {
                  myCorrectWordsRef.current += 1;
                  setMyCorrectWords(myCorrectWordsRef.current);
                }
              }
            } else {
              if ((currState === 0 || currState === 1) && (myAbilitiesRef.current.includes('moneyguy1') || oppAbilitiesRef.current.includes('moneyguy1'))) {
                triggerSandboxHeartSpawn(charIdx, false);
              }
              myLetterStatesRef.current[charIdx] = 2;
            }
          }

          let tempC = 0, tempI = 0, tempA = 0;
          for (let i = 0; i < next.length; i++) {
            const s = myLetterStatesRef.current[i] || 0;
            if (s === 1) tempC++;
            else if (s === 3) tempA++;
            else tempI++;
          }
          setMyCia({ c: tempC, i: tempI, a: tempA });
          return next;
        });
        setActiveKeys(new Set([e.key.toUpperCase()]));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setTypedText(prev => {
          const next = prev.slice(0, -1);
          typedTextRef.current = next;
          return next;
        });
      }
    };

    const handleKeyUp = () => {
      setActiveKeys(new Set());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState, myTargetText, showGravityPopup, triggerSandboxCoinSpawn, triggerSandboxHeartSpawn]);

  const toggleMyAbility = (abilityId: string) => {
    if (abilityId === 'helper3') {
      if (myAbilities.includes('helper3')) {
        setMyAbilities(prev => {
          const next = prev.filter(a => a !== 'helper3' && a !== myHelperPickedAbility && a !== `${myHelperPickedAbility}_buffed`);
          myAbilitiesRef.current = next;
          return next;
        });
        setMyHelperPickedAbility(null);
      } else {
        setSandboxAbilityModalTarget({ player: 'you', source: 'helper3' });
      }
      return;
    }
    if (abilityId === 'helper2') {
      if (myAbilities.includes('helper2')) {
        setMyAbilities(prev => {
          const next = prev.filter(a => a !== 'helper2' && a !== 'helper2_buffed');
          myAbilitiesRef.current = next;
          return next;
        });
        if (myRemovedOppAbility) {
          setOppAbilities(prev => {
            const next = prev.includes(myRemovedOppAbility) ? prev : [...prev, myRemovedOppAbility];
            oppAbilitiesRef.current = next;
            return next;
          });
          setMyRemovedOppAbility(null);
        }
      } else {
        setSandboxRemoveModalTarget('you');
      }
      return;
    }
    setMyAbilities(prev => {
      const next = prev.includes(abilityId) ? prev.filter(a => a !== abilityId && a !== `${abilityId}_buffed`) : [...prev, abilityId];
      myAbilitiesRef.current = next;
      if (abilityId === 'moneyguy1') {
        const bribeNow = next.includes('moneyguy1') || (oppAbilitiesRef.current).includes('moneyguy1');
        const mk = (text: string) => {
          const g = new Set<number>();
          for (let i = 0; i < text.length; i++) {
            if (text[i] !== ' ' && Math.random() < 0.30) g.add(i);
          }
          return g;
        };
        goldenLettersRef.current = bribeNow ? mk(myTargetTextRef.current || '') : new Set();
        claimedGoldenRef.current = new Set();
        oppGoldenLettersRef.current = bribeNow ? mk(oppTargetTextRef.current || '') : new Set();
        oppClaimedGoldenRef.current = new Set();
      }
      setGoldVersion(v => v + 1);
      return next;
    });
  };

  const toggleOppAbility = (abilityId: string) => {
    if (abilityId === 'helper3') {
      if (oppAbilities.includes('helper3')) {
        setOppAbilities(prev => {
          const next = prev.filter(a => a !== 'helper3' && a !== oppHelperPickedAbility && a !== `${oppHelperPickedAbility}_buffed`);
          oppAbilitiesRef.current = next;
          return next;
        });
        setOppHelperPickedAbility(null);
      } else {
        setSandboxAbilityModalTarget({ player: 'opp', source: 'helper3' });
      }
      return;
    }
    if (abilityId === 'helper2') {
      if (oppAbilities.includes('helper2')) {
        setOppAbilities(prev => {
          const next = prev.filter(a => a !== 'helper2' && a !== 'helper2_buffed');
          oppAbilitiesRef.current = next;
          return next;
        });
        if (oppRemovedMyAbility) {
          setMyAbilities(prev => {
            const next = prev.includes(oppRemovedMyAbility) ? prev : [...prev, oppRemovedMyAbility];
            myAbilitiesRef.current = next;
            return next;
          });
          setOppRemovedMyAbility(null);
        }
      } else {
        setSandboxRemoveModalTarget('opp');
      }
      return;
    }
    setOppAbilities(prev => {
      const next = prev.includes(abilityId) ? prev.filter(a => a !== abilityId && a !== `${abilityId}_buffed`) : [...prev, abilityId];
      oppAbilitiesRef.current = next;
      if (abilityId === 'moneyguy1') {
        const bribeNow = next.includes('moneyguy1') || (myAbilitiesRef.current).includes('moneyguy1');
        const mk = (text: string) => {
          const g = new Set<number>();
          for (let i = 0; i < text.length; i++) {
            if (text[i] !== ' ' && Math.random() < 0.30) g.add(i);
          }
          return g;
        };
        goldenLettersRef.current = bribeNow ? mk(myTargetTextRef.current || '') : new Set();
        claimedGoldenRef.current = new Set();
        oppGoldenLettersRef.current = bribeNow ? mk(oppTargetTextRef.current || '') : new Set();
        oppClaimedGoldenRef.current = new Set();
      }
      setGoldVersion(v => v + 1);
      return next;
    });
  };

  // Money Guy Greed / Inflation figures for a player (no shop in Sandbox, so these are shown live in the HUD)
  const getMgFigures = (abilities: string[], gold: number) => {
    const greedPct = abilities.includes('moneyguy2') ? Math.min(30, gold) : 0;
    const baseC = (cost: number) => (cost <= 40 ? 100 : cost <= 70 ? 150 : 300);
    let coinPct = 0, heartPct = 0;
    if (abilities.includes('moneyguy3')) {
      const mine = ALL_SANDBOX_ABILITIES.filter(a => selectedCharacters.includes(a.char));
      const unact = mine.filter(a => !abilities.includes(a.id));
      if (unact.length === 0) {
        heartPct = 12;
      } else {
        const num = unact.reduce((t, a) => t + Math.round(baseC(a.cost) * (1 - greedPct / 100)), 0);
        const den = unact.reduce((t, a) => t + baseC(a.cost), 0);
        coinPct = Math.round((num / den) * 100);
      }
    }
    return { greedPct, coinPct, heartPct };
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const ss = s % 60;
    return `0${m}:${ss < 10 ? '0' : ''}${ss}`;
  };

  // 1. Initial Character Selection Screen — Arena Draft Lobby
  if (!isSandboxReady) {
    return (
      <div className="ranked-arena min-h-[100dvh] w-full flex flex-col overflow-x-hidden relative">
        <div className="ranked-scanline-accent sticky top-0 z-50" />
        <div className="w-full max-w-[1400px] mx-auto flex justify-between items-center px-6 md:px-10 py-5 z-40">
          <button 
            onClick={onBack}
            className="ranked-glass px-4 py-2 rounded-lg text-slate-300 hover:text-[#ffe08a] hover:border-[#f5c451]/45 uppercase tracking-widest text-xs font-mono transition-all flex items-center gap-2 cursor-pointer"
          >
            <span>&larr;</span> Back to Menu
          </button>
          <span className="px-3 py-1 rounded-full font-mono text-[10px] text-[#67e8f9] uppercase tracking-[0.24em] border border-[#22d3ee]/40 bg-[#22d3ee]/10">
            Arena Lab · Sandbox
          </span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-6 md:px-10 pb-12 pt-4 max-w-5xl mx-auto w-full text-center">
          <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#ffe08a]/80 mb-1">
            Practice & Testing
          </span>
          <h2 className="font-display text-4xl sm:text-5xl tracking-widest ranked-gold-text uppercase mb-2">
            Select Champions
          </h2>
          <p className="font-mono text-xs text-slate-300 uppercase tracking-widest mb-9">
            Choose 1 to 3 champions for the automated Arena showdown ({selectedCharacters.length}/3 selected)
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full mb-10">
            {RANKED_CHARACTER_ROSTER.map(char => {
              const isSelected = selectedCharacters.includes(char.id);
              const selectionIndex = selectedCharacters.indexOf(char.id);
              return (
                <button
                  type="button"
                  key={char.id}
                  onClick={() => {
                    if (isSelected) {
                      setSelectedCharacters(prev => prev.filter(c => c !== char.id));
                    } else if (selectedCharacters.length < 3) {
                      setSelectedCharacters(prev => [...prev, char.id]);
                    }
                  }}
                  className={`ranked-champion-card ${isSelected ? 'is-selected' : ''} rounded-2xl p-5 text-left flex flex-col gap-3 cursor-pointer overflow-hidden`}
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
                      <span className="w-6 h-6 rounded-full bg-[#f5c451] text-[#120c02] text-xs font-mono font-extrabold flex items-center justify-center shadow-[0_0_12px_rgba(245,196,81,0.75)]">
                        {selectionIndex + 1}
                      </span>
                    ) : (
                      <span className="w-6 h-6 rounded-full border border-white/15 bg-white/[0.03]" />
                    )}
                  </div>
                  <div className="h-32 flex items-center justify-center">
                    <AnimatedCharacter
                      id={char.id}
                      className="h-36 object-contain transform-gpu"
                      style={char.id === 'screwed' ? { transform: 'scale(-1.2, 1.2)' } : { transform: 'scale(1.12)' }}
                      staticMode
                    />
                  </div>
                  <div>
                    <span className="font-display text-2xl tracking-wider uppercase text-white block leading-tight">
                      {char.name}
                    </span>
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

          <button
            onClick={handleEnterSandbox}
            disabled={selectedCharacters.length === 0}
            className="ranked-cta py-4 px-12 rounded-xl font-mono text-sm uppercase tracking-[0.18em] cursor-pointer disabled:cursor-not-allowed"
          >
            {selectedCharacters.length >= 1 ? `Enter Arena Lab (${selectedCharacters.length}) →` : 'Select at least 1 Champion (0/3)'}
          </button>
        </div>
      </div>
    );
  }

  const sandboxTimerPct = Math.max(0, Math.min(1, timeLeft / 60));
  const sandboxTimerRadius = 42;
  const sandboxTimerCirc = 2 * Math.PI * sandboxTimerRadius;
  const sandboxTimerOffset = sandboxTimerCirc * (1 - sandboxTimerPct);
  const sandboxTimerDanger = timeLeft <= 10;

  return (
    <div className="ranked-arena w-screen h-[100dvh] flex flex-col overflow-hidden relative">
      <div className="ranked-scanline-accent flex-none z-50" />
      <FlyingResourceOverlay ref={flyingResourceRef} />
      {/* Top Broadcast Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 px-6 py-3.5 border-b border-white/10 bg-[#070a14]/75 backdrop-blur-xl z-50">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="text-slate-300 hover:text-[#ffe08a] uppercase tracking-widest text-xs font-mono transition-colors flex items-center gap-2 cursor-pointer"
          >
            <span>&larr;</span> Exit Lab
          </button>
          <button 
            onClick={() => setIsSandboxReady(false)}
            className="text-slate-300 hover:text-[#ffe08a] uppercase tracking-widest text-[11px] font-mono transition-colors border border-white/15 hover:border-[#f5c451]/50 px-3 py-1.5 rounded-lg cursor-pointer"
          >
            Change Champions
          </button>
        </div>

        {/* Series Score Banner */}
        <div className="flex items-center gap-4 font-mono text-xs">
          <span className="text-slate-400 uppercase tracking-widest text-[10px]">
            Round {currentRound + 1} &bull; First to 5
          </span>
          <div className="ranked-glass px-4 py-1.5 rounded-full flex items-center gap-3">
            <span className="text-[#67e8f9] font-bold">YOU {myScore}</span>
            <span className="text-slate-600">—</span>
            <span className="text-[#ff5c77] font-bold">{oppScore} OPP</span>
          </div>
        </div>

        {/* Right Controls: POV Toggle & Auto-Play Toggle */}
        <div className="flex items-center gap-4">
          {/* POV Switcher */}
          <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 rounded-full p-1 shadow-inner">
            <button
              onClick={() => setActivePov('you')}
              className={`flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                activePov === 'you'
                  ? 'bg-[var(--hot)] text-black font-bold shadow-[0_0_15px_var(--color-hot-soft)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${activePov === 'you' ? 'bg-black' : 'bg-emerald-400'} inline-block`} />
              Your POV
            </button>
            <button
              onClick={() => setActivePov('opp')}
              className={`flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                activePov === 'opp'
                  ? 'bg-red-500 text-white font-bold shadow-[0_0_15px_rgba(239,68,68,0.5)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${activePov === 'opp' ? 'bg-white' : 'bg-red-400'} inline-block`} />
              Opponent POV
            </button>
          </div>

          {/* Winner Selector Badge (Higher WPM) */}
          <button
            onClick={() => setTargetWinner(w => w === 'you' ? 'opp' : w === 'opp' ? 'auto' : 'you')}
            className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 rounded border transition-all cursor-pointer font-bold flex items-center gap-1.5 ${
              targetWinner === 'you'
                ? 'border-[var(--hot)] bg-[var(--hot)]/10 text-[var(--hot)] shadow-[0_0_15px_var(--color-hot-soft)]'
                : targetWinner === 'opp'
                  ? 'border-red-500 bg-red-500/10 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.3)]'
                  : 'border-blue-500/80 bg-blue-500/10 text-blue-300'
            }`}
            title="Click to cycle who will win with higher WPM"
          >
            <span>🏆</span> Winner: {targetWinner === 'you' ? `You (~${winnerWpm} WPM)` : targetWinner === 'opp' ? `Opponent (~${winnerWpm} WPM)` : 'Equal (~85 WPM)'}
          </button>

          {/* Speed Toggle (1x -> 2x -> 4x -> 1x loop) */}
          <button
            onClick={toggleSpeed}
            className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 rounded border transition-all cursor-pointer font-bold flex items-center gap-1.5 ${
              speed === 4
                ? 'border-purple-500/80 bg-purple-500/20 text-purple-300 shadow-[0_0_15px_rgba(168,85,247,0.3)]'
                : speed === 2
                  ? 'border-cyan-500/80 bg-cyan-500/20 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.3)]'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600'
            }`}
            title="Speed multiplier (1x -> 2x -> 4x loop)"
          >
            <span>⏩</span> Speed: {speed}x
          </button>

          {/* Auto-Play Toggle */}
          <button
            onClick={() => setAutoPlay(p => !p)}
            className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 rounded border transition-colors cursor-pointer ${
              autoPlay
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                : 'border-slate-700 bg-slate-800 text-slate-400'
            }`}
          >
            🤖 Auto-Play: {autoPlay ? 'ON (60/20/20)' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Main Playing Area */}
      <div className="flex-1 w-full flex h-full relative">
        {/* Opponent POV Floating Indicator */}
        {activePov === 'opp' && gameState === 'playing' && (
          <div className="absolute top-28 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 bg-red-500/10 border border-red-500/30 rounded-full text-red-400 font-mono text-[11px] uppercase tracking-widest flex items-center gap-2 backdrop-blur-sm shadow-[0_0_15px_rgba(239,68,68,0.2)] pointer-events-none">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block" />
            Spectating Opponent POV (Press Tab to Switch)
          </div>
        )}

        {/* Center Round Timer Ring (click to finish round in Sandbox) */}
        <div className="absolute left-1/2 top-4 -translate-x-1/2 z-30 pointer-events-none flex flex-col justify-start">
          {gameState === 'playing' && (
            <div 
              onClick={() => handleEndRound()}
              title="Click to finish round (Sandbox shortcut)"
              className={`ranked-timer-ring ${sandboxTimerDanger ? 'is-danger' : ''} rounded-full w-24 h-24 flex flex-col items-center justify-center z-30 pointer-events-auto relative cursor-pointer hover:scale-105 transition-transform`}
            >
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={sandboxTimerRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="4"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={sandboxTimerRadius}
                  fill="none"
                  stroke={sandboxTimerDanger ? '#ff3b5c' : (activePov === 'you' ? '#f5c451' : '#ff3b5c')}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={sandboxTimerCirc}
                  strokeDashoffset={(activePov === 'you' ? oppAbilities : myAbilities).includes('joker3') ? 0 : sandboxTimerOffset}
                  style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s ease' }}
                />
              </svg>
              {(activePov === 'you' ? oppAbilities : myAbilities).includes('joker3') ? (
                <div className="font-display text-3xl text-slate-400 relative z-10">???</div>
              ) : (
                <div className="relative z-10 flex flex-col items-center leading-none">
                  <span className={`font-display text-3xl tabular-nums ${sandboxTimerDanger ? 'text-[#ff5c77]' : 'text-white'}`}>
                    {timeLeft}
                  </span>
                  <span className={`text-[9px] font-mono uppercase tracking-widest mt-1 ${sandboxTimerDanger ? 'text-[#ff3b5c]' : (activePov === 'you' ? 'text-[#ffe08a]' : 'text-[#fda4af]')}`}>
                    SEC
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Target Text Area & Centered Keyboard */}
        <div className="flex-1 w-full flex flex-col min-h-0 justify-center items-center relative">
          <RankedPlayerArea
            label={activePov === 'you' ? "Your Area" : "Opponent's Area"}
            wpm={activePov === 'you' ? myWpm : oppWpm}
            fontFamily={user?.fontFamily}
            progress={
              activePov === 'you'
                ? (typedText.length / Math.max(1, myTargetText.length)) * 100
                : (oppTypedText.length / Math.max(1, oppTargetText.length)) * 100
            }
            targetText={activePov === 'you' ? myTargetText : oppTargetText}
            typedText={activePov === 'you' ? typedText : oppTypedText}
            activeKeys={activePov === 'you' ? activeKeys : oppActiveKeys}
            gameState={gameState}
            isOpponent={activePov === 'opp'}
            charge={activePov === 'you' ? myCharge : oppCharge}
            cia={activePov === 'you' ? myCia : oppCia}
            dyslexiaActive={activePov === 'you' ? (oppAbilities.includes('dyslexia') || oppAbilities.includes('dyslexia_buffed')) : (myAbilities.includes('dyslexia') || myAbilities.includes('dyslexia_buffed'))}
            tripActive={activePov === 'you' ? (oppAbilities.includes('shrooms') || oppAbilities.includes('shrooms_buffed')) : (myAbilities.includes('shrooms') || myAbilities.includes('shrooms_buffed'))}
            blinkActive={activePov === 'you' ? (oppAbilities.includes('blinking') || oppAbilities.includes('blinking_buffed')) : (myAbilities.includes('blinking') || myAbilities.includes('blinking_buffed'))}
            joker1Active={activePov === 'you' ? (oppAbilities.includes('joker1') || oppAbilities.includes('joker1_buffed')) : (myAbilities.includes('joker1') || myAbilities.includes('joker1_buffed'))}
            joker2Active={activePov === 'you' ? (oppAbilities.includes('joker2') || oppAbilities.includes('joker2_buffed')) : (myAbilities.includes('joker2') || myAbilities.includes('joker2_buffed'))}
            joker3Active={activePov === 'you' ? (oppAbilities.includes('joker3') || oppAbilities.includes('joker3_buffed')) : (myAbilities.includes('joker3') || myAbilities.includes('joker3_buffed'))}
            characters={selectedCharacters}
            goldenLetters={activePov === 'you' ? goldenLettersRef.current : oppGoldenLettersRef.current}
            buffedAbilities={
              activePov === 'you'
                ? oppAbilities.filter(a => a.endsWith('_buffed')).map(a => a.replace('_buffed', ''))
                : myAbilities.filter(a => a.endsWith('_buffed')).map(a => a.replace('_buffed', ''))
            }
            moneyguyActive={
              activePov === 'you'
                ? ((myAbilities.includes('moneyguy1') || oppAbilities.includes('moneyguy1')))
                : ((myAbilities.includes('moneyguy1') || oppAbilities.includes('moneyguy1')))
            }
            coins={activePov === 'you' ? myCoins : oppCoins}
            hearts={activePov === 'you' ? myHearts : oppHearts}
            coinTargetRef={coinTargetRef}
            heartTargetRef={heartTargetRef}
            coinPulse={coinPulse}
            heartPulse={heartPulse}
            externalLetterRefs={letterElementsRef}
          />
        </div>

        {/* Bottom Bar: Full Real-Time Stats for Both Players */}
        {gameState === 'playing' && (
          <>
            <div className="fixed bottom-0 left-0 w-full px-12 py-6 flex justify-between items-end pointer-events-none z-30 bg-gradient-to-t from-background via-background/80 to-transparent">
              {/* You Stats & Opponent Stats */}
              {(() => {
                // When blindness is active, both opponent and player statistics show ??? for the opponent (victim).
                // But for the player who used this ability, it will not show ???.
                const isBlindMasked = activePov === 'you'
                  ? oppAbilities.includes('joker2')
                  : myAbilities.includes('joker2');

                return (
                  <>
                    <div 
                      onClick={() => setActivePov('you')}
                      className={`flex flex-col gap-2 pointer-events-auto p-4 rounded-xl transition-all cursor-pointer ${
                        activePov === 'you'
                          ? 'bg-slate-900/80 border border-emerald-500/60 shadow-[0_0_20px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/30'
                          : 'bg-slate-950/40 border border-slate-800/40 opacity-70 hover:opacity-100 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-xl text-[var(--hot)] tracking-widest uppercase">You</h3>
                        {activePov === 'you' && (
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold tracking-wider">
                            Watching POV
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-3xl text-white tracking-widest">
                        {isBlindMasked ? '???' : myWpm} <span className="text-sm text-slate-500">WPM</span>
                      </div>
                      {myCia && (
                        <div className="font-mono text-sm text-slate-400 tracking-widest">
                          {isBlindMasked ? (
                            <span className="text-slate-500">??? / ??? / ???</span>
                          ) : (
                            <>
                              <span className="text-emerald-400">{myCia.c}</span>/
                              <span className="text-red-500">{myCia.i}</span>/
                              <span className="text-amber-400">{myCia.a}</span>
                            </>
                          )}
                        </div>
                      )}
                      {(myAbilities.includes('moneyguy1') || oppAbilities.includes('moneyguy1')) ? (
                        <div className="font-mono text-xs text-slate-300 flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <CoinIcon className="w-3.5 h-3.5" glow />
                            <span className="text-yellow-400 font-bold">{isBlindMasked ? '???' : myCoins} Coins</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <HeartIcon className="w-3.5 h-3.5" glow />
                            <span className="text-red-400 font-bold">{isBlindMasked ? '???' : myHearts} Hearts</span>
                          </div>
                        </div>
                      ) : (
                        <div className="font-mono text-xs text-slate-500">{isBlindMasked ? '???' : `${myCharge}%`} Charge</div>
                      )}
                      {myAbilities.includes('moneyguy2') && (
                        <div className="font-mono text-xs text-yellow-400">Greed: -{getMgFigures(myAbilities, myGold).greedPct}% coin costs ({myGold} gold)</div>
                      )}
                      {myAbilities.includes('moneyguy3') && (() => {
                        const f = getMgFigures(myAbilities, myGold);
                        return <div className="font-mono text-xs text-red-400">Inflation: opp +{f.coinPct}% coins{f.heartPct > 0 ? `, +${f.heartPct}% hearts` : ''}</div>;
                      })()}
                      {myAbilities.includes('helper1') && (
                        <div className="font-mono text-xs text-cyan-400">
                          Auto-Correct: {isBlindMasked ? '???' : `${Math.min(50, (myAbilities.includes('helper1_buffed') ? 10 : 5) + myCorrectWords * (myAbilities.includes('helper1_buffed') ? 1 : 0.5)).toFixed(1)}%`}
                        </div>
                      )}

                      <div className="flex flex-col gap-1 pt-2 border-t border-slate-800/80">
                        <div>
                          <div className="font-mono text-sm text-white tracking-widest">
                            {isBlindMasked ? '???' : myRawWpm} <span className="text-[10px] text-slate-400">RAW WPM</span>
                          </div>
                          <div className="font-mono text-[9px] text-slate-500 tracking-tight">Speed before error penalties</div>
                        </div>
                        <div>
                          <div className="font-mono text-sm text-white tracking-widest">
                            {isBlindMasked ? '???' : `${myAccuracy}%`} <span className="text-[10px] text-slate-400">ACC</span>
                          </div>
                          <div className="font-mono text-[9px] text-slate-500 tracking-tight">Typing correctness</div>
                        </div>
                        <div>
                          <div className="font-mono text-sm text-white tracking-widest">
                            {isBlindMasked ? '???' : `${myConsistency}%`} <span className="text-[10px] text-slate-400">CONSISTENCY</span>
                          </div>
                          <div className="font-mono text-[9px] text-slate-500 tracking-tight">How stable speed was</div>
                        </div>
                      </div>
                    </div>

                    {/* Opponent Stats */}
                    <div 
                      onClick={() => setActivePov('opp')}
                      className={`flex flex-col gap-2 text-right pointer-events-auto items-end p-4 rounded-xl transition-all cursor-pointer ${
                        activePov === 'opp'
                          ? 'bg-slate-900/80 border border-red-500/60 shadow-[0_0_20px_rgba(239,68,68,0.2)] ring-1 ring-red-500/30'
                          : 'bg-slate-950/40 border border-slate-800/40 opacity-70 hover:opacity-100 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {activePov === 'opp' && (
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 font-bold tracking-wider">
                            Watching POV
                          </span>
                        )}
                        <h3 className="font-display text-xl text-red-500 tracking-widest uppercase">Opponent</h3>
                      </div>
                      <div className="font-mono text-3xl text-white tracking-widest">
                        {isBlindMasked ? '???' : oppWpm} <span className="text-sm text-slate-500">WPM</span>
                      </div>
                      {oppCia && (
                        <div className="font-mono text-sm text-slate-400 tracking-widest">
                          {isBlindMasked ? (
                            <span className="text-slate-500">??? / ??? / ???</span>
                          ) : (
                            <>
                              <span className="text-emerald-400">{oppCia.c}</span>/
                              <span className="text-red-500">{oppCia.i}</span>/
                              <span className="text-amber-400">{oppCia.a}</span>
                            </>
                          )}
                        </div>
                      )}
                      {(myAbilities.includes('moneyguy1') || oppAbilities.includes('moneyguy1')) ? (
                        <div className="font-mono text-xs text-slate-300 flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <CoinIcon className="w-3.5 h-3.5" glow />
                            <span className="text-yellow-400 font-bold">{isBlindMasked ? '???' : oppCoins} Coins</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <HeartIcon className="w-3.5 h-3.5" glow />
                            <span className="text-red-400 font-bold">{isBlindMasked ? '???' : oppHearts} Hearts</span>
                          </div>
                        </div>
                      ) : (
                        <div className="font-mono text-xs text-slate-500">{isBlindMasked ? '???' : `${oppCharge}%`} Charge</div>
                      )}
                      {oppAbilities.includes('moneyguy2') && (
                        <div className="font-mono text-xs text-yellow-400">Greed: -{getMgFigures(oppAbilities, oppGold).greedPct}% coin costs ({oppGold} gold)</div>
                      )}
                      {oppAbilities.includes('moneyguy3') && (() => {
                        const f = getMgFigures(oppAbilities, oppGold);
                        return <div className="font-mono text-xs text-red-400">Inflation: opp +{f.coinPct}% coins{f.heartPct > 0 ? `, +${f.heartPct}% hearts` : ''}</div>;
                      })()}
                      {oppAbilities.includes('helper1') && (
                        <div className="font-mono text-xs text-cyan-400">
                          Auto-Correct: {isBlindMasked ? '???' : `${Math.min(50, (oppAbilities.includes('helper1_buffed') ? 10 : 5) + oppCorrectWords * (oppAbilities.includes('helper1_buffed') ? 1 : 0.5)).toFixed(1)}%`}
                        </div>
                      )}

                      <div className="flex flex-col gap-1 pt-2 border-t border-slate-800/80 items-end">
                        <div>
                          <div className="font-mono text-sm text-white tracking-widest">
                            {isBlindMasked ? '???' : oppRawWpm} <span className="text-[10px] text-slate-400">RAW WPM</span>
                          </div>
                          <div className="font-mono text-[9px] text-slate-500 tracking-tight">Speed before error penalties</div>
                        </div>
                        <div>
                          <div className="font-mono text-sm text-white tracking-widest">
                            {isBlindMasked ? '???' : `${oppAccuracy}%`} <span className="text-[10px] text-slate-400">ACC</span>
                          </div>
                          <div className="font-mono text-[9px] text-slate-500 tracking-tight">Typing correctness</div>
                        </div>
                        <div>
                          <div className="font-mono text-sm text-white tracking-widest">
                            {isBlindMasked ? '???' : `${oppConsistency}%`} <span className="text-[10px] text-slate-400">CONSISTENCY</span>
                          </div>
                          <div className="font-mono text-[9px] text-slate-500 tracking-tight">How stable speed was</div>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Right Side 3 Character Medallions */}
            <div className="fixed right-5 top-[88px] bottom-[230px] flex flex-col justify-between items-end z-40 pointer-events-none">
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
                    key={'my-' + idx}
                    className="w-[calc((100dvh-360px)/3)] h-[calc((100dvh-360px)/3)] shrink-0 rounded-full overflow-hidden flex items-center justify-center transition-all"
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
      </div>

      {gravityNotice && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-full border border-purple-400/70 bg-purple-950/90 text-purple-200 font-mono text-sm uppercase tracking-widest shadow-[0_0_30px_rgba(168,85,247,0.5)] pointer-events-none">
          🪐 {gravityNotice}
        </div>
      )}

      {/* Gravity Sabotage Popup */}
      {((activePov === 'you' && showGravityPopup) || (activePov === 'opp' && showOppGravityPopup)) && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-auto">
          <div className="bg-red-950 border border-red-500 p-8 rounded-xl shadow-[0_0_50px_rgba(239,68,68,0.5)] text-center animate-bounce">
            <h2 className="text-3xl text-red-500 font-display uppercase tracking-widest mb-4">Black Hole Sabotage!</h2>
            <p className="text-red-200 font-mono text-sm tracking-widest mb-4">You have been sucked into a gravity well!</p>
            <p className="text-white font-mono font-bold tracking-widest bg-red-900/50 p-4 rounded">Press CTRL + X to escape</p>
          </div>
        </div>
      )}

      {/* ROUND FINISHED: Ability Selection Shop */}
      {gameState === 'round_finished' && (
        <div className="absolute inset-0 bg-background/90 backdrop-blur-md flex items-center justify-center z-50 p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 p-8 rounded-xl max-w-4xl w-full flex flex-col gap-6 shadow-2xl my-auto">
            {/* Round Summary Header */}
            <div className="text-center space-y-2 border-b border-slate-800 pb-4">
              <span className="font-mono text-xs uppercase tracking-widest text-slate-500">Round {currentRound + 1} Result</span>
              <h3 className="font-display text-4xl text-white uppercase tracking-widest">
                {roundWinner === 'Tie' ? 'Round Tied!' : `${roundWinner} Won Round ${currentRound + 1}!`}
              </h3>
              <div className="font-mono text-base text-[var(--hot)] font-bold tracking-widest">
                SERIES SCORE: YOU {myScore} — {oppScore} OPPONENT <span className="text-xs text-slate-400 font-normal">(First to 5 Wins)</span>
              </div>

              {/* Decide/Override Round Winner */}
              <div className="flex items-center justify-center gap-2 pt-2">
                <span className="font-mono text-[10px] text-slate-400 uppercase tracking-widest">Decide Round {currentRound + 1} Winner:</span>
                <button
                  onClick={() => handleSetRoundWinner('You')}
                  className={`px-3 py-1 rounded text-xs font-mono uppercase tracking-wider transition-all cursor-pointer font-bold ${
                    roundWinner === 'You'
                      ? 'bg-[var(--hot)] text-black shadow-[0_0_10px_var(--color-hot-soft)]'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  You (+1)
                </button>
                <button
                  onClick={() => handleSetRoundWinner('Opponent')}
                  className={`px-3 py-1 rounded text-xs font-mono uppercase tracking-wider transition-all cursor-pointer font-bold ${
                    roundWinner === 'Opponent'
                      ? 'bg-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  Opponent (+1)
                </button>
                <button
                  onClick={() => handleSetRoundWinner('Tie')}
                  className={`px-3 py-1 rounded text-xs font-mono uppercase tracking-wider transition-all cursor-pointer ${
                    roundWinner === 'Tie'
                      ? 'bg-slate-600 text-white font-bold'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  Tie
                </button>
              </div>
            </div>

            {/* Choose Next Round Winner (Higher WPM) */}
            <div className="bg-slate-950/80 border border-amber-500/30 rounded-xl p-5 flex flex-col gap-4 shadow-lg">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-amber-400 text-lg">⚡</span>
                  <h4 className="font-display text-lg text-amber-300 uppercase tracking-wider">
                    Choose Round {currentRound + 2} Winner (Higher WPM)
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-slate-400 uppercase tracking-widest">
                    Winner Speed:
                  </span>
                  {[100, 120, 140, 160].map(speedVal => (
                    <button
                      key={speedVal}
                      onClick={() => setWinnerWpm(speedVal)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer ${
                        winnerWpm === speedVal
                          ? 'bg-amber-400 text-black shadow-[0_0_10px_rgba(251,191,36,0.5)]'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {speedVal} WPM
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* You Wins */}
                <button
                  onClick={() => setTargetWinner('you')}
                  className={`p-3.5 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    targetWinner === 'you'
                      ? 'border-emerald-500 bg-emerald-500/15 shadow-[0_0_20px_rgba(16,185,129,0.25)] ring-1 ring-emerald-500/60'
                      : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-display text-sm tracking-wider uppercase text-emerald-400 font-bold flex items-center gap-1.5">
                      <span>🏆</span> You Wins
                    </span>
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                      targetWinner === 'you' ? 'bg-emerald-500 text-black' : 'bg-slate-800 text-slate-500'
                    }`}>
                      {targetWinner === 'you' ? 'SELECTED' : 'OFF'}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-300">
                    You types at <strong className="text-emerald-400 font-bold">~{winnerWpm} WPM</strong>
                  </p>
                  <p className="font-mono text-[10px] text-slate-500">
                    Opponent throttled at ~{loserWpm} WPM
                  </p>
                </button>

                {/* Opponent Wins */}
                <button
                  onClick={() => setTargetWinner('opp')}
                  className={`p-3.5 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    targetWinner === 'opp'
                      ? 'border-red-500 bg-red-500/15 shadow-[0_0_20px_rgba(239,68,68,0.25)] ring-1 ring-red-500/60'
                      : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-display text-sm tracking-wider uppercase text-red-400 font-bold flex items-center gap-1.5">
                      <span>🏆</span> Opponent Wins
                    </span>
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                      targetWinner === 'opp' ? 'bg-red-500 text-white' : 'bg-slate-800 text-slate-500'
                    }`}>
                      {targetWinner === 'opp' ? 'SELECTED' : 'OFF'}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-300">
                    Opponent types at <strong className="text-red-400 font-bold">~{winnerWpm} WPM</strong>
                  </p>
                  <p className="font-mono text-[10px] text-slate-500">
                    You throttled at ~{loserWpm} WPM
                  </p>
                </button>

                {/* Equal / Auto */}
                <button
                  onClick={() => setTargetWinner('auto')}
                  className={`p-3.5 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    targetWinner === 'auto'
                      ? 'border-blue-500 bg-blue-500/15 shadow-[0_0_20px_rgba(59,130,246,0.25)] ring-1 ring-blue-500/60'
                      : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-display text-sm tracking-wider uppercase text-blue-400 font-bold flex items-center gap-1.5">
                      <span>⚖️</span> Equal / Auto
                    </span>
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                      targetWinner === 'auto' ? 'bg-blue-500 text-white' : 'bg-slate-800 text-slate-500'
                    }`}>
                      {targetWinner === 'auto' ? 'SELECTED' : 'OFF'}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-300">
                    Both players type at <strong className="text-blue-400 font-bold">~85 WPM</strong>
                  </p>
                  <p className="font-mono text-[10px] text-slate-500">
                    Natural contest based on errors
                  </p>
                </button>
              </div>
            </div>

            {/* Choose Abilities for BOTH Players */}
            {(() => {
              const availableAbilities = ALL_SANDBOX_ABILITIES.filter(ab => selectedCharacters.includes(ab.char));

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Left Column: Your Abilities */}
                  <div className="bg-slate-950/60 border border-slate-800 p-5 rounded-lg flex flex-col gap-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <h4 className="font-display text-lg text-[var(--hot)] uppercase tracking-wider">Your Abilities</h4>
                      <span className="font-mono text-[10px] text-slate-500 uppercase">Affects Opponent</span>
                    </div>
                    <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                      {availableAbilities.length === 0 ? (
                        <p className="text-slate-500 font-mono text-xs">No abilities available for selected characters.</p>
                      ) : (
                        availableAbilities.map(ab => {
                          const active = myAbilities.includes(ab.id);
                          const isBuffed = myAbilities.includes(`${ab.id}_buffed`);
                          const pickedObj = ab.id === 'moneyguy3' && myPickedExternalAbility
                            ? ALL_SANDBOX_ABILITIES.find(x => x.id === myPickedExternalAbility)
                            : ab.id === 'helper3' && myHelperPickedAbility
                              ? ALL_SANDBOX_ABILITIES.find(x => x.id === myHelperPickedAbility)
                              : null;
                          const removedObj = ab.id === 'helper2' && myRemovedOppAbility
                            ? ALL_SANDBOX_ABILITIES.find(x => x.id === myRemovedOppAbility)
                            : null;
                          return (
                            <div
                              key={'my-ab-' + ab.id}
                              onClick={() => toggleMyAbility(ab.id)}
                              className={`p-3 rounded border text-left cursor-pointer transition-all flex items-center justify-between ${
                                active
                                  ? 'border-emerald-500/80 bg-emerald-500/10'
                                  : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
                              }`}
                            >
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-xs font-bold text-white uppercase">{ab.name}</span>
                                  <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{ab.char}</span>
                                  {isBuffed && (
                                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-yellow-500 text-black font-bold">BUFFED 2x</span>
                                  )}
                                  {pickedObj && (
                                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-[var(--hot)]/20 text-[var(--hot)] border border-[var(--hot)]/40 font-bold">
                                      Picked: {pickedObj.name} ({pickedObj.char})
                                    </span>
                                  )}
                                  {removedObj && (
                                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                                      Removed: {removedObj.name} ({removedObj.char})
                                    </span>
                                  )}
                                </div>
                                <p className="font-mono text-[10px] text-slate-400 mt-1">{ab.desc}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                {ab.id === 'helper3' && active && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSandboxAbilityModalTarget({ player: 'you', source: ab.id as 'moneyguy3' | 'helper3' });
                                    }}
                                    className="font-mono text-[10px] uppercase px-2 py-1 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                                  >
                                    Change
                                  </button>
                                )}
                                {ab.id === 'helper2' && active && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSandboxRemoveModalTarget('you');
                                    }}
                                    className="font-mono text-[10px] uppercase px-2 py-1 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                                  >
                                    Change
                                  </button>
                                )}
                                <span className={`font-mono text-xs uppercase px-2 py-1 rounded font-bold ${
                                  active ? 'bg-emerald-500 text-black' : 'bg-slate-800 text-slate-500'
                                }`}>
                                  {active ? 'ACTIVE' : 'OFF'}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Right Column: Opponent Abilities */}
                  <div className="bg-slate-950/60 border border-slate-800 p-5 rounded-lg flex flex-col gap-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <h4 className="font-display text-lg text-red-500 uppercase tracking-wider">Opponent's Abilities</h4>
                      <span className="font-mono text-[10px] text-slate-500 uppercase">Affects You</span>
                    </div>
                    <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                      {availableAbilities.length === 0 ? (
                        <p className="text-slate-500 font-mono text-xs">No abilities available for selected characters.</p>
                      ) : (
                        availableAbilities.map(ab => {
                          const active = oppAbilities.includes(ab.id);
                          const isBuffed = oppAbilities.includes(`${ab.id}_buffed`);
                          const pickedObj = ab.id === 'moneyguy3' && oppPickedExternalAbility
                            ? ALL_SANDBOX_ABILITIES.find(x => x.id === oppPickedExternalAbility)
                            : ab.id === 'helper3' && oppHelperPickedAbility
                              ? ALL_SANDBOX_ABILITIES.find(x => x.id === oppHelperPickedAbility)
                              : null;
                          const removedObj = ab.id === 'helper2' && oppRemovedMyAbility
                            ? ALL_SANDBOX_ABILITIES.find(x => x.id === oppRemovedMyAbility)
                            : null;
                          return (
                            <div
                              key={'opp-ab-' + ab.id}
                              onClick={() => toggleOppAbility(ab.id)}
                              className={`p-3 rounded border text-left cursor-pointer transition-all flex items-center justify-between ${
                                active
                                  ? 'border-red-500/80 bg-red-500/10'
                                  : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
                              }`}
                            >
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-xs font-bold text-white uppercase">{ab.name}</span>
                                  <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{ab.char}</span>
                                  {isBuffed && (
                                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-yellow-500 text-black font-bold">BUFFED 2x</span>
                                  )}
                                  {pickedObj && (
                                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 font-bold">
                                      Picked: {pickedObj.name} ({pickedObj.char})
                                    </span>
                                  )}
                                  {removedObj && (
                                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                                      Removed: {removedObj.name} ({removedObj.char})
                                    </span>
                                  )}
                                </div>
                                <p className="font-mono text-[10px] text-slate-400 mt-1">{ab.desc}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                {ab.id === 'helper3' && active && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSandboxAbilityModalTarget({ player: 'opp', source: ab.id as 'moneyguy3' | 'helper3' });
                                    }}
                                    className="font-mono text-[10px] uppercase px-2 py-1 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                                  >
                                    Change
                                  </button>
                                )}
                                {ab.id === 'helper2' && active && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSandboxRemoveModalTarget('opp');
                                    }}
                                    className="font-mono text-[10px] uppercase px-2 py-1 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                                  >
                                    Change
                                  </button>
                                )}
                                <span className={`font-mono text-xs uppercase px-2 py-1 rounded font-bold ${
                                  active ? 'bg-red-500 text-white' : 'bg-slate-800 text-slate-500'
                                }`}>
                                  {active ? 'ACTIVE' : 'OFF'}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Next Round CTA Button */}
            <div className="flex justify-center pt-2">
              <button
                onClick={() => startNewRound(currentRound + 1)}
                className="py-4 px-12 border-2 border-[var(--hot)] bg-[var(--hot)] hover:bg-white text-black font-mono text-sm uppercase tracking-widest font-bold rounded-lg shadow-[0_0_25px_var(--color-hot-soft)] hover:scale-105 transition-all cursor-pointer"
              >
                Start Round {currentRound + 2} →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sandbox Modal: Money Guy / Helper 3rd Ability — Choose Ability from Unselected Characters */}
      {sandboxAbilityModalTarget && (() => {
        const isYou = sandboxAbilityModalTarget.player === 'you';
        const sourceId = sandboxAbilityModalTarget.source;
        const currentPicked = isYou
          ? (sourceId === 'helper3' ? myHelperPickedAbility : myPickedExternalAbility)
          : (sourceId === 'helper3' ? oppHelperPickedAbility : oppPickedExternalAbility);
        const unselectedPool = ALL_SANDBOX_ABILITIES.filter(
          a => a.char !== 'moneyguy' && a.char !== 'helper' && !selectedCharacters.includes(a.char)
        );

        const applyPickedAbility = (abilityId: string) => {
          if (isYou) {
            setMyAbilities(prev => {
              const cleaned = prev.filter(a => a !== sourceId && a !== currentPicked && a !== `${currentPicked}_buffed`);
              const next = [...cleaned, sourceId, abilityId];
              myAbilitiesRef.current = next;
              return next;
            });
            if (sourceId === 'helper3') {
              setMyHelperPickedAbility(abilityId);
            } else {
              setMyPickedExternalAbility(abilityId);
            }
          } else {
            setOppAbilities(prev => {
              const cleaned = prev.filter(a => a !== sourceId && a !== currentPicked && a !== `${currentPicked}_buffed`);
              const next = [...cleaned, sourceId, abilityId];
              oppAbilitiesRef.current = next;
              return next;
            });
            if (sourceId === 'helper3') {
              setOppHelperPickedAbility(abilityId);
            } else {
              setOppPickedExternalAbility(abilityId);
            }
          }
          setSandboxAbilityModalTarget(null);
        };

        return (
          <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-slate-900 border border-[var(--hot)] p-8 rounded-xl max-w-2xl w-full shadow-2xl">
              <div className="flex items-center justify-between gap-4 mb-2">
                <h3 className="font-display text-2xl text-[var(--hot)] uppercase tracking-widest">
                  {isYou ? 'You' : 'Opponent'}: Select Unselected Character Ability
                </h3>
                {unselectedPool.length > 0 && (
                  <button
                    onClick={() => {
                      const rand = unselectedPool[Math.floor(Math.random() * unselectedPool.length)];
                      applyPickedAbility(rand.id);
                    }}
                    className="px-3 py-1.5 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-400 hover:text-black text-amber-300 font-mono text-xs uppercase tracking-wider font-bold transition-all cursor-pointer"
                  >
                    🎲 Pick Random
                  </button>
                )}
              </div>
              <p className="text-slate-400 font-mono text-xs mb-6">
                Choose one ability from the characters not selected for this match.
              </p>
              {unselectedPool.length === 0 ? (
                <div className="text-slate-400 font-mono text-xs py-6 text-center">
                  All characters are currently selected.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pr-1">
                  {unselectedPool.map(ability => {
                    const isSelected = currentPicked === ability.id;
                    return (
                      <button
                        key={ability.id}
                        onClick={() => applyPickedAbility(ability.id)}
                        className={`p-3 border transition-all text-left rounded-lg cursor-pointer flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'border-[var(--hot)] bg-[var(--hot)]/20'
                            : 'border-slate-700 bg-slate-800/90 hover:border-[var(--hot)] hover:bg-slate-700'
                        }`}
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
                    );
                  })}
                </div>
              )}
              <button
                onClick={() => setSandboxAbilityModalTarget(null)}
                className="mt-6 text-xs font-mono text-slate-500 hover:text-white uppercase tracking-widest cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        );
      })()}

      {/* Sandbox Modal: Helper 2nd Ability (Cleanse) — Remove One Active Opponent Ability */}
      {sandboxRemoveModalTarget && (() => {
        const isYou = sandboxRemoveModalTarget === 'you';
        const targetAbilities = (isYou ? oppAbilities : myAbilities).filter(
          a => !a.endsWith('_buffed') && a !== 'moneyguy2' && a !== 'moneyguy3' && a !== 'helper2' && a !== 'helper3'
        );

        const applyRemoveAbility = (targetAbilityId: string) => {
          if (isYou) {
            setMyAbilities(prev => {
              const next = prev.includes('helper2') ? prev : [...prev, 'helper2'];
              myAbilitiesRef.current = next;
              return next;
            });
            setOppAbilities(prev => {
              const restored = myRemovedOppAbility && !prev.includes(myRemovedOppAbility)
                ? [...prev, myRemovedOppAbility]
                : prev;
              const next = restored.filter(a => a !== targetAbilityId && a !== `${targetAbilityId}_buffed`);
              oppAbilitiesRef.current = next;
              return next;
            });
            setMyRemovedOppAbility(targetAbilityId);
          } else {
            setOppAbilities(prev => {
              const next = prev.includes('helper2') ? prev : [...prev, 'helper2'];
              oppAbilitiesRef.current = next;
              return next;
            });
            setMyAbilities(prev => {
              const restored = oppRemovedMyAbility && !prev.includes(oppRemovedMyAbility)
                ? [...prev, oppRemovedMyAbility]
                : prev;
              const next = restored.filter(a => a !== targetAbilityId && a !== `${targetAbilityId}_buffed`);
              myAbilitiesRef.current = next;
              return next;
            });
            setOppRemovedMyAbility(targetAbilityId);
          }
          setSandboxRemoveModalTarget(null);
        };

        return (
          <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-slate-900 border border-cyan-400 p-8 rounded-xl max-w-md w-full shadow-2xl">
              <h3 className="font-display text-2xl text-cyan-400 uppercase tracking-widest mb-2">
                {isYou ? 'You' : 'Opponent'} — Cleanse: Remove Active Ability
              </h3>
              <p className="text-slate-400 font-mono text-xs mb-6">
                Select one of {isYou ? "Opponent's" : 'Your'} currently active abilities to remove!
              </p>
              <div className="flex flex-col gap-3">
                {targetAbilities.length === 0 ? (
                  <div className="text-red-400 text-xs font-mono">
                    {isYou ? 'Opponent has' : 'You have'} no active removable abilities right now!
                  </div>
                ) : (
                  targetAbilities.map(abilityId => {
                    const ab = ALL_SANDBOX_ABILITIES.find(x => x.id === abilityId);
                    return (
                      <button
                        key={abilityId}
                        onClick={() => applyRemoveAbility(abilityId)}
                        className="py-3 px-4 border border-slate-700 bg-slate-800 hover:bg-cyan-400 hover:text-black font-mono text-xs uppercase tracking-widest transition-colors cursor-pointer rounded flex justify-between items-center"
                      >
                        <span className="font-bold">{ab?.name || abilityId}</span>
                        <span className="text-[10px] opacity-75">{ab?.char}</span>
                      </button>
                    );
                  })
                )}
              </div>
              <button
                onClick={() => setSandboxRemoveModalTarget(null)}
                className="mt-6 text-xs font-mono text-slate-500 hover:text-white uppercase tracking-widest cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        );
      })()}

      {/* Sandbox Modal: Money Guy 2nd Ability (Invest) — Double Effect */}
      {sandboxBuffModalTarget && (() => {
        const isYou = sandboxBuffModalTarget === 'you';
        const activeList = (isYou ? myAbilities : oppAbilities).filter(
          a => !a.startsWith('moneyguy') && a !== 'helper2' && a !== 'helper3' && !a.endsWith('_buffed')
        );

        const applyBuff = (targetAbilityId: string | 'all') => {
          const updateFn = (prev: string[]) => {
            const base = prev.includes('moneyguy2') ? prev : [...prev, 'moneyguy2'];
            if (targetAbilityId === 'all') {
              const buffs = activeList.map(id => `${id}_buffed`).filter(b => !base.includes(b));
              return [...base, ...buffs];
            }
            const buffedId = `${targetAbilityId}_buffed`;
            return base.includes(buffedId) ? base : [...base, buffedId];
          };
          if (isYou) {
            setMyAbilities(prev => {
              const next = updateFn(prev);
              myAbilitiesRef.current = next;
              return next;
            });
          } else {
            setOppAbilities(prev => {
              const next = updateFn(prev);
              oppAbilitiesRef.current = next;
              return next;
            });
          }
          setSandboxBuffModalTarget(null);
        };

        return (
          <div className="absolute inset-0 bg-background/90 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-slate-900 border border-yellow-500 p-8 rounded-xl max-w-md w-full shadow-2xl">
              <h3 className="font-display text-2xl text-yellow-500 uppercase tracking-widest mb-2">
                {isYou ? 'You' : 'Opponent'} — Invest: Double Effect
              </h3>
              <p className="text-slate-400 font-mono text-xs mb-6">
                Select an active ability to double its effect!
              </p>
              <div className="flex flex-col gap-3">
                {activeList.length === 0 ? (
                  <div className="text-red-400 text-xs font-mono">
                    Enable at least one non-Money Guy ability first to buff it!
                  </div>
                ) : (
                  <>
                    {activeList.map(abilityId => {
                      const ab = ALL_SANDBOX_ABILITIES.find(x => x.id === abilityId);
                      return (
                        <button
                          key={abilityId}
                          onClick={() => applyBuff(abilityId)}
                          className="py-3 px-4 border border-slate-700 bg-slate-800 hover:bg-yellow-500 hover:text-black font-mono text-xs uppercase tracking-widest transition-colors cursor-pointer rounded flex justify-between items-center"
                        >
                          <span className="font-bold">{ab?.name || abilityId}</span>
                          <span className="text-[10px] opacity-75">{ab?.char}</span>
                        </button>
                      );
                    })}
                    {activeList.length > 1 && (
                      <button
                        onClick={() => applyBuff('all')}
                        className="py-2.5 px-4 border border-yellow-500/60 bg-yellow-500/15 hover:bg-yellow-500 hover:text-black text-yellow-400 font-mono text-xs uppercase tracking-widest font-bold transition-colors cursor-pointer rounded mt-1"
                      >
                        ⚡ Buff All Active ({activeList.length})
                      </button>
                    )}
                  </>
                )}
              </div>
              <button
                onClick={() => setSandboxBuffModalTarget(null)}
                className="mt-6 text-xs font-mono text-slate-500 hover:text-white uppercase tracking-widest cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        );
      })()}

      {/* MATCH FINISHED: First to 5 Wins Screen */}
      {gameState === 'match_finished' && (
        <div className="absolute inset-0 bg-[#05060c]/94 backdrop-blur-lg flex flex-col items-center justify-center z-50 p-8 gap-7">
          <div className="text-center space-y-2">
            <span className="inline-block px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.26em] border border-white/15 bg-white/[0.04] text-slate-300">
              First to 5 Rounds Series Complete
            </span>
            <h2 className={`font-display text-7xl uppercase tracking-widest leading-none ${
              matchWinner === 'You' ? 'ranked-gold-text' : 'ranked-crimson-text'
            }`}>
              {matchWinner === 'You' ? 'Victory' : 'Defeat'}
            </h2>
          </div>

          <div className="font-mono text-2xl sm:text-3xl font-bold tracking-widest text-white">
            <span className="text-[#67e8f9]">YOU {myScore}</span>
            <span className="text-slate-600 mx-4">—</span>
            <span className="text-[#ff5c77]">{oppScore} OPPONENT</span>
          </div>

          {/* Stats Comparison Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl font-mono text-center">
            {/* You Card */}
            <div className="ranked-glass-cyan p-6 rounded-2xl space-y-2.5">
              <h4 className="font-display text-xl text-[#67e8f9] uppercase tracking-wider">You</h4>
              <div className="text-3xl text-white font-bold">{myWpm} <span className="text-xs text-slate-400 font-normal">WPM</span></div>
              <div className="text-xs text-slate-300">{myRawWpm} RAW WPM</div>
              <div className="text-xs text-slate-400">{myAccuracy}% ACC &bull; {myConsistency}% CON</div>
              <div className="text-xs text-slate-300 pt-2 border-t border-white/10">
                CIA: <span className="text-emerald-400">{myCia.c}</span>/<span className="text-[#ff5c77]">{myCia.i}</span>/<span className="text-amber-300">{myCia.a}</span>
              </div>
            </div>

            {/* Opponent Card */}
            <div className="ranked-glass-crimson p-6 rounded-2xl space-y-2.5">
              <h4 className="font-display text-xl text-[#ff5c77] uppercase tracking-wider">Opponent</h4>
              <div className="text-3xl text-white font-bold">{oppWpm} <span className="text-xs text-slate-400 font-normal">WPM</span></div>
              <div className="text-xs text-slate-300">{oppRawWpm} RAW WPM</div>
              <div className="text-xs text-slate-400">{oppAccuracy}% ACC &bull; {oppConsistency}% CON</div>
              <div className="text-xs text-slate-300 pt-2 border-t border-white/10">
                CIA: <span className="text-emerald-400">{oppCia.c}</span>/<span className="text-[#ff5c77]">{oppCia.i}</span>/<span className="text-amber-300">{oppCia.a}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-4 mt-2">
            <button
              onClick={() => {
                setMyScore(0);
                setOppScore(0);
                myWarpUsesRef.current = 0;
                oppWarpUsesRef.current = 0;
                setMyAbilities([]);
                setOppAbilities([]);
                myAbilitiesRef.current = [];
                oppAbilitiesRef.current = [];
                setMyPickedExternalAbility(null);
                setOppPickedExternalAbility(null);
                setMyHelperPickedAbility(null);
                setOppHelperPickedAbility(null);
                setMyRemovedOppAbility(null);
                setOppRemovedMyAbility(null);
                setMyCorrectWords(0);
                setOppCorrectWords(0);
                setMyGold(0);
                setOppGold(0);
                myCorrectWordsRef.current = 0;
                oppCorrectWordsRef.current = 0;
                startNewRound(0);
              }}
              className="ranked-cta py-3.5 px-10 font-mono text-xs uppercase tracking-widest rounded-xl cursor-pointer"
            >
              Play Again (New Series)
            </button>
            <button
              onClick={() => setIsSandboxReady(false)}
              className="ranked-glass py-3.5 px-7 text-slate-200 hover:text-[#ffe08a] hover:border-[#f5c451]/45 font-mono text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer"
            >
              Change Champions
            </button>
            <button
              onClick={onBack}
              className="py-3.5 px-7 border border-white/15 text-slate-400 hover:text-white font-mono text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer"
            >
              Exit Lab
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
