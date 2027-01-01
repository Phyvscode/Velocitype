import { useEffect, useRef } from 'react';

interface SingularityBackdropProps {
  preview?: boolean;
}

interface Star {
  nx: number; // normalized -0.5..0.5
  ny: number;
  depth: number; // 0.3..1 for subtle cursor parallax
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
  verticalJitter: number;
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
  isTop: boolean;
}

interface InfallingParticle {
  rNorm: number;
  angle: number;
  prevRNorm: number;
  prevAngle: number;
  infallRate: number;
  size: number;
  alpha: number;
  flash: number; // brief photon-sphere flash intensity
}

interface JetParticle {
  dir: 1 | -1;
  dist: number; // 1.05..3.5 in R
  lateral: number; // spread offset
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const rng = mulberry32(preview ? 7019 : 13337);

    // 1. Seed gravitationally lensed starfield with depth for parallax
    const starCount = preview ? 75 : 190;
    const stars: Star[] = Array.from({ length: starCount }, () => ({
      nx: rng() - 0.5,
      ny: rng() - 0.5,
      depth: 0.3 + rng() * 0.7,
      size: 0.45 + Math.pow(rng(), 2.8) * 1.65,
      alpha: 0.25 + rng() * 0.72,
      twinkleSpeed: 0.5 + rng() * 1.4,
      twinklePhase: rng() * Math.PI * 2,
    }));

