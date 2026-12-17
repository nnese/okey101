import { useState } from 'react';
import { createPortal } from 'react-dom';
import { DRINKS, type DrinkCost } from '../store/drinks';
import { DrinkGlass } from './DrinkGlass';

interface Target {
  id: number;
  name: string;
}

interface Props {
  targets: Target[];
  costFor: (drinkId: string) => DrinkCost;
  onOrder: (drinkId: string, targetId: number) => void;
  onClose: () => void;
}

export function OrderPanel({ targets, costFor, onOrder, onClose }: Props) {
  const [drinkId, setDrinkId] = useState(
    () => (DRINKS.find((d) => costFor(d.id).firstTime) ?? DRINKS[0]).id,
  );
  const drink = DRINKS.find((d) => d.id === drinkId) ?? DRINKS[0];
  const cost = costFor(drinkId);

  return createPortal(
    <>
      <button
        type="button"
        className="throw-panel__backdrop"
        aria-label="Kapat"
        onClick={onClose}
      />
      <div className="throw-panel order-panel" role="dialog" aria-label="Sipariş ver">
        <div className="throw-panel__head">
          <b>Sipariş</b>
          <span className={`throw-panel__cost ${cost.free ? 'is-free' : ''}`}>
            {cost.firstTime ? 'İlk sipariş hediye' : `▶ ${cost.adSeconds} sn reklam`}
          </span>
          <button type="button" className="throw-panel__close" onClick={onClose} aria-label="Kapat">
            ✕
          </button>
        </div>
        <p className="order-panel__lead">
          İçecek, içenin tur süresine ek saniye kazandırır.
        </p>
        <div className="order-panel__items" role="radiogroup" aria-label="İçecek">
          {DRINKS.map((d) => (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={drinkId === d.id}
              className={`throw-panel__item order-panel__item ${drinkId === d.id ? 'is-on' : ''}`}
              title={`${d.name} · +${d.bonus} sn`}
              onClick={() => setDrinkId(d.id)}
            >
              <DrinkGlass drink={d} size={24} steam={false} />
              <small>{d.name}</small>
              <i className="order-panel__bonus">+{d.bonus} sn</i>
              {costFor(d.id).firstTime && <em className="throw-panel__gift">Hediye</em>}
            </button>
          ))}
        </div>
        <div className="throw-panel__targets">
          <button
            type="button"
            className="tool-btn tool-btn--accent"
            onClick={() => onOrder(drinkId, 0)}
          >
            Kendime
          </button>
          <span>ısmarla:</span>
          {targets.map((p) => (
            <button
              key={p.id}
              type="button"
              className="tool-btn"
              onClick={() => onOrder(drinkId, p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
        <p className="order-panel__foot">
          {drink.name}: içene +{drink.bonus} sn tur süresi
        </p>
      </div>
    </>,
    document.body,
  );
}
