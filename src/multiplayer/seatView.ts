import type { GameState, PlayerState } from '../game/types';
import { emptyRack, packHandToRack } from '../game/rackSlots';

const N = 4;

/** Canonical → local view: localSeat becomes index 0. */
export function rotateToLocal(state: GameState, localSeat: number): GameState {
  if (localSeat === 0) {
    return {
      ...state,
      rackSlots:
        state.rackSlots?.length
          ? state.rackSlots
          : packHandToRack(state.players[0]?.hand ?? []),
      players: state.players.map((p, i) =>
        i === 0 ? { ...p, name: p.name === 'Sen' ? 'Sen' : p.name } : p,
      ),
    };
  }

  const map = (i: number) => (i - localSeat + N) % N;
  const players: PlayerState[] = [0, 1, 2, 3].map((viewIdx) => {
    const src = state.players[(viewIdx + localSeat) % N];
    return {
      ...src,
      id: viewIdx,
      name: viewIdx === 0 ? 'Sen' : src.name,
      isHuman: viewIdx === 0 ? true : src.isHuman,
    };
  });

  const winnerId =
    state.winnerId == null ? null : map(state.winnerId);

  const revealedHands = state.revealedHands
    ? state.revealedHands.map((h) => ({
        ...h,
        playerId: map(h.playerId),
      }))
    : null;

  return {
    ...state,
    players,
    currentPlayer: map(state.currentPlayer),
    dealer: map(state.dealer),
    winnerId,
    revealedHands,
    selectedIds: [],
    rackSlots: packHandToRack(players[0]?.hand ?? []),
    message: localizeMessage(state.message, state.players, localSeat),
  };
}

function localizeMessage(
  message: string,
  players: PlayerState[],
  localSeat: number,
): string {
  const me = players[localSeat]?.name;
  if (!me) return message;
  if (message.includes('Sen ') || message.startsWith('Sen')) {
    // Host-centric messages — remap if about another seat
  }
  return message.replace(/\bSen\b/g, me === 'Sen' ? 'Sen' : me);
}

/** Local view (seat 0 = actor) → write back into canonical at realSeat. */
export function applyLocalOntoCanonical(
  canonical: GameState,
  local: GameState,
  realSeat: number,
): GameState {
  if (realSeat === 0) {
    return {
      ...local,
      players: local.players.map((p, i) => ({
        ...p,
        id: i,
        name: canonical.players[i]?.name ?? p.name,
        isHuman: canonical.players[i]?.isHuman ?? p.isHuman,
        persona: canonical.players[i]?.persona ?? p.persona,
        score: p.score,
      })),
    };
  }

  const unmap = (viewIdx: number) => (viewIdx + realSeat) % N;
  const map = (canonIdx: number) => (canonIdx - realSeat + N) % N;

  const players: PlayerState[] = [0, 1, 2, 3].map((canonIdx) => {
    const viewIdx = map(canonIdx);
    const fromLocal = local.players[viewIdx];
    const prev = canonical.players[canonIdx];
    return {
      ...fromLocal,
      id: canonIdx,
      name: prev.name,
      isHuman: prev.isHuman,
      persona: prev.persona,
    };
  });

  const winnerId =
    local.winnerId == null ? null : unmap(local.winnerId);

  const revealedHands = local.revealedHands
    ? local.revealedHands.map((h) => ({
        ...h,
        playerId: unmap(h.playerId),
      }))
    : null;

  return {
    ...local,
    players,
    currentPlayer: unmap(local.currentPlayer),
    dealer: unmap(local.dealer),
    winnerId,
    revealedHands,
    // Keep host rack separate; guest racks are view-only
    rackSlots: canonical.rackSlots ?? emptyRack(),
    selectedIds: canonical.selectedIds ?? [],
    message: local.message,
  };
}

export function stripPrivateHands(
  view: GameState,
  _localSeat: number,
): GameState {
  // Rakip elleri kapalı; cep içeriği gizlenir ama istaka slotları (arka yüz) görünür
  return {
    ...view,
    players: view.players.map((p, i) =>
      i === 0
        ? p
        : {
            ...p,
            hand: p.hand.map((t, ti) => ({
              ...t,
              color: 'joker' as const,
              number: 0,
              isJoker: true,
              id: `hidden-${p.id}-${ti}`,
            })),
            pocket: [],
            rackSlots: (p.rackSlots ?? []).map((id, si) =>
              id ? `slot-${p.id}-${si}` : null,
            ),
          },
    ),
    stock: view.stock.map((t, i) => ({
      ...t,
      id: `stock-${i}`,
      color: 'joker' as const,
      number: 0,
      isJoker: true,
    })),
  };
}
