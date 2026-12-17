import { useId } from 'react';
import type { Drink } from '../store/drinks';

interface Props {
  drink: Drink;
  size?: number;
  /** Bardak yavaşça boşalır (yudumlama) */
  sipping?: boolean;
  steam?: boolean;
  className?: string;
}

const TULIP =
  'M9 8 C9 18 13 22 13.5 30 C13.5 36 10 42 10.5 50 C11 54 14 56 20 56 C26 56 29 54 29.5 50 C30 42 26.5 36 26.5 30 C27 22 31 18 31 8 Z';
const TUMBLER = 'M9 12 L31 12 L28.6 55 Q20 57.5 11.4 55 Z';

function Steam() {
  return (
    <g className="drink__steam" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" strokeLinecap="round">
      <path d="M15 6 C12 2 18 -1 15 -6" />
      <path d="M20 5 C17 1 23 -2 20 -8" />
      <path d="M25 6 C22 2 28 -1 25 -6" />
    </g>
  );
}

export function DrinkGlass({ drink, size = 40, sipping, steam, className }: Props) {
  const uid = useId().replace(/:/g, '');
  const clip = `dg-${uid}`;
  const showSteam = steam ?? drink.hot;
  const liquidClass = `drink__liquid${sipping ? ' is-sipping' : ''}`;

  let body;
  if (drink.vessel === 'tulip' || drink.vessel === 'glass') {
    const path = drink.vessel === 'tulip' ? TULIP : TUMBLER;
    const top = drink.vessel === 'tulip' ? 13 : 17;
    body = (
      <>
        <defs>
          <clipPath id={clip}>
            <path d={path} />
          </clipPath>
        </defs>
        {drink.vessel === 'tulip' && (
          <>
            <ellipse cx="20" cy="58.5" rx="15.5" ry="3.6" fill="#e9e3d6" />
            <ellipse cx="20" cy="57.6" rx="11" ry="2.2" fill="#f8f5ee" />
          </>
        )}
        <path d={path} fill="rgba(255,255,255,0.14)" />
        <g clipPath={`url(#${clip})`}>
          <g className={liquidClass}>
            <rect x="0" y={top} width="40" height="50" fill={drink.liquid} opacity="0.92" />
            <ellipse cx="20" cy={top} rx="14" ry="1.6" fill={drink.foam ?? drink.liquid} opacity="0.9" />
            {drink.bubbles &&
              [14, 19, 24, 17, 26].map((x, i) => (
                <circle
                  key={i}
                  className="drink__bubble"
                  style={{ animationDelay: `${i * 0.35}s` }}
                  cx={x}
                  cy={50}
                  r={0.9 + (i % 2) * 0.4}
                  fill="rgba(255,255,255,0.85)"
                />
              ))}
          </g>
          <path d="M12 12 C12 22 15.5 26 15.5 31" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" fill="none" />
        </g>
        <path d={path} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.1" />
      </>
    );
  } else {
    const small = drink.vessel === 'small';
    body = (
      <g transform={small ? 'translate(4 10) scale(0.8)' : undefined}>
        <ellipse cx="20" cy="55" rx="17" ry="4" fill="#e9e3d6" />
        <ellipse cx="20" cy="54" rx="12" ry="2.4" fill="#f8f5ee" />
        <path d="M31 30 C41 30 41 45 29.6 44" fill="none" stroke="#f3eee4" strokeWidth="3.2" />
        <path d="M8 25 L32 25 L30 47 Q20 54 10 47 Z" fill="#fbf8f2" stroke="#d9d1c2" strokeWidth="0.8" />
        {small && (
          <path d="M9 31 L31 31" stroke="#b33a3a" strokeWidth="1.6" />
        )}
        <ellipse cx="20" cy="25" rx="12" ry="2.8" fill={drink.liquid} />
        {drink.foam && (
          <ellipse cx="20" cy="25" rx="9" ry="1.8" fill={drink.foam} opacity={drink.id === 'sahlep' ? 0.55 : 0.9} />
        )}
        <path d="M11 28 L12.4 44" stroke="rgba(255,255,255,0.9)" strokeWidth="1.4" />
      </g>
    );
  }

  return (
    <svg
      className={`drink ${className ?? ''}`}
      width={size}
      height={size * 1.5}
      viewBox="0 -10 40 72"
      aria-hidden
    >
      {showSteam && <Steam />}
      {body}
    </svg>
  );
}
