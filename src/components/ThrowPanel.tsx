import { useState } from 'react';
import { createPortal } from 'react-dom';
import { THROWABLES, type ThrowCost } from '../store/throwables';

interface Target {
  id: number;
  name: string;
}

interface Props {
  targets: Target[];
  costFor: (itemId: string) => ThrowCost;
  onThrow: (itemId: string, targetId: number) => void;
  onClose: () => void;
}

export function ThrowPanel({ targets, costFor, onThrow, onClose }: Props) {
  const [itemId, setItemId] = useState(
    () => (THROWABLES.find((t) => costFor(t.id).firstTime) ?? THROWABLES[0]).id,
  );
  const cost = costFor(itemId);

  return createPortal(
    <>
    <button
      type="button"
      className="throw-panel__backdrop"
      aria-label="Kapat"
      onClick={onClose}
    />
    <div className="throw-panel" role="dialog" aria-label="Ürün fırlat">
      <div className="throw-panel__head">
        <b>Fırlat</b>
        <span className={`throw-panel__cost ${cost.free ? 'is-free' : ''}`}>
          {cost.firstTime
            ? 'İlk atış hediye'
            : cost.free
              ? 'Bugünkü ücretsiz hak'
              : `▶ ${cost.adSeconds} sn reklam`}
        </span>
        <button type="button" className="throw-panel__close" onClick={onClose} aria-label="Kapat">
          ✕
        </button>
      </div>
      <div className="throw-panel__items" role="radiogroup" aria-label="Ürün">
        {THROWABLES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={itemId === t.id}
            className={`throw-panel__item ${itemId === t.id ? 'is-on' : ''}`}
            title={t.name}
            onClick={() => setItemId(t.id)}
          >
            <span aria-hidden>{t.emoji}</span>
            <small>{t.name}</small>
            {costFor(t.id).firstTime && <em className="throw-panel__gift">Hediye</em>}
          </button>
        ))}
      </div>
      <div className="throw-panel__targets">
        <span>Kime?</span>
        {targets.map((p) => (
          <button
            key={p.id}
            type="button"
            className="tool-btn tool-btn--accent"
            onClick={() => onThrow(itemId, p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>
    </div>
    </>,
    document.body,
  );
}
