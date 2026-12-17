import { useEffect, useLayoutEffect, useRef } from 'react';
import { SplatEngine, type Rect } from '../fx/splatEngine';
import { findThrowable } from '../store/throwables';

export interface ThrowEvent {
  key: number;
  itemId: string;
  /** Görünüm koltuğu (0 = sen) */
  from: number;
  to: number;
}

interface Props {
  events: ThrowEvent[];
  /** Ürün hedefin yüzüne çarptığı an */
  onImpact: (ev: ThrowEvent) => void;
  onFinished: (key: number) => void;
}

const WINDUP_MS = 260;
const FLIGHT_MS = 780;

function rectOf(selector: string): DOMRect | null {
  const el = document.querySelector<HTMLElement>(selector);
  return el ? el.getBoundingClientRect() : null;
}

function faceRect(seat: number) {
  return rectOf(`[data-face-anchor="${seat}"]`) ?? rectOf(`[data-seat-anchor="${seat}"]`);
}

function rackRect(seat: number): Rect | null {
  const r = rectOf(`[data-rack-anchor="${seat}"]`);
  return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
}

function shake(selector: string, strength: number) {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el?.animate) return;
  const s = strength;
  el.animate(
    [
      { translate: '0 0' },
      { translate: `${-s}px ${s * 0.4}px` },
      { translate: `${s * 0.8}px ${-s * 0.3}px` },
      { translate: `${-s * 0.5}px ${s * 0.2}px` },
      { translate: `${s * 0.2}px 0` },
      { translate: '0 0' },
    ],
    { duration: 420, easing: 'ease-out' },
  );
}

/** Uçan ürünler (DOM) + çarpma parçacıkları (canvas). */
export function ThrowLayer({ events, onImpact, onFinished }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SplatEngine | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new SplatEngine(canvasRef.current);
    engineRef.current = engine;
    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="throw-layer" aria-hidden>
      <canvas ref={canvasRef} className="throw-canvas" />
      {events.map((ev) => (
        <ThrowFlight
          key={ev.key}
          event={ev}
          onImpact={(x, y) => {
            const item = findThrowable(ev.itemId);
            if (item) engineRef.current?.burst(item, x, y, rackRect(ev.to));
            const strong = item?.kind === 'smash' || item?.kind === 'bounce' ? 7 : 4;
            shake(`[data-seat-anchor="${ev.to}"] .seat__card`, strong);
            shake(`[data-rack-anchor="${ev.to}"]`, strong * 0.6);
            onImpact(ev);
          }}
          onDone={() => onFinished(ev.key)}
        />
      ))}
    </div>
  );
}

function ThrowFlight({
  event,
  onImpact,
  onDone,
}: {
  event: ThrowEvent;
  onImpact: (x: number, y: number) => void;
  onDone: () => void;
}) {
  const item = findThrowable(event.itemId);
  const projRef = useRef<HTMLSpanElement>(null);
  const cbRef = useRef({ onImpact, onDone });
  cbRef.current = { onImpact, onDone };

  useLayoutEffect(() => {
    const el = projRef.current;
    if (!el || !item) {
      cbRef.current.onDone();
      return;
    }
    let anim: Animation | null = null;
    const startTimer = window.setTimeout(() => {
      const fromRect = faceRect(event.from);
      const toRect = faceRect(event.to);
      if (!fromRect || !toRect) {
        cbRef.current.onDone();
        return;
      }
      const sx = fromRect.left + fromRect.width * 0.75;
      const sy = fromRect.top + fromRect.height * 0.3;
      const ex = toRect.left + toRect.width * (0.42 + Math.random() * 0.16);
      const ey = toRect.top + toRect.height * (0.36 + Math.random() * 0.12);
      const dx = ex - sx;
      const dy = ey - sy;
      const dist = Math.hypot(dx, dy);
      const arc = Math.min(240, 80 + dist * 0.33);
      const spinTurns = item.kind === 'flower' ? 0.6 : 1.6 + Math.random();
      const spin = spinTurns * 360 * (dx < 0 ? -1 : 1);

      const frames: Keyframe[] = [];
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = sx + dx * t;
        const y = sy + dy * t - arc * 4 * t * (1 - t);
        // Kameraya yaklaşan his: ortada büyür; son anda ezilir
        const grow = 0.75 + 0.85 * Math.sin(Math.PI * t) + 0.35 * t;
        const squash = t > 0.94 ? 1.25 : 1;
        frames.push({
          transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${spin * t}deg) scale(${grow * squash}, ${grow / squash})`,
          offset: t,
        });
      }
      el.style.opacity = '1';
      anim = el.animate(frames, {
        duration: FLIGHT_MS + Math.min(260, dist * 0.2),
        easing: 'cubic-bezier(0.35, 0.05, 0.6, 1)',
        fill: 'forwards',
      });
      anim.onfinish = () => {
        el.style.opacity = '0';
        cbRef.current.onImpact(ex, ey);
        cbRef.current.onDone();
      };
    }, WINDUP_MS);

    return () => {
      window.clearTimeout(startTimer);
      anim?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!item) return null;
  return (
    <span ref={projRef} className={`throw-proj throw-proj--${item.kind}`} style={{ opacity: 0 }}>
      {item.emoji}
    </span>
  );
}
