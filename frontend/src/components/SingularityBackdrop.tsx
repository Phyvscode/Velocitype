import { useEffect, useRef } from 'react';

interface SingularityBackdropProps {
  preview?: boolean;
}

interface Star {
  nx: number; // normalized -0.5..0.5
  ny: number;
  size: number;
  alpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
}

interface Filament {
  rNorm: number; // radius in multiples of shadow radius R
  angle0: number;
  arcLen: number;
  speed: number; // Keplerian angular velocity
  width: number; // relative stroke width
  brightness: number;
  verticalJitter: number; // slight warping/thickness variation
  isDust?: boolean;
}

interface LensedArc {
  rNorm: number; // radius factor above/below event horizon
  heightScale: number; // vertical flattening/stretch
  spanStart: number; // radians along upper/lower semicircle
  spanEnd: number;
  width: number;
  brightness: number;
  phase: number;
  speed: number;
  isTop: boolean;
}

// Deterministic PRNG so the black hole starfield & filaments feel intentional every load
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

// Relativistic Doppler beaming factor: left side (cosA < 0) approaches viewer => hotter/brighter
function dopplerFactor(cosAngle: number, strength = 0.58): number {
  const approach = Math.max(-1, Math.min(1, -cosAngle));
  return Math.max(0.16, Math.min(1.55, 0.72 + approach * strength + Math.pow(Math.max(0, approach), 2) * 0.28));
}

