import { useEffect, useRef } from 'react';

interface SingularityBackdropProps {
  preview?: boolean;
}

interface Star {
  nx: number;
  ny: number;
  size: number;
  alpha: number;
}

interface Filament {
  rNorm: number;
  angle0: number;
  arcLen: number;
  speed: number;
  width: number;
  brightness: number;
  isDust?: boolean;
}

interface LensedArc {
  rNorm: number;
  heightScale: number;
  spanStart: number;
  spanEnd: number;
  width: number;
  brightness: number;
  phase: number;
  speed: number;
}

interface InfallingParticle {
  rNorm: number;
  angle: number;
  prevRNorm: number;
  prevAngle: number;
  infallRate: number;
  size: number;
  alpha: number;
  flash: number;
}

interface JetParticle {
  dir: 1 | -1;
  dist: number;
  lateral: number;
  speed: number;
  length: number;
  alpha: number;
}

interface RippleWave {
  rNorm: number;
  maxR: number;
  alpha: number;
  speed: number;
  width: number;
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

function dopplerFactor(cosAngle: number, strength = 0.58): number {
  const approach = Math.max(-1, Math.min(1, -cosAngle));
  return Math.max(
    0.16,
    Math.min(1.55, 0.72 + approach * strength + Math.pow(Math.max(0, approach), 2) * 0.28)
  );
}

export default function SingularityBackdrop({ preview = false }: SingularityBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const rng = mulberry32(preview ? 7019 : 13337);

    // Pre-seeded deterministic starfield & plasma geometry
    const starCount = preview ? 70 : 160;
    const stars: Star[] = Array.from({ length: starCount }, () => ({
      nx: rng() - 0.5,
      ny: rng() - 0.5,
      size: 0.6 + Math.pow(rng(), 2.6) * 1.5,
      alpha: 0.28 + rng() * 0.68,
    }));

    // Lean high-impact filament counts (~40x fewer strokes than before)
    const filamentCount = preview ? 48 : 64;
    const filaments: Filament[] = Array.from({ length: filamentCount }, (_, i) => {
      const t = rng();
      const rNorm = 1.09 + Math.pow(t, 1.32) * 2.5;
      const isDust = i % 8 === 0 && rNorm > 1.9;
      const baseSpeed = 0.52 / Math.pow(rNorm, 1.4);
      const radialHeat = Math.exp(-(rNorm - 1.09) * 0.88);
      return {
        rNorm,
        angle0: rng() * Math.PI * 2,
        arcLen: 0.34 + rng() * (isDust ? 0.95 : 0.9),
        speed: baseSpeed * (0.9 + rng() * 0.2),
        width: isDust ? 0.042 + rng() * 0.05 : 0.014 + rng() * 0.028 * (1.2 - t * 0.45),
        brightness: isDust ? 0.34 + rng() * 0.24 : 0.24 + radialHeat * (0.58 + rng() * 0.28),
        isDust,
      };
    });

    const archCount = preview ? 22 : 28;
    const arches: LensedArc[] = Array.from({ length: archCount }, (_, i) => {
      const isTop = i < archCount * 0.62;
      const t = rng();
      const rNorm = 1.04 + Math.pow(t, 1.4) * (isTop ? 0.88 : 0.58);
      const radialHeat = Math.exp(-(rNorm - 1.04) * 1.75);
      const center = isTop ? -Math.PI / 2 : Math.PI / 2;
      const spread = (rng() - 0.5) * (isTop ? 2.5 : 2.3);
      const len = 0.4 + rng() * 0.78;
      return {
        rNorm,
        heightScale: isTop ? 0.97 + rng() * 0.06 : 0.85 + rng() * 0.06,
        spanStart: center + spread - len / 2,
        spanEnd: center + spread + len / 2,
        width: 0.014 + rng() * 0.028 * (1 - t * 0.35),
        brightness: (isTop ? 0.92 : 0.72) * (0.2 + radialHeat * (0.6 + rng() * 0.24)),
        phase: rng() * Math.PI * 2,
        speed: 0.22 + rng() * 0.32,
      };
    });

    const spawnInfalling = (initial = false): InfallingParticle => {
      const rNorm = initial ? 1.2 + rng() * 3.1 : 3.2 + rng() * 1.3;
      const angle = rng() * Math.PI * 2;
      return {
        rNorm,
        angle,
        prevRNorm: rNorm,
        prevAngle: angle,
        infallRate: 0.14 + rng() * 0.16,
        size: 0.85 + rng() * 1.15,
        alpha: 0.38 + rng() * 0.52,
        flash: 0,
      };
    };

    const infalling: InfallingParticle[] = Array.from(
      { length: preview ? 8 : 16 },
      () => spawnInfalling(true)
    );

    const jetParticles: JetParticle[] = Array.from(
      { length: preview ? 6 : 12 },
      (_, i) => ({
        dir: i % 2 === 0 ? -1 : 1,
        dist: 1.08 + rng() * 2.3,
        lateral: (rng() - 0.5) * 0.2,
        speed: 0.44 + rng() * 0.42,
        length: 0.25 + rng() * 0.32,
        alpha: 0.1 + rng() * 0.14,
      })
    );

    const ripples: RippleWave[] = [];
    let lastAutoRipple = -3.0;

    // Interactive state (full-screen only)
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let energy = 0;
    let lastKeySparkTime = 0;
    let lastKeyRippleTime = 0;

    const handleMouseMove = (e: MouseEvent) => {
      pointerTargetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerTargetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const now = performance.now();
      energy = Math.min(1, energy + 0.12);

      if (now - lastKeySparkTime > 220) {
        lastKeySparkTime = now;
        const idx = Math.floor(Math.random() * infalling.length);
        const p = spawnInfalling(false);
        p.size = 1.3 + Math.random() * 0.9;
        p.alpha = 0.85;
        infalling[idx] = p;
      }

      if (energy > 0.78 && now - lastKeyRippleTime > 3000 && ripples.length < 2) {
        lastKeyRippleTime = now;
        ripples.push({ rNorm: 1.03, maxR: 3.85, alpha: 0.22, speed: 0.95, width: 1.3 });
      }
    };

    const isStaticMode = preview || prefersReduced;

    if (!isStaticMode) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('keydown', handleKeyDown, { passive: true });
    }

