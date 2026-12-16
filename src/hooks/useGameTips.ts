import { useEffect, useRef, useState } from 'react';
import {
  getOpeningHint,
  humanCanAttachSomething,
  humanCanDiscard,
  humanCanTakeOkey,
  humanNeedsDraw,
} from '../game/engine';
import { TIP_DEFS, type TipId } from '../game/rulesContent';
import type { GameState } from '../game/types';
import type { ActiveTip } from '../components/TipToasts';

const TIP_TTL = 6500;

export function useGameTips(state: GameState, enabled: boolean) {
  const [tips, setTips] = useState<ActiveTip[]>([]);
  const seen = useRef<Set<string>>(new Set());
  const timers = useRef<Map<string, number>>(new Map());

  const dismiss = (id: string) => {
    setTips((prev) => prev.filter((t) => t.id !== id));
    const tm = timers.current.get(id);
    if (tm) window.clearTimeout(tm);
    timers.current.delete(id);
  };

  const push = (id: TipId, onceKey?: string) => {
    const key = onceKey ?? id;
    if (seen.current.has(key)) return;
    seen.current.add(key);
    const def = TIP_DEFS[id];
    const stamp = Date.now();
    setTips((prev) => {
      const without = prev.filter((t) => t.id !== id);
      return [...without, { ...def, key: stamp }].slice(-3);
    });
    const prevT = timers.current.get(id);
    if (prevT) window.clearTimeout(prevT);
    timers.current.set(
      id,
      window.setTimeout(() => dismiss(id), TIP_TTL),
    );
  };

  useEffect(() => {
    if (!enabled) {
      setTips([]);
      return;
    }
    if (state.phase !== 'playing') return;

    const myTurn = state.currentPlayer === 0;
    const roundKey = `r${state.round}`;

    if (myTurn) {
      push('yourTurn', `${roundKey}-turn-${state.currentPlayer}-${state.drewThisTurn}`);
      if (humanNeedsDraw(state)) {
        push('draw', `${roundKey}-draw`);
      } else if (humanCanDiscard(state)) {
        push('discard', `${roundKey}-discard`);
      }

      const hint = getOpeningHint(state);
      if (!state.players[0]?.hasOpened && hint >= 101) {
        push('open101', `${roundKey}-open101`);
      }
      if (state.players[0]?.hasOpened && hint > 0) {
        push('openExtra', `${roundKey}-extra`);
      }
      if (humanCanAttachSomething(state)) {
        push('attach', `${roundKey}-attach`);
      }
      if (humanCanTakeOkey(state)) {
        push('takeOkey', `${roundKey}-take`);
      }
    }

    if (state.round === 1 && state.players[0]?.hand.some((t) => t.isJoker)) {
      push('starValue', 'star-once');
    }
    if (state.round === 1) {
      push('react', 'react-once');
    }
  }, [
    enabled,
    state.phase,
    state.currentPlayer,
    state.drewThisTurn,
    state.round,
    state.message,
    state.selectedIds.join(','),
    state.players[0]?.hasOpened,
    state.players[0]?.hand.length,
  ]);

  useEffect(() => {
    return () => {
      for (const t of timers.current.values()) window.clearTimeout(t);
    };
  }, []);

  // Yeni elde onceKey’leri tur bazlı temizle
  useEffect(() => {
    if (state.phase !== 'playing') return;
    for (const k of [...seen.current]) {
      if (k.startsWith('r') && !k.startsWith(`r${state.round}`)) {
        seen.current.delete(k);
      }
    }
  }, [state.round, state.phase]);

  return { tips, dismiss };
}
