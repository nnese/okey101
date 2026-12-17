import type { Tile, TileColor } from '../game/types';
import { COLOR_LABEL, isOkeyFace } from '../game/tiles';

/** Klasik okey mürekkep renkleri */
export const TILE_INK: Record<TileColor | 'joker', string> = {
  yellow: '#c9a000',
  blue: '#1e4f9c',
  black: '#1a1a1a',
  red: '#c41212',
  joker: '#8a6a12',
};

interface Props {
  tile: Tile;
  okey: { color: TileColor; number: number } | null;
  selected?: boolean;
  faceDown?: boolean;
  small?: boolean;
  dragging?: boolean;
  dropTarget?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  staticFace?: boolean;
  playable?: boolean;
  className?: string;
}

export function TileView({
  tile,
  okey,
  selected,
  faceDown,
  small,
  dragging,
  dropTarget,
  onClick,
  disabled,
  staticFace,
  playable,
  className = '',
}: Props) {
  if (faceDown) {
    return (
      <div
        className={`tile tile--back ${small ? 'tile--small' : ''} ${className}`}
        aria-label="Kapalı taş"
        role="img"
      >
        <span className="tile__shell" aria-hidden />
        <span className="tile__back-face">
          <span className="tile__back-pattern" />
        </span>
      </div>
    );
  }

  const faceOkey = isOkeyFace(tile, okey);
  const jokerInk = okey ? TILE_INK[okey.color] : TILE_INK.joker;
  const color = tile.isJoker ? 'joker' : (tile.color as TileColor);
  const ink = tile.isJoker ? jokerInk : TILE_INK[color];
  const label = tile.isJoker ? '★' : String(tile.number);
  const revealedValue =
    tile.isJoker && selected && okey
      ? `${COLOR_LABEL[okey.color]} ${okey.number}`
      : null;

  const classNames = [
    'tile',
    `tile--${color}`,
    small ? 'tile--small' : '',
    selected ? 'tile--selected' : '',
    faceOkey ? 'tile--okey-face' : '',
    tile.isJoker ? 'tile--joker' : '',
    revealedValue ? 'tile--value-open' : '',
    dragging ? 'tile--dragging' : '',
    dropTarget ? 'tile--drop' : '',
    playable ? 'tile--playable' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const ariaLabel = tile.isJoker
    ? okey
      ? revealedValue
        ? `Sahte okey ★ — ${revealedValue}`
        : `Sahte okey ★ — değer için dokun (${COLOR_LABEL[okey.color]} ${okey.number})`
      : 'Sahte okey ★'
    : faceOkey
      ? `${COLOR_LABEL[color as TileColor]} ${tile.number} (okey)`
      : `${COLOR_LABEL[color as TileColor] ?? color} ${tile.number}`;

  const face = (
    <>
      <span className="tile__shell" aria-hidden />
      <span className="tile__face">
        <span className="tile__gloss" aria-hidden />
        <span className={`tile__num ${tile.isJoker ? 'tile__num--star' : ''}`}>
          {label}
        </span>
        {!tile.isJoker && <span className="tile__pip" aria-hidden />}
        {tile.isJoker && (
          <>
            <span className="tile__joker-ornament" aria-hidden />
            <span className="tile__joker-ring" aria-hidden />
          </>
        )}
        {faceOkey && (
          <span className="tile__badge tile__badge--wild">OK</span>
        )}
        {playable && !faceOkey && (
          <span className="tile__badge tile__badge--playable" title="İşlek">
            +
          </span>
        )}
      </span>
      {revealedValue && (
        <span className="tile__value-pop" role="status">
          {revealedValue}
        </span>
      )}
    </>
  );

  if (staticFace) {
    return (
      <div
        className={classNames}
        style={{ ['--tile-ink' as string]: ink }}
        aria-label={ariaLabel}
        role="img"
      >
        {face}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={classNames}
      style={{ ['--tile-ink' as string]: ink }}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={ariaLabel}
    >
      {face}
    </button>
  );
}
