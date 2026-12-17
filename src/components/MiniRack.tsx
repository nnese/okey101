import { RACK_COLS, RACK_SIZE, packHandToRack } from '../game/rackSlots';
import type { PlayerState } from '../game/types';

interface Props {
  player: PlayerState;
  dimmed?: boolean;
}

/** Rakip istakası — yalnızca kapalı taş arkalari, sayılar yok. */
export function MiniRack({ player, dimmed = true }: Props) {
  const slots =
    player.rackSlots?.length === RACK_SIZE && player.rackSlots.some(Boolean)
      ? player.rackSlots
      : packHandToRack(player.hand);

  return (
    <div
      data-rack-anchor={player.id}
      className={`mini-rack ${dimmed ? 'mini-rack--dim' : ''}`}
      aria-label={`${player.name} istakası (kapalı)`}
    >
      {[0, 1].map((row) => (
        <div key={row} className="mini-rack__row">
          {Array.from({ length: RACK_COLS }, (_, c) => {
            const idx = row * RACK_COLS + c;
            const filled = slots[idx] != null;
            return (
              <span
                key={idx}
                className={`mini-rack__slot ${filled ? 'is-filled' : ''}`}
                aria-hidden
              >
                {filled && <span className="mini-rack__back" />}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