    // Offscreen static background cache (starfield, void mist, polar cones, base disk glows, vignette)
    const staticCanvas = document.createElement('canvas');
    const sCtx = staticCanvas.getContext('2d', { alpha: false });

    let width = 1;
    let height = 1;
    let dpr = 1;
    const tiltRad = (-13 * Math.PI) / 180;
    const tiltFlat = 0.21;

    const rebuildStaticCache = () => {
      if (!sCtx) return;
      staticCanvas.width = Math.round(width * dpr);
      staticCanvas.height = Math.round(height * dpr);
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const R = Math.min(width, height) * (preview ? 0.19 : 0.135);

      // Deep obsidian void
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.fillStyle = '#020203';
      sCtx.fillRect(0, 0, width, height);

      // Gravitationally lensed starfield (fast fillRect for distant stars)
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const sx = cx + st.nx * width * 1.04;
        const sy = cy + st.ny * height * 1.04;
        const dx = sx - cx;
        const dy = sy - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < R * 1.06) continue;

        if (dist < R * 3.2) {
          const lensStrength = Math.pow(Math.max(0, 1 - dist / (R * 3.2)), 2);
          const deflectedDist = dist + lensStrength * R * 0.4;
          const angle = Math.atan2(dy, dx);
          const arcSpan = lensStrength * 0.15;
          sCtx.beginPath();
          sCtx.arc(cx, cy, deflectedDist, angle - arcSpan, angle + arcSpan);
          sCtx.strokeStyle = `rgba(255, 255, 255, ${(st.alpha * 0.8).toFixed(3)})`;
          sCtx.lineWidth = Math.max(0.7, st.size * (0.85 + lensStrength * 0.35));
          sCtx.lineCap = 'round';
          sCtx.stroke();
        } else {
          sCtx.fillStyle = `rgba(248, 248, 252, ${st.alpha.toFixed(3)})`;
          sCtx.fillRect(sx - st.size * 0.5, sy - st.size * 0.5, st.size, st.size);
        }
      }

      // Tilted black hole static layers
      sCtx.save();
      sCtx.translate(cx, cy);
      sCtx.rotate(tiltRad);
      sCtx.globalCompositeOperation = 'lighter';

      // Asymmetric outer void mist
      const mistGrad = sCtx.createRadialGradient(-R * 0.5, 0, R * 0.5, -R * 0.1, 0, R * 4.3);
      mistGrad.addColorStop(0.0, 'rgba(255,255,255,0.14)');
      mistGrad.addColorStop(0.3, 'rgba(228,228,236,0.065)');
      mistGrad.addColorStop(0.65, 'rgba(120,120,134,0.022)');
      mistGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
      sCtx.fillStyle = mistGrad;
      sCtx.beginPath();
      sCtx.arc(-R * 0.1, 0, R * 4.3, 0, Math.PI * 2);
      sCtx.fill();

      // Subtle polar micro-jet cones
      for (const dir of [-1, 1] as const) {
        const jetLen = R * 3.1;
        const jetGrad = sCtx.createLinearGradient(0, dir * R * 0.98, 0, dir * jetLen);
        jetGrad.addColorStop(0.0, 'rgba(255,255,255,0.11)');
        jetGrad.addColorStop(0.3, 'rgba(232,232,240,0.055)');
        jetGrad.addColorStop(0.72, 'rgba(180,180,195,0.018)');
        jetGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        sCtx.fillStyle = jetGrad;
        sCtx.beginPath();
        sCtx.moveTo(-R * 0.14, dir * R * 0.96);
        sCtx.lineTo(R * 0.14, dir * R * 0.96);
        sCtx.lineTo(R * 0.54, dir * jetLen);
        sCtx.lineTo(-R * 0.54, dir * jetLen);
        sCtx.closePath();
        sCtx.fill();
      }

      // Lensed upper & lower Einstein base halos
      const topHalo = sCtx.createRadialGradient(0, -R * 0.08, R * 0.98, 0, -R * 0.08, R * 2.02);
      topHalo.addColorStop(0.0, 'rgba(255,255,255,0.52)');
      topHalo.addColorStop(0.18, 'rgba(244,244,250,0.28)');
      topHalo.addColorStop(0.5, 'rgba(180,180,192,0.1)');
      topHalo.addColorStop(1.0, 'rgba(0,0,0,0)');
      sCtx.beginPath();
      sCtx.arc(0, 0, R * 2.02, Math.PI, Math.PI * 2);
      sCtx.arc(0, 0, R * 0.98, Math.PI * 2, Math.PI, true);
      sCtx.closePath();
      sCtx.fillStyle = topHalo;
      sCtx.fill();

      const botHalo = sCtx.createRadialGradient(0, R * 0.06, R * 0.98, 0, R * 0.06, R * 1.66);
      botHalo.addColorStop(0.0, 'rgba(255,255,255,0.38)');
      botHalo.addColorStop(0.24, 'rgba(228,228,236,0.18)');
      botHalo.addColorStop(0.64, 'rgba(140,140,152,0.06)');
      botHalo.addColorStop(1.0, 'rgba(0,0,0,0)');
      sCtx.beginPath();
      sCtx.arc(0, 0, R * 1.66, 0, Math.PI);
      sCtx.arc(0, 0, R * 0.98, Math.PI, 0, true);
      sCtx.closePath();
      sCtx.fillStyle = botHalo;
      sCtx.fill();

      // Back equatorial base glow
      sCtx.save();
      sCtx.scale(1, tiltFlat);
      const backGlow = sCtx.createRadialGradient(0, 0, R * 1.02, 0, 0, R * 3.6);
      backGlow.addColorStop(0.0, 'rgba(255,255,255,0.34)');
      backGlow.addColorStop(0.18, 'rgba(230,230,238,0.2)');
      backGlow.addColorStop(0.42, 'rgba(160,160,174,0.12)');
      backGlow.addColorStop(1.0, 'rgba(0,0,0,0)');
      sCtx.beginPath();
      sCtx.arc(0, 0, R * 3.6, Math.PI, Math.PI * 2);
      sCtx.arc(0, 0, R * 1.01, Math.PI * 2, Math.PI, true);
      sCtx.closePath();
      sCtx.fillStyle = backGlow;
      sCtx.fill();
      sCtx.restore();

      // Soft edge vignette on static cache
      sCtx.restore();
      const vig = sCtx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.28,
        cx,
        cy,
        Math.max(width, height) * 0.72
      );
      vig.addColorStop(0.0, 'rgba(0,0,0,0)');
      vig.addColorStop(1.0, preview ? 'rgba(2,2,3,0.32)' : 'rgba(2,2,3,0.58)');
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.fillStyle = vig;
      sCtx.fillRect(0, 0, width, height);
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(1, rect?.width || window.innerWidth);
      height = Math.max(1, rect?.height || window.innerHeight);
      dpr = preview ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildStaticCache();
    };

    const drawDynamicDiskHalf = (
      R: number,
      simTime: number,
      frontHalf: boolean,
      energyBoost: number
    ) => {
      ctx.save();
      ctx.scale(1, tiltFlat);

      if (frontHalf) {
        ctx.globalCompositeOperation = 'lighter';
        const frontGlow = ctx.createRadialGradient(0, 0, R * 1.02, 0, 0, R * 3.6);
        frontGlow.addColorStop(0.0, `rgba(255,255,255,${(0.58 + energyBoost * 0.14).toFixed(3)})`);
        frontGlow.addColorStop(0.16, 'rgba(248,248,252,0.4)');
        frontGlow.addColorStop(0.4, 'rgba(180,180,192,0.14)');
        frontGlow.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.beginPath();
        ctx.arc(0, 0, R * 3.6, 0, Math.PI);
        ctx.arc(0, 0, R * 1.01, Math.PI, 0, true);
        ctx.closePath();
        ctx.fillStyle = frontGlow;
        ctx.fill();
      }

      // 2 segments per filament (dramatically faster than 6)
      for (let i = 0; i < filaments.length; i++) {
        const f = filaments[i];
        const r = f.rNorm * R;
        const headAngle = (f.angle0 + simTime * f.speed) % (Math.PI * 2);

        for (let s = 0; s < 2; s++) {
          const a0 = headAngle + f.arcLen * 0.5 * s;
          const a1 = a0 + f.arcLen * 0.5;
          const midA = (a0 + a1) * 0.5;
          const sinM = Math.sin(midA);
          if (frontHalf ? sinM < -0.02 : sinM >= 0.02) continue;

          const sideFade = Math.min(1, Math.abs(sinM) * 4.2 + 0.16);
          const doppler = dopplerFactor(Math.cos(midA), frontHalf ? 0.62 : 0.45);
          const alpha = Math.min(
            f.isDust ? 0.44 : 0.88,
            f.brightness * sideFade * (f.isDust ? 1 : doppler * (1 + energyBoost * 0.2)) * (frontHalf ? 0.85 : 0.4)
          );
          if (alpha < 0.02) continue;

          ctx.beginPath();
          ctx.arc(0, 0, r, a0, a1);
          ctx.lineWidth = f.width * R;
          ctx.lineCap = 'round';
          if (f.isDust) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(3, 3, 5, ${alpha.toFixed(3)})`;
          } else {
            ctx.globalCompositeOperation = 'lighter';
            const shade = Math.min(255, Math.round(208 + doppler * 32));
            ctx.strokeStyle = `rgba(${shade}, ${shade}, ${Math.min(255, shade + 4)}, ${alpha.toFixed(3)})`;
          }
          ctx.stroke();
        }
      }

      if (frontHalf) {
        ctx.globalCompositeOperation = 'lighter';
        const innerBand = ctx.createLinearGradient(-R * 2.2, 0, R * 2.2, 0);
        innerBand.addColorStop(0.0, 'rgba(255,255,255,0)');
        innerBand.addColorStop(0.24, `rgba(255,255,255,${(0.5 + energyBoost * 0.14).toFixed(3)})`);
        innerBand.addColorStop(0.45, `rgba(255,255,255,${(0.86 + energyBoost * 0.1).toFixed(3)})`);
        innerBand.addColorStop(0.68, 'rgba(220,220,228,0.4)');
        innerBand.addColorStop(1.0, 'rgba(180,180,192,0)');
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.18, 0.02, Math.PI - 0.02);
        ctx.lineWidth = R * 0.16;
        ctx.strokeStyle = innerBand;
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawFrame = (simTime: number) => {
      // Single GPU blit of cached static background
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(staticCanvas, 0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const R = Math.min(width, height) * (preview ? 0.19 : 0.135);
      const liveTilt = tiltRad + (preview ? 0 : pointerY * 0.032);

      ctx.save();
      ctx.translate(cx + (preview ? 0 : pointerX * 5), cy + (preview ? 0 : pointerY * 4));
      ctx.rotate(liveTilt);

      // Polar micro-jet streaks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < jetParticles.length; i++) {
        const jp = jetParticles[i];
        const frac = (jp.dist - 1.05) / 2.45;
        const fade = Math.sin(Math.max(0, Math.min(1, frac)) * Math.PI);
        const spread = jp.lateral * (0.5 + frac * 1.85);
        const alpha = jp.alpha * fade * (1 + energy * 0.6);
        if (alpha < 0.015) continue;
        ctx.strokeStyle = `rgba(245,245,252,${Math.min(0.4, alpha).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, R * 0.011);
        ctx.beginPath();
        ctx.moveTo(spread * R, jp.dir * jp.dist * R);
        ctx.lineTo(spread * 1.18 * R, jp.dir * (jp.dist + jp.length) * R);
        ctx.stroke();
      }
      ctx.restore();

      // Expanding gravitational-wave ripples
      if (ripples.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          ctx.strokeStyle = `rgba(244,244,252,${rp.alpha.toFixed(3)})`;
          ctx.lineWidth = rp.width;
          ctx.beginPath();
          ctx.arc(0, 0, rp.rNorm * R, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Lensed upper/lower arch filaments (2 segments each)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < arches.length; i++) {
        const a = arches[i];
        const drift = Math.sin(simTime * a.speed + a.phase) * 0.09;
        const span = a.spanEnd - a.spanStart;
        const r = a.rNorm * R;
        ctx.save();
        ctx.scale(1, a.heightScale);
        for (let s = 0; s < 2; s++) {
          const a0 = a.spanStart + drift + span * 0.5 * s;
          const a1 = a0 + span * 0.5;
          const doppler = dopplerFactor(Math.cos((a0 + a1) * 0.5), 0.52);
          const alpha = Math.min(0.84, a.brightness * doppler * (0.7 + energy * 0.16));
          if (alpha < 0.02) continue;
          ctx.beginPath();
          ctx.arc(0, 0, r, a0, a1);
          ctx.lineWidth = a.width * R;
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(240,240,248,${alpha.toFixed(3)})`;
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // Back equatorial disk filaments
      drawDynamicDiskHalf(R, simTime, false, energy);

      // Pitch-black event horizon shadow sphere + crisp asymmetric photon ring
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = 'lighter';
      const photonSegs = preview ? 28 : 40;
      for (let i = 0; i < photonSegs; i++) {
        const a0 = (i / photonSegs) * Math.PI * 2;
        const a1 = ((i + 1.1) / photonSegs) * Math.PI * 2;
        const doppler = dopplerFactor(Math.cos((a0 + a1) * 0.5), 0.65);
        const alpha = Math.min(0.98, 0.25 + doppler * (0.44 + energy * 0.18));
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.015, a0, a1);
        ctx.lineWidth = Math.max(0.8, R * (0.015 + doppler * 0.01));
        ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();

      // Front equatorial disk slicing in front of shadow
      drawDynamicDiskHalf(R, simTime, true, energy);

      // Infalling matter sparks spiraling toward the photon sphere
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < infalling.length; i++) {
        const p = infalling[i];
        const x1 = Math.cos(p.angle) * p.rNorm * R;
        const y1 = Math.sin(p.angle) * p.rNorm * R * tiltFlat * 1.65;
        const x0 = Math.cos(p.prevAngle) * p.prevRNorm * R;
        const y0 = Math.sin(p.prevAngle) * p.prevRNorm * R * tiltFlat * 1.65;
        const proximity = Math.max(0, 1 - (p.rNorm - 1.03) / 3.2);
        const alpha = Math.min(0.95, p.alpha * (0.35 + proximity * 0.72) + p.flash * 0.48);
        ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.lineWidth = p.size * (0.75 + proximity * 0.5);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();

      // Organic Doppler hotspot bloom + subtle horizontal anamorphic streak
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.save();
      ctx.translate(-R * 1.18, R * 0.03);
      ctx.scale(2.1, 0.56);
      const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.92);
      bloom.addColorStop(0.0, `rgba(255,255,255,${(0.45 + energy * 0.16).toFixed(3)})`);
      bloom.addColorStop(0.35, 'rgba(244,244,252,0.16)');
      bloom.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const streakW = R * (3.4 + energy * 0.6);
      const streakGrad = ctx.createLinearGradient(-R * 1.18 - streakW, 0, -R * 1.18 + streakW, 0);
      streakGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
      streakGrad.addColorStop(0.38, `rgba(255,255,255,${(0.08 + energy * 0.05).toFixed(3)})`);
      streakGrad.addColorStop(0.5, `rgba(255,255,255,${(0.32 + energy * 0.16).toFixed(3)})`);
      streakGrad.addColorStop(0.62, `rgba(255,255,255,${(0.08 + energy * 0.05).toFixed(3)})`);
      streakGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = streakGrad;
      ctx.fillRect(-R * 1.18 - streakW, R * 0.01 - 1.1, streakW * 2, 2.2);
      ctx.restore();

      ctx.restore();
    };

    const stepEffects = (dt: number, rawTime: number) => {
      pointerX += (pointerTargetX - pointerX) * Math.min(1, dt * 3.5);
      pointerY += (pointerTargetY - pointerY) * Math.min(1, dt * 3.5);
      energy = Math.max(0, energy - dt * 0.44);

      for (let i = 0; i < infalling.length; i++) {
        const p = infalling[i];
        p.prevRNorm = p.rNorm;
        p.prevAngle = p.angle;
        const speedBoost = 1 + energy * 0.55;
        const radialAccel = 1 / Math.max(0.35, p.rNorm * 0.42);
        const omega = 0.85 / Math.pow(Math.max(1.0, p.rNorm), 1.45);
        p.angle += omega * dt * speedBoost;
        p.rNorm -= p.infallRate * radialAccel * dt * speedBoost;
        p.flash = p.rNorm < 1.24 ? Math.min(1, (1.24 - p.rNorm) / 0.21) : 0;
        if (p.rNorm <= 1.02) infalling[i] = spawnInfalling(false);
      }

      for (let i = 0; i < jetParticles.length; i++) {
        const jp = jetParticles[i];
        jp.dist += jp.speed * dt * (1 + energy * 0.38);
        if (jp.dist > 3.5) jp.dist = 1.08;
      }

      if (rawTime - lastAutoRipple >= 5.5) {
        lastAutoRipple = rawTime;
        ripples.push({ rNorm: 1.02, maxR: 3.85, alpha: 0.22, speed: 0.82, width: 1.25 });
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.rNorm += rp.speed * dt;
        const progress = (rp.rNorm - 1.02) / Math.max(0.1, rp.maxR - 1.02);
        rp.alpha = Math.max(0, (1 - progress) * 0.22);
        if (rp.rNorm >= rp.maxR) ripples.splice(i, 1);
      }
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (isStaticMode) drawFrame(0);
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    // Theme Picker previews & reduced-motion users render 1 crisp static frame (0% CPU/GPU)
    if (isStaticMode) {
      drawFrame(0);
      return () => ro.disconnect();
    }

    let rafId = 0;
    let lastDraw = 0;
    let lastTime = performance.now();
    let simTime = 0;
    let paused = document.hidden;
    const startTime = lastTime;
    const minInterval = 33; // smooth 30fps cap for background canvas

    const loop = (now: number) => {
      if (paused) return;
      if (now - lastDraw >= minInterval) {
        const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) * 0.001));
        lastTime = now;
        lastDraw = now;
        const rawTime = (now - startTime) * 0.001;
        stepEffects(dt, rawTime);
        simTime += dt * (1 + energy * 0.7);
        drawFrame(simTime);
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
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [preview]);

  return <canvas ref={canvasRef} className="tb-sg-canvas" />;
}
