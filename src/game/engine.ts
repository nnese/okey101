import {
  aiChooseDiscard,
  aiPickPocketTiles,
  aiShouldTakeDiscard,
  aiTryOpen,
} from './ai';
import {
  canOpen,
  canTakeDiscardTile,
  findBestMelds,
  findOkeyReplacements,
  handPenalty,
  meldHasWildOkey,
  nextOkeyFromIndicator,
  normalizeMeld,
  tryAttachTile,
  tryTakeOkeyFromMeld,
} from './melds';
import {
  addIdToSlots,
  emptyRack,
  handFromSlots,
  moveRackSlot,
  packGroupsToRack,
  packHandToRack,
  placeIdInSlot,
  removeIdFromSlots,
} from './rackSlots';
import { groupByPairs, groupByRuns } from './sortHand';
import type { AvatarConfig } from '../avatar/avatar';
import type { Difficulty, GameState, Persona, PlayerState, Tile } from './types';
import { createDeck, shuffle, sortTiles } from './tiles';

const ISLEK_PENALTY = 101;
/** Tur sonunda eli açmamış oyuncunun sabit cezası (cep/istaka fark etmez). */
const NOT_OPENED_PENALTY = 202;

const PLAYER_ROSTER: { name: string; persona: Persona }[] = [
  {
    name: 'Sen',
    persona: {
      id: 'human',
      title: 'Masacı',
      blurb: 'Senin sıran',
      accent: '#d4a84b',
    },
  },
  {
    name: 'Ayşe',
    persona: {
      id: 'tactician',
      title: 'Stratejist',
      blurb: 'Soğukkanlı hesap',
      accent: '#5dade2',
    },
  },
  {
    name: 'Mehmet',
    persona: {
      id: 'gambler',
      title: 'Kumarbozan',
      blurb: 'Risk sever',
      accent: '#e0744a',
    },
  },
  {
    name: 'Zeynep',
    persona: {
      id: 'patient',
      title: 'Sabırlı',
      blurb: 'Uzun oyun',
      accent: '#7dcea0',
    },
  },
];

export function createInitialState(): GameState {
  return {
    phase: 'menu',
    players: [],
    stock: [],
    discard: [],
    indicator: null,
    okey: null,
    currentPlayer: 0,
    dealer: 0,
    message: 'Okey 101’e hoş geldin!',
    selectedIds: [],
    rackSlots: emptyRack(),
    round: 1,
    targetScore: 505,
    winnerId: null,
    lastAction: '',
    drewThisTurn: false,
    revealedHands: null,
    aiPocketCheaterId: null,
  };
}

/** Bu elde AI cep hilesi yapacak mı? (~%28; tek AI). */
function pickAiPocketCheater(players: PlayerState[]): number | null {
  if (Math.random() >= 0.28) return null;
  const ais = players.filter((p) => !p.isHuman).map((p) => p.id);
  if (ais.length === 0) return null;
  return ais[Math.floor(Math.random() * ais.length)];
}

export interface SeatRosterEntry {
  name: string;
  isHuman: boolean;
  avatar?: AvatarConfig | null;
}

function makePlayers(
  prevScores?: number[],
  roster?: SeatRosterEntry[],
): PlayerState[] {
  return PLAYER_ROSTER.map((entry, id) => {
    const custom = roster?.[id];
    return {
      id,
      name: custom?.name ?? entry.name,
      isHuman: custom ? custom.isHuman : id === 0,
      persona: entry.persona,
      avatar: custom?.avatar ?? null,
      hand: [],
      hasOpened: false,
      board: [],
      score: prevScores?.[id] ?? 0,
      pocket: [],
      rackSlots: emptyRack(),
    };
  });
}

/** Yakalanmadan cepte kalan taşlar ceza puanına girmez (açanlar için). */
export function scoringHand(p: PlayerState): Tile[] {
  return p.hand;
}

function roundPenalty(p: PlayerState, okey: GameState['okey']): number {
  if (!p.hasOpened) return NOT_OPENED_PENALTY;
  return handPenalty(scoringHand(p), okey);
}

function syncPlayer0Rack(
  state: GameState,
  rackSlots: (string | null)[],
  hand?: Tile[],
): GameState {
  const players = state.players.map((p, i) =>
    i === 0
      ? {
          ...p,
          hand: hand ?? p.hand,
          rackSlots,
        }
      : p,
  );
  return { ...state, players, rackSlots };
}

export function startNewGame(
  prev: GameState,
  opts?: {
    keepScores?: boolean;
    dealer?: number;
    roster?: SeatRosterEntry[];
  },
): GameState {
  const dealer = opts?.dealer ?? (opts?.keepScores ? (prev.dealer + 1) % 4 : 0);
  const deck = shuffle(createDeck());

  let indicator = deck.pop()!;
  if (indicator.isJoker) {
    deck.unshift(indicator);
    indicator = deck.pop()!;
  }
  const okey = nextOkeyFromIndicator(indicator);

  const players = makePlayers(
    opts?.keepScores ? prev.players.map((p) => p.score) : undefined,
    opts?.roster,
  );

  for (let r = 0; r < 21; r++) {
    for (let p = 0; p < 4; p++) {
      players[p].hand.push(deck.pop()!);
    }
  }
  players[dealer].hand.push(deck.pop()!);
  for (const p of players) {
    p.hand = sortTiles(p.hand);
    p.pocket = [];
    p.rackSlots = packHandToRack(p.hand);
  }

  const dealerStartsWithExtra = true;

  return {
    ...createInitialState(),
    phase: 'playing',
    players,
    stock: deck,
    discard: [],
    indicator,
    okey,
    currentPlayer: dealer,
    dealer,
    message:
      dealer === 0
        ? 'Sen başlıyorsun — bir taş at.'
        : `${players[dealer].name} başlıyor…`,
    selectedIds: [],
    rackSlots: players[0].rackSlots,
    round: opts?.keepScores ? prev.round + 1 : 1,
    targetScore: prev.targetScore || 505,
    winnerId: null,
    lastAction: `Okey: ${okey.color} ${okey.number}`,
    // Dealer already has drawn (extra tile)
    drewThisTurn: dealerStartsWithExtra,
    aiPocketCheaterId: pickAiPocketCheater(players),
  };
}

