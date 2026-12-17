import { useCallback, useEffect, useRef, useState } from 'react';
import { loadAvatar } from '../avatar/avatar';
import type { GameState } from '../game/types';
import type {
  ClientToServer,
  LobbyPlayer,
  LobbySeat,
  PeerAction,
  RosterEntry,
  ServerToClient,
} from './protocol';
import { getWsUrl } from './wsUrl';

export type RoomPhase = 'idle' | 'connecting' | 'lobby' | 'playing' | 'error';

export interface RoomSession {
  phase: RoomPhase;
  error: string | null;
  playerId: string | null;
  code: string | null;
  isHost: boolean;
  seat: number | null;
  seats: (LobbySeat | null)[];
  players: LobbyPlayer[];
  roster: RosterEntry[] | null;
  hostId: string | null;
  remoteState: GameState | null;
  secondsLeft: number | null;
  lastReaction: { seat: number; emoji: string; key: number } | null;
  lastThrow: { fromSeat: number; toSeat: number; itemId: string; key: number } | null;
  sendThrow: (itemId: string, toSeat: number) => void;
  lastDrink: { fromSeat: number; toSeat: number; drinkId: string; key: number } | null;
  sendDrink: (drinkId: string, toSeat: number) => void;
  chatMessages: {
    id: string;
    from: string;
    seat: number;
    name: string;
    text: string;
    at: number;
  }[];
  connect: () => void;
  createRoom: (name: string) => void;
  joinRoom: (code: string, name: string) => void;
  rename: (name: string) => void;
  startGame: () => void;
  sendAction: (action: PeerAction) => void;
  broadcastStates: (
    views: Record<string, GameState>,
    secondsLeft?: number,
  ) => void;
  sendReaction: (emoji: string) => void;
  sendChat: (text: string) => void;
  sendWatchAd: (
    seat: number,
    reason: 'cheat_caught' | 'false_report',
    seconds?: number,
  ) => void;
  lastWatchAd: {
    seat: number;
    reason: 'cheat_caught' | 'false_report';
    seconds: number;
    key: number;
  } | null;
  disconnect: () => void;
  clearError: () => void;
}

