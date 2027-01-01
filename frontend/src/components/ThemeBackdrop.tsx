import { useEffect, useState } from 'react';
import { getThemeByName, type ThemeId } from '@/lib/themes';
import { getStoredTheme } from '@/lib/colors';
import SingularityBackdrop from './SingularityBackdrop';

interface ThemeBackdropProps {
  themeId?: ThemeId;
  preview?: boolean;
}

const ABYSSAL_ORBS = [
  { left: '10%', size: 8, dur: '15s', delay: '0s' },
  { left: '22%', size: 12, dur: '19s', delay: '-6s' },
  { left: '36%', size: 6, dur: '14s', delay: '-3s' },
  { left: '54%', size: 10, dur: '21s', delay: '-11s' },
  { left: '68%', size: 7, dur: '16s', delay: '-8s' },
  { left: '80%', size: 14, dur: '22s', delay: '-4s' },
  { left: '91%', size: 9, dur: '17s', delay: '-13s' },
];

const KYOTO_RAIN = [
  { left: '12%', dur: '2.4s', delay: '0s', color: 'rgba(0, 229, 255, 0.8)' },
  { left: '24%', dur: '2.1s', delay: '-1.1s', color: 'rgba(255, 51, 102, 0.7)' },
  { left: '38%', dur: '2.8s', delay: '-0.6s', color: 'rgba(0, 229, 255, 0.7)' },
  { left: '52%', dur: '2.3s', delay: '-1.8s', color: 'rgba(192, 132, 252, 0.65)' },
  { left: '66%', dur: '2.6s', delay: '-0.9s', color: 'rgba(0, 229, 255, 0.75)' },
  { left: '79%', dur: '2.2s', delay: '-1.4s', color: 'rgba(255, 51, 102, 0.8)' },
  { left: '92%', dur: '2.5s', delay: '-0.3s', color: 'rgba(0, 229, 255, 0.7)' },
  { left: '104%', dur: '2.7s', delay: '-1.7s', color: 'rgba(255, 51, 102, 0.65)' },
];

const SAKURA_PETALS = [
  { left: '6%', dur: '13s', delay: '0s' },
  { left: '18%', dur: '16s', delay: '-5s' },
  { left: '34%', dur: '14s', delay: '-9s' },
  { left: '50%', dur: '17s', delay: '-3s' },
  { left: '66%', dur: '12.5s', delay: '-7s' },
  { left: '80%', dur: '15.5s', delay: '-2s' },
  { left: '92%', dur: '14.5s', delay: '-11s' },
];

const ESPRESSO_BOKEH = [
  { left: '14%', top: '24%', size: 120, dur: '14s', delay: '0s' },
  { left: '74%', top: '64%', size: 150, dur: '18s', delay: '-6s' },
  { left: '32%', top: '76%', size: 90, dur: '16s', delay: '-3s' },
  { left: '82%', top: '22%', size: 110, dur: '15s', delay: '-9s' },
  { left: '54%', top: '42%', size: 80, dur: '13s', delay: '-5s' },
];

const MOONLIT_FIREFLIES = [
  { left: '18%', top: '62%', size: 4, dur: '7s', delay: '0s' },
  { left: '28%', top: '38%', size: 3, dur: '9s', delay: '-3s' },
  { left: '46%', top: '74%', size: 5, dur: '8s', delay: '-5s' },
  { left: '62%', top: '52%', size: 3.5, dur: '10s', delay: '-2s' },
  { left: '76%', top: '68%', size: 4.5, dur: '7.5s', delay: '-6s' },
  { left: '86%', top: '42%', size: 3, dur: '8.5s', delay: '-4s' },
];

const GOLDEN_MOTES = [
  { left: '18%', top: '72%', size: 4, dur: '11s', delay: '0s' },
  { left: '34%', top: '62%', size: 3.5, dur: '13s', delay: '-4s' },
  { left: '48%', top: '76%', size: 5, dur: '10s', delay: '-2s' },
  { left: '64%', top: '58%', size: 3.5, dur: '12s', delay: '-6s' },
  { left: '78%', top: '70%', size: 4.5, dur: '14s', delay: '-8s' },
  { left: '86%', top: '64%', size: 3, dur: '11.5s', delay: '-3s' },
];

