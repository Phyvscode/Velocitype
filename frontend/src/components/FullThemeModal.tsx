import { useState, useEffect } from 'react';
import { THEMES, DEFAULT_THEME, Theme, ThemeCategory } from '@/lib/themes';
import { applyFullTheme, getStoredTheme } from '@/lib/colors';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import ThemeBackdrop from '@/components/ThemeBackdrop';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES: Array<'All' | ThemeCategory> = ['All', 'Neon', 'Atmospheric', 'Cosmic', 'Artisan', 'Light'];

export default function FullThemeModal({ isOpen, onClose }: Props) {
  const { user } = useAuth();
  const [activeTheme, setActiveTheme] = useState<string>(DEFAULT_THEME.name);
  const [category, setCategory] = useState<'All' | ThemeCategory>('All');

  useEffect(() => {
    if (isOpen) {
      const stored = getStoredTheme();
      const matched = stored ? THEMES.find((t) => t.name.toLowerCase() === stored.toLowerCase()) : null;
      setActiveTheme(matched ? matched.name : DEFAULT_THEME.name);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelect = (t: Theme) => {
    setActiveTheme(t.name);
    applyFullTheme(t, true);
    if (user) {
      api.updateSettings({ colorTheme: t.name }).catch((err) =>
        console.error('Failed to save theme setting:', err)
      );
    }
  };

  const handleReset = () => {
    handleSelect(DEFAULT_THEME);
  };

  const filtered = category === 'All' ? THEMES : THEMES.filter((t) => t.category === category);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--panel)]/95 shadow-2xl overflow-hidden"
        style={{ backdropFilter: 'blur(22px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5 border-b border-[var(--border)]">
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full exclude-theme"
                style={{
                  backgroundColor: 'var(--hot)',
                  boxShadow: '0 0 12px var(--hot)',
                }}
              />
              <h2 className="text-xl sm:text-2xl font-display tracking-widest uppercase text-slate-100">
                Themes
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-widest border border-[var(--border)] text-slate-400">
                {THEMES.length} Curated
              </span>
            </div>
            <p className="text-slate-400 text-xs sm:text-sm mt-1">
              Handcrafted studio palettes with live typing previews. Ranked Mode uses its own Arena theme.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <button
              onClick={handleReset}
              className="px-3.5 py-2 rounded-lg text-[11px] font-mono uppercase tracking-widest border border-[var(--border)] text-slate-300 hover:border-[var(--hot)] hover:text-[var(--hot)] transition-colors cursor-pointer"
            >
              Reset Default
            </button>
            <button
              onClick={onClose}
              aria-label="Close theme selector"
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-[var(--border)] text-slate-400 hover:text-[var(--hot)] hover:border-[var(--hot)] transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-[var(--border)] overflow-x-auto">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono uppercase tracking-widest transition-all shrink-0 cursor-pointer border ${
                  active
                    ? 'bg-[var(--hot)] border-[var(--hot)] font-bold exclude-theme'
                    : 'border-[var(--border)] text-slate-400 hover:text-slate-100 hover:border-[var(--hot)]/50'
                }`}
                style={
                  active
                    ? {
                        color: THEMES.find((t) => t.name === activeTheme)?.keyTextColor || '#ffffff',
                        boxShadow: '0 0 18px var(--hot-soft)',
                      }
                    : undefined
                }
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* 10 Theme Preview Grid */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((t) => {
              const isActive = activeTheme.toLowerCase() === t.name.toLowerCase();
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => handleSelect(t)}
                  className="theme-preview-card group relative rounded-xl p-4 text-left transition-all duration-300 cursor-pointer overflow-hidden hover:-translate-y-0.5"
                  style={{
                    backgroundColor: t.bgColor,
                    backgroundImage: t.bgGradient,
                    border: isActive
                      ? `2px solid ${t.mainColor}`
                      : `1px solid ${t.borderColor}`,
                    boxShadow: isActive
                      ? `0 0 32px -6px ${t.mainColor}66, 0 14px 32px -16px rgba(0,0,0,0.65)`
                      : t.isLight
                        ? '0 8px 24px -14px rgba(20, 24, 36, 0.18)'
                        : '0 12px 28px -18px rgba(0, 0, 0, 0.85)',
                  }}
                >
                  {/* Living Art-Directed Background Preview */}
                  <ThemeBackdrop themeId={t.id} preview />

                  <div className="relative z-10">
                  {/* Top Row: Name + Category + Active */}
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="font-display text-lg tracking-wider uppercase truncate"
                          style={{ color: t.textColor, textShadow: 'none' }}
                        >
                          {t.name}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-widest font-semibold"
                          style={{
                            color: t.mainColor,
                            backgroundColor: `${t.mainColor}1f`,
                            border: `1px solid ${t.mainColor}44`,
                            textShadow: 'none',
                          }}
                        >
                          {t.category}
                        </span>
                      </div>
                      <p
                        className="text-[11px] mt-0.5 leading-snug line-clamp-1"
                        style={{ color: t.subColor, textShadow: 'none' }}
                      >
                        {t.tagline}
                      </p>
                    </div>

                    {isActive ? (
                      <span
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-widest font-bold"
                        style={{
                          backgroundColor: t.mainColor,
                          color: t.keyTextColor,
                          boxShadow: `0 0 14px ${t.mainColor}77`,
                          textShadow: 'none',
                        }}
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                        Active
                      </span>
                    ) : (
                      <span
                        className="shrink-0 text-[10px] font-mono uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity pt-1"
                        style={{ color: t.mainColor, textShadow: 'none' }}
                      >
                        Apply →
                      </span>
                    )}
                  </div>

                  {/* Mini Live Typing Preview */}
                  <div
                    className="rounded-lg px-3.5 py-2.5 mb-3 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: t.surfaceColor,
                      border: `1px solid ${t.borderColor}`,
                    }}
                  >
                    <div
                      className="font-mono text-xs sm:text-[13px] tracking-wide flex items-center whitespace-nowrap overflow-hidden"
                      style={{ textShadow: 'none' }}
                    >
                      <span style={{ color: t.typedColor, textShadow: 'none' }}>velocity</span>
                      <span
                        className="inline-block w-[2px] h-4 mx-[1px] rounded-full"
                        style={{
                          backgroundColor: t.caretColor,
                          boxShadow: `0 0 8px ${t.caretColor}`,
                        }}
                      />
                      <span
                        className="underline"
                        style={{
                          color: t.errorColor,
                          backgroundColor: `${t.errorColor}22`,
                          textShadow: 'none',
                        }}
                      >
                        x
                      </span>
                      <span style={{ color: t.subColor, textShadow: 'none' }}>ype flow</span>
                    </div>

                    {/* Mini Keycap badge */}
                    <div
                      className="shrink-0 w-7 h-6 rounded flex items-center justify-center font-mono text-[10px] font-bold"
                      style={{
                        background: `linear-gradient(180deg, ${t.mainColor}, ${t.secondaryColor})`,
                        color: t.keyTextColor,
                        boxShadow: `0 3px 0 ${t.mainColor}66`,
                        textShadow: 'none',
                      }}
                    >
                      K
                    </div>
                  </div>

                  {/* Bottom Palette Swatch Strip */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 flex-1">
                      {[
                        { label: 'BG', color: t.bgColor },
                        { label: 'Surface', color: t.surfaceColor },
                        { label: 'Primary', color: t.mainColor },
                        { label: 'Accent', color: t.secondaryColor },
                        { label: 'Text', color: t.textColor },
                      ].map((swatch) => (
                        <span
                          key={swatch.label}
                          title={`${swatch.label}: ${swatch.color}`}
                          className="h-2.5 flex-1 rounded-full"
                          style={{
                            backgroundColor: swatch.color,
                            border: t.isLight
                              ? '1px solid rgba(20, 24, 36, 0.14)'
                              : '1px solid rgba(255, 255, 255, 0.14)',
                          }}
                        />
                      ))}
                    </div>
                    <span
                      className="text-[10px] font-mono uppercase tracking-widest shrink-0"
                      style={{ color: t.mainColor, textShadow: 'none' }}
                    >
                      {t.mainColor.toUpperCase()}
                    </span>
                  </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
