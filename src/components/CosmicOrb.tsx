import React, { useEffect, useRef } from 'react';
import type { OrbState } from '../types';

interface CosmicOrbProps {
  state: OrbState;
  micLevel?: number;
  aiAudioLevel?: number;
  size?: number;
  onClick?: () => void;
  className?: string;
}

interface Palette {
  haloInner: string;
  haloMid: string;
  c1a: string;
  c1b: string;
  c2a: string;
  c2b: string;
  c3a: string;
  c3b: string;
  c4a: string;
  c4b: string;
}

function getPalette(orbState: OrbState): Palette {
  if (orbState === 'listening') {
    return {
      haloInner: 'rgba(0, 245, 160, ',
      haloMid: 'rgba(0, 217, 245, ',
      c1a: 'rgba(0, 245, 160, 0.65)',
      c1b: 'rgba(0, 175, 255, 0.28)',
      c2a: 'rgba(110, 255, 220, 0.72)',
      c2b: 'rgba(0, 140, 255, 0.24)',
      c3a: 'rgba(0, 217, 245, 0.52)',
      c3b: 'rgba(40, 255, 180, 0.22)',
      c4a: 'rgba(220, 255, 245, 0.78)',
      c4b: 'rgba(0, 245, 160, 0.14)',
    };
  }
  if (orbState === 'speaking') {
    return {
      haloInner: 'rgba(0, 225, 255, ',
      haloMid: 'rgba(130, 110, 255, ',
      c1a: 'rgba(0, 230, 255, 0.72)',
      c1b: 'rgba(0, 245, 160, 0.30)',
      c2a: 'rgba(155, 245, 255, 0.80)',
      c2b: 'rgba(70, 145, 255, 0.28)',
      c3a: 'rgba(165, 130, 255, 0.55)',
      c3b: 'rgba(0, 220, 255, 0.26)',
      c4a: 'rgba(240, 252, 255, 0.85)',
      c4b: 'rgba(80, 225, 255, 0.16)',
    };
  }
  if (orbState === 'thinking') {
    return {
      haloInner: 'rgba(135, 110, 255, ',
      haloMid: 'rgba(0, 180, 255, ',
      c1a: 'rgba(145, 110, 255, 0.65)',
      c1b: 'rgba(0, 185, 255, 0.28)',
      c2a: 'rgba(95, 225, 255, 0.72)',
      c2b: 'rgba(115, 80, 255, 0.26)',
      c3a: 'rgba(215, 120, 255, 0.48)',
      c3b: 'rgba(30, 180, 255, 0.24)',
      c4a: 'rgba(220, 240, 255, 0.78)',
      c4b: 'rgba(145, 110, 255, 0.14)',
    };
  }
  return {
    haloInner: 'rgba(25, 130, 255, ',
    haloMid: 'rgba(15, 70, 200, ',
    c1a: 'rgba(0, 175, 255, 0.55)',
    c1b: 'rgba(110, 75, 255, 0.25)',
    c2a: 'rgba(95, 225, 255, 0.70)',
    c2b: 'rgba(0, 110, 255, 0.25)',
    c3a: 'rgba(145, 110, 255, 0.42)',
    c3b: 'rgba(30, 180, 255, 0.20)',
    c4a: 'rgba(200, 245, 255, 0.75)',
    c4b: 'rgba(40, 165, 255, 0.10)',
  };
}

