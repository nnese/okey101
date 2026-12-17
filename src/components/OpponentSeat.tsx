import type { AvatarConfig } from '../avatar/avatar';
import type { PlayerState, Tile, TileColor } from '../game/types';
import { Avatar, type AvatarMood, type FaceFx } from './Avatar';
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
  avatar: AvatarConfig;
  mood?: AvatarMood;
  gaze?: { x: number; y: number };
  faceFx?: FaceFx[];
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
  avatar,
  mood,
  gaze,
  faceFx,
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
        <div className="seat__portrait" data-face-anchor={player.id}>
          <Avatar
            config={avatar}
            size={58}
            mood={mood ?? (isTurn ? 'turn' : 'idle')}
            gaze={gaze}
            faceFx={faceFx}
            className="seat__art"
          />
          {isTurn && <span className="seat__pulse" aria-hidden />}
        </div>
        <div className="seat__info">
          <div className="seat__name-row">
            <strong className="seat__name">{player.name}</strong>
            <span className="seat__type">{player.persona.title}</span>
          </div>
          <div className="seat__stats">
            <span className="seat__stat" title="Toplam ceza puanı — düşük olan iyidir">
              <em>Ceza</em> {player.score}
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
