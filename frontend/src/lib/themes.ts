export type ThemeCategory = 'Signature' | 'Neon' | 'Luxury' | 'Calm' | 'Light';

export interface Theme {
  name: string;
  tagline: string;
  category: ThemeCategory;
  bgColor: string;
  surfaceColor: string;
  surfaceAltColor: string;
  borderColor: string;
  mainColor: string;
  secondaryColor: string;
  caretColor: string;
  subColor: string;
  textColor: string;
  typedColor: string;
  errorColor: string;
  bgGradient: string;
  keyTextColor: string;
  isLight?: boolean;
}

export const THEMES: Theme[] = [
  {
    name: 'Obsidian Pulse',
    tagline: 'Midnight carbon lit by crimson rose and molten amber',
    category: 'Signature',
    bgColor: '#07080d',
    surfaceColor: '#111422',
    surfaceAltColor: '#0b0d17',
    borderColor: 'rgba(255, 46, 99, 0.22)',
    mainColor: '#ff2e63',
    secondaryColor: '#ff8c42',
    caretColor: '#ff2e63',
    subColor: '#64708a',
    textColor: '#f5f7ff',
    typedColor: '#ff5c8a',
    errorColor: '#ff4757',
    bgGradient:
      'radial-gradient(960px 560px at 12% -8%, rgba(255, 46, 99, 0.22), transparent 60%), radial-gradient(780px 500px at 92% 108%, rgba(255, 140, 66, 0.16), transparent 62%), radial-gradient(520px 360px at 52% 48%, rgba(120, 40, 140, 0.08), transparent 70%)',
    keyTextColor: '#ffffff',
  },
  {
    name: 'Cyber Kyoto',
    tagline: 'Electric indigo nights bathed in hyper-cyan and neon sakura',
    category: 'Neon',
    bgColor: '#070614',
    surfaceColor: '#11102a',
    surfaceAltColor: '#0b0a1f',
    borderColor: 'rgba(0, 240, 255, 0.24)',
    mainColor: '#00f0ff',
    secondaryColor: '#ff2a85',
    caretColor: '#00f0ff',
    subColor: '#6b6a96',
    textColor: '#ecf9ff',
    typedColor: '#5ef6ff',
    errorColor: '#ff3b6b',
    bgGradient:
      'radial-gradient(980px 560px at 10% 0%, rgba(0, 240, 255, 0.20), transparent 58%), radial-gradient(840px 540px at 94% 100%, rgba(255, 42, 133, 0.20), transparent 60%), radial-gradient(600px 420px at 55% 40%, rgba(88, 28, 235, 0.10), transparent 70%)',
    keyTextColor: '#041017',
  },
  {
    name: 'Emerald Matrix',
    tagline: 'Precision phosphor green over deep carbon forest glass',
    category: 'Signature',
    bgColor: '#050c09',
    surfaceColor: '#0c1a14',
    surfaceAltColor: '#07120e',
    borderColor: 'rgba(16, 245, 157, 0.22)',
    mainColor: '#10f59d',
    secondaryColor: '#06b6d4',
    caretColor: '#10f59d',
    subColor: '#4e7868',
    textColor: '#e6fff5',
    typedColor: '#34f5a8',
    errorColor: '#ff5370',
    bgGradient:
      'radial-gradient(920px 540px at 14% -6%, rgba(16, 245, 157, 0.18), transparent 60%), radial-gradient(760px 500px at 90% 108%, rgba(6, 182, 212, 0.16), transparent 62%), radial-gradient(500px 320px at 50% 50%, rgba(16, 185, 129, 0.06), transparent 70%)',
    keyTextColor: '#04150e',
  },
  {
    name: 'Solaris Gold',
    tagline: 'Burnished 24k gold and warm copper atop velvet espresso',
    category: 'Luxury',
    bgColor: '#0b0907',
    surfaceColor: '#17130e',
    surfaceAltColor: '#110e0a',
    borderColor: 'rgba(245, 185, 66, 0.25)',
    mainColor: '#f5b942',
    secondaryColor: '#e86f3a',
    caretColor: '#ffd166',
    subColor: '#7c7060',
    textColor: '#fbf6ec',
    typedColor: '#ffd166',
    errorColor: '#ef4444',
    bgGradient:
      'radial-gradient(900px 520px at 18% -10%, rgba(245, 185, 66, 0.20), transparent 58%), radial-gradient(760px 500px at 88% 106%, rgba(232, 111, 58, 0.16), transparent 62%), radial-gradient(480px 340px at 55% 45%, rgba(251, 191, 36, 0.06), transparent 72%)',
    keyTextColor: '#140e04',
  },
  {
    name: 'Amethyst Drift',
    tagline: 'Radiant orchid and rose nebula floating in twilight plum',
    category: 'Neon',
    bgColor: '#0b0716',
    surfaceColor: '#16102b',
    surfaceAltColor: '#100b21',
    borderColor: 'rgba(183, 123, 255, 0.26)',
    mainColor: '#b77bff',
    secondaryColor: '#ff6ec7',
    caretColor: '#d8b4fe',
    subColor: '#726596',
    textColor: '#f4edff',
    typedColor: '#c996ff',
    errorColor: '#fb7185',
    bgGradient:
      'radial-gradient(960px 560px at 12% -6%, rgba(183, 123, 255, 0.24), transparent 60%), radial-gradient(820px 520px at 92% 106%, rgba(255, 110, 199, 0.18), transparent 62%), radial-gradient(560px 380px at 48% 52%, rgba(99, 102, 241, 0.10), transparent 70%)',
    keyTextColor: '#120621',
  },
  {
    name: 'Arctic Frost',
    tagline: 'Crisp glacier sky and periwinkle aurora over Nordic slate',
    category: 'Calm',
    bgColor: '#0a111a',
    surfaceColor: '#121e2e',
    surfaceAltColor: '#0d1622',
    borderColor: 'rgba(56, 189, 248, 0.24)',
    mainColor: '#38bdf8',
    secondaryColor: '#818cf8',
    caretColor: '#7dd3fc',
    subColor: '#647b96',
    textColor: '#f0f7ff',
    typedColor: '#7dd3fc',
    errorColor: '#f43f5e',
    bgGradient:
      'radial-gradient(960px 540px at 14% -8%, rgba(56, 189, 248, 0.20), transparent 60%), radial-gradient(800px 500px at 90% 108%, rgba(129, 140, 248, 0.18), transparent 62%), radial-gradient(520px 340px at 50% 42%, rgba(14, 165, 233, 0.06), transparent 72%)',
    keyTextColor: '#04121f',
  },
  {
    name: 'Volcanic Ember',
    tagline: 'Magma orange and blazing gold radiating from dark basalt',
    category: 'Neon',
    bgColor: '#0e0706',
    surfaceColor: '#1b100d',
    surfaceAltColor: '#140b09',
    borderColor: 'rgba(255, 90, 31, 0.26)',
    mainColor: '#ff5a1f',
    secondaryColor: '#ffb703',
    caretColor: '#ff7b3b',
    subColor: '#876860',
    textColor: '#fff4ee',
    typedColor: '#ff8a4c',
    errorColor: '#ff2e4c',
    bgGradient:
      'radial-gradient(960px 540px at 12% -6%, rgba(255, 90, 31, 0.24), transparent 58%), radial-gradient(820px 520px at 92% 106%, rgba(255, 183, 3, 0.17), transparent 60%), radial-gradient(540px 340px at 50% 55%, rgba(220, 38, 38, 0.10), transparent 72%)',
    keyTextColor: '#190702',
  },
  {
    name: 'Matcha Zen',
    tagline: 'Ceremonial matcha and yuzu warmth in calm moss charcoal',
    category: 'Calm',
    bgColor: '#0e1410',
    surfaceColor: '#17211a',
    surfaceAltColor: '#121a14',
    borderColor: 'rgba(143, 209, 120, 0.22)',
    mainColor: '#8fd178',
    secondaryColor: '#e8c56b',
    caretColor: '#a8e094',
    subColor: '#6b7f6c',
    textColor: '#f1f5ea',
    typedColor: '#a5e08e',
    errorColor: '#e06c75',
    bgGradient:
      'radial-gradient(920px 540px at 14% -8%, rgba(143, 209, 120, 0.17), transparent 60%), radial-gradient(780px 500px at 90% 108%, rgba(232, 197, 107, 0.13), transparent 62%), radial-gradient(480px 320px at 50% 50%, rgba(134, 190, 120, 0.05), transparent 72%)',
    keyTextColor: '#0b1709',
  },
  {
    name: 'Crimson Synth',
    tagline: 'Laser fuchsia and ultraviolet pulse across velvet retrowave',
    category: 'Neon',
    bgColor: '#100614',
    surfaceColor: '#1c0d24',
    surfaceAltColor: '#15091b',
    borderColor: 'rgba(244, 63, 142, 0.28)',
    mainColor: '#f43f8e',
    secondaryColor: '#7c3aed',
    caretColor: '#ff63a8',
    subColor: '#84628f',
    textColor: '#fceeff',
    typedColor: '#ff70b4',
    errorColor: '#ff3b3b',
    bgGradient:
      'radial-gradient(980px 560px at 10% -4%, rgba(244, 63, 142, 0.24), transparent 58%), radial-gradient(840px 520px at 92% 106%, rgba(124, 58, 237, 0.24), transparent 60%), radial-gradient(560px 380px at 50% 48%, rgba(219, 39, 119, 0.08), transparent 70%)',
    keyTextColor: '#ffffff',
  },
  {
    name: 'Porcelain Daylight',
    tagline: 'Gallery alabaster with crisp cobalt ink and warm coral light',
    category: 'Light',
    bgColor: '#f6f4ef',
    surfaceColor: '#ffffff',
    surfaceAltColor: '#ebe7df',
    borderColor: 'rgba(20, 24, 36, 0.12)',
    mainColor: '#2563eb',
    secondaryColor: '#f97316',
    caretColor: '#2563eb',
    subColor: '#878e9e',
    textColor: '#141824',
    typedColor: '#1d4ed8',
    errorColor: '#dc2626',
    bgGradient:
      'radial-gradient(960px 540px at 12% -6%, rgba(37, 99, 235, 0.11), transparent 60%), radial-gradient(820px 520px at 94% 106%, rgba(249, 115, 22, 0.10), transparent 60%), radial-gradient(520px 360px at 50% 45%, rgba(255, 255, 255, 0.70), transparent 70%)',
    keyTextColor: '#ffffff',
    isLight: true,
  },
];

export const DEFAULT_THEME = THEMES[0];
