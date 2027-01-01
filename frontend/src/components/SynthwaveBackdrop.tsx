import { useEffect, useRef } from 'react';

interface SynthwaveBackdropProps {
  preview?: boolean;
}

interface Star {
  nx: number;
  ny: number;
  size: number;
  baseAlpha: number;
  speed: number;
  phase: number;
  isCyan: boolean;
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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Create razor-crisp Outrun sun with destination-out horizontal slices
function createRetroSunSprite(radius: number): HTMLCanvasElement {
  const pad = Math.ceil(radius * 0.08);
  const size = Math.ceil((radius + pad) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return canvas;

  const c = size * 0.5;
  const topY = c - radius;
  const botY = c + radius;

  // Vivid multi-stop retrowave solar gradient
  const grad = g.createLinearGradient(0, topY, 0, botY);
  grad.addColorStop(0.0, '#fff7ad');
  grad.addColorStop(0.22, '#ffd047');
  grad.addColorStop(0.46, '#ff6d38');
  grad.addColorStop(0.68, '#ff2680');
  grad.addColorStop(1.0, '#9d1dff');

  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, radius, 0, Math.PI * 2);
  g.fill();

  // Subtle incandescent upper rim sheen
  const sheen = g.createRadialGradient(c, c - radius * 0.35, radius * 0.1, c, c, radius);
  sheen.addColorStop(0.0, 'rgba(255, 255, 240, 0.24)');
  sheen.addColorStop(0.6, 'rgba(255, 190, 90, 0.05)');
  sheen.addColorStop(1.0, 'rgba(255, 42, 133, 0)');
  g.fillStyle = sheen;
  g.beginPath();
  g.arc(c, c, radius, 0, Math.PI * 2);
  g.fill();

  // Clean knockout Venetian slices positioned cleanly on the visible lower portion
  // (Remember horizon cuts across c + 0.34 * radius)
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000000';
  const slices = [
    { offset: -0.14, h: 0.013 },
    { offset: -0.055, h: 0.02 },
    { offset: 0.035, h: 0.029 },
    { offset: 0.13, h: 0.04 },
    { offset: 0.23, h: 0.052 },
  ];
  for (const s of slices) {
    const sy = c + s.offset * radius;
    const sh = Math.max(1.2, s.h * radius);
    g.fillRect(0, sy, size, sh);
  }
  g.globalCompositeOperation = 'source-over';

  return canvas;
}

// Normalized ridge contours [xFrac, heightAsFractionOfHorizon] flanking central sun valley
const FAR_RIDGE: Array<[number, number]> = [
  [-0.02, 0.08],
  [0.05, 0.24],
  [0.12, 0.14],
  [0.2, 0.29],
  [0.27, 0.17],
  [0.34, 0.21],
  [0.4, 0.05],
  [0.47, 0.01],
  [0.53, 0.01],
  [0.6, 0.05],
  [0.66, 0.2],
  [0.74, 0.16],
  [0.81, 0.28],
  [0.89, 0.13],
  [0.95, 0.22],
  [1.02, 0.07],
];

interface MountainPeak {
  peakX: number;
  peakH: number;
  leftX: number;
  rightX: number;
  ridgeBias: number; // offsets internal facet ridge left/right
  sunFacingRight: boolean;
}

const LEFT_MOUNTAINS: MountainPeak[] = [
  { peakX: 0.04, peakH: 0.22, leftX: -0.04, rightX: 0.14, ridgeBias: 0.018, sunFacingRight: true },
  { peakX: 0.15, peakH: 0.31, leftX: 0.07, rightX: 0.25, ridgeBias: 0.022, sunFacingRight: true },
  { peakX: 0.26, peakH: 0.19, leftX: 0.18, rightX: 0.35, ridgeBias: 0.016, sunFacingRight: true },
  { peakX: 0.345, peakH: 0.095, leftX: 0.29, rightX: 0.425, ridgeBias: 0.012, sunFacingRight: true },
];

const RIGHT_MOUNTAINS: MountainPeak[] = [
  { peakX: 0.96, peakH: 0.21, leftX: 0.86, rightX: 1.04, ridgeBias: -0.018, sunFacingRight: false },
  { peakX: 0.84, peakH: 0.3, leftX: 0.74, rightX: 0.93, ridgeBias: -0.022, sunFacingRight: false },
  { peakX: 0.73, peakH: 0.185, leftX: 0.64, rightX: 0.82, ridgeBias: -0.016, sunFacingRight: false },
  { peakX: 0.655, peakH: 0.09, leftX: 0.575, rightX: 0.71, ridgeBias: -0.012, sunFacingRight: false },
];

export default function SynthwaveBackdrop({ preview = false }: SynthwaveBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isStatic = preview || prefersReduced;

    const rng = mulberry32(preview ? 4409 : 80801);

    const staticCount = preview ? 75 : 155;
    const staticStars: Star[] = Array.from({ length: staticCount }, () => {
      // Cluster denser high in sky, fading naturally toward sunset horizon
      const ny = Math.pow(rng(), 1.35) * 0.53;
      return {
        nx: rng(),
        ny,
        size: 0.6 + Math.pow(rng(), 2.8) * 1.3,
        baseAlpha: (0.28 + rng() * 0.65) * (1 - smoothstep(0.32, 0.54, ny)),
        speed: 0,
        phase: 0,
        isCyan: rng() < 0.28,
      };
    });

    const twinkleCount = preview ? 10 : 28;
    const twinkleStars: Star[] = Array.from({ length: twinkleCount }, () => {
      const ny = Math.pow(rng(), 1.4) * 0.44;
      return {
        nx: rng(),
        ny,
        size: 1.2 + rng() * 1.4,
        baseAlpha: (0.55 + rng() * 0.45) * (1 - smoothstep(0.26, 0.46, ny)),
        speed: 0.7 + rng() * 1.6,
        phase: rng() * Math.PI * 2,
        isCyan: rng() < 0.4,
      };
    });

    let width = 1;
    let height = 1;
    let horizonY = 1;
    let initialized = false;

    const staticLayer = document.createElement('canvas');
    const staticCtx = staticLayer.getContext('2d', { alpha: false });

    const drawMountainPeak = (
      g: CanvasRenderingContext2D,
      m: MountainPeak,
      w: number,
      hy: number,
      mountainScale: number
    ) => {
      const px = m.peakX * w;
      const py = hy - m.peakH * mountainScale;
      const lx = m.leftX * w;
      const rx = m.rightX * w;
      const mx = (m.peakX + m.ridgeBias) * w;

      const litLeft = !m.sunFacingRight;

      // Left facet
      const leftGrad = g.createLinearGradient(px, py, lx, hy);
      if (litLeft) {
        leftGrad.addColorStop(0, '#3e146b');
        leftGrad.addColorStop(0.55, '#1d093c');
        leftGrad.addColorStop(1, '#0d0420');
      } else {
        leftGrad.addColorStop(0, '#160830');
        leftGrad.addColorStop(1, '#080316');
      }
      g.fillStyle = leftGrad;
      g.beginPath();
      g.moveTo(lx, hy + 1);
      g.lineTo(px, py);
      g.lineTo(mx, hy + 1);
      g.closePath();
      g.fill();

      // Right facet
      const rightGrad = g.createLinearGradient(px, py, rx, hy);
      if (!litLeft) {
        rightGrad.addColorStop(0, '#3e146b');
        rightGrad.addColorStop(0.55, '#1d093c');
        rightGrad.addColorStop(1, '#0d0420');
      } else {
        rightGrad.addColorStop(0, '#160830');
        rightGrad.addColorStop(1, '#080316');
      }
      g.fillStyle = rightGrad;
      g.beginPath();
      g.moveTo(mx, hy + 1);
      g.lineTo(px, py);
      g.lineTo(rx, hy + 1);
      g.closePath();
      g.fill();

      // Glowing crisp wireframe ridge edges
      // Center ridge crest
      g.strokeStyle = 'rgba(255, 82, 168, 0.55)';
      g.lineWidth = preview ? 1 : 1.3;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(mx, hy);
      g.stroke();

      // Sun-facing slope rim highlight
      const rimTargetX = m.sunFacingRight ? rx : lx;
      g.strokeStyle = 'rgba(255, 138, 198, 0.65)';
      g.lineWidth = preview ? 1 : 1.4;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(rimTargetX, hy);
      g.stroke();

      // Outer cool cyan/violet rim highlight
      const coolTargetX = m.sunFacingRight ? lx : rx;
      g.strokeStyle = 'rgba(34, 230, 255, 0.34)';
      g.lineWidth = preview ? 0.8 : 1.1;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(coolTargetX, hy);
      g.stroke();
    };

    const buildStaticLayer = (w: number, h: number, dpr: number) => {
      staticLayer.width = Math.max(1, Math.floor(w * dpr));
      staticLayer.height = Math.max(1, Math.floor(h * dpr));
      if (!staticCtx) return;

      staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hy = horizonY;
      const cx = w * 0.5;
      const sunR = Math.max(preview ? 34 : 90, Math.min(w * 0.165, h * 0.24));
      const sunCy = hy - sunR * 0.34;

      // 1. Rich twilight cosmic sky gradient
      const sky = staticCtx.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0.0, '#060314');
      sky.addColorStop(0.32, '#10072b');
      sky.addColorStop(0.64, '#270b4b');
      sky.addColorStop(0.86, '#571263');
      sky.addColorStop(1.0, '#9e1c6b');
      staticCtx.fillStyle = sky;
      staticCtx.fillRect(0, 0, w, hy + 2);

      // Soft upper twilight indigo aurora flanking top corners
      const leftSky = staticCtx.createRadialGradient(w * 0.14, h * 0.16, 0, w * 0.14, h * 0.16, w * 0.48);
      leftSky.addColorStop(0, 'rgba(99, 44, 214, 0.24)');
      leftSky.addColorStop(1, 'rgba(16, 7, 43, 0)');
      staticCtx.fillStyle = leftSky;
      staticCtx.fillRect(0, 0, w, hy);

      const rightSky = staticCtx.createRadialGradient(w * 0.86, h * 0.18, 0, w * 0.86, h * 0.18, w * 0.45);
      rightSky.addColorStop(0, 'rgba(0, 224, 255, 0.13)');
      rightSky.addColorStop(1, 'rgba(16, 7, 43, 0)');
      staticCtx.fillStyle = rightSky;
      staticCtx.fillRect(0, 0, w, hy);

      // Warm horizon sunset bloom behind the sun & central canyon
      const horizonBloom = staticCtx.createRadialGradient(cx, hy - sunR * 0.1, sunR * 0.2, cx, hy, Math.max(w * 0.48, sunR * 2.8));
      horizonBloom.addColorStop(0.0, 'rgba(255, 168, 76, 0.55)');
      horizonBloom.addColorStop(0.28, 'rgba(255, 46, 147, 0.42)');
      horizonBloom.addColorStop(0.62, 'rgba(124, 34, 168, 0.2)');
      horizonBloom.addColorStop(1.0, 'rgba(20, 7, 48, 0)');
      staticCtx.fillStyle = horizonBloom;
      staticCtx.fillRect(0, 0, w, hy + 2);

      // 2. Pin-sharp background starfield
      for (const st of staticStars) {
        if (st.baseAlpha <= 0.02) continue;
        staticCtx.fillStyle = st.isCyan
          ? `rgba(186, 238, 255, ${st.baseAlpha.toFixed(3)})`
          : `rgba(250, 246, 255, ${st.baseAlpha.toFixed(3)})`;
        staticCtx.beginPath();
        staticCtx.arc(st.nx * w, st.ny * h, st.size, 0, Math.PI * 2);
        staticCtx.fill();
      }

      // 3. Soft sunset corona behind the striped Outrun sun
      const corona = staticCtx.createRadialGradient(cx, sunCy, sunR * 0.4, cx, sunCy, sunR * 2.15);
      corona.addColorStop(0.0, 'rgba(255, 224, 128, 0.46)');
      corona.addColorStop(0.38, 'rgba(255, 64, 138, 0.34)');
      corona.addColorStop(0.72, 'rgba(146, 40, 210, 0.14)');
      corona.addColorStop(1.0, 'rgba(146, 40, 210, 0)');
      staticCtx.fillStyle = corona;
      staticCtx.beginPath();
      staticCtx.arc(cx, sunCy, sunR * 2.15, 0, Math.PI * 2);
      staticCtx.fill();

      // Draw crisp Venetian-sliced sun clipped above horizonY
      const sunSprite = createRetroSunSprite(sunR);
      staticCtx.save();
      staticCtx.beginPath();
      staticCtx.rect(0, 0, w, hy);
      staticCtx.clip();
      staticCtx.drawImage(sunSprite, cx - sunSprite.width * 0.5, sunCy - sunSprite.height * 0.5);
      staticCtx.restore();

      // Subtle warm horizon mist softening bottom base of sun
      const mist = staticCtx.createLinearGradient(0, hy - sunR * 0.28, 0, hy);
      mist.addColorStop(0, 'rgba(255, 78, 160, 0)');
      mist.addColorStop(1, 'rgba(255, 118, 178, 0.24)');
      staticCtx.fillStyle = mist;
      staticCtx.fillRect(0, hy - sunR * 0.28, w, sunR * 0.28);

      // 4. Distant purple mountain silhouette ridge
      const mountainScale = hy;
      const farGrad = staticCtx.createLinearGradient(0, hy * 0.65, 0, hy);
      farGrad.addColorStop(0, '#2a0e54');
      farGrad.addColorStop(1, '#12052a');
      staticCtx.fillStyle = farGrad;
      staticCtx.beginPath();
      staticCtx.moveTo(-10, hy + 1);
      for (const [xf, hf] of FAR_RIDGE) {
        staticCtx.lineTo(xf * w, hy - hf * mountainScale);
      }
      staticCtx.lineTo(w + 10, hy + 1);
      staticCtx.closePath();
      staticCtx.fill();

      // Crisp silhouette glow along far ridge
      staticCtx.strokeStyle = 'rgba(255, 82, 168, 0.3)';
      staticCtx.lineWidth = 1;
      staticCtx.beginPath();
      for (let i = 0; i < FAR_RIDGE.length; i++) {
        const [xf, hf] = FAR_RIDGE[i];
        if (i === 0) staticCtx.moveTo(xf * w, hy - hf * mountainScale);
        else staticCtx.lineTo(xf * w, hy - hf * mountainScale);
      }
      staticCtx.stroke();

      // 5. Foreground low-poly faceted mountain flanks
      for (const m of LEFT_MOUNTAINS) drawMountainPeak(staticCtx, m, w, hy, mountainScale);
      for (const m of RIGHT_MOUNTAINS) drawMountainPeak(staticCtx, m, w, hy, mountainScale);

      // 6. Deep dark reflective cyber floor below horizon
      const floorGrad = staticCtx.createLinearGradient(0, hy, 0, h);
      floorGrad.addColorStop(0.0, '#180638');
      floorGrad.addColorStop(0.22, '#0e0424');
      floorGrad.addColorStop(0.65, '#090318');
      floorGrad.addColorStop(1.0, '#050110');
      staticCtx.fillStyle = floorGrad;
      staticCtx.fillRect(0, hy, w, h - hy + 2);

      // Tapered glowing sun reflection across central floor lane
      const floorH = h - hy;
      staticCtx.save();
      staticCtx.beginPath();
      staticCtx.rect(0, hy, w, floorH + 2);
      staticCtx.clip();
      const refl = staticCtx.createRadialGradient(cx, hy, 0, cx, hy + floorH * 0.25, Math.max(w * 0.26, floorH * 0.9));
      refl.addColorStop(0.0, 'rgba(255, 162, 88, 0.36)');
      refl.addColorStop(0.32, 'rgba(255, 46, 147, 0.22)');
      refl.addColorStop(0.68, 'rgba(139, 92, 246, 0.08)');
      refl.addColorStop(1.0, 'rgba(10, 4, 24, 0)');
      staticCtx.fillStyle = refl;
      staticCtx.fillRect(0, hy, w, floorH + 2);
      staticCtx.restore();

      // Glowing horizon laser beam
      const hBeam = staticCtx.createLinearGradient(0, 0, w, 0);
      hBeam.addColorStop(0.0, 'rgba(0, 240, 255, 0.25)');
      hBeam.addColorStop(0.25, 'rgba(0, 240, 255, 0.85)');
      hBeam.addColorStop(0.5, 'rgba(255, 198, 130, 0.98)');
      hBeam.addColorStop(0.75, 'rgba(255, 46, 147, 0.85)');
      hBeam.addColorStop(1.0, 'rgba(0, 240, 255, 0.25)');

      staticCtx.fillStyle = 'rgba(255, 76, 165, 0.16)';
      staticCtx.fillRect(0, hy - 2, w, 5);

      staticCtx.strokeStyle = hBeam;
      staticCtx.lineWidth = preview ? 1.4 : 2;
      staticCtx.beginPath();
      staticCtx.moveTo(0, hy);
      staticCtx.lineTo(w, hy);
      staticCtx.stroke();
    };

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent
        ? parent.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.max(1, rect.width);
      const nextH = Math.max(1, rect.height);
      if (initialized && Math.abs(nextW - width) < 0.5 && Math.abs(nextH - height) < 0.5) {
        return;
      }
      initialized = true;
      width = nextW;
      height = nextH;
      horizonY = height * (preview ? 0.61 : 0.565);

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      buildStaticLayer(width, height, dpr);
    };

    const drawGridAndStars = (elapsed: number) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(staticLayer, 0, 0, width, height);

      // Gentle upper-sky star twinkle
      for (let i = 0; i < twinkleStars.length; i++) {
        const st = twinkleStars[i];
        if (st.baseAlpha <= 0.02) continue;
        const tw = preview ? 0.9 : 0.52 + 0.48 * Math.sin(elapsed * st.speed + st.phase);
        const alpha = st.baseAlpha * tw;
        const sx = st.nx * width;
        const sy = st.ny * height;
        ctx.fillStyle = st.isCyan
          ? `rgba(186, 240, 255, ${(alpha * 0.28).toFixed(3)})`
          : `rgba(255, 220, 245, ${(alpha * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.size * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3D Perspective Neon Floor Grid
      const hy = horizonY;
      const floorH = Math.max(1, height - hy);
      const cx = width * 0.5;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hy + 0.5, width, floorH);
      ctx.clip();

      // Longitudinal perspective rails fading cleanly near vanishing point to avoid aliasing
      const railSpan = Math.max(width * 2.6, floorH * 4.5);
      const railCount = preview ? 16 : 22;
      const railFadeCyan = ctx.createLinearGradient(0, hy, 0, height);
      railFadeCyan.addColorStop(0.0, 'rgba(34, 230, 255, 0)');
      railFadeCyan.addColorStop(0.07, 'rgba(34, 230, 255, 0.28)');
      railFadeCyan.addColorStop(0.45, 'rgba(34, 230, 255, 0.52)');
      railFadeCyan.addColorStop(1.0, 'rgba(34, 230, 255, 0.78)');

      const railFadeHot = ctx.createLinearGradient(0, hy, 0, height);
      railFadeHot.addColorStop(0.0, 'rgba(255, 62, 157, 0)');
      railFadeHot.addColorStop(0.08, 'rgba(255, 62, 157, 0.35)');
      railFadeHot.addColorStop(0.5, 'rgba(255, 62, 157, 0.68)');
      railFadeHot.addColorStop(1.0, 'rgba(34, 230, 255, 0.9)');

      // Soft bloom pass
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.09)';
      ctx.lineWidth = preview ? 2.2 : 3.4;
      ctx.beginPath();
      for (let i = -railCount; i <= railCount; i++) {
        const bottomX = cx + (i / railCount) * railSpan;
        ctx.moveTo(cx, hy);
        ctx.lineTo(bottomX, height + 2);
      }
      ctx.stroke();

      // Crisp core pass
      ctx.lineWidth = preview ? 0.8 : 1.05;
      ctx.strokeStyle = railFadeCyan;
      ctx.beginPath();
      for (let i = -railCount; i <= railCount; i++) {
        if (Math.abs(i) === 1) continue;
        const bottomX = cx + (i / railCount) * railSpan;
        ctx.moveTo(cx, hy);
        ctx.lineTo(bottomX, height + 2);
      }
      ctx.stroke();

      // Highlighted central highway corridor rails
      ctx.strokeStyle = railFadeHot;
      ctx.lineWidth = preview ? 1.1 : 1.5;
      ctx.beginPath();
      for (const side of [-1, 1]) {
        const bottomX = cx + (side / railCount) * railSpan;
        ctx.moveTo(cx, hy);
        ctx.lineTo(bottomX, height + 2);
      }
      ctx.stroke();

      // Flowing depth-projected horizontal neon bars
      const barCount = preview ? 8 : 13;
      const scrollPhase = preview ? 0.35 : (elapsed * 0.34) % 1;

      for (let i = 0; i < barCount; i++) {
        const z = (i + scrollPhase) / barCount; // 0 (horizon) -> 1 (near camera)
        // Perspective foreshortening: bunched delicately at horizon, smooth accelerate down
        const persp = Math.pow(z, 2.55);
        const y = hy + persp * floorH;
        if (y <= hy + 1) continue;

        const fadeIn = smoothstep(0.0, 0.055, persp);
        const edgeAlpha = fadeIn * (0.28 + z * 0.56);

        // Soft laser aura
        ctx.strokeStyle = `rgba(255, 46, 147, ${(edgeAlpha * 0.22).toFixed(3)})`;
        ctx.lineWidth = preview ? 2.5 : 3.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();

        // Crisp glowing core (transitions subtly from magenta near horizon to rose-violet foreground)
        const r = Math.round(255 - z * 35);
        const g = Math.round(46 + z * 54);
        const b = Math.round(147 + z * 108);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${edgeAlpha.toFixed(3)})`;
        ctx.lineWidth = preview ? 0.85 : 1 + z * 0.7;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      ctx.restore();
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (isStatic) drawGridAndStars(0);
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    if (isStatic) {
      drawGridAndStars(0);
      return () => ro.disconnect();
    }

    let rafId = 0;
    let lastDraw = 0;
    let paused = document.hidden;
    const startTime = performance.now();
    const minInterval = 22; // crisp ~45fps, low CPU overhead

    const loop = (now: number) => {
      if (paused) return;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        drawGridAndStars((now - startTime) * 0.001);
      }
      rafId = requestAnimationFrame(loop);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (paused) {
        cancelAnimationFrame(rafId);
      } else {
        lastDraw = 0;
        rafId = requestAnimationFrame(loop);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    drawGridAndStars(0);
    if (!paused) rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [preview]);

  return <canvas ref={canvasRef} className="tb-sw-canvas" />;
}
