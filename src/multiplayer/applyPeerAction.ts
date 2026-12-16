import {
  attachSelectedToMeld,
  attachTileToMeld,
  autoSortHand,
  discardTile,
  drawFromDiscard,
  drawFromStock,
  openWithSelection,
  reorderHand,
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
  if (action.kind === 'nextRound' || action.kind === 'newGame') {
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
      };
      break;
    default:
      break;
  }

  return applyLocalOntoCanonical(canonical, nextLocal, seat);
}
