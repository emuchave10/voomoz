import React, { useEffect, useRef } from 'react';
import { GamePhase, WinToast } from '../types/game';
import { formatMultiplier } from '../utils/gameMath';
import { BrandWordmark } from './Brand';

interface GameCanvasProps {
  phase: GamePhase;
  multiplier: number;
  crashPoint: number;
  flightTimeSec: number;
  waitProgress: number;
  winToasts: WinToast[];
  onDismissToast: (id: string) => void;
  animationEnabled: boolean;
  isLowBalance: boolean;
  onReloadBalance: () => void;
}

const PLANE_SRC = '/plane.svg';
let cachedPlaneImage: HTMLImageElement | null = null;

function getPlaneImage(): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  if (!cachedPlaneImage) {
    const img = new Image();
    img.decoding = 'sync';
    img.src = PLANE_SRC;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
    cachedPlaneImage = img;
  }
  return cachedPlaneImage;
}

// Kick off eager image preload as soon as the module loads
if (typeof window !== 'undefined') {
  getPlaneImage();
}

/** Desenha o avião com a cauda assente na curva e a hélice a rodar. */
function drawPlaneSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  angle: number,
  nowMs: number,
  drawW: number
): void {
  const drawH = drawW * (img.naturalHeight / img.naturalWidth);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(-drawW * 0.08, -drawH * 0.88);
  ctx.drawImage(img, 0, 0, drawW, drawH);

  ctx.translate(drawW * 0.965, drawH * 0.54);
  const half = drawH * 0.4 * (0.35 + 0.65 * Math.abs(Math.cos(nowMs * 0.02)));
  ctx.strokeStyle = 'rgba(191, 243, 238, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(0, half);
  ctx.stroke();
  ctx.restore();
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  phase,
  multiplier,
  crashPoint,
  flightTimeSec,
  waitProgress,
  animationEnabled,
  isLowBalance,
  onReloadBalance,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    phase,
    multiplier,
    flightTimeSec,
    animationEnabled,
    sunAngle: 0,
    glowR: 52,
    glowG: 180,
    glowB: 255,
    glowAlpha: 0.5,
    flightStartMs: performance.now(),
    flyAwayStart: 0,
    lastPlanePos: { x: 16, y: 200, angle: 0 },
  });

  useEffect(() => {
    const prevPhase = stateRef.current.phase;
    stateRef.current.phase = phase;
    stateRef.current.multiplier = multiplier;
    stateRef.current.flightTimeSec = flightTimeSec;
    stateRef.current.animationEnabled = animationEnabled;

    if (prevPhase !== 'FLYING' && phase === 'FLYING') {
      stateRef.current.flightStartMs = performance.now();
      stateRef.current.glowR = 52;
      stateRef.current.glowG = 180;
      stateRef.current.glowB = 255;
      stateRef.current.glowAlpha = 0.5;
    }
    if (prevPhase !== 'CRASHED' && phase === 'CRASHED') {
      stateRef.current.flyAwayStart = performance.now();
    }
  }, [phase, multiplier, flightTimeSec, animationEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Preload the exact uploaded transparent airplane PNG immediately
    const planeImg = getPlaneImage();

    let rafId = 0;
    let lastFrameTime = performance.now();
    let canvasW = container.clientWidth || 320;
    let canvasH = container.clientHeight || 225;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      canvasW = Math.max(1, rect.width);
      canvasH = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(canvasW * dpr));
      canvas.height = Math.max(1, Math.floor(canvasH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const drawPlane = (
      px: number,
      py: number,
      imgAngle: number,
      spinMs: number,
      w: number
    ) => {
      if (planeImg && planeImg.complete && planeImg.naturalWidth > 0) {
        const drawW = w < 480 ? 94 : 114;
        drawPlaneSprite(ctx, planeImg, px, py, imgAngle, spinMs, drawW);
      }
    };

    const render = (now: number) => {
      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;

      const w = canvasW;
      const h = canvasH;

      const s = stateRef.current;
      // Background sunburst lines rotate ONLY while the airplane is actively flying.
      // When the airplane flies away (CRASHED) or is waiting, the lines stop completely.
      if (s.animationEnabled && s.phase === 'FLYING') {
        s.sunAngle += dt * 0.105;
      }

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      if (s.animationEnabled) {
        const originX = 0;
        const originY = h;
        const maxRadius = Math.hypot(w, h) * 1.35;
        const numRays = 80;

        ctx.save();
        ctx.translate(originX, originY);
        ctx.rotate(s.sunAngle);
        for (let i = 0; i < numRays; i++) {
          if (i % 2 === 0) {
            const a0 = (i / numRays) * Math.PI * 2;
            const a1 = ((i + 1) / numRays) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, maxRadius, a0, a1);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.068)';
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Subtle outer studio vignette preserving crisp sunburst ray contrast
      const vignette = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        Math.min(w, h) * 0.3,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.85
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);

      const padLeft = 0;
      const padBottom = 0;

      // - < 2.00x:  #34b4ff (rgb 52, 180, 255)
      // - 2.00x–9.99x: #913ef8 (rgb 145, 62, 248)
      // - >= 10.00x: #c017b4 (rgb 192, 23, 180)
      if (s.phase === 'FLYING') {
        let targetR = 52;
        let targetG = 180;
        let targetB = 255;
        let targetA = 0.50;
        if (s.multiplier >= 10) {
          targetR = 192;
          targetG = 23;
          targetB = 180;
          targetA = 0.60;
        } else if (s.multiplier >= 2) {
          targetR = 145;
          targetG = 62;
          targetB = 248;
          targetA = 0.56;
        }

        // Smooth organic color transition across 2.00x and 10.00x thresholds
        const blend = Math.min(1, dt * 4.5);
        s.glowR += (targetR - s.glowR) * blend;
        s.glowG += (targetG - s.glowG) * blend;
        s.glowB += (targetB - s.glowB) * blend;
        s.glowAlpha += (targetA - s.glowAlpha) * blend;

        const r = Math.round(s.glowR);
        const g = Math.round(s.glowG);
        const b = Math.round(s.glowB);

        const rx = Math.min(w * 0.44, 240);
        const ry = Math.min(h * 0.46, 130);
        ctx.save();
        ctx.translate(w * 0.5, h * 0.47);
        ctx.scale(rx / ry, 1);
        const centerGlow = ctx.createRadialGradient(0, 0, 6, 0, 0, ry);
        centerGlow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${s.glowAlpha.toFixed(3)})`);
        centerGlow.addColorStop(0.52, `rgba(${r}, ${g}, ${b}, ${(s.glowAlpha * 0.38).toFixed(3)})`);
        centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = centerGlow;
        ctx.beginPath();
        ctx.arc(0, 0, ry, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const drawW = w < 480 ? 94 : 114;
      const aspect =
        planeImg && planeImg.complete && planeImg.naturalWidth > 0
          ? planeImg.naturalHeight / planeImg.naturalWidth
          : 0.52;
      const drawH = drawW * aspect;

      // - Origin: bottom-left runway corner
      // - Peak point: nose reaches ~94% of canvas width, top of fuselage climbs to ~11% from top
      const startX = 8;
      const startY = Math.round(h - 3);
      const peakTailX = Math.max(w * 0.62, w * 0.94 - drawW * 0.905);
      const peakTailY = Math.max(drawH * 0.96 + h * 0.085, h * 0.29);

      if (s.animationEnabled && s.phase === 'WAITING') {
        // Rock-steady parked at exact bottom-left origin — zero wobble, zero tremble
        s.lastPlanePos = { x: startX, y: startY, angle: 0 };
        drawPlane(startX, startY, 0, now, w);
      } else if (s.animationEnabled && s.phase === 'FLYING') {
        // Plane accelerates low across the bottom runway first, then arcs smoothly up to the official top-right point
        const t = Math.max(0.016, (now - s.flightStartMs) / 1000);
        const riseDuration = 4.6;
        const p = Math.min(1, t / riseDuration);

        // Horizontal glides swiftly out from the left edge and eases cleanly into peakTailX (zero slope at p=1)
        const easedX = 1 - Math.pow(1 - p, 1.85);
        // Vertical lifts gently from the bottom axis along a true concave takeoff curve (zero slope at p=0 and p=1)
        const smoothStep = p * p * (3 - 2 * p);
        const easedY = Math.pow(smoothStep, 1.25);

        // Smooth C1-continuous oscillation between the official high crest and mid-right cruising trough
        const dipWave =
          t > riseDuration ? (1 - Math.cos((t - riseDuration) * 1.42)) * 0.5 : 0;
        const dipOffsetY = dipWave * (h * 0.25);
        const dipOffsetX = -dipWave * (w * 0.072);

        const tailX = startX + easedX * (peakTailX - startX) + dipOffsetX;
        const tailY = startY - easedY * (startY - peakTailY) + dipOffsetY;

        const cpX = tailX * 0.56;
        const cpY = h - (h - tailY) * 0.025;

        const fillGrad = ctx.createLinearGradient(0, tailY, 0, h);
        fillGrad.addColorStop(0, 'rgba(15, 181, 166, 0.42)');
        fillGrad.addColorStop(0.55, 'rgba(15, 181, 166, 0.22)');
        fillGrad.addColorStop(1, 'rgba(15, 181, 166, 0.06)');

        ctx.beginPath();
        ctx.moveTo(padLeft, h - padBottom);
        ctx.quadraticCurveTo(cpX, cpY, tailX, tailY);
        ctx.lineTo(tailX, h - padBottom);
        ctx.closePath();
        ctx.fillStyle = fillGrad;
        ctx.fill();

        ctx.save();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#0fb5a6';
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(padLeft, h - padBottom);
        ctx.quadraticCurveTo(cpX, cpY, tailX, tailY);
        ctx.stroke();
        ctx.restore();

        s.lastPlanePos = { x: tailX, y: tailY, angle: 0 };
        drawPlane(tailX, tailY, 0, now, w);
      } else if (s.animationEnabled && s.phase === 'CRASHED') {
        // Instant high-velocity fly-away off the upper-right edge — lines remain frozen
        const elapsedFlyAway = Math.max(0.018, (now - s.flyAwayStart) / 1000);
        if (elapsedFlyAway < 0.40) {
          const p = Math.min(1, elapsedFlyAway / 0.38);
          const move = p * 0.85 + p * p * 0.50;
          const fx = s.lastPlanePos.x + move * (w * 1.15);
          const fy = s.lastPlanePos.y - move * (h * 0.72);
          ctx.save();
          ctx.globalAlpha = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
          drawPlane(fx, fy, -0.06, now, w);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[225px] sm:h-[268px] lg:h-[310px] rounded-[18px] overflow-hidden border border-[#2a2b2e] bg-[#000000] select-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center z-10 px-3 text-center">
        {phase === 'WAITING' && (
          <div className="flex flex-col items-center gap-3">
            <BrandWordmark className="text-[30px] sm:text-[36px]" />
            <p className="text-[13px] text-[#c5cad6]">Próxima ronda a começar</p>
            <div className="w-48 sm:w-56 h-[5px] rounded-full bg-[#36393f] overflow-hidden">
              <div
                className="h-full bg-[#ffb238] rounded-full"
                style={{ width: `${Math.max(0, Math.min(100, waitProgress * 100))}%` }}
              />
            </div>
          </div>
        )}

        {phase === 'FLYING' && (
          <div className="flex flex-col items-center">
            <div
              className="font-multiplier font-extrabold tracking-[-0.03em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
              style={{ fontSize: 'clamp(3.6rem, 9.2vw, 5.25rem)', lineHeight: 1 }}
            >
              {formatMultiplier(multiplier)}
            </div>
          </div>
        )}

        {phase === 'CRASHED' && (
          <div className="flex flex-col items-center gap-2">
            <span className="font-display text-[20px] sm:text-[26px] font-semibold tracking-[0.03em] text-white uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              O avião partiu
            </span>
            <div
              className="font-multiplier font-extrabold tracking-[-0.03em] text-[#d0021b] drop-shadow-[0_3px_14px_rgba(0,0,0,0.88)]"
              style={{ fontSize: 'clamp(3.6rem, 9.2vw, 5.25rem)', lineHeight: 0.96 }}
            >
              {formatMultiplier(crashPoint)}
            </div>
          </div>
        )}
      </div>

      {/* Zero-Balance Compact Reload Overlay */}
      {isLowBalance && phase === 'WAITING' && (
        <div className="absolute inset-0 z-30 bg-black/82 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="max-w-xs w-full rounded-xl bg-[#18191d] border border-[#30333c] p-4 text-center shadow-2xl">
            <h3 className="font-display text-sm font-bold text-white">
              Saldo demo esgotado
            </h3>
            <p className="mt-1 text-xs text-[#a6abb5]">
              Perdeu todo o saldo virtual. Pode repor a demo sem custos.
            </p>
            <button
              type="button"
              onClick={onReloadBalance}
              className="btn-game-bet mt-3 w-full px-3 py-2 rounded-lg text-white text-xs font-extrabold uppercase tracking-wide cursor-pointer"
            >
              Repor saldo demo
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