const SYNTHWAVE_RAYS = [-660, -520, -390, -275, -170, -80, 0, 80, 170, 275, 390, 520, 660];
const SYNTHWAVE_H_LINES = [0, 0.14, 0.28, 0.42, 0.56, 0.70, 0.84];

const NEBULA_STARS: Array<[number, number, number, 'w' | 'b' | 'g' | 'r']> = [
  [84, 92, 1.5, 'w'], [148, 172, 2.0, 'b'], [216, 86, 1.3, 'w'],
  [274, 210, 2.2, 'r'], [342, 118, 1.6, 'g'], [412, 64, 1.4, 'b'],
  [486, 196, 1.9, 'w'], [548, 112, 1.5, 'b'], [612, 242, 1.7, 'r'],
  [688, 84, 2.1, 'g'], [754, 184, 1.4, 'b'], [822, 128, 2.1, 'w'],
  [894, 214, 1.6, 'r'], [966, 98, 1.8, 'b'], [1042, 168, 1.5, 'w'],
  [1118, 114, 1.9, 'g'], [116, 364, 1.6, 'b'], [238, 412, 1.3, 'w'],
  [318, 528, 1.9, 'r'], [428, 446, 1.5, 'g'], [534, 572, 1.7, 'b'],
  [648, 468, 1.4, 'w'], [738, 586, 2.0, 'r'], [832, 438, 1.6, 'b'],
  [924, 542, 1.8, 'w'], [1018, 476, 1.4, 'g'], [1096, 568, 1.9, 'b'],
  [168, 598, 1.5, 'w'], [598, 344, 1.3, 'g'], [864, 326, 1.5, 'b'],
];

const NEBULA_DIAMONDS: Array<{ x: number; y: number; s: number; color: string; glow: 'w' | 'b' | 'g' | 'r'; delay: string }> = [
  { x: 196, y: 158, s: 13, color: '#ffffff', glow: 'b', delay: '0s' },
  { x: 462, y: 132, s: 10, color: '#eef2ff', glow: 'b', delay: '-1.4s' },
  { x: 718, y: 248, s: 14, color: '#fff5fa', glow: 'r', delay: '-2.6s' },
  { x: 962, y: 164, s: 11, color: '#fff8e1', glow: 'g', delay: '-0.8s' },
  { x: 294, y: 462, s: 12, color: '#f4f7ff', glow: 'w', delay: '-3.1s' },
  { x: 842, y: 486, s: 11, color: '#fff1f7', glow: 'r', delay: '-1.9s' },
  { x: 1068, y: 382, s: 9.5, color: '#ffffff', glow: 'b', delay: '-2.2s' },
  { x: 586, y: 92, s: 11.5, color: '#e0f2fe', glow: 'b', delay: '-1.1s' },
  { x: 118, y: 274, s: 10, color: '#fff9ea', glow: 'g', delay: '-2.9s' },
  { x: 642, y: 548, s: 10.5, color: '#f5f3ff', glow: 'w', delay: '-0.5s' },
];

