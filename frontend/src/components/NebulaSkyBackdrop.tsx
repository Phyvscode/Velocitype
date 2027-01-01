import { useEffect, useRef } from 'react';

interface NebulaSkyBackdropProps {
  preview?: boolean;
}

interface DustStar {
  nx: number;
  ny: number;
  size: number;
  alpha: number;
}

interface BgStar {
  nx: number;
  ny: number;
  radius: number;
  alpha: number;
  haloScale: number;
}

interface TwinkleStar {
  nx: number;
  ny: number;
  depth: number;
  size: number;
  baseAlpha: number;
  speed1: number;
  speed2: number;
  phase1: number;
  phase2: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth exponential optical pure-white star glow sprite (created once, zero per-frame allocations)
function createGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.05, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.12, 'rgba(255, 255, 255, 0.62)');
  grad.addColorStop(0.24, 'rgba(242, 248, 255, 0.24)');
  grad.addColorStop(0.42, 'rgba(220, 236, 255, 0.08)');
  grad.addColorStop(0.68, 'rgba(196, 218, 255, 0.018)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// Bright magnitude-1 astrophotography hero star with needle-thin diffraction spikes
function createHeroStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size * 0.5;

  // Wide delicate atmospheric bloom
  const halo = g.createRadialGradient(half, half, 0, half, half, half * 0.78);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.04, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.11, 'rgba(250, 252, 255, 0.56)');
  halo.addColorStop(0.24, 'rgba(226, 240, 255, 0.19)');
  halo.addColorStop(0.48, 'rgba(198, 222, 255, 0.05)');
  halo.addColorStop(0.76, 'rgba(180, 208, 255, 0.012)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);

  const drawSpike = (angle: number, len: number, thick: number, alpha: number) => {
    g.save();
    g.translate(half, half);
    g.rotate(angle);
    const sg = g.createLinearGradient(-len, 0, len, 0);
    sg.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    sg.addColorStop(0.32, `rgba(255, 255, 255, ${(alpha * 0.18).toFixed(3)})`);
    sg.addColorStop(0.46, `rgba(255, 255, 255, ${(alpha * 0.7).toFixed(3)})`);
    sg.addColorStop(0.5, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
    sg.addColorStop(0.54, `rgba(255, 255, 255, ${(alpha * 0.7).toFixed(3)})`);
    sg.addColorStop(0.68, `rgba(255, 255, 255, ${(alpha * 0.18).toFixed(3)})`);
    sg.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(-len, 0);
    g.lineTo(0, -thick);
    g.lineTo(len, 0);
    g.lineTo(0, thick);
    g.closePath();
    g.fill();
    g.restore();
  };

  // Razor-thin primary cross spikes + whisper-faint diagonal shimmer
  drawSpike(0, half * 0.96, 0.95, 0.92);
  drawSpike(Math.PI / 2, half * 0.96, 0.95, 0.92);
  drawSpike(Math.PI / 4, half * 0.48, 0.5, 0.28);
  drawSpike(-Math.PI / 4, half * 0.48, 0.5, 0.28);

  // Blazing crisp pinpoint center
  const core = g.createRadialGradient(half, half, 0, half, half, size * 0.048);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.58, 'rgba(255, 255, 255, 0.94)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = core;
  g.beginPath();
  g.arc(half, half, size * 0.048, 0, Math.PI * 2);
  g.fill();

  return c;
}

// Sample star coordinates with natural diagonal Milky Way galactic plane clustering
function sampleStarPos(rng: () => number, inBandBias: number, spreadScale = 0.24): [number, number] {
  if (rng() < inBandBias) {
    const t = rng();
    const spread = (rng() + rng() + rng() - 1.5) * spreadScale;
    const nx = t;
    const ny = Math.max(0.005, Math.min(0.995, 0.79 - t * 0.54 + spread));
    return [nx, ny];
  }
  return [rng(), rng()];
}

export default function NebulaSkyBackdrop({ preview = false }: NebulaSkyBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const rng = mulberry32(preview ? 4242 : 98765);

    const glowSprite = createGlowSprite(64);
    const heroSprite = createHeroStarSprite(144);

    // 1. Ultra-fine Milky Way dust stars (cached once, zero per-frame cost)
    const dustCount = preview ? 260 : 1000;
    const dustStars: DustStar[] = Array.from({ length: dustCount }, () => {
      const [nx, ny] = sampleStarPos(rng, 0.72, 0.22);
      return {
        nx,
        ny,
        size: 0.4 + rng() * 0.65,
        alpha: 0.14 + Math.pow(rng(), 1.8) * 0.58,
      };
    });

    // 2. Background medium pinpoint stars with subtle white halos
    const bgCount = preview ? 110 : 360;
    const bgStars: BgStar[] = Array.from({ length: bgCount }, () => {
      const [nx, ny] = sampleStarPos(rng, 0.48, 0.26);
      const mag = Math.pow(rng(), 3.0);
      const radius = 0.5 + mag * 1.5;
      const alpha = 0.26 + Math.pow(rng(), 1.35) * 0.7;
      const haloScale = mag > 0.25 ? 4.8 + mag * 7.2 : 0;
      return { nx, ny, radius, alpha, haloScale };
    });

    // 3. Pleiades-style open jewel star clusters (cached with delicate reflection mist)
    const clusterDefs = preview
      ? [
          { cx: 0.34, cy: 0.56, r: 0.08, count: 6 },
          { cx: 0.72, cy: 0.32, r: 0.07, count: 5 },
        ]
      : [
          { cx: 0.28, cy: 0.62, r: 0.048, count: 7 },
          { cx: 0.54, cy: 0.38, r: 0.042, count: 6 },
          { cx: 0.74, cy: 0.29, r: 0.052, count: 7 },
          { cx: 0.16, cy: 0.28, r: 0.038, count: 5 },
        ];

    const clusters = clusterDefs.map((cl) => ({
      ...cl,
      stars: Array.from({ length: cl.count }, () => {
        const a = rng() * Math.PI * 2;
        const d = Math.pow(rng(), 0.75) * cl.r;
        return {
          nx: cl.cx + Math.cos(a) * d,
          ny: cl.cy + Math.sin(a) * d * (preview ? 1.0 : 1.35),
          size: (preview ? 8 : 14) + rng() * (preview ? 10 : 16),
          core: (preview ? 0.9 : 1.3) + rng() * 1.1,
          alpha: 0.68 + rng() * 0.32,
        };
      }),
    }));

    // 4. Independently twinkling glowing white stars (dual-harmonic scintillation)
    const twinkleCount = preview ? 28 : 80;
    const twinkleStars: TwinkleStar[] = Array.from({ length: twinkleCount }, () => {
      const [nx, ny] = sampleStarPos(rng, 0.42, 0.28);
      const mag = rng();
      return {
        nx,
        ny,
        depth: 0.35 + rng() * 0.65,
        size: (preview ? 9 : 14) + mag * (preview ? 12 : 24),
        baseAlpha: 0.42 + mag * 0.54,
        speed1: 0.6 + rng() * 1.4,
        speed2: 1.7 + rng() * 2.6,
        phase1: rng() * Math.PI * 2,
        phase2: rng() * Math.PI * 2,
      };
    });

    // 5. Luminous magnitude-1 hero stars with razor-thin optical diffraction spikes
    const heroCoords: Array<[number, number, number]> = preview
      ? [
          [0.16, 0.24, 34],
          [0.44, 0.2, 28],
          [0.64, 0.42, 42],
          [0.84, 0.26, 36],
          [0.26, 0.72, 30],
          [0.76, 0.76, 34],
        ]
      : [
          [0.11, 0.19, 76],
          [0.19, 0.48, 52],
          [0.27, 0.63, 88],
          [0.34, 0.14, 58],
          [0.43, 0.44, 48],
          [0.51, 0.26, 94],
          [0.58, 0.56, 62],
          [0.65, 0.17, 70],
          [0.73, 0.31, 84],
          [0.81, 0.47, 56],
          [0.89, 0.21, 68],
          [0.14, 0.81, 60],
          [0.47, 0.78, 50],
          [0.85, 0.77, 74],
        ];
    const heroStars: TwinkleStar[] = heroCoords.map(([nx, ny, size]) => ({
      nx,
      ny,
      depth: 0.75 + rng() * 0.25,
      size,
      baseAlpha: 0.8 + rng() * 0.2,
      speed1: 0.45 + rng() * 0.85,
      speed2: 1.5 + rng() * 2.1,
      phase1: rng() * Math.PI * 2,
      phase2: rng() * Math.PI * 2,
    }));

    // Offscreen static Atacama night-sky & Milky Way cache
    const staticCanvas = document.createElement('canvas');
    const sCtx = staticCanvas.getContext('2d', { alpha: false });

    let width = 1;
    let height = 1;
    let dpr = 1;

    const rebuildStaticCache = () => {
      if (!sCtx) return;
      staticCanvas.width = Math.round(width * dpr);
      staticCanvas.height = Math.round(height * dpr);
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // True deep dark-blue night sky (clearly rich night blue, not black)
      const sky = sCtx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0.0, '#040d29');
      sky.addColorStop(0.34, '#071847');
      sky.addColorStop(0.72, '#0b2463');
      sky.addColorStop(1.0, '#081b4d');
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.fillStyle = sky;
      sCtx.fillRect(0, 0, width, height);

      // Rich deep blue horizon airglow
      const airglow = sCtx.createRadialGradient(
        width * 0.5,
        height * 1.05,
        height * 0.05,
        width * 0.5,
        height * 1.05,
        width * 0.78
      );
      airglow.addColorStop(0.0, 'rgba(29, 78, 198, 0.28)');
      airglow.addColorStop(0.45, 'rgba(15, 45, 128, 0.12)');
      airglow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = airglow;
      sCtx.fillRect(0, 0, width, height);

      // Sweeping Milky Way star-cloud band + organic dark Great Rift dust lane
      sCtx.save();
      sCtx.translate(width * 0.5, height * 0.52);
      sCtx.rotate((-26 * Math.PI) / 180);

      const spanW = Math.hypot(width, height) * 1.3;
      const bandH = Math.min(width, height) * (preview ? 0.65 : 0.44);

      const mwOuter = sCtx.createLinearGradient(0, -bandH, 0, bandH);
      mwOuter.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      mwOuter.addColorStop(0.28, 'rgba(16, 42, 108, 0.14)');
      mwOuter.addColorStop(0.46, 'rgba(185, 210, 255, 0.095)');
      mwOuter.addColorStop(0.56, 'rgba(215, 232, 255, 0.11)');
      mwOuter.addColorStop(0.74, 'rgba(16, 42, 108, 0.12)');
      mwOuter.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = mwOuter;
      sCtx.fillRect(-spanW * 0.5, -bandH, spanW, bandH * 2);

      // Brighter galactic core star-cloud pocket
      const coreGlow = sCtx.createRadialGradient(
        -spanW * 0.04,
        0,
        bandH * 0.05,
        -spanW * 0.04,
        0,
        bandH * 0.95
      );
      coreGlow.addColorStop(0.0, 'rgba(230, 240, 255, 0.14)');
      coreGlow.addColorStop(0.42, 'rgba(150, 188, 255, 0.065)');
      coreGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = coreGlow;
      sCtx.beginPath();
      sCtx.ellipse(-spanW * 0.04, 0, spanW * 0.28, bandH * 0.72, 0, 0, Math.PI * 2);
      sCtx.fill();

      // Organic deep navy dust rift (Great Rift) bisecting the Milky Way cloud
      const rift = sCtx.createLinearGradient(0, -bandH * 0.2, 0, bandH * 0.2);
      rift.addColorStop(0.0, 'rgba(3, 10, 34, 0)');
      rift.addColorStop(0.42, 'rgba(3, 10, 34, 0.3)');
      rift.addColorStop(0.55, 'rgba(3, 10, 34, 0.36)');
      rift.addColorStop(1.0, 'rgba(3, 10, 34, 0)');
      sCtx.fillStyle = rift;
      sCtx.beginPath();
      sCtx.ellipse(spanW * 0.02, bandH * 0.02, spanW * 0.36, bandH * 0.18, 0.04, 0, Math.PI * 2);
      sCtx.fill();

      sCtx.restore();

      // Stamp ultra-fine Milky Way dust stars (fast fillRect)
      sCtx.fillStyle = '#ffffff';
      for (let i = 0; i < dustStars.length; i++) {
        const d = dustStars[i];
        sCtx.globalAlpha = d.alpha;
        sCtx.fillRect(d.nx * width, d.ny * height, d.size, d.size);
      }

      // Stamp background pure-white stars with optical halos
      sCtx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < bgStars.length; i++) {
        const st = bgStars[i];
        const x = st.nx * width;
        const y = st.ny * height;
        if (st.haloScale > 0) {
          const hs = st.radius * st.haloScale;
          sCtx.globalAlpha = st.alpha * 0.76;
          sCtx.drawImage(glowSprite, x - hs * 0.5, y - hs * 0.5, hs, hs);
        }
        sCtx.globalAlpha = st.alpha;
        sCtx.fillStyle = '#ffffff';
        sCtx.beginPath();
        sCtx.arc(x, y, st.radius, 0, Math.PI * 2);
        sCtx.fill();
      }

      // Stamp Pleiades-style open star clusters with delicate reflection mist
      for (let c = 0; c < clusters.length; c++) {
        const cl = clusters[c];
        const cx = cl.cx * width;
        const cy = cl.cy * height;
        const mr = Math.min(width, height) * (preview ? 0.16 : 0.11);
        const mist = sCtx.createRadialGradient(cx, cy, 0, cx, cy, mr);
        mist.addColorStop(0.0, 'rgba(215, 232, 255, 0.14)');
        mist.addColorStop(0.45, 'rgba(150, 190, 255, 0.055)');
        mist.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        sCtx.globalAlpha = 1;
        sCtx.fillStyle = mist;
        sCtx.beginPath();
        sCtx.arc(cx, cy, mr, 0, Math.PI * 2);
        sCtx.fill();

        for (let j = 0; j < cl.stars.length; j++) {
          const cs = cl.stars[j];
          const sx = cs.nx * width;
          const sy = cs.ny * height;
          sCtx.globalAlpha = cs.alpha;
          sCtx.drawImage(glowSprite, sx - cs.size * 0.5, sy - cs.size * 0.5, cs.size, cs.size);
          sCtx.fillStyle = '#ffffff';
          sCtx.beginPath();
          sCtx.arc(sx, sy, cs.core, 0, Math.PI * 2);
          sCtx.fill();
        }
      }

      sCtx.globalAlpha = 1;
      sCtx.globalCompositeOperation = 'source-over';
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(1, rect?.width || window.innerWidth);
      height = Math.max(1, rect?.height || window.innerHeight);
      dpr = preview ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildStaticCache();
    };

    // Subtle 3D cursor parallax for foreground twinkling/hero stars (full-screen only)
    let targetPx = 0;
    let targetPy = 0;
    let px = 0;
    let py = 0;

    const handleMouseMove = (e: MouseEvent) => {
      targetPx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetPy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const isStaticMode = preview || prefersReduced;
    if (!isStaticMode) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
    }

    // Refined pure-white shooting stars
    let meteor: Meteor | null = null;
    let nextMeteorAt = 2.4 + rng() * 3.8;

    const spawnMeteor = (): Meteor => {
      const startX = width * (0.42 + Math.random() * 0.54);
      const startY = height * (0.04 + Math.random() * 0.28);
      const angle = ((146 + Math.random() * 16) * Math.PI) / 180;
      const speed = Math.max(480, width * 0.56);
      return {
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: Math.max(110, Math.min(210, width * 0.14)),
        life: 0,
        maxLife: 0.62 + Math.random() * 0.28,
      };
    };

    const drawMeteor = (m: Meteor) => {
      const progress = m.life / m.maxLife;
      const alpha = Math.sin(Math.min(1, progress) * Math.PI) * 0.96;
      if (alpha <= 0.01) return;
      const speed = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / speed) * m.length;
      const ty = m.y - (m.vy / speed) * m.length;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Faint wider glow sheath
      const sheath = ctx.createLinearGradient(tx, ty, m.x, m.y);
      sheath.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sheath.addColorStop(0.65, `rgba(220, 236, 255, ${(alpha * 0.16).toFixed(3)})`);
      sheath.addColorStop(1, `rgba(255, 255, 255, ${(alpha * 0.34).toFixed(3)})`);
      ctx.strokeStyle = sheath;
      ctx.lineWidth = preview ? 2.6 : 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();

      // Razor-thin tapered pure-white plasma core
      const mg = ctx.createLinearGradient(tx, ty, m.x, m.y);
      mg.addColorStop(0, 'rgba(255, 255, 255, 0)');
      mg.addColorStop(0.68, `rgba(255, 255, 255, ${(alpha * 0.45).toFixed(3)})`);
      mg.addColorStop(1, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      ctx.strokeStyle = mg;
      ctx.lineWidth = preview ? 1.1 : 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();

      // Blazing pinpoint head
      const hs = preview ? 12 : 22;
      ctx.globalAlpha = alpha;
      ctx.drawImage(glowSprite, m.x - hs * 0.5, m.y - hs * 0.5, hs, hs);
      ctx.restore();
    };

    const drawFrame = (time: number) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(staticCanvas, 0, 0, width, height);

      ctx.globalCompositeOperation = 'lighter';

      // Dual-harmonic shimmering white glow stars with subtle foreground parallax
      for (let i = 0; i < twinkleStars.length; i++) {
        const st = twinkleStars[i];
        const tw =
          0.55 +
          0.3 * Math.sin(time * st.speed1 + st.phase1) +
          0.15 * Math.sin(time * st.speed2 + st.phase2);
        const s = st.size * (0.9 + 0.1 * tw);
        const ox = preview ? 0 : -px * 5 * st.depth;
        const oy = preview ? 0 : -py * 4 * st.depth;
        ctx.globalAlpha = Math.max(0.08, Math.min(1, st.baseAlpha * tw));
        ctx.drawImage(glowSprite, st.nx * width + ox - s * 0.5, st.ny * height + oy - s * 0.5, s, s);
      }

      // Bright magnitude-1 hero stars with razor-thin optical diffraction spikes
      for (let i = 0; i < heroStars.length; i++) {
        const st = heroStars[i];
        const tw =
          0.74 +
          0.18 * Math.sin(time * st.speed1 + st.phase1) +
          0.08 * Math.sin(time * st.speed2 + st.phase2);
        const s = st.size * (0.93 + 0.07 * tw);
        const ox = preview ? 0 : -px * 6.5 * st.depth;
        const oy = preview ? 0 : -py * 5 * st.depth;
        ctx.globalAlpha = Math.max(0.25, Math.min(1, st.baseAlpha * tw));
        ctx.drawImage(heroSprite, st.nx * width + ox - s * 0.5, st.ny * height + oy - s * 0.5, s, s);
      }

      ctx.globalAlpha = 1;

      if (preview) {
        drawMeteor({
          x: width * 0.44,
          y: height * 0.46,
          vx: -100,
          vy: 48,
          length: 56,
          life: 0.3,
          maxLife: 0.6,
        });
      } else if (meteor) {
        drawMeteor(meteor);
      }

      ctx.globalCompositeOperation = 'source-over';
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (isStaticMode) drawFrame(0);
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    if (isStaticMode) {
      drawFrame(0);
      return () => ro.disconnect();
    }

    let rafId = 0;
    let lastDraw = 0;
    let lastTime = performance.now();
    let paused = document.hidden;
    const startTime = lastTime;
    const minInterval = 36; // smooth ~28fps scintillation

    const loop = (now: number) => {
      if (paused) return;
      if (now - lastDraw >= minInterval) {
        const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) * 0.001));
        lastTime = now;
        lastDraw = now;
        const elapsed = (now - startTime) * 0.001;

        px += (targetPx - px) * Math.min(1, dt * 3.0);
        py += (targetPy - py) * Math.min(1, dt * 3.0);

        if (meteor) {
          meteor.life += dt;
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          if (meteor.life >= meteor.maxLife) {
            meteor = null;
            nextMeteorAt = elapsed + 4.5 + Math.random() * 4.0;
          }
        } else if (elapsed >= nextMeteorAt) {
          meteor = spawnMeteor();
        }

        drawFrame(elapsed);
      }
      rafId = requestAnimationFrame(loop);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (paused) {
        cancelAnimationFrame(rafId);
      } else {
        lastTime = performance.now();
        lastDraw = 0;
        rafId = requestAnimationFrame(loop);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    drawFrame(0);
    if (!paused) rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [preview]);

  return <canvas ref={canvasRef} className="tb-vn-canvas" />;
}
