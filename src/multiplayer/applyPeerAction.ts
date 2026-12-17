import {
  attachPocketTileToMeld,
  unpocketTileToSlot,
  attachSelectedToMeld,
  attachTileToMeld,
  autoSortHand,
  discardTile,
  drawFromDiscard,
  drawFromStock,
  openWithSelection,
  pocketSelectedTiles,
  reorderHand,
  unpocketTiles,
  sortHandPairs,
  sortHandRuns,
  takeOkeyFromBoard,
  toggleSelect,
} from '../game/engine';
import type { GameState } from '../game/types';
import type { PeerAction } from './protocol';
import { applyLocalOntoCanonical, rotateToLocal } from './seatView';

export function applyPeerAction(
  canonical: GameState,
  seat: number,
  action: PeerAction,
): GameState {
  if (
    action.kind === 'nextRound' ||
    action.kind === 'newGame' ||
    action.kind === 'reportCheat'
  ) {
    return canonical;
  }

  const local = rotateToLocal(canonical, seat);
  let nextLocal: GameState = local;

  switch (action.kind) {
    case 'drawStock':
      nextLocal = drawFromStock(local, action.slotIndex);
      break;
    case 'drawDiscard':
      nextLocal = drawFromDiscard(local);
      break;
    case 'discard':
      nextLocal = discardTile(local, action.tileId);
      break;
    case 'toggleSelect':
      nextLocal = toggleSelect(local, action.tileId);
      break;
    case 'open':
      nextLocal = openWithSelection(local);
      break;
    case 'attach':
      nextLocal = attachTileToMeld(
        local,
        action.tileId,
        action.ownerId,
        action.meldIndex,
      );
      break;
    case 'attachSelected':
      nextLocal = attachSelectedToMeld(
        local,
        action.ownerId,
        action.meldIndex,
      );
      break;
    case 'takeOkey':
      nextLocal = takeOkeyFromBoard(
        local,
        action.ownerId,
        action.meldIndex,
        action.replaceTileId || undefined,
      );
      break;
    case 'reorder':
      nextLocal = reorderHand(local, action.from, action.to);
      break;
    case 'sortPairs':
      nextLocal = sortHandPairs(local);
      break;
    case 'sortRuns':
      nextLocal = sortHandRuns(local);
      break;
    case 'autoSort':
      nextLocal = autoSortHand(local);
      break;
    case 'syncRack':
      nextLocal = {
        ...local,
        rackSlots: action.rackSlots,
        selectedIds: action.selectedIds,
        players: local.players.map((p, i) =>
          i === 0 ? { ...p, rackSlots: action.rackSlots } : p,
        ),
      };
      break;
    case 'pocket':
      nextLocal = pocketSelectedTiles({
        ...local,
        selectedIds: action.tileIds,
      });
      break;
    case 'unpocket':
      nextLocal = unpocketTiles(local, action.tileIds);
      break;
    case 'unpocketTo':
      nextLocal = unpocketTileToSlot(local, action.tileId, action.slotIndex);
      break;
    case 'attachPocket':
      nextLocal = attachPocketTileToMeld(
        local,
        action.tileId,
        action.ownerId,
        action.meldIndex,
      );
      break;
    default:
      break;
  }

  return applyLocalOntoCanonical(canonical, nextLocal, seat);
}
