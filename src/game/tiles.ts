import type { Tile, TileColor } from './types';

export const COLORS: TileColor[] = ['yellow', 'blue', 'black', 'red'];

export const COLOR_LABEL: Record<TileColor | 'joker', string> = {
  yellow: 'Sarı',
  blue: 'Mavi',
  black: 'Siyah',
  red: 'Kırmızı',
  joker: 'Okey',
};

export function createDeck(): Tile[] {
  const tiles: Tile[] = [];
  let seq = 0;

  for (let copy = 0; copy < 2; copy++) {
    for (const color of COLORS) {
      for (let number = 1; number <= 13; number++) {
        tiles.push({
          id: `t-${seq++}`,
          color,
          number,
          isJoker: false,
        });
      }
    }
  }

  tiles.push({ id: `t-${seq++}`, color: 'joker', number: 0, isJoker: true });
  tiles.push({ id: `t-${seq++}`, color: 'joker', number: 0, isJoker: true });

  return tiles;
}

export function shuffle<T>(arr: T[], rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function nextNumber(n: number): number {
  return n === 13 ? 1 : n + 1;
}

export function tileSortKey(t: Tile): number {
  if (t.isJoker) return 10_000;
  const colorOrder: Record<TileColor, number> = {
    yellow: 0,
    blue: 1,
    black: 2,
    red: 3,
  };
  return colorOrder[t.color as TileColor] * 100 + t.number;
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => tileSortKey(a) - tileSortKey(b));
}

export function isOkeyFace(
  t: Tile,
  okey: { color: TileColor; number: number } | null,
): boolean {
  if (!okey || t.isJoker) return false;
  return t.color === okey.color && t.number === okey.number;
}

/** Tek taş puanı (yaklaşık). Gerçek okey / ★ → okey sayısı. */
export function tilePoints(
  t: Tile,
  okey: { color: TileColor; number: number } | null,
): number {
  if (isOkeyFace(t, okey) || t.isJoker) return okey?.number ?? 13;
  return t.number;
}
