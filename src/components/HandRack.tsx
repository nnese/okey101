import { RACK_COLS, RACK_ROWS } from '../game/rackSlots';
import type { Tile, TileColor } from '../game/types';
import type { ActiveDrag } from '../hooks/useTableDrag';
import { TileView } from './TileView';

interface Props {
  slots: (string | null)[];
  tilesById: Map<string, Tile>;
  okey: { color: TileColor; number: number } | null;
  selectedIds: string[];
  playableIds?: string[];
  interactive: boolean;
  drag: ActiveDrag | null;
  onPointerDownSlot: (
    e: React.PointerEvent,
    slotIndex: number,
    tile: Tile | null,
  ) => void;
}

export function HandRack({
  slots,
  tilesById,
  okey,
  selectedIds,
  playableIds = [],
  interactive,
  drag,
  onPointerDownSlot,
}: Props) {
  const playable = new Set(playableIds);
  const draggingSlot = drag?.source === 'hand' ? drag.handIndex : null;
  const dropHighlight =
    drag &&
    (drag.source === 'stock' || drag.source === 'discard') &&
    drag.over === 'hand';

  return (
    <div
      className={[
        'rack__board',
        drag ? 'rack__board--dragging' : '',
        dropHighlight ? 'rack__board--drop-hot' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-drop-zone="hand"
    >
      {Array.from({ length: RACK_ROWS }, (_, row) => (
        <div key={row} className="rack__row" data-rack-row={row}>
          {Array.from({ length: RACK_COLS }, (_, col) => {
            const index = row * RACK_COLS + col;
            const id = slots[index] ?? null;
            const tile = id ? tilesById.get(id) ?? null : null;
            const isHot =
              drag?.source === 'hand' && drag.handOverIndex === index;

            return (
              <div
                key={index}
                className={[
                  'rack__slot',
                  tile ? 'rack__slot--filled' : 'rack__slot--empty',
                  isHot ? 'rack__slot--hot' : '',
                  draggingSlot === index ? 'rack__slot--dragging' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                data-slot-index={index}
                onPointerDown={(e) => {
                  if (!interactive) return;
                  onPointerDownSlot(e, index, tile);
                }}
              >
                {tile ? (
                  <TileView
                    tile={tile}
                    okey={okey}
                    selected={selectedIds.includes(tile.id)}
                    playable={playable.has(tile.id)}
                    dragging={draggingSlot === index}
                    disabled={!interactive}
                    className="tile--hand"
                  />
                ) : (
                  <span className="rack__slot-pad" aria-hidden />
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
