import { aiChooseDiscard, aiShouldTakeDiscard, aiTryOpen } from './ai';
import {
  canOpen,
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
  packHandToRack,
  placeIdInSlot,
  removeIdFromSlots,
} from './rackSlots';
import { sortByPairs, sortByRuns } from './sortHand';
import type { Difficulty, GameState, Persona, PlayerState, Tile } from './types';
import { createDeck, shuffle, sortTiles } from './tiles';

const ISLEK_PENALTY = 101;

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
  };
}

export interface SeatRosterEntry {
  name: string;
  isHuman: boolean;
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
      hand: [],
      hasOpened: false,
      board: [],
      score: prevScores?.[id] ?? 0,
    };
  });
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
  for (const p of players) p.hand = sortTiles(p.hand);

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
    rackSlots: packHandToRack(players[0].hand),
    round: opts?.keepScores ? prev.round + 1 : 1,
    targetScore: prev.targetScore || 505,
    winnerId: null,
    lastAction: `Okey: ${okey.color} ${okey.number}`,
    // Dealer already has drawn (extra tile)
    drewThisTurn: dealerStartsWithExtra,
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
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: [...p.hand, tile] } : p,
  );
  const rackSlots =
    slotIndex === undefined
      ? addIdToSlots(state.rackSlots, tile.id)
      : placeIdInSlot(state.rackSlots, tile.id, slotIndex);

  return {
    ...state,
    discard: state.discard.slice(0, -1),
    players,
    rackSlots,
    drewThisTurn: true,
    message: 'Yerden aldın — ortaya sürükleyerek at.',
  };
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

  if (next.players[0].hasOpened && next.players[0].hand.length === 0) {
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

  if (next.players[0].hand.length === 0) {
    return finishRound(next, 0);
  }
  return next;
}

export function autoSortHand(state: GameState): GameState {
  if (!state.players[0]) return state;
  const best = findBestMelds(state.players[0].hand, state.okey);
  const ordered = [...best.melds.flat(), ...best.leftover];
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: ordered } : p,
  );
  return {
    ...state,
    players,
    rackSlots: packHandToRack(ordered),
    message: `Akıllı dizildi — tahmini per: ${best.points} puan`,
  };
}

export function sortHandPairs(state: GameState): GameState {
  if (!state.players[0]) return state;
  const ordered = sortByPairs(state.players[0].hand);
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: ordered } : p,
  );
  return {
    ...state,
    players,
    rackSlots: packHandToRack(ordered),
    message: 'Çiftlere göre dizildi.',
  };
}

export function sortHandRuns(state: GameState): GameState {
  if (!state.players[0]) return state;
  const ordered = sortByRuns(state.players[0].hand);
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand: ordered } : p,
  );
  return {
    ...state,
    players,
    rackSlots: packHandToRack(ordered),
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
  const players = state.players.map((p, i) =>
    i === 0 ? { ...p, hand } : p,
  );
  return { ...state, players, rackSlots };
}

function snapshotHands(state: GameState) {
  return state.players.map((p) => ({
    playerId: p.id,
    tiles: [...p.hand],
    penalty: handPenalty(p.hand, state.okey),
  }));
}

function finishRound(state: GameState, winnerIndex: number): GameState {
  const revealedHands = snapshotHands(state);
  const players = state.players.map((p, i) => {
    if (i === winnerIndex) return { ...p, hand: [] };
    return { ...p, score: p.score + handPenalty(p.hand, state.okey) };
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
  const penalties = state.players.map((p) => handPenalty(p.hand, state.okey));
  const min = Math.min(...penalties);
  const winnerIndex = penalties.indexOf(min);
  const players = state.players.map((p, i) => ({
    ...p,
    score: p.score + penalties[i],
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
    const takeDiscard =
      s.discard.length > 0 && aiShouldTakeDiscard(s, idx, difficulty);
    if (takeDiscard) {
      const tile = s.discard[s.discard.length - 1];
      s = {
        ...s,
        discard: s.discard.slice(0, -1),
        players: s.players.map((p, i) =>
          i === idx ? { ...p, hand: [...p.hand, tile] } : p,
        ),
        rackSlots:
          idx === 0 ? addIdToSlots(s.rackSlots, tile.id) : s.rackSlots,
        drewThisTurn: true,
      };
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

  if (s.players[idx].hand.length === 0) {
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

  if (s.players[idx].hasOpened && s.players[idx].hand.length === 0) {
    return finishRound(s, idx);
  }

  return advanceTurn(s);
}

export function runAiTurn(state: GameState, difficulty: Difficulty): GameState {
  if (state.phase !== 'playing') return state;
  const idx = state.currentPlayer;
  if (state.players[idx]?.isHuman) return state;
  return playTurnForIndex(state, idx, difficulty);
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
  const tile = state.players[0].hand.find((t) => t.id === id);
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
            if (pl.id === idx) {
              return {
                ...pl,
                hand: [
                  ...pl.hand.filter((t) => t.id !== rep.id),
                  result.taken,
                ],
              };
            }
            if (pl.id === p.id) {
              const board = pl.board.map((m, i) =>
                i === mi ? result.nextMeld : m,
              );
              return { ...pl, board };
            }
            return pl;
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
              if (pl.id === idx) {
                return {
                  ...pl,
                  hand: pl.hand.filter((t) => t.id !== tile.id),
                };
              }
              if (pl.id === p.id) {
                const board = pl.board.map((m, i) =>
                  i === mi ? nextMeld : m,
                );
                return { ...pl, board };
              }
              return pl;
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
    if (p.id === 0) {
      return { ...p, hand: p.hand.filter((t) => t.id !== tileId) };
    }
    if (p.id === ownerId) {
      const board = p.board.map((m, i) => (i === meldIndex ? nextMeld : m));
      return { ...p, board };
    }
    return p;
  });

  const next: GameState = {
    ...state,
    players,
    selectedIds: [],
    rackSlots: removeIdFromSlots(state.rackSlots, tileId),
    message: `${owner?.name ?? 'Masa'} perine işledin. İstersen başka taş işle veya Per Aç.`,
    lastAction: `attach:${tileId}`,
  };

  if (next.players[0].hand.length === 0) {
    return finishRound(next, 0);
  }
  return next;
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
    if (p.id === 0) {
      return {
        ...p,
        hand: [...p.hand.filter((t) => t.id !== tile.id), result.taken],
      };
    }
    if (p.id === ownerId) {
      const board = p.board.map((m, i) =>
        i === meldIndex ? result.nextMeld : m,
      );
      return { ...p, board };
    }
    return p;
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