export function toggleSelect(state: GameState, tileId: string): GameState {
  // Sıra sende olmasa da istakada seçip düzenleyebilirsin
  if (state.phase !== 'playing') return state;
  const selected = state.selectedIds.includes(tileId)
    ? state.selectedIds.filter((id) => id !== tileId)
    : [...state.selectedIds, tileId];
  return { ...state, selectedIds: selected };
}

export function clearSelection(state: GameState): GameState {
  return { ...state, selectedIds: [] };
}

function needsDraw(state: GameState): boolean {
  return !state.drewThisTurn;
}

export function drawFromStock(
  state: GameState,
  slotIndex?: number,
): GameState {
  if (state.phase !== 'playing' || state.currentPlayer !== 0) return state;
  if (!needsDraw(state)) {
    return { ...state, message: 'Önce bir taş atmalısın.' };
  }
  if (state.stock.length === 0) return endRoundDead(state);

  const tile = state.stock[state.stock.length - 1];
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: [...p.hand, tile] } : p,
  );
  const rackSlots =
    slotIndex === undefined
      ? addIdToSlots(state.rackSlots, tile.id)
      : placeIdInSlot(state.rackSlots, tile.id, slotIndex);

  return {
    ...state,
    stock: state.stock.slice(0, -1),
    players,
    rackSlots,
    drewThisTurn: true,
    message: 'Taş çektin — ortaya sürükleyerek at.',
  };
}

/** Yerden alınan taşla otomatik açılış / ek per. */
function autoOpenWithDiscardTile(
  state: GameState,
  playerId: number,
  takenTileId: string,
): GameState {
  const player = state.players[playerId];
  if (!player) return state;
  const alreadyOpen = player.hasOpened;
  const threshold = alreadyOpen ? 1 : 101;
  const result = canOpen(player.hand, state.okey, threshold);
  if (!result) return state;
  if (!result.melds.some((m) => m.some((t) => t.id === takenTileId))) {
    return state;
  }

  const usedIds = new Set(result.melds.flat().map((t) => t.id));
  let rackSlots =
    playerId === 0
      ? state.rackSlots
      : player.rackSlots ?? packHandToRack(player.hand);
  for (const id of usedIds) {
    rackSlots = removeIdFromSlots(rackSlots, id);
  }

  const players = state.players.map((p) => {
    if (p.id !== playerId) return p;
    return {
      ...p,
      hasOpened: true,
      board: [
        ...p.board,
        ...result.melds.map((m) => normalizeMeld(m, state.okey)),
      ],
      hand: p.hand.filter((t) => !usedIds.has(t.id)),
      rackSlots,
    };
  });

  const next: GameState = {
    ...state,
    players,
    selectedIds: playerId === 0 ? [] : state.selectedIds,
    message: alreadyOpen
      ? `Yerden aldın — ek per otomatik açıldı! +${result.points}`
      : `Yerden aldın — otomatik açıldın! ${result.points} puan.`,
    lastAction: `discard-auto-open:${playerId}`,
  };
  if (playerId === 0) next.rackSlots = rackSlots;

  if (
    next.players[playerId].hasOpened &&
    handEmptyNoPocket(next.players[playerId])
  ) {
    return finishRound(next, playerId);
  }
  return next;
}

export function drawFromDiscard(
  state: GameState,
  slotIndex?: number,
): GameState {
  if (state.phase !== 'playing' || state.currentPlayer !== 0) return state;
  if (!needsDraw(state)) {
    return { ...state, message: 'Bu turda zaten taş aldın.' };
  }
  if (state.discard.length === 0) {
    return { ...state, message: 'Yerde taş yok.' };
  }

  const tile = state.discard[state.discard.length - 1];
  const me = state.players[0];
  if (!canTakeDiscardTile(me.hand, me.hasOpened, tile, state.okey)) {
    return {
      ...state,
      message: me.hasOpened
        ? 'Yerden almak için o taşla geçerli per indirebilmelisin.'
        : 'Yerden almak için o taşla 101 açabilmelisin.',
    };
  }

  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: [...p.hand, tile] } : p,
  );
  const rackSlots =
    slotIndex === undefined
      ? addIdToSlots(state.rackSlots, tile.id)
      : placeIdInSlot(state.rackSlots, tile.id, slotIndex);

  let next: GameState = {
    ...state,
    discard: state.discard.slice(0, -1),
    players,
    rackSlots,
    drewThisTurn: true,
    message: 'Yerden alındı…',
  };
  // Yerden alınca açılış/per otomatik
  next = autoOpenWithDiscardTile(next, 0, tile.id);
  return next;
}

/** Yerden alma serbest mi? (UI + AI) */
export function humanCanTakeDiscard(state: GameState): boolean {
  if (!humanNeedsDraw(state)) return false;
  const top = state.discard[state.discard.length - 1];
  const me = state.players[0];
  if (!top || !me) return false;
  return canTakeDiscardTile(me.hand, me.hasOpened, top, state.okey);
}

