import { useEffect, useState } from 'react';
import { getThemeByName, type ThemeId } from '@/lib/themes';
import { getStoredTheme } from '@/lib/colors';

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

const ECLIPSE_MOTES = [
  { left: '22%', top: '78%', size: 4, dur: '10s', delay: '0s' },
  { left: '38%', top: '66%', size: 3, dur: '12s', delay: '-4s' },
  { left: '56%', top: '82%', size: 5, dur: '11s', delay: '-2s' },
  { left: '70%', top: '60%', size: 3.5, dur: '9.5s', delay: '-6s' },
  { left: '82%', top: '74%', size: 4, dur: '13s', delay: '-8s' },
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
          <div className="tb-sw-sun" />
          <div className="tb-sw-horizon" />
          <div className="tb-sw-grid-wrap">
            <div className="tb-sw-grid" />
          </div>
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
          <div className="tb-layer tb-sg-stars" />
          <svg className="tb-sg-orbits" viewBox="0 0 800 500" fill="none">
            <ellipse
              cx="400"
              cy="250"
              rx="340"
              ry="108"
              transform="rotate(-12 400 250)"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1"
              strokeDasharray="6 10"
            />
            <ellipse
              cx="400"
              cy="250"
              rx="255"
              ry="78"
              transform="rotate(-12 400 250)"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.9"
            />
            <circle
              cx="400"
              cy="250"
              r="185"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="0.8"
            />
          </svg>
          <div className="tb-sg-lens" />
          <div className="tb-sg-disk-wrap">
            <div className="tb-sg-disk" />
          </div>
          <div className="tb-sg-flare" />
          <div className="tb-sg-core" />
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
          <svg className="tb-pi-grain" width="100%" height="100%">
            <filter id={`pi-noise-${sfx}`}>
              <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter={`url(#pi-noise-${sfx})`} opacity="0.065" />
          </svg>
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
          <div className="tb-vn-cloud c1" />
          <div className="tb-vn-cloud c2" />
          <svg className="tb-vn-constellation" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" fill="none">
            <path
              d="M160 190 L260 140 L370 210 L480 160 M840 150 L930 220 L1050 180 L1110 290 M290 520 L410 470 L510 540"
              stroke="rgba(226,204,255,0.22)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            {[
              [160, 190, 2.5], [260, 140, 3], [370, 210, 2.2], [480, 160, 2.8],
              [840, 150, 3], [930, 220, 2.5], [1050, 180, 2.8], [1110, 290, 2],
              [290, 520, 2.5], [410, 470, 3], [510, 540, 2.2],
              [620, 95, 1.8], [720, 380, 2], [110, 410, 1.8], [980, 510, 2.2],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill={i % 3 === 0 ? '#f472b6' : '#f5f0ff'} opacity="0.8" />
            ))}
          </svg>
          <span className="tb-vn-shoot s1" />
          <span className="tb-vn-shoot s2" />
          <span className="tb-vn-shoot s3" />
        </div>
      );

    case 'crimson-eclipse':
      return (
        <div className={`${cls} tb-eclipse`} aria-hidden="true">
          <div className="tb-ce-mist" />
          <div className="tb-ce-corona" />
          <div className="tb-ce-flare" />
          <div className="tb-ce-core" />
          {ECLIPSE_MOTES.map((m, i) => (
            <span
              key={i}
              className="tb-ce-mote"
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
