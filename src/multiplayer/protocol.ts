import type { AvatarConfig } from '../avatar/avatar';
import type { GameState } from '../game/types';

export interface LobbySeat {
  id: string;
  name: string;
  isHost: boolean;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  seat: number | null;
  isHost: boolean;
}

export interface RosterEntry {
  seat: number;
  playerId: string | null;
  name: string;
  isHuman: boolean;
  avatar?: AvatarConfig | null;
}

export type PeerAction =
  | { kind: 'drawStock'; slotIndex?: number }
  | { kind: 'drawDiscard' }
  | { kind: 'discard'; tileId: string }
  | { kind: 'toggleSelect'; tileId: string }
  | { kind: 'open' }
  | { kind: 'attach'; tileId: string; ownerId: number; meldIndex: number }
  | { kind: 'attachSelected'; ownerId: number; meldIndex: number }
  | { kind: 'takeOkey'; ownerId: number; meldIndex: number; replaceTileId: string }
  | { kind: 'reorder'; from: number; to: number }
  | { kind: 'sortPairs' }
  | { kind: 'sortRuns' }
  | { kind: 'autoSort' }
  | { kind: 'syncRack'; rackSlots: (string | null)[]; selectedIds: string[] }
  | { kind: 'pocket'; tileIds: string[] }
  | { kind: 'unpocket'; tileIds?: string[] }
  | { kind: 'unpocketTo'; tileId: string; slotIndex: number }
  | { kind: 'attachPocket'; tileId: string; ownerId: number; meldIndex: number }
  | { kind: 'reportCheat'; targetSeat: number }
  | { kind: 'nextRound' }
  | { kind: 'newGame' };

export type ClientToServer =
  | { type: 'create'; name: string; avatar?: AvatarConfig }
  | { type: 'join'; code: string; name: string; avatar?: AvatarConfig }
  | { type: 'rename'; name: string }
  | { type: 'start' }
  | { type: 'host_state'; to?: string; state?: GameState; views?: Record<string, GameState>; secondsLeft?: number }
  | { type: 'action'; action: PeerAction }
  | { type: 'reaction'; emoji: string }
  | { type: 'throw'; itemId: string; toSeat: number }
  | { type: 'drink'; drinkId: string; toSeat: number }
  | { type: 'chat'; text: string }
  | {
      type: 'watch_ad';
      seat: number;
      reason: 'cheat_caught' | 'false_report';
      seconds?: number;
    }
  | { type: 'ping' };

export type ServerToClient =
  | { type: 'welcome'; playerId: string; code: string; isHost: boolean; seat: number }
  | { type: 'lobby'; code: string; hostId: string; started: boolean; seats: (LobbySeat | null)[]; players: LobbyPlayer[] }
  | { type: 'game_start'; roster: RosterEntry[]; yourSeat: number; yourPlayerId: string; hostId: string }
  | { type: 'you_are_host' }
  | { type: 'state'; state: GameState; secondsLeft?: number }
  | { type: 'peer_action'; from: string; seat: number; action: PeerAction }
  | { type: 'reaction'; from: string; seat: number; emoji: string }
  | { type: 'throw'; fromSeat: number; toSeat: number; itemId: string }
  | { type: 'drink'; fromSeat: number; toSeat: number; drinkId: string }
  | {
      type: 'chat';
      from: string;
      seat: number;
      name: string;
      text: string;
      at: number;
    }
  | {
      type: 'watch_ad';
      seat: number;
      reason: 'cheat_caught' | 'false_report';
      seconds: number;
    }
  | { type: 'error'; message: string }
  | { type: 'pong' };