export function discardTile(state: GameState, tileId: string): GameState {
  if (state.phase !== 'playing' || state.currentPlayer !== 0) return state;
  if (needsDraw(state)) {
    return { ...state, message: 'Önce desteden veya yerden taş al.' };
  }

  const tile = state.players[0].hand.find((t) => t.id === tileId);
  if (!tile) return state;

  const islek = isIsleTile(state, tile);
  const players = state.players.map((p, i) => {
    if (i !== 0) return p;
    return {
      ...p,
      hand: p.hand.filter((t) => t.id !== tileId),
      score: p.score + (islek ? ISLEK_PENALTY : 0),
    };
  });

  let next: GameState = {
    ...state,
    players,
    discard: [...state.discard, tile],
    selectedIds: [],
    rackSlots: removeIdFromSlots(state.rackSlots, tileId),
    message: islek
      ? `İşlek taş attın! +${ISLEK_PENALTY} ceza.`
      : `${tile.isJoker ? '★' : tile.number} attın.`,
  };

  if (next.players[0].hasOpened && handEmptyNoPocket(next.players[0])) {
    return finishRound(next, 0);
  }

  return advanceTurn(next);
}

export function openWithSelection(state: GameState): GameState {
  if (state.currentPlayer !== 0) return state;
  if (needsDraw(state)) {
    return { ...state, message: 'Önce taş çek, sonra aç / per indir.' };
  }

  const player = state.players[0];
  const alreadyOpen = player.hasOpened;
  // İlk açılış 101; sonra ek per için eşik yok
  const threshold = alreadyOpen ? 1 : 101;

  const fromHand = canOpen(player.hand, state.okey, threshold);
  const selected = player.hand.filter((t) => state.selectedIds.includes(t.id));
  const fromSelected =
    selected.length >= 3 ? canOpen(selected, state.okey, threshold) : null;

  // Ek per: seçili taşlar varsa yalnız onları aç (işlek taşla yeni per)
  let result = fromSelected;
  if (!result && selected.length === 0) {
    result = fromHand;
  }

  if (!result) {
    const current =
      fromHand?.points ?? findBestMelds(player.hand, state.okey).points;
    if (alreadyOpen && selected.length > 0 && selected.length < 3) {
      return {
        ...state,
        message: 'Kendi eline ek per için en az 3 taş seç, sonra Per Aç.',
      };
    }
    if (alreadyOpen && selected.length >= 3 && !fromSelected) {
      return {
        ...state,
        message: 'Seçili taşlar geçerli per değil. Seri veya grup seç.',
      };
    }
    return {
      ...state,
      message: alreadyOpen
        ? 'Açılacak geçerli per yok. Taşları seçip Per Aç, veya işle.'
        : `Açılış için en az 101 puan gerekli. (Şu an: ${current})`,
    };
  }

  const usedIds = new Set(result.melds.flat().map((t) => t.id));
  const players = state.players.map((p, i) => {
    if (i !== 0) return p;
    return {
      ...p,
      hasOpened: true,
      board: [
        ...p.board,
        ...result.melds.map((m) => normalizeMeld(m, state.okey)),
      ],
      hand: p.hand.filter((t) => !usedIds.has(t.id)),
    };
  });

  const next: GameState = {
    ...state,
    players,
    selectedIds: [],
    rackSlots: [...usedIds].reduce(
      (slots, id) => removeIdFromSlots(slots, id),
      state.rackSlots,
    ),
    message: alreadyOpen
      ? `Ek per açıldı! +${result.points} puan.`
      : `Açıldın! ${result.points} puan.`,
  };

  if (handEmptyNoPocket(next.players[0])) {
    return finishRound(next, 0);
  }
  return next;
}

export function autoSortHand(state: GameState): GameState {
  if (!state.players[0]) return state;
  const best = findBestMelds(state.players[0].hand, state.okey);
  const groups = [...best.melds, ...groupByRuns(best.leftover)];
  const ordered = groups.flat();
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: ordered } : p,
  );
  return {
    ...state,
    players,
    rackSlots: packGroupsToRack(groups),
    message: `Akıllı dizildi — tahmini per: ${best.points} puan`,
  };
}

export function sortHandPairs(state: GameState): GameState {
  if (!state.players[0]) return state;
  const groups = groupByPairs(state.players[0].hand);
  const ordered = groups.flat();
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: ordered } : p,
  );
  return {
    ...state,
    players,
    rackSlots: packGroupsToRack(groups),
    message: 'Çiftlere göre dizildi.',
  };
}

export function sortHandRuns(state: GameState): GameState {
  if (!state.players[0]) return state;
  const groups = groupByRuns(state.players[0].hand);
  const ordered = groups.flat();
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: ordered } : p,
  );
  return {
    ...state,
    players,
    rackSlots: packGroupsToRack(groups),
    message: 'Serilere göre dizildi.',
  };
}

/** İstaka slotları arasında taşı (üst/alt/kenar). */
export function reorderHand(
  state: GameState,
  fromSlot: number,
  toSlot: number,
): GameState {
  if (!state.players[0]) return state;
  const rackSlots = moveRackSlot(state.rackSlots, fromSlot, toSlot);
  const hand = handFromSlots(state.players[0].hand, rackSlots);
  return syncPlayer0Rack(state, rackSlots, hand);
}

function snapshotHands(state: GameState) {
  return state.players.map((p) => {
    const tiles = scoringHand(p);
    return {
      playerId: p.id,
      tiles,
      penalty: roundPenalty(p, state.okey),
    };
  });
}

function finishRound(state: GameState, winnerIndex: number): GameState {
  const revealedHands = snapshotHands(state);
  const players = state.players.map((p, i) => {
    if (i === winnerIndex) return { ...p, hand: [], pocket: [], rackSlots: emptyRack() };
    const pen = roundPenalty(p, state.okey);
    return { ...p, score: p.score + pen, pocket: [] };
  });

  const busted = players.some((p) => p.score >= state.targetScore);
  if (busted) {
    const winner = [...players].sort((a, b) => a.score - b.score)[0];
    return {
      ...state,
      players,
      phase: 'gameOver',
      winnerId: winner.id,
      message: `Tebrikler! ${winner.name} kazandı.`,
      drewThisTurn: false,
      revealedHands,
    };
  }

  return {
    ...state,
    players,
    phase: 'roundEnd',
    winnerId: winnerIndex,
    message: `${players[winnerIndex].name} eli bitirdi!`,
    drewThisTurn: false,
    revealedHands,
  };
}

