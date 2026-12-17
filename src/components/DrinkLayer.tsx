import { useLayoutEffect, useRef, useState } from 'react';
import { findDrink } from '../store/drinks';
import { DrinkGlass } from './DrinkGlass';

export interface DrinkEvent {
  key: number;
  drinkId: string;
  /** Görünüm koltuğu (0 = sen) */
  from: number;
  to: number;
  /** Bardağın üstünde çıkan kısa yazı */
  label: string;
}

interface Props {
  events: DrinkEvent[];
  onArrive: (ev: DrinkEvent) => void;
  onFinished: (key: number) => void;
}

const SERVE_MS = 1100;
const STAY_MS = 9000;
const GLASS = 30;

function faceRect(seat: number): DOMRect | null {
  const el =
    document.querySelector<HTMLElement>(`[data-face-anchor="${seat}"]`) ??
    document.querySelector<HTMLElement>(`[data-seat-anchor="${seat}"]`);
  return el ? el.getBoundingClientRect() : null;
}

function DrinkServe({
  event,
  onArrive,
  onDone,
}: {
  event: DrinkEvent;
  onArrive: () => void;
  onDone: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [arrived, setArrived] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const drink = findDrink(event.drinkId);
  const cbs = useRef({ onArrive, onDone });
  cbs.current = { onArrive, onDone };

  useLayoutEffect(() => {
    const target = faceRect(event.to);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const h = GLASS * 1.5;
    const x = target ? Math.min(vw - GLASS - 6, target.right - GLASS * 0.75) : vw / 2;
    const y = target ? Math.min(vh - h - 6, Math.max(6, target.bottom - h * 0.92)) : vh / 2;
    setPos({ x, y });

    const src = event.from !== event.to ? faceRect(event.from) : null;
    const sx = src ? src.left + src.width / 2 - GLASS / 2 : vw - GLASS - 20;
    const sy = src ? src.top + src.height / 2 - h / 2 : -h - 10;
    const dx = sx - x;
    const dy = sy - y;

    const timers: number[] = [];
    requestAnimationFrame(() => {
      const el = ref.current;
      if (el?.animate) {
        el.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) rotate(-6deg)`, opacity: 0 },
            { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) rotate(4deg)`, opacity: 1, offset: 0.45 },
            { transform: 'translate(0, -6px) rotate(-2deg)', offset: 0.85 },
            { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
          ],
          { duration: SERVE_MS, easing: 'cubic-bezier(.3,.7,.3,1)' },
        );
      }
    });
    timers.push(
      window.setTimeout(() => {
        setArrived(true);
        cbs.current.onArrive();
      }, SERVE_MS),
    );
    timers.push(window.setTimeout(() => setLeaving(true), SERVE_MS + STAY_MS));
    timers.push(window.setTimeout(() => cbs.current.onDone(), SERVE_MS + STAY_MS + 500));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [event.from, event.to]);

  if (!drink || !pos) return null;

  return (
    <div
      ref={ref}
      className={`drink-serve ${arrived ? 'is-arrived' : ''} ${leaving ? 'is-leaving' : ''}`}
      style={{ left: pos.x, top: pos.y }}
    >
      {!arrived && <span className="drink-serve__tray" />}
      <div className="drink-serve__glass">
        <DrinkGlass drink={drink} size={GLASS} sipping={arrived} />
      </div>
      {arrived && <span className="drink-serve__label">{event.label}</span>}
    </div>
  );
}

/** Sipariş edilen içeceklerin servis ve yudumlama animasyonu. */
export function DrinkLayer({ events, onArrive, onFinished }: Props) {
  return (
    <div className="drink-layer" aria-hidden>
      {events.map((ev) => (
        <DrinkServe
          key={ev.key}
          event={ev}
          onArrive={() => onArrive(ev)}
          onDone={() => onFinished(ev.key)}
        />
      ))}
    </div>
  );
}
