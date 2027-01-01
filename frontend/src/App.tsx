import { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

import SetupScreen, { type GameConfig } from '@/components/SetupScreen';
import GameScreen, { type TypedWord, type GameTelemetry } from '@/components/GameScreen';
import ResultsScreen from '@/components/ResultsScreen';
import LibraryScreen from '@/components/LibraryScreen';
import AuthModal from '@/components/AuthModal';
import LeaderboardModal from '@/components/LeaderboardModal';
import FontModal from '@/components/FontModal';
import BorderModal from '@/components/BorderModal';
import ConfigureModal from '@/components/ConfigureModal';
import FullThemeModal from '@/components/FullThemeModal';
import ThemeBackdrop from '@/components/ThemeBackdrop';
import { useAuth } from '@/contexts/AuthContext';
import { initializeActiveFont } from '@/lib/fonts';
import { getLayoutConfig } from '@/lib/layoutConfig';
import { loadDictionary } from '@/lib/words';
import LobbyScreen from '@/components/LobbyScreen';
import MultiplayerGame from '@/components/MultiplayerGame';
import VirtualKeyboardConnector from '@/components/VirtualKeyboardConnector';
import RankedMode from './components/RankedMode';
import RankedSandbox from './components/RankedSandbox';
import VersusModeSetup from '@/components/VersusModeSetup';

type Screen = 'setup' | 'game' | 'results' | 'library' | 'lobby' | 'multiplayerGame' | 'casual' | 'ranked' | 'configure' | 'ranked_test';

function App() {
  const { user, loading } = useAuth();
  const historyIdxRef = useRef<number>(
    typeof window !== 'undefined' && window.history.state?.idx !== undefined
      ? window.history.state.idx
      : 0
  );

  const [screen, setScreenState] = useState<Screen>(() => {
    if (typeof window !== 'undefined' && window.history.state?.screen) {
      return window.history.state.screen as Screen;
    }
    return 'setup';
  });
  const screenRef = useRef<Screen>(screen);
  const setScreen = (newScreen: Screen) => {
    screenRef.current = newScreen;
    setScreenState(newScreen);
  };

  const [activeMode, setActiveModeState] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.history.state?.activeMode) {
      return window.history.state.activeMode as string;
    }
    return null;
  });
  const activeModeRef = useRef<string | null>(activeMode);
  const setActiveMode = (newMode: string | null) => {
    activeModeRef.current = newMode;
    setActiveModeState(newMode);
  };

  const closeAllModals = () => {
    setIsAuthOpen(false);
    setIsLeaderboardOpen(false);
    setIsFontModalOpen(false);
    setIsBorderModalOpen(false);
    setIsThemeModalOpen(false);
  };

  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const stateIdx = e.state?.idx ?? 0;
      if (stateIdx > historyIdxRef.current) {
        // Forward navigation detected! Prevent it.
        window.history.back();
        return;
      }

      historyIdxRef.current = stateIdx;
      closeAllModals();

      // Any back navigation returns directly to the mode selection home page screen
      window.history.replaceState({ screen: 'setup', activeMode: null, idx: stateIdx }, '');
      setActiveMode(null);
      setScreen('setup');
    };

    window.addEventListener('popstate', handlePopState);
    if (!window.history.state || window.history.state.idx === undefined) {
      window.history.replaceState({ screen: 'setup', activeMode: null, idx: 0 }, '');
      historyIdxRef.current = 0;
    } else if ((screenRef.current !== 'setup' || activeModeRef.current !== null) && historyIdxRef.current === 0) {
      window.history.replaceState({ screen: 'setup', activeMode: null, idx: 0 }, '');
      window.history.pushState({ screen: screenRef.current, activeMode: activeModeRef.current, idx: 1 }, '');
      historyIdxRef.current = 1;
    }
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleHome = () => {
    closeAllModals();
    if (screenRef.current === 'setup' && activeModeRef.current === null) {
      return;
    }
    setActiveMode(null);
    setScreen('setup');
    if (historyIdxRef.current > 0) {
      window.history.back();
    } else {
      window.history.replaceState({ screen: 'setup', activeMode: null, idx: 0 }, '');
    }
  };

  const navigateMode = (newMode: string | null) => {
    if (newMode === null) {
      handleHome();
      return;
    }
    if (newMode !== activeModeRef.current || screenRef.current !== 'setup') {
      const wasAtHome = screenRef.current === 'setup' && activeModeRef.current === null;
      if (wasAtHome || historyIdxRef.current === 0) {
        if (historyIdxRef.current === 0) {
          window.history.replaceState({ screen: 'setup', activeMode: null, idx: 0 }, '');
        }
        const nextIdx = historyIdxRef.current + 1;
        window.history.pushState({ screen: 'setup', activeMode: newMode, idx: nextIdx }, '');
        historyIdxRef.current = nextIdx;
      } else {
        window.history.replaceState({ screen: 'setup', activeMode: newMode, idx: historyIdxRef.current }, '');
      }
      setActiveMode(newMode);
      setScreen('setup');
    }
  };

  const navigate = (newScreen: Screen) => {
    if (newScreen === 'setup') {
      handleHome();
      return;
    }
    if (newScreen !== screenRef.current) {
      const wasAtHome = screenRef.current === 'setup' && activeModeRef.current === null;
      if (wasAtHome || historyIdxRef.current === 0) {
        if (historyIdxRef.current === 0) {
          window.history.replaceState({ screen: 'setup', activeMode: null, idx: 0 }, '');
        }
        const nextIdx = historyIdxRef.current + 1;
        window.history.pushState({ screen: newScreen, activeMode: null, idx: nextIdx }, '');
        historyIdxRef.current = nextIdx;
      } else {
        window.history.replaceState({ screen: newScreen, activeMode: null, idx: historyIdxRef.current }, '');
      }

      const prevScreen = screenRef.current;
      setActiveMode(null);
      if (document.startViewTransition && (newScreen === 'game' || prevScreen === 'game')) {
        document.startViewTransition(() => {
          flushSync(() => setScreen(newScreen));
        });
      } else {
        setScreen(newScreen);
      }
    }
  };
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [lobbyCode, setLobbyCode] = useState<string | null>(null);
  const [typed, setTyped] = useState<TypedWord[]>([]);
  const [finalTime, setFinalTime] = useState<number | undefined>(undefined);
  const [finalCia, setFinalCia] = useState<{c: number, i: number, a: number} | undefined>(undefined);
  const [finalTelemetry, setFinalTelemetry] = useState<GameTelemetry | undefined>(undefined);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isFontModalOpen, setIsFontModalOpen] = useState<boolean>(false);
  const [isBorderModalOpen, setIsBorderModalOpen] = useState<boolean>(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [dictReady, setDictReady] = useState<boolean>(false);

  // Load the full word dictionary (thousands of real words) before any
  // round can start. Falls back silently to a small built-in list if the
  // network request fails, so the app never gets stuck.
  useEffect(() => {
    loadDictionary().finally(() => setDictReady(true));
  }, []);

  const [useVirtualKeyboard, setUseVirtualKeyboard] = useState<boolean>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('velocitype_ai_webcam') === 'true';
    return false;
  });

  useEffect(() => {
    const handleStorage = () => {
      setUseVirtualKeyboard(localStorage.getItem('velocitype_ai_webcam') === 'true');
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('ai_webcam_toggled', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('ai_webcam_toggled', handleStorage);
    };
  }, []);

  // Reapply whatever font (Google or uploaded) and text color the person
  // last chose. This runs once on app load, before the sign-in screen or
  // any game screen renders, so preferences are already active by the
  // time sign-in happens — not reset by it.
  useEffect(() => {
    
    const applyGlow = () => {
      const config = getLayoutConfig();
      const blur = config.textGlow || 0;
      document.documentElement.style.setProperty('--text-glow-blur', `${blur}px`);
      document.documentElement.style.setProperty(
        '--text-glow-shadow',
        blur > 0 ? `0 0 ${blur}px var(--hot)` : 'none'
      );
      document.documentElement.style.setProperty('--bg-glow-opacity', `${(config.bgGlow ?? 10) / 100}`);
    };
    
    applyGlow();
    window.addEventListener('layoutConfigChanged', applyGlow);
    window.addEventListener('storage', applyGlow);
    return () => {
      window.removeEventListener('layoutConfigChanged', applyGlow);
      window.removeEventListener('storage', applyGlow);
    };
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        handleHome();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const openAuth = (mode: 'login' | 'signup' = 'signup') => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  };

  const handleStart = (cfg: GameConfig) => {
    setConfig(cfg);
    setTyped([]);
    setFinalTelemetry(undefined);
    navigate('game');
  };

  const handleFinish = (
    results: TypedWord[],
    finalTimeElapsed?: number,
    cia?: {c: number, i: number, a: number},
    telemetry?: GameTelemetry
  ) => {
    setTyped(results);
    setFinalTime(finalTimeElapsed);
    setFinalCia(cia);
    setFinalTelemetry(telemetry);
    navigate('results');
  };

  const handlePlayAgain = () => {
    setTyped([]);
    setFinalTelemetry(undefined);
    navigate('game');
  };

  const [fontLoaded, setFontLoaded] = useState(false);

  useEffect(() => {
    document.fonts.ready.then(() => {
      setFontLoaded(true);
    });
  }, []);

  if (loading || !dictReady || !fontLoaded) {
    return (
      <div className="font-sans antialiased text-slate-100 bg-background min-h-[100dvh] flex flex-col items-center justify-center gap-4 opacity-0 animate-[fadeIn_0.5s_ease-in-out_0.2s_forwards]">
        {/* We keep it blank/invisible for the first 200ms to prevent any FOUC, then softly fade in if it takes longer */}
      </div>
    );
  }

  return (
    <div className="font-sans antialiased text-slate-100 bg-transparent h-[100dvh] w-full overflow-y-auto overflow-x-hidden relative">
      {screen !== 'ranked' && screen !== 'ranked_test' && <ThemeBackdrop />}
      <div className="relative z-10 h-full w-full">
      {screen === 'casual' && (
        <div className="min-h-screen bg-transparent text-slate-100 flex flex-col items-center p-8">
          <header className="w-full flex flex-col items-center justify-center mb-12">
            <h1 className="text-7xl font-display tracking-widest text-white uppercase cursor-pointer" onClick={handleHome}>Veloci<span className="text-[var(--hot)]">type</span></h1>
            <h2 className="text-xl font-mono text-[var(--hot)] uppercase tracking-widest mt-4">Casual Multiplayer</h2>
          </header>
          <div className="w-full max-w-2xl relative">
            <button 
              onClick={handleHome} 
              className="absolute -top-12 left-0 text-[var(--hot)] hover:text-white font-mono text-sm tracking-widest uppercase transition-colors"
            >
              &larr; Back
            </button>
            <VersusModeSetup onLobbyJoined={(code) => {
              setLobbyCode(code);
              navigate('lobby');
            }} />
          </div>
        </div>
      )}

      
      {screen === 'ranked_test' && (
        <RankedSandbox onBack={handleHome} />
      )}

      {screen === 'ranked' && (
        <RankedMode onBack={handleHome} onOpenAuth={() => openAuth('login')} />
      )}

      {screen === 'setup' && (
        <SetupScreen
          activeMode={activeMode}
          onSelectMode={navigateMode}
          onStart={handleStart}
          onOpenLibrary={() => navigate('library')}
          onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
          onOpenAuth={() => openAuth('login')}
          onOpenFont={() => setIsFontModalOpen(true)}
          onOpenTheme={() => setIsThemeModalOpen(true)}
          onOpenBorder={() => setIsBorderModalOpen(true)}
          onOpenConfigure={() => navigate('configure')}
          onOpenCasual={() => navigate('casual')}
          onOpenRanked={() => navigate('ranked')}
          onOpenRankedTest={() => navigate('ranked_test')}
          onLobbyJoined={(code) => {
            setLobbyCode(code);
            navigate('lobby');
          }}
        />
      )}

      {screen === 'lobby' && lobbyCode && (
        <LobbyScreen 
          lobbyCode={lobbyCode}
          onLeave={() => { setLobbyCode(null); handleHome(); }}
          onGameStart={(cfg) => { setConfig(cfg); navigate('multiplayerGame'); }}
        />
      )}

      {screen === 'multiplayerGame' && lobbyCode && config && (
        <MultiplayerGame 
          lobbyCode={lobbyCode}
          config={config}
          onLeave={() => { setLobbyCode(null); handleHome(); }}
        />
      )}
      {screen === 'game' && config && (
        <div className="h-full w-full">
          <GameScreen
            config={config}
            onFinish={(results, t, cia, telemetry) => handleFinish(results, t, cia, telemetry)}
            onQuit={handleHome}
          />
        </div>
      )}
      {screen === 'results' && config && (
        <div className="h-full w-full">
          <ResultsScreen
            typed={typed}
            duration={finalTime !== undefined ? finalTime : config.duration}
            rows={config.rows}
            cia={finalCia}
            mode={(config as any).mode}
            rawWpm={finalTelemetry?.rawWpm}
            consistency={finalTelemetry?.consistency}
            timeline={finalTelemetry?.timeline}
            onPlayAgain={handlePlayAgain}
            onHome={handleHome}
          />
        </div>
      )}
      {screen === 'library' && (
        <LibraryScreen onBack={handleHome} onOpenAuth={() => openAuth('signup')} />
      )}

      {/* Global Modals */}
      <AuthModal
        isOpen={isAuthOpen}
        initialMode={authMode}
        onClose={() => setIsAuthOpen(false)}
      />
      <LeaderboardModal isOpen={isLeaderboardOpen} onClose={() => setIsLeaderboardOpen(false)} />
      <FontModal isOpen={isFontModalOpen} onClose={() => setIsFontModalOpen(false)} />
      <BorderModal isOpen={isBorderModalOpen} onClose={() => setIsBorderModalOpen(false)} />
      <FullThemeModal isOpen={isThemeModalOpen} onClose={() => setIsThemeModalOpen(false)} />
      {screen === 'configure' && <ConfigureModal />}
      {useVirtualKeyboard && <VirtualKeyboardConnector />}
      </div>
    </div>
  );
}

export default App;