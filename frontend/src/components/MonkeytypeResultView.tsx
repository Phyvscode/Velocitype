import { useMemo, useState } from 'react';
import type { TestHistoryEntry, TimelinePoint } from '@/lib/api';

interface Props {
  game: TestHistoryEntry;
  index: number;
  total: number;
  personalBestWpm: number;
  onBack: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onDelete?: (id: string) => void;
}

const MODE_LABELS: Record<string, string> = {
  words: 'Words',
  file: 'File',
  'random-sentences': 'Sentences',
  multiplayer: 'Multiplayer',
  ranked: 'Ranked',
};

// Monotone-friendly Catmull-Rom to cubic Bezier path for silky Monkeytype curves
function buildSmoothPath(pts: Array<{ x: number; y: number }>, minY: number, maxY: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  const clampY = (y: number) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function niceCeil(value: number, step: number): number {
  if (value <= 0) return step;
  return Math.ceil(value / step) * step;
}

export default function MonkeytypeResultView({
  game,
  index,
  total,
  personalBestWpm,
  onBack,
  onPrev,
  onNext,
  onDelete,
}: Props) {
  const [showWpm, setShowWpm] = useState(true);
  const [showRaw, setShowRaw] = useState(true);
  const [showErrors, setShowErrors] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [wordFilter, setWordFilter] = useState<'all' | 'mistakes'>('all');

  const timeline: TimelinePoint[] = useMemo(() => {
    if (!Array.isArray(game.timeline) || game.timeline.length === 0) return [];
    return [...game.timeline].sort((a, b) => a.sec - b.sec);
  }, [game.timeline]);

  const hasTimeline = timeline.length > 0;
  const isPB = game.wpm > 0 && game.wpm >= personalBestWpm;
  const modeLabel = MODE_LABELS[game.mode || 'words'] || game.mode || 'Words';

  const totalErrorsFromTimeline = useMemo(
    () => timeline.reduce((sum, pt) => sum + (pt.errors || 0), 0),
    [timeline]
  );

  const insights = useMemo(() => {
    if (!hasTimeline) return null;
    const wpms = timeline.map((p) => p.wpm);
    const raws = timeline.map((p) => p.raw);
    const peakWpm = Math.max(...wpms);
    const minWpm = Math.min(...wpms);
    const avgRaw = Math.round(raws.reduce((a, b) => a + b, 0) / raws.length);
    return {
      peakWpm,
      minWpm,
      avgRaw,
      totalErrors: totalErrorsFromTimeline,
    };
  }, [hasTimeline, timeline, totalErrorsFromTimeline]);

  const cia = game.cia;
  const ciaTotal = cia ? (cia.c || 0) + (cia.i || 0) + (cia.a || 0) : 0;

  const typedWords = useMemo(
    () => (Array.isArray(game.typedWords) ? game.typedWords : []),
    [game.typedWords]
  );
  const mistakeCount = useMemo(
    () => typedWords.filter((w) => !w.correct).length,
    [typedWords]
  );
  const visibleWords = useMemo(
    () => (wordFilter === 'mistakes' ? typedWords.filter((w) => !w.correct) : typedWords),
    [typedWords, wordFilter]
  );

  // SVG Chart dimensions & coordinate mapping
  const svgW = 760;
  const svgH = 260;
  const padLeft = 50;
  const padRight = 46;
  const padTop = 22;
  const padBottom = 38;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;

  const maxWpmRaw = useMemo(() => {
    if (!hasTimeline) return 80;
    const peak = Math.max(
      game.wpm || 0,
      game.rawWpm || 0,
      ...timeline.map((p) => Math.max(showWpm ? p.wpm : 0, showRaw ? p.raw : 0))
    );
    return Math.max(40, niceCeil(peak * 1.12, 20));
  }, [hasTimeline, timeline, game.wpm, game.rawWpm, showWpm, showRaw]);

  const maxErrors = useMemo(() => {
    if (!hasTimeline) return 4;
    const peak = Math.max(0, ...timeline.map((p) => p.errors || 0));
    return Math.max(4, Math.ceil(peak));
  }, [hasTimeline, timeline]);

  const chartPts = useMemo(() => {
    if (!hasTimeline) return [];
    return timeline.map((pt, i) => {
      const x =
        timeline.length <= 1
          ? padLeft + plotW / 2
          : padLeft + (i / (timeline.length - 1)) * plotW;
      const wpmY = padTop + plotH - (Math.min(pt.wpm, maxWpmRaw) / maxWpmRaw) * plotH;
      const rawY = padTop + plotH - (Math.min(pt.raw, maxWpmRaw) / maxWpmRaw) * plotH;
      const errY =
        pt.errors > 0
          ? padTop + plotH - (Math.min(pt.errors, maxErrors) / maxErrors) * plotH
          : null;
      return { x, wpmY, rawY, errY, pt };
    });
  }, [hasTimeline, timeline, maxWpmRaw, maxErrors, plotW, plotH]);

  const wpmLinePath = useMemo(
    () => buildSmoothPath(chartPts.map((p) => ({ x: p.x, y: p.wpmY })), padTop, padTop + plotH),
    [chartPts, padTop, plotH]
  );

  const wpmAreaPath = useMemo(() => {
    if (chartPts.length < 2) return '';
    return `${wpmLinePath} L ${chartPts[chartPts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${chartPts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
  }, [wpmLinePath, chartPts, padTop, plotH]);

  const rawLinePath = useMemo(
    () => buildSmoothPath(chartPts.map((p) => ({ x: p.x, y: p.rawY })), padTop, padTop + plotH),
    [chartPts, padTop, plotH]
  );

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const errTicks = useMemo(() => {
    const step = Math.max(1, Math.ceil(maxErrors / 4));
    const vals: number[] = [];
    for (let v = 0; v <= maxErrors; v += step) vals.push(v);
    if (vals[vals.length - 1] !== maxErrors) vals.push(maxErrors);
    return vals;
  }, [maxErrors]);

  const xTickIndices = useMemo(() => {
    const n = timeline.length;
    if (n <= 1) return n === 1 ? [0] : [];
    const targetTicks = Math.min(10, n);
    const set = new Set<number>();
    for (let k = 0; k < targetTicks; k++) {
      set.add(Math.round((k / (targetTicks - 1)) * (n - 1)));
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [timeline.length]);

  const handleChartPointer = (clientX: number, rect: DOMRect) => {
    if (chartPts.length === 0) return;
    const relX = ((clientX - rect.left) / rect.width) * svgW;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < chartPts.length; i++) {
      const d = Math.abs(chartPts[i].x - relX);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    setHoverIdx(best);
  };

  const hovered = hoverIdx !== null && chartPts[hoverIdx] ? chartPts[hoverIdx] : null;
  const formattedDate = new Date(game.createdAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const pbRatio = personalBestWpm > 0 ? Math.min(100, Math.round((game.wpm / personalBestWpm) * 100)) : 100;

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Header Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl font-mono text-xs uppercase tracking-widest text-slate-300 hover:text-[var(--hot)] hover:border-[var(--hot)] transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            All Games
          </button>

          <span className="px-2.5 py-1 rounded-lg bg-[var(--hot)]/15 border border-[var(--hot)]/30 text-[var(--hot)] font-mono text-[10px] uppercase tracking-widest font-bold">
            {modeLabel}
          </span>
          <span className="font-mono text-xs text-slate-400">{formattedDate}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl overflow-hidden font-mono text-[10px] uppercase tracking-widest">
            <button
              type="button"
              disabled={!onPrev}
              onClick={onPrev}
              className="px-3 py-2 text-slate-300 hover:text-[var(--hot)] hover:bg-slate-800/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="Previous game"
            >
              &larr; Prev
            </button>
            <span className="px-2.5 py-2 border-x border-[var(--border)] text-slate-400 tabular-nums">
              {index + 1} / {total}
            </span>
            <button
              type="button"
              disabled={!onNext}
              onClick={onNext}
              className="px-3 py-2 text-slate-300 hover:text-[var(--hot)] hover:bg-slate-800/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="Next game"
            >
              Next &rarr;
            </button>
          </div>

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(game._id)}
              className="p-2 rounded-xl border border-[var(--border)] bg-slate-900/55 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors cursor-pointer"
              title="Delete this game from history"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Primary Monkeytype Results Panel */}
      <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 sm:p-7 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-[190px_1fr] gap-6 items-center">
          {/* Left Hero Stats (Monkeytype WPM & ACC column) */}
          <div className="flex flex-row lg:flex-col justify-around lg:justify-center gap-5 lg:gap-6 lg:pr-4 lg:border-r lg:border-[var(--border)]">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs sm:text-sm lowercase tracking-wider text-slate-400">
                  wpm
                </span>
                {isPB && (
                  <span
                    className="px-1.5 py-0.5 rounded font-mono text-[9px] uppercase tracking-widest font-bold exclude-theme"
                    style={{
                      backgroundColor: 'var(--hot)',
                      color: 'var(--key-text)',
                    }}
                  >
                    PB
                  </span>
                )}
              </div>
              <div className="font-display text-6xl sm:text-7xl leading-none tracking-tight text-[var(--hot)] tabular-nums">
                {game.wpm}
              </div>
            </div>

            <div className="space-y-0.5">
              <span className="font-mono text-xs sm:text-sm lowercase tracking-wider text-slate-400 block">
                acc
              </span>
              <div className="font-display text-5xl sm:text-6xl leading-none tracking-tight text-[var(--hot)] tabular-nums">
                {game.accuracy}%
              </div>
            </div>
          </div>

          {/* Right Interactive Monkeytype SVG Chart */}
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                {hasTimeline ? 'Performance Timeline' : 'Session Summary Visual'}
              </span>

              {hasTimeline && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowWpm((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
                      showWpm
                        ? 'border-[var(--hot)]/50 bg-[var(--hot)]/15 text-[var(--hot)]'
                        : 'border-[var(--border)] text-slate-500 opacity-60'
                    }`}
                  >
                    <span className="w-2.5 h-0.5 rounded-full bg-[var(--hot)]" />
                    WPM
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRaw((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
                      showRaw
                        ? 'border-[var(--theme-sub)]/60 bg-slate-800/60 text-slate-200'
                        : 'border-[var(--border)] text-slate-500 opacity-60'
                    }`}
                  >
                    <span className="w-2.5 h-0.5 border-t border-dashed border-[var(--theme-sub)]" />
                    Raw
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowErrors((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
                      showErrors
                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-400'
                        : 'border-[var(--border)] text-slate-500 opacity-60'
                    }`}
                  >
                    <span className="font-bold leading-none" style={{ color: 'var(--theme-error, #ef4444)' }}>
                      &times;
                    </span>
                    Errors
                  </button>
                </div>
              )}
            </div>

            {hasTimeline ? (
              <div className="relative w-full">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-auto select-none touch-none"
                  onMouseMove={(e) => handleChartPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
                  onTouchMove={(e) => {
                    if (e.touches[0]) {
                      handleChartPointer(e.touches[0].clientX, e.currentTarget.getBoundingClientRect());
                    }
                  }}
                  onMouseLeave={() => setHoverIdx(null)}
                  onTouchEnd={() => setHoverIdx(null)}
                >
                  <defs>
                    <linearGradient id="mtWpmAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--hot)" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="var(--hot)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {/* Left Y-axis label */}
                  <text
                    x="14"
                    y={padTop + plotH / 2}
                    transform={`rotate(-90 14 ${padTop + plotH / 2})`}
                    textAnchor="middle"
                    fill="var(--theme-sub)"
                    fontSize="10"
                    fontFamily="monospace"
                    opacity="0.75"
                  >
                    Words per Minute
                  </text>

                  {/* Right Y-axis label */}
                  {showErrors && (
                    <text
                      x={svgW - 10}
                      y={padTop + plotH / 2}
                      transform={`rotate(90 ${svgW - 10} ${padTop + plotH / 2})`}
                      textAnchor="middle"
                      fill="var(--theme-error, #ef4444)"
                      fontSize="10"
                      fontFamily="monospace"
                      opacity="0.8"
                    >
                      Errors
                    </text>
                  )}

                  {/* Horizontal gridlines & left Y ticks */}
                  {yTicks.map((frac) => {
                    const y = padTop + plotH * (1 - frac);
                    const val = Math.round(maxWpmRaw * frac);
                    return (
                      <g key={frac}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={svgW - padRight}
                          y2={y}
                          stroke="var(--theme-sub)"
                          strokeOpacity={frac === 0 ? '0.35' : '0.18'}
                          strokeDasharray={frac === 0 ? undefined : '4 4'}
                        />
                        <text
                          x={padLeft - 8}
                          y={y + 3.5}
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

                  {/* Right Y ticks (Errors) */}
                  {showErrors &&
                    errTicks.map((val) => {
                      const y = padTop + plotH - (val / maxErrors) * plotH;
                      return (
                        <text
                          key={val}
                          x={svgW - padRight + 8}
                          y={y + 3.5}
                          textAnchor="start"
                          fill="var(--theme-error, #ef4444)"
                          fontSize="10"
                          fontFamily="monospace"
                          opacity="0.8"
                        >
                          {val}
                        </text>
                      );
                    })}

                  {/* X-axis second ticks */}
                  {xTickIndices.map((idx) => {
                    const item = chartPts[idx];
                    if (!item) return null;
                    return (
                      <text
                        key={idx}
                        x={item.x}
                        y={padTop + plotH + 18}
                        textAnchor="middle"
                        fill="var(--theme-sub)"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {item.pt.sec}
                      </text>
                    );
                  })}
                  <text
                    x={padLeft + plotW / 2}
                    y={svgH - 4}
                    textAnchor="middle"
                    fill="var(--theme-sub)"
                    fontSize="10"
                    fontFamily="monospace"
                    opacity="0.7"
                  >
                    Seconds
                  </text>

                  {/* Raw WPM dashed curve */}
                  {showRaw && rawLinePath && (
                    <path
                      d={rawLinePath}
                      fill="none"
                      stroke="var(--theme-sub)"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                      strokeOpacity="0.8"
                    />
                  )}

                  {/* Net WPM area & glowing curve */}
                  {showWpm && wpmAreaPath && (
                    <path d={wpmAreaPath} fill="url(#mtWpmAreaFill)" />
                  )}
                  {showWpm && wpmLinePath && (
                    <path
                      d={wpmLinePath}
                      fill="none"
                      stroke="var(--hot)"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 0 6px var(--hot-soft))' }}
                    />
                  )}

                  {/* Single-point WPM dot */}
                  {showWpm && chartPts.length === 1 && (
                    <circle
                      cx={chartPts[0].x}
                      cy={chartPts[0].wpmY}
                      r="5"
                      fill="var(--hot)"
                    />
                  )}

                  {/* Error × markers */}
                  {showErrors &&
                    chartPts.map((p, i) => {
                      if (p.errY === null) return null;
                      const r = 4.2;
                      return (
                        <g key={`err-${i}`} stroke="var(--theme-error, #ef4444)" strokeWidth="2.2" strokeLinecap="round">
                          <line x1={p.x - r} y1={p.errY - r} x2={p.x + r} y2={p.errY + r} />
                          <line x1={p.x + r} y1={p.errY - r} x2={p.x - r} y2={p.errY + r} />
                        </g>
                      );
                    })}

                  {/* Interactive Hover Crosshair & Points */}
                  {hovered && (
                    <g>
                      <line
                        x1={hovered.x}
                        y1={padTop}
                        x2={hovered.x}
                        y2={padTop + plotH}
                        stroke="var(--hot)"
                        strokeOpacity="0.45"
                        strokeDasharray="3 3"
                      />
                      {showRaw && (
                        <circle
                          cx={hovered.x}
                          cy={hovered.rawY}
                          r="4.5"
                          fill="var(--panel)"
                          stroke="var(--theme-sub)"
                          strokeWidth="2.2"
                        />
                      )}
                      {showWpm && (
                        <circle
                          cx={hovered.x}
                          cy={hovered.wpmY}
                          r="5.5"
                          fill="var(--panel)"
                          stroke="var(--hot)"
                          strokeWidth="2.6"
                        />
                      )}
                      {showErrors && hovered.errY !== null && (
                        <circle
                          cx={hovered.x}
                          cy={hovered.errY}
                          r="7"
                          fill="none"
                          stroke="var(--theme-error, #ef4444)"
                          strokeWidth="1.5"
                          strokeOpacity="0.7"
                        />
                      )}
                    </g>
                  )}
                </svg>

                {/* Floating Glass Tooltip */}
                {hovered && (
                  <div
                    className="pointer-events-none absolute top-2 z-20 rounded-xl border border-[var(--border)] bg-slate-950/90 backdrop-blur-md px-3 py-2 font-mono text-[11px] shadow-xl min-w-[130px]"
                    style={{
                      left:
                        hovered.x / svgW > 0.68
                          ? `calc(${(hovered.x / svgW) * 100}% - 148px)`
                          : `calc(${(hovered.x / svgW) * 100}% + 14px)`,
                    }}
                  >
                    <div className="text-slate-400 text-[10px] uppercase tracking-widest border-b border-[var(--border)] pb-1 mb-1">
                      Second {hovered.pt.sec}s
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-400">wpm</span>
                      <span className="font-bold text-[var(--hot)] tabular-nums">{hovered.pt.wpm}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-400">raw</span>
                      <span className="text-slate-200 tabular-nums">{hovered.pt.raw}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-400">errors</span>
                      <span
                        className="font-bold tabular-nums"
                        style={{ color: hovered.pt.errors > 0 ? 'var(--theme-error, #ef4444)' : undefined }}
                      >
                        {hovered.pt.errors}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Legacy Game Fallback Visual */
              <div className="rounded-xl border border-dashed border-[var(--border)] bg-slate-950/35 p-5 space-y-4">
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between font-mono text-[11px] mb-1">
                      <span className="text-slate-400">Speed vs Personal Best ({personalBestWpm || game.wpm} WPM)</span>
                      <span className="text-[var(--hot)] font-bold">{pbRatio}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-800/70 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pbRatio}%`, backgroundColor: 'var(--hot)' }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[11px] mb-1">
                      <span className="text-slate-400">Accuracy</span>
                      <span className="text-emerald-400 font-bold">{game.accuracy}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-800/70 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, game.accuracy))}%` }}
                      />
                    </div>
                  </div>

                  {cia && ciaTotal > 0 && (
                    <div>
                      <div className="flex justify-between font-mono text-[11px] mb-1">
                        <span className="text-slate-400">Keystrokes (correct / incorrect / amended)</span>
                        <span className="tabular-nums">
                          <span className="text-emerald-400">{cia.c}</span>/
                          <span className="text-rose-400">{cia.i}</span>/
                          <span className="text-amber-400">{cia.a}</span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-800/70 overflow-hidden flex">
                        <div className="h-full bg-emerald-400" style={{ width: `${(cia.c / ciaTotal) * 100}%` }} />
                        <div className="h-full bg-amber-400" style={{ width: `${(cia.a / ciaTotal) * 100}%` }} />
                        <div className="h-full bg-rose-500" style={{ width: `${(cia.i / ciaTotal) * 100}%` }} />
                      </div>
                    </div>
                  )}
                </div>

                <p className="font-mono text-[11px] text-slate-400 flex items-center gap-2 pt-1">
                  <svg className="w-4 h-4 text-[var(--hot)] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Per-second WPM, Raw, and Error graphs are recorded automatically for all newly completed games.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Monkeytype Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-5 border-t border-[var(--border)]">
          <div>
            <span className="font-mono text-[10px] lowercase tracking-wider text-slate-400 block">test type</span>
            <span className="font-mono text-sm sm:text-base font-bold text-[var(--hot)] block mt-0.5">
              {modeLabel.toLowerCase()} {game.duration}s
            </span>
            {game.rows && game.rows.length > 0 && (
              <span className="font-mono text-[10px] text-slate-400 uppercase tracking-wider">
                {game.rows.join(' · ')}
              </span>
            )}
          </div>

          <div>
            <span className="font-mono text-[10px] lowercase tracking-wider text-slate-400 block">raw</span>
            <span className="font-display text-2xl sm:text-3xl text-slate-100 leading-tight block mt-0.5 tabular-nums">
              {game.rawWpm != null ? game.rawWpm : '—'}
            </span>
          </div>

          <div>
            <span className="font-mono text-[10px] lowercase tracking-wider text-slate-400 block">characters</span>
            {cia ? (
              <span className="font-mono text-lg sm:text-xl font-bold block mt-0.5 tabular-nums">
                <span className="text-emerald-400">{cia.c}</span>
                <span className="text-slate-500">/</span>
                <span className="text-rose-400">{cia.i}</span>
                <span className="text-slate-500">/</span>
                <span className="text-amber-400">{cia.a}</span>
              </span>
            ) : (
              <span className="font-display text-2xl sm:text-3xl text-slate-400 block mt-0.5">—</span>
            )}
            <span className="font-mono text-[9px] text-slate-500">correct / incorrect / amended</span>
          </div>

          <div>
            <span className="font-mono text-[10px] lowercase tracking-wider text-slate-400 block">consistency</span>
            <span className="font-display text-2xl sm:text-3xl text-slate-100 leading-tight block mt-0.5 tabular-nums">
              {game.consistency != null ? `${game.consistency}%` : '—'}
            </span>
          </div>

          <div>
            <span className="font-mono text-[10px] lowercase tracking-wider text-slate-400 block">words</span>
            <span className="font-display text-2xl sm:text-3xl text-slate-100 leading-tight block mt-0.5 tabular-nums">
              {game.correctCount} / {game.totalWords}
            </span>
          </div>

          <div>
            <span className="font-mono text-[10px] lowercase tracking-wider text-slate-400 block">time</span>
            <span className="font-display text-2xl sm:text-3xl text-slate-100 leading-tight block mt-0.5 tabular-nums">
              {game.duration}s
            </span>
          </div>
        </div>
      </div>

      {/* Secondary Insights Row */}
      {(insights || (cia && ciaTotal > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {insights && (
            <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400 block">Peak WPM</span>
                <span className="font-display text-2xl text-[var(--hot)] tabular-nums">{insights.peakWpm}</span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400 block">Lowest WPM</span>
                <span className="font-display text-2xl text-slate-200 tabular-nums">{insights.minWpm}</span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400 block">Avg Raw</span>
                <span className="font-display text-2xl text-slate-200 tabular-nums">{insights.avgRaw}</span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400 block">Errors</span>
                <span
                  className="font-display text-2xl tabular-nums"
                  style={{ color: insights.totalErrors > 0 ? 'var(--theme-error, #ef4444)' : undefined }}
                >
                  {insights.totalErrors}
                </span>
              </div>
            </div>
          )}

          {cia && ciaTotal > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 flex flex-col justify-center gap-3">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-slate-400">
                <span>Keystroke Distribution</span>
                <span className="tabular-nums">{ciaTotal} total</span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-950/60 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${(cia.c / ciaTotal) * 100}%` }}
                  title={`Correct: ${cia.c}`}
                />
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${(cia.a / ciaTotal) * 100}%` }}
                  title={`Amended: ${cia.a}`}
                />
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${(cia.i / ciaTotal) * 100}%` }}
                  title={`Incorrect: ${cia.i}`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Correct {Math.round((cia.c / ciaTotal) * 100)}% ({cia.c})
                </span>
                <span className="flex items-center gap-1.5 text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Amended {Math.round((cia.a / ciaTotal) * 100)}% ({cia.a})
                </span>
                <span className="flex items-center gap-1.5 text-rose-400">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Incorrect {Math.round((cia.i / ciaTotal) * 100)}% ({cia.i})
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Typed Words Breakdown */}
      {typedWords.length > 0 && (
        <div className="rounded-2xl border border-[var(--border)] bg-slate-900/55 backdrop-blur-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
              Typed Words Breakdown
            </h4>
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-slate-950/40 p-0.5 font-mono text-[10px] uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setWordFilter('all')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  wordFilter === 'all'
                    ? 'bg-[var(--hot)] font-bold exclude-theme'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                style={wordFilter === 'all' ? { color: 'var(--key-text)' } : undefined}
              >
                All ({typedWords.length})
              </button>
              <button
                type="button"
                onClick={() => setWordFilter('mistakes')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  wordFilter === 'mistakes'
                    ? 'bg-rose-500/25 text-rose-300 font-bold'
                    : 'text-slate-400 hover:text-rose-300'
                }`}
              >
                Mistakes ({mistakeCount})
              </button>
            </div>
          </div>

          {visibleWords.length === 0 ? (
            <p className="font-mono text-xs text-emerald-400 py-3">
              Perfect run — no mistyped words recorded!
            </p>
          ) : (
            <div className="max-h-[260px] overflow-y-auto custom-scrollbar pr-1 flex flex-wrap gap-2 content-start">
              {visibleWords.map((item, idx) => (
                <span
                  key={idx}
                  className={`px-2.5 py-1 rounded-lg font-mono text-xs border break-words max-w-full ${
                    item.correct
                      ? 'bg-slate-950/40 border-[var(--border)] text-slate-200'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {item.word}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