export default function SingularityBackdrop({ preview = false }: SingularityBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const rng = mulberry32(preview ? 7019 : 13337);

    // 1. Seed gravitationally lensed starfield
    const starCount = preview ? 75 : 180;
    const stars: Star[] = Array.from({ length: starCount }, () => ({
      nx: rng() - 0.5,
      ny: rng() - 0.5,
      size: 0.45 + Math.pow(rng(), 2.8) * 1.65,
      alpha: 0.25 + rng() * 0.72,
      twinkleSpeed: 0.5 + rng() * 1.4,
      twinklePhase: rng() * Math.PI * 2,
    }));

    // 2. Seed equatorial accretion disk filaments (Keplerian differential rotation: ω ∝ r^-1.4)
    const filamentCount = preview ? 140 : 280;
    const filaments: Filament[] = Array.from({ length: filamentCount }, (_, i) => {
      const t = rng();
      const rNorm = 1.07 + Math.pow(t, 1.32) * 2.55; // denser near photon sphere
      const isDust = i % 9 === 0 && rNorm > 1.85;
      const baseSpeed = 0.52 / Math.pow(rNorm, 1.4);
      // Inner plasma is incandescent white, outer plasma cools into silver-ash
      const radialHeat = Math.exp(-(rNorm - 1.07) * 0.92);
      return {
        rNorm,
        angle0: rng() * Math.PI * 2,
        arcLen: 0.22 + rng() * (isDust ? 0.85 : 0.78),
        speed: baseSpeed * (0.9 + rng() * 0.22),
        width: isDust ? 0.032 + rng() * 0.055 : 0.008 + rng() * 0.026 * (1.2 - t * 0.5),
        brightness: isDust ? 0.34 + rng() * 0.26 : 0.14 + radialHeat * (0.58 + rng() * 0.36),
        verticalJitter: (rng() - 0.5) * 0.04,
        isDust,
      };
    });

    // 3. Seed gravitationally lensed upper & lower Einstein arches (far side bent over/under shadow)
    const archCount = preview ? 56 : 112;
    const arches: LensedArc[] = Array.from({ length: archCount }, (_, i) => {
      const isTop = i < archCount * 0.62; // top arch slightly brighter/fuller due to disk tilt
      const t = rng();
      const rNorm = 1.03 + Math.pow(t, 1.45) * (isTop ? 0.92 : 0.62);
      const radialHeat = Math.exp(-(rNorm - 1.03) * 1.9);
      const center = isTop ? -Math.PI / 2 : Math.PI / 2;
      const spread = (rng() - 0.5) * (isTop ? 2.55 : 2.35);
      const len = 0.28 + rng() * 0.72;
      return {
        rNorm,
        heightScale: isTop ? 0.96 + rng() * 0.08 : 0.84 + rng() * 0.08,
        spanStart: center + spread - len / 2,
        spanEnd: center + spread + len / 2,
        width: 0.008 + rng() * 0.028 * (1 - t * 0.4),
        brightness: (isTop ? 0.88 : 0.68) * (0.14 + radialHeat * (0.62 + rng() * 0.28)),
        phase: rng() * Math.PI * 2,
        speed: 0.22 + rng() * 0.35,
        isTop,
      };
    });

    let width = 1;
    let height = 1;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(1, rect?.width || window.innerWidth);
      height = Math.max(1, rect?.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, preview ? 1.5 : 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawDiskHalf = (
      R: number,
      tiltFlat: number,
      time: number,
      frontHalf: boolean
    ) => {
      // Base volumetric monochrome plasma glow for this half
      ctx.save();
      ctx.scale(1, tiltFlat);

      const baseStart = frontHalf ? 0 : Math.PI;
      const baseEnd = frontHalf ? Math.PI : Math.PI * 2;

      // Broad diffuse outer accretion band
      const outerGrad = ctx.createRadialGradient(0, 0, R * 1.02, 0, 0, R * 3.75);
      outerGrad.addColorStop(0.0, frontHalf ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.34)');
      outerGrad.addColorStop(0.14, frontHalf ? 'rgba(248,248,252,0.44)' : 'rgba(230,230,238,0.22)');
      outerGrad.addColorStop(0.36, 'rgba(180,180,192,0.16)');
      outerGrad.addColorStop(0.68, 'rgba(92,92,102,0.06)');
      outerGrad.addColorStop(1.0, 'rgba(0,0,0,0)');

      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.arc(0, 0, R * 3.75, baseStart, baseEnd);
      ctx.arc(0, 0, R * 1.01, baseEnd, baseStart, true);
      ctx.closePath();
      ctx.fillStyle = outerGrad;
      ctx.fill();

      // Draw Keplerian plasma filaments (subdivided so Doppler beaming fades smoothly along each streak)
      const segments = preview ? 4 : 6;
      for (let i = 0; i < filaments.length; i++) {
        const f = filaments[i];
        const r = f.rNorm * R;
        const headAngle = (f.angle0 + time * f.speed) % (Math.PI * 2);
        const startA = headAngle;
        const endA = headAngle + f.arcLen;

        for (let s = 0; s < segments; s++) {
          const a0 = startA + ((endA - startA) * s) / segments;
          const a1 = startA + ((endA - startA) * (s + 1)) / segments;
          const midA = (a0 + a1) * 0.5;
          const sinM = Math.sin(midA);

          // Front half = sin >= 0, Back half = sin < 0
          if (frontHalf ? sinM < -0.02 : sinM >= 0.02) continue;

          // Smooth fade at both ends of each plasma streak
          const segT = (s + 0.5) / segments;
          const streakEnv = Math.sin(segT * Math.PI);
          // Smooth edge transition near horizon plane
          const sideFade = Math.min(1, Math.abs(sinM) * 4.5 + 0.15);
          const doppler = dopplerFactor(Math.cos(midA), frontHalf ? 0.62 : 0.45);
          const alpha = Math.min(
            f.isDust ? 0.46 : 0.88,
            f.brightness * streakEnv * sideFade * (f.isDust ? 1 : doppler) * (frontHalf ? 0.85 : 0.42)
          );
          if (alpha < 0.015) continue;

          const rr = r * (1 + f.verticalJitter);
          ctx.beginPath();
          ctx.arc(0, 0, rr, a0, a1);
          ctx.lineWidth = f.width * R;
          ctx.lineCap = 'round';
          if (f.isDust) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(3, 3, 5, ${alpha.toFixed(3)})`;
          } else {
            ctx.globalCompositeOperation = 'lighter';
            const shade = Math.min(255, Math.round(205 + doppler * 34));
            ctx.strokeStyle = `rgba(${shade}, ${shade}, ${Math.min(255, shade + 4)}, ${alpha.toFixed(3)})`;
          }
          ctx.stroke();
        }
      }

      // Subtle inner razor-bright glowing core band slicing across the front of the shadow
      if (frontHalf) {
        ctx.globalCompositeOperation = 'lighter';
        const innerBand = ctx.createLinearGradient(-R * 2.2, 0, R * 2.2, 0);
        innerBand.addColorStop(0.0, 'rgba(255,255,255,0.0)');
        innerBand.addColorStop(0.24, 'rgba(255,255,255,0.52)');
        innerBand.addColorStop(0.45, 'rgba(255,255,255,0.88)');
        innerBand.addColorStop(0.68, 'rgba(220,220,228,0.42)');
        innerBand.addColorStop(1.0, 'rgba(180,180,192,0.0)');

        ctx.beginPath();
        ctx.arc(0, 0, R * 1.18, 0.02, Math.PI - 0.02);
        ctx.lineWidth = R * 0.16;
        ctx.strokeStyle = innerBand;
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawLensedArches = (R: number, time: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Soft diffuse Einstein-lensed halo hugging upper and lower limbs
      const topHalo = ctx.createRadialGradient(0, -R * 0.08, R * 0.98, 0, -R * 0.08, R * 2.02);
      topHalo.addColorStop(0.0, 'rgba(255,255,255,0.52)');
      topHalo.addColorStop(0.16, 'rgba(244,244,250,0.28)');
      topHalo.addColorStop(0.48, 'rgba(180,180,192,0.10)');
      topHalo.addColorStop(1.0, 'rgba(0,0,0,0)');

      ctx.beginPath();
      ctx.arc(0, 0, R * 2.02, Math.PI, Math.PI * 2);
      ctx.arc(0, 0, R * 0.98, Math.PI * 2, Math.PI, true);
      ctx.closePath();
      ctx.fillStyle = topHalo;
      ctx.fill();

      const botHalo = ctx.createRadialGradient(0, R * 0.06, R * 0.98, 0, R * 0.06, R * 1.66);
      botHalo.addColorStop(0.0, 'rgba(255,255,255,0.38)');
      botHalo.addColorStop(0.22, 'rgba(228,228,236,0.18)');
      botHalo.addColorStop(0.62, 'rgba(140,140,152,0.06)');
      botHalo.addColorStop(1.0, 'rgba(0,0,0,0)');

      ctx.beginPath();
      ctx.arc(0, 0, R * 1.66, 0, Math.PI);
      ctx.arc(0, 0, R * 0.98, Math.PI, 0, true);
      ctx.closePath();
      ctx.fillStyle = botHalo;
      ctx.fill();

      // Shearing gravitationally-bent plasma filaments arching cleanly over & under the shadow
      const segs = preview ? 5 : 8;
      for (let i = 0; i < arches.length; i++) {
        const a = arches[i];
        const drift = Math.sin(time * a.speed + a.phase) * 0.09;
        const pulse = 0.85 + 0.15 * Math.sin(time * a.speed * 1.4 + a.phase);
        const r = a.rNorm * R;

        ctx.save();
        ctx.scale(1, a.heightScale);
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const a0 = a.spanStart + drift + (a.spanEnd - a.spanStart) * t0;
          const a1 = a.spanStart + drift + (a.spanEnd - a.spanStart) * t1;
          const midA = (a0 + a1) * 0.5;
          const env = Math.sin(((s + 0.5) / segs) * Math.PI);
          const doppler = dopplerFactor(Math.cos(midA), 0.52);
          const alpha = Math.min(0.84, a.brightness * env * pulse * doppler * 0.72);
          if (alpha < 0.015) continue;

          ctx.beginPath();
          ctx.arc(0, 0, r, a0, a1);
          ctx.lineWidth = a.width * R;
          ctx.lineCap = 'round';
          const shade = Math.min(255, Math.round(212 + doppler * 28));
          ctx.strokeStyle = `rgba(${shade}, ${shade}, ${Math.min(255, shade + 4)}, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const drawFrame = (time: number) => {
      // Clear to deep obsidian void
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#020203';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const R = Math.min(width, height) * (preview ? 0.19 : 0.135);
      const tiltRad = (-13 * Math.PI) / 180;
      const tiltFlat = 0.21; // crisp near-edge-on Gargantua viewing angle

      // LAYER 1: Gravitationally lensed starfield with micro-arcs near shadow
      ctx.save();
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const sx = cx + st.nx * width * 1.06;
        const sy = cy + st.ny * height * 1.06;
        const dx = sx - cx;
        const dy = sy - cy;
        const dist = Math.hypot(dx, dy);

        // Hide stars directly behind the event horizon shadow
        if (dist < R * 1.06) continue;

        const twinkle = 0.76 + 0.24 * Math.sin(time * st.twinkleSpeed + st.twinklePhase);
        const alpha = st.alpha * twinkle;

        if (dist < R * 3.4) {
          // Deflect radially outward and stretch tangentially into Einstein-lens arcs
          const lensStrength = Math.pow(Math.max(0, 1 - dist / (R * 3.4)), 2);
          const deflectedDist = dist + lensStrength * R * 0.42;
          const angle = Math.atan2(dy, dx);
          const lx = cx + Math.cos(angle) * deflectedDist;
          const ly = cy + Math.sin(angle) * deflectedDist;
          const arcSpan = lensStrength * 0.16;

          ctx.beginPath();
          ctx.arc(cx, cy, deflectedDist, angle - arcSpan, angle + arcSpan);
          ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.6, st.size * (0.9 + lensStrength * 0.4));
          ctx.lineCap = 'round';
          ctx.stroke();

          // tiny core glint
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(lx, ly, st.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(248, 248, 252, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Enter tilted black hole coordinate frame
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tiltRad);

      // LAYER 2: Asymmetric outer void mist biased toward Doppler-bright left side
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mistGrad = ctx.createRadialGradient(-R * 0.55, 0, R * 0.5, -R * 0.1, 0, R * 4.4);
      mistGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.13)');
      mistGrad.addColorStop(0.28, 'rgba(228, 228, 236, 0.065)');
      mistGrad.addColorStop(0.62, 'rgba(120, 120, 134, 0.025)');
      mistGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.arc(-R * 0.1, 0, R * 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // LAYER 3: Gravitationally lensed upper & lower arches + back equatorial disk
      drawLensedArches(R, time);
      drawDiskHalf(R, tiltFlat, time, false);

      // LAYER 4: Event horizon pitch-black shadow sphere + razor-thin asymmetric photon ring
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner edge darkening so shadow reads truly abyssal
      const shadowCore = ctx.createRadialGradient(0, 0, R * 0.62, 0, 0, R * 1.02);
      shadowCore.addColorStop(0.0, 'rgba(0,0,0,1)');
      shadowCore.addColorStop(0.88, 'rgba(0,0,0,0.98)');
      shadowCore.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadowCore;
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.02, 0, Math.PI * 2);
      ctx.fill();

      // Razor-thin asymmetric photon ring (bright white approaching left limb -> dim silver right limb)
      ctx.globalCompositeOperation = 'lighter';
      const photonSegs = preview ? 44 : 72;
      for (let i = 0; i < photonSegs; i++) {
        const a0 = (i / photonSegs) * Math.PI * 2;
        const a1 = ((i + 1.08) / photonSegs) * Math.PI * 2;
        const midA = (a0 + a1) * 0.5;
        const doppler = dopplerFactor(Math.cos(midA), 0.65);
        const alpha = Math.min(0.96, 0.24 + doppler * 0.44);
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.015, a0, a1);
        ctx.lineWidth = Math.max(0.8, R * (0.014 + doppler * 0.01));
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.stroke();

        // Ultra-fine secondary inner scatter line
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.045, a0, a1);
        ctx.lineWidth = Math.max(0.6, R * 0.028);
        ctx.strokeStyle = `rgba(240, 240, 248, ${(alpha * 0.24).toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();

      // LAYER 5: Front equatorial accretion disk slicing VISIBLY IN FRONT of the shadow sphere
      drawDiskHalf(R, tiltFlat, time, true);

      // LAYER 6: Organic Doppler hotspot lens bloom on the approaching inner left limb
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(-R * 1.18, R * 0.03);
      ctx.scale(2.1, 0.56);
      const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.92);
      bloom.addColorStop(0.0, 'rgba(255, 255, 255, 0.46)');
      bloom.addColorStop(0.32, 'rgba(244, 244, 252, 0.18)');
      bloom.addColorStop(0.7, 'rgba(180, 180, 195, 0.05)');
      bloom.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore(); // exit tilted frame

      // Soft outer edge vignette to keep foreground typing text effortless to read
      const vig = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.26,
        cx,
        cy,
        Math.max(width, height) * 0.72
      );
      vig.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1.0, preview ? 'rgba(2, 2, 3, 0.35)' : 'rgba(2, 2, 3, 0.62)');
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (prefersReduced) drawFrame(0);
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    if (prefersReduced) {
      drawFrame(0);
      return () => ro.disconnect();
    }

    let rafId = 0;
    let lastDraw = 0;
    const minInterval = preview ? 38 : 0; // ~26fps for small theme-picker cards, 60fps full-screen
    const startTime = performance.now();

    const loop = (now: number) => {
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        const elapsed = (now - startTime) * 0.001;
        drawFrame(elapsed);
      }
      rafId = requestAnimationFrame(loop);
    };

    drawFrame(0);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [preview]);

  return <canvas ref={canvasRef} className="tb-sg-canvas" />;
}
