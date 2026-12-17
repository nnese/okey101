import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  createInitialState,
  reportCheat,
  runAiTurn,
  runAutoTurnForSeat,
  startNewGame,
} from '../game/engine';
import type { Difficulty, GameState, TurnSeconds } from '../game/types';
import { applyPeerAction } from '../multiplayer/applyPeerAction';
import { buildViewsForRoster } from '../multiplayer/buildViews';
import type { PeerAction, RosterEntry } from '../multiplayer/protocol';
import { rotateToLocal } from '../multiplayer/seatView';
import { useRoomSocket } from '../multiplayer/useRoomSocket';
import { readRoomFromUrl, writeRoomToUrl } from '../multiplayer/wsUrl';
import { findDrink } from '../store/drinks';
import { GameScreen } from './GameScreen';
import { LobbyScreen } from './LobbyScreen';

interface Props {
  difficulty: Difficulty;
  turnSeconds: TurnSeconds;
  tipsEnabled: boolean;
  onExit: () => void;
}

function loadName(): string {
  try {
    return localStorage.getItem('masa13-name') || 'Oyuncu';
  } catch {
    return 'Oyuncu';
  }
}

function saveName(n: string) {
  try {
    localStorage.setItem('masa13-name', n);
  } catch {
    /* ignore */
  }
}