function endRoundDead(state: GameState): GameState {
  const revealedHands = snapshotHands(state);
  const penalties = state.players.map((p) => roundPenalty(p, state.okey));
  const min = Math.min(...penalties);
  const winnerIndex = penalties.indexOf(min);
  const players = state.players.map((p, i) => ({
    ...p,
    score: p.score + penalties[i],
    pocket: [] as Tile[],
  }));

  if (players.some((p) => p.score >= state.targetScore)) {
    const winner = [...players].sort((a, b) => a.score - b.score)[0];
    return {
      ...state,
      players,
      phase: 'gameOver',
      winnerId: winner.id,
      message: `Tebrikler! ${winner.name} kazandı.`,
      drewThisTurn: false,
      revealedHands,
    };
  }

  return {
    ...state,
    players,
    phase: 'roundEnd',
    winnerId: winnerIndex,
    message: 'Deste bitti.',
    drewThisTurn: false,
    revealedHands,
  };
}

function advanceTurn(state: GameState): GameState {
  const nextPlayer = (state.currentPlayer + 1) % 4;
  return {
    ...state,
    currentPlayer: nextPlayer,
    selectedIds: [],
    drewThisTurn: false,
    message:
      nextPlayer === 0
        ? 'Sıra sende — yerden al veya deste çek.'
        : `${state.players[nextPlayer].name} düşünüyor…`,
  };
}

function playTurnForIndex(
  state: GameState,
  idx: number,
  difficulty: Difficulty,
  opts?: { autoMessage?: boolean },
): GameState {
  if (state.phase !== 'playing') return state;
  if (state.currentPlayer !== idx) return state;

  let s: GameState = { ...state };
  const auto = opts?.autoMessage ?? false;

  if (needsDraw(s)) {
    const topDiscard = s.discard[s.discard.length - 1];
    const pl = s.players[idx];
    const legalDiscard =
      !!topDiscard &&
      canTakeDiscardTile(pl.hand, pl.hasOpened, topDiscard, s.okey);
    const takeDiscard =
      legalDiscard && aiShouldTakeDiscard(s, idx, difficulty);
    if (takeDiscard && topDiscard) {
      const tile = topDiscard;
      s = {
        ...s,
        discard: s.discard.slice(0, -1),
        players: s.players.map((p, i) =>
          i === idx
            ? {
                ...p,
                hand: [...p.hand, tile],
                rackSlots:
                  idx === 0
                    ? addIdToSlots(s.rackSlots, tile.id)
                    : addIdToSlots(p.rackSlots ?? packHandToRack(p.hand), tile.id),
              }
            : p,
        ),
        rackSlots:
          idx === 0 ? addIdToSlots(s.rackSlots, tile.id) : s.rackSlots,
        drewThisTurn: true,
      };
      // Yerden alınca otomatik aç
      s = autoOpenWithDiscardTile(s, idx, tile.id);
    } else if (s.stock.length === 0) {
      return endRoundDead(s);
    } else {
      const tile = s.stock[s.stock.length - 1];
      s = {
        ...s,
        stock: s.stock.slice(0, -1),
        players: s.players.map((p, i) =>
          i === idx ? { ...p, hand: [...p.hand, tile] } : p,
        ),
        rackSlots:
          idx === 0 ? addIdToSlots(s.rackSlots, tile.id) : s.rackSlots,
        drewThisTurn: true,
      };
    }
  }

  const wasOpen = s.players[idx].hasOpened;
  const open = aiTryOpen(s, idx, difficulty);
  if (open) {
    const used = new Set(open.melds.flat().map((t) => t.id));
    s = {
      ...s,
      players: s.players.map((p, i) =>
        i === idx
          ? {
              ...p,
              hasOpened: true,
              board: [
                ...p.board,
                ...open.melds.map((m) => normalizeMeld(m, s.okey)),
              ],
              hand: p.hand.filter((t) => !used.has(t.id)),
            }
          : p,
      ),
      rackSlots:
        idx === 0
          ? [...used].reduce(
              (slots, id) => removeIdFromSlots(slots, id),
              s.rackSlots,
            )
          : s.rackSlots,
      message: auto
        ? wasOpen
          ? 'Süre doldu — otomatik per açıldı!'
          : 'Süre doldu — otomatik açıldın!'
        : wasOpen
          ? `${s.players[idx].name} ek per açtı!`
          : `${s.players[idx].name} açıldı!`,
    };
  }

  // Açtıktan sonra işleme + okey alma
  if (s.players[idx].hasOpened) {
    s = aiPlayBoardActions(s, idx);
  }

  if (handEmptyNoPocket(s.players[idx])) {
    if (s.players[idx].hasOpened) return finishRound(s, idx);
    return advanceTurn(s);
  }

  const tile = aiChooseDiscard(s, idx, difficulty);
  const islek = isIsleTile(s, tile);
  s = {
    ...s,
    players: s.players.map((p, i) =>
      i === idx
        ? {
            ...p,
            hand: p.hand.filter((t) => t.id !== tile.id),
            score: p.score + (islek ? ISLEK_PENALTY : 0),
          }
        : p,
    ),
    discard: [...s.discard, tile],
    selectedIds: [],
    rackSlots:
      idx === 0 ? removeIdFromSlots(s.rackSlots, tile.id) : s.rackSlots,
    message: auto
      ? islek
        ? `Süre doldu — işlek taş! +${ISLEK_PENALTY}`
        : `Süre doldu — otomatik ${tile.isJoker ? '★' : tile.number} atıldı.`
      : islek
        ? `${s.players[idx].name} işlek taş attı (+${ISLEK_PENALTY}).`
        : `${s.players[idx].name} taş attı.`,
  };

  if (s.players[idx].hasOpened && handEmptyNoPocket(s.players[idx])) {
    return finishRound(s, idx);
  }

  return advanceTurn(s);
}

