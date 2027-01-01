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

// Fast deterministic 2D value noise + fBm for billowing royal-blue Milky Way nebula clouds
function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm4(x: number, y: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    val += amp * valueNoise2D(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

// Crisp pure-white core melting into a luminous icy-blue/cobalt outer aura
function createGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.08, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.18, 'rgba(186, 224, 255, 0.48)');
  grad.addColorStop(0.38, 'rgba(59, 130, 246, 0.16)');
  grad.addColorStop(0.66, 'rgba(37, 99, 235, 0.045)');
  grad.addColorStop(1.0, 'rgba(37, 99, 235, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// Dazzling white cross-spike hero star with vivid electric-blue halo (matching reference photo)
function createHeroStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size * 0.5;

  // Electric-blue optical halo
  const halo = g.createRadialGradient(half, half, 0, half, half, half * 0.72);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.06, 'rgba(235, 245, 255, 0.95)');
  halo.addColorStop(0.16, 'rgba(96, 165, 250, 0.54)');
  halo.addColorStop(0.36, 'rgba(37, 99, 235, 0.18)');
  halo.addColorStop(0.66, 'rgba(29, 78, 216, 0.045)');
  halo.addColorStop(1.0, 'rgba(29, 78, 216, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);

  const drawSpike = (angle: number, len: number, thick: number, alpha: number, tint = '255,255,255') => {
    g.save();
    g.translate(half, half);
    g.rotate(angle);
    const sg = g.createLinearGradient(-len, 0, len, 0);
    sg.addColorStop(0.0, `rgba(${tint}, 0)`);
    sg.addColorStop(0.34, `rgba(${tint}, ${(alpha * 0.24).toFixed(3)})`);
    sg.addColorStop(0.47, `rgba(255, 255, 255, ${(alpha * 0.8).toFixed(3)})`);
    sg.addColorStop(0.5, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
    sg.addColorStop(0.53, `rgba(255, 255, 255, ${(alpha * 0.8).toFixed(3)})`);
    sg.addColorStop(0.66, `rgba(${tint}, ${(alpha * 0.24).toFixed(3)})`);
    sg.addColorStop(1.0, `rgba(${tint}, 0)`);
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

  // Razor-sharp horizontal & vertical pure-white spikes + crisp diagonal glint
  drawSpike(0, half * 0.96, 1.15, 0.96, '191,219,254');
  drawSpike(Math.PI / 2, half * 0.96, 1.15, 0.96, '191,219,254');
  drawSpike(Math.PI / 4, half * 0.48, 0.7, 0.55, '147,197,253');
  drawSpike(-Math.PI / 4, half * 0.48, 0.7, 0.55, '147,197,253');

  // Blazing pure-white pinpoint core
  const core = g.createRadialGradient(half, half, 0, half, half, size * 0.055);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.65, 'rgba(255, 255, 255, 0.96)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = core;
  g.beginPath();
  g.arc(half, half, size * 0.055, 0, Math.PI * 2);
  g.fill();

  return c;
}

// Render the rich billowing royal-blue Milky Way sky once into a small ImageData buffer (zero runtime cost)
function buildNebulaSkyBuffer(bufW: number, bufH: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = bufW;
  c.height = bufH;
  const g = c.getContext('2d');
  if (!g) return c;

  const img = g.createImageData(bufW, bufH);
  const data = img.data;

  // Sweep line from top-left (0.04, 0.0) down through lower-center (0.44, 0.90)
  const ax = 0.04;
  const ay = 0.0;
  const bx = 0.44;
  const by = 0.9;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  for (let py = 0; py < bufH; py++) {
    const v = py / (bufH - 1);
    for (let px = 0; px < bufW; px++) {
      const u = px / (bufW - 1);

      // Base sky: deep velvety pitch-sapphire at upper-right -> rich saturated cobalt/royal blue lower down
      const diagGrad = Math.max(0, Math.min(1, v * 0.78 + (1 - u) * 0.14 - Math.max(0, u - 0.55) * 0.38));
      const baseMix = Math.pow(diagGrad, 1.15);

      let r = 3 + baseMix * 16;
      let gr = 9 + baseMix * 44;
      let b = 28 + baseMix * 108;

      // Subtle deeper midnight-sapphire anchor in the upper-right sky
      const urDark = Math.max(0, (u - 0.32) * (1 - v * 1.15));
      r *= 1 - urDark * 0.42;
      gr *= 1 - urDark * 0.36;
      b *= 1 - urDark * 0.22;

      // Signed distance to the diagonal Milky Way axis (top-left -> bottom-center)
      const proj = ((u - ax) * dx + (v - ay) * dy) / lenSq;
      const cx = ax + proj * dx;
      const cy = ay + proj * dy;
      const dist = Math.hypot((u - cx) * 1.15, v - cy);

      // Domain-warped fBm for organic billowing cloud silhouettes & carved dark dust rifts
      const warpX = fbm4(u * 3.4 + 1.3, v * 3.4 + 4.7) - 0.5;
      const warpY = fbm4(u * 3.4 + 8.2, v * 3.4 + 2.1) - 0.5;
      const cloudN = fbm4(u * 6.2 + warpX * 1.65, v * 5.2 + warpY * 1.65);
      const fineN = fbm4(u * 13.5 + warpX * 0.9, v * 11.0 + warpY * 0.9);
      const riftN = fbm4(u * 7.8 + warpY * 1.4 + 12.1, v * 6.8 + warpX * 1.2 + 3.4);

      const bandMask = Math.exp(-(dist * dist) / (2 * 0.145 * 0.145));
      const wideGlow = Math.exp(-(dist * dist) / (2 * 0.29 * 0.29));

      // Carve velvety dark cosmic dust rifts straight through the billowing band
      const cloudShape = Math.max(0, cloudN * 0.72 + fineN * 0.38 - 0.34) * 1.85;
      const dustRift = Math.max(0, 1 - Math.max(0, riftN - 0.42) * 3.2);
      const nebulaIntensity = bandMask * cloudShape * (0.42 + 0.58 * dustRift);
      const softHalo = wideGlow * Math.max(0, cloudN - 0.2) * 0.45;

      // Vivid royal-blue & electric-cobalt cloud pockets (#2b5ee0 -> #4b83f7)
      r += nebulaIntensity * 48 + softHalo * 18;
      gr += nebulaIntensity * 96 + softHalo * 42;
      b += nebulaIntensity * 195 + softHalo * 98;

      // Extra dark velvety dust lane contrast near center-left ridge
      const laneDist = Math.abs(dist - 0.025 - warpX * 0.06);
      const laneMask =
        Math.exp(-(laneDist * laneDist) / (2 * 0.032 * 0.032)) *
        Math.max(0, 1 - Math.max(0, proj - 0.72) * 3) *
        Math.max(0, riftN - 0.35);
      r *= 1 - laneMask * 0.58;
      gr *= 1 - laneMask * 0.54;
      b *= 1 - laneMask * 0.4;

      // Luminous azure lower-right horizon mist (matching reference bottom-right glow)
      const mistDx = (u - 0.84) / 0.34;
      const mistDy = (v - 0.96) / 0.24;
      const mistDistSq = mistDx * mistDx + mistDy * mistDy;
      if (mistDistSq < 2.2) {
        const mistCloud = 0.65 + 0.35 * fbm4(u * 5.2 + 3.1, v * 4.5 + 7.4);
        const mistVal = Math.exp(-mistDistSq * 1.45) * mistCloud;
        r += mistVal * 54;
        gr += mistVal * 116;
        b += mistVal * 212;
      }

      // Luminous cobalt-blue lower-center cloud wash connecting Milky Way to horizon
      const lcDx = (u - 0.34) / 0.32;
      const lcDy = (v - 0.94) / 0.28;
      const lcDistSq = lcDx * lcDx + lcDy * lcDy;
      if (lcDistSq < 2.4) {
        const lcVal = Math.exp(-lcDistSq * 1.35) * (0.6 + 0.4 * cloudN);
        r += lcVal * 34;
        gr += lcVal * 82;
        b += lcVal * 168;
      }

      const idx = (py * bufW + px) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(gr)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      data[idx + 3] = 255;
    }
  }

  g.putImageData(img, 0, 0);
  return c;
}

// Sample star coordinates heavily clustered along the top-left -> bottom-center Milky Way band
function sampleBandPos(rng: () => number, bandBias: number, spread = 0.16): [number, number] {
  if (rng() < bandBias) {
    const t = rng();
    const ox = (rng() + rng() + rng() - 1.5) * spread;
    const oy = (rng() + rng() - 1.0) * spread * 0.65;
    const nx = Math.max(0.005, Math.min(0.995, 0.04 + t * 0.44 + ox));
    const ny = Math.max(0.005, Math.min(0.995, t * 0.92 + oy));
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

    const rng = mulberry32(preview ? 5151 : 24680);

    const glowSprite = createGlowSprite(64);
    const heroSprite = createHeroStarSprite(144);
    // Procedural fBm sky buffer generated ONCE on mount (blazing fast smooth upscale)
    const skyBuffer = buildNebulaSkyBuffer(preview ? 120 : 220, preview ? 68 : 124);

    // 1. Dense crisp pure-white pinpoint starfield (~1,500 full-screen, ~340 preview)
    const bgCount = preview ? 340 : 1500;
    const bgStars: BgStar[] = Array.from({ length: bgCount }, () => {
      const [nx, ny] = sampleBandPos(rng, 0.44, 0.2);
      const mag = Math.pow(rng(), 3.1);
      const radius = 0.42 + mag * 1.45;
      const alpha = 0.28 + Math.pow(rng(), 1.15) * 0.72;
      const haloScale = mag > 0.26 ? 4.4 + mag * 6.8 : 0;
      return { nx, ny, radius, alpha, haloScale };
    });

    // 2. Independently twinkling white stars with icy-blue optical halos
    const twinkleCount = preview ? 26 : 75;
    const twinkleStars: TwinkleStar[] = Array.from({ length: twinkleCount }, () => {
      const [nx, ny] = sampleBandPos(rng, 0.36, 0.24);
      const mag = rng();
      return {
        nx,
        ny,
        depth: 0.35 + rng() * 0.65,
        size: (preview ? 8 : 13) + mag * (preview ? 10 : 20),
        baseAlpha: 0.5 + mag * 0.48,
        speed1: 0.65 + rng() * 1.45,
        speed2: 1.8 + rng() * 2.5,
        phase1: rng() * Math.PI * 2,
        phase2: rng() * Math.PI * 2,
      };
    });

    // 3. Dazzling white cross-spike hero stars with vivid electric-blue halos (matching reference layout)
    const heroCoords: Array<[number, number, number]> = preview
      ? [
          [0.49, 0.14, 34],
          [0.67, 0.38, 40],
          [0.83, 0.35, 28],
          [0.61, 0.68, 28],
          [0.84, 0.82, 34],
        ]
      : [
          [0.49, 0.08, 78],
          [0.67, 0.38, 92],
          [0.82, 0.35, 62],
          [0.61, 0.67, 64],
          [0.83, 0.84, 86],
          [0.24, 0.58, 56],
          [0.14, 0.22, 52],
        ];
    const heroStars: TwinkleStar[] = heroCoords.map(([nx, ny, size]) => ({
      nx,
      ny,
      depth: 0.78 + rng() * 0.22,
      size,
      baseAlpha: 0.88 + rng() * 0.12,
      speed1: 0.48 + rng() * 0.82,
      speed2: 1.6 + rng() * 2.0,
      phase1: rng() * Math.PI * 2,
      phase2: rng() * Math.PI * 2,
    }));

    // Offscreen static cache (sky buffer + 1,500 crisp white stars)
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

      // Smoothly upscale procedural billowing royal-blue Milky Way buffer
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'high';
      sCtx.drawImage(skyBuffer, 0, 0, width, height);

      // Stamp dense crisp pure-white pinpoint stars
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
        if (st.radius < 0.85) {
          const d = st.radius * 2;
          sCtx.fillRect(x - st.radius, y - st.radius, d, d);
        } else {
          sCtx.beginPath();
          sCtx.arc(x, y, st.radius, 0, Math.PI * 2);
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

    // Subtle 3D cursor parallax for foreground twinkling & hero stars (full-screen only)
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

    // Occasional crisp white shooting star
    let meteor: Meteor | null = null;
    let nextMeteorAt = 3.2 + rng() * 4.5;

    const spawnMeteor = (): Meteor => {
      const startX = width * (0.48 + Math.random() * 0.48);
      const startY = height * (0.04 + Math.random() * 0.24);
      const angle = ((148 + Math.random() * 14) * Math.PI) / 180;
      const speed = Math.max(480, width * 0.54);
      return {
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: Math.max(110, Math.min(200, width * 0.13)),
        life: 0,
        maxLife: 0.62 + Math.random() * 0.26,
      };
    };

    const drawMeteor = (m: Meteor) => {
      const progress = m.life / m.maxLife;
      const alpha = Math.sin(Math.min(1, progress) * Math.PI) * 0.94;
      if (alpha <= 0.01) return;
      const speed = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / speed) * m.length;
      const ty = m.y - (m.vy / speed) * m.length;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createLinearGradient(tx, ty, m.x, m.y);
      mg.addColorStop(0, 'rgba(255, 255, 255, 0)');
      mg.addColorStop(0.68, `rgba(191, 219, 254, ${(alpha * 0.42).toFixed(3)})`);
      mg.addColorStop(1, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      ctx.strokeStyle = mg;
      ctx.lineWidth = preview ? 1.1 : 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();

      const hs = preview ? 10 : 20;
      ctx.globalAlpha = alpha;
      ctx.drawImage(glowSprite, m.x - hs * 0.5, m.y - hs * 0.5, hs, hs);
      ctx.restore();
    };

    const drawFrame = (time: number) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(staticCanvas, 0, 0, width, height);

      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < twinkleStars.length; i++) {
        const st = twinkleStars[i];
        const tw =
          0.56 +
          0.28 * Math.sin(time * st.speed1 + st.phase1) +
          0.16 * Math.sin(time * st.speed2 + st.phase2);
        const s = st.size * (0.9 + 0.1 * tw);
        const ox = preview ? 0 : -px * 5 * st.depth;
        const oy = preview ? 0 : -py * 4 * st.depth;
        ctx.globalAlpha = Math.max(0.12, Math.min(1, st.baseAlpha * tw));
        ctx.drawImage(glowSprite, st.nx * width + ox - s * 0.5, st.ny * height + oy - s * 0.5, s, s);
      }

      for (let i = 0; i < heroStars.length; i++) {
        const st = heroStars[i];
        const tw =
          0.78 +
          0.15 * Math.sin(time * st.speed1 + st.phase1) +
          0.07 * Math.sin(time * st.speed2 + st.phase2);
        const s = st.size * (0.93 + 0.07 * tw);
        const ox = preview ? 0 : -px * 6 * st.depth;
        const oy = preview ? 0 : -py * 4.5 * st.depth;
        ctx.globalAlpha = Math.max(0.35, Math.min(1, st.baseAlpha * tw));
        ctx.drawImage(heroSprite, st.nx * width + ox - s * 0.5, st.ny * height + oy - s * 0.5, s, s);
      }

      ctx.globalAlpha = 1;
      if (!preview && meteor) drawMeteor(meteor);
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
            nextMeteorAt = elapsed + 5.0 + Math.random() * 4.5;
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
