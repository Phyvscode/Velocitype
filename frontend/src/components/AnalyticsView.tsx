import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { api, type TestHistoryEntry, type TimelinePoint } from '@/lib/api';
import MonkeytypeResultView from './MonkeytypeResultView';

interface Props {
  onOpenAuth: () => void;
  highestLocalWpm: number | null;
}

type ModeFilter = 'all' | 'words' | 'file' | 'random-sentences' | 'multiplayer' | 'ranked';
type SortOption = 'newest' | 'oldest' | 'wpm' | 'accuracy' | 'duration';

const MODE_OPTIONS: Array<{ id: ModeFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'words', label: 'Words' },
  { id: 'file', label: 'File' },
  { id: 'random-sentences', label: 'Sentences' },
  { id: 'multiplayer', label: 'Multiplayer' },
  { id: 'ranked', label: 'Ranked' },
];

const MODE_LABELS: Record<string, string> = {
  words: 'Words',
  file: 'File',
  'random-sentences': 'Sentences',
  multiplayer: 'Multi',
  ranked: 'Ranked',
};

const PAGE_SIZE = 25;
const FETCH_BATCH = 200;
const MAX_PAGES = 10;
const GUEST_STORAGE_KEY = 'velocitype_guest_history';

function readGuestHistory(): TestHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(GUEST_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function MiniSparkline({ timeline }: { timeline?: TimelinePoint[] }) {
  if (!timeline || timeline.length < 2) {
    return (
      <div className="w-20 h-6 flex items-center justify-center font-mono text-[9px] text-slate-500">
        —
      </div>
    );
  }
  const w = 80;
  const h = 24;
  const pad = 2;
  const maxV = Math.max(10, ...timeline.map((p) => p.wpm || 0));
  const minV = Math.min(...timeline.map((p) => p.wpm || 0));
  const span = Math.max(1, maxV - minV);
  const d = timeline
    .map((p, i) => {
      const x = pad + (i / (timeline.length - 1)) * (w - pad * 2);
      const y = pad + (h - pad * 2) * (1 - ((p.wpm || 0) - minV) / span);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const hasErrors = timeline.some((p) => p.errors > 0);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible shrink-0">
      <path d={d} fill="none" stroke="var(--hot)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      {hasErrors &&
        timeline.map((p, i) => {
          if (!p.errors) return null;
          const x = pad + (i / (timeline.length - 1)) * (w - pad * 2);
          return <circle key={i} cx={x} cy={h - 2} r="1.4" fill="var(--theme-error, #ef4444)" />;
        })}
    </svg>
  );
}

export default function AnalyticsView({ onOpenAuth, highestLocalWpm }: Props) {
  const { user, stats, refreshUser } = useAuth();
  const [history, setHistory] = useState<TestHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError('');
    setSelectedGameId(null);

    if (!user) {
      setHistory(readGuestHistory());
      setLoading(false);
      return;
    }

    const loadAllGames = async () => {
      setLoading(true);
      try {
        const all: TestHistoryEntry[] = [];
        for (let p = 1; p <= MAX_PAGES; p++) {
          const batch = await api.getHistory(FETCH_BATCH, p);
          if (cancelled) return;
          if (!Array.isArray(batch) || batch.length === 0) break;
          all.push(...batch);
          if (batch.length < FETCH_BATCH) break;
        }
        if (!cancelled) setHistory(all);
      } catch {
        if (!cancelled) setError('Could not load your typing game history.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadAllGames();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    setPage(1);
  }, [modeFilter, sortBy]);

  const modeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: history.length };
    for (const item of history) {
      const m = item.mode || 'words';
      counts[m] = (counts[m] || 0) + 1;
    }
    return counts;
  }, [history]);

  const filteredAndSorted = useMemo(() => {
    const filtered =
      modeFilter === 'all'
        ? history
        : history.filter((item) => (item.mode || 'words') === modeFilter);

    const copy = [...filtered];
    copy.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'wpm') return (b.wpm || 0) - (a.wpm || 0);
      if (sortBy === 'accuracy') return (b.accuracy || 0) - (a.accuracy || 0);
      return (b.duration || 0) - (a.duration || 0);
    });
    return copy;
  }, [history, modeFilter, sortBy]);

  const personalBestWpm = useMemo(() => {
    const fromHistory = history.reduce((max, h) => Math.max(max, h.wpm || 0), 0);
    return Math.max(fromHistory, stats?.bestWpm || 0, highestLocalWpm || 0);
  }, [history, stats?.bestWpm, highestLocalWpm]);

  const computedStats = useMemo(() => {
    if (history.length === 0) {
      return {
        bestWpm: stats?.bestWpm ?? 0,
        avgWpm: stats?.avgWpm ?? 0,
        avgAccuracy: stats?.avgAccuracy ?? 0,
        totalDuration: stats?.totalDuration ?? 0,
        totalGames: stats?.testCount ?? 0,
      };
    }
    const bestWpm = Math.max(...history.map((h) => h.wpm || 0));
    const avgWpm = Math.round(history.reduce((s, h) => s + (h.wpm || 0), 0) / history.length);
    const avgAccuracy = Math.round(history.reduce((s, h) => s + (h.accuracy || 0), 0) / history.length);
    const totalDuration = history.reduce((s, h) => s + (h.duration || 0), 0);
    return { bestWpm, avgWpm, avgAccuracy, totalDuration, totalGames: history.length };
  }, [history, stats]);

  const handleDeleteGame = async (id: string) => {
    const prev = history;
    const next = history.filter((h) => h._id !== id);
    setHistory(next);

    if (selectedGameId === id) {
      setSelectedGameId(null);
    }

    if (!user) {
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return;
    }

    try {
      await api.deleteResult(id);
      refreshUser();
    } catch {
      setHistory(prev);
      setError('Failed to delete game result.');
    }
  };

  // Guest with no local games yet
  if (!user && history.length === 0 && !loading) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-8 sm:p-10 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl border border-[var(--hot)]/40 bg-[var(--hot)]/10 flex items-center justify-center text-[var(--hot)]">
          <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8M14 7h7v7" />
          </svg>
        </div>
        <div className="space-y-2">
          <h3 className="font-display text-2xl sm:text-3xl uppercase tracking-widest text-slate-100">
            Track Every Game &amp; Graph
          </h3>
          <p className="font-mono text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Sign in to save all your games permanently, click any session to inspect Monkeytype-style WPM, Raw, and Error graphs, and climb the leaderboard.
          </p>
        </div>

        {highestLocalWpm !== null && highestLocalWpm > 0 && (
          <div className="inline-flex items-baseline gap-2 px-5 py-2.5 rounded-xl border border-[var(--border)] bg-slate-950/40 font-mono">
            <span className="text-[10px] uppercase tracking-widest text-slate-400">Local Best</span>
            <span className="text-2xl font-display text-[var(--hot)]">{highestLocalWpm}</span>
            <span className="text-[10px] uppercase tracking-widest text-slate-400">WPM</span>
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-8 py-3.5 rounded-xl font-mono text-xs uppercase tracking-widest font-bold transition-all hover:opacity-90 cursor-pointer exclude-theme"
            style={{
              backgroundColor: 'var(--hot)',
              color: 'var(--key-text)',
              boxShadow: '0 0 24px var(--hot-soft)',
            }}
          >
            Sign In to Sync Statistics
          </button>
        </div>
      </div>
    );
  }

  // Detail view when a game is selected
  if (selectedGameId) {
    const idx = filteredAndSorted.findIndex((g) => g._id === selectedGameId);
    const activeGame = idx >= 0 ? filteredAndSorted[idx] : history.find((g) => g._id === selectedGameId);
    if (activeGame) {
      const safeIdx = idx >= 0 ? idx : 0;
      return (
        <MonkeytypeResultView
          game={activeGame}
          index={safeIdx}
          total={idx >= 0 ? filteredAndSorted.length : history.length}
          personalBestWpm={personalBestWpm}
          onBack={() => setSelectedGameId(null)}
          onPrev={idx > 0 ? () => setSelectedGameId(filteredAndSorted[idx - 1]._id) : undefined}
          onNext={
            idx >= 0 && idx < filteredAndSorted.length - 1
              ? () => setSelectedGameId(filteredAndSorted[idx + 1]._id)
              : undefined
          }
          onDelete={handleDeleteGame}
        />
      );
    }
  }

  // Trend chart (latest 30 matching games in chronological order)
  const trendGames = [...filteredAndSorted]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .slice(-30);
  const maxTrendWpm = Math.max(40, ...trendGames.map((d) => d.wpm || 0), 1);

  const svgW = 680;
  const svgH = 210;
  const padX = 44;
  const padY = 22;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const trendPoints = trendGames.map((d, i) => {
    const x = trendGames.length <= 1 ? padX + plotW / 2 : padX + (i / (trendGames.length - 1)) * plotW;
    const y = padY + plotH - ((d.wpm || 0) / maxTrendWpm) * plotH;
    return { x, y, item: d };
  });

  const linePath = trendPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    trendPoints.length > 1
      ? `${linePath} L ${trendPoints[trendPoints.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${trendPoints[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredAndSorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const totalMinutes = Math.round((computedStats.totalDuration / 60) * 10) / 10;

  return (
    <div className="space-y-6">
      {/* Guest local-history banner */}
      {!user && (
        <div className="rounded-xl border border-[var(--hot)]/35 bg-[var(--hot)]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
          <span className="text-slate-200">
            Showing {history.length} local guest game{history.length === 1 ? '' : 's'}. Sign in to sync your history across devices.
          </span>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-1.5 rounded-lg text-[10px] uppercase tracking-widest font-bold cursor-pointer exclude-theme"
            style={{ backgroundColor: 'var(--hot)', color: 'var(--key-text)' }}
          >
            Sign In
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Best WPM</span>
          <span className="font-display text-3xl sm:text-4xl tracking-wider text-[var(--hot)] tabular-nums">
            {computedStats.bestWpm}
          </span>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Avg WPM</span>
          <span className="font-display text-3xl sm:text-4xl tracking-wider text-slate-100 tabular-nums">
            {computedStats.avgWpm}
          </span>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Avg Accuracy</span>
          <span className="font-display text-3xl sm:text-4xl tracking-wider text-slate-100 tabular-nums">
            {computedStats.avgAccuracy}%
          </span>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Games Played</span>
          <span className="font-display text-3xl sm:text-4xl tracking-wider text-slate-100 tabular-nums">
            {computedStats.totalGames}
          </span>
          <span className="font-mono text-[10px] text-slate-400">
            {totalMinutes} min{user ? ` · ELO ${user.elo ?? 10}` : ''}
          </span>
        </div>
      </div>

      {/* Interactive Speed Trend Chart */}
      <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl uppercase tracking-widest text-slate-100">
              Speed Progression
            </h3>
            <p className="font-mono text-[11px] text-slate-400 mt-0.5">
              Click any point on the chart or any game below to view its Monkeytype graph.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-widest border border-[var(--border)] text-[var(--hot)]">
            Last {trendGames.length} {modeFilter === 'all' ? 'Games' : MODE_LABELS[modeFilter] || modeFilter}
          </span>
        </div>

        {loading ? (
          <div className="h-[210px] flex items-center justify-center font-mono text-xs text-slate-400 uppercase tracking-widest">
            Loading history...
          </div>
        ) : error ? (
          <div className="h-[160px] flex items-center justify-center font-mono text-xs text-rose-400">
            {error}
          </div>
        ) : trendGames.length === 0 ? (
          <div className="h-[160px] flex flex-col items-center justify-center gap-2 text-center font-mono text-xs text-slate-400">
            <span>No games recorded for this filter yet.</span>
            <span className="text-[10px] uppercase tracking-widest opacity-80">
              Complete a round to build your statistics and speed graphs.
            </span>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto min-w-[420px]">
              <defs>
                <linearGradient id="velWpmFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--hot)" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="var(--hot)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padY + plotH * (1 - frac);
                const val = Math.round(maxTrendWpm * frac);
                return (
                  <g key={frac}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={svgW - padX}
                      y2={y}
                      stroke="var(--theme-sub)"
                      strokeOpacity="0.2"
                      strokeDasharray={frac === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={padX - 10}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--theme-sub)"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#velWpmFill)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--hot)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {trendPoints.map((p) => (
                <g
                  key={p.item._id}
                  onClick={() => setSelectedGameId(p.item._id)}
                  className="cursor-pointer group"
                >
                  <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="4.5"
                    fill="var(--panel)"
                    stroke="var(--hot)"
                    strokeWidth="2.2"
                    className="transition-transform group-hover:scale-125"
                    style={{ transformOrigin: `${p.x}px ${p.y}px` }}
                  >
                    <title>{`${p.item.wpm} WPM · ${p.item.accuracy}% acc · ${p.item.duration}s (${new Date(p.item.createdAt).toLocaleString()}) — Click to inspect`}</title>
                  </circle>
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>

      {/* Full Clickable Game History */}
      <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="font-display text-xl uppercase tracking-widest text-slate-100">
              All Games Played
            </h3>
            <span className="px-2.5 py-0.5 rounded-full font-mono text-[10px] border border-[var(--border)] text-slate-400 tabular-nums">
              {filteredAndSorted.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400">Sort</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-slate-950/60 font-mono text-[11px] text-slate-200 focus:outline-none focus:border-[var(--hot)] cursor-pointer"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="wpm">Highest WPM</option>
              <option value="accuracy">Best Accuracy</option>
              <option value="duration">Longest</option>
            </select>
          </div>
        </div>

        {/* Mode Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {MODE_OPTIONS.map((opt) => {
            const count = modeCounts[opt.id] || 0;
            const active = modeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModeFilter(opt.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-[10px] uppercase tracking-widest transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--hot)] bg-[var(--hot)] font-bold exclude-theme'
                    : 'border-[var(--border)] bg-slate-950/35 text-slate-400 hover:text-slate-100 hover:border-[var(--hot)]/50'
                }`}
                style={active ? { color: 'var(--key-text)' } : undefined}
              >
                <span>{opt.label}</span>
                <span className={active ? 'opacity-80' : 'text-slate-500'}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* History Rows */}
        {loading ? (
          <div className="py-12 text-center font-mono text-xs text-slate-400 uppercase tracking-widest">
            Loading all games...
          </div>
        ) : pageItems.length === 0 ? (
          <div className="py-10 text-center font-mono text-xs text-slate-400">
            No games match this filter.
          </div>
        ) : (
          <div className="space-y-2">
            {pageItems.map((item) => {
              const modeKey = item.mode || 'words';
              const dateStr = new Date(item.createdAt).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });
              return (
                <div
                  key={item._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedGameId(item._id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedGameId(item._id);
                    }
                  }}
                  className="group flex flex-wrap md:flex-nowrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-950/35 border border-[var(--border)] hover:border-[var(--hot)] hover:bg-slate-900/70 transition-all cursor-pointer font-mono text-xs"
                >
                  {/* Left: mode badge + date + duration */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--hot)]/15 text-[var(--hot)] text-[10px] uppercase tracking-wider shrink-0 font-bold">
                      {MODE_LABELS[modeKey] || modeKey}
                    </span>
                    <div className="min-w-0">
                      <div className="text-slate-200 truncate">{dateStr}</div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                        <span>{item.duration}s</span>
                        <span>&middot;</span>
                        <span>
                          {item.correctCount}/{item.totalWords} words
                        </span>
                        {item.cia && (
                          <>
                            <span>&middot;</span>
                            <span className="tabular-nums">
                              <span className="text-emerald-400">{item.cia.c}</span>/
                              <span className="text-rose-400">{item.cia.i}</span>/
                              <span className="text-amber-400">{item.cia.a}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle: mini sparkline */}
                  <div className="hidden sm:flex items-center px-2">
                    <MiniSparkline timeline={item.timeline} />
                  </div>

                  {/* Right: stats + view graph + delete */}
                  <div className="flex items-center gap-4 shrink-0 ml-auto">
                    <div className="text-right hidden lg:block w-14">
                      <div className="text-[9px] uppercase text-slate-500">raw</div>
                      <div className="text-slate-300 tabular-nums">{item.rawWpm ?? '—'}</div>
                    </div>
                    <div className="text-right hidden sm:block w-14">
                      <div className="text-[9px] uppercase text-slate-500">cons</div>
                      <div className="text-slate-300 tabular-nums">
                        {item.consistency != null ? `${item.consistency}%` : '—'}
                      </div>
                    </div>
                    <div className="text-right w-12">
                      <div className="text-[9px] uppercase text-slate-500">acc</div>
                      <div className="text-slate-200 tabular-nums">{item.accuracy}%</div>
                    </div>
                    <div className="text-right w-20">
                      <div className="text-[9px] uppercase text-slate-500">wpm</div>
                      <div className="font-display text-xl leading-none text-[var(--hot)] tabular-nums">
                        {item.wpm}
                      </div>
                    </div>

                    <span className="hidden xl:inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-slate-500 group-hover:text-[var(--hot)] transition-colors w-24 justify-end">
                      View Graph &rarr;
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteGame(item._id);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Delete game"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-[var(--border)] font-mono text-xs">
            <span className="text-slate-400">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filteredAndSorted.length)} of {filteredAndSorted.length} games
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-slate-300 hover:text-[var(--hot)] hover:border-[var(--hot)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                &larr; Prev
              </button>
              <span className="px-2 text-slate-400 tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-slate-300 hover:text-[var(--hot)] hover:border-[var(--hot)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Next &rarr;
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
