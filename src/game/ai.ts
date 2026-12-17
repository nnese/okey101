import {
  canOpen,
  canTakeDiscardTile,
  findBestMelds,
  isValidMeld,
  meldPoints,
  tryAttachTile,
  tryTakeOkeyFromMeld,
} from './melds';
import type { Difficulty, GameState, Tile } from './types';
import { sortTiles } from './tiles';

export function aiChooseDiscard(
  state: GameState,
  playerIndex: number,
  difficulty: Difficulty,
): Tile {
  const player = state.players[playerIndex];
  const hand = player.hand;
  const okey = state.okey;

  const best = findBestMelds(hand, okey);
  const protectedIds = new Set(best.melds.flat().map((t) => t.id));

  let candidates = hand.filter((t) => !protectedIds.has(t.id));
  if (candidates.length === 0) candidates = [...hand];

  // Prefer discarding tiles that don't help opening / continuing
  candidates.sort((a, b) => {
    const scoreA = discardScore(a, hand, state);
    const scoreB = discardScore(b, hand, state);
    return scoreA - scoreB;
  });

  if (difficulty === 'easy') {
    const idx = Math.floor(Math.random() * Math.min(3, candidates.length));
    return candidates[idx];
  }

  if (difficulty === 'hard') {
    return candidates[0];
  }

  // normal: sometimes suboptimal
  const pick = Math.random() < 0.7 ? 0 : Math.min(1, candidates.length - 1);
  return candidates[pick];
}

function discardScore(tile: Tile, hand: Tile[], state: GameState): number {
  // Lower = better to discard — gerçek okey / ★ / işlek elde tutulur
  const isRealOkey =
    !!state.okey &&
    !tile.isJoker &&
    tile.color === state.okey.color &&
    tile.number === state.okey.number;

  let score = tile.isJoker || isRealOkey ? 1000 : tile.number;
  if (isRealOkey) score += 300;

  // İşlek taşı atma (+101) — mümkünse sakın
  for (const p of state.players) {
    if (!p.hasOpened) continue;
    for (const meld of p.board) {
      if (tryAttachTile(meld, tile, state.okey)) {
        score += 500;
        break;
      }
      if (tryTakeOkeyFromMeld(meld, tile, state.okey)) {
        score += 500;
        break;
      }
    }
  }

  const sameNumber = hand.filter(
    (t) =>
      !t.isJoker &&
      !tile.isJoker &&
      t.number === tile.number &&
      t.id !== tile.id,
  ).length;
  const sameColorNear = hand.filter((t) => {
    if (t.isJoker || tile.isJoker || t.color !== tile.color || t.id === tile.id) {
      return false;
    }
    return Math.abs(t.number - tile.number) <= 2;
  }).length;

  score += sameNumber * 40;
  score += sameColorNear * 25;

  return score;
}

export function aiShouldTakeDiscard(
  state: GameState,
  playerIndex: number,
  difficulty: Difficulty,
): boolean {
  const top = state.discard[state.discard.length - 1];
  if (!top) return false;

  const player = state.players[playerIndex];

  // Yerden ancak o taşla açılış / ek per mümkünse
  if (
    !canTakeDiscardTile(player.hand, player.hasOpened, top, state.okey)
  ) {
    return false;
  }

  const withTile = [...player.hand, top];
  const before = findBestMelds(player.hand, state.okey);
  const after = findBestMelds(withTile, state.okey);

  if (!player.hasOpened) {
    // Kural zaten 101 açılışı doğruladı — genelde al
    if (difficulty === 'easy' && Math.random() < 0.2) return false;
    return true;
  }

  const gain = after.points - before.points;
  const leftoverGain = before.leftover.length - after.leftover.length;

  if (difficulty === 'easy') return gain >= 8 && Math.random() > 0.3;
  if (difficulty === 'hard') return true;
  return gain >= 4 || leftoverGain >= 1;
}

export function aiTryOpen(
  state: GameState,
  playerIndex: number,
  difficulty: Difficulty = 'normal',
): { melds: Tile[][]; leftover: Tile[] } | null {
  const player = state.players[playerIndex];

  // Açıldıktan sonra eldeki geçerli perleri masaya koy
  if (player.hasOpened) {
    const extra = findBestMelds(player.hand, state.okey);
    if (extra.melds.length === 0) return null;
    // Kolay AI bazen ek peri bekletir
    if (difficulty === 'easy' && Math.random() < 0.35) return null;
    return { melds: extra.melds, leftover: extra.leftover };
  }

  const result = canOpen(player.hand, state.okey);
  if (!result) return null;

  // Erken açılmayı yavaşlat — gerçekçi eşik + şans
  const minPoints =
    difficulty === 'easy' ? 130 : difficulty === 'hard' ? 110 : 120;
  if (result.points < minPoints) {
    // Tam 101 civarıysa nadiren aç
    if (result.points < 101) return null;
    const earlyChance =
      difficulty === 'easy' ? 0.12 : difficulty === 'hard' ? 0.45 : 0.22;
    if (Math.random() > earlyChance) return null;
  }

  // İyi elde bile bazen bir tur daha bekle
  const holdChance =
    difficulty === 'easy' ? 0.35 : difficulty === 'hard' ? 0.12 : 0.25;
  if (result.points < 140 && Math.random() < holdChance) return null;

  return { melds: result.melds, leftover: result.leftover };
}

export function aiArrangeHint(
  hand: Tile[],
  okey: GameState['okey'],
): Tile[] {
  const best = findBestMelds(hand, okey);
  return sortTiles([...best.melds.flat(), ...best.leftover]);
}

export function evaluateSelection(
  selected: Tile[],
  okey: GameState['okey'],
): { ok: boolean; points: number; kind: string } {
  if (selected.length < 3) return { ok: false, points: 0, kind: '' };
  if (!isValidMeld(selected, okey)) return { ok: false, points: 0, kind: '' };
  return {
    ok: true,
    points: meldPoints(selected, okey),
    kind: 'Geçerli per',
  };
}

/**
 * AI cep hilesi: atmaya aday “işe yaramaz” taşlardan 1–2 tanesini seç.
 * Elde en az keepMin taş bırakır.
 */
export function aiPickPocketTiles(
  state: GameState,
  playerIndex: number,
  keepMin = 15,
): Tile[] {
  const player = state.players[playerIndex];
  if (!player || player.isHuman) return [];
  const hand = player.hand;
  if (hand.length <= keepMin) return [];

  const ranked = [...hand].sort(
    (a, b) => discardScore(a, hand, state) - discardScore(b, hand, state),
  );
  const maxTake = Math.min(2, hand.length - keepMin);
  if (maxTake <= 0) return [];
  const n = Math.random() < 0.55 ? 1 : maxTake;
  return ranked.slice(0, n);
}