export default function ThemeBackdrop({ themeId, preview = false }: ThemeBackdropProps) {
  const [activeId, setActiveId] = useState<ThemeId>(() => {
    if (themeId) return themeId;
    return getThemeByName(getStoredTheme()).id;
  });

  useEffect(() => {
    if (themeId) {
      setActiveId(themeId);
      return;
    }
    const sync = (ev?: Event) => {
      const detail = (ev as CustomEvent | undefined)?.detail;
      setActiveId(getThemeByName(typeof detail === 'string' ? detail : getStoredTheme()).id);
    };
    sync();
    window.addEventListener('fullThemeChanged', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('fullThemeChanged', sync);
      window.removeEventListener('storage', sync);
    };
  }, [themeId]);

  const id = themeId ?? activeId;
  const sfx = preview ? 'prev' : 'bg';
  const cls = `theme-backdrop ${preview ? 'tb-preview' : ''}`;

  switch (id) {
    case 'synthwave-horizon':
      return (
        <div className={`${cls} tb-synthwave`} aria-hidden="true">
          <div className="tb-layer tb-sw-stars" />
          <svg
            className="tb-sw-scene"
            viewBox="0 0 1200 700"
            preserveAspectRatio="xMidYMax slice"
            fill="none"
          >
            <defs>
              <linearGradient id={`sw-sun-${sfx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff380" />
                <stop offset="38%" stopColor="#ff8c24" />
                <stop offset="76%" stopColor="#ff2a85" />
                <stop offset="100%" stopColor="#7c3aed" />
              </linearGradient>
              <linearGradient id={`sw-glow-${sfx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff2a85" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#090414" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`sw-floor-${sfx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1b0a33" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#0b0418" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#090414" stopOpacity="1" />
              </linearGradient>
              <linearGradient id={`sw-line-${sfx}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ff2a85" stopOpacity="0" />
                <stop offset="28%" stopColor="#ff2a85" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#00f0ff" stopOpacity="0.95" />
                <stop offset="72%" stopColor="#ff2a85" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#ff2a85" stopOpacity="0" />
              </linearGradient>
              <clipPath id={`sw-sun-clip-${sfx}`}>
                <circle cx="600" cy="340" r="142" />
              </clipPath>
              <clipPath id={`sw-horizon-clip-${sfx}`}>
                <rect x="0" y="0" width="1200" height="425" />
              </clipPath>
            </defs>

            {/* Ambient horizon aura behind sun */}
            <ellipse cx="600" cy="410" rx="460" ry="150" fill={`url(#sw-glow-${sfx})`} />

            {/* Crisp clipped retro sun (no CSS mask flicker) */}
            <g clipPath={`url(#sw-horizon-clip-${sfx})`} className="tb-sw-sun-group">
              <circle
                cx="600"
                cy="340"
                r="142"
                fill={`url(#sw-sun-${sfx})`}
                clipPath={`url(#sw-sun-clip-${sfx})`}
                opacity="0.72"
              />
              {/* Clean cutout bands matching sky color */}
              <rect x="440" y="314" width="320" height="7" fill="#0c0519" opacity="0.82" />
              <rect x="440" y="338" width="320" height="10" fill="#0c0519" opacity="0.86" />
              <rect x="440" y="366" width="320" height="13" fill="#0c0519" opacity="0.9" />
              <rect x="440" y="396" width="320" height="17" fill="#0c0519" opacity="0.94" />
            </g>

            {/* Distant neon mountain silhouettes */}
            <path
              d="M0 425 L95 362 L175 394 L270 330 L358 386 L430 356 L498 425 Z"
              fill="#110622"
              stroke="#ff2a85"
              strokeOpacity="0.35"
              strokeWidth="1.2"
            />
            <path
              d="M702 425 L784 352 L862 392 L954 322 L1048 378 L1128 352 L1200 404 L1200 425 Z"
              fill="#110622"
              stroke="#00f0ff"
              strokeOpacity="0.32"
              strokeWidth="1.2"
            />

            {/* Solid synthwave floor */}
            <rect x="0" y="425" width="1200" height="275" fill={`url(#sw-floor-${sfx})`} />

            {/* Crisp vanishing-point cyan rays */}
            <g stroke="#00f0ff" strokeOpacity="0.34" strokeWidth="1.2">
              {SYNTHWAVE_RAYS.map((dx, i) => (
                <line key={i} x1="600" y1="425" x2={600 + dx * 1.95} y2="700" />
              ))}
            </g>

            {/* Horizontal magenta perspective lines (static in preview cards for zero CPU) */}
            <g stroke="#ff2a85" strokeWidth="1.4">
              {preview
                ? SYNTHWAVE_H_LINES.map((offset, i) => {
                    const y = 425 + Math.pow(offset, 1.8) * 275;
                    return (
                      <line
                        key={i}
                        x1="0"
                        y1={y}
                        x2="1200"
                        y2={y}
                        strokeOpacity={0.18 + offset * 0.42}
                      />
                    );
                  })
                : SYNTHWAVE_H_LINES.map((offset, i) => (
                    <line key={i} x1="0" y1="425" x2="1200" y2="425" strokeOpacity="0">
                      <animate
                        attributeName="y1"
                        values="425;700"
                        dur="4.8s"
                        begin={`-${(offset * 4.8).toFixed(2)}s`}
                        repeatCount="indefinite"
                        calcMode="spline"
                        keySplines="0.55 0 0.9 0.45"
                        keyTimes="0;1"
                      />
                      <animate
                        attributeName="y2"
                        values="425;700"
                        dur="4.8s"
                        begin={`-${(offset * 4.8).toFixed(2)}s`}
                        repeatCount="indefinite"
                        calcMode="spline"
                        keySplines="0.55 0 0.9 0.45"
                        keyTimes="0;1"
                      />
                      <animate
                        attributeName="stroke-opacity"
                        values="0.06;0.58;0.18"
                        keyTimes="0;0.55;1"
                        dur="4.8s"
                        begin={`-${(offset * 4.8).toFixed(2)}s`}
                        repeatCount="indefinite"
                      />
                    </line>
                  ))}
            </g>

            {/* Crisp glowing horizon beam */}
            <line x1="0" y1="425" x2="1200" y2="425" stroke={`url(#sw-line-${sfx})`} strokeWidth="2.4" />
          </svg>
        </div>
      );

    case 'abyssal-biolume':
      return (
        <div className={`${cls} tb-abyssal`} aria-hidden="true">
          <div className="tb-ab-ray r1" />
          <div className="tb-ab-ray r2" />
          <div className="tb-ab-ray r3" />
          {ABYSSAL_ORBS.map((o, i) => (
            <span
              key={i}
              className="tb-ab-orb"
              style={{
                left: o.left,
                width: `${preview ? Math.max(4, o.size * 0.6) : o.size}px`,
                height: `${preview ? Math.max(4, o.size * 0.6) : o.size}px`,
                animationDuration: o.dur,
                animationDelay: o.delay,
              }}
            />
          ))}
        </div>
      );

    case 'singularity':
      return (
        <div className={`${cls} tb-singularity`} aria-hidden="true">
          <SingularityBackdrop preview={preview} />
        </div>
      );

    case 'kyoto-neon-rain':
      return (
        <div className={`${cls} tb-kyoto`} aria-hidden="true">
          <div className="tb-ky-lantern l1" />
          <div className="tb-ky-lantern l2" />
          {KYOTO_RAIN.map((r, i) => (
            <span
              key={i}
              className="tb-ky-rain"
              style={{
                left: r.left,
                background: `linear-gradient(180deg, transparent, ${r.color})`,
                animationDuration: r.dur,
                animationDelay: r.delay,
              }}
            />
          ))}
        </div>
      );

    case 'paper-and-ink':
      return (
        <div className={`${cls} tb-paper-ink`} aria-hidden="true">
          <div className="tb-layer tb-pi-grain" />
          <div className="tb-layer tb-pi-rules" />
          <div className="tb-layer tb-pi-vignette" />
          <svg className="tb-pi-svg" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" fill="none">
            <defs>
              <linearGradient id={`pi-wash-${sfx}`} x1="0" y1="0" x2="1" y2="0.4">
                <stop offset="0%" stopColor="#1a1714" stopOpacity="0.22" />
                <stop offset="48%" stopColor="#1a1714" stopOpacity="0.11" />
                <stop offset="100%" stopColor="#1a1714" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id={`pi-stroke-${sfx}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#1a1714" stopOpacity="0.2" />
                <stop offset="65%" stopColor="#3c352d" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#1a1714" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Calligraphic sumi-e sweeping brush arc */}
            <path
              d="M-30 560 C180 510, 320 420, 560 445 C780 468, 950 320, 1230 270"
              stroke={`url(#pi-wash-${sfx})`}
              strokeWidth="44"
              strokeLinecap="round"
            />
            <path
              d="M-20 582 C195 538, 330 448, 565 468 C780 486, 970 355, 1230 302"
              stroke={`url(#pi-stroke-${sfx})`}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Enso-inspired faint open ink circle */}
            <path
              d="M965 110 C1045 92, 1118 148, 1110 228 C1102 308, 1020 342, 950 305 C892 274, 876 196, 916 144"
              stroke="#1a1714"
              strokeOpacity="0.12"
              strokeWidth="18"
              strokeLinecap="round"
            />
            {/* Delicate ink splatters */}
            <circle cx="882" cy="336" r="4" fill="#1a1714" fillOpacity="0.18" />
            <circle cx="898" cy="348" r="2.2" fill="#1a1714" fillOpacity="0.15" />
            <circle cx="242" cy="480" r="3.5" fill="#1a1714" fillOpacity="0.16" />
            <circle cx="268" cy="462" r="2" fill="#1a1714" fillOpacity="0.14" />
            <circle cx="640" cy="432" r="2.8" fill="#1a1714" fillOpacity="0.14" />
            {/* Minimalist vermilion hanko seal stamp */}
            <g transform="translate(1070 578)" opacity="0.58">
              <rect x="0" y="0" width="44" height="44" rx="4" stroke="#b91c1c" strokeWidth="2.4" fill="rgba(185,28,28,0.08)" />
              <path d="M12 14 H32 M22 10 V34 M13 24 H31 M16 32 H28" stroke="#b91c1c" strokeWidth="2" strokeLinecap="round" />
            </g>
          </svg>
        </div>
      );

    case 'midnight-espresso':
      return (
        <div className={`${cls} tb-espresso`} aria-hidden="true">
          {ESPRESSO_BOKEH.map((b, i) => (
            <span
              key={i}
              className="tb-es-bokeh"
              style={{
                left: b.left,
                top: b.top,
                width: `${preview ? b.size * 0.35 : b.size}px`,
                height: `${preview ? b.size * 0.35 : b.size}px`,
                animationDuration: b.dur,
                animationDelay: b.delay,
              }}
            />
          ))}
          <svg className="tb-es-steam" viewBox="0 0 600 400" preserveAspectRatio="xMidYMax slice" fill="none">
            <defs>
              <linearGradient id={`es-steam-${sfx}`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#e5a962" stopOpacity="0.22" />
                <stop offset="55%" stopColor="#f5cb8d" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#e5a962" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="tb-es-wisp w1" d="M180 410 C150 310, 220 250, 175 155 C140 85, 195 45, 180 -10" stroke={`url(#es-steam-${sfx})`} strokeWidth="20" strokeLinecap="round" />
            <path className="tb-es-wisp w2" d="M310 410 C345 320, 270 245, 320 140 C350 78, 295 30, 315 -10" stroke={`url(#es-steam-${sfx})`} strokeWidth="26" strokeLinecap="round" />
            <path className="tb-es-wisp w3" d="M445 410 C415 305, 480 240, 440 135 C415 70, 460 35, 445 -10" stroke={`url(#es-steam-${sfx})`} strokeWidth="18" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'moonlit-bamboo':
      return (
        <div className={`${cls} tb-moonlit`} aria-hidden="true">
          <div className="tb-mb-moon" />
          <div className="tb-mb-mist" />
          <svg className="tb-mb-bamboo" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" fill="none">
            <g className="tb-mb-stalk left" stroke="rgba(10, 24, 32, 0.85)" strokeLinecap="round">
              <path d="M90 710 Q102 450 84 120" strokeWidth="14" />
              <path d="M94 560 L162 515 M90 420 L170 385 M88 280 L155 245" strokeWidth="3.5" stroke="rgba(136,242,220,0.22)" />
              <path d="M168 710 Q154 470 178 160" strokeWidth="10" />
              <path d="M162 490 L232 452 M166 340 L228 310" strokeWidth="2.8" stroke="rgba(136,242,220,0.18)" />
              <ellipse cx="182" cy="508" rx="22" ry="4" transform="rotate(-28 182 508)" fill="rgba(136,242,220,0.16)" stroke="none" />
              <ellipse cx="192" cy="374" rx="26" ry="4.5" transform="rotate(-18 192 374)" fill="rgba(136,242,220,0.15)" stroke="none" />
              <ellipse cx="250" cy="444" rx="22" ry="4" transform="rotate(-22 250 444)" fill="rgba(136,242,220,0.14)" stroke="none" />
            </g>
            <g className="tb-mb-stalk right" stroke="rgba(10, 24, 32, 0.85)" strokeLinecap="round">
              <path d="M1110 710 Q1092 430 1122 100" strokeWidth="15" />
              <path d="M1104 540 L1026 492 M1108 380 L1020 340 M1116 230 L1044 195" strokeWidth="3.2" stroke="rgba(186,230,253,0.22)" />
              <path d="M1032 710 Q1048 480 1020 200" strokeWidth="9" />
              <ellipse cx="1008" cy="482" rx="24" ry="4" transform="rotate(25 1008 482)" fill="rgba(186,230,253,0.16)" stroke="none" />
              <ellipse cx="998" cy="330" rx="26" ry="4.5" transform="rotate(20 998 330)" fill="rgba(186,230,253,0.15)" stroke="none" />
            </g>
          </svg>
          {MOONLIT_FIREFLIES.map((f, i) => (
            <span
              key={i}
              className="tb-mb-firefly"
              style={{
                left: f.left,
                top: f.top,
                width: `${preview ? Math.max(2.5, f.size * 0.7) : f.size}px`,
                height: `${preview ? Math.max(2.5, f.size * 0.7) : f.size}px`,
                animationDuration: f.dur,
                animationDelay: f.delay,
              }}
            />
          ))}
        </div>
      );

    case 'velvet-nebula':
      return (
        <div className={`${cls} tb-nebula`} aria-hidden="true">
          <div className="tb-layer tb-vn-sky" />
          <div className="tb-vn-band" />
          <div className="tb-vn-cloud c1" />
          <div className="tb-vn-cloud c2" />
          <div className="tb-vn-cloud c3" />
          <div className="tb-vn-cloud c4" />
          <svg
            className="tb-vn-stars"
            viewBox="0 0 1200 700"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
          >
            <defs>
              <radialGradient id={`vn-glow-w-${sfx}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="28%" stopColor="#e0e7ff" stopOpacity="0.52" />
                <stop offset="62%" stopColor="#a5b4fc" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`vn-glow-b-${sfx}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="28%" stopColor="#bae6fd" stopOpacity="0.55" />
                <stop offset="62%" stopColor="#3b82f6" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`vn-glow-g-${sfx}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="28%" stopColor="#fde68a" stopOpacity="0.5" />
                <stop offset="62%" stopColor="#fbbf24" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`vn-glow-r-${sfx}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="28%" stopColor="#fbcfe8" stopOpacity="0.52" />
                <stop offset="62%" stopColor="#c084fc" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Delicate ethereal constellation threads */}
            <path
              d="M196 158 L274 210 L342 118 L462 132 M718 248 L822 128 L962 164 M294 462 L428 446 L534 572 M842 486 L924 542 L1068 382"
              stroke="rgba(191, 219, 254, 0.24)"
              strokeWidth="0.9"
              strokeDasharray="3 7"
            />

            {/* Multi-scale glowing starfield (zero-blur radial halos) */}
            {NEBULA_STARS.map(([cx, cy, r, glowKey], i) => (
              <g
                key={i}
                className={i % 2 === 0 ? 'tb-vn-twinkle-a' : 'tb-vn-twinkle-b'}
              >
                <circle cx={cx} cy={cy} r={r * 4.8} fill={`url(#vn-glow-${glowKey}-${sfx})`} opacity="0.88" />
                <circle cx={cx} cy={cy} r={r * 0.92} fill="#ffffff" />
              </g>
            ))}

            {/* 4-point glowing diamond starlight sparkles with wide radiant halos */}
            {NEBULA_DIAMONDS.map((d, i) => (
              <g
                key={i}
                className="tb-vn-diamond"
                style={{ animationDelay: d.delay }}
              >
                <circle cx={d.x} cy={d.y} r={d.s * 2.6} fill={`url(#vn-glow-${d.glow}-${sfx})`} opacity="0.85" />
                <path
                  d={`M${d.x} ${d.y - d.s} Q${d.x} ${d.y} ${d.x + d.s} ${d.y} Q${d.x} ${d.y} ${d.x} ${d.y + d.s} Q${d.x} ${d.y} ${d.x - d.s} ${d.y} Q${d.x} ${d.y} ${d.x} ${d.y - d.s} Z`}
                  fill={d.color}
                />
                <circle cx={d.x} cy={d.y} r={d.s * 0.22} fill="#ffffff" />
              </g>
            ))}
          </svg>
          <span className="tb-vn-shoot s1" />
          <span className="tb-vn-shoot s2" />
          <span className="tb-vn-shoot s3" />
        </div>
      );

    case 'golden-hour':
      return (
        <div className={`${cls} tb-golden-hour`} aria-hidden="true">
          <div className="tb-layer tb-gh-stars" />
          <div className="tb-gh-haze" />
          <div className="tb-gh-sun" />
          <svg
            className="tb-gh-mountains"
            viewBox="0 0 1200 700"
            preserveAspectRatio="xMidYMax slice"
            fill="none"
          >
            <defs>
              <linearGradient id={`gh-ridge1-${sfx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4c2c52" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#1b1226" stopOpacity="0.96" />
              </linearGradient>
              <linearGradient id={`gh-ridge2-${sfx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2e1b33" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#120c1c" stopOpacity="1" />
              </linearGradient>
              <linearGradient id={`gh-rim-${sfx}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffb347" stopOpacity="0" />
                <stop offset="48%" stopColor="#ffd07b" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#ff6b8b" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Far misty twilight ridge */}
            <path
              d="M0 540 L140 468 L295 504 L465 426 L620 478 L785 418 L948 486 L1090 442 L1200 492 L1200 700 L0 700 Z"
              fill={`url(#gh-ridge1-${sfx})`}
            />
            {/* Mid dusk ridge with subtle golden rim */}
            <path
              d="M0 582 L185 498 L332 548 L512 468 L694 522 L872 462 L1042 528 L1200 488 L1200 700 L0 700 Z"
              fill={`url(#gh-ridge2-${sfx})`}
              stroke={`url(#gh-rim-${sfx})`}
              strokeWidth="1.5"
            />
            {/* Near obsidian foreground silhouette */}
            <path
              d="M0 632 L210 562 L418 612 L615 548 L820 604 L1035 554 L1200 608 L1200 700 L0 700 Z"
              fill="#0c0814"
            />
          </svg>
          {GOLDEN_MOTES.map((m, i) => (
            <span
              key={i}
              className="tb-gh-mote"
              style={{
                left: m.left,
                top: m.top,
                width: `${preview ? Math.max(2.5, m.size * 0.7) : m.size}px`,
                height: `${preview ? Math.max(2.5, m.size * 0.7) : m.size}px`,
                animationDuration: m.dur,
                animationDelay: m.delay,
              }}
            />
          ))}
        </div>
      );

    case 'sakura-paper':
      return (
        <div className={`${cls} tb-sakura`} aria-hidden="true">
          <div className="tb-layer tb-sk-wash" />
          {SAKURA_PETALS.map((p, i) => (
            <span
              key={i}
              className="tb-sk-petal"
              style={{
                left: p.left,
                animationDuration: p.dur,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      );
  }
}