    // 2. Seed equatorial accretion disk filaments (Keplerian differential rotation: ω ∝ r^-1.4)
    const filamentCount = preview ? 140 : 285;
    const filaments: Filament[] = Array.from({ length: filamentCount }, (_, i) => {
      const t = rng();
      const rNorm = 1.07 + Math.pow(t, 1.32) * 2.55;
      const isDust = i % 9 === 0 && rNorm > 1.85;
      const baseSpeed = 0.52 / Math.pow(rNorm, 1.4);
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

    // 3. Seed gravitationally lensed upper & lower Einstein arches
    const archCount = preview ? 56 : 112;
    const arches: LensedArc[] = Array.from({ length: archCount }, (_, i) => {
      const isTop = i < archCount * 0.62;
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

    // 4. Seed infalling matter sparks spiraling toward the photon sphere
    const spawnInfalling = (initial = false): InfallingParticle => {
      const rNorm = initial ? 1.2 + rng() * 3.1 : 3.2 + rng() * 1.3;
      const angle = rng() * Math.PI * 2;
      return {
        rNorm,
        angle,
        prevRNorm: rNorm,
        prevAngle: angle,
        infallRate: 0.12 + rng() * 0.16,
        size: 0.75 + rng() * 1.25,
        alpha: 0.35 + rng() * 0.55,
        flash: 0,
      };
    };

    const infallingCount = preview ? 12 : 28;
    const infalling: InfallingParticle[] = Array.from({ length: infallingCount }, () =>
      spawnInfalling(true)
    );

    // 5. Seed subtle relativistic polar micro-jet filaments
    const jetCount = preview ? 10 : 24;
    const jetParticles: JetParticle[] = Array.from({ length: jetCount }, (_, i) => ({
      dir: i % 2 === 0 ? -1 : 1,
      dist: 1.05 + rng() * 2.4,
      lateral: (rng() - 0.5) * 0.22,
      speed: 0.42 + rng() * 0.48,
      length: 0.22 + rng() * 0.36,
      alpha: 0.08 + rng() * 0.16,
    }));

    // 6. Gravitational wave / spacetime ripple pulses
    const ripples: RippleWave[] = [];
    let lastAutoRipple = -3.0; // emit first ripple ~2.5s after mount

    // 7. Interactive state (full-screen only)
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let energy = 0; // bounded 0..1 live typing surge
    let lastKeySparkTime = 0;
    let lastKeyRippleTime = 0;

    const handleMouseMove = (e: MouseEvent) => {
      pointerTargetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerTargetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const now = performance.now();
      energy = Math.min(1, energy + 0.14);

      // Rate-limited fresh infalling spark on typing
      if (now - lastKeySparkTime > 180) {
        lastKeySparkTime = now;
        const idx = Math.floor(Math.random() * infalling.length);
        const p = spawnInfalling(false);
        p.size = 1.3 + Math.random() * 1.1;
        p.alpha = 0.88;
        p.infallRate = 0.22 + Math.random() * 0.16;
        infalling[idx] = p;
      }

      // Occasional subtle ripple wave when typing energy peaks
      if (energy > 0.72 && now - lastKeyRippleTime > 2600 && ripples.length < 3) {
        lastKeyRippleTime = now;
        ripples.push({ rNorm: 1.03, maxR: 3.9, alpha: 0.24, speed: 0.95, width: 1.4 });
      }
    };

    if (!preview && !prefersReduced) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('keydown', handleKeyDown, { passive: true });
    }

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

    const drawPolarJets = (R: number, time: number, energyBoost: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (const dir of [-1, 1] as const) {
        // Soft breathing collimated plasma cone
        const pulse = 0.82 + 0.18 * Math.sin(time * 0.9 + (dir === 1 ? 1.2 : 0));
        const jetLen = R * (3.1 + energyBoost * 0.55);
        const jetGrad = ctx.createLinearGradient(0, dir * R * 0.98, 0, dir * jetLen);
        jetGrad.addColorStop(0.0, `rgba(255, 255, 255, ${((0.12 + energyBoost * 0.08) * pulse).toFixed(3)})`);
        jetGrad.addColorStop(0.28, `rgba(232, 232, 240, ${((0.065 + energyBoost * 0.04) * pulse).toFixed(3)})`);
        jetGrad.addColorStop(0.7, `rgba(180, 180, 195, ${(0.02 * pulse).toFixed(3)})`);
        jetGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = jetGrad;
        ctx.beginPath();
        ctx.moveTo(-R * 0.14, dir * R * 0.96);
        ctx.lineTo(R * 0.14, dir * R * 0.96);
        ctx.lineTo(R * 0.58, dir * jetLen);
        ctx.lineTo(-R * 0.58, dir * jetLen);
        ctx.closePath();
        ctx.fill();
      }

      // Delicate streaming micro-filaments inside the polar cones
      for (let i = 0; i < jetParticles.length; i++) {
        const jp = jetParticles[i];
        const frac = (jp.dist - 1.05) / 2.45;
        const fade = Math.sin(Math.max(0, Math.min(1, frac)) * Math.PI);
        const spread = jp.lateral * (0.5 + frac * 1.9);
        const y0 = jp.dir * jp.dist * R;
        const y1 = jp.dir * (jp.dist + jp.length) * R;
        const x0 = spread * R;
        const x1 = spread * 1.18 * R;
        const alpha = jp.alpha * fade * (1 + energyBoost * 0.65);
        if (alpha < 0.01) continue;

        ctx.strokeStyle = `rgba(245, 245, 252, ${Math.min(0.42, alpha).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, R * 0.01);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawDiskHalf = (
      R: number,
      tiltFlat: number,
      simTime: number,
      rawTime: number,
      frontHalf: boolean,
      energyBoost: number
    ) => {
      ctx.save();
      ctx.scale(1, tiltFlat);

      const baseStart = frontHalf ? 0 : Math.PI;
      const baseEnd = frontHalf ? Math.PI : Math.PI * 2;

      const outerGrad = ctx.createRadialGradient(0, 0, R * 1.02, 0, 0, R * 3.75);
      outerGrad.addColorStop(0.0, frontHalf ? `rgba(255,255,255,${(0.62 + energyBoost * 0.14).toFixed(3)})` : 'rgba(255,255,255,0.34)');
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

      const segments = preview ? 4 : 6;
      for (let i = 0; i < filaments.length; i++) {
        const f = filaments[i];
        const r = f.rNorm * R;
        const headAngle = (f.angle0 + simTime * f.speed) % (Math.PI * 2);
        const startA = headAngle;
        const endA = headAngle + f.arcLen;

        // Subtle high-frequency inner ISCO thermal shimmer
        const iscoShimmer =
          f.rNorm < 1.55
            ? 0.9 + 0.16 * Math.sin(rawTime * 7.5 + i * 2.13)
            : 1;

        for (let s = 0; s < segments; s++) {
          const a0 = startA + ((endA - startA) * s) / segments;
          const a1 = startA + ((endA - startA) * (s + 1)) / segments;
          const midA = (a0 + a1) * 0.5;
          const sinM = Math.sin(midA);

          if (frontHalf ? sinM < -0.02 : sinM >= 0.02) continue;

          const segT = (s + 0.5) / segments;
          const streakEnv = Math.sin(segT * Math.PI);
          const sideFade = Math.min(1, Math.abs(sinM) * 4.5 + 0.15);
          const doppler = dopplerFactor(Math.cos(midA), frontHalf ? 0.62 : 0.45);
          const alpha = Math.min(
            f.isDust ? 0.46 : 0.9,
            f.brightness *
              streakEnv *
              sideFade *
              iscoShimmer *
              (f.isDust ? 1 : doppler * (1 + energyBoost * 0.22)) *
              (frontHalf ? 0.85 : 0.42)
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

      if (frontHalf) {
        ctx.globalCompositeOperation = 'lighter';
        const innerBand = ctx.createLinearGradient(-R * 2.2, 0, R * 2.2, 0);
        innerBand.addColorStop(0.0, 'rgba(255,255,255,0.0)');
        innerBand.addColorStop(0.24, `rgba(255,255,255,${(0.52 + energyBoost * 0.14).toFixed(3)})`);
        innerBand.addColorStop(0.45, `rgba(255,255,255,${(0.88 + energyBoost * 0.1).toFixed(3)})`);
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

    const drawLensedArches = (R: number, simTime: number, energyBoost: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const topHalo = ctx.createRadialGradient(0, -R * 0.08, R * 0.98, 0, -R * 0.08, R * 2.02);
      topHalo.addColorStop(0.0, `rgba(255,255,255,${(0.52 + energyBoost * 0.12).toFixed(3)})`);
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

      const segs = preview ? 5 : 8;
      for (let i = 0; i < arches.length; i++) {
        const a = arches[i];
        const drift = Math.sin(simTime * a.speed + a.phase) * 0.09;
        const pulse = 0.85 + 0.15 * Math.sin(simTime * a.speed * 1.4 + a.phase);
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
          const alpha = Math.min(0.86, a.brightness * env * pulse * doppler * (0.72 + energyBoost * 0.16));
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

    const drawInfallingSparks = (R: number, tiltFlat: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < infalling.length; i++) {
        const p = infalling[i];
        const x1 = Math.cos(p.angle) * p.rNorm * R;
        const y1 = Math.sin(p.angle) * p.rNorm * R * tiltFlat * 1.65;
        const x0 = Math.cos(p.prevAngle) * p.prevRNorm * R;
        const y0 = Math.sin(p.prevAngle) * p.prevRNorm * R * tiltFlat * 1.65;

        const proximity = Math.max(0, 1 - (p.rNorm - 1.03) / 3.2);
        const alpha = Math.min(0.95, p.alpha * (0.35 + proximity * 0.75) + p.flash * 0.5);

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = p.size * (0.7 + proximity * 0.55);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // Bright head glint as particle accelerates near the photon sphere
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x1, y1, p.size * (0.75 + p.flash * 1.1), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawRipples = (R: number) => {
      if (ripples.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        if (rp.alpha <= 0.004) continue;
        ctx.strokeStyle = `rgba(244, 244, 252, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = rp.width;
        ctx.beginPath();
        ctx.arc(0, 0, rp.rNorm * R, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawAnamorphicFlare = (R: number, energyBoost: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Organic Doppler hotspot bloom on the approaching inner left limb
      ctx.save();
      ctx.translate(-R * 1.18, R * 0.03);
      ctx.scale(2.1, 0.56);
      const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.92);
      bloom.addColorStop(0.0, `rgba(255, 255, 255, ${(0.46 + energyBoost * 0.16).toFixed(3)})`);
      bloom.addColorStop(0.32, 'rgba(244, 244, 252, 0.18)');
      bloom.addColorStop(0.7, 'rgba(180, 180, 195, 0.05)');
      bloom.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle photographic horizontal anamorphic streak from the bright hotspot
      const streakW = R * (3.6 + energyBoost * 0.65);
      const streakGrad = ctx.createLinearGradient(-R * 1.18 - streakW, 0, -R * 1.18 + streakW, 0);
      streakGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
      streakGrad.addColorStop(0.36, `rgba(255,255,255,${(0.09 + energyBoost * 0.05).toFixed(3)})`);
      streakGrad.addColorStop(0.5, `rgba(255,255,255,${(0.34 + energyBoost * 0.16).toFixed(3)})`);
      streakGrad.addColorStop(0.64, `rgba(255,255,255,${(0.09 + energyBoost * 0.05).toFixed(3)})`);
      streakGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = streakGrad;
      ctx.fillRect(-R * 1.18 - streakW, R * 0.01 - 1.2, streakW * 2, 2.4);

      // Two whisper-soft ghost-lens bokeh rings along the optical axis
      if (!preview) {
        const ghosts = [
          { x: R * 0.95, y: -R * 0.02, r: R * 0.24, a: 0.065 + energyBoost * 0.03 },
          { x: R * 1.95, y: -R * 0.04, r: R * 0.13, a: 0.045 + energyBoost * 0.02 },
        ];
        for (const g of ghosts) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${g.a.toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const stepEffects = (dt: number, rawTime: number) => {
      // Smooth cursor parallax & typing surge decay
      pointerX += (pointerTargetX - pointerX) * Math.min(1, dt * 3.5);
      pointerY += (pointerTargetY - pointerY) * Math.min(1, dt * 3.5);
      energy = Math.max(0, energy - dt * 0.42);

      // Update infalling matter sparks along accelerating Keplerian spirals
      for (let i = 0; i < infalling.length; i++) {
        const p = infalling[i];
        p.prevRNorm = p.rNorm;
        p.prevAngle = p.angle;
        const speedBoost = 1 + energy * 0.6;
        const radialAccel = 1 / Math.max(0.35, p.rNorm * 0.42);
        const omega = 0.85 / Math.pow(Math.max(1.0, p.rNorm), 1.45);
        p.angle += omega * dt * speedBoost;
        p.rNorm -= p.infallRate * radialAccel * dt * speedBoost;

        if (p.rNorm < 1.24) {
          p.flash = Math.min(1, (1.24 - p.rNorm) / 0.21);
        } else {
          p.flash = 0;
        }

        if (p.rNorm <= 1.02) {
          infalling[i] = spawnInfalling(false);
        }
      }

      // Stream polar micro-jet particles outward
      for (let i = 0; i < jetParticles.length; i++) {
        const jp = jetParticles[i];
        jp.dist += jp.speed * dt * (1 + energy * 0.4);
        if (jp.dist > 3.5) {
          jp.dist = 1.05;
        }
      }

      // Emit periodic gravitational-wave ripple every ~5.5 seconds
      if (rawTime - lastAutoRipple >= 5.5) {
        lastAutoRipple = rawTime;
        ripples.push({ rNorm: 1.02, maxR: 3.85, alpha: 0.22, speed: 0.82, width: 1.25 });
      }

      // Expand & fade ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.rNorm += rp.speed * dt;
        const progress = (rp.rNorm - 1.02) / Math.max(0.1, rp.maxR - 1.02);
        rp.alpha = Math.max(0, (1 - progress) * 0.22);
        if (rp.rNorm >= rp.maxR) {
          ripples.splice(i, 1);
        }
      }
    };

    const drawFrame = (simTime: number, rawTime: number) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#020203';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const R = Math.min(width, height) * (preview ? 0.19 : 0.135);
      const tiltRad = ((-13 + pointerY * 2.2) * Math.PI) / 180;
      const tiltFlat = 0.21;

      // LAYER 1: Gravitationally lensed starfield with depth parallax
      ctx.save();
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const px = preview ? 0 : -pointerX * 14 * st.depth;
        const py = preview ? 0 : -pointerY * 10 * st.depth;
        const sx = cx + st.nx * width * 1.06 + px;
        const sy = cy + st.ny * height * 1.06 + py;
        const dx = sx - cx;
        const dy = sy - cy;
        const dist = Math.hypot(dx, dy);

        if (dist < R * 1.06) continue;

        const twinkle = 0.76 + 0.24 * Math.sin(rawTime * st.twinkleSpeed + st.twinklePhase);
        const alpha = st.alpha * twinkle;

        if (dist < R * 3.4) {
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
      ctx.translate(cx + (preview ? 0 : pointerX * 5), cy + (preview ? 0 : pointerY * 4));
      ctx.rotate(tiltRad);

      // LAYER 2: Asymmetric outer void mist + subtle polar micro-jets
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mistGrad = ctx.createRadialGradient(-R * 0.55, 0, R * 0.5, -R * 0.1, 0, R * 4.4);
      mistGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(0.13 + energy * 0.05).toFixed(3)})`);
      mistGrad.addColorStop(0.28, 'rgba(228, 228, 236, 0.065)');
      mistGrad.addColorStop(0.62, 'rgba(120, 120, 134, 0.025)');
      mistGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.arc(-R * 0.1, 0, R * 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawPolarJets(R, rawTime, energy);

      // LAYER 3: Expanding gravitational wave ripples (behind front disk)
      drawRipples(R);

      // LAYER 4: Gravitationally lensed upper & lower arches + back equatorial disk
      drawLensedArches(R, simTime, energy);
      drawDiskHalf(R, tiltFlat, simTime, rawTime, false, energy);

      // LAYER 5: Pitch-black event horizon shadow sphere + luminous asymmetric photon ring
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();

      const shadowCore = ctx.createRadialGradient(0, 0, R * 0.62, 0, 0, R * 1.02);
      shadowCore.addColorStop(0.0, 'rgba(0,0,0,1)');
      shadowCore.addColorStop(0.88, 'rgba(0,0,0,0.98)');
      shadowCore.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadowCore;
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.02, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = 'lighter';
      const photonSegs = preview ? 44 : 72;
      for (let i = 0; i < photonSegs; i++) {
        const a0 = (i / photonSegs) * Math.PI * 2;
        const a1 = ((i + 1.08) / photonSegs) * Math.PI * 2;
        const midA = (a0 + a1) * 0.5;
        const doppler = dopplerFactor(Math.cos(midA), 0.65);
        const alpha = Math.min(0.98, 0.24 + doppler * (0.44 + energy * 0.2));
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.015, a0, a1);
        ctx.lineWidth = Math.max(0.8, R * (0.014 + doppler * 0.01));
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, R * 1.045, a0, a1);
        ctx.lineWidth = Math.max(0.6, R * 0.028);
        ctx.strokeStyle = `rgba(240, 240, 248, ${(alpha * 0.26).toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();

      // LAYER 6: Front equatorial accretion disk + infalling plasma sparks
      drawDiskHalf(R, tiltFlat, simTime, rawTime, true, energy);
      drawInfallingSparks(R, tiltFlat);

      // LAYER 7: Organic Doppler hotspot bloom + subtle anamorphic flare & ghost rings
      drawAnamorphicFlare(R, energy);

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
      if (prefersReduced) drawFrame(0, 0);
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    if (prefersReduced) {
      drawFrame(0, 0);
      return () => ro.disconnect();
    }

    let rafId = 0;
    let lastDraw = 0;
    let lastTime = performance.now();
    let simTime = 0;
    const startTime = lastTime;
    const minInterval = preview ? 38 : 0;

    const loop = (now: number) => {
      if (now - lastDraw >= minInterval) {
        const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) * 0.001));
        lastTime = now;
        lastDraw = now;
        const rawTime = (now - startTime) * 0.001;
        stepEffects(dt, rawTime);
        // Typing energy gently accelerates accretion plasma swirl
        simTime += dt * (1 + energy * 0.75);
        drawFrame(simTime, rawTime);
      }
      rafId = requestAnimationFrame(loop);
    };

    drawFrame(0, 0);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (!preview) {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('keydown', handleKeyDown);
      }
    };
  }, [preview]);

  return <canvas ref={canvasRef} className="tb-sg-canvas" />;
}