function handEmptyNoPocket(p: PlayerState): boolean {
  return p.hand.length === 0 && (p.pocket?.length ?? 0) === 0;
}

/** Belirlenen AI, tur sonunda sessizce 1–2 taşı cebe atabilir. */
function maybeAiPocketAfterTurn(
  state: GameState,
  idx: number,
  difficulty: Difficulty,
): GameState {
  if (state.phase !== 'playing') return state;
  if (state.aiPocketCheaterId !== idx) return state;
  const player = state.players[idx];
  if (!player || player.isHuman) return state;
  if ((player.pocket?.length ?? 0) > 0) return state;
  // Erken elde değil; destede biraz azalınca
  if (state.stock.length > 28) return state;
  if (player.hand.length < 16) return state;

  const chance =
    difficulty === 'hard' ? 0.45 : difficulty === 'easy' ? 0.28 : 0.36;
  if (Math.random() > chance) return state;

  const moving = aiPickPocketTiles(state, idx, 15);
  if (moving.length === 0) return state;
  const ids = new Set(moving.map((t) => t.id));
  const hand = player.hand.filter((t) => !ids.has(t.id));
  const pocket = [...(player.pocket ?? []), ...moving];
  const rackSlots = packHandToRack(hand);

  return {
    ...state,
    players: state.players.map((p, i) =>
      i === idx ? { ...p, hand, pocket, rackSlots } : p,
    ),
    lastAction: `pocket:${moving.length}`,
  };
}

export function runAiTurn(state: GameState, difficulty: Difficulty): GameState {
  if (state.phase !== 'playing') return state;
  const idx = state.currentPlayer;
  if (state.players[idx]?.isHuman) return state;
  let next = playTurnForIndex(state, idx, difficulty);
  if (next.phase === 'playing') {
    next = maybeAiPocketAfterTurn(next, idx, difficulty);
  }
  return {
    ...next,
    players: next.players.map((p, i) =>
      i === idx || !p.isHuman
        ? { ...p, rackSlots: packHandToRack(p.hand) }
        : p,
    ),
  };
}

/** Süre dolunca insan oyuncu için otomatik tur. */
export function runAutoHumanTurn(
  state: GameState,
  difficulty: Difficulty,
): GameState {
  if (state.phase !== 'playing') return state;
  if (state.currentPlayer !== 0) return state;
  return playTurnForIndex(state, 0, difficulty, { autoMessage: true });
}

/** Süre dolunca herhangi bir koltuk (çok oyunculu host). */
export function runAutoTurnForSeat(
  state: GameState,
  seat: number,
  difficulty: Difficulty,
): GameState {
  if (state.phase !== 'playing') return state;
  if (state.currentPlayer !== seat) return state;
  return playTurnForIndex(state, seat, difficulty, { autoMessage: true });
}

export function humanNeedsDraw(state: GameState): boolean {
  return state.currentPlayer === 0 && needsDraw(state);
}

export function humanCanDiscard(state: GameState): boolean {
  return state.currentPlayer === 0 && !needsDraw(state);
}

export function getOpeningHint(state: GameState): number {
  if (!state.players[0]) return 0;
  return (
    canOpen(state.players[0].hand, state.okey)?.points ??
    findBestMelds(state.players[0].hand, state.okey).points
  );
}

export type BoardTarget = { ownerId: number; meldIndex: number };

/** Verilen taşın (veya seçili taşın) işlenebileceği açık perler — kendi elin dahil. */
export function listAttachTargets(
  state: GameState,
  tileId?: string,
): BoardTarget[] {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return [];
  if (needsDraw(state)) return [];
  const id = tileId ?? (state.selectedIds.length === 1 ? state.selectedIds[0] : null);
  if (!id) return [];
  const me = state.players[0];
  const tile =
    me.hand.find((t) => t.id === id) ?? (me.pocket ?? []).find((t) => t.id === id);
  if (!tile) return [];
  const out: BoardTarget[] = [];
  for (const p of state.players) {
    if (!p.hasOpened) continue;
    p.board.forEach((meld, meldIndex) => {
      if (tryAttachTile(meld, tile, state.okey)) {
        out.push({ ownerId: p.id, meldIndex });
      }
    });
  }
  return out;
}

/**
 * Okey alınabilecek perler.
 * tileId verilirse yalnızca o taşla; yoksa elde herhangi bir uygun taşla.
 */
export function listTakeOkeyTargets(
  state: GameState,
  tileId?: string,
): BoardTarget[] {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return [];
  if (needsDraw(state)) return [];
  const hand = state.players[0].hand;
  const only = tileId
    ? hand.filter((t) => t.id === tileId)
    : state.selectedIds.length === 1
      ? hand.filter((t) => t.id === state.selectedIds[0])
      : hand;
  if (only.length === 0) return [];
  const out: BoardTarget[] = [];
  for (const p of state.players) {
    if (!p.hasOpened) continue;
    p.board.forEach((meld, meldIndex) => {
      if (!meldHasWildOkey(meld, state.okey)) return;
      if (only.some((t) => tryTakeOkeyFromMeld(meld, t, state.okey))) {
        out.push({ ownerId: p.id, meldIndex });
      }
    });
  }
  return out;
}

/** Istakada masaya işlenebilir (işlek) taş id’leri. */
export function listAttachableTileIds(state: GameState): string[] {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return [];
  if (needsDraw(state)) return [];
  const ids: string[] = [];
  for (const tile of state.players[0].hand) {
    for (const p of state.players) {
      if (!p.hasOpened) continue;
      if (p.board.some((m) => tryAttachTile(m, tile, state.okey))) {
        ids.push(tile.id);
        break;
      }
    }
  }
  return ids;
}

