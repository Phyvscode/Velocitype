export type ThemeCategory = 'Neon' | 'Atmospheric' | 'Cosmic' | 'Artisan' | 'Light';

export type ThemeId =
  | 'synthwave-horizon'
  | 'abyssal-biolume'
  | 'singularity'
  | 'boreal-curtains'
  | 'kyoto-neon-rain'
  | 'kintsugi-gold'
  | 'magma-caldera'
  | 'botanical-blueprint'
  | 'sakura-paper'
  | 'solarpunk-conservatory';

export interface Theme {
  id: ThemeId;
  bgPattern: ThemeId;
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
    id: 'synthwave-horizon',
    bgPattern: 'synthwave-horizon',
    name: 'Synthwave Horizon',
    tagline: 'Retro-futurist striped sun rising over an endless neon laser grid',
    category: 'Neon',
    bgColor: '#090414',
    surfaceColor: '#160b29',
    surfaceAltColor: '#0e071c',
    borderColor: 'rgba(255, 42, 133, 0.28)',
    mainColor: '#ff2a85',
    secondaryColor: '#00f0ff',
    caretColor: '#00f0ff',
    subColor: '#7a6899',
    textColor: '#fdf2ff',
    typedColor: '#ff70b3',
    errorColor: '#ff4d4d',
    bgGradient:
      'radial-gradient(960px 540px at 50% 62%, rgba(255, 42, 133, 0.22), transparent 62%), radial-gradient(800px 460px at 14% 12%, rgba(124, 58, 237, 0.22), transparent 60%), radial-gradient(760px 420px at 88% 18%, rgba(0, 240, 255, 0.14), transparent 62%)',
    keyTextColor: '#ffffff',
  },
  {
    id: 'abyssal-biolume',
    bgPattern: 'abyssal-biolume',
    name: 'Abyssal Biolume',
    tagline: 'Midnight ocean trench lit by swaying caustics and glowing plankton',
    category: 'Atmospheric',
    bgColor: '#020b14',
    surfaceColor: '#071b2b',
    surfaceAltColor: '#04121e',
    borderColor: 'rgba(0, 245, 212, 0.24)',
    mainColor: '#00f5d4',
    secondaryColor: '#38bdf8',
    caretColor: '#00f5d4',
    subColor: '#4c7b91',
    textColor: '#e6fffb',
    typedColor: '#5efce4',
    errorColor: '#ff5c77',
    bgGradient:
      'radial-gradient(900px 560px at 50% -10%, rgba(56, 189, 248, 0.20), transparent 62%), radial-gradient(740px 480px at 16% 88%, rgba(0, 245, 212, 0.15), transparent 64%), radial-gradient(640px 420px at 88% 72%, rgba(14, 165, 233, 0.14), transparent 65%)',
    keyTextColor: '#021518',
  },
  {
    id: 'singularity',
    bgPattern: 'singularity',
    name: 'Singularity',
    tagline: 'Deep cosmic void orbiting a golden-violet accretion disk',
    category: 'Cosmic',
    bgColor: '#04040a',
    surfaceColor: '#100f1f',
    surfaceAltColor: '#080812',
    borderColor: 'rgba(255, 183, 3, 0.26)',
    mainColor: '#ffb703',
    secondaryColor: '#a855f7',
    caretColor: '#ffd166',
    subColor: '#726f94',
    textColor: '#f8f7ff',
    typedColor: '#ffd166',
    errorColor: '#ff4757',
    bgGradient:
      'radial-gradient(840px 520px at 50% 50%, rgba(255, 183, 3, 0.11), transparent 60%), radial-gradient(780px 480px at 18% 20%, rgba(168, 85, 247, 0.20), transparent 64%), radial-gradient(700px 460px at 86% 84%, rgba(99, 102, 241, 0.16), transparent 64%)',
    keyTextColor: '#170f02',
  },
  {
    id: 'boreal-curtains',
    bgPattern: 'boreal-curtains',
    name: 'Boreal Curtains',
    tagline: 'Flowing emerald and indigo Northern Lights rippling over Arctic skies',
    category: 'Atmospheric',
    bgColor: '#040c16',
    surfaceColor: '#0b1929',
    surfaceAltColor: '#07111d',
    borderColor: 'rgba(46, 242, 177, 0.24)',
    mainColor: '#2ef2b1',
    secondaryColor: '#818cf8',
    caretColor: '#6ee7b7',
    subColor: '#5c7c96',
    textColor: '#eef9ff',
    typedColor: '#5bf7c3',
    errorColor: '#fb7185',
    bgGradient:
      'radial-gradient(960px 520px at 22% 8%, rgba(46, 242, 177, 0.18), transparent 62%), radial-gradient(860px 520px at 78% 12%, rgba(129, 140, 248, 0.19), transparent 62%), radial-gradient(700px 440px at 50% 100%, rgba(14, 165, 233, 0.12), transparent 65%)',
    keyTextColor: '#041912',
  },
  {
    id: 'kyoto-neon-rain',
    bgPattern: 'kyoto-neon-rain',
    name: 'Kyoto Neon Rain',
    tagline: 'Diagonal electric rain cascading past glowing cyberpunk street lanterns',
    category: 'Neon',
    bgColor: '#070614',
    surfaceColor: '#11102a',
    surfaceAltColor: '#0b0a1f',
    borderColor: 'rgba(0, 229, 255, 0.25)',
    mainColor: '#00e5ff',
    secondaryColor: '#ff3366',
    caretColor: '#00e5ff',
    subColor: '#6b6a96',
    textColor: '#eef8ff',
    typedColor: '#61f0ff',
    errorColor: '#ff3366',
    bgGradient:
      'radial-gradient(820px 540px at 12% 16%, rgba(0, 229, 255, 0.18), transparent 60%), radial-gradient(820px 540px at 90% 24%, rgba(255, 51, 102, 0.18), transparent 60%), radial-gradient(640px 420px at 50% 96%, rgba(109, 40, 217, 0.16), transparent 64%)',
    keyTextColor: '#04131a',
  },
  {
    id: 'kintsugi-gold',
    bgPattern: 'kintsugi-gold',
    name: 'Kintsugi Gold',
    tagline: 'Dark matte ceramic lacquer mended with shimmering 24k gold seams',
    category: 'Artisan',
    bgColor: '#0a0908',
    surfaceColor: '#171411',
    surfaceAltColor: '#100e0c',
    borderColor: 'rgba(245, 196, 81, 0.26)',
    mainColor: '#f5c451',
    secondaryColor: '#d97706',
    caretColor: '#ffe08a',
    subColor: '#827768',
    textColor: '#fbf6ec',
    typedColor: '#ffd977',
    errorColor: '#ef4444',
    bgGradient:
      'radial-gradient(920px 520px at 20% 10%, rgba(245, 196, 81, 0.13), transparent 62%), radial-gradient(780px 480px at 84% 92%, rgba(217, 119, 6, 0.13), transparent 64%)',
    keyTextColor: '#181004',
  },
  {
    id: 'magma-caldera',
    bgPattern: 'magma-caldera',
    name: 'Magma Caldera',
    tagline: 'Glowing volcanic magma veins and rising embers beneath basalt crust',
    category: 'Atmospheric',
    bgColor: '#0c0505',
    surfaceColor: '#1b0d0b',
    surfaceAltColor: '#130807',
    borderColor: 'rgba(255, 90, 31, 0.28)',
    mainColor: '#ff5a1f',
    secondaryColor: '#ffbe0b',
    caretColor: '#ffbe0b',
    subColor: '#8c6960',
    textColor: '#fff3ec',
    typedColor: '#ff904d',
    errorColor: '#ff2e4c',
    bgGradient:
      'radial-gradient(920px 500px at 50% 105%, rgba(255, 90, 31, 0.28), transparent 62%), radial-gradient(720px 420px at 14% 78%, rgba(220, 38, 38, 0.18), transparent 64%), radial-gradient(660px 420px at 88% 82%, rgba(255, 190, 11, 0.14), transparent 66%)',
    keyTextColor: '#1a0602',
  },
  {
    id: 'botanical-blueprint',
    bgPattern: 'botanical-blueprint',
    name: 'Botanical Blueprint',
    tagline: 'Prussian drafting blueprint with dual grids and orbiting compass arcs',
    category: 'Artisan',
    bgColor: '#061428',
    surfaceColor: '#0c203c',
    surfaceAltColor: '#08182e',
    borderColor: 'rgba(56, 217, 255, 0.26)',
    mainColor: '#38d9ff',
    secondaryColor: '#fbbf24',
    caretColor: '#fbbf24',
    subColor: '#698bb0',
    textColor: '#eef6ff',
    typedColor: '#7be7ff',
    errorColor: '#ff5c77',
    bgGradient:
      'radial-gradient(900px 540px at 80% 16%, rgba(56, 217, 255, 0.16), transparent 62%), radial-gradient(760px 480px at 16% 88%, rgba(251, 191, 36, 0.10), transparent 64%)',
    keyTextColor: '#041426',
  },
  {
    id: 'sakura-paper',
    bgPattern: 'sakura-paper',
    name: 'Sakura Paper',
    tagline: 'Warm Japanese washi paper dusted with softly drifting cherry petals',
    category: 'Light',
    bgColor: '#faf4ee',
    surfaceColor: '#fffcf9',
    surfaceAltColor: '#f1e7de',
    borderColor: 'rgba(214, 51, 108, 0.20)',
    mainColor: '#d6336c',
    secondaryColor: '#f97316',
    caretColor: '#d6336c',
    subColor: '#8d7a82',
    textColor: '#1f1722',
    typedColor: '#c2255c',
    errorColor: '#dc2626',
    bgGradient:
      'radial-gradient(920px 540px at 14% 8%, rgba(244, 114, 182, 0.18), transparent 62%), radial-gradient(820px 500px at 88% 92%, rgba(251, 146, 60, 0.15), transparent 62%), radial-gradient(560px 380px at 50% 45%, rgba(255, 255, 255, 0.72), transparent 72%)',
    keyTextColor: '#ffffff',
    isLight: true,
  },
  {
    id: 'solarpunk-conservatory',
    bgPattern: 'solarpunk-conservatory',
    name: 'Solarpunk Conservatory',
    tagline: 'Sunlit greenhouse arches bathed in botanical emerald and warm gold rays',
    category: 'Light',
    bgColor: '#f3f7f2',
    surfaceColor: '#fcfffb',
    surfaceAltColor: '#e4ede2',
    borderColor: 'rgba(5, 150, 105, 0.22)',
    mainColor: '#059669',
    secondaryColor: '#d97706',
    caretColor: '#059669',
    subColor: '#677d70',
    textColor: '#10241b',
    typedColor: '#047857',
    errorColor: '#dc2626',
    bgGradient:
      'radial-gradient(940px 560px at 82% -6%, rgba(251, 191, 36, 0.20), transparent 62%), radial-gradient(840px 520px at 12% 96%, rgba(16, 185, 129, 0.17), transparent 62%), radial-gradient(560px 380px at 50% 50%, rgba(255, 255, 255, 0.65), transparent 72%)',
    keyTextColor: '#ffffff',
    isLight: true,
  },
];

export const DEFAULT_THEME = THEMES[0];

export function getThemeByName(name: string | null | undefined): Theme {
  if (!name) return DEFAULT_THEME;
  const target = name.trim().toLowerCase();
  return (
    THEMES.find((t) => t.name.toLowerCase() === target || t.id === target) ??
    DEFAULT_THEME
  );
}
