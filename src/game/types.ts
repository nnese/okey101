import type { AvatarConfig } from '../avatar/avatar';

export type TileColor = 'yellow' | 'blue' | 'black' | 'red';

export interface Tile {
  id: string;
  color: TileColor | 'joker';
  number: number; // 1-13, 0 for joker
  isJoker: boolean;
}

export type Meld = Tile[];

export type PersonaId = 'human' | 'tactician' | 'gambler' | 'patient';

export interface Persona {
  id: PersonaId;
  title: string;
  blurb: string;
  accent: string;
}

export interface PlayerState {
  id: number;
  name: string;
  isHuman: boolean;
  persona: Persona;
  /** Oyuncunun kendi tasarladığı karakter (yoksa hazır karakter) */
  avatar?: AvatarConfig | null;
  hand: Tile[];
  hasOpened: boolean;
  board: Meld[];
  score: number;
  /** Cebe atılan (gizlenen) taşlar — istakada görünmez. */
  pocket: Tile[];
  /** İstaka düzeni (diğerleri kapalı taş olarak görür). */
  rackSlots: (string | null)[];
}

export type Phase =
  | 'menu'
  | 'dealing'
  | 'playing'
  | 'discard'
  | 'roundEnd'
  | 'gameOver';

export interface GameState {
  phase: Phase;
  players: PlayerState[];
  stock: Tile[];
  discard: Tile[];
  indicator: Tile | null;
  okey: { color: TileColor; number: number } | null;
  currentPlayer: number;
  dealer: number;
  message: string;
  selectedIds: string[];
  /** 2×15 istaka slotları (üst/alt aynı); string = taş id, null = boş. */
  rackSlots: (string | null)[];
  round: number;
  targetScore: number;
  winnerId: number | null;
  lastAction: string;
  drewThisTurn: boolean;
  /** Tur bitince herkesin kalan eli (gösterim). */
  revealedHands: { playerId: number; tiles: Tile[]; penalty: number }[] | null;
  /**
   * Bu elde cep hilesi yapacak AI (null = bu elde kimse hile yapmaz).
   * Her elde değil; dağıtımda düşük şansla seçilir.
   */
  aiPocketCheaterId: number | null;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export type TurnSeconds = 15 | 30 | 45;
