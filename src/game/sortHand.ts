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

/** Çift dizimi grupları: tekrar eden her sayı ayrı grup, tekler ve jokerler sonda. */
export function groupByPairs(hand: Tile[]): Tile[][] {
  const ordered = sortByPairs(hand);
  const groups: Tile[][] = [];
  const singles: Tile[] = [];
  const jokers = ordered.filter((t) => t.isJoker);
  const normals = ordered.filter((t) => !t.isJoker);
  let i = 0;
  while (i < normals.length) {
    let j = i;
    while (j < normals.length && normals[j].number === normals[i].number) j++;
    const group = normals.slice(i, j);
    if (group.length >= 2) groups.push(group);
    else singles.push(...group);
    i = j;
  }
  singles.sort((a, b) => a.number - b.number);
  return [...groups, singles, jokers];
}

/** Seri dizimi grupları: her renkte ardışık 3+ taş ayrı grup, kalanlar renge göre. */
export function groupByRuns(hand: Tile[]): Tile[][] {
  const runs: Tile[][] = [];
  const rest: Tile[][] = [];
  for (const color of COLORS) {
    const sorted = hand
      .filter((t) => !t.isJoker && t.color === color)
      .sort((a, b) => a.number - b.number);
    const spare: Tile[] = [];
    let chunk: Tile[] = [];
    const flush = () => {
      if (chunk.length >= 3) runs.push(chunk);
      else spare.push(...chunk);
      chunk = [];
    };
    for (const t of sorted) {
      const last = chunk[chunk.length - 1];
      if (!last || t.number === last.number + 1) chunk.push(t);
      else if (t.number === last.number) spare.push(t);
      else {
        flush();
        chunk.push(t);
      }
    }
    flush();
    spare.sort((a, b) => a.number - b.number);
    rest.push(spare);
  }
  return [...runs, ...rest, hand.filter((t) => t.isJoker)];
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
