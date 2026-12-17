import type { PlayerState, Tile, TileColor } from '../game/types';
import { MiniRack } from './MiniRack';
import { ReactionBubble } from './ReactionBubble';
import { TileView } from './TileView';

export interface SeatReaction {
  key: number;
  emoji: string;
}

interface Props {
  player: PlayerState;
  position: 'top' | 'left' | 'right' | 'bottom';
  isTurn: boolean;
  reaction?: SeatReaction | null;
  /** Tur bitince açılan kalan el */
  revealTiles?: Tile[];
  revealPenalty?: number;
  okey?: { color: TileColor; number: number } | null;
  /** Rakip istakasını kapalı göster */
  showRack?: boolean;
  /** Hile bildir (yalnız rakipler) */
  onReportCheat?: () => void;
  reportDisabled?: boolean;
}

function PersonaArt({ personaId }: { personaId: string }) {
  return (
    <svg
      className="seat__art"
      viewBox="0 0 64 64"
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={`g-${personaId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.35)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.15)" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#g-${personaId})`} />
      <ellipse cx="32" cy="54" rx="20" ry="10" fill="currentColor" opacity="0.35" />
      <circle cx="32" cy="26" r="12" fill="currentColor" opacity="0.55" />
      <circle cx="32" cy="26" r="9" fill="rgba(255,255,255,0.22)" />
    </svg>
  );
}

/** Masada kompakt oyuncu kartı — şeffaf kapalı istaka + hile bildir. */
export function OpponentSeat({
  player,
  position,
  isTurn,
  reaction,
  revealTiles,
  revealPenalty,
  okey = null,
  showRack = false,
  onReportCheat,
  reportDisabled,
}: Props) {
  const revealing = !!revealTiles;
  const isSelf = position === 'bottom';

  return (
    <aside
      data-seat-anchor={player.id}
      className={[
        'seat',
        `seat--${position}`,
        isTurn ? 'seat--turn' : '',
        player.hasOpened ? 'seat--opened' : '',
        revealing ? 'seat--reveal' : '',
        showRack ? 'seat--with-rack' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ ['--seat-accent' as string]: player.persona.accent }}
    >
      {reaction && (
        <ReactionBubble emoji={reaction.emoji} animKey={reaction.key} />
      )}
      <div className="seat__card">
        <div className="seat__portrait">
          <PersonaArt personaId={player.persona.id} />
          {isTurn && <span className="seat__pulse" aria-hidden />}
        </div>
        <div className="seat__info">
          <div className="seat__name-row">
            <strong className="seat__name">{player.name}</strong>
            <span className="seat__type">{player.persona.title}</span>
          </div>
          <div className="seat__stats">
            <span className="seat__stat" title="Toplam puan">
              <em>Puan</em> {player.score}
            </span>
            <span
              className={`seat__badge ${revealing ? 'is-open' : player.hasOpened ? 'is-open' : ''}`}
            >
              {revealing
                ? revealTiles.length === 0
                  ? 'Bitti'
                  : `+${revealPenalty ?? 0}`
                : player.hasOpened
                  ? 'Açık'
                  : 'Kapalı'}
            </span>
          </div>
          {onReportCheat && !isSelf && !revealing && (
            <button
              type="button"
              className="seat__report"
              disabled={reportDisabled}
              onClick={onReportCheat}
              title="Cebe taş saklıyorsa bildir"
            >
              Hile bildir
            </button>
          )}
        </div>
      </div>

      {showRack && !revealing && (
        <MiniRack player={player} dimmed />
      )}

      {revealing && revealTiles.length > 0 && (
        <div className="seat__reveal" aria-label={`${player.name} kalan eli`}>
          {revealTiles.map((t, i) => (
            <div
              key={t.id}
              className="seat__reveal-tile"
              style={{ animationDelay: `${i * 0.04}s` }}
            >
              <TileView tile={t} okey={okey} small staticFace />
            </div>
          ))}
        </div>
      )}
      {revealing && revealTiles.length === 0 && (
        <p className="seat__reveal-empty">Elini bitirdi</p>
      )}
    </aside>
  );
}
