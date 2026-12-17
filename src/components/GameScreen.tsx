import { useCallback, useEffect, useRef, useState } from 'react';
import {
  attachHintMessage,
  attachSelectedToMeld,
  attachTileToMeld,
  autoSortHand,
  discardTile,
  drawFromDiscard,
  drawFromStock,
  getOpeningHint,
  humanCanDiscard,
  humanCanTakeDiscard,
  humanNeedsDraw,
  listAttachableTileIds,
  listAttachTargets,
  listOkeyTakeTileIds,
  listTakeOkeyTargets,
  openWithSelection,
  pocketSelectedTiles,
  reorderHand,
  reportCheat,
  unpocketTiles,
  unpocketTileToSlot,
  attachPocketTileToMeld,
  listAttachablePocketIds,
  sortHandPairs,
  sortHandRuns,
  takeOkeyFromBoard,
  toggleSelect,
} from '../game/engine';
import type { GameState, PlayerState } from '../game/types';
import { COLOR_LABEL } from '../game/tiles';
import { useGameTips } from '../hooks/useGameTips';
import { useTableDrag } from '../hooks/useTableDrag';
import type { PeerAction } from '../multiplayer/protocol';
import { AdOverlay } from './AdOverlay';
import { ChatPanel, type ChatMessage } from './ChatPanel';
import { DragGhost } from './DragGhost';
import { HandRack } from './HandRack';
import { OpenedBoards } from './OpenedBoards';
import { OpponentSeat, type SeatReaction } from './OpponentSeat';
import { ReactionBar, TABLE_REACTIONS } from './ReactionBar';
import { ResultOverlay } from './ResultOverlay';
import { RulesModal } from './RulesModal';
import { THROWABLES, useThrowUsage } from '../store/throwables';
import { presetAvatar, sanitizeAvatar, useMyAvatar } from '../avatar/avatar';
import type { AvatarMood, FaceFx } from './Avatar';
import { ThrowLayer, type ThrowEvent } from './ThrowLayer';
import { ThrowPanel } from './ThrowPanel';
import { DRINKS, findDrink, useDrinkUsage } from '../store/drinks';
import { DrinkLayer, type DrinkEvent } from './DrinkLayer';
import { OrderPanel } from './OrderPanel';
import { TipToasts } from './TipToasts';
import { TileView } from './TileView';
import { TurnTimer } from './TurnTimer';

const REACTION_MS = 3000;
/** Pere tam denk gelmeyen bırakmalarda en yakın uygun pere yapışma mesafesi */
const MELD_SNAP_PX = 56;

/** Koltukların ekrandaki yönü: 0 alt, 1 sol, 2 üst, 3 sağ */
const SEAT_VEC = [
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 1, y: 0 },
];

type StateUpdate = GameState | ((prev: GameState) => GameState);

interface Props {
  state: GameState;
  onChange: (next: StateUpdate) => void;
  onNextRound: () => void;
  onNewGame: () => void;
  onMenu: () => void;
  secondsLeft: number;
  turnSeconds: number;
  tipsEnabled: boolean;
  /** Misafir istemci: hamleleri hosta gönder (yerel sadece seçim/dizilim). */
  netSend?: (action: PeerAction) => void;
  onReactEmoji?: (emoji: string) => void;
  externalReaction?: { seat: number; emoji: string; key: number } | null;
  chatMessages?: ChatMessage[];
  onChatSend?: (text: string) => void;
  /** Çok oyunculu: hosta hile bildirimi */
  onReportCheatNet?: (targetSeat: number) => void;
  /** Dışarıdan zorunlu reklam (MP) */
  forcedAd?: {
    key: number;
    title: string;
    subtitle?: string;
    seconds?: number;
  } | null;
  /** Çok oyunculu: fırlatmayı diğer oyunculara ilet (görünüm koltuğu) */
  onThrowNet?: (itemId: string, toViewSeat: number) => void;
  /** Çok oyunculu: başka oyuncunun fırlatması (görünüm koltukları) */
  externalThrow?: { from: number; to: number; itemId: string; key: number } | null;
  /** İçecek içen koltuğun tur süresine saniye ekle (görünüm koltuğu) */
  onDrinkBonus?: (viewSeat: number, seconds: number) => void;
  /** Çok oyunculu: siparişi diğer oyunculara ilet (görünüm koltuğu) */
  onDrinkNet?: (drinkId: string, toViewSeat: number) => void;
  /** Çok oyunculu: başka oyuncunun siparişi (görünüm koltukları) */
  externalDrink?: { from: number; to: number; drinkId: string; key: number } | null;
}