/** Cepte olup masaya işlenebilecek taş id’leri. */
export function listAttachablePocketIds(state: GameState): string[] {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return [];
  if (needsDraw(state)) return [];
  return (state.players[0].pocket ?? [])
    .filter((tile) =>
      state.players.some(
        (p) => p.hasOpened && p.board.some((m) => tryAttachTile(m, tile, state.okey)),
      ),
    )
    .map((t) => t.id);
}

/** Okey alınabilecek taş id’leri. */
export function listOkeyTakeTileIds(state: GameState): string[] {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return [];
  if (needsDraw(state)) return [];
  const ids = new Set<string>();
  for (const p of state.players) {
    if (!p.hasOpened) continue;
    for (const meld of p.board) {
      for (const t of findOkeyReplacements(meld, state.players[0].hand, state.okey)) {
        ids.add(t.id);
      }
    }
  }
  return [...ids];
}

/** İşlek taş: masadaki bir pere işlenebilir veya okeyin yerini alabilir. */
export function isIsleTile(state: GameState, tile: Tile): boolean {
  for (const p of state.players) {
    if (!p.hasOpened) continue;
    for (const meld of p.board) {
      if (tryAttachTile(meld, tile, state.okey)) return true;
      if (tryTakeOkeyFromMeld(meld, tile, state.okey)) return true;
    }
  }
  return false;
}

function aiPlayBoardActions(state: GameState, idx: number): GameState {
  let s = state;
  let guard = 0;
  while (guard++ < 24) {
    const player = s.players[idx];
    if (!player?.hasOpened || player.hand.length === 0) break;

    // Önce okey al
    let took = false;
    for (const p of s.players) {
      if (!p.hasOpened) continue;
      for (let mi = 0; mi < p.board.length; mi++) {
        const reps = findOkeyReplacements(
          p.board[mi],
          s.players[idx].hand,
          s.okey,
        );
        if (reps.length === 0) continue;
        const rep = reps[0];
        const result = tryTakeOkeyFromMeld(p.board[mi], rep, s.okey);
        if (!result) continue;
        s = {
          ...s,
          players: s.players.map((pl) => {
            let q = pl;
            if (pl.id === idx) {
              q = { ...q, hand: [...q.hand.filter((t) => t.id !== rep.id), result.taken] };
            }
            if (pl.id === p.id) {
              q = { ...q, board: q.board.map((m, i) => (i === mi ? result.nextMeld : m)) };
            }
            return q;
          }),
          rackSlots:
            idx === 0
              ? addIdToSlots(
                  removeIdFromSlots(s.rackSlots, rep.id),
                  result.taken.id,
                )
              : s.rackSlots,
          message: `${s.players[idx].name} masadan okey aldı!`,
        };
        took = true;
        break;
      }
      if (took) break;
    }
    if (took) continue;

    // Sonra işle
    let attached = false;
    outer: for (const tile of s.players[idx].hand) {
      for (const p of s.players) {
        if (!p.hasOpened) continue;
        for (let mi = 0; mi < p.board.length; mi++) {
          const nextMeld = tryAttachTile(p.board[mi], tile, s.okey);
          if (!nextMeld) continue;
          s = {
            ...s,
            players: s.players.map((pl) => {
              let q = pl;
              if (pl.id === idx) {
                q = { ...q, hand: q.hand.filter((t) => t.id !== tile.id) };
              }
              if (pl.id === p.id) {
                q = { ...q, board: q.board.map((m, i) => (i === mi ? nextMeld : m)) };
              }
              return q;
            }),
            rackSlots:
              idx === 0
                ? removeIdFromSlots(s.rackSlots, tile.id)
                : s.rackSlots,
            message: `${s.players[idx].name} taş işledi.`,
          };
          attached = true;
          break outer;
        }
      }
    }
    if (!attached) break;
  }
  return s;
}

export function attachTileToMeld(
  state: GameState,
  tileId: string,
  ownerId: number,
  meldIndex: number,
): GameState {
  if (state.phase !== 'playing' || state.currentPlayer !== 0) return state;
  const me = state.players[0];
  if (!me?.hasOpened) {
    return { ...state, message: 'İşlemek için önce elini açmalısın.' };
  }
  if (needsDraw(state)) {
    return { ...state, message: 'Önce desteden veya yerden taş çek.' };
  }
  const tile = me.hand.find((t) => t.id === tileId);
  if (!tile) return state;

  const owner = state.players.find((p) => p.id === ownerId);
  const meld = owner?.board[meldIndex];
  if (!meld) return state;

  const nextMeld = tryAttachTile(meld, tile, state.okey);
  if (!nextMeld) {
    return { ...state, message: 'Bu taş o pere işlenemez.' };
  }

  const players = state.players.map((p) => {
    let q = p;
    if (p.id === 0) {
      q = { ...q, hand: q.hand.filter((t) => t.id !== tileId) };
    }
    if (p.id === ownerId) {
      q = { ...q, board: q.board.map((m, i) => (i === meldIndex ? nextMeld : m)) };
    }
    return q;
  });

  const next: GameState = {
    ...state,
    players,
    selectedIds: [],
    rackSlots: removeIdFromSlots(state.rackSlots, tileId),
    message: `${owner?.name ?? 'Masa'} perine işledin. İstersen başka taş işle veya Per Aç.`,
    lastAction: `attach:${tileId}`,
  };

  if (handEmptyNoPocket(next.players[0])) {
    return finishRound(next, 0);
  }
  return next;
}

