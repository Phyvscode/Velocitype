import { Theme, DEFAULT_THEME, getThemeByName } from './themes';

export const THEME_STORAGE_KEY = 'velocitype_full_theme';

export function getStoredTheme(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(THEME_STORAGE_KEY);
}

export function saveStoredTheme(themeName: string | null): void {
  if (typeof window === 'undefined') return;
  if (themeName) {
    localStorage.setItem(THEME_STORAGE_KEY, themeName);
  } else {
    localStorage.removeItem(THEME_STORAGE_KEY);
  }
}

let currentFullThemeStyleTag: HTMLStyleElement | null = null;

// Guard selector so global theme rules never clobber Ranked Arena, Theme Picker cards, or excluded elements.
const SCOPE = ':not(.ranked-arena):not(.ranked-arena *):not(.theme-preview-card):not(.theme-preview-card *):not(.exclude-theme)';

export const applyFullTheme = (theme: Theme | null, persist: boolean = true) => {
  if (typeof document === 'undefined') return;

  if (!currentFullThemeStyleTag) {
    currentFullThemeStyleTag = document.getElementById('velocitype-dynamic-full-theme') as HTMLStyleElement;
    if (!currentFullThemeStyleTag) {
      currentFullThemeStyleTag = document.createElement('style');
      currentFullThemeStyleTag.id = 'velocitype-dynamic-full-theme';
      document.head.appendChild(currentFullThemeStyleTag);
    }
  }

  const active = theme ?? DEFAULT_THEME;

  if (theme) {
    const isLight = Boolean(theme.isLight);
    const panelBg = isLight
      ? `color-mix(in srgb, ${theme.surfaceColor} 94%, ${theme.bgColor} 6%)`
      : `color-mix(in srgb, ${theme.surfaceColor} 90%, ${theme.bgColor} 10%)`;
    const modalSurfaceBg = theme.surfaceColor;
    const panelAltBg = isLight
      ? theme.surfaceAltColor
      : `color-mix(in srgb, ${theme.surfaceAltColor} 92%, ${theme.textColor} 8%)`;
    const hoverBg = isLight
      ? `color-mix(in srgb, ${theme.surfaceAltColor} 88%, ${theme.mainColor} 12%)`
      : `color-mix(in srgb, ${theme.surfaceColor} 84%, ${theme.textColor} 16%)`;
    const keyCapMix = isLight ? '#1e293b' : '#000000';
    const keySideMix = isLight ? '#0f172a' : '#000000';
    const lightExtras = isLight
      ? `
      .bg-black\\/60${SCOPE}, .bg-black\\/50${SCOPE} {
        background-color: rgba(20, 24, 36, 0.34) !important;
      }
      input${SCOPE}, select${SCOPE}, textarea${SCOPE} {
        color: ${theme.textColor} !important;
        background-color: ${theme.surfaceColor} !important;
        border-color: ${theme.borderColor} !important;
      }
      input::placeholder${SCOPE}, textarea::placeholder${SCOPE} {
        color: ${theme.subColor} !important;
      }
      .shadow-xl${SCOPE}, .shadow-2xl${SCOPE} {
        box-shadow: 0 18px 48px -18px rgba(20, 24, 36, 0.16), 0 4px 16px -4px rgba(20, 24, 36, 0.08) !important;
      }
      `
      : '';

    currentFullThemeStyleTag.innerHTML = `
      :root {
        color-scheme: ${isLight ? 'light' : 'dark'};
        --background: ${theme.bgColor};
        --theme-bg: ${theme.bgColor};
        --panel: ${theme.surfaceColor};
        --card: ${theme.surfaceColor};
        --popover: ${theme.surfaceColor};
        --secondary: ${theme.surfaceAltColor};
        --border: ${theme.borderColor};
        --input: ${theme.borderColor};
        --hot: ${theme.mainColor};
        --ember: ${theme.secondaryColor};
        --hot-soft: ${theme.mainColor}40;
        --theme-caret: ${theme.caretColor};
        --theme-sub: ${theme.subColor};
        --theme-text: ${theme.typedColor};
        --theme-error: ${theme.errorColor};
        --foreground: ${theme.textColor};
        --glow-hot: 0 0 28px ${theme.mainColor}55;
        --key-cap: color-mix(in srgb, ${theme.mainColor} 84%, ${keyCapMix} 16%);
        --key-cap-top: color-mix(in srgb, ${theme.mainColor} 92%, #ffffff 8%);
        --key-side: color-mix(in srgb, ${theme.mainColor} 58%, ${keySideMix} 42%);
        --key-text: ${theme.keyTextColor};
        --key-glow: ${theme.mainColor}66;
      }

      html, body, #root {
        background-color: ${theme.bgColor} !important;
        background-image: ${theme.bgGradient} !important;
        color: ${theme.textColor};
      }

      /* Modals & Configure overlay keep a clean solid surface so they remain legible without expensive backdrop blur */
      .bg-background:not(.ranked-arena):not(.ranked-arena *):not(.theme-preview-card):not(.theme-preview-card *) {
        background-color: ${modalSurfaceBg} !important;
        background-image: none !important;
      }

      .text-slate-100${SCOPE},
      .text-slate-200${SCOPE},
      .text-slate-300${SCOPE},
      .text-white${SCOPE},
      .hover\\:text-white:hover${SCOPE} {
        color: ${theme.textColor} !important;
      }

      .text-slate-400${SCOPE},
      .text-slate-500${SCOPE},
      .text-slate-600${SCOPE} {
        color: ${theme.subColor} !important;
      }

      .border-slate-800${SCOPE},
      .border-slate-700${SCOPE},
      .border-slate-800\\/80${SCOPE},
      .border-slate-800\\/60${SCOPE},
      .border-slate-700\\/50${SCOPE},
      .border-slate-700\\/60${SCOPE},
      .border-white\\/10${SCOPE},
      .border-white\\/15${SCOPE},
      .border-white\\/20${SCOPE} {
        border-color: ${theme.borderColor} !important;
      }

      [class*="bg-slate-900"]${SCOPE},
      [class*="bg-slate-950"]${SCOPE},
      .bg-\\[\\#15171e\\]${SCOPE},
      .bg-\\[\\#15171e\\]\\/50${SCOPE} {
        background-color: ${panelBg} !important;
      }

      [class*="bg-slate-800"]${SCOPE},
      .bg-white\\/5${SCOPE},
      .bg-white\\/10${SCOPE},
      .bg-white\\/15${SCOPE},
      .bg-white\\/20${SCOPE} {
        background-color: ${panelAltBg} !important;
      }

      [class*="hover:bg-slate-800"]:hover${SCOPE},
      [class*="hover:bg-slate-700"]:hover${SCOPE} {
        background-color: ${hoverBg} !important;
      }

      ::-webkit-scrollbar-thumb,
      *::-webkit-scrollbar-thumb {
        background-color: color-mix(in srgb, ${theme.mainColor} 42%, ${theme.subColor} 35%);
      }
      ::-webkit-scrollbar-thumb:hover,
      *::-webkit-scrollbar-thumb:hover {
        background-color: ${theme.mainColor};
      }
      ::-webkit-scrollbar-thumb:active,
      *::-webkit-scrollbar-thumb:active {
        background-color: ${theme.secondaryColor};
      }
      .custom-scrollbar::-webkit-scrollbar-thumb {
        background-color: color-mix(in srgb, ${theme.mainColor} 55%, ${theme.subColor} 45%);
      }

      ${lightExtras}
    `;

    const root = document.documentElement;
    root.style.removeProperty('--hot');
    root.style.removeProperty('--ember');
    root.style.removeProperty('--hot-soft');
    root.style.removeProperty('--text-color');
    root.style.removeProperty('--text-bg');
    root.style.removeProperty('--text-fill');
  } else {
    currentFullThemeStyleTag.innerHTML = '';
  }

  if (persist) {
    saveStoredTheme(theme ? theme.name : null);
  }

  window.dispatchEvent(new Event('storage'));
  window.dispatchEvent(new CustomEvent('fullThemeChanged', { detail: active.id }));
};

export function initializeActiveFullTheme(): void {
  const themeName = getStoredTheme();
  if (themeName) {
    const resolved = getThemeByName(themeName);
    if (resolved.name.toLowerCase() === themeName.toLowerCase() || resolved.id === themeName.toLowerCase()) {
      applyFullTheme(resolved, false);
      return;
    }
    // Stale theme name from an older theme list — clear it and apply the signature default.
    saveStoredTheme(null);
  }
  applyFullTheme(DEFAULT_THEME, false);
}
