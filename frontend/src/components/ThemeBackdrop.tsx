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

const MAGMA_EMBERS = [
  { left: '14%', size: 5, dur: '9s', delay: '0s' },
  { left: '28%', size: 4, dur: '11s', delay: '-4s' },
  { left: '44%', size: 6, dur: '10s', delay: '-2s' },
  { left: '58%', size: 4, dur: '12s', delay: '-7s' },
  { left: '72%', size: 5, dur: '8.5s', delay: '-5s' },
  { left: '86%', size: 6, dur: '11.5s', delay: '-3s' },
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
          <div className="tb-sg-disk-wrap">
            <div className="tb-sg-disk" />
          </div>
          <div className="tb-sg-core" />
        </div>
      );

    case 'boreal-curtains':
      return (
        <div className={`${cls} tb-boreal`} aria-hidden="true">
          <div className="tb-layer tb-br-stars" />
          <div className="tb-br-ribbon r1" />
          <div className="tb-br-ribbon r2" />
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

    case 'kintsugi-gold':
      return (
        <div className={`${cls} tb-kintsugi`} aria-hidden="true">
          <div className="tb-layer tb-kg-texture" />
          <svg className="tb-kg-svg" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" fill="none">
            <defs>
              <linearGradient id="kintsugiGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#d97706" stopOpacity="0.65" />
                <stop offset="45%" stopColor="#ffe08a" stopOpacity="1" />
                <stop offset="100%" stopColor="#b45309" stopOpacity="0.7" />
              </linearGradient>
            </defs>
            <path d="M-20 120 L210 185 L340 130 L520 260 L640 245 L790 390 L1020 360 L1230 490" stroke="url(#kintsugiGrad)" strokeWidth="2.5" />
            <path d="M340 130 L410 40 L485 -20" stroke="url(#kintsugiGrad)" strokeWidth="1.6" />
            <path d="M520 260 L460 410 L355 520 L290 720" stroke="url(#kintsugiGrad)" strokeWidth="1.9" />
            <path d="M790 390 L860 540 L940 720" stroke="url(#kintsugiGrad)" strokeWidth="1.6" />
            <path d="M1020 360 L1090 190 L1220 90" stroke="url(#kintsugiGrad)" strokeWidth="1.5" />
            <path d="M210 185 L140 340 L-10 420" stroke="url(#kintsugiGrad)" strokeWidth="1.4" />
          </svg>
        </div>
      );

    case 'magma-caldera':
      return (
        <div className={`${cls} tb-magma`} aria-hidden="true">
          <svg className="tb-mg-svg" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" fill="none">
            <defs>
              <linearGradient id="magmaGrad" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#ff5a1f" stopOpacity="0.95" />
                <stop offset="50%" stopColor="#ffbe0b" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#dc2626" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <path d="M120 710 L185 590 L160 510 L260 430 L310 340" stroke="url(#magmaGrad)" strokeWidth="3" />
            <path d="M520 710 L560 580 L495 495 L590 420 L660 350 L740 380" stroke="url(#magmaGrad)" strokeWidth="3.5" />
            <path d="M980 710 L900 570 L955 480 L870 390 L920 290" stroke="url(#magmaGrad)" strokeWidth="2.8" />
            <path d="M560 580 L710 610 L820 550 L900 570" stroke="url(#magmaGrad)" strokeWidth="2" />
            <path d="M185 590 L330 620 L460 555 L495 495" stroke="url(#magmaGrad)" strokeWidth="2" />
          </svg>
          {MAGMA_EMBERS.map((e, i) => (
            <span
              key={i}
              className="tb-mg-ember"
              style={{
                left: e.left,
                width: `${preview ? Math.max(3, e.size * 0.7) : e.size}px`,
                height: `${preview ? Math.max(3, e.size * 0.7) : e.size}px`,
                animationDuration: e.dur,
                animationDelay: e.delay,
              }}
            />
          ))}
        </div>
      );

    case 'botanical-blueprint':
      return (
        <div className={`${cls} tb-blueprint`} aria-hidden="true">
          <div className="tb-layer tb-bp-grid" />
          <svg className="tb-bp-svg" viewBox="0 0 400 400" fill="none">
            <circle cx="200" cy="200" r="170" stroke="#38d9ff" strokeWidth="1" strokeDasharray="8 6" />
            <circle cx="200" cy="200" r="124" stroke="#fbbf24" strokeWidth="1" strokeOpacity="0.8" />
            <circle cx="200" cy="200" r="68" stroke="#38d9ff" strokeWidth="1" />
            <line x1="200" y1="10" x2="200" y2="390" stroke="#38d9ff" strokeWidth="0.8" strokeOpacity="0.7" />
            <line x1="10" y1="200" x2="390" y2="200" stroke="#38d9ff" strokeWidth="0.8" strokeOpacity="0.7" />
            <path d="M200 76 L262 200 L200 324 L138 200 Z" stroke="#fbbf24" strokeWidth="0.9" strokeOpacity="0.65" />
          </svg>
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

    case 'solarpunk-conservatory':
      return (
        <div className={`${cls} tb-solarpunk`} aria-hidden="true">
          <div className="tb-sp-ray" />
          <div className="tb-sp-ray r2" />
          <svg className="tb-sp-svg" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" fill="none">
            <path d="M60 700 V320 A540 540 0 0 1 1140 320 V700" stroke="#059669" strokeWidth="2" />
            <path d="M210 700 V350 A390 390 0 0 1 990 350 V700" stroke="#059669" strokeWidth="1.5" />
            <path d="M360 700 V390 A240 240 0 0 1 840 390 V700" stroke="#d97706" strokeWidth="1.5" />
            <line x1="600" y1="0" x2="600" y2="700" stroke="#059669" strokeWidth="1" strokeOpacity="0.6" />
            <line x1="0" y1="420" x2="1200" y2="420" stroke="#059669" strokeWidth="1" strokeOpacity="0.5" />
            <line x1="220" y1="700" x2="600" y2="120" stroke="#d97706" strokeWidth="1" strokeOpacity="0.45" />
            <line x1="980" y1="700" x2="600" y2="120" stroke="#d97706" strokeWidth="1" strokeOpacity="0.45" />
          </svg>
        </div>
      );
  }
}