export function MultiplayerSession({
  difficulty,
  turnSeconds,
  tipsEnabled,
  onExit,
}: Props) {
  const room = useRoomSocket();
  const [name, setName] = useState(loadName);
  const [joinCode, setJoinCode] = useState('');
  const [canon, setCanon] = useState<GameState>(createInitialState);
  const [secondsLeft, setSecondsLeft] = useState(turnSeconds as number);
  const [guestView, setGuestView] = useState<GameState | null>(null);
  const aiLock = useRef(false);
  const autoLock = useRef(false);
  const rosterRef = useRef<RosterEntry[] | null>(null);
  const startedRef = useRef(false);
  /** Host: içecekten gelen, koltuğun bir sonraki turuna eklenecek saniye */
  const drinkBankRef = useRef([0, 0, 0, 0]);
  const canonRef = useRef(canon);
  canonRef.current = canon;

  const applyDrinkBonus = useCallback((canonSeat: number, seconds: number) => {
    const c = canonRef.current;
    if (
      c.phase === 'playing' &&
      c.currentPlayer === canonSeat &&
      c.players[canonSeat]?.isHuman
    ) {
      setSecondsLeft((s) => s + seconds);
    } else if (canonSeat >= 0 && canonSeat < 4) {
      drinkBankRef.current[canonSeat] += seconds;
    }
  }, []);

  // URL'den otomatik katıl
  useEffect(() => {
    const code = readRoomFromUrl();
    if (code) {
      setJoinCode(code);
      room.joinRoom(code, name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    writeRoomToUrl(room.code);
  }, [room.code]);

  useEffect(() => {
    rosterRef.current = room.roster;
  }, [room.roster]);

  const pushViews = useCallback(
    (state: GameState, secs?: number) => {
      const roster = rosterRef.current;
      if (!roster || !room.isHost) return;
      const views = buildViewsForRoster(state, roster);
      room.broadcastStates(views, secs);
    },
    [room],
  );

  // Host: oyun başlayınca masa kur (paint öncesi — boş state ile çökme olmasın)
  useLayoutEffect(() => {
    if (room.phase !== 'playing' || !room.isHost || !room.roster) return;
    if (startedRef.current) return;
    startedRef.current = true;
    const roster = room.roster.map((r) => ({
      name: r.name,
      isHuman: r.isHuman,
      avatar: r.avatar ?? null,
    }));
    const next = startNewGame(createInitialState(), { roster });
    setCanon(next);
    setSecondsLeft(turnSeconds);
    pushViews(next, turnSeconds);
  }, [room.phase, room.isHost, room.roster, turnSeconds, pushViews]);

  // Guest: host state
  useEffect(() => {
    if (room.isHost || !room.remoteState) return;
    setGuestView((prev) => {
      const incoming = room.remoteState!;
      const handIds = new Set(incoming.players[0]?.hand.map((t) => t.id) ?? []);
      const handKey = (s: GameState) =>
        s.players[0]?.hand.map((t) => t.id).join(',') ?? '';
      const sameHand = !!prev && handKey(prev) === handKey(incoming);
      return {
        ...incoming,
        selectedIds: (prev?.selectedIds ?? []).filter((id) => handIds.has(id)),
        rackSlots: sameHand ? prev!.rackSlots : incoming.rackSlots,
      };
    });
    if (typeof room.secondsLeft === 'number') {
      setSecondsLeft(room.secondsLeft);
    }
  }, [room.remoteState, room.secondsLeft, room.isHost]);

  // Host: peer actions
  useEffect(() => {
    if (!room.isHost) return;
    const onPeer = (ev: Event) => {
      const detail = (ev as CustomEvent).detail as {
        seat: number;
        action: PeerAction;
      };
      if (detail.action.kind === 'nextRound') {
        setCanon((prev) => {
          const roster = rosterRef.current?.map((r) => ({
            name: r.name,
            isHuman: r.isHuman,
      avatar: r.avatar ?? null,
          }));
          const next = startNewGame(prev, { keepScores: true, roster });
          pushViews(next, turnSeconds);
          setSecondsLeft(turnSeconds);
          autoLock.current = false;
          return next;
        });
        return;
      }
      if (detail.action.kind === 'newGame') {
        setCanon((prev) => {
          const roster = rosterRef.current?.map((r) => ({
            name: r.name,
            isHuman: r.isHuman,
      avatar: r.avatar ?? null,
          }));
          const next = startNewGame(prev, { roster });
          pushViews(next, turnSeconds);
          setSecondsLeft(turnSeconds);
          autoLock.current = false;
          return next;
        });
        return;
      }
      if (detail.action.kind === 'reportCheat') {
        const targetSeat = detail.action.targetSeat;
        setCanon((prev) => {
          const local = rotateToLocal(prev, detail.seat);
          const result = reportCheat(local, 0, targetSeat);
          // Sonucu canonical'a yaz: rotate tersine
          const N = 4;
          const unmap = (viewIdx: number) => (viewIdx + detail.seat) % N;
          const players = result.state.players.map((p, viewIdx) => {
            const canonIdx = unmap(viewIdx);
            const prevP = prev.players[canonIdx];
            return {
              ...p,
              id: canonIdx,
              name: prevP.name,
              isHuman: prevP.isHuman,
              persona: prevP.persona,
            };
          });
          // players array is in view order — reorder to canonical
          const canonPlayers = [0, 1, 2, 3].map((canonIdx) => {
            const viewIdx = (canonIdx - detail.seat + N) % N;
            return { ...players[viewIdx], id: canonIdx };
          });
          const next: GameState = {
            ...result.state,
            players: canonPlayers,
            currentPlayer: unmap(result.state.currentPlayer),
            dealer: unmap(result.state.dealer),
            rackSlots: prev.rackSlots,
            selectedIds: prev.selectedIds,
          };
          if (detail.seat === 0) {
            next.rackSlots = result.state.rackSlots;
            next.selectedIds = result.state.selectedIds;
          }
          pushViews(next, secondsLeft);
          const adCanonSeat = unmap(result.adForPlayerId);
          room.sendWatchAd(
            adCanonSeat,
            result.caught ? 'cheat_caught' : 'false_report',
            3,
          );
          return next;
        });
        return;
      }
      setCanon((prev) => {
        const next = applyPeerAction(prev, detail.seat, detail.action);
        pushViews(next, secondsLeft);
        return next;
      });
    };
    window.addEventListener('okey-peer-action', onPeer);
    return () => window.removeEventListener('okey-peer-action', onPeer);
  }, [room.isHost, pushViews, turnSeconds, secondsLeft, room]);

  const hostTurnHuman =
    room.isHost &&
    canon.phase === 'playing' &&
    !!canon.players[canon.currentPlayer]?.isHuman;

  const hostLocalTurn =
    room.isHost &&
    canon.phase === 'playing' &&
    canon.currentPlayer === 0;

  // Host timer
  useEffect(() => {
    if (!room.isHost || !hostTurnHuman) {
      if (room.isHost) setSecondsLeft(turnSeconds);
      autoLock.current = false;
      return;
    }
    const cur = canonRef.current.currentPlayer;
    setSecondsLeft(turnSeconds + (drinkBankRef.current[cur] ?? 0));
    drinkBankRef.current[cur] = 0;
    autoLock.current = false;
  }, [
    room.isHost,
    hostTurnHuman,
    canon.currentPlayer,
    canon.round,
    turnSeconds,
  ]);

  useEffect(() => {
    if (!room.isHost || !hostTurnHuman) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        const n = prev <= 1 ? 0 : prev - 1;
        return n;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [room.isHost, hostTurnHuman, canon.currentPlayer, canon.round]);

  useEffect(() => {
    if (!room.isHost || !hostTurnHuman || secondsLeft > 0) return;
    if (autoLock.current) return;
    autoLock.current = true;
    setCanon((prev) => {
      const seat = prev.currentPlayer;
      const next = runAutoTurnForSeat(prev, seat, difficulty);
      pushViews(next, turnSeconds);
      return next;
    });
  }, [
    room.isHost,
    hostTurnHuman,
    secondsLeft,
    difficulty,
    pushViews,
    turnSeconds,
  ]);

  // Host AI
  useEffect(() => {
    if (!room.isHost || canon.phase !== 'playing') return;
    const current = canon.players[canon.currentPlayer];
    if (!current || current.isHuman) return;
    if (aiLock.current) return;
    aiLock.current = true;
    const delay = 1800 + Math.floor(Math.random() * 1200);
    const timer = window.setTimeout(() => {
      setCanon((prev) => {
        const next = runAiTurn(prev, difficulty);
        aiLock.current = false;
        pushViews(next, turnSeconds);
        return next;
      });
    }, delay);
    return () => {
      window.clearTimeout(timer);
      aiLock.current = false;
    };
  }, [
    room.isHost,
    canon.phase,
    canon.currentPlayer,
    difficulty,
    pushViews,
    turnSeconds,
  ]);

  // Broadcast timer ticks occasionally so guests see countdown
  useEffect(() => {
    if (!room.isHost || !hostTurnHuman) return;
    pushViews(canon, secondsLeft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  const leave = () => {
    startedRef.current = false;
    writeRoomToUrl(null);
    room.disconnect();
    onExit();
  };

  const mappedReaction = (() => {
    if (!room.lastReaction || room.seat == null) return null;
    const viewSeat =
      (room.lastReaction.seat - room.seat + 4) % 4;
    return {
      seat: viewSeat,
      emoji: room.lastReaction.emoji,
      key: room.lastReaction.key,
    };
  })();

  const mySeat = room.seat;
  const lastThrow = room.lastThrow;
  const mappedThrow = useMemo(() => {
    if (!lastThrow || mySeat == null) return null;
    return {
      from: (lastThrow.fromSeat - mySeat + 4) % 4,
      to: (lastThrow.toSeat - mySeat + 4) % 4,
      itemId: lastThrow.itemId,
      key: lastThrow.key,
    };
  }, [lastThrow, mySeat]);
  const sendThrow = room.sendThrow;
  const onThrowNet = useCallback(
    (itemId: string, toViewSeat: number) => {
      if (mySeat == null) return;
      sendThrow(itemId, (toViewSeat + mySeat) % 4);
    },
    [sendThrow, mySeat],
  );

  const lastDrink = room.lastDrink;
  const mappedDrink = useMemo(() => {
    if (!lastDrink || mySeat == null) return null;
    return {
      from: (lastDrink.fromSeat - mySeat + 4) % 4,
      to: (lastDrink.toSeat - mySeat + 4) % 4,
      drinkId: lastDrink.drinkId,
      key: lastDrink.key,
    };
  }, [lastDrink, mySeat]);
  const isHost = room.isHost;
  useEffect(() => {
    if (!isHost || !lastDrink) return;
    const drink = findDrink(lastDrink.drinkId);
    if (drink) applyDrinkBonus(lastDrink.toSeat, drink.bonus);
  }, [isHost, lastDrink, applyDrinkBonus]);
  const sendDrink = room.sendDrink;
  const onDrinkNet = useCallback(
    (drinkId: string, toViewSeat: number) => {
      if (mySeat == null) return;
      sendDrink(drinkId, (toViewSeat + mySeat) % 4);
    },
    [sendDrink, mySeat],
  );
  const onHostDrinkBonus = useCallback(
    (viewSeat: number, seconds: number) => applyDrinkBonus(viewSeat, seconds),
    [applyDrinkBonus],
  );

  if (room.phase === 'idle' || room.phase === 'connecting' || room.phase === 'error') {
    return (
      <div className="menu lobby">
        <header className="menu__hero">
          <p className="menu__eyebrow">Çok oyunculu</p>
          <h1 className="menu__title">Arkadaşlarınla oyna</h1>
          <p className="menu__lead">
            Oda oluştur, linki paylaş; aynı web adresinden katılsınlar.
          </p>
        </header>
        <div className="menu__panel lobby__panel">
          <label className="menu__label" htmlFor="mp-name-setup">
            Adın
          </label>
          <input
            id="mp-name-setup"
            className="lobby__input"
            maxLength={16}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <button
            type="button"
            className="menu__cta"
            disabled={room.phase === 'connecting'}
            onClick={() => {
              const n = name.trim() || 'Oyuncu';
              setName(n);
              saveName(n);
              room.createRoom(n);
            }}
          >
            Oda Oluştur
          </button>

          <label className="menu__label" htmlFor="mp-join">
            veya oda kodu
          </label>
          <div className="lobby__name-row">
            <input
              id="mp-join"
              className="lobby__input"
              placeholder="ABC123"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            />
            <button
              type="button"
              className="menu__diff is-active"
              disabled={joinCode.trim().length < 4 || room.phase === 'connecting'}
              onClick={() => {
                const n = name.trim() || 'Oyuncu';
                setName(n);
                saveName(n);
                room.joinRoom(joinCode.trim(), n);
              }}
            >
              Katıl
            </button>
          </div>

          {room.error && <p className="lobby__error">{room.error}</p>}
          {room.phase === 'connecting' && (
            <p className="menu__hint">Sunucuya bağlanılıyor…</p>
          )}

          <button type="button" className="menu__link" onClick={leave}>
            ← Menüye dön
          </button>
        </div>
      </div>
    );
  }

  if (room.phase === 'lobby' && room.code) {
    return (
      <LobbyScreen
        code={room.code}
        isHost={room.isHost}
        seats={room.seats}
        playerName={name}
        onNameChange={(n) => {
          setName(n);
          saveName(n);
          room.rename(n);
        }}
        onStart={() => room.startGame()}
        onLeave={leave}
        error={room.error}
      />
    );
  }

  const forcedAd =
    room.lastWatchAd && room.seat != null && room.lastWatchAd.seat === room.seat
      ? {
          key: room.lastWatchAd.key,
          title:
            room.lastWatchAd.reason === 'cheat_caught'
              ? 'Hile yakalandı — reklam'
              : 'Yanlış ihbar — reklam',
          subtitle:
            room.lastWatchAd.reason === 'cheat_caught'
              ? 'Cebindeki taşlar istakaya döndü.'
              : 'Boş ihbar cezası.',
          seconds: room.lastWatchAd.seconds,
        }
      : null;

  // Playing — host: canon henüz dağılmadan GameScreen boş players ile çökmesin
  if (room.isHost) {
    if (canon.phase !== 'playing' || canon.players.length < 4) {
      return (
        <div className="menu">
          <p className="menu__hint">Masa kuruluyor…</p>
        </div>
      );
    }
    const view = rotateToLocal(canon, 0);
    return (
      <GameScreen
        state={view}
        onChange={(update) => {
          setCanon((prev) => {
            const base = rotateToLocal(prev, 0);
            const nextLocal =
              typeof update === 'function' ? update(base) : update;
            // host seat 0 — write back
            const next: GameState = {
              ...nextLocal,
              players: nextLocal.players.map((p, i) => ({
                ...p,
                id: i,
                name: prev.players[i]?.name ?? p.name,
                isHuman: prev.players[i]?.isHuman ?? p.isHuman,
                persona: prev.players[i]?.persona ?? p.persona,
              })),
            };
            pushViews(next, secondsLeft);
            return next;
          });
        }}
        onNextRound={() => {
          setCanon((prev) => {
            const roster = rosterRef.current?.map((r) => ({
              name: r.name,
              isHuman: r.isHuman,
      avatar: r.avatar ?? null,
            }));
            const next = startNewGame(prev, { keepScores: true, roster });
            pushViews(next, turnSeconds);
            setSecondsLeft(turnSeconds);
            return next;
          });
        }}
        onNewGame={() => {
          setCanon((prev) => {
            const roster = rosterRef.current?.map((r) => ({
              name: r.name,
              isHuman: r.isHuman,
      avatar: r.avatar ?? null,
            }));
            const next = startNewGame(prev, { roster });
            pushViews(next, turnSeconds);
            setSecondsLeft(turnSeconds);
            return next;
          });
        }}
        onMenu={leave}
        secondsLeft={hostLocalTurn ? secondsLeft : turnSeconds}
        turnSeconds={turnSeconds}
        tipsEnabled={tipsEnabled}
        onReactEmoji={(emoji) => room.sendReaction(emoji)}
        externalReaction={mappedReaction}
        onThrowNet={onThrowNet}
        externalThrow={mappedThrow}
        onDrinkNet={onDrinkNet}
        externalDrink={mappedDrink}
        onDrinkBonus={onHostDrinkBonus}
        chatMessages={room.chatMessages.map((m) => ({
          id: m.id,
          name: m.name,
          text: m.text,
          at: m.at,
          self: m.from === room.playerId,
        }))}
        onChatSend={(text) => room.sendChat(text)}
        onReportCheatNet={(targetSeat) => {
          setCanon((prev) => {
            const result = reportCheat(prev, 0, targetSeat);
            pushViews(result.state, secondsLeft);
            room.sendWatchAd(
              result.adForPlayerId,
              result.caught ? 'cheat_caught' : 'false_report',
              3,
            );
            return result.state;
          });
        }}
        forcedAd={forcedAd}
      />
    );
  }

  if (!guestView) {
    return (
      <div className="menu">
        <p className="menu__hint">Masa kuruluyor…</p>
      </div>
    );
  }

  return (
    <GameScreen
      state={guestView}
      onChange={(update) => {
        // Yerel seçim / dizilim
        setGuestView((prev) => {
          if (!prev) return prev;
          return typeof update === 'function' ? update(prev) : update;
        });
      }}
      netSend={(action) => room.sendAction(action)}
      onNextRound={() => room.sendAction({ kind: 'nextRound' })}
      onNewGame={() => room.sendAction({ kind: 'newGame' })}
      onMenu={leave}
      secondsLeft={
        guestView.currentPlayer === 0
          ? (room.secondsLeft ?? secondsLeft)
          : turnSeconds
      }
      turnSeconds={turnSeconds}
      tipsEnabled={tipsEnabled}
      onReactEmoji={(emoji) => room.sendReaction(emoji)}
      externalReaction={mappedReaction}
      onThrowNet={onThrowNet}
      externalThrow={mappedThrow}
      onDrinkNet={onDrinkNet}
      externalDrink={mappedDrink}
      chatMessages={room.chatMessages.map((m) => ({
        id: m.id,
        name: m.name,
        text: m.text,
        at: m.at,
        self: m.from === room.playerId,
      }))}
      onChatSend={(text) => room.sendChat(text)}
      onReportCheatNet={(targetSeat) =>
        room.sendAction({ kind: 'reportCheat', targetSeat })
      }
      forcedAd={forcedAd}
    />
  );
}