/** Cepteki taşı doğrudan pere işle. */
export function attachPocketTileToMeld(
  state: GameState,
  tileId: string,
  ownerId: number,
  meldIndex: number,
): GameState {
  const me = state.players[0];
  const tile = (me?.pocket ?? []).find((t) => t.id === tileId);
  if (!me || !tile) return state;
  const moved: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.id === 0
        ? { ...p, hand: [...p.hand, tile], pocket: p.pocket.filter((t) => t.id !== tileId) }
        : p,
    ),
  };
  const next = attachTileToMeld(moved, tileId, ownerId, meldIndex);
  if (next.players[0]?.hand.some((t) => t.id === tileId)) {
    return { ...state, message: next.message };
  }
  return next;
}

/** Cepteki taşı istakada istenen yuvaya geri koy. */
export function unpocketTileToSlot(
  state: GameState,
  tileId: string,
  slotIndex: number,
): GameState {
  const back = unpocketTiles(state, [tileId]);
  if (back === state || slotIndex < 0) return back;
  const from = back.rackSlots.indexOf(tileId);
  if (from < 0 || from === slotIndex) return back;
  return { ...reorderHand(back, from, slotIndex), message: back.message };
}

/** Eldeki herhangi bir taşın işlenebileceği tüm perler (önizleme). */
export function listAnyAttachTargets(state: GameState): BoardTarget[] {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return [];
  if (needsDraw(state)) return [];
  const seen = new Set<string>();
  const out: BoardTarget[] = [];
  for (const tile of state.players[0].hand) {
    for (const p of state.players) {
      if (!p.hasOpened) continue;
      p.board.forEach((meld, meldIndex) => {
        const key = `${p.id}:${meldIndex}`;
        if (seen.has(key)) return;
        if (tryAttachTile(meld, tile, state.okey)) {
          seen.add(key);
          out.push({ ownerId: p.id, meldIndex });
        }
      });
    }
  }
  return out;
}

export function attachSelectedToMeld(
  state: GameState,
  ownerId: number,
  meldIndex: number,
): GameState {
  if (state.selectedIds.length !== 1) {
    return {
      ...state,
      message: 'İşlemek için önce istakadan bir taş seç (veya pere sürükle).',
    };
  }
  return attachTileToMeld(state, state.selectedIds[0], ownerId, meldIndex);
}

/** Seçili taş için hedef yoksa uyarı; seçim yokken işlenebilir taş var mı. */
export function attachHintMessage(state: GameState): string | null {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return null;
  if (needsDraw(state)) return null;
  if (state.selectedIds.length === 1) {
    const attach = listAttachTargets(state);
    const take = listTakeOkeyTargets(state);
    if (attach.length > 0) {
      return 'Bu taşı yeşil pere işleyebilirsin — zorunlu değil.';
    }
    if (take.length > 0) {
      return 'Bu taşla okey alabilirsin — «Okey al».';
    }
    return 'Seçili taş işlenemez; per için birkaç taş seçip Per Aç.';
  }
  if (state.selectedIds.length >= 3) {
    return 'Seçili taşlarla kendi eline ek per: Per Aç.';
  }
  if (humanCanAttachSomething(state) || humanCanTakeOkey(state)) {
    return 'İstersen + taşları işle / okey al; veya seçip Per Aç ile kendi eline koy.';
  }
  return null;
}

export function takeOkeyFromBoard(
  state: GameState,
  ownerId: number,
  meldIndex: number,
  tileId?: string,
): GameState {
  if (state.phase !== 'playing' || state.currentPlayer !== 0) return state;
  const me = state.players[0];
  if (!me?.hasOpened) {
    return { ...state, message: 'Okey almak için önce elini açmalısın.' };
  }
  if (needsDraw(state)) {
    return { ...state, message: 'Önce taş çek, sonra okey al.' };
  }

  const owner = state.players.find((p) => p.id === ownerId);
  const meld = owner?.board[meldIndex];
  if (!meld) return state;

  const preferredId = tileId ?? (state.selectedIds.length === 1 ? state.selectedIds[0] : undefined);
  const candidates = findOkeyReplacements(meld, me.hand, state.okey);
  const tile =
    (preferredId ? candidates.find((t) => t.id === preferredId) : null) ??
    candidates[0];
  if (!tile) {
    return {
      ...state,
      message: 'Bu perdeki okeyin yerine geçecek taş sende yok.',
    };
  }

  const result = tryTakeOkeyFromMeld(meld, tile, state.okey);
  if (!result) {
    return { ...state, message: 'Bu taşla okey alınamaz.' };
  }

  const players = state.players.map((p) => {
    let q = p;
    if (p.id === 0) {
      q = { ...q, hand: [...q.hand.filter((t) => t.id !== tile.id), result.taken] };
    }
    if (p.id === ownerId) {
      q = { ...q, board: q.board.map((m, i) => (i === meldIndex ? result.nextMeld : m)) };
    }
    return q;
  });

  return {
    ...state,
    players,
    selectedIds: [],
    rackSlots: addIdToSlots(
      removeIdFromSlots(state.rackSlots, tile.id),
      result.taken.id,
    ),
    message: 'Masadan okey aldın! Aynı turda kullanabilirsin.',
  };
}

export function humanCanAttachSomething(state: GameState): boolean {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return false;
  if (needsDraw(state)) return false;
  for (const tile of state.players[0].hand) {
    for (const p of state.players) {
      if (!p.hasOpened) continue;
      for (const meld of p.board) {
        if (tryAttachTile(meld, tile, state.okey)) return true;
      }
    }
  }
  return false;
}

