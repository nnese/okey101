import type { GameState } from '../game/types';
import type { RosterEntry } from './protocol';
import { rotateToLocal, stripPrivateHands } from './seatView';

export function buildViewsForRoster(
  canonical: GameState,
  roster: RosterEntry[],
): Record<string, GameState> {
  const views: Record<string, GameState> = {};
  for (const entry of roster) {
    if (!entry.playerId || !entry.isHuman) continue;
    const view = rotateToLocal(canonical, entry.seat);
    const playing = canonical.phase === 'playing' || canonical.phase === 'dealing';
    views[entry.playerId] = playing
      ? stripPrivateHands(view, entry.seat)
      : view;
  }
  return views;
}

/** Mesajdaki host "Sen" ifadelerini gerçek isimlere çevir, sonra local için Sen yap. */
export function polishViewMessage(view: GameState, realName: string): GameState {
  return {
    ...view,
    message: view.message.includes(realName)
      ? view.message.split(realName).join('Sen')
      : view.message,
  };
}
