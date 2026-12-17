import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { findThrowable, type Throwable } from '../store/throwables';

export interface ThrowEvent {
  key: number;
  itemId: string;
  /** Görünüm koltuğu (0 = sen) */
  from: number;
  to: number;
}

interface Props {
  events: ThrowEvent[];
  onFinished: (key: number) => void;
}

const FLIGHT_MS = 820;
const LINGER_MS = 4600;

/** Uçan ürünler + istakada kalan çarpma izleri (ekranın üstünde, tıklamayı engellemez). */
export function ThrowLayer({ events, onFinished }: Props) {
  return (
    <div className="throw-layer" aria-hidden>
      {events.map((ev) => (
        <ThrowFlight key={ev.key} event={ev} onFinished={onFinished} />
      ))}
    </div>
  );
}

function anchorRect(seat: number, prefer: 'rack' | 'seat'): DOMRect | null {
  const rack = document.querySelector<HTMLElement>(`[data-rack-anchor="${seat}"]`);
  const seatEl = document.querySelector<HTMLElement>(`[data-seat-anchor="${seat}"]`);
  const el = prefer === 'rack' ? rack ?? seatEl : seatEl ?? rack;
  return el ? el.getBoundingClientRect() : null;
}

function ThrowFlight({
  event,
  onFinished,
}: {
  event: ThrowEvent;
  onFinished: (key: number) => void;
}) {
  const item = findThrowable(event.itemId);
  const projRef = useRef<HTMLSpanElement>(null);
  const [impact, setImpact] = useState<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const el = projRef.current;
    const fromRect = anchorRect(event.from, 'seat');
    const toRect = anchorRect(event.to, 'rack');
    if (!el || !fromRect || !toRect || !item) {
      onFinished(event.key);
      return;
    }

    const sx = fromRect.left + fromRect.width / 2;
    const sy = fromRect.top + fromRect.height / 2;
    // İstakanın üzerinde rastgele bir nokta
    const ex = toRect.left + toRect.width * (0.3 + Math.random() * 0.4);
    const ey = toRect.top + toRect.height * (0.35 + Math.random() * 0.3);
    const dx = ex - sx;
    const dy = ey - sy;
    const dist = Math.hypot(dx, dy);
    const arc = Math.min(260, 90 + dist * 0.35);
    const spin = (item.kind === 'flower' ? 200 : 540 + Math.random() * 360) * (dx < 0 ? -1 : 1);

    const frames: Keyframe[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = sx + dx * t;
      const y = sy + dy * t - arc * 4 * t * (1 - t);
      // Uzaktan yaklaşan his: ortada büyür, hedefte normale iner
      const scale = 0.9 + 0.75 * Math.sin(Math.PI * t) + 0.25 * t;
      frames.push({
        transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${spin * t}deg) scale(${scale})`,
        offset: t,
      });
    }

    const anim = el.animate(frames, {
      duration: FLIGHT_MS,
      easing: 'cubic-bezier(0.3, 0.05, 0.55, 1)',
      fill: 'forwards',
    });
    anim.onfinish = () => setImpact({ x: ex, y: ey });
    return () => anim.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!impact) return;
    const id = window.setTimeout(() => onFinished(event.key), LINGER_MS);
    return () => window.clearTimeout(id);
  }, [impact, event.key, onFinished]);

  if (!item) return null;

  if (!impact) {
    return (
      <span ref={projRef} className={`throw-proj throw-proj--${item.kind}`}>
        {item.emoji}
        <span className="throw-proj__shadow" />
      </span>
    );
  }

  return <ThrowImpact item={item} x={impact.x} y={impact.y} />;
}

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

const CONFETTI_COLORS = ['#ffd54a', '#ff5c8a', '#4fc3f7', '#7ee081', '#b388ff', '#ff9f43'];

function ThrowImpact({ item, x, y }: { item: Throwable; x: number; y: number }) {
  const particles = useMemo(() => {
    switch (item.kind) {
      case 'splat':
        return Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 + rand(-0.2, 0.2);
          const r = rand(28, 62);
          return {
            cls: 'throw-drop',
            style: {
              '--dx': `${Math.cos(a) * r}px`,
              '--dy': `${Math.sin(a) * r * 0.7}px`,
              '--size': `${rand(5, 12)}px`,
              '--delay': `${rand(0, 60)}ms`,
              background: item.color,
            },
          };
        });
      case 'smash':
        return [
          ...Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * Math.PI * 2 + rand(-0.3, 0.3);
            const r = rand(40, 80);
            return {
              cls: 'throw-chunk',
              style: {
                '--dx': `${Math.cos(a) * r}px`,
                '--dy': `${Math.sin(a) * r * 0.6 + 18}px`,
                '--rot': `${rand(-260, 260)}deg`,
                '--delay': `${rand(0, 40)}ms`,
              },
            };
          }),
          ...Array.from({ length: 14 }, () => {
            const a = rand(0, Math.PI * 2);
            const r = rand(20, 70);
            return {
              cls: 'throw-seed',
              style: {
                '--dx': `${Math.cos(a) * r}px`,
                '--dy': `${Math.sin(a) * r * 0.6 + 10}px`,
                '--rot': `${rand(0, 180)}deg`,
                '--delay': `${rand(0, 80)}ms`,
              },
            };
          }),
        ];
      case 'bounce':
        return Array.from({ length: 6 }, (_, i) => ({
          cls: 'throw-dust',
          style: {
            '--dx': `${(i - 2.5) * 14}px`,
            '--dy': `${rand(-14, -4)}px`,
            '--size': `${rand(10, 18)}px`,
            '--delay': `${80 + i * 20}ms`,
          },
        }));
      case 'flower':
        return Array.from({ length: 9 }, () => ({
          cls: 'throw-petal',
          style: {
            '--dx': `${rand(-46, 46)}px`,
            '--dy': `${rand(-70, -30)}px`,
            '--rot': `${rand(-180, 180)}deg`,
            '--delay': `${rand(0, 400)}ms`,
            background: item.color,
          },
        }));
      case 'confetti':
        return Array.from({ length: 46 }, () => {
          const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
          const r = rand(50, 120);
          return {
            cls: 'throw-confetti',
            style: {
              '--dx': `${Math.cos(a) * r}px`,
              '--up': `${Math.sin(a) * r}px`,
              '--dy': `${rand(40, 110)}px`,
              '--rot': `${rand(-720, 720)}deg`,
              '--delay': `${rand(0, 90)}ms`,
              background: CONFETTI_COLORS[Math.floor(rand(0, CONFETTI_COLORS.length))],
            },
          };
        });
      default:
        return [];
    }
  }, [item]);

  const tilt = useMemo(() => rand(-24, 24), []);

  return (
    <div
      className={`throw-impact throw-impact--${item.kind}`}
      style={{
        left: x,
        top: y,
        ['--item-color' as string]: item.color,
        ['--tilt' as string]: `${tilt}deg`,
      }}
    >
      {(item.kind === 'splat' || item.kind === 'smash') && <span className="throw-stain" />}
      {particles.map((p, i) => (
        <span key={i} className={p.cls} style={p.style as CSSProperties} />
      ))}
      <span className="throw-hit">{item.emoji}</span>
    </div>
  );
}
