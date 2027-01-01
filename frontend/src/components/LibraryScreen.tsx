import { useEffect, useState } from 'react';
import { api, type SavedWord } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

interface Props {
  onBack: () => void;
  onOpenAuth: () => void;
}

export default function LibraryScreen({ onBack, onOpenAuth }: Props) {
  const { user } = useAuth();
  const [words, setWords] = useState<SavedWord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [query, setQuery] = useState<string>('');

  const load = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api.getSavedWords();
      setWords(data);
    } catch {
      setError('Could not load your library from backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user]);

  const handleDelete = async (id: string) => {
    const prev = words;
    setWords((w) => w.filter((x) => x.id !== id));
    try {
      await api.deleteSavedWord(id);
    } catch {
      setWords(prev);
      setError('Could not delete that word.');
    }
  };

  const filtered = words.filter((w) =>
    w.word.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-transparent text-slate-100 px-4 sm:px-8 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl text-xs font-mono uppercase tracking-widest text-slate-300 hover:text-[var(--hot)] hover:border-[var(--hot)] transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl text-slate-300 font-mono text-[10px] uppercase tracking-widest">
            <svg className="w-3.5 h-3.5 text-[var(--hot)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            {words.length} Saved
          </div>
        </div>

        {/* Title */}
        <div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-widest text-[var(--hot)]">
            Words Library
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Every word you bookmark after a round lands here with its definition.
          </p>
        </div>

        {!user ? (
          <div className="text-center py-14 px-8 rounded-2xl bg-slate-900/55 backdrop-blur-xl border border-[var(--border)] space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl border border-[var(--hot)]/40 bg-[var(--hot)]/10 flex items-center justify-center text-[var(--hot)]">
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
              </svg>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-2xl uppercase tracking-wider text-slate-100">
                Sign in to view your library
              </h3>
              <p className="text-slate-400 font-mono text-xs max-w-md mx-auto leading-relaxed">
                Your saved words are synced to your account so you can review definitions across sessions.
              </p>
            </div>
            <button
              onClick={onOpenAuth}
              className="px-7 py-3 rounded-xl font-mono text-xs uppercase tracking-widest font-bold transition-all hover:opacity-90 cursor-pointer exclude-theme"
              style={{
                backgroundColor: 'var(--hot)',
                color: 'var(--key-text)',
                boxShadow: '0 0 22px var(--hot-soft)',
              }}
            >
              Sign In / Create Account
            </button>
          </div>
        ) : (
          <>
            {/* Search */}
            <div className="relative">
              <svg
                className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your saved words..."
                className="w-full pl-11 pr-4 py-3 rounded-xl bg-slate-900/55 backdrop-blur-xl border border-[var(--border)] focus:border-[var(--hot)] focus:outline-none transition-colors text-slate-100 font-mono text-sm"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400 font-mono text-xs">
                {error}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-16 font-mono text-xs uppercase tracking-widest text-slate-400">
                Loading saved words...
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-16 px-6 rounded-2xl bg-slate-900/55 backdrop-blur-xl border border-[var(--border)] text-slate-400 space-y-2">
                <p className="font-display text-xl uppercase tracking-wider text-slate-200">
                  {words.length === 0 ? 'No saved words yet' : 'No matches found'}
                </p>
                <p className="font-mono text-xs">
                  {words.length === 0
                    ? 'Play a round and bookmark a word on the results screen to start your library.'
                    : 'Try searching for a different keyword.'}
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filtered.map((w) => (
                  <div
                    key={w.id}
                    className="group rounded-2xl bg-slate-900/55 backdrop-blur-xl p-5 border border-[var(--border)] hover:border-[var(--hot)]/60 transition-all flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-bold font-mono capitalize text-[var(--hot)]">
                        {w.word}
                      </h3>
                      <button
                        onClick={() => handleDelete(w.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        aria-label={`Delete ${w.word}`}
                        title="Delete word"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed flex-1">
                      {w.meaning}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
