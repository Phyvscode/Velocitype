import { useState, useRef, useEffect, useLayoutEffect } from 'react';

import type { RowKey } from '@/lib/words';
import { filterWords, loadDictionary } from '@/lib/words';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { parseFile, extractSentences, type ParsedDocument } from '@/lib/fileParser';
import { generateSentences } from '@/lib/quotes';
import LiveKeyboard, { getKeyLabel } from './LiveKeyboard';
import '../ranked.css';
import VersusModeSetup from './VersusModeSetup';
import { ProfileOrb } from './ProfileOrb';
import VirtualKeyboardConnector from './VirtualKeyboardConnector';
import BorderModal from './BorderModal';
import ClockTimeSelector from './ClockTimeSelector';
import PortalBorderOverlay from './PortalBorderOverlay';

export interface GameConfig {
  rows: RowKey[];
  duration: number; // Keep for backwards compatibility
  minLen: number;
  maxLen: number;
  customSentences?: string[];
  useVirtualKeyboard?: boolean;
  limitMode?: 'time' | 'words';
  limitValue?: number;
  customLetters?: string;
  extraInitial?: string;
  extraMiddle?: string;
  extraFinal?: string;
}

interface Props {
  activeMode?: string | null;
  onSelectMode?: (mode: string | null) => void;
  onStart: (config: GameConfig) => void;
  onOpenLibrary: () => void;
  onOpenLeaderboard: () => void;
  onOpenAuth: () => void;
  onOpenFont: () => void;
  onOpenTheme: () => void;
  onOpenBorder: () => void;
  onOpenConfigure: () => void;
  onOpenCasual: () => void;
  onOpenRanked: () => void;
  onOpenRankedTest: () => void;
  onLobbyJoined: (code: string) => void;
}

const ROW_LABELS: { key: RowKey; label: string; keys: string }[] = [
  { key: 'top', label: 'Top Row', keys: 'Q W E R T Y U I O P' },
  { key: 'home', label: 'Home Row', keys: 'A S D F G H J K L' },
  { key: 'bottom', label: 'Bottom Row', keys: 'Z X C V B N M' },
];

const PRESET_DURATIONS: { label: string; value: number }[] = [
  { label: '30 sec', value: 30 },
  { label: '1 min', value: 60 },
  { label: '3 min', value: 180 },
  { label: '5 min', value: 300 },
  { label: '10 min', value: 600 },
];

const AnimatedBorderButton = ({ onClick, children }: { onClick: () => void, children: React.ReactNode }) => (
  <button onClick={onClick} className="relative text-[var(--hot)] px-3 py-1.5 group transition-colors hover:text-white">
    {children}
    <span className="exclude-theme absolute left-0 bottom-0 w-full h-[2px] bg-[var(--hot)] scale-x-0 group-hover:scale-x-100 transition-transform origin-center duration-300 ease-out shadow-[0_0_8px_var(--color-hot-soft)]"></span>
    <span className="exclude-theme absolute left-0 top-0 w-full h-[2px] bg-[var(--hot)] scale-x-0 group-hover:scale-x-100 transition-transform origin-center duration-300 ease-out shadow-[0_0_8px_var(--color-hot-soft)]"></span>
    <span className="exclude-theme absolute left-0 top-0 w-[2px] h-full bg-[var(--hot)] scale-y-0 group-hover:scale-y-100 transition-transform origin-center duration-300 ease-out shadow-[0_0_8px_var(--color-hot-soft)]"></span>
    <span className="exclude-theme absolute right-0 top-0 w-[2px] h-full bg-[var(--hot)] scale-y-0 group-hover:scale-y-100 transition-transform origin-center duration-300 ease-out shadow-[0_0_8px_var(--color-hot-soft)]"></span>
  </button>
);

const PortalButton = ({ active, onClick, letter, label, title, borderStyle }: { active: boolean, onClick: () => void, letter: string, label: string, title: string, borderStyle: string }) => {
  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const stage = e.currentTarget;
    const rect = stage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;

    const mx = Math.max(-1, Math.min(1, dx / (rect.width / 2)));
    const my = Math.max(-1, Math.min(1, dy / (rect.height / 2)));
    const dist = Math.min(1, Math.hypot(dx, dy) / (rect.width / 2));
    const angle = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;

    stage.style.setProperty('--mx', mx.toFixed(3));
    stage.style.setProperty('--my', my.toFixed(3));
    stage.style.setProperty('--dist', dist.toFixed(3));
    stage.style.setProperty('--angle', angle.toFixed(1));

    const radar = stage.querySelector('#radar');
    if (radar) {
      const ticks = radar.querySelectorAll('i');
      ticks.forEach(t => {
        const tAngle = parseFloat(t.getAttribute('data-angle') || '0');
        let diff = Math.abs(angle - tAngle) % 360;
        diff = diff > 180 ? 360 - diff : diff;
        t.classList.toggle('lit', diff < 10);
        t.classList.toggle('near', diff >= 10 && diff < 28);
      });
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    const stage = e.currentTarget;
    stage.classList.add('leaving');
    stage.style.setProperty('--mx', '0');
    stage.style.setProperty('--my', '0');
    stage.style.setProperty('--dist', '0');
    const radar = stage.querySelector('#radar');
    if (radar) {
      const ticks = radar.querySelectorAll('i');
      ticks.forEach(t => { t.classList.remove('lit'); t.classList.remove('near'); });
    }
    setTimeout(() => stage.classList.remove('leaving'), 650);
  };

  return (
  <div className="flex flex-col items-center gap-6 relative group" style={{ perspective: '1500px' }}>

    <button 
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transformStyle: 'preserve-3d' }}
      className={
        borderStyle === 'b16'
          ? `portal-stage relative inline-flex flex-col w-[clamp(5rem,8vw,9rem)] h-[clamp(5rem,8vw,9rem)] items-center justify-center rounded-2xl border-2 border-[var(--hot)] bg-[var(--key-cap)] font-semibold tracking-wide text-[var(--key-text)] key-gradient transform-gpu transition-all duration-150 ease-out z-10 ${active ? 'translate-y-3 key-3d-pressed shadow-none' : 'key-3d hover:translate-y-3 hover:key-3d-pressed active:translate-y-4 active:scale-[0.98]'}`
          : `portal-stage w-[clamp(5rem,8vw,9rem)] h-[clamp(5rem,8vw,9rem)] rounded-full flex items-center justify-center transition-all duration-700 ease-in-out ${borderStyle === 'b0' ? 'group-hover:-translate-y-[10%] group-hover:[transform:rotateX(75deg)] border' : ''} group-hover:border-transparent group-hover:bg-transparent group-hover:shadow-none relative z-10 ${active ? `${borderStyle === 'b0' ? 'border-[var(--hot)] ' : ''}bg-[var(--hot)]/10 shadow-[0_0_40px_var(--color-hot-soft)] text-[var(--hot)]` : `${borderStyle === 'b0' ? 'border-[var(--hot)]/40 ' : ''}bg-slate-900/50 text-slate-400`}`
      }
    >
      {/* Content wrapper */}
      <div className="flex flex-col items-center justify-center leading-none">
        <span className="text-[clamp(1.5rem,2vw,2.5rem)] font-display font-bold leading-none mb-1 scale-x-[1.15] origin-center inline-block">➔</span>
        <span className="text-[clamp(2rem,3.5vw,4rem)] font-display uppercase leading-none">{letter}</span>
      </div>

      <PortalBorderOverlay borderStyle={borderStyle} />
    </button>

    {/* Hologram Label — rises up above for Original Portal, drops down below for custom borders */}
    <span 
      className={`absolute left-1/2 -translate-x-1/2 text-xl sm:text-2xl font-display uppercase tracking-widest text-[var(--hot)] whitespace-nowrap opacity-0 transition-all duration-700 ease-out pointer-events-none z-50 drop-shadow-[0_0_15px_var(--color-hot-soft)] ${
        borderStyle === 'b0' 
          ? 'top-0 translate-y-4 group-hover:-translate-y-4' 
          : '-bottom-10 -translate-y-4 group-hover:translate-y-8'
      } group-hover:opacity-100`}
    >
      {label}
    </span>
  </div>
  );
};

