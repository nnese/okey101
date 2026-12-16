import type { Tile, TileColor } from '../game/types';
import type { ActiveDrag } from '../hooks/useTableDrag';
import { TileView } from './TileView';

interface Props {
  drag: ActiveDrag;
  okey: { color: TileColor; number: number } | null;
}

export function DragGhost({ drag, okey }: Props) {
  return (
    <div
      className={`tile-ghost ${
        drag.over === 'discard' && drag.source === 'hand'
          ? 'tile-ghost--valid'
          : drag.over === 'hand' &&
              (drag.source === 'stock' || drag.source === 'discard')
            ? 'tile-ghost--valid'
            : ''
      }`}
      style={{ left: drag.x, top: drag.y }}
      aria-hidden
    >
      {drag.source === 'stock' || !drag.tile ? (
        <div className="tile tile--back">
          <span className="tile__back-pattern" />
        </div>
      ) : (
        <TileView tile={drag.tile as Tile} okey={okey} disabled />
      )}
    </div>
  );
}