export const CosmicOrb: React.FC<CosmicOrbProps> = ({
  state,
  micLevel = 0,
  aiAudioLevel = 0,
  size = 190,
  onClick,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<OrbState>(state);
  const micRef = useRef<number>(micLevel);
  const aiRef = useRef<number>(aiAudioLevel);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    micRef.current = Math.max(0, Math.min(1, micLevel));
  }, [micLevel]);

  useEffect(() => {
    aiRef.current = Math.max(0, Math.min(1, aiAudioLevel));
  }, [aiAudioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let t = 0;
    let speed = 0.014;
    let glow = 1.0;
    let smoothMic = 0;
    let smoothAi = 0;
    let lastW = 0;
    let lastH = 0;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      lastW = rect.width;
      lastH = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (Math.abs(w - lastW) > 1 || Math.abs(h - lastH) > 1) resize();
      if (!w || !h) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const currentState = stateRef.current;
      let targetSpeed = 0.014;
      let targetGlow = 1.0;
      if (currentState === 'listening') {
        targetSpeed = 0.03;
        targetGlow = 1.4;
      } else if (currentState === 'thinking') {
        targetSpeed = 0.058;
        targetGlow = 1.65;
      } else if (currentState === 'speaking') {
        targetSpeed = 0.044;
        targetGlow = 1.75;
      }

      const targetMic = currentState === 'listening' ? micRef.current : 0;
      const targetAi = currentState === 'speaking' ? aiRef.current : 0;

      smoothMic += (targetMic - smoothMic) * 0.28;
      smoothAi += (targetAi - smoothAi) * 0.28;
      const pulseFallback =
        currentState === 'speaking'
          ? 0.22 + 0.16 * Math.sin(t * 2.4)
          : currentState === 'listening'
            ? 0.14 + 0.1 * Math.sin(t * 2.0)
            : 0;
      const activeEnergy = Math.max(smoothMic, smoothAi, pulseFallback);

      speed += (targetSpeed + activeEnergy * 0.045 - speed) * 0.1;
      glow += (targetGlow + activeEnergy * 0.65 - glow) * 0.12;
      t += speed;

      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const baseR = Math.min(w, h) * 0.35;
      const r = baseR * (1 + activeEnergy * 0.095 + Math.sin(t * 1.3) * 0.012);
      const pal = getPalette(currentState);

      const haloRadius = r * (1.42 + activeEnergy * 0.2);
      const halo = ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, haloRadius);
      halo.addColorStop(0, `${pal.haloInner}${Math.min(0.62, 0.32 * glow).toFixed(3)})`);
      halo.addColorStop(0.55, `${pal.haloMid}${Math.min(0.28, 0.12 * glow).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      const baseGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
      baseGrad.addColorStop(0, '#071630');
      baseGrad.addColorStop(0.65, '#030816');
      baseGrad.addColorStop(1, '#08224F');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      ctx.globalCompositeOperation = 'lighter';
      const ampBoost = 1 + activeEnergy * 0.55;
      const ribbons = [
        { c1: pal.c1a, c2: pal.c1b, phase: 0.0, amp: 0.42 * ampBoost, lw: 0.22 },
        { c1: pal.c2a, c2: pal.c2b, phase: 1.8, amp: 0.36 * ampBoost, lw: 0.12 },
        { c1: pal.c3a, c2: pal.c3b, phase: 3.4, amp: 0.48 * ampBoost, lw: 0.18 },
        { c1: pal.c4a, c2: pal.c4b, phase: 4.9, amp: 0.3 * ampBoost, lw: 0.055 },
      ];

      ribbons.forEach((rb, idx) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(t * 0.4 + rb.phase) * 0.7 + idx * 0.45);
        const grad = ctx.createLinearGradient(-r, -r * 0.5, r, r * 0.5);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.35, rb.c2);
        grad.addColorStop(0.75, rb.c1);
        grad.addColorStop(1, 'rgba(255,255,255,0.68)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = r * rb.lw * (1 + activeEnergy * 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        const yOff = Math.sin(t + rb.phase) * r * 0.28;
        const cpY1 = Math.cos(t * 1.1 + rb.phase) * r * rb.amp;
        const cpY2 = Math.sin(t * 0.9 - rb.phase) * r * rb.amp;
        ctx.moveTo(-r * 1.15, yOff);
        ctx.bezierCurveTo(-r * 0.35, cpY1, r * 0.35, cpY2, r * 1.15, -yOff * 0.7);
        ctx.stroke();
        ctx.restore();
      });

      const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      rim.addColorStop(0, 'rgba(90, 145, 255, 0.58)');
      rim.addColorStop(0.45, 'rgba(25, 80, 180, 0.10)');
      rim.addColorStop(0.8, pal.c1a);
      rim.addColorStop(1, 'rgba(220, 248, 255, 0.95)');
      ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(2, r * (0.045 + activeEnergy * 0.015));
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      rafId = requestAnimationFrame(draw);
    };

    resize();
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Cosmic Voice Orb"
      className={`relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 transition-transform active:scale-95 ${onClick ? 'cursor-pointer' : 'cursor-default'} ${className}`}
      style={{ width: size, height: size }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </button>
  );
};
