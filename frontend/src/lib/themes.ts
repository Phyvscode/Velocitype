export type ThemeCategory = 'Neon' | 'Atmospheric' | 'Cosmic' | 'Artisan' | 'Light';

export type ThemeId =
  | 'synthwave-horizon'
  | 'abyssal-biolume'
  | 'singularity'
  | 'kyoto-neon-rain'
  | 'paper-and-ink'
  | 'midnight-espresso'
  | 'moonlit-bamboo'
  | 'velvet-nebula'
  | 'golden-hour'
  | 'sakura-paper';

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
    tagline: 'Monochrome event horizon framed by a blinding white photon ring',
    category: 'Cosmic',
    bgColor: '#030304',
    surfaceColor: '#0d0d10',
    surfaceAltColor: '#16161b',
    borderColor: 'rgba(255, 255, 255, 0.22)',
    mainColor: '#ffffff',
    secondaryColor: '#a1a1aa',
    caretColor: '#ffffff',
    subColor: '#73737d',
    textColor: '#fafafa',
    typedColor: '#ffffff',
    errorColor: '#ff4545',
    bgGradient:
      'radial-gradient(760px 480px at 50% 50%, rgba(255, 255, 255, 0.085), transparent 62%), radial-gradient(640px 420px at 20% 18%, rgba(255, 255, 255, 0.045), transparent 65%), radial-gradient(640px 420px at 82% 84%, rgba(161, 161, 170, 0.055), transparent 65%)',
    keyTextColor: '#050506',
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
    id: 'paper-and-ink',
    bgPattern: 'paper-and-ink',
    name: 'Paper & Ink',
    tagline: 'Textured cotton rag paper with sumi-e ink strokes and crimson seal accents',
    category: 'Light',
    bgColor: '#f3ede0',
    surfaceColor: '#faf6ec',
    surfaceAltColor: '#e8dfce',
    borderColor: 'rgba(26, 23, 20, 0.22)',
    mainColor: '#1a1714',
    secondaryColor: '#5c5346',
    caretColor: '#1a1714',
    subColor: '#786e60',
    textColor: '#151311',
    typedColor: '#151311',
    errorColor: '#b91c1c',
    bgGradient:
      'radial-gradient(880px 560px at 50% 42%, rgba(255, 253, 247, 0.72), transparent 72%), radial-gradient(1200px 800px at 50% 50%, transparent 52%, rgba(138, 120, 92, 0.16) 100%)',
    keyTextColor: '#faf6ec',
    isLight: true,
  },
  {
    id: 'midnight-espresso',
    bgPattern: 'midnight-espresso',
    name: 'Midnight Espresso',
    tagline: 'Candlelit dark walnut study with golden crema glow and rising steam',
    category: 'Artisan',
    bgColor: '#100c0a',
    surfaceColor: '#1b1410',
    surfaceAltColor: '#140f0c',
    borderColor: 'rgba(229, 169, 98, 0.24)',
    mainColor: '#e5a962',
    secondaryColor: '#c47a47',
    caretColor: '#f5cb8d',
    subColor: '#8d7766',
    textColor: '#f7ece1',
    typedColor: '#f2c387',
    errorColor: '#e85d5d',
    bgGradient:
      'radial-gradient(820px 520px at 22% 18%, rgba(229, 169, 98, 0.16), transparent 62%), radial-gradient(760px 500px at 84% 88%, rgba(196, 122, 71, 0.18), transparent 64%), radial-gradient(560px 420px at 50% 50%, rgba(120, 72, 36, 0.08), transparent 70%)',
    keyTextColor: '#170e07',
  },
  {
    id: 'moonlit-bamboo',
    bgPattern: 'moonlit-bamboo',
    name: 'Moonlit Bamboo',
    tagline: 'Misty full moon shining through swaying bamboo silhouettes and fireflies',
    category: 'Atmospheric',
    bgColor: '#070e14',
    surfaceColor: '#0e1a24',
    surfaceAltColor: '#0a141c',
    borderColor: 'rgba(136, 242, 220, 0.22)',
    mainColor: '#88f2dc',
    secondaryColor: '#93c5fd',
    caretColor: '#a7f3d0',
    subColor: '#5c7c89',
    textColor: '#edf8f6',
    typedColor: '#a3f7e5',
    errorColor: '#fb7185',
    bgGradient:
      'radial-gradient(860px 520px at 82% 16%, rgba(186, 230, 253, 0.18), transparent 62%), radial-gradient(820px 480px at 14% 92%, rgba(136, 242, 220, 0.14), transparent 64%)',
    keyTextColor: '#051518',
  },
  {
    id: 'velvet-nebula',
    bgPattern: 'velvet-nebula',
    name: 'Velvet Nebula',
    tagline: 'Luminous orchid-violet and rose-gold cosmic clouds sparkling with diamond starlight',
    category: 'Cosmic',
    bgColor: '#090514',
    surfaceColor: '#150d29',
    surfaceAltColor: '#0e081d',
    borderColor: 'rgba(212, 165, 255, 0.28)',
    mainColor: '#d4a5ff',
    secondaryColor: '#ff7eb6',
    caretColor: '#f0d9ff',
    subColor: '#8d7db0',
    textColor: '#f8f4ff',
    typedColor: '#e2c4ff',
    errorColor: '#ff5c8a',
    bgGradient:
      'radial-gradient(960px 580px at 22% 18%, rgba(168, 85, 247, 0.28), transparent 62%), radial-gradient(860px 540px at 78% 76%, rgba(255, 126, 182, 0.22), transparent 62%), radial-gradient(640px 420px at 52% 46%, rgba(255, 214, 153, 0.09), transparent 64%), radial-gradient(760px 480px at 84% 16%, rgba(99, 102, 241, 0.20), transparent 66%)',
    keyTextColor: '#140826',
  },
  {
    id: 'golden-hour',
    bgPattern: 'golden-hour',
    name: 'Golden Hour',
    tagline: 'Warm amber sun sinking behind layered twilight mountain ridges and dusk mist',
    category: 'Atmospheric',
    bgColor: '#0f0b18',
    surfaceColor: '#1b1428',
    surfaceAltColor: '#140e20',
    borderColor: 'rgba(255, 179, 71, 0.26)',
    mainColor: '#ffb347',
    secondaryColor: '#ff6b8b',
    caretColor: '#ffd07b',
    subColor: '#9886a3',
    textColor: '#fff7ed',
    typedColor: '#ffd08a',
    errorColor: '#ff4d6d',
    bgGradient:
      'radial-gradient(900px 520px at 50% 72%, rgba(255, 179, 71, 0.24), transparent 62%), radial-gradient(760px 480px at 76% 52%, rgba(255, 107, 139, 0.19), transparent 64%), radial-gradient(860px 520px at 20% 10%, rgba(109, 40, 217, 0.18), transparent 66%)',
    keyTextColor: '#1c1008',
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