export default function SetupScreen({
  activeMode: controlledMode,
  onSelectMode,
  onStart,
  onOpenLibrary,
  onOpenLeaderboard,
  onOpenAuth,
  onOpenFont,
  onOpenTheme,
  onOpenBorder,
  onOpenConfigure,
  onOpenCasual,
  onOpenRanked,
  onOpenRankedTest,
  onLobbyJoined,
}: Props) {
  const [typedText, setTypedText] = useState('');
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [isHoveringKeyboard, setIsHoveringKeyboard] = useState(false);
  const keyboardRef = useRef<HTMLDivElement>(null);
  const textContainerRef = useRef<HTMLDivElement>(null);
  const previousTextRef = useRef('');
  const spinnerTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const spinnerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startSpin = (fn: () => void) => {
    fn(); // Increment once immediately
    spinnerTimeoutRef.current = setTimeout(() => {
      spinnerTimerRef.current = setInterval(fn, 80);
    }, 400); // Wait 400ms before starting continuous loop
  };

  const stopSpin = () => {
    if (spinnerTimeoutRef.current) clearTimeout(spinnerTimeoutRef.current);
    if (spinnerTimerRef.current) clearInterval(spinnerTimerRef.current);
  };

  const renderSpinner = (label: string, val: number | string, onInc: () => void, onDec: () => void) => (
    <div className="flex flex-col items-center gap-2">
      <span className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">{label}</span>
      <button
        onMouseDown={() => startSpin(onInc)} onMouseUp={stopSpin} onMouseLeave={stopSpin}
        onTouchStart={(e) => { e.preventDefault(); startSpin(onInc); }} onTouchEnd={stopSpin}
        className="w-16 h-12 flex items-center justify-center text-[var(--hot)] hover:opacity-80 transition-opacity select-none"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-12 h-12"><polygon points="12,6 20,20 4,20"/></svg>
      </button>
      <div className="flex items-center justify-center text-4xl font-bold text-white select-none py-2">
        {val}
      </div>
      <button
        onMouseDown={() => startSpin(onDec)} onMouseUp={stopSpin} onMouseLeave={stopSpin}
        onTouchStart={(e) => { e.preventDefault(); startSpin(onDec); }} onTouchEnd={stopSpin}
        className="w-16 h-12 flex items-center justify-center text-[var(--hot)] hover:opacity-80 transition-opacity select-none"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-12 h-12"><polygon points="12,18 20,4 4,4"/></svg>
      </button>
    </div>
  );
  const [isRandomSentencesLive, setIsRandomSentencesLive] = useState(false);
  const [liveTargetSentence, setLiveTargetSentence] = useState('');
  const [liveWpm, setLiveWpm] = useState<number | null>(null);
  const [liveStartTime, setLiveStartTime] = useState<number | null>(null);
  const [highestWpm, setHighestWpm] = useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('velocitype_highest_wpm');
      return stored ? parseInt(stored, 10) : null;
    }
    return null;
  });

  const [useVirtualKeyboard, setUseVirtualKeyboard] = useState<boolean>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('velocitype_ai_webcam') === 'true';
    return false;
  });

  const [borderStyle, setBorderStyle] = useState<string>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('velocitype_portal_border') || 'b16';
    return 'b16';
  });

  useEffect(() => {
    const handleStorage = () => {
      setBorderStyle(localStorage.getItem('velocitype_portal_border') || 'b16');
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') localStorage.setItem('velocitype_ai_webcam', String(useVirtualKeyboard));
  }, [useVirtualKeyboard]);

  useLayoutEffect(() => {
    if (textContainerRef.current && !isRandomSentencesLive) {
      if (textContainerRef.current.scrollHeight > textContainerRef.current.clientHeight + 10) {
        setTypedText(previousTextRef.current);
      } else {
        previousTextRef.current = typedText;
      }
    }
  }, [typedText, isRandomSentencesLive]);

  useLayoutEffect(() => {
    if (textContainerRef.current && isRandomSentencesLive && liveTargetSentence) {
      const container = textContainerRef.current;
      if (container.scrollHeight > container.clientHeight + 10) {
        const ratio = (container.clientHeight) / container.scrollHeight;
        const targetChars = Math.floor(liveTargetSentence.length * ratio * 0.95);
        let truncated = liveTargetSentence.slice(0, targetChars);
        const lastSpace = truncated.lastIndexOf(' ');
        if (lastSpace > 0) {
          truncated = truncated.slice(0, lastSpace);
        }
        if (truncated && truncated !== liveTargetSentence) {
          setLiveTargetSentence(truncated);
        }
      }
    }
  }, [liveTargetSentence, isRandomSentencesLive]);

  useEffect(() => {
    if (isRandomSentencesLive && !liveTargetSentence) {
      generateSentences('', ['home', 'top', 'bottom'], 5, 12, 15).then(res => {
        if (res && res.length > 0) {
          const target = res.join(' ').toLowerCase().replace(/[.]/g, '');
          setLiveTargetSentence(target);
          setLiveStartTime(null);
        }
      });
    }
  }, [isRandomSentencesLive, liveTargetSentence]);

  useEffect(() => {
    if (isRandomSentencesLive && typedText.length === 1 && !liveStartTime) {
      setLiveStartTime(Date.now());
      setLiveWpm(null);
    }
  }, [typedText, isRandomSentencesLive, liveStartTime]);

  useEffect(() => {
    if (isRandomSentencesLive && liveTargetSentence && typedText === liveTargetSentence) {
      if (liveStartTime) {
        const timeMinutes = (Date.now() - liveStartTime) / 60000;
        const words = liveTargetSentence.length / 5;
        const currentWpm = Math.round(words / timeMinutes);
        setLiveWpm(currentWpm);
        setHighestWpm(prev => {
          const next = prev ? Math.max(prev, currentWpm) : currentWpm;
          if (typeof window !== 'undefined') {
            localStorage.setItem('velocitype_highest_wpm', next.toString());
          }
          return next;
        });
      }
      setLiveTargetSentence('');
      setTypedText('');
      setLiveStartTime(null);
    }
  }, [typedText, liveTargetSentence, isRandomSentencesLive, liveStartTime]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isHoveringKeyboard) return;
      e.preventDefault();
      const key = getKeyLabel(e);
      setActiveKeys(prev => new Set(prev).add(key));
      
      if (e.key === 'Backspace') {
        setTypedText(prev => prev.slice(0, -1));
        return;
      }

      if (e.key === 'Enter') {
        if (!isRandomSentencesLive) setTypedText(prev => prev + '\n');
      } else if (e.key.length === 1) {
        setTypedText(prev => {
          if (isRandomSentencesLive && prev.length >= liveTargetSentence.length) return prev;
          return prev + e.key;
        });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = getKeyLabel(e);
      setActiveKeys(prev => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isHoveringKeyboard, useVirtualKeyboard, isRandomSentencesLive, liveTargetSentence]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!keyboardRef.current) return;
    const rect = keyboardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    const rotateX = ((y - centerY) / centerY) * -12;
    const rotateY = ((x - centerX) / centerX) * 12;
    
    keyboardRef.current.style.transition = 'transform 0.1s ease-out';
    keyboardRef.current.style.transform = `translateZ(30px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.012)`;
  };

  const handleMouseLeave = () => {
    if (!keyboardRef.current) return;
    keyboardRef.current.style.transition = 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.45s ease, background-color 0.45s ease';
    keyboardRef.current.style.transform = ''; 
  };

  const { user, stats, logout } = useAuth();

  const PREFS_KEY = 'velocitype_setup_prefs';
  const getPrefs = () => {
    try {
      if (typeof window !== 'undefined') {
        const p = localStorage.getItem(PREFS_KEY);
        if (p) return JSON.parse(p);
      }
    } catch {}
    return {};
  };
  const savePrefs = (updates: any) => {
    try {
      if (typeof window !== 'undefined') {
        const p = getPrefs();
        localStorage.setItem(PREFS_KEY, JSON.stringify({ ...p, ...updates }));
      }
    } catch {}
  };
  const prefs = getPrefs();

  const [rows, setRows] = useState<RowKey[]>(prefs.rows ?? ['top', 'home', 'bottom']);
  const [customLetters, setCustomLetters] = useState(prefs.customLetters ?? '');
  const [extraInitial, setExtraInitial] = useState(prefs.extraInitial ?? '');
  const [extraMiddle, setExtraMiddle] = useState(prefs.extraMiddle ?? '');
  const [extraFinal, setExtraFinal] = useState(prefs.extraFinal ?? '');
  const [enableCustom, setEnableCustom] = useState(prefs.enableCustom ?? false);
  const [enableExtra, setEnableExtra] = useState(prefs.enableExtra ?? false);

  const handleCustomLettersChange = (val: string) => {
    const raw = val.toLowerCase();
    const seen = new Set();
    let filtered = '';
    for (const char of raw) {
      if (char === ' ') {
        filtered += char;
      } else if (/[a-z]/.test(char) && !seen.has(char)) {
        seen.add(char);
        filtered += char;
      }
    }
    setCustomLetters(filtered);
  };

  const [durationWords, setDurationWords] = useState<string>(prefs.durationWords ?? '30');
  const [showCustomWords, setShowCustomWords] = useState<boolean>(false);
  const durWords = Math.max(1, Math.min(3600, parseInt(durationWords, 10) || 0));
  const [limitModeWords, setLimitModeWords] = useState<'time' | 'words'>(prefs.limitModeWords ?? 'time');
  const [wordLimitWords, setWordLimitWords] = useState<string>(prefs.wordLimitWords ?? '20');

  const [durationFile, setDurationFile] = useState<string>(prefs.durationFile ?? '30');
  const [showCustomFile, setShowCustomFile] = useState<boolean>(false);
  const durFile = Math.max(1, Math.min(3600, parseInt(durationFile, 10) || 0));

  const [fileSequential, setFileSequential] = useState<boolean>(prefs.fileSequential ?? false);
  const [durationSentences, setDurationSentences] = useState<string>(prefs.durationSentences ?? '30');
  const [showCustomSentences, setShowCustomSentences] = useState<boolean>(false);
  const durSentences = Math.max(1, Math.min(3600, parseInt(durationSentences, 10) || 0));
  const [limitModeSentences, setLimitModeSentences] = useState<'time' | 'words'>(prefs.limitModeSentences ?? 'time');
  const [wordLimitSentences, setWordLimitSentences] = useState<string>(prefs.wordLimitSentences ?? '10');
  
  const [minLen, setMinLen] = useState<number | string>(prefs.minLen ?? 2);
  const [maxLen, setMaxLen] = useState<number | string>(prefs.maxLen ?? 8);
  const [error, setError] = useState<string>('');
  const [internalMode, setInternalMode] = useState<string | null>(null);
  const activeMode = controlledMode !== undefined ? controlledMode : internalMode;

  const navigateMode = (mode: string | null) => {
    if (onSelectMode) {
      onSelectMode(mode);
    } else {
      setInternalMode(mode);
    }
  };

  const [sentenceTheme, setSentenceTheme] = useState<string>(prefs.sentenceTheme ?? '');

  const [parsedDoc, setParsedDoc] = useState<ParsedDocument | null>(null);
  const [startPage, setStartPage] = useState<number | string>(1);
  const [endPage, setEndPage] = useState<number | string>(1);
  const [fileError, setFileError] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>('');

  const [isLoadingQuotes, setIsLoadingQuotes] = useState<boolean>(false);
  const [quoteError, setQuoteError] = useState<string>('');
  
  const [apiKey, setApiKey] = useState<string>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('gemini_api_key') || '';
    return '';
  });

  useEffect(() => {
    if (stats?.bestWpm && stats.bestWpm > 0) {
      setHighestWpm((prev) => {
        const next = prev ? Math.max(prev, stats.bestWpm) : stats.bestWpm;
        if (typeof window !== 'undefined') {
          localStorage.setItem('velocitype_highest_wpm', String(next));
        }
        return next;
      });
    }
  }, [stats?.bestWpm]);

  useEffect(() => {
    if (user) {
      const serverPrefs = user.setupPrefs;
      const stored = localStorage.getItem(`velocitype_settings_${user.id}`);
      const s = serverPrefs || (stored ? (() => { try { return JSON.parse(stored); } catch { return null; } })() : null);
      if (s) {
        if (s.minLen) setMinLen(s.minLen);
        if (s.maxLen) setMaxLen(s.maxLen);
        if (s.rows) setRows(s.rows);
        if (s.durationWords) setDurationWords(String(s.durationWords));
        if (s.durationFile) setDurationFile(String(s.durationFile));
        if (s.durationSentences) setDurationSentences(String(s.durationSentences));
      }
    } else {
      setMinLen(2);
      setMaxLen(8);
      setRows(['top', 'home', 'bottom']);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      const parsedMinL = parseInt(String(minLen), 10);
      const parsedMaxL = parseInt(String(maxLen), 10);
      
      if (!isNaN(parsedMinL) && !isNaN(parsedMaxL)) {
        const nextSetupPrefs = {
          minLen: parsedMinL,
          maxLen: parsedMaxL,
          rows,
          durationWords,
          durationFile,
          durationSentences,
        };
        localStorage.setItem(`velocitype_settings_${user.id}`, JSON.stringify(nextSetupPrefs));
        const timer = setTimeout(() => {
          api.updateSettings({ setupPrefs: nextSetupPrefs }).catch(() => {});
        }, 800);
        return () => clearTimeout(timer);
      }
    }
  }, [user, minLen, maxLen, rows, durationWords, durationFile, durationSentences]);

  const handleApiKeyChange = (val: string) => {
    setApiKey(val);
    if (typeof window !== 'undefined') localStorage.setItem('gemini_api_key', val);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setIsParsing(true);
    setFileError('');
    try {
      const doc = await parseFile(file);
      setParsedDoc(doc);
      setStartPage(1);
      setEndPage(doc.pages.length);
    } catch (err: any) {
      setFileError(err.message || 'Error reading file');
      setParsedDoc(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleStartFile = () => {

    savePrefs({
      rows, customLetters, extraInitial, extraMiddle, extraFinal, enableCustom, enableExtra, durWords, durFile, durSentences, minLen, maxLen, limitModeWords, wordLimitWords, limitModeSentences, wordLimitSentences
    });

    if (!parsedDoc) {
      setFileError('Please upload a file first.');
      return;
    }
    const sPage = Math.max(1, parseInt(String(startPage), 10) || 1);
    const ePage = Math.max(sPage, parseInt(String(endPage), 10) || 1);
    const textArray = extractSentences(parsedDoc.pages, sPage, ePage, parsedDoc.isTextFile);
    if (textArray.length === 0) {
      setFileError('No text found in selected pages.');
      return;
    }

    const sentences = [...textArray];
    if (!fileSequential) {
      for (let i = sentences.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [sentences[i], sentences[j]] = [sentences[j], sentences[i]];
      }
    }

    const batched: string[] = [];
    let currentBatch = '';
    for (const s of sentences) {
      if ((currentBatch + ' ' + s).split(' ').length > 80 && currentBatch.length > 0) {
        batched.push(currentBatch.trim());
        currentBatch = s;
      } else {
        currentBatch += (currentBatch ? ' ' : '') + s;
      }
    }
    if (currentBatch) batched.push(currentBatch.trim());

    onStart({
      mode: 'file',
      customSentences: batched,
      duration: durFile,
      useVirtualKeyboard,
      sequential: true
    } as any);
  };

  const handleStartRandomSentences = async () => {

    savePrefs({
      rows, customLetters, extraInitial, extraMiddle, extraFinal, enableCustom, enableExtra, durWords, durFile, durSentences, minLen, maxLen, limitModeWords, wordLimitWords, limitModeSentences, wordLimitSentences
    });

    // Ensure the selected language dictionary is fully loaded before filtering
    await loadDictionary();

    if (activeMode === 'random-sentences' && rows.length > 0) {
      const cl = enableCustom ? customLetters : undefined;
      const ei = enableExtra ? extraInitial : undefined;
      const em = enableExtra ? extraMiddle : undefined;
      const ef = enableExtra ? extraFinal : undefined;
      const available = filterWords(rows, 1, 15, cl, ei, em, ef);
      if (available.length === 0) {
        setQuoteError('No words or sentences available with the chosen rows.');
        setTimeout(() => setQuoteError(''), 3000);
        return;
      }
    }
    setIsLoadingQuotes(true);
    setQuoteError('');
    try {
      const minL = Math.max(2, Math.min(45, parseInt(String(minLen), 10) || 10));
      const maxL = Math.max(minL, Math.min(45, parseInt(String(maxLen), 10) || 27));
      const genSentences = await generateSentences(apiKey, rows, minL, maxL, 20, sentenceTheme, cl, ei, em, ef);
      onStart({
        mode: 'random-sentences',
        customSentences: genSentences,
        duration: durSentences,
        limitMode: limitModeSentences,
        limitValue: limitModeSentences === 'words' ? parseInt(wordLimitSentences, 10) || 10 : undefined,
        useVirtualKeyboard
      } as any);
    } catch (err: any) {
      setQuoteError(err.message || 'Failed to generate sentences');
    } finally {
      setIsLoadingQuotes(false);
    }
  };

  const renderDurationSelector = (
    stepNumber: number,
    durationInput: string,
    setDurationInput: (v: string) => void,
    showCustom: boolean,
    setShowCustom: (v: boolean) => void,
    durationVal: number,
    limitMode?: 'time' | 'words',
    setLimitMode?: (m: 'time' | 'words') => void,
    wordLimitInput?: string,
    setWordLimitInput?: (v: string) => void
  ) => {
    return (
      <section className="pt-2">
        <ClockTimeSelector 
          durationVal={limitMode === 'words' ? (parseInt(wordLimitInput || '20', 10) || 20) : durationVal} 
          durationRawInput={limitMode === 'words' ? wordLimitInput : durationInput}
          setDurationInput={limitMode === 'words' && setWordLimitInput ? setWordLimitInput : setDurationInput}
          mode={limitMode || 'time'}
          limitToggle={
            setLimitMode ? (
              <div className="flex items-center justify-center">
                <button
                  onClick={() => setLimitMode(limitMode === 'time' ? 'words' : 'time')}
                  className={`w-14 h-7 rounded-full relative transition-all duration-300 flex-shrink-0 bg-slate-800 shadow-[inset_0_2px_4px_rgba(0,0,0,0.3)] border border-slate-700/50`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white absolute top-1 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                      limitMode === 'words' ? 'translate-x-[30px]' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ) : undefined
          }
        />
      
                    </section>
    );
  };

  const toggleRow = (r: RowKey) => {
    setError('');
    setRows((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
    );
  };

  const handleStart = async () => {

    savePrefs({
      rows, customLetters, extraInitial, extraMiddle, extraFinal, enableCustom, enableExtra, durWords, durFile, durSentences, minLen, maxLen, limitModeWords, wordLimitWords, limitModeSentences, wordLimitSentences
    });

    if (rows.length === 0 && !enableCustom) {
      setError('Select at least one key row.');
      setTimeout(() => setError(''), 3000);
      return;
    }
    
    // Ensure the selected language dictionary is fully loaded before filtering
    await loadDictionary();

    const minL = Math.max(2, Math.min(45, parseInt(String(minLen), 10) || 3));
    const maxL = Math.max(minL, Math.min(45, parseInt(String(maxLen), 10) || 8));
    
    const cl = enableCustom ? customLetters : undefined;
    const ei = enableExtra ? extraInitial : undefined;
    const em = enableExtra ? extraMiddle : undefined;
    const ef = enableExtra ? extraFinal : undefined;
    const available = filterWords(rows, minL, maxL, cl, ei, em, ef);
    if (available.length === 0) {
      setError('No words available for these settings.');
      setTimeout(() => setError(''), 3000);
      return;
    }
    
    if (activeMode === 'words') {
      onStart({
        mode: 'words',
        rows,
        duration: durWords,
        limitMode: limitModeWords,
        limitValue: limitModeWords === 'words' ? parseInt(wordLimitWords, 10) || 20 : undefined,
        minLen: minL,
        maxLen: maxL,
        useVirtualKeyboard,
        customLetters: cl,
        extraInitial: ei,
        extraMiddle: em,
        extraFinal: ef
      } as any);
      return;
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col items-center overflow-x-hidden">
      {/* Header */}
      <header className="w-full flex items-center justify-center px-8 py-4 border-b border-slate-800/0">
        <div className="flex items-center gap-10">
          <div>
            <h1
              onClick={() => navigateMode(null)}
              className="text-7xl font-display tracking-widest text-[var(--hot)] uppercase cursor-pointer"
            >
              Velocitype
            </h1>
          </div>
        </div>
      </header>

      <div className="fixed top-8 right-8 z-50 flex flex-col items-end gap-3">
        <div className="flex items-start gap-4">
          <ProfileOrb onOpenAuth={onOpenAuth} />
        </div>
        <div className="flex items-center gap-3 mr-2">
          <span className="text-[10px] font-mono text-[var(--hot)] uppercase tracking-widest">AI Webcam Input:</span>
          <button
            onClick={() => {
              const newVal = !useVirtualKeyboard;
              setUseVirtualKeyboard(newVal);
              if (typeof window !== 'undefined') {
                localStorage.setItem('velocitype_ai_webcam', String(newVal));
                window.dispatchEvent(new Event('ai_webcam_toggled'));
              }
            }}
            className={`text-[10px] font-mono font-bold uppercase transition-colors hover:text-white ${useVirtualKeyboard ? 'text-emerald-500' : 'text-[var(--hot)]'}`}
          >
            {useVirtualKeyboard ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Main Hero */}
      {!activeMode && (
      <main className="w-full px-8 pt-0 pb-4 flex flex-col items-center justify-center">
        
        {/* Training Modes */}
        <div className="flex w-full flex-col justify-center items-center relative">
          <div className="flex items-center justify-center gap-[clamp(1rem,2vw,2rem)] flex-wrap w-full pt-4 pb-12 px-4 relative z-20">
            
            <PortalButton
              active={activeMode === 'words'}
              onClick={() => navigateMode(activeMode === 'words' ? null : 'words')}
              letter="W"
              label="Words"
              title="Words: Timed drills across 10k common words. 15s, 30s or 60s."
              borderStyle={borderStyle}
            />
            
            <PortalButton
              active={activeMode === 'file'}
              onClick={() => navigateMode(activeMode === 'file' ? null : 'file')}
              letter="F"
              label="File"
              title="Sentences From File: Drop a .txt and train on your own corpus, line by line."
              borderStyle={borderStyle}
            />
            
            <PortalButton
              active={activeMode === 'random-sentences'}
              onClick={() => navigateMode(activeMode === 'random-sentences' ? null : 'random-sentences')}
              letter="S"
              label="Sentences"
              title="Random Sentences: Punctuation, numbers and casing toggled exactly how you like."
              borderStyle={borderStyle}
            />
            
            <PortalButton
              active={activeMode === 'versus'}
              onClick={() => navigateMode(activeMode === 'versus' ? null : 'versus')}
              letter="V"
              label="Versus"
              title="Versus: Race up to eight opponents live, with a shared word stream."
              borderStyle={borderStyle}
            />

            <PortalButton
              active={false}
              onClick={onOpenLibrary}
              letter="L"
              label="Library"
              title="Library: Manage and select your imported texts."
              borderStyle={borderStyle}
            />

            <PortalButton
              active={activeMode === 'graph'}
              onClick={() => navigateMode(activeMode === 'graph' ? null : 'graph')}
              letter="G"
              label="Graph"
              title="Graph: View your typing statistics."
              borderStyle={borderStyle}
            />

            <PortalButton
              active={activeMode === 'customization'}
              onClick={() => navigateMode(activeMode === 'customization' ? null : 'customization')}
              letter="M"
              label="Customization"
              title="Customization: Configure Fonts, Colors, and Backgrounds."
              borderStyle={borderStyle}
            />

          </div>
        </div>
      </main>
      )}

      {/* Live Keyboard */}
      {!activeMode && (
      <section className="w-full px-12 md:px-20 lg:px-32 pt-[clamp(0.5rem,2vh,2rem)] pb-[clamp(1rem,2vh,3rem)]">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 xl:gap-24 items-center justify-center w-full">
          <div className="scene flex flex-col justify-center flex-none w-full lg:w-[600px] xl:w-[680px]">
            <div 
              ref={keyboardRef}
              onMouseEnter={() => setIsHoveringKeyboard(true)}
              onMouseMove={handleMouseMove}
              onMouseLeave={(e) => { setIsHoveringKeyboard(false); handleMouseLeave(); }}
              className="w-full mx-auto"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Keyboard Layout */}
              <LiveKeyboard activeKeys={activeKeys} />
            </div>
          </div>
          
          {/* Stats Card */}
          <div className="flex-none flex flex-col w-full lg:w-[560px] lg:min-w-[560px] lg:max-w-[560px] h-full justify-center">
            <div className="w-full h-[340px] min-h-[340px] max-h-[340px] flex-none overflow-hidden">
              <div className="border border-[var(--hot)]/40 rounded-xl p-[clamp(1rem,2vh,2.5rem)] bg-transparent w-full h-full flex flex-col justify-start text-left overflow-hidden relative">
                <div ref={textContainerRef} className="font-mono text-2xl sm:text-3xl text-[var(--hot)] leading-[1.6] break-words whitespace-pre-wrap w-full h-full overflow-hidden text-ellipsis relative">
                  {!isHoveringKeyboard && !isRandomSentencesLive ? (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="text-slate-400">Hover here to try the keyboard...</span>
                    </div>
                  ) : (
                    <>
                      {isRandomSentencesLive && liveTargetSentence ? (
                        <>
                        {liveTargetSentence.split('').map((char, i) => {
                          let colorVar = '#64748b';
                          let extraCls = 'exclude-theme';
                          if (i < typedText.length) {
                            if (typedText[i] === char) {
                              colorVar = 'var(--theme-text)';
                              extraCls = 'theme-text-override';
                            } else {
                              colorVar = '#ef4444';
                              extraCls = 'underline exclude-theme';
                            }
                          } else if (i === typedText.length) {
                            colorVar = 'var(--foreground, white)';
                            extraCls = 'exclude-theme';
                          }
                          return (
                            <span key={i} className={`relative ${extraCls}`} style={{ color: colorVar }}>
                              {i === typedText.length && (
                                 <span className="absolute -left-[1px] top-0 bottom-0 w-[3px] bg-[var(--hot)] animate-caret z-10"></span>
                              )}
                              {char}
                            </span>
                          );
                        })}
                        {typedText.length === liveTargetSentence.length && (
                          <span className="border-r-[3px] border-[var(--hot)] animate-caret ml-[1px] inline-block h-[1.2em] align-middle -mb-1"></span>
                        )}
                        </>
                      ) : (
                        <>
                          {typedText}
                          <span className="border-r-[3px] border-[var(--hot)] animate-caret ml-0.5 inline-block h-[1.2em] align-middle -mb-1"></span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
            
            <div className="w-full mt-4 flex items-center justify-between ml-2 min-h-[2rem]">
              <label className="flex items-center gap-2 cursor-pointer">
                <div className="w-5 h-5 min-w-[1.25rem] min-h-[1.25rem] max-w-[1.25rem] max-h-[1.25rem] flex-none rounded border border-[var(--hot)]/40 bg-transparent flex items-center justify-center overflow-hidden box-border">
                  {isRandomSentencesLive && (
                    <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 text-[var(--hot)] fill-current flex-none mt-[1px]">
                      <path d="M5.5 10.5L2 7l1.4-1.4 2.1 2.1 5.1-5.1L12 4l-6.5 6.5z"/>
                    </svg>
                  )}
                </div>
                <input 
                  type="checkbox" 
                  className="hidden"
                  checked={isRandomSentencesLive}
                  onChange={(e) => {
                    setIsRandomSentencesLive(e.target.checked);
                    setTypedText('');
                    setLiveWpm(null);
                    setLiveStartTime(null);
                    if (!e.target.checked) {
                      setLiveTargetSentence('');
                    }
                  }}
                />
                <span className="font-mono text-xs uppercase tracking-widest text-[var(--hot)]">
                  Random Sentences
                </span>
              </label>

              <div className="flex items-center gap-4 mr-2">
                {highestWpm !== null && (
                  <div className="text-[var(--hot)] font-display text-lg tracking-widest flex items-baseline gap-1 opacity-80">
                    BEST: <span className="text-xl ml-1">{highestWpm}</span> <span className="font-mono text-[0.65rem] uppercase tracking-widest">WPM</span>
                  </div>
                )}
                {liveWpm !== null && (
                  <div className="text-[var(--hot)] font-display text-2xl tracking-widest flex items-center gap-2">
                    {liveWpm} <span className="font-mono text-sm text-slate-500 uppercase">WPM</span>
                  </div>
                )}
                {isRandomSentencesLive && (
                  <button 
                    onClick={() => {
                      setTypedText('');
                      setLiveWpm(null);
                      setLiveStartTime(null);
                      setLiveTargetSentence('');
                    }}
                    className="w-8 h-8 rounded border border-slate-800 bg-slate-900/50 flex items-center justify-center text-slate-400 hover:text-white hover:border-slate-600 hover:bg-slate-800 transition-all cursor-pointer shadow-sm"
                    title="Refresh Sentences"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        {useVirtualKeyboard && <VirtualKeyboardConnector />}
      </section>
      )}

      {/* Configuration View */}
      {activeMode && (
      <section className="w-full px-8 py-[clamp(3vh,5vh,6rem)] flex-1 grid grid-cols-[1fr_auto] gap-8 items-start">
          <div className="w-full max-w-4xl mr-auto animate-in fade-in slide-in-from-top-4 duration-500 mb-20">
            <div className="w-full rounded-lg p-[clamp(1rem,2vh,2.5rem)]">
            
            {activeMode === 'customization' && (
              <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6 py-8 mt-4 max-w-4xl mx-auto">
                <button onClick={onOpenFont} className="text-3xl font-display tracking-widest text-[var(--hot)] hover:text-white transition-colors">Fonts</button>
                <button onClick={onOpenTheme} className="text-3xl font-display tracking-widest text-[var(--hot)] hover:text-white transition-colors">Themes</button>
                <button onClick={onOpenBorder} className="text-3xl font-display tracking-widest text-[var(--hot)] hover:text-white transition-colors">Border</button>
                <button onClick={onOpenConfigure} className="text-3xl font-display tracking-widest text-[var(--hot)] hover:text-white transition-colors">Configure</button>
              </div>
            )}
            
            {activeMode === 'words' && (
              <div className="space-y-10">
                <div className="flex flex-col items-start w-full">
                  <section className="shrink-0">
                    <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-4">1. Choose your key rows</h2>
                    <div className="grid sm:grid-cols-3 gap-4">
                      {ROW_LABELS.map((r) => {
                        const active = rows.includes(r.key);
                        return (
                          <div key={r.key} className="text-left p-6 transition-all rounded flex flex-col items-start gap-4">
                            <div className={`transition-all duration-300 ${active ? 'text-[var(--hot)] drop-shadow-[0_0_10px_var(--color-hot-soft)]' : 'text-slate-400'}`}>
                              <div className="flex items-center mb-3">
                                <span className="font-semibold tracking-wide">{r.label}</span>
                              </div>
                              <code className={`text-[10px] tracking-widest transition-opacity duration-300 ${active ? 'opacity-100' : 'opacity-70'}`}>{r.keys}</code>
                            </div>
                            <button
                              onClick={() => !enableCustom && toggleRow(r.key)}
                              className={`w-14 h-7${enableCustom ? ' opacity-50 cursor-not-allowed' : ''}  rounded-full relative transition-all duration-300 flex-shrink-0 bg-slate-800 shadow-[inset_0_2px_4px_rgba(0,0,0,0.3)] border border-slate-700/50`}
                            >
                              <div
                                className={`w-5 h-5 rounded-full bg-white absolute top-1 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                                  active ? 'translate-x-[30px]' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="shrink-0 mt-8">
                    <div className="flex flex-col md:flex-row gap-8 w-full border border-slate-800 rounded p-6 bg-slate-900/50">
                      
                      <div className="flex-1 flex flex-col gap-4">
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="checkbox" 
                            checked={enableCustom} 
                            onChange={e => {
                              setEnableCustom(e.target.checked);
                              if (e.target.checked) setRows([]);
                            }}
                            className="w-5 h-5 rounded border-slate-700 bg-slate-800 text-[var(--hot)] focus:ring-[var(--hot)] focus:ring-offset-slate-900"
                          />
                          <span className="text-sm font-mono tracking-widest text-slate-300 group-hover:text-white transition-colors">CUSTOM LETTERS</span>
                        </label>
                        <div className={`transition-all duration-300 ${enableCustom ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
                          <input
                            type="text"
                            placeholder="e.g. h t a d a f c a c"
                            value={customLetters}
                            onChange={e => handleCustomLettersChange(e.target.value)}
                            disabled={!enableCustom}
                            className="w-full bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                          <p className="text-[10px] text-slate-500 font-mono tracking-widest mt-2 uppercase">Type letters separated by spaces. Disables row selection.</p>
                        </div>
                      </div>

                      <div className="w-px bg-slate-800 hidden md:block"></div>

                      <div className="flex-1 flex flex-col gap-4">
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="checkbox" 
                            checked={enableExtra} 
                            onChange={e => setEnableExtra(e.target.checked)}
                            className="w-5 h-5 rounded border-slate-700 bg-slate-800 text-[var(--hot)] focus:ring-[var(--hot)] focus:ring-offset-slate-900"
                          />
                          <span className="text-sm font-mono tracking-widest text-slate-300 group-hover:text-white transition-colors">EXTRA AFFIXES</span>
                        </label>
                        <div className={`flex gap-2 transition-all duration-300 ${enableExtra ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
                          <input
                            type="text"
                            placeholder="Initial (e.g. un)"
                            value={extraInitial}
                            onChange={e => setExtraInitial(e.target.value)}
                            disabled={!enableExtra}
                            className="w-1/3 min-w-0 bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                          <input
                            type="text"
                            placeholder="Middle (e.g. ly)"
                            value={extraMiddle}
                            onChange={e => setExtraMiddle(e.target.value)}
                            disabled={!enableExtra}
                            className="w-1/3 min-w-0 bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                          <input
                            type="text"
                            placeholder="Final (e.g. ing)"
                            value={extraFinal}
                            onChange={e => setExtraFinal(e.target.value)}
                            disabled={!enableExtra}
                            className="w-1/3 min-w-0 bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                        </div>
                        <p className={`text-[10px] text-slate-500 font-mono tracking-widest uppercase transition-opacity ${enableExtra ? 'opacity-100' : 'opacity-30'}`}>Forces words to match these patterns.</p>
                      </div>
                    </div>
                  </section>
                </div>
                <section>
                  <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-6">3. Set letter length</h2>
                  <div className="flex items-center gap-10">
                    {/* Min Letters Spinner */}
                    {renderSpinner('Min', minLen, 
                      () => setMinLen(v => { const c = parseInt(String(v), 10) || 2; const m = parseInt(String(maxLen), 10) || 45; return Math.min(45, Math.min(m, c + 1)); }),
                      () => setMinLen(v => { const c = parseInt(String(v), 10) || 2; return Math.max(2, c - 1); })
                    )}

                    <div className="w-px h-20 bg-slate-800 self-center" />

                    {/* Max Letters Spinner */}
                    {renderSpinner('Max', maxLen, 
                      () => setMaxLen(v => { const c = parseInt(String(v), 10) || 15; return Math.min(45, c + 1); }),
                      () => setMaxLen(v => { const c = parseInt(String(v), 10) || 15; const min = parseInt(String(minLen), 10) || 2; return Math.max(min, c - 1); })
                    )}
                  </div>
                </section>


              </div>
            )}

            {activeMode === 'file' && (
              <div className="space-y-10">
                <section>
                  <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-4">1. Upload Document</h2>
                  <div className="flex items-center">
                    <label className="cursor-pointer px-6 py-3 rounded border border-[var(--hot)] text-[10px] uppercase tracking-widest bg-[var(--hot)]/10 text-[var(--hot)] hover:bg-[var(--hot)] hover:text-black transition-colors font-mono mr-4">
                      Choose File
                      <input type="file" accept=".txt,.pdf,.docx,.pptx" onChange={handleFileUpload} className="hidden" />
                    </label>
                    <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest max-w-[200px] truncate">
                      {fileName || 'No file chosen'}
                    </span>
                  </div>
                  {isParsing && <p className="text-[var(--hot)] mt-3 text-xs font-mono uppercase tracking-widest">Parsing file...</p>}
                  {parsedDoc && !isParsing && <p className="text-emerald-400 mt-3 text-xs font-mono uppercase tracking-widest">✓ File parsed ({parsedDoc.pages.length} pages)</p>}
                </section>
                <section>
                  <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-4">2. Sentence Order</h2>
                  <div className="flex items-center gap-6">
                    <span className={`text-sm font-mono tracking-widest uppercase transition-colors ${!fileSequential ? 'text-[var(--hot)] drop-shadow-[0_0_8px_var(--color-hot-soft)]' : 'text-slate-500'}`}>Random</span>
                    <button
                      onClick={() => setFileSequential(!fileSequential)}
                      className={`w-14 h-7 rounded-full relative transition-all duration-300 flex-shrink-0 bg-slate-800 shadow-[inset_0_2px_4px_rgba(0,0,0,0.3)] border border-slate-700/50`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white absolute top-1 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                          fileSequential ? 'translate-x-[30px]' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <span className={`text-sm font-mono tracking-widest uppercase transition-colors ${fileSequential ? 'text-[var(--hot)] drop-shadow-[0_0_8px_var(--color-hot-soft)]' : 'text-slate-500'}`}>Line by Line</span>
                  </div>
                </section>
                <section className={`transition-opacity ${parsedDoc?.isTextFile ? 'opacity-50 pointer-events-none' : ''}`}>
                  <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-4">3. Select Page Range</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">Start Page</label>
                      <input 
                        type="text" 
                        inputMode="numeric"
                        value={(!parsedDoc || parsedDoc.isTextFile) ? 'None' : startPage} 
                        onChange={(e) => setStartPage(e.target.value.replace(/[^0-9-]/g, ''))} 
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            let v = parseInt(String(startPage), 10);
                            if (isNaN(v)) v = 1;
                            const maxP = parsedDoc ? parsedDoc.pages.length : 1;
                            let currentEnd = parseInt(String(endPage), 10) || 1;
                            v = Math.max(1, Math.min(maxP, Math.min(currentEnd, v)));
                            setStartPage(v);
                            e.currentTarget.blur();
                          }
                        }}
                        onBlur={() => {
                          let v = parseInt(String(startPage), 10);
                          if (isNaN(v)) v = 1;
                          const maxP = parsedDoc ? parsedDoc.pages.length : 1;
                          let currentEnd = parseInt(String(endPage), 10) || 1;
                          v = Math.max(1, Math.min(maxP, Math.min(currentEnd, v)));
                          setStartPage(v);
                        }}
                        disabled={!parsedDoc || parsedDoc.isTextFile} 
                        className="w-full px-4 py-3 bg-slate-900/50 border border-slate-800 rounded focus:border-[var(--hot)] focus:outline-none text-lg font-mono text-white caret-[var(--hot)] disabled:opacity-50 disabled:cursor-not-allowed" 
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">End Page</label>
                      <input 
                        type="text" 
                        inputMode="numeric"
                        value={(!parsedDoc || parsedDoc.isTextFile) ? 'None' : endPage} 
                        onChange={(e) => setEndPage(e.target.value.replace(/[^0-9-]/g, ''))} 
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            let v = parseInt(String(endPage), 10);
                            if (isNaN(v)) v = 1;
                            const maxP = parsedDoc ? parsedDoc.pages.length : 1;
                            let currentStart = parseInt(String(startPage), 10) || 1;
                            v = Math.max(1, Math.min(maxP, Math.max(currentStart, v)));
                            setEndPage(v);
                            e.currentTarget.blur();
                          }
                        }}
                        onBlur={() => {
                          let v = parseInt(String(endPage), 10);
                          if (isNaN(v)) v = 1;
                          const maxP = parsedDoc ? parsedDoc.pages.length : 1;
                          let currentStart = parseInt(String(startPage), 10) || 1;
                          v = Math.max(1, Math.min(maxP, Math.max(currentStart, v)));
                          setEndPage(v);
                        }}
                        disabled={!parsedDoc || parsedDoc.isTextFile} 
                        className="w-full px-4 py-3 bg-slate-900/50 border border-slate-800 rounded focus:border-[var(--hot)] focus:outline-none text-lg font-mono text-white caret-[var(--hot)] disabled:opacity-50 disabled:cursor-not-allowed" 
                      />
                    </div>
                  </div>
                </section>
              </div>
            )}

            {activeMode === 'random-sentences' && (
              <div className="space-y-10">
                <div className="flex flex-col items-start w-full">
                  <section className="shrink-0">
                    <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-4">1. Choose your key rows</h2>
                    <div className="grid sm:grid-cols-3 gap-4">
                      {ROW_LABELS.map((r) => {
                        const active = rows.includes(r.key);
                        return (
                          <div key={r.key} className="text-left p-6 transition-all rounded flex flex-col items-start gap-4">
                            <div className={`transition-all duration-300 ${active ? 'text-[var(--hot)] drop-shadow-[0_0_10px_var(--color-hot-soft)]' : 'text-slate-400'}`}>
                              <div className="flex items-center mb-3">
                                <span className="font-semibold tracking-wide">{r.label}</span>
                              </div>
                              <code className={`text-[10px] tracking-widest transition-opacity duration-300 ${active ? 'opacity-100' : 'opacity-70'}`}>{r.keys}</code>
                            </div>
                            <button
                              onClick={() => !enableCustom && toggleRow(r.key)}
                              className={`w-14 h-7${enableCustom ? ' opacity-50 cursor-not-allowed' : ''}  rounded-full relative transition-all duration-300 flex-shrink-0 bg-slate-800 shadow-[inset_0_2px_4px_rgba(0,0,0,0.3)] border border-slate-700/50`}
                            >
                              <div
                                className={`w-5 h-5 rounded-full bg-white absolute top-1 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                                  active ? 'translate-x-[30px]' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="shrink-0 mt-8">
                    <div className="flex flex-col md:flex-row gap-8 w-full border border-slate-800 rounded p-6 bg-slate-900/50">
                      
                      <div className="flex-1 flex flex-col gap-4">
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="checkbox" 
                            checked={enableCustom} 
                            onChange={e => {
                              setEnableCustom(e.target.checked);
                              if (e.target.checked) setRows([]);
                            }}
                            className="w-5 h-5 rounded border-slate-700 bg-slate-800 text-[var(--hot)] focus:ring-[var(--hot)] focus:ring-offset-slate-900"
                          />
                          <span className="text-sm font-mono tracking-widest text-slate-300 group-hover:text-white transition-colors">CUSTOM LETTERS</span>
                        </label>
                        <div className={`transition-all duration-300 ${enableCustom ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
                          <input
                            type="text"
                            placeholder="e.g. h t a d a f c a c"
                            value={customLetters}
                            onChange={e => handleCustomLettersChange(e.target.value)}
                            disabled={!enableCustom}
                            className="w-full bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                          <p className="text-[10px] text-slate-500 font-mono tracking-widest mt-2 uppercase">Type letters separated by spaces. Disables row selection.</p>
                        </div>
                      </div>

                      <div className="w-px bg-slate-800 hidden md:block"></div>

                      <div className="flex-1 flex flex-col gap-4">
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="checkbox" 
                            checked={enableExtra} 
                            onChange={e => setEnableExtra(e.target.checked)}
                            className="w-5 h-5 rounded border-slate-700 bg-slate-800 text-[var(--hot)] focus:ring-[var(--hot)] focus:ring-offset-slate-900"
                          />
                          <span className="text-sm font-mono tracking-widest text-slate-300 group-hover:text-white transition-colors">EXTRA AFFIXES</span>
                        </label>
                        <div className={`flex gap-2 transition-all duration-300 ${enableExtra ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
                          <input
                            type="text"
                            placeholder="Initial (e.g. un)"
                            value={extraInitial}
                            onChange={e => setExtraInitial(e.target.value)}
                            disabled={!enableExtra}
                            className="w-1/3 min-w-0 bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                          <input
                            type="text"
                            placeholder="Middle (e.g. ly)"
                            value={extraMiddle}
                            onChange={e => setExtraMiddle(e.target.value)}
                            disabled={!enableExtra}
                            className="w-1/3 min-w-0 bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                          <input
                            type="text"
                            placeholder="Final (e.g. ing)"
                            value={extraFinal}
                            onChange={e => setExtraFinal(e.target.value)}
                            disabled={!enableExtra}
                            className="w-1/3 min-w-0 bg-slate-800 border border-slate-700 p-3 rounded text-white font-mono text-sm focus:outline-none focus:border-[var(--hot)] transition-colors"
                          />
                        </div>
                        <p className={`text-[10px] text-slate-500 font-mono tracking-widest uppercase transition-opacity ${enableExtra ? 'opacity-100' : 'opacity-30'}`}>Forces words to match these patterns.</p>
                      </div>
                    </div>
                  </section>
                </div>
                <section>
                  <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-4">2. Sentence Configuration</h2>
                  <div className="space-y-6">
                    <div className="grid sm:grid-cols-2 gap-[clamp(0.5rem,1.5vh,1.5rem)]">
                      <div>
                        <label className="text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-2 block">Gemini API Key (Optional)</label>
                        <input type="password" value={apiKey} onChange={(e) => handleApiKeyChange(e.target.value)} placeholder="AIzaSy..." className="w-full px-4 py-3 bg-slate-900/50 border border-[var(--hot)] rounded focus:outline-none focus:ring-1 focus:ring-[var(--hot)] text-lg font-mono text-white caret-[var(--hot)] transition-colors" />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-slate-500 uppercase tracking-widest mb-2 block">Topic / Theme (Requires Key)</label>
                        <input type="text" value={sentenceTheme} onChange={(e) => setSentenceTheme(e.target.value)} disabled={!apiKey} placeholder={apiKey ? "e.g., rick and morty" : ""} className="w-full px-4 py-3 bg-slate-900/50 border border-[var(--hot)] rounded focus:outline-none focus:ring-1 focus:ring-[var(--hot)] text-lg font-mono text-white caret-[var(--hot)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors" />
                      </div>
                    </div>
                  </div>
                </section>
                <section>
                  <h2 className="text-sm font-mono text-slate-500 uppercase tracking-widest mb-6">3. Set letter length</h2>
                  <div className="flex items-center gap-10">
                    {/* Min Letters Spinner */}
                    {renderSpinner('Min', minLen, 
                      () => setMinLen(v => { const c = parseInt(String(v), 10) || 2; const m = parseInt(String(maxLen), 10) || 45; return Math.min(45, Math.min(m, c + 1)); }),
                      () => setMinLen(v => { const c = parseInt(String(v), 10) || 2; return Math.max(2, c - 1); })
                    )}

                    <div className="w-px h-20 bg-slate-800 self-center" />

                    {/* Max Letters Spinner */}
                    {renderSpinner('Max', maxLen, 
                      () => setMaxLen(v => { const c = parseInt(String(v), 10) || 15; return Math.min(45, c + 1); }),
                      () => setMaxLen(v => { const c = parseInt(String(v), 10) || 15; const min = parseInt(String(minLen), 10) || 2; return Math.max(min, c - 1); })
                    )}
                  </div>
                </section>
              </div>
            )}

            {activeMode === 'versus' && (
              <div className="pt-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl mx-auto">
                  <button
                    onClick={onOpenCasual}
                    className="group relative p-7 border border-slate-800 rounded-xl bg-slate-900/40 hover:bg-slate-800/50 hover:border-[var(--hot)] transition-all duration-300 text-left overflow-hidden flex flex-col justify-between cursor-pointer"
                  >
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 group-hover:scale-110 transition-all duration-500">
                      <svg viewBox="0 0 24 24" className="w-24 h-24 text-[var(--hot)]" fill="currentColor"><path d="M12 2L2 22h20L12 2zm0 6l5.5 11h-11L12 8z"/></svg>
                    </div>
                    <div className="relative z-10">
                      <span className="inline-block mb-3 px-2.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-widest border border-slate-700 text-slate-400">
                        Lobbies
                      </span>
                      <h3 className="font-display text-2xl tracking-widest text-[var(--hot)] uppercase mb-2">Casual</h3>
                      <p className="font-mono text-xs text-slate-400 leading-relaxed">Create public or private lobbies to race friends and strangers in a relaxed environment.</p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (!user) {
                        onOpenAuth();
                      } else {
                        onOpenRanked();
                      }
                    }}
                    className="ranked-entry-card group relative p-7 rounded-xl text-left overflow-hidden flex flex-col justify-between cursor-pointer"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute top-0 left-0 right-0 h-[2px] exclude-theme"
                      style={{
                        background: 'linear-gradient(90deg, #22d3ee, #f5c451, #ff3b5c)',
                      }}
                    />
                    <div className="absolute -top-2 -right-2 p-4 opacity-15 group-hover:opacity-30 group-hover:scale-110 transition-all duration-500">
                      <svg viewBox="0 0 24 24" className="w-28 h-28 exclude-theme" fill="#f5c451">
                        <path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l7.1-1.01L12 2z" />
                      </svg>
                    </div>
                    <div className="relative z-10">
                      <span
                        className="inline-flex items-center gap-1.5 mb-3 px-2.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-widest font-bold exclude-theme"
                        style={{
                          background: 'rgba(245, 196, 81, 0.16)',
                          border: '1px solid rgba(245, 196, 81, 0.5)',
                          color: '#ffe08a',
                          textShadow: 'none',
                        }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#f5c451] animate-pulse" />
                        Competitive · ELO
                      </span>
                      <h3
                        className="font-display text-3xl tracking-widest uppercase mb-2 ranked-gold-text exclude-theme"
                        style={{ textShadow: 'none' }}
                      >
                        Ranked
                      </h3>
                      <p
                        className="font-mono text-xs leading-relaxed exclude-theme"
                        style={{ color: '#cbd5e1', textShadow: 'none' }}
                      >
                        Enter the Championship Arena. Draft 3 champions, out-type rivals, unleash abilities, and climb the ELO ladder.
                      </p>
                      <div
                        className="mt-4 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest font-bold exclude-theme"
                        style={{ color: '#f5c451', textShadow: 'none' }}
                      >
                        Enter Arena <span className="transition-transform group-hover:translate-x-1">&rarr;</span>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={onOpenRankedTest}
                    className="group relative p-7 border border-slate-800 rounded-xl bg-slate-900/40 hover:bg-slate-800/50 hover:border-cyan-400/70 transition-all duration-300 text-left overflow-hidden flex flex-col justify-between cursor-pointer"
                  >
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 group-hover:scale-110 transition-all duration-500">
                      <svg viewBox="0 0 24 24" className="w-24 h-24 text-cyan-400" fill="currentColor"><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09c-.658.003-1.25.396-1.51 1z"/></svg>
                    </div>
                    <div className="relative z-10">
                      <span className="inline-block mb-3 px-2.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-widest border border-cyan-500/40 text-cyan-300 bg-cyan-500/10">
                        Practice · Lab
                      </span>
                      <h3 className="font-display text-2xl tracking-widest text-cyan-300 uppercase mb-2">Ranked Sandbox</h3>
                      <p className="font-mono text-xs text-slate-400 leading-relaxed">Test every champion, trigger abilities on demand, control AI speeds, and preview both POVs.</p>
                    </div>
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>
          {['words', 'file', 'random-sentences'].includes(activeMode || '') && (
            <div className="sticky top-20 self-start flex flex-col items-center gap-4">
              {activeMode === 'words' && renderDurationSelector(2, durationWords, setDurationWords, showCustomWords, setShowCustomWords, durWords, limitModeWords, setLimitModeWords, wordLimitWords, setWordLimitWords)}
              {activeMode === 'file' && renderDurationSelector(3, durationFile, setDurationFile, showCustomFile, setShowCustomFile, durFile)}
              {activeMode === 'random-sentences' && renderDurationSelector(2, durationSentences, setDurationSentences, showCustomSentences, setShowCustomSentences, durSentences, limitModeSentences, setLimitModeSentences, wordLimitSentences, setWordLimitSentences)}
              
              {/* Start Typing — mirrors PortalButton exactly */}
              <div className={`flex flex-col items-center gap-6 relative group ${(activeMode === 'file' && (!parsedDoc || isParsing)) || (activeMode === 'random-sentences' && isLoadingQuotes) ? 'opacity-50 pointer-events-none' : ''}`} style={{ perspective: '1500px' }}>
                <button
                  onClick={activeMode === 'words' ? handleStart : activeMode === 'file' ? handleStartFile : handleStartRandomSentences}
                  onMouseMove={(e) => {
                    const stage = e.currentTarget;
                    const rect = stage.getBoundingClientRect();
                    const cx = rect.left + rect.width / 2;
                    const cy = rect.top + rect.height / 2;
                    const dx = e.clientX - cx;
                    const dy = e.clientY - cy;
                    const mx = Math.max(-1, Math.min(1, dx / (rect.width / 2)));
                    const my = Math.max(-1, Math.min(1, dy / (rect.height / 2)));
                    const dist = Math.min(1, Math.hypot(dx, dy) / (rect.width / 2));
                    const angle = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
                    stage.style.setProperty('--mx', mx.toFixed(3));
                    stage.style.setProperty('--my', my.toFixed(3));
                    stage.style.setProperty('--dist', dist.toFixed(3));
                    stage.style.setProperty('--angle', angle.toFixed(1));
                    const radar = stage.querySelector('#radar');
                    if (radar) {
                      radar.querySelectorAll('i').forEach((t) => {
                        const tAngle = parseFloat(t.getAttribute('data-angle') || '0');
                        let diff = Math.abs(angle - tAngle) % 360;
                        diff = diff > 180 ? 360 - diff : diff;
                        t.classList.toggle('lit', diff < 10);
                        t.classList.toggle('near', diff >= 10 && diff < 28);
                      });
                    }
                  }}
                  onMouseLeave={(e) => {
                    const stage = e.currentTarget;
                    stage.classList.add('leaving');
                    stage.style.setProperty('--mx', '0');
                    stage.style.setProperty('--my', '0');
                    stage.style.setProperty('--dist', '0');
                    const radar = stage.querySelector('#radar');
                    if (radar) radar.querySelectorAll('i').forEach((t) => { t.classList.remove('lit'); t.classList.remove('near'); });
                    setTimeout(() => stage.classList.remove('leaving'), 650);
                  }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className={
                    borderStyle === 'b16'
                      ? `portal-stage relative inline-flex flex-col w-[clamp(7rem,10vw,12rem)] h-[clamp(7rem,10vw,12rem)] items-center justify-center rounded-2xl border-2 border-[var(--hot)] bg-[var(--key-cap)] font-semibold tracking-wide text-[var(--key-text)] key-gradient transform-gpu transition-all duration-150 ease-out z-10 key-3d hover:translate-y-3 hover:key-3d-pressed active:translate-y-4 active:scale-[0.98]`
                      : `portal-stage w-[clamp(7rem,10vw,12rem)] h-[clamp(7rem,10vw,12rem)] rounded-full flex items-center justify-center transition-all duration-700 ease-in-out ${borderStyle === 'b0' ? 'group-hover:-translate-y-[10%] group-hover:[transform:rotateX(75deg)] border' : ''} group-hover:border-transparent group-hover:bg-transparent group-hover:shadow-none relative z-10 ${borderStyle === 'b0' ? 'border-[var(--hot)] ' : ''}bg-[var(--hot)]/10 shadow-[0_0_40px_var(--color-hot-soft)] text-[var(--hot)]`
                  }
                >
                  {/* Play icon */}
                  <div className="flex flex-col items-center justify-center leading-none">
                    <svg viewBox="0 0 24 24" className="w-[clamp(2.8rem,5vw,6rem)]" fill="currentColor">
                      <polygon points="5,3 19,12 5,21" />
                    </svg>
                  </div>
                  <PortalBorderOverlay borderStyle={borderStyle} />
                </button>

                {/* Floating label — same pattern as PortalButton */}
                <span className={`absolute left-1/2 -translate-x-1/2 text-xl sm:text-2xl font-display uppercase tracking-widest text-[var(--hot)] whitespace-nowrap opacity-0 transition-all duration-700 ease-out pointer-events-none z-50 drop-shadow-[0_0_15px_var(--color-hot-soft)] ${
                  borderStyle === 'b0'
                    ? 'top-0 translate-y-4 group-hover:-translate-y-4'
                    : '-bottom-10 -translate-y-4 group-hover:translate-y-8'
                } group-hover:opacity-100`}>
                  {activeMode === 'random-sentences' && isLoadingQuotes ? 'Loading...' : 'Start'}
                </span>
              </div>

              {/* Error Messages Below Start Button */}
              <div className="mt-6 flex flex-col items-center justify-center min-h-[24px]">
                {activeMode === 'words' && error && <div className="text-[var(--hot)] text-sm font-mono tracking-widest text-center animate-in fade-in duration-300">{error}</div>}
                {activeMode === 'file' && fileError && <div className="text-[var(--hot)] text-sm font-mono tracking-widest text-center animate-in fade-in duration-300">{fileError}</div>}
                {activeMode === 'random-sentences' && quoteError && <div className="text-[var(--hot)] text-sm font-mono tracking-widest text-center animate-in fade-in duration-300">{quoteError}</div>}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}