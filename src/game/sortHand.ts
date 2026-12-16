import type { Tile, TileColor } from './types';
import { COLORS } from './tiles';

/** Çift / grup odaklı: aynı sayılar yan yana, renk sırasıyla. */
export function sortByPairs(hand: Tile[]): Tile[] {
  const jokers = hand.filter((t) => t.isJoker);
  const normals = hand.filter((t) => !t.isJoker);

  const byNumber = new Map<number, Tile[]>();
  for (const t of normals) {
    const list = byNumber.get(t.number) ?? [];
    list.push(t);
    byNumber.set(t.number, list);
  }

  const colorOrder: Record<TileColor, number> = {
    yellow: 0,
    blue: 1,
    black: 2,
    red: 3,
  };

  const numbers = [...byNumber.keys()].sort((a, b) => {
    const ca = byNumber.get(a)!.length;
    const cb = byNumber.get(b)!.length;
    if (cb !== ca) return cb - ca; // daha çok tekrarı olan önce
    return a - b;
  });

  const ordered: Tile[] = [];
  for (const n of numbers) {
    const group = byNumber.get(n)!;
    group.sort(
      (a, b) =>
        colorOrder[a.color as TileColor] - colorOrder[b.color as TileColor],
    );
    ordered.push(...group);
  }
  ordered.push(...jokers);
  return ordered;
}

/** Seri odaklı: renklere göre, her renkte sayı sırası. */
export function sortByRuns(hand: Tile[]): Tile[] {
  const jokers = hand.filter((t) => t.isJoker);
  const normals = hand.filter((t) => !t.isJoker);

  const ordered: Tile[] = [];
  for (const color of COLORS) {
    const group = normals
      .filter((t) => t.color === color)
      .sort((a, b) => a.number - b.number);
    ordered.push(...group);
  }
  ordered.push(...jokers);
  return ordered;
}