export function useRoomSocket(): RoomSession {
  const wsRef = useRef<WebSocket | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const intentionalClose = useRef(false);
  const [phase, setPhase] = useState<RoomPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [seat, setSeat] = useState<number | null>(null);
  const [seats, setSeats] = useState<(LobbySeat | null)[]>([
    null,
    null,
    null,
    null,
  ]);
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [roster, setRoster] = useState<RosterEntry[] | null>(null);
  const [hostId, setHostId] = useState<string | null>(null);
  const [remoteState, setRemoteState] = useState<GameState | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [lastReaction, setLastReaction] = useState<{
    seat: number;
    emoji: string;
    key: number;
  } | null>(null);
  const reactionKey = useRef(0);
  const [lastThrow, setLastThrow] = useState<{
    fromSeat: number;
    toSeat: number;
    itemId: string;
    key: number;
  } | null>(null);
  const throwKey = useRef(0);
  const [lastDrink, setLastDrink] = useState<{
    fromSeat: number;
    toSeat: number;
    drinkId: string;
    key: number;
  } | null>(null);
  const drinkKey = useRef(0);
  const watchAdKey = useRef(0);
  const [lastWatchAd, setLastWatchAd] = useState<{
    seat: number;
    reason: 'cheat_caught' | 'false_report';
    seconds: number;
    key: number;
  } | null>(null);
  const [chatMessages, setChatMessages] = useState<
    {
      id: string;
      from: string;
      seat: number;
      name: string;
      text: string;
      at: number;
    }[]
  >([]);

  playerIdRef.current = playerId;

  const send = useCallback((msg: ClientToServer) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const ensureSocket = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState <= 1) {
      return wsRef.current;
    }
    setPhase('connecting');
    setError(null);
    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(String(ev.data)) as ServerToClient;
        switch (data.type) {
          case 'welcome':
            setPlayerId(data.playerId);
            playerIdRef.current = data.playerId;
            setCode(data.code);
            setIsHost(data.isHost);
            setSeat(data.seat);
            setPhase('lobby');
            setError(null);
            break;
          case 'lobby':
            setCode(data.code);
            setHostId(data.hostId);
            setSeats(data.seats);
            setPlayers(data.players);
            if (playerIdRef.current) {
              setIsHost(data.hostId === playerIdRef.current);
            }
            break;
          case 'game_start':
            setRoster(data.roster);
            setSeat(data.yourSeat);
            setPlayerId(data.yourPlayerId);
            playerIdRef.current = data.yourPlayerId;
            setHostId(data.hostId);
            setIsHost(data.hostId === data.yourPlayerId);
            setPhase('playing');
            break;
          case 'you_are_host':
            setIsHost(true);
            break;
          case 'state':
            setRemoteState(data.state);
            if (typeof data.secondsLeft === 'number') {
              setSecondsLeft(data.secondsLeft);
            }
            setPhase('playing');
            break;
          case 'peer_action':
            window.dispatchEvent(
              new CustomEvent('okey-peer-action', { detail: data }),
            );
            break;
          case 'reaction':
            reactionKey.current += 1;
            setLastReaction({
              seat: data.seat,
              emoji: data.emoji,
              key: reactionKey.current,
            });
            break;
          case 'throw':
            throwKey.current += 1;
            setLastThrow({
              fromSeat: data.fromSeat,
              toSeat: data.toSeat,
              itemId: data.itemId,
              key: throwKey.current,
            });
            break;
          case 'drink':
            drinkKey.current += 1;
            setLastDrink({
              fromSeat: data.fromSeat,
              toSeat: data.toSeat,
              drinkId: data.drinkId,
              key: drinkKey.current,
            });
            break;
          case 'chat':
            setChatMessages((prev) =>
              [
                ...prev,
                {
                  id: `${data.at}-${data.from}`,
                  from: data.from,
                  seat: data.seat,
                  name: data.name,
                  text: data.text,
                  at: data.at,
                },
              ].slice(-80),
            );
            break;
          case 'watch_ad':
            watchAdKey.current += 1;
            setLastWatchAd({
              seat: data.seat,
              reason: data.reason,
              seconds: data.seconds ?? 3,
              key: watchAdKey.current,
            });
            break;
          case 'error':
            setError(data.message);
            break;
          default:
            break;
        }
      } catch {
        /* ignore */
      }
    };

    ws.onerror = () => {
      setError(
        'Sunucuya bağlanılamadı. Terminalde npm run server çalıştırın.',
      );
      setPhase('error');
    };

    ws.onclose = () => {
      wsRef.current = null;
      if (intentionalClose.current) {
        intentionalClose.current = false;
        return;
      }
      setPhase((p) => (p === 'playing' || p === 'lobby' ? 'error' : 'idle'));
      setError((e) => e ?? 'Bağlantı kesildi.');
    };

    return ws;
  }, []);

  const whenOpen = useCallback(
    (fn: (ws: WebSocket) => void) => {
      const ws = ensureSocket();
      if (ws.readyState === WebSocket.OPEN) {
        fn(ws);
        return;
      }
      const onOpen = () => {
        ws.removeEventListener('open', onOpen);
        fn(ws);
      };
      ws.addEventListener('open', onOpen);
    },
    [ensureSocket],
  );

  const createRoom = useCallback(
    (name: string) => {
      whenOpen((ws) =>
        ws.send(JSON.stringify({ type: 'create', name, avatar: loadAvatar() })),
      );
    },
    [whenOpen],
  );

  const joinRoom = useCallback(
    (roomCode: string, name: string) => {
      whenOpen((ws) =>
        ws.send(
          JSON.stringify({
            type: 'join',
            code: roomCode.toUpperCase(),
            name,
            avatar: loadAvatar(),
          }),
        ),
      );
    },
    [whenOpen],
  );

  const rename = useCallback(
    (name: string) => send({ type: 'rename', name }),
    [send],
  );

  const startGame = useCallback(() => send({ type: 'start' }), [send]);

  const sendAction = useCallback(
    (action: PeerAction) => send({ type: 'action', action }),
    [send],
  );

  const broadcastStates = useCallback(
    (views: Record<string, GameState>, secondsLeftArg?: number) => {
      send({
        type: 'host_state',
        views,
        secondsLeft: secondsLeftArg,
      });
    },
    [send],
  );

  const sendReaction = useCallback(
    (emoji: string) => send({ type: 'reaction', emoji }),
    [send],
  );

  const sendThrow = useCallback(
    (itemId: string, toSeat: number) => send({ type: 'throw', itemId, toSeat }),
    [send],
  );

  const sendDrink = useCallback(
    (drinkId: string, toSeat: number) => send({ type: 'drink', drinkId, toSeat }),
    [send],
  );

  const sendChat = useCallback(
    (text: string) => send({ type: 'chat', text }),
    [send],
  );

  const sendWatchAd = useCallback(
    (
      seat: number,
      reason: 'cheat_caught' | 'false_report',
      seconds = 3,
    ) => send({ type: 'watch_ad', seat, reason, seconds }),
    [send],
  );

  const disconnect = useCallback(() => {
    intentionalClose.current = true;
    wsRef.current?.close();
    wsRef.current = null;
    setPhase('idle');
    setPlayerId(null);
    playerIdRef.current = null;
    setCode(null);
    setRoster(null);
    setRemoteState(null);
    setError(null);
    setSeats([null, null, null, null]);
    setPlayers([]);
    setChatMessages([]);
  }, []);

  useEffect(() => () => wsRef.current?.close(), []);

  return {
    phase,
    error,
    playerId,
    code,
    isHost,
    seat,
    seats,
    players,
    roster,
    hostId,
    remoteState,
    secondsLeft,
    lastReaction,
    lastThrow,
    sendThrow,
    lastDrink,
    sendDrink,
    chatMessages,
    connect: () => {
      ensureSocket();
    },
    createRoom,
    joinRoom,
    rename,
    startGame,
    sendAction,
    broadcastStates,
    sendReaction,
    sendChat,
    sendWatchAd,
    lastWatchAd,
    disconnect,
    clearError: () => setError(null),
  };
}
