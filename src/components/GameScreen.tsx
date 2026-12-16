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
  humanNeedsDraw,
  listAttachableTileIds,
  listAttachTargets,
  listOkeyTakeTileIds,
  listTakeOkeyTargets,
  openWithSelection,
  reorderHand,
  sortHandPairs,
  sortHandRuns,
  takeOkeyFromBoard,
  toggleSelect,
} from '../game/engine';
import type { GameState } from '../game/types';
import { COLOR_LABEL } from '../game/tiles';
import { useGameTips } from '../hooks/useGameTips';
import { useTableDrag } from '../hooks/useTableDrag';
import type { PeerAction } from '../multiplayer/protocol';
import { ChatPanel, type ChatMessage } from './ChatPanel';
import { DragGhost } from './DragGhost';
import { HandRack } from './HandRack';
import { OpenedBoards } from './OpenedBoards';
import { OpponentSeat, type SeatReaction } from './OpponentSeat';
import { ReactionBar, TABLE_REACTIONS } from './ReactionBar';
import { ResultOverlay } from './ResultOverlay';
import { RulesModal } from './RulesModal';
import { TipToasts } from './TipToasts';
import { TileView } from './TileView';
import { TurnTimer } from './TurnTimer';

const REACTION_MS = 3000;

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
}: Props) {
  const [chatOpen, setChatOpen] = useState(false);
  const me = state.players[0];
  const top = state.players[2];
  const left = state.players[1];
  const right = state.players[3];
  const discardTop = state.discard[state.discard.length - 1];
  const canDraw = humanNeedsDraw(state);
  const canDiscard = humanCanDiscard(state);
  const hint = me ? getOpeningHint(state) : 0;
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
      onChange((prev) => {
        const before = prev.lastAction;
        const next = fn(prev);
        if (
          next.lastAction !== before &&
          typeof next.lastAction === 'string' &&
          next.lastAction.startsWith('attach:')
        ) {
          const id = next.lastAction.slice('attach:'.length);
          setFlashTileIds([id]);
          window.setTimeout(() => setFlashTileIds([]), 1600);
        }
        return next;
      });
    },
    [onChange],
  );

  const [reactions, setReactions] = useState<
    Record<number, SeatReaction | undefined>
  >({});
  const reactionTimers = useRef<Map<number, number>>(new Map());

  const showReaction = useCallback((playerId: number, emoji: string) => {
    const key = Date.now();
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
  }, []);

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
    if (Math.random() > 0.4) return;
    const pick =
      TABLE_REACTIONS[Math.floor(Math.random() * TABLE_REACTIONS.length)];
    showReaction(actor.id, pick.emoji);
  }, [state.message, state.phase, state.players, showReaction]);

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
      if (netSend) {
        netSend({ kind: 'drawDiscard' });
        return;
      }
      apply((s) => drawFromDiscard(s, slotIndex));
    },
    [apply, netSend],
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
    onDrawDiscard,
    onAttachToMeld: (tileId, ownerId, meldIndex) => {
      if (netSend) {
        netSend({ kind: 'attach', tileId, ownerId, meldIndex });
        return;
      }
      apply((s) => attachTileToMeld(s, tileId, ownerId, meldIndex));
    },
  });

  useEffect(() => {
    if (!externalReaction) return;
    showReaction(externalReaction.seat, externalReaction.emoji);
  }, [externalReaction, showReaction]);

  const dragTileId =
    drag?.source === 'hand' && drag.tile ? drag.tile.id : undefined;
  const attachTargets = listAttachTargets(state, dragTileId);
  const dragOverMeld =
    drag?.over === 'meld' &&
    drag.meldOwnerId != null &&
    drag.meldIndex != null
      ? { ownerId: drag.meldOwnerId, meldIndex: drag.meldIndex }
      : null;

  const discardHot =
    (canDiscard && drag?.source === 'hand') || (canDraw && !!discardTop);
  const stockHot = canDraw && state.stock.length > 0;
  const discardDropLit =
    drag?.source === 'hand' && drag.over === 'discard' && canDiscard;
  const handDropLit =
    !!drag &&
    (drag.source === 'stock' || drag.source === 'discard') &&
    drag.over === 'hand';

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
            totalSeconds={turnSeconds}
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
          {state.players.map((p) => (
            <span
              key={p.id}
              className={`score-pill ${p.id === 0 ? 'is-you' : ''} ${
                state.currentPlayer === p.id ? 'is-turn' : ''
              }`}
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
          player={top}
          position="top"
          isTurn={state.currentPlayer === top.id}
          reaction={reactions[top.id]}
          okey={state.okey}
          revealTiles={
            state.revealedHands?.find((r) => r.playerId === top.id)?.tiles
          }
          revealPenalty={
            state.revealedHands?.find((r) => r.playerId === top.id)?.penalty
          }
        />
        <OpponentSeat
          player={left}
          position="left"
          isTurn={state.currentPlayer === left.id}
          reaction={reactions[left.id]}
          okey={state.okey}
          revealTiles={
            state.revealedHands?.find((r) => r.playerId === left.id)?.tiles
          }
          revealPenalty={
            state.revealedHands?.find((r) => r.playerId === left.id)?.penalty
          }
        />
        <OpponentSeat
          player={right}
          position="right"
          isTurn={state.currentPlayer === right.id}
          reaction={reactions[right.id]}
          okey={state.okey}
          revealTiles={
            state.revealedHands?.find((r) => r.playerId === right.id)?.tiles
          }
          revealPenalty={
            state.revealedHands?.find((r) => r.playerId === right.id)?.penalty
          }
        />
        {me && (
          <OpponentSeat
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
              // Atma hedefiyken yerden alma başlatma — sadece canDraw iken
              if (!myTurn || !canDraw || !discardTop) return;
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
            tabIndex={canDraw && discardTop ? 0 : -1}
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
                : canDraw && discardTop
                  ? 'Eline sürükle'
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
    </div>
  );
}
