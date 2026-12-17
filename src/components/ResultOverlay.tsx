import { useMemo } from 'react';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  onNextRound: () => void;
  onNewGame: () => void;
}

const COLORS = [
  '#e8c06a',
  '#c41e1e',
  '#1a5fa8',
  '#7dcea0',
  '#f6efe2',
  '#e0744a',
  '#5dade2',
];

function Confetti({ active }: { active: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 56 }, (_, i) => ({
        id: i,
        left: `${(i * 17 + 7) % 100}%`,
        delay: `${(i % 12) * 0.12}s`,
        duration: `${2.4 + (i % 5) * 0.35}s`,
        color: COLORS[i % COLORS.length],
        rotate: `${(i * 47) % 360}deg`,
        size: 6 + (i % 5) * 2,
        drift: `${((i % 7) - 3) * 18}px`,
      })),
    [],
  );

  if (!active) return null;

  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti__piece"
          style={{
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.duration,
            background: p.color,
            width: p.size,
            height: p.size * 1.4,
            ['--spin' as string]: p.rotate,
            ['--drift' as string]: p.drift,
          }}
        />
      ))}
    </div>
  );
}

/** Skor paneli — eller masada açık; burada sadece özet. */
export function ResultOverlay({ state, onNextRound, onNewGame }: Props) {
  const isGameOver = state.phase === 'gameOver';
  const winner =
    state.winnerId !== null
      ? state.players.find((p) => p.id === state.winnerId) ?? null
      : null;
  const winnerName = winner?.name ?? 'Kazanan';
  const sorted = [...state.players].sort((a, b) => a.score - b.score);

  return (
    <div
      className={`overlay overlay--dock ${isGameOver ? 'overlay--celebrate' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-title"
    >
      <Confetti active={isGameOver} />

      <div className={`overlay__card overlay__card--dock ${isGameOver ? 'overlay__card--win' : ''}`}>
        <p className="overlay__eyebrow">Masa 13</p>

        {isGameOver ? (
          <>
            <p className="overlay__congrats">Tebrikler!</p>
            <h2 id="result-title" className="overlay__winner-name">
              {winnerName} kazandı
            </h2>
          </>
        ) : (
          <>
            <h2 id="result-title">Tur Bitti</h2>
            <p className="overlay__sub">
              {winner
                ? `${winnerName} bitirdi — eller masada açıldı.`
                : state.message}
            </p>
          </>
        )}

        <ul className="overlay__scores">
          {sorted.map((p, i) => {
            const pen =
              state.revealedHands?.find((r) => r.playerId === p.id)?.penalty ??
              0;
            return (
              <li
                key={p.id}
                className={
                  p.id === state.winnerId
                    ? 'is-winner'
                    : i === 0 && isGameOver
                      ? 'is-winner'
                      : ''
                }
              >
                <span className="overlay__rank">{i + 1}.</span>
                <strong>{p.name}</strong>
                <span>
                  {p.score} ceza
                  <small className="overlay__round-pen">
                    {` (bu tur +${pen})`}
                  </small>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="overlay__score-note">
          Puanlar ceza puanıdır: düşük olan iyidir. Toplamı 505’e ilk ulaşan
          kaybeder, en düşük cezalı oyuncu kazanır.
        </p>

        {isGameOver ? (
          <button type="button" className="menu__cta" onClick={onNewGame}>
            Yeni Oyun
          </button>
        ) : (
          <button type="button" className="menu__cta" onClick={onNextRound}>
            Sonraki Tur
          </button>
        )}
      </div>
    </div>
  );
}