export function humanCanTakeOkey(state: GameState): boolean {
  if (state.currentPlayer !== 0 || !state.players[0]?.hasOpened) return false;
  if (needsDraw(state)) return false;
  for (const tile of state.players[0].hand) {
    for (const p of state.players) {
      if (!p.hasOpened) continue;
      for (const meld of p.board) {
        if (
          meldHasWildOkey(meld, state.okey) &&
          tryTakeOkeyFromMeld(meld, tile, state.okey)
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

/** Seçili taşları cebe at (istakadan gizle). */
export function pocketSelectedTiles(state: GameState): GameState {
  if (state.phase !== 'playing' || !state.players[0]) return state;
  const ids = state.selectedIds;
  if (ids.length === 0) {
    return { ...state, message: 'Cebe atmak için taş seç.' };
  }
  const me = state.players[0];
  const moving = me.hand.filter((t) => ids.includes(t.id));
  if (moving.length === 0) return state;

  let rackSlots = state.rackSlots;
  for (const t of moving) {
    rackSlots = removeIdFromSlots(rackSlots, t.id);
  }
  const hand = me.hand.filter((t) => !ids.includes(t.id));
  const pocket = [...(me.pocket ?? []), ...moving];
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand, pocket, rackSlots } : p,
  );
  return {
    ...state,
    players,
    rackSlots,
    selectedIds: [],
    message: `${moving.length} taş cebe gitti (gizli).`,
    lastAction: `pocket:${moving.length}`,
  };
}

/** Cehteki taşları istakaya geri koy (tümü veya seçilen id’ler). */
export function returnPocketToRack(
  state: GameState,
  playerId: number,
  tileIds?: string[],
): GameState {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !(player.pocket?.length > 0)) return state;

  const takeAll = !tileIds || tileIds.length === 0;
  const returning = takeAll
    ? [...player.pocket]
    : player.pocket.filter((t) => tileIds.includes(t.id));
  if (returning.length === 0) return state;

  const returnIds = new Set(returning.map((t) => t.id));
  const pocket = player.pocket.filter((t) => !returnIds.has(t.id));
  let rackSlots =
    playerId === 0 ? state.rackSlots : player.rackSlots ?? emptyRack();
  let hand = [...player.hand];
  for (const t of returning) {
    hand.push(t);
    rackSlots = addIdToSlots(rackSlots, t.id);
  }

  const players = state.players.map((p) =>
    p.id === playerId ? { ...p, hand, pocket, rackSlots } : p,
  );
  const next: GameState = {
    ...state,
    players,
    message:
      returning.length === 1
        ? 'Taş cepten istakaya alındı.'
        : `${returning.length} taş cepten istakaya alındı.`,
    lastAction: `pocket-return:${playerId}:${returning.length}`,
  };
  if (playerId === 0) {
    next.rackSlots = rackSlots;
  }
  return next;
}

/** Sen: cepten istakaya (UI). */
export function unpocketTiles(
  state: GameState,
  tileIds?: string[],
): GameState {
  if (state.phase !== 'playing') return state;
  return returnPocketToRack(state, 0, tileIds);
}

export type CheatReportResult = {
  state: GameState;
  /** Yakalandı mı? */
  caught: boolean;
  /** Reklam izleyecek oyuncu (view id). */
  adForPlayerId: number;
  targetId: number;
  reporterId: number;
};

/**
 * AI rastgele hile bildirimi — düşük şans; bazen hiç tetiklenmez.
 * Dönerse sonucu uygular; null = bu tur ihbar yok.
 */
export function maybeAiRandomCheatReport(
  state: GameState,
  reporterId: number,
): CheatReportResult | null {
  if (state.phase !== 'playing') return null;
  const reporter = state.players[reporterId];
  if (!reporter || reporter.isHuman) return null;

  // Düşük şans (~3%) — birçok tur/elde hiç ihbar olmayabilir
  if (Math.random() > 0.03) return null;

  const others = state.players
    .map((p) => p.id)
    .filter((id) => id !== reporterId);
  if (others.length === 0) return null;

  // Tamamen rastgele hedef; cepli oyuncuya hafif eğilim (~20%)
  const pocketedIds = others.filter(
    (id) => (state.players[id]?.pocket?.length ?? 0) > 0,
  );
  let targetId = others[Math.floor(Math.random() * others.length)];
  if (pocketedIds.length > 0 && Math.random() < 0.2) {
    targetId = pocketedIds[Math.floor(Math.random() * pocketedIds.length)];
  }

  // Cepli insanı seçse bile çoğu zaman “fark etmez” (~65% kaçış)
  const target = state.players[targetId];
  if (
    target?.isHuman &&
    (target.pocket?.length ?? 0) > 0 &&
    Math.random() < 0.65
  ) {
    return null;
  }

  const result = reportCheat(state, reporterId, targetId);
  return {
    ...result,
    state: {
      ...result.state,
      message: result.caught
        ? `${reporter.name} hile bildirdi — ${state.players[targetId]?.name} yakalandı!`
        : `${reporter.name} hile bildirdi — yanlış ihbar.`,
    },
  };
}

/**
 * Hile bildir.
 * Cep doluysa hedef yakalanır → hedef reklam; boşsa yanlış ihbar → bildiren reklam.
 */
export function reportCheat(
  state: GameState,
  reporterId: number,
  targetId: number,
): CheatReportResult {
  if (reporterId === targetId) {
    return {
      state,
      caught: false,
      adForPlayerId: reporterId,
      targetId,
      reporterId,
    };
  }
  const target = state.players.find((p) => p.id === targetId);
  const hasPocket = (target?.pocket?.length ?? 0) > 0;

  if (hasPocket) {
    const restored = returnPocketToRack(state, targetId);
    return {
      state: {
        ...restored,
        message: `Hile yakalandı! ${target?.name} cebini boşalttı — 3 sn reklam.`,
        lastAction: `cheat-caught:${targetId}`,
      },
      caught: true,
      adForPlayerId: targetId,
      targetId,
      reporterId,
    };
  }

  return {
    state: {
      ...state,
      message: `Yanlış ihbar — ${state.players[reporterId]?.name ?? 'Bildiren'} 3 sn reklam izler.`,
      lastAction: `cheat-false:${reporterId}`,
    },
    caught: false,
    adForPlayerId: reporterId,
    targetId,
    reporterId,
  };
}