export function GameScreen({
  state,
  onChange,
  onNextRound,
  onNewGame,
  onMenu,
  secondsLeft,
  turnSeconds,
  tipsEnabled,
  netSend,
  onReactEmoji,
  externalReaction,
  chatMessages = [],
  onChatSend,
  onReportCheatNet,
  forcedAd = null,
  onThrowNet,
  externalThrow = null,
  onDrinkBonus,
  onDrinkNet,
  externalDrink = null,
}: Props) {
  const [chatOpen, setChatOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [drinks, setDrinks] = useState<DrinkEvent[]>([]);
  const drinkKeyRef = useRef(0);
  const pendingDrinkRef = useRef<{ drinkId: string; to: number } | null>(null);
  const { costFor: drinkCostFor, recordOrder, untried: untriedDrinks } = useDrinkUsage();
  const [ad, setAd] = useState<{
    title: string;
    subtitle?: string;
    seconds: number;
  } | null>(null);

  const [throws, setThrows] = useState<ThrowEvent[]>([]);
  const [throwOpen, setThrowOpen] = useState(false);
  const pendingThrowRef = useRef<{ itemId: string; to: number } | null>(null);
  const throwKeyRef = useRef(0);
  const {
    cost: throwCost,
    costFor: throwCostFor,
    anyFree: anyFreeThrow,
    untried: untriedThrows,
    recordThrow,
  } = useThrowUsage();
  const { avatar: myAvatar } = useMyAvatar();

  const [moods, setMoods] = useState<Record<number, { mood: AvatarMood; key: number } | undefined>>({});
  const [faceFx, setFaceFx] = useState<Record<number, FaceFx[] | undefined>>({});
  const fxTimers = useRef<number[]>([]);

  const setMoodFor = useCallback((seat: number, mood: AvatarMood, ms: number) => {
    const key = Date.now() + Math.random();
    setMoods((prev) => ({ ...prev, [seat]: { mood, key } }));
    const t = window.setTimeout(() => {
      setMoods((prev) => (prev[seat]?.key === key ? { ...prev, [seat]: undefined } : prev));
    }, ms);
    fxTimers.current.push(t);
  }, []);

  useEffect(() => {
    const timers = fxTimers.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const launchThrow = useCallback(
    (itemId: string, from: number, to: number) => {
      throwKeyRef.current += 1;
      const key = throwKeyRef.current;
      setThrows((prev) => [...prev.slice(-5), { key, itemId, from, to }]);
      setMoodFor(from, 'throw', 900);
    },
    [setMoodFor],
  );

  const onThrowImpact = useCallback(
    (ev: ThrowEvent) => {
      const item = THROWABLES.find((t) => t.id === ev.itemId);
      if (!item) return;
      const fx: FaceFx = { key: ev.key * 1000 + Math.floor(Math.random() * 999), itemId: ev.itemId };
      setFaceFx((prev) => ({ ...prev, [ev.to]: [...(prev[ev.to] ?? []).slice(-2), fx] }));
      const t = window.setTimeout(() => {
        setFaceFx((prev) => ({
          ...prev,
          [ev.to]: (prev[ev.to] ?? []).filter((f) => f.key !== fx.key),
        }));
      }, 6500);
      fxTimers.current.push(t);
      const mood: AvatarMood =
        item.kind === 'bounce'
          ? 'ouch'
          : item.kind === 'flower' || item.kind === 'confetti'
            ? 'happy'
            : 'hit';
      setMoodFor(ev.to, mood, mood === 'happy' ? 2200 : 1800);
      // Atan taraf güler
      window.setTimeout(() => setMoodFor(ev.from, 'happy', 1400), 250);
    },
    [setMoodFor],
  );

  const finishThrow = useCallback((key: number) => {
    setThrows((prev) => prev.filter((t) => t.key !== key));
  }, []);

  const doMyThrow = useCallback(
    (itemId: string, to: number) => {
      recordThrow(itemId);
      launchThrow(itemId, 0, to);
      onThrowNet?.(itemId, to);
      if (!onThrowNet && !netSend && Math.random() < 0.35) {
        const back = THROWABLES[Math.floor(Math.random() * THROWABLES.length)];
        const t = window.setTimeout(() => launchThrow(back.id, to, 0), 2300 + Math.random() * 1200);
        fxTimers.current.push(t);
      }
    },
    [recordThrow, launchThrow, onThrowNet, netSend],
  );

  const requestThrow = useCallback(
    (itemId: string, to: number) => {
      setThrowOpen(false);
      const cost = throwCostFor(itemId);
      if (cost.free) {
        doMyThrow(itemId, to);
        return;
      }
      pendingThrowRef.current = { itemId, to };
      const item = THROWABLES.find((t) => t.id === itemId);
      setAd({
        title: 'Reklam — fırlatma hakkı',
        subtitle: `${item?.emoji ?? ''} ${item?.name ?? ''} reklamdan sonra fırlatılacak.`,
        seconds: cost.adSeconds,
      });
    },
    [throwCostFor, doMyThrow],
  );

  const playersRef = useRef(state.players);
  playersRef.current = state.players;
  const showReactionRef = useRef<((seat: number, emoji: string) => void) | null>(null);

  const serveDrink = useCallback((drinkId: string, from: number, to: number) => {
    const drink = findDrink(drinkId);
    if (!drink) return;
    const giver = playersRef.current[from];
    const label =
      from === to
        ? `+${drink.bonus} sn`
        : `${from === 0 ? 'Sen' : giver?.name ?? ''} ısmarladı · +${drink.bonus} sn`;
    drinkKeyRef.current += 1;
    const key = drinkKeyRef.current;
    setDrinks((prev) => [...prev.filter((d) => d.to !== to).slice(-5), { key, drinkId, from, to, label }]);
  }, []);

  const doMyOrder = useCallback(
    (drinkId: string, to: number) => {
      const drink = findDrink(drinkId);
      if (!drink) return;
      recordOrder(drinkId);
      serveDrink(drinkId, 0, to);
      onDrinkBonus?.(to, drink.bonus);
      onDrinkNet?.(drinkId, to);
    },
    [recordOrder, serveDrink, onDrinkBonus, onDrinkNet],
  );

  const requestOrder = useCallback(
    (drinkId: string, to: number) => {
      setOrderOpen(false);
      const cost = drinkCostFor(drinkId);
      if (cost.free) {
        doMyOrder(drinkId, to);
        return;
      }
      pendingDrinkRef.current = { drinkId, to };
      const drink = findDrink(drinkId);
      setAd({
        title: 'Reklam — sipariş',
        subtitle: `${drink?.name ?? 'İçecek'} reklamdan sonra servis edilecek.`,
        seconds: cost.adSeconds,
      });
    },
    [drinkCostFor, doMyOrder],
  );

  const onDrinkArrive = useCallback(
    (ev: DrinkEvent) => {
      setMoodFor(ev.to, 'happy', 1800);
      // Solo: ısmarlanan AI teşekkür eder
      if (!netSend && !onDrinkNet && ev.from !== ev.to && ev.to !== 0) {
        const t = window.setTimeout(() => showReactionRef.current?.(ev.to, '🙏'), 700);
        fxTimers.current.push(t);
      }
    },
    [setMoodFor, netSend, onDrinkNet],
  );

  const finishDrink = useCallback((key: number) => {
    setDrinks((prev) => prev.filter((d) => d.key !== key));
  }, []);

  useEffect(() => {
    if (!externalDrink) return;
    serveDrink(externalDrink.drinkId, externalDrink.from, externalDrink.to);
  }, [externalDrink, serveDrink]);

  const onAdDone = useCallback(() => {
    setAd(null);
    const pending = pendingThrowRef.current;
    pendingThrowRef.current = null;
    if (pending) doMyThrow(pending.itemId, pending.to);
    const drink = pendingDrinkRef.current;
    pendingDrinkRef.current = null;
    if (drink) doMyOrder(drink.drinkId, drink.to);
  }, [doMyThrow, doMyOrder]);

  useEffect(() => {
    if (!externalThrow) return;
    launchThrow(externalThrow.itemId, externalThrow.from, externalThrow.to);
  }, [externalThrow, launchThrow]);

  useEffect(() => {
    if (!forcedAd) return;
    setAd({
      title: forcedAd.title,
      subtitle: forcedAd.subtitle,
      seconds: forcedAd.seconds ?? 3,
    });
  }, [forcedAd]);

  // AI (veya başka kaynak) hile bildirince sen reklam izlersin
  useEffect(() => {
    if (netSend) return; // MP forcedAd ile gelir
    const a = state.lastAction;
    if (a === 'cheat-caught:0') {
      setAd({
        title: 'Hile yakalandı — reklam',
        subtitle: 'Cebindeki taşlar istakaya döndü.',
        seconds: 3,
      });
    } else if (a === 'cheat-false:0') {
      setAd({
        title: 'Yanlış ihbar — reklam',
        subtitle: 'Boş ihbar cezası.',
        seconds: 3,
      });
    }
  }, [state.lastAction, netSend]);
  const me = state.players[0];
  const top = state.players[2];
  const left = state.players[1];
  const right = state.players[3];
  const seatsReady = !!(me && top && left && right);
  const discardTop = state.discard[state.discard.length - 1];
  const canDraw = seatsReady && humanNeedsDraw(state);
  const canTakeDiscard = seatsReady && humanCanTakeDiscard(state);
  const canDiscard = seatsReady && humanCanDiscard(state);
  const hint = seatsReady ? getOpeningHint(state) : 0;
  const playing = state.phase === 'playing';
  const myTurn = state.currentPlayer === 0 && playing;
  const canArrange = playing;
  const tilesById = new Map((me?.hand ?? []).map((t) => [t.id, t]));
  const playableIds = [
    ...new Set([
      ...listAttachableTileIds(state),
      ...listOkeyTakeTileIds(state),
    ]),
  ];
  const takeTargets = listTakeOkeyTargets(state);
  const attachHint = attachHintMessage(state);
  const { tips, dismiss } = useGameTips(state, tipsEnabled);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [flashTileIds, setFlashTileIds] = useState<string[]>([]);

  const apply = useCallback(
    (fn: (prev: GameState) => GameState) => {
      onChange((prev) => fn(prev));
    },
    [onChange],
  );

  // Mevcut perlere yeni eklenen taşlar (kim işlerse işlesin) parlasın
  const prevMeldIds = useRef<Map<string, Set<string>>>(new Map());
  const flashTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const now = new Map<string, Set<string>>();
    const added: string[] = [];
    for (const p of state.players) {
      p.board.forEach((meld, i) => {
        const key = `${p.id}:${i}`;
        const ids = new Set(meld.map((t) => t.id));
        now.set(key, ids);
        const before = prevMeldIds.current.get(key);
        if (!before) return;
        for (const id of ids) if (!before.has(id)) added.push(id);
      });
    }
    prevMeldIds.current = now;
    if (added.length === 0 || added.length > 3) return;
    setFlashTileIds(added);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashTileIds([]), 1800);
  }, [state.players]);

  const [reactions, setReactions] = useState<
    Record<number, SeatReaction | undefined>
  >({});
  const reactionTimers = useRef<Map<number, number>>(new Map());

  const showReaction = useCallback((playerId: number, emoji: string) => {
    const key = Date.now();
    setMoodFor(playerId, 'talk', 1300);
    setReactions((prev) => ({ ...prev, [playerId]: { key, emoji } }));
    const prevTimer = reactionTimers.current.get(playerId);
    if (prevTimer) window.clearTimeout(prevTimer);
    const timer = window.setTimeout(() => {
      setReactions((prev) => {
        if (prev[playerId]?.key !== key) return prev;
        const next = { ...prev };
        delete next[playerId];
        return next;
      });
      reactionTimers.current.delete(playerId);
    }, REACTION_MS);
    reactionTimers.current.set(playerId, timer);
  }, [setMoodFor]);
  showReactionRef.current = showReaction;

  useEffect(() => {
    return () => {
      for (const t of reactionTimers.current.values()) window.clearTimeout(t);
    };
  }, []);

  // Rakipler ara sıra tepki verir (masa havası)
  const lastReactMsg = useRef('');
  useEffect(() => {
    if (state.phase !== 'playing') return;
    const msg = state.message;
    if (!msg || msg === lastReactMsg.current) return;
    lastReactMsg.current = msg;
    const actor = state.players.find(
      (p) =>
        !p.isHuman &&
        msg.includes(p.name) &&
        (msg.includes('açıldı') ||
          msg.includes('ek per') ||
          msg.includes('taş attı')),
    );
    if (!actor) return;
    if (!netSend && !onThrowNet && Math.random() < 0.07) {
      const others = state.players.filter((p) => p.id !== actor.id);
      const target = others[Math.floor(Math.random() * others.length)];
      const item = THROWABLES[Math.floor(Math.random() * THROWABLES.length)];
      if (target) launchThrow(item.id, actor.id, target.id);
      return;
    }
    if (!netSend && !onDrinkNet && Math.random() < 0.06) {
      const drink = DRINKS[Math.floor(Math.random() * DRINKS.length)];
      const others = state.players.filter((p) => p.id !== actor.id);
      const to =
        Math.random() < 0.6
          ? actor.id
          : others[Math.floor(Math.random() * others.length)]?.id ?? actor.id;
      serveDrink(drink.id, actor.id, to);
      onDrinkBonus?.(to, drink.bonus);
      return;
    }
    if (Math.random() > 0.4) return;
    const pick =
      TABLE_REACTIONS[Math.floor(Math.random() * TABLE_REACTIONS.length)];
    showReaction(actor.id, pick.emoji);
  }, [state.message, state.phase, state.players, showReaction, netSend, onThrowNet, launchThrow, onDrinkNet, serveDrink, onDrinkBonus]);

  const onSelectHand = useCallback(
    (tileId: string) => {
      apply((s) => toggleSelect(s, tileId));
      netSend?.({ kind: 'toggleSelect', tileId });
    },
    [apply, netSend],
  );
  const onReorderHand = useCallback(
    (from: number, to: number) => {
      apply((s) => reorderHand(s, from, to));
      netSend?.({ kind: 'reorder', from, to });
    },
    [apply, netSend],
  );
  const onDiscardHand = useCallback(
    (tileId: string) => {
      if (netSend) {
        netSend({ kind: 'discard', tileId });
        return;
      }
      apply((s) => discardTile(s, tileId));
    },
    [apply, netSend],
  );
  const onDrawStock = useCallback(
    (slotIndex?: number) => {
      if (netSend) {
        netSend({ kind: 'drawStock', slotIndex });
        return;
      }
      apply((s) => drawFromStock(s, slotIndex));
    },
    [apply, netSend],
  );
  const onDrawDiscard = useCallback(
    (slotIndex?: number) => {
      if (!canTakeDiscard && !netSend) return;
      if (netSend) {
        netSend({ kind: 'drawDiscard' });
        return;
      }
      apply((s) => drawFromDiscard(s, slotIndex));
    },
    [apply, netSend, canTakeDiscard],
  );

  const { drag, begin } = useTableDrag({
    canArrange,
    canDraw,
    canDiscard,
    canAttach: myTurn && !!me?.hasOpened && canDiscard,
    onSelectHand,
    onReorderHand,
    onDiscardHand,
    onDrawStock,
    onDrawDiscard: canTakeDiscard ? onDrawDiscard : () => {},
    onAttachToMeld: (tileId, ownerId, meldIndex) => {
      if (netSend) {
        netSend({ kind: 'attach', tileId, ownerId, meldIndex });
        return;
      }
      apply((s) => attachTileToMeld(s, tileId, ownerId, meldIndex));
    },
    onAttachPocket: (tileId, ownerId, meldIndex) => {
      if (netSend) {
        netSend({ kind: 'attachPocket', tileId, ownerId, meldIndex });
        return;
      }
      apply((s) => attachPocketTileToMeld(s, tileId, ownerId, meldIndex));
    },
    onUnpocketTo: (tileId, slotIndex) => {
      if (netSend) {
        if (slotIndex < 0) netSend({ kind: 'unpocket', tileIds: [tileId] });
        else netSend({ kind: 'unpocketTo', tileId, slotIndex });
        return;
      }
      apply((s) => unpocketTileToSlot(s, tileId, slotIndex));
    },
    resolveMeld: (tileId, x, y) => {
      let best: { ownerId: number; meldIndex: number } | null = null;
      let bestDist = MELD_SNAP_PX;
      for (const t of listAttachTargets(state, tileId)) {
        const el = document.querySelector(
          `.opened__meld[data-meld-owner="${t.ownerId}"][data-meld-index="${t.meldIndex}"]`,
        );
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const dx = Math.max(r.left - x, 0, x - r.right);
        const dy = Math.max(r.top - y, 0, y - r.bottom);
        const dist = Math.hypot(dx, dy);
        if (dist <= bestDist) {
          bestDist = dist;
          best = t;
        }
      }
      return best;
    },
  });

  useEffect(() => {
    if (!externalReaction) return;
    showReaction(externalReaction.seat, externalReaction.emoji);
  }, [externalReaction, showReaction]);

  const dragTileId =
    (drag?.source === 'hand' || drag?.source === 'pocket') && drag.tile
      ? drag.tile.id
      : undefined;
  const pocketPlayable = new Set(listAttachablePocketIds(state));
  const attachTargets = listAttachTargets(state, dragTileId);
  const dragOverMeld =
    drag?.over === 'meld' &&
    drag.meldOwnerId != null &&
    drag.meldIndex != null
      ? { ownerId: drag.meldOwnerId, meldIndex: drag.meldIndex }
      : null;

  const discardHot =
    (canDiscard && drag?.source === 'hand') ||
    (canTakeDiscard && !!discardTop);
  const stockHot = canDraw && state.stock.length > 0;
  const discardDropLit =
    drag?.source === 'hand' && drag.over === 'discard' && canDiscard;
  const handDropLit =
    !!drag &&
    (drag.source === 'stock' || drag.source === 'discard') &&
    drag.over === 'hand';

  if (!seatsReady || !me || !top || !left || !right) {
    return (
      <div className="menu">
        <p className="menu__hint">Masa kuruluyor…</p>
      </div>
    );
  }

  const seatVisual = (p: PlayerState) => {
    const cur = state.currentPlayer;
    let gaze: { x: number; y: number };
    if (p.id === cur) {
      gaze = { x: 0, y: 0.9 };
    } else {
      const a = SEAT_VEC[p.id] ?? SEAT_VEC[0];
      const b = SEAT_VEC[cur] ?? SEAT_VEC[0];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      gaze = { x: dx / len, y: (dy / len) * 0.8 + 0.15 };
    }
    return {
      avatar:
        p.id === 0
          ? myAvatar
          : (p.avatar ? sanitizeAvatar(p.avatar) : null) ?? presetAvatar(p.name, p.id),
      mood: moods[p.id]?.mood,
      gaze,
      faceFx: faceFx[p.id],
    };
  };

  return (
    <div className={`table ${drag ? 'table--dragging' : ''}`}>
      <div className="table__ambient" aria-hidden />

      <TipToasts tips={tips} onDismiss={dismiss} />

      {onChatSend && (
        <ChatPanel
          messages={chatMessages}
          onSend={onChatSend}
          open={chatOpen}
          onToggle={() => setChatOpen((v) => !v)}
          extra={
            <button
              type="button"
              className={`chat__toggle order-toggle ${untriedDrinks > 0 ? 'is-free' : ''}`}
              disabled={!playing || !!ad}
              onClick={() => setOrderOpen(true)}
              title="İçecek sipariş et — içene tur süresi kazandırır"
            >
              <span aria-hidden>🍵</span>
              <span>Sipariş</span>
              {untriedDrinks > 0 ? (
                <span className="order-toggle__badge">{untriedDrinks}</span>
              ) : (
                <span className="order-toggle__badge order-toggle__badge--ad">▶7</span>
              )}
            </button>
          }
        />
      )}
      {orderOpen && playing && (
        <OrderPanel
          targets={[left, top, right]
            .filter((p): p is PlayerState => !!p)
            .map((p) => ({ id: p.id, name: p.name }))}
          costFor={drinkCostFor}
          onOrder={requestOrder}
          onClose={() => setOrderOpen(false)}
        />
      )}

      <header className="table__bar">
        <div className="table__bar-left">
          <button type="button" className="ghost-btn" onClick={onMenu}>
            ← Menü
          </button>
          <button
            type="button"
            className="ghost-btn"
            onClick={() => setRulesOpen(true)}
          >
            Kurallar
          </button>
        </div>
        <div className="table__status">
          <TurnTimer
            secondsLeft={secondsLeft}
            totalSeconds={Math.max(turnSeconds, secondsLeft)}
            active={myTurn}
            urgent={myTurn && secondsLeft <= 5}
          />
          {myTurn ? (
            <span className="chip chip--turn" role="status">
              Sıra sende
            </span>
          ) : (
            <span className="chip">
              Sıra: {state.players[state.currentPlayer]?.name ?? '—'}
            </span>
          )}
          <span className="chip">Tur {state.round}</span>
          <span
            className="chip chip--gold"
            title="OK = okey (her taş); ★ = joker/sahte — dokununca değerini gör"
          >
            Okey{' '}
            {state.okey
              ? `${COLOR_LABEL[state.okey.color]} ${state.okey.number}`
              : '—'}
          </span>
        </div>
        <div className="table__scores">
          <span
            className="table__scores-label"
            title="Toplam ceza puanı — düşük olan iyidir, 505'e ilk ulaşan kaybeder"
          >
            Ceza
          </span>
          {state.players.map((p) => (
            <span
              key={p.id}
              className={`score-pill ${p.id === 0 ? 'is-you' : ''} ${
                state.currentPlayer === p.id ? 'is-turn' : ''
              }`}
              title={`${p.name}: toplam ${p.score} ceza puanı (505'e ulaşan kaybeder)`}
            >
              {p.name}
              <b>{p.score}</b>
            </span>
          ))}
        </div>
      </header>

      <div className="table__felt">
        <div className="table__wood" aria-hidden />
        <div className="table__grain" aria-hidden />

        <OpponentSeat
          {...seatVisual(top)}
          player={top}
          position="top"
          isTurn={state.currentPlayer === top.id}
          reaction={reactions[top.id]}
          okey={state.okey}
          showRack={playing}
          reportDisabled={!!ad || state.phase !== 'playing'}
          onReportCheat={() => {
            if (onReportCheatNet) {
              onReportCheatNet(top.id);
              return;
            }
            const result = reportCheat(state, 0, top.id);
            apply(() => result.state);
            if (result.adForPlayerId === 0) {
              setAd({
                title: result.caught
                  ? 'Hile yakalandı — reklam'
                  : 'Yanlış ihbar — reklam',
                subtitle: result.caught
                  ? 'Rakibin cebi boşaltıldı.'
                  : 'Boş ihbar cezası.',
                seconds: 3,
              });
            }
          }}
          revealTiles={
            state.revealedHands?.find((r) => r.playerId === top.id)?.tiles
          }
          revealPenalty={
            state.revealedHands?.find((r) => r.playerId === top.id)?.penalty
          }
        />
        <OpponentSeat
          {...seatVisual(left)}
          player={left}
          position="left"
          isTurn={state.currentPlayer === left.id}
          reaction={reactions[left.id]}
          okey={state.okey}
          showRack={playing}
          reportDisabled={!!ad || state.phase !== 'playing'}
          onReportCheat={() => {
            if (onReportCheatNet) {
              onReportCheatNet(left.id);
              return;
            }
            const result = reportCheat(state, 0, left.id);
            apply(() => result.state);
            if (result.adForPlayerId === 0) {
              setAd({
                title: result.caught
                  ? 'Hile yakalandı — reklam'
                  : 'Yanlış ihbar — reklam',
                subtitle: result.caught
                  ? 'Rakibin cebi boşaltıldı.'
                  : 'Boş ihbar cezası.',
                seconds: 3,
              });
            }
          }}
          revealTiles={
            state.revealedHands?.find((r) => r.playerId === left.id)?.tiles
          }
          revealPenalty={
            state.revealedHands?.find((r) => r.playerId === left.id)?.penalty
          }
        />
        <OpponentSeat
          {...seatVisual(right)}
          player={right}
          position="right"
          isTurn={state.currentPlayer === right.id}
          reaction={reactions[right.id]}
          okey={state.okey}
          showRack={playing}
          reportDisabled={!!ad || state.phase !== 'playing'}
          onReportCheat={() => {
            if (onReportCheatNet) {
              onReportCheatNet(right.id);
              return;
            }
            const result = reportCheat(state, 0, right.id);
            apply(() => result.state);
            if (result.adForPlayerId === 0) {
              setAd({
                title: result.caught
                  ? 'Hile yakalandı — reklam'
                  : 'Yanlış ihbar — reklam',
                subtitle: result.caught
                  ? 'Rakibin cebi boşaltıldı.'
                  : 'Boş ihbar cezası.',
                seconds: 3,
              });
            }
          }}
          revealTiles={
            state.revealedHands?.find((r) => r.playerId === right.id)?.tiles
          }
          revealPenalty={
            state.revealedHands?.find((r) => r.playerId === right.id)?.penalty
          }
        />
        {me && (
          <OpponentSeat
            {...seatVisual(me)}
            player={me}
            position="bottom"
            isTurn={myTurn}
            reaction={reactions[me.id]}
            okey={state.okey}
            revealTiles={
              state.revealedHands?.find((r) => r.playerId === me.id)?.tiles
            }
            revealPenalty={
              state.revealedHands?.find((r) => r.playerId === me.id)?.penalty
            }
          />
        )}

        <div className="table__center">
          <div
            className={[
              'pile',
              'pile--stock',
              stockHot ? 'is-hot' : '',
              drag?.source === 'stock' ? 'is-source' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            data-drop-zone="stock"
            onPointerDown={(e) => {
              if (!myTurn || !canDraw || state.stock.length === 0) return;
              if (e.button !== 0) return;
              e.preventDefault();
              begin({
                source: 'stock',
                tile: null,
                clientX: e.clientX,
                clientY: e.clientY,
                pointerId: e.pointerId,
                target: e.currentTarget,
              });
            }}
            role="button"
            tabIndex={stockHot ? 0 : -1}
            aria-label="Desteden sürükleyerek çek"
          >
            <span className="pile__label">Deste</span>
            <span className="pile__stack">
              <span className="tile tile--back tile--stack-3" />
              <span className="tile tile--back tile--stack-2" />
              <span className="tile tile--back" />
            </span>
            <small>
              {stockHot ? 'Eline sürükle' : `${state.stock.length} taş`}
            </small>
          </div>

          <div className="pile">
            <span className="pile__label">Gösterge</span>
            {state.indicator && (
              <TileView tile={state.indicator} okey={state.okey} disabled />
            )}
            <small>
              {state.okey
                ? `→ Okey ${COLOR_LABEL[state.okey.color]} ${state.okey.number} · ★ dokun = değer`
                : ' '}
            </small>
          </div>

          <div
            className={[
              'pile',
              'pile--discard',
              discardHot ? 'is-hot' : '',
              discardDropLit ? 'is-drop-lit' : '',
              drag?.source === 'discard' ? 'is-source' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            data-drop-zone="discard"
            onPointerDown={(e) => {
              // Yerden alma: yalnızca o taşla açılış/per mümkünse
              if (!myTurn || !canTakeDiscard || !discardTop) return;
              if (e.button !== 0) return;
              e.preventDefault();
              begin({
                source: 'discard',
                tile: discardTop,
                clientX: e.clientX,
                clientY: e.clientY,
                pointerId: e.pointerId,
                target: e.currentTarget,
              });
            }}
            role="button"
            tabIndex={canTakeDiscard && discardTop ? 0 : -1}
            aria-label="Yerden sürükleyerek al veya buraya at"
          >
            <span className="pile__label">Yer</span>
            {discardTop ? (
              <TileView
                tile={discardTop}
                okey={state.okey}
                disabled
                dragging={drag?.source === 'discard'}
              />
            ) : (
              <div
                className={`tile tile--empty ${discardDropLit ? 'tile--empty-hot' : ''}`}
              />
            )}
            <small>
              {drag?.source === 'hand' && canDiscard
                ? 'Bırak = at'
                : canTakeDiscard && discardTop
                  ? 'Eline sürükle (açılış/per)'
                  : canDraw && discardTop
                    ? 'Bu taşla açılamaz'
                    : canDiscard
                      ? 'Buraya sürükle'
                      : ' '}
            </small>
          </div>
        </div>
      </div>

      <p className="table__msg" role="status">
        {attachHint && myTurn ? attachHint : state.message}
      </p>

      <OpenedBoards
        players={state.players}
        okey={state.okey}
        attachTargets={attachTargets}
        takeTargets={takeTargets}
        dragOverMeld={dragOverMeld}
        flashTileIds={flashTileIds}
        strictAttach
        onAttach={(ownerId, meldIndex) => {
          if (netSend) {
            netSend({ kind: 'attachSelected', ownerId, meldIndex });
            return;
          }
          apply((s) => attachSelectedToMeld(s, ownerId, meldIndex));
        }}
        onTakeOkey={(ownerId, meldIndex) => {
          if (netSend) {
            netSend({
              kind: 'takeOkey',
              ownerId,
              meldIndex,
              replaceTileId: state.selectedIds[0] ?? '',
            });
            return;
          }
          apply((s) => takeOkeyFromBoard(s, ownerId, meldIndex));
        }}
      />

      <section
        data-rack-anchor={0}
        className={[
          'rack',
          handDropLit ? 'rack--drop-hot' : '',
          myTurn ? 'rack--your-turn' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="rack__tools">
          <ReactionBar
            disabled={!playing}
            onReact={(emoji) => {
              showReaction(0, emoji);
              onReactEmoji?.(emoji);
            }}
          />
          <div className="throw-anchor">
            <button
              type="button"
              className={`tool-btn tool-btn--throw ${anyFreeThrow ? 'is-free' : ''}`}
              disabled={!playing || !!ad}
              onClick={() => setThrowOpen((v) => !v)}
              title={
                untriedThrows > 0
                  ? `${untriedThrows} ürünün ilk atışı ücretsiz`
                  : throwCost.free
                    ? 'Bugünkü ücretsiz fırlatma hakkın var'
                    : `Fırlatmak için ${throwCost.adSeconds} sn reklam`
              }
            >
              🍅 Fırlat
              {anyFreeThrow ? (
                <span className="tool-btn__badge">
                  {untriedThrows + (throwCost.free ? 1 : 0)}
                </span>
              ) : (
                <span className="tool-btn__badge tool-btn__badge--ad">
                  ▶{throwCost.adSeconds}
                </span>
              )}
            </button>
            {throwOpen && playing && (
              <ThrowPanel
                targets={[left, top, right].map((p) => ({ id: p.id, name: p.name }))}
                costFor={throwCostFor}
                onThrow={requestThrow}
                onClose={() => setThrowOpen(false)}
              />
            )}
          </div>
          <div className="rack__sort-group" role="group" aria-label="Dizilim">
            <button
              type="button"
              className="tool-btn"
              onClick={() => {
                if (netSend) {
                  netSend({ kind: 'sortPairs' });
                  return;
                }
                apply((s) => sortHandPairs(s));
              }}
              disabled={!canArrange}
              title="Aynı sayıları yan yana getir"
            >
              Çift Diz
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => {
                if (netSend) {
                  netSend({ kind: 'sortRuns' });
                  return;
                }
                apply((s) => sortHandRuns(s));
              }}
              disabled={!canArrange}
              title="Renklere göre seri diz"
            >
              Seri Diz
            </button>
            <button
              type="button"
              className="tool-btn tool-btn--ghost"
              onClick={() => {
                if (netSend) {
                  netSend({ kind: 'autoSort' });
                  return;
                }
                apply((s) => autoSortHand(s));
              }}
              disabled={!canArrange}
              title="En iyi per tahminine göre diz"
            >
              Akıllı
            </button>
          </div>
          <button
            type="button"
            className="tool-btn"
            onClick={() => {
              if (netSend) {
                netSend({ kind: 'open' });
                return;
              }
              apply((s) => openWithSelection(s));
            }}
            disabled={!myTurn}
            title={
              me?.hasOpened
                ? 'Dizdiğin perleri tekrar masaya aç'
                : 'İlk açılış için en az 101 puan'
            }
          >
            {me?.hasOpened ? `Per Aç (${hint})` : `Aç (${hint})`}
          </button>
          <button
            type="button"
            className="tool-btn tool-btn--accent"
            onClick={() => {
              if (state.selectedIds.length === 1) {
                const id = state.selectedIds[0];
                if (netSend) {
                  netSend({ kind: 'discard', tileId: id });
                  return;
                }
                apply((s) => discardTile(s, id));
              }
            }}
            disabled={!canDiscard || state.selectedIds.length !== 1}
          >
            At
          </button>
          <button
            type="button"
            className="tool-btn tool-btn--ghost"
            title="Seçili taşları cebe gizle (hile — yakalanırsan reklam + istakaya dönüş)"
            disabled={!playing || state.selectedIds.length === 0 || !!ad}
            onClick={() => {
              if (netSend) {
                netSend({ kind: 'pocket', tileIds: [...state.selectedIds] });
                return;
              }
              apply((s) => pocketSelectedTiles(s));
            }}
          >
            Cebe at
          </button>
          <button
            type="button"
            className="tool-btn"
            title="Cebindeki tüm taşları istakaya geri al"
            disabled={
              !playing || !(me?.pocket?.length) || !!ad
            }
            onClick={() => {
              if (netSend) {
                netSend({ kind: 'unpocket' });
                return;
              }
              apply((s) => unpocketTiles(s));
            }}
          >
            Cepten çıkar
            {(me?.pocket?.length ?? 0) > 0
              ? ` (${me!.pocket!.length})`
              : ''}
          </button>
          <span className="rack__hint">
            {myTurn
              ? canDraw
                ? 'Deste/yer → istediğin slota sürükle'
                : me?.hasOpened
                  ? 'İstersen işle / okey al; veya taş seçip Per Aç; sonra at'
                  : canDiscard
                    ? 'Taşı yer’e sürükle veya diz'
                    : 'Bekle…'
              : 'İstakanı düzenleyebilirsin · çekme/atma sıranda'}
            {myTurn &&
              !me?.hasOpened &&
              ` · Açılış ~${hint}`}
            {myTurn &&
              me?.hasOpened &&
              hint > 0 &&
              ` · Ek per ~${hint}`}
          </span>
        </div>

        {(me?.pocket?.length ?? 0) > 0 && (
          <div className="pocket-tray" aria-label="Cep">
            <span className="pocket-tray__label">Cep</span>
            <div className="pocket-tray__tiles">
              {me!.pocket!.map((t) => {
                const canPlay = pocketPlayable.has(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={[
                      'pocket-tray__btn',
                      canPlay ? 'is-playable' : '',
                      drag?.source === 'pocket' && drag.tile?.id === t.id
                        ? 'is-dragging'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    title={
                      canPlay
                        ? 'Pere sürükle = işle · dokun = istakaya al'
                        : 'İstakaya geri al (sürükleyip istediğin yuvaya da bırakabilirsin)'
                    }
                    disabled={!!ad}
                    onPointerDown={(e) => {
                      if (ad) return;
                      begin({
                        source: 'pocket',
                        tile: t,
                        clientX: e.clientX,
                        clientY: e.clientY,
                        pointerId: e.pointerId,
                        target: e.currentTarget,
                      });
                    }}
                    onClick={(e) => {
                      if (e.detail !== 0) return;
                      if (netSend) {
                        netSend({ kind: 'unpocket', tileIds: [t.id] });
                        return;
                      }
                      apply((s) => unpocketTiles(s, [t.id]));
                    }}
                  >
                    <TileView tile={t} okey={state.okey} small staticFace />
                    {canPlay && <span className="pocket-tray__badge">İşle</span>}
                  </button>
                );
              })}
            </div>
            <span className="pocket-tray__hint">
              {pocketPlayable.size > 0
                ? 'Yeşil taşı pere sürükle = işle · dokun = çıkar'
                : 'Dokun = çıkar · sürükle = istediğin yuvaya'}
            </span>
          </div>
        )}

        <HandRack
          slots={state.rackSlots}
          tilesById={tilesById}
          okey={state.okey}
          selectedIds={state.selectedIds}
          playableIds={playableIds}
          interactive={canArrange}
          drag={drag}
          onPointerDownSlot={(e, slotIndex, tile) => {
            if (!canArrange || e.button !== 0 || !tile) return;
            e.preventDefault();
            begin({
              source: 'hand',
              tile,
              handIndex: slotIndex,
              clientX: e.clientX,
              clientY: e.clientY,
              pointerId: e.pointerId,
              target: e.currentTarget,
            });
          }}
        />
      </section>

      {drag && <DragGhost drag={drag} okey={state.okey} />}

      {(state.phase === 'roundEnd' || state.phase === 'gameOver') && (
        <ResultOverlay
          state={state}
          onNextRound={onNextRound}
          onNewGame={onNewGame}
        />
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {ad && (
        <AdOverlay
          title={ad.title}
          subtitle={ad.subtitle}
          seconds={ad.seconds}
          onDone={onAdDone}
        />
      )}

      <ThrowLayer events={throws} onImpact={onThrowImpact} onFinished={finishThrow} />
      <DrinkLayer events={drinks} onArrive={onDrinkArrive} onFinished={finishDrink} />
    </div>
  );
}
