import { useEffect, useRef } from 'react';

interface NebulaSkyBackdropProps {
  preview?: boolean;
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
  size: number;
  baseAlpha: number;
  speed: number;
  phase: number;
  isHero: boolean;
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

// Pre-render a soft logarithmic optical white star glow sprite (created once, zero per-frame allocations)
function createGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.07, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.16, 'rgba(255, 255, 255, 0.52)');
  grad.addColorStop(0.32, 'rgba(240, 246, 255, 0.18)');
  grad.addColorStop(0.56, 'rgba(220, 234, 255, 0.055)');
  grad.addColorStop(0.82, 'rgba(200, 220, 255, 0.012)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// Pre-render a bright magnitude-1 hero star with needle-thin telescope diffraction spikes
function createHeroStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size * 0.5;

  // Wide delicate atmospheric bloom
  const halo = g.createRadialGradient(half, half, 0, half, half, half * 0.72);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.05, 'rgba(255, 255, 255, 0.96)');
  halo.addColorStop(0.14, 'rgba(248, 251, 255, 0.48)');
  halo.addColorStop(0.3, 'rgba(225, 238, 255, 0.15)');
  halo.addColorStop(0.58, 'rgba(205, 225, 255, 0.04)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);

  // Needle-thin horizontal & vertical tapered diffraction spikes
  const drawSpike = (angle: number, len: number, thick: number, alpha: number) => {
    g.save();
    g.translate(half, half);
    g.rotate(angle);
    const sg = g.createLinearGradient(-len, 0, len, 0);
    sg.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    sg.addColorStop(0.36, `rgba(255, 255, 255, ${(alpha * 0.22).toFixed(3)})`);
    sg.addColorStop(0.5, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
    sg.addColorStop(0.64, `rgba(255, 255, 255, ${(alpha * 0.22).toFixed(3)})`);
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

  drawSpike(0, half * 0.94, 0.85, 0.88);
  drawSpike(Math.PI / 2, half * 0.94, 0.85, 0.88);
  // Whisper-faint diagonal secondary rays for realistic optical shimmer
  drawSpike(Math.PI / 4, half * 0.42, 0.45, 0.22);
  drawSpike(-Math.PI / 4, half * 0.42, 0.45, 0.22);

  // Blazing crisp pinpoint center
  const core = g.createRadialGradient(half, half, 0, half, half, size * 0.045);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.65, 'rgba(255, 255, 255, 0.92)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = core;
  g.beginPath();
  g.arc(half, half, size * 0.045, 0, Math.PI * 2);
  g.fill();

  return c;
}

// Helper to sample coordinates with natural Milky Way diagonal band clustering
function sampleStarPos(rng: () => number, inBandBias: number): [number, number] {
  if (rng() < inBandBias) {
    const t = rng();
    const spread = (rng() + rng() + rng() - 1.5) * 0.22; // pseudo-gaussian around band axis
    const nx = t;
    const ny = Math.max(0.01, Math.min(0.99, 0.78 - t * 0.56 + spread));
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
    const heroSprite = createHeroStarSprite(128);

    // 1. Background starfield (realistic power-law magnitude distribution + Milky Way density)
    const bgCount = preview ? 110 : 320;
    const bgStars: BgStar[] = Array.from({ length: bgCount }, () => {
      const [nx, ny] = sampleStarPos(rng, 0.42);
      const mag = Math.pow(rng(), 3.2); // mostly faint pinpoints, a few brighter stars
      const radius = 0.45 + mag * 1.45;
      const alpha = 0.22 + Math.pow(rng(), 1.4) * 0.72;
      const haloScale = mag > 0.35 ? 4.5 + mag * 6.5 : 0;
      return { nx, ny, radius, alpha, haloScale };
    });

    // 2. Independently twinkling medium white stars
    const twinkleCount = preview ? 22 : 55;
    const twinkleStars: TwinkleStar[] = Array.from({ length: twinkleCount }, () => {
      const [nx, ny] = sampleStarPos(rng, 0.38);
      const mag = rng();
      return {
        nx,
        ny,
        size: (preview ? 9 : 14) + mag * (preview ? 10 : 20),
        baseAlpha: 0.42 + mag * 0.52,
        speed: 0.65 + rng() * 1.45,
        phase: rng() * Math.PI * 2,
        isHero: false,
      };
    });

    // 3. Bright magnitude-1 hero stars with razor-thin optical diffraction spikes
    const heroCoords: Array<[number, number, number]> = preview
      ? [
          [0.18, 0.26, 30],
          [0.54, 0.22, 34],
          [0.82, 0.34, 28],
          [0.34, 0.68, 26],
          [0.74, 0.74, 30],
        ]
      : [
          [0.12, 0.2, 68],
          [0.24, 0.52, 54],
          [0.33, 0.16, 48],
          [0.48, 0.29, 74],
          [0.59, 0.62, 58],
          [0.68, 0.18, 62],
          [0.79, 0.44, 70],
          [0.88, 0.22, 52],
          [0.16, 0.78, 56],
          [0.86, 0.76, 60],
        ];
    const heroStars: TwinkleStar[] = heroCoords.map(([nx, ny, size]) => ({
      nx,
      ny,
      size,
      baseAlpha: 0.78 + rng() * 0.22,
      speed: 0.5 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
      isHero: true,
    }));

    // Offscreen static deep-blue night sky & background starfield cache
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

      // Really dark blue night sky zenith-to-horizon gradient
      const sky = sCtx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0.0, '#01030a');
      sky.addColorStop(0.36, '#020718');
      sky.addColorStop(0.72, '#040d26');
      sky.addColorStop(1.0, '#020614');
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.fillStyle = sky;
      sCtx.fillRect(0, 0, width, height);

      // Whisper-soft deep navy depth washes (pure dark blue, no purple/pink/gold)
      const band = sCtx.createRadialGradient(
        width * 0.52,
        height * 0.46,
        Math.min(width, height) * 0.05,
        width * 0.52,
        height * 0.46,
        Math.max(width, height) * 0.62
      );
      band.addColorStop(0.0, 'rgba(18, 48, 122, 0.2)');
      band.addColorStop(0.45, 'rgba(10, 28, 76, 0.1)');
      band.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = band;
      sCtx.fillRect(0, 0, width, height);

      // Faint diagonal Milky Way atmospheric dust lane
      sCtx.save();
      sCtx.translate(width * 0.5, height * 0.5);
      sCtx.rotate((-28 * Math.PI) / 180);
      const mw = sCtx.createLinearGradient(0, -height * 0.26, 0, height * 0.26);
      mw.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      mw.addColorStop(0.35, 'rgba(20, 52, 130, 0.075)');
      mw.addColorStop(0.5, 'rgba(180, 205, 255, 0.055)');
      mw.addColorStop(0.65, 'rgba(20, 52, 130, 0.075)');
      mw.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = mw;
      sCtx.fillRect(-width, -height * 0.26, width * 2, height * 0.52);
      sCtx.restore();

      // Stamp background pure-white stars into static cache
      sCtx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < bgStars.length; i++) {
        const st = bgStars[i];
        const x = st.nx * width;
        const y = st.ny * height;
        if (st.haloScale > 0) {
          const hs = st.radius * st.haloScale;
          sCtx.globalAlpha = st.alpha * 0.72;
          sCtx.drawImage(glowSprite, x - hs * 0.5, y - hs * 0.5, hs, hs);
        }
        sCtx.globalAlpha = st.alpha;
        sCtx.fillStyle = '#ffffff';
        sCtx.beginPath();
        sCtx.arc(x, y, st.radius, 0, Math.PI * 2);
        sCtx.fill();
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

    // Occasional crisp white shooting star
    let meteor: Meteor | null = null;
    let nextMeteorAt = 2.8 + rng() * 4.5;

    const spawnMeteor = (): Meteor => {
      const startX = width * (0.45 + Math.random() * 0.5);
      const startY = height * (0.04 + Math.random() * 0.28);
      const angle = ((148 + Math.random() * 14) * Math.PI) / 180;
      const speed = Math.max(460, width * 0.52);
      return {
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: Math.max(95, Math.min(180, width * 0.12)),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.3,
      };
    };

    const drawMeteor = (m: Meteor) => {
      const progress = m.life / m.maxLife;
      const alpha = Math.sin(Math.min(1, progress) * Math.PI) * 0.92;
      if (alpha <= 0.01) return;
      const speed = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / speed) * m.length;
      const ty = m.y - (m.vy / speed) * m.length;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createLinearGradient(tx, ty, m.x, m.y);
      mg.addColorStop(0, 'rgba(255, 255, 255, 0)');
      mg.addColorStop(0.7, `rgba(255, 255, 255, ${(alpha * 0.38).toFixed(3)})`);
      mg.addColorStop(1, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      ctx.strokeStyle = mg;
      ctx.lineWidth = preview ? 1.2 : 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();

      // Pinpoint glowing meteor head
      const hs = preview ? 10 : 18;
      ctx.globalAlpha = alpha;
      ctx.drawImage(glowSprite, m.x - hs * 0.5, m.y - hs * 0.5, hs, hs);
      ctx.restore();
    };

    const drawFrame = (time: number) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(staticCanvas, 0, 0, width, height);

      ctx.globalCompositeOperation = 'lighter';

      // Independently twinkling white glow stars
      for (let i = 0; i < twinkleStars.length; i++) {
        const st = twinkleStars[i];
        const tw = 0.62 + 0.38 * Math.sin(time * st.speed + st.phase);
        const s = st.size * (0.9 + 0.1 * tw);
        ctx.globalAlpha = st.baseAlpha * tw;
        ctx.drawImage(glowSprite, st.nx * width - s * 0.5, st.ny * height - s * 0.5, s, s);
      }

      // Bright magnitude-1 hero stars with razor-thin diffraction spikes
      for (let i = 0; i < heroStars.length; i++) {
        const st = heroStars[i];
        const tw = 0.78 + 0.22 * Math.sin(time * st.speed + st.phase);
        const s = st.size * (0.94 + 0.06 * tw);
        ctx.globalAlpha = st.baseAlpha * tw;
        ctx.drawImage(heroSprite, st.nx * width - s * 0.5, st.ny * height - s * 0.5, s, s);
      }

      ctx.globalAlpha = 1;

      if (preview) {
        // One subtle crisp frozen meteor streak inside the preview card
        const fm: Meteor = {
          x: width * 0.48,
          y: height * 0.44,
          vx: -100,
          vy: 46,
          length: 52,
          life: 0.3,
          maxLife: 0.6,
        };
        drawMeteor(fm);
      } else if (meteor) {
        drawMeteor(meteor);
      }

      ctx.globalCompositeOperation = 'source-over';
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (preview || prefersReduced) drawFrame(0);
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    if (preview || prefersReduced) {
      drawFrame(0);
      return () => ro.disconnect();
    }

    let rafId = 0;
    let lastDraw = 0;
    let lastTime = performance.now();
    let paused = document.hidden;
    const startTime = lastTime;
    const minInterval = 36; // smooth ~28fps scintillation, minimal GPU load

    const loop = (now: number) => {
      if (paused) return;
      if (now - lastDraw >= minInterval) {
        const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) * 0.001));
        lastTime = now;
        lastDraw = now;
        const elapsed = (now - startTime) * 0.001;

        if (meteor) {
          meteor.life += dt;
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          if (meteor.life >= meteor.maxLife) {
            meteor = null;
            nextMeteorAt = elapsed + 5.5 + Math.random() * 5.0;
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
    };
  }, [preview]);

  return <canvas ref={canvasRef} className="tb-vn-canvas" />;
}
