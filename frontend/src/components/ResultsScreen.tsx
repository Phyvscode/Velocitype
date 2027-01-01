import React, { useEffect, useState, useRef } from 'react';

import type { TypedWord } from './GameScreen';
import { fetchMeaning, meaningToText, type MeaningResult } from '@/lib/dictionary';
import { api, type TimelinePoint, type TestHistoryEntry } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import type { RowKey } from '@/lib/words';

interface Props {
  typed: TypedWord[];
  duration: number;
  rows?: RowKey[];
  cia?: {c: number, i: number, a: number};
  mode?: string;
  rawWpm?: number;
  consistency?: number;
  timeline?: TimelinePoint[];
  onPlayAgain: () => void;
  onHome: () => void;
}

interface WordState {
  meanings: MeaningResult[] | null;
  loading: boolean;
  error: string;
  saved: boolean;
  saving: boolean;
}

export default function ResultsScreen({ typed, duration, rows, cia, mode, rawWpm, consistency, timeline, onPlayAgain, onHome }: Props) {
  const { user, refreshUser } = useAuth();
  const [selected, setSelected] = useState<string | null>(null);
  const [states, setStates] = useState<Record<string, WordState>>({});
  const resultSavedRef = useRef<boolean>(false);

  const correctCount = typed.filter((t) => t.correct).length;
  const accuracy = typed.length > 0 ? Math.round((correctCount / typed.length) * 100) : 0;
  // WPM formula = (correct characters / 5) / minutes
  const correctChars = typed.filter((t) => t.correct).reduce((sum, t) => sum + t.word.length, 0);
  const minutes = duration > 0 ? duration / 60 : 1;
  const wpm = minutes > 0 ? Math.round(correctChars / 5 / minutes) : 0;
  const uniqueWords = Array.from(new Set(typed.map((t) => t.word)));

  useEffect(() => {
    if (typeof window !== 'undefined' && wpm > 0) {
      const stored = localStorage.getItem('velocitype_highest_wpm');
      const highest = stored ? parseInt(stored, 10) : 0;
      if (wpm > highest) {
        localStorage.setItem('velocitype_highest_wpm', wpm.toString());
      }
    }
  }, [wpm]);

  // Save result to MongoDB backend via Node.js API (or localStorage for guests)
  useEffect(() => {
    if (!resultSavedRef.current && duration > 0) {
      resultSavedRef.current = true;
      const safeDuration = Math.max(1, Math.round(duration));
      const cleanMode = mode || 'words';
      const typedPayload = typed.map((t) => ({ word: t.word, correct: t.correct }));

      if (user) {
        api
          .saveResult({
            wpm,
            rawWpm,
            accuracy,
            consistency,
            correctCount,
            totalWords: typed.length,
            correctChars,
            duration: safeDuration,
            mode: cleanMode,
            rows,
            cia,
            typed: typedPayload,
            timeline,
          })
          .then(() => refreshUser())
          .catch((err) => console.error('Failed to auto-save test result to backend:', err));
      } else if (typeof window !== 'undefined') {
        try {
          const key = 'velocitype_guest_history';
          const existing: TestHistoryEntry[] = JSON.parse(localStorage.getItem(key) || '[]');
          const entry: TestHistoryEntry = {
            _id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            wpm,
            rawWpm,
            accuracy,
            consistency,
            correctCount,
            totalWords: typed.length,
            duration: safeDuration,
            mode: cleanMode,
            rows,
            cia,
            timeline,
            typedWords: typedPayload.slice(0, 500),
            createdAt: new Date().toISOString(),
          };
          const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // ignore localStorage quota errors
        }
      }
    }
  }, [user, wpm, rawWpm, accuracy, consistency, correctCount, correctChars, typed, duration, mode, rows, cia, timeline, refreshUser]);

  const ensureState = (word: string): WordState => {
    if (states[word]) return states[word];
    return { meanings: null, loading: false, error: '', saved: false, saving: false };
  };

  const loadMeaning = async (word: string) => {
    if (states[word]?.meanings || states[word]?.loading) return;
    setStates((prev) => ({ ...prev, [word]: { ...ensureState(word), loading: true } }));
    const result = await fetchMeaning(word);
    setStates((prev) => ({
      ...prev,
      [word]: {
        ...ensureState(word),
        loading: false,
        meanings: result,
        error: result ? '' : 'No definition found.',
      },
    }));
  };

  const handleSelect = (word: string) => {
    setSelected(word);
    loadMeaning(word);
  };

  const handleSave = async (word: string) => {
    const st = states[word];
    if (st?.saved || st?.saving) return;
    setStates((prev) => ({ ...prev, [word]: { ...ensureState(word), saving: true } }));
    const meaning = meaningToText(st?.meanings ?? null);

    try {
      await api.saveWord(word, meaning);
      setStates((prev) => ({
        ...prev,
        [word]: { ...ensureState(word), saving: false, saved: true },
      }));
      refreshUser();
    } catch (err) {
      console.error('Failed to save word:', err);
      setStates((prev) => ({
        ...prev,
        [word]: { ...ensureState(word), saving: false, saved: false, error: 'Sign in to save words.' },
      }));
    }
  };

  // Auto-load the first word's meaning
  useEffect(() => {
    if (uniqueWords.length > 0) {
      handleSelect(uniqueWords[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedState = selected ? states[selected] : undefined;

  return (
    <div className="h-[100dvh] w-full bg-transparent text-slate-100 p-4 sm:p-8 flex flex-col overflow-hidden">
      <div className="max-w-5xl w-full mx-auto flex-1 min-h-0 flex flex-col">
        {/* Header / stats */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-1">Round complete</h1>
            <p className="text-slate-400">Click any word to see its meaning and save it to your library.</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onPlayAgain}
              className="flex items-center gap-2 px-5 py-2.5 bg-[var(--hot)] text-slate-900 font-semibold hover:opacity-90 transition-opacity"
            >
               Play again
            </button>
            <button
              onClick={onHome}
              className="flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 transition-colors font-medium"
            >
               Home
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-4 mb-4 sm:mb-8 flex-none">
          <StatCard label="Words typed" value={String(typed.length)} />
          <StatCard label="Correct Words" value={String(correctCount)} />
          <StatCard label="Accuracy" value={`${accuracy}%`} />
          <StatCard label="WPM" value={String(wpm)} highlight />
          <StatCard label="Keystrokes" value={cia ? (
            <span className="flex items-center gap-1 font-mono text-sm sm:text-base">
              <span className="text-emerald-400">{cia.c}</span>/
              <span className="text-red-500">{cia.i}</span>/
              <span className="text-amber-400">{cia.a}</span>
            </span>
          ) : "-"} />
        </div>

        <div className="flex-1 min-h-0 grid lg:grid-cols-2 gap-4 lg:gap-6 pb-4">
          {/* Word list */}
          <div className="bg-[var(--panel)] p-4 sm:p-5 border border-[var(--border)] flex flex-col min-h-0">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3 flex-none flex items-center gap-2">
               All words ({typed.length})
            </h2>
            <div className="flex-1 overflow-y-auto pr-1 flex flex-wrap gap-2 content-start custom-scrollbar">
              {typed.map((t, i) => {
                const w = t.word;
                const isSel = selected === w;
                return (
                  <button
                    key={i}
                    onClick={() => handleSelect(w)}
                    style={!isSel && !t.correct ? { color: '#ef4444' } : undefined}
                    className={`px-3 py-1.5 font-mono text-sm transition-all flex items-center gap-1.5 ${
                      isSel
                        ? 'bg-[var(--hot)] text-slate-900'
                        : !t.correct 
                          ? 'bg-[color-mix(in_srgb,#ef4444_16%,var(--panel)_84%)] hover:bg-[color-mix(in_srgb,#ef4444_24%,var(--panel)_76%)] border border-rose-500'
                          : 'bg-[var(--secondary)] hover:bg-[var(--accent)] text-slate-200'
                    }`}
                  >
                    {w}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Meaning panel */}
          <div className="bg-[var(--panel)] p-4 sm:p-6 border border-[var(--border)] flex flex-col min-h-0">
            {selected ? (
              <div className="flex flex-col h-full min-h-0">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-2xl font-bold font-mono capitalize">{selected}</h3>
                  <button
                    onClick={() => handleSave(selected)}
                    disabled={selectedState?.saved || selectedState?.saving}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                      selectedState?.saved
                        ? 'bg-[color-mix(in_srgb,#10b981_18%,var(--panel)_82%)] text-emerald-400 cursor-default'
                        : selectedState?.saving
                        ? 'bg-slate-700 text-slate-400 cursor-wait'
                        : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                    }`}
                  >
                    {selectedState?.saved ? (
                      <> Saved</>
                    ) : selectedState?.saving ? (
                      <> Saving</>
                    ) : (
                      <> Save to library</>
                    )}
                  </button>
                </div>

                {selectedState?.loading ? (
                  <div className="flex items-center gap-2 text-slate-400 flex-none">
                     Looking up definition
                  </div>
                ) : selectedState?.meanings && selectedState.meanings.length > 0 ? (
                  <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                    {selectedState.meanings.map((m, i) => (
                      <div key={i} className="border-l-2 border-[var(--hot)] pl-3">
                        <span className="text-xs uppercase tracking-wide text-[var(--hot)] font-semibold">{m.partOfSpeech}</span>
                        <p className="text-slate-200">{m.definition}</p>
                        {m.example && (
                          <p className="text-slate-400 text-sm italic mt-1">"{m.example}"</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400">{selectedState?.error || 'No definition found.'}</p>
                )}
              </div>
            ) : (
              <p className="text-slate-400">Select a word to view its meaning.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, highlight }: { label: string; value: React.ReactNode; highlight?: boolean }) {
  return (
    <div className="bg-[var(--panel)] p-2 sm:p-4 border border-[var(--border)] text-center flex flex-col justify-center">
      <div className={`text-2xl sm:text-3xl font-bold ${highlight ? 'text-[var(--hot)]' : 'text-slate-100'}`}>{value}</div>
      <div className="text-[10px] sm:text-xs text-slate-400 uppercase tracking-wide mt-1">{label}</div>
    </div>
  );
}