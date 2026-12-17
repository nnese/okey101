import type { Meld, Tile, TileColor } from './types';
import { COLORS, isOkeyFace, nextNumber, tilePoints } from './tiles';

export interface MeldsResult {
  valid: boolean;
  melds: Meld[];
  leftover: Tile[];
  points: number;
}

export type OkeyRef = { color: TileColor; number: number } | null;

/** Gerçek okey = joker (her taşın yerine). */
export function isWildOkey(t: Tile, okey: OkeyRef): boolean {
  return isOkeyFace(t, okey);
}

/**
 * Sabit taş rolü: ★ sahte okey → o elin okey rengi/sayısı.
 * Gerçek okey joker olduğu için burada dönmez (null = wild).
 */
export function fixedRole(
  t: Tile,
  okey: OkeyRef,
): { color: TileColor; number: number } | null {
  if (isWildOkey(t, okey)) return null;
  if (t.isJoker) {
    if (!okey) return null;
    return { color: okey.color, number: okey.number };
  }
  return { color: t.color as TileColor, number: t.number };
}

function isRun(tiles: Tile[], okey: OkeyRef): boolean {
  if (tiles.length < 3) return false;

  const fixed: { color: TileColor; number: number }[] = [];
  let wilds = 0;
  for (const t of tiles) {
    const role = fixedRole(t, okey);
    if (role === null) wilds += 1;
    else fixed.push(role);
  }

  if (fixed.length === 0) return wilds >= 3;

  const color = fixed[0].color;
  if (fixed.some((f) => f.color !== color)) return false;
  if (new Set(fixed.map((f) => f.number)).size !== fixed.length) return false;

  const nums = fixed.map((f) => f.number).sort((a, b) => a - b);

  let gaps = 0;
  for (let i = 1; i < nums.length; i++) {
    const diff = nums[i] - nums[i - 1];
    if (diff === 0) return false;
    gaps += diff - 1;
  }

  const span = nums[nums.length - 1] - nums[0] + 1;
  if (span > tiles.length) return false;
  if (gaps > wilds) return false;

  const leftoverWilds = wilds - gaps;
  const minPossible = nums[0] - leftoverWilds;
  const maxPossible = nums[nums.length - 1] + leftoverWilds;
  if (minPossible < 1 && maxPossible > 13) {
    if (tiles.length > 13) return false;
  } else if (minPossible < 1 || maxPossible > 13) {
    const roomLeft = Math.max(0, nums[0] - 1);
    const roomRight = Math.max(0, 13 - nums[nums.length - 1]);
    if (leftoverWilds > roomLeft + roomRight) return false;
  }

  return true;
}

function isSet(tiles: Tile[], okey: OkeyRef): boolean {
  if (tiles.length < 3 || tiles.length > 4) return false;

  const fixed: { color: TileColor; number: number }[] = [];
  let wilds = 0;
  for (const t of tiles) {
    const role = fixedRole(t, okey);
    if (role === null) wilds += 1;
    else fixed.push(role);
  }

  if (fixed.length === 0) return wilds >= 3 && wilds <= 4;

  const number = fixed[0].number;
  if (fixed.some((f) => f.number !== number)) return false;

  const colors = fixed.map((f) => f.color);
  if (new Set(colors).size !== colors.length) return false;
  if (fixed.length + wilds > 4) return false;

  return true;
}

export function isValidMeld(tiles: Tile[], okey: OkeyRef): boolean {
  if (tiles.length < 3) return false;
  return isRun(tiles, okey) || isSet(tiles, okey);
}

/** Peri sayı/renk sırasına göre düzenle (işleme ve okey alma için). */
export function normalizeMeld(meld: Tile[], okey: OkeyRef): Tile[] {
  if (!isValidMeld(meld, okey)) return [...meld];

  // Seri ve grup ikisi de geçerliyse seriyi tercih et (10-OK-12 görseli)
  if (isRun(meld, okey)) {
    const faces = assignMeldFaces(meld, okey);
    return meld
      .map((t, i) => ({ t, face: faces[i] }))
      .filter((x) => x.face)
      .sort((a, b) => a.face!.number - b.face!.number)
      .map((x) => x.t);
  }

  if (isSet(meld, okey)) {
    const colorOrder = Object.fromEntries(
      COLORS.map((c, i) => [c, i]),
    ) as Record<TileColor, number>;
    return [...meld].sort((a, b) => {
      const ra = fixedRole(a, okey);
      const rb = fixedRole(b, okey);
      if (!ra && !rb) return 0;
      if (!ra) return 1;
      if (!rb) return -1;
      return colorOrder[ra.color] - colorOrder[rb.color];
    });
  }

  return [...meld];
}

/**
 * Her taşın per içinde temsil ettiği yüz değeri.
 * Gerçek okey (wild) için boşluğu / uç uzatmayı çözer.
 */
export function assignMeldFaces(
  meld: Tile[],
  okey: OkeyRef,
): ({ color: TileColor; number: number } | null)[] {
  if (!isValidMeld(meld, okey)) return meld.map(() => null);

  // Seri öncelikli (10-OK-12); yalnızca seri değilse grup
  if (isSet(meld, okey) && !isRun(meld, okey)) {
    const roles = meld.map((t) => fixedRole(t, okey));
    const number =
      roles.find((r) => r)?.number ?? okey?.number ?? 1;
    const used = new Set(
      roles.filter((r): r is { color: TileColor; number: number } => !!r).map(
        (r) => r.color,
      ),
    );
    const free = COLORS.filter((c) => !used.has(c));
    let fi = 0;
    return roles.map((r) => {
      if (r) return r;
      const c = free[fi++];
      return c ? { color: c, number } : null;
    });
  }

  // Run — önce boşluklar (10-OK-12 → OK=11), sonra uç uzatmaları
  const roles = meld.map((t) => fixedRole(t, okey));
  const fixed = roles.filter(
    (r): r is { color: TileColor; number: number } => !!r,
  );
  if (fixed.length === 0) {
    const color = okey?.color ?? 'red';
    return meld.map((_, i) => ({ color, number: Math.min(13, i + 1) }));
  }

  const color = fixed[0].color;
  const nums = [...new Set(fixed.map((f) => f.number))].sort((a, b) => a - b);
  const wildIdxs = roles
    .map((r, i) => (r ? -1 : i))
    .filter((i) => i >= 0);
  const wildCount = wildIdxs.length;

  let gaps = 0;
  for (let i = 1; i < nums.length; i++) gaps += nums[i] - nums[i - 1] - 1;

  // Boşluklar zorunlu; kalan jokerler uçlara (önce sola sığdığı kadar, sonra sağa)
  const extra = Math.max(0, wildCount - gaps);
  let left = Math.min(extra, nums[0] - 1);
  let right = extra - left;
  if (nums[nums.length - 1] + right > 13) {
    const overflow = nums[nums.length - 1] + right - 13;
    right -= overflow;
    left = Math.min(nums[0] - 1, left + overflow);
  }

  const occupied = new Set(nums);
  const needPool: number[] = [];
  // 1) Ara boşluklar (öncelik)
  for (let n = nums[0]; n <= nums[nums.length - 1]; n++) {
    if (!occupied.has(n)) needPool.push(n);
  }
  // 2) Sol uzatma (yüksekten düşüğe — normalize sıralayacak)
  for (let k = 0; k < left; k++) needPool.push(nums[0] - 1 - k);
  // 3) Sağ uzatma
  for (let k = 0; k < right; k++) needPool.push(nums[nums.length - 1] + 1 + k);

  needPool.sort((a, b) => a - b);

  // Jokerlere sırayla ata (görsel sıra normalizeMeld ile düzelir)
  const wildFaceByIndex = new Map<number, number>();
  wildIdxs.forEach((wi, order) => {
    wildFaceByIndex.set(wi, needPool[order]);
  });

  return roles.map((r, i) => {
    if (r) return r;
    const n = wildFaceByIndex.get(i);
    return n != null ? { color, number: n } : null;
  });
}

/** Taşı perine eklemeyi dene; geçerli yeni (normalize) per döner. */
export function tryAttachTile(
  meld: Tile[],
  tile: Tile,
  okey: OkeyRef,
): Tile[] | null {
  if (meld.some((t) => t.id === tile.id)) return null;
  // Önce uçlara / sete eklemeyi dene (normalize sonrası)
  const ordered = normalizeMeld(meld, okey);
  const candidates: Tile[][] = [
    [...ordered, tile],
    [tile, ...ordered],
  ];
  // Araya (boşluk doldurma — nadir; jokerli seride) — tüm konumlar
  for (let i = 0; i <= ordered.length; i++) {
    candidates.push([...ordered.slice(0, i), tile, ...ordered.slice(i)]);
  }
  for (const next of candidates) {
    if (isValidMeld(next, okey)) return normalizeMeld(next, okey);
  }
  return null;
}

/**
 * Perdeki gerçek okeyi, temsil ettiği taşla değiştir.
 * Replacement, okeyin doldurduğu yüz değeriyle eşleşmeli (seride rastgele uç değil).
 */
export function tryTakeOkeyFromMeld(
  meld: Tile[],
  replacement: Tile,
  okey: OkeyRef,
): { nextMeld: Tile[]; taken: Tile } | null {
  if (isWildOkey(replacement, okey)) return null;

  const repFace = fixedRole(replacement, okey);
  if (!repFace) {
    // ★ sahte okey — yalnızca okey yüzüyle değişir
    if (!replacement.isJoker || !okey) return null;
  }
  const want = repFace ?? { color: okey!.color, number: okey!.number };

  const faces = assignMeldFaces(meld, okey);
  for (let i = 0; i < meld.length; i++) {
    if (!isWildOkey(meld[i], okey)) continue;
    const face = faces[i];
    if (!face) continue;
    if (face.color !== want.color || face.number !== want.number) continue;

    const taken = meld[i];
    const nextMeld = normalizeMeld(
      meld.map((t, idx) => (idx === i ? replacement : t)),
      okey,
    );
    if (!isValidMeld(nextMeld, okey)) continue;
    // Okey çıkmış olmalı
    if (nextMeld.some((t) => t.id === taken.id)) continue;
    return { nextMeld, taken };
  }
  return null;
}

export function meldHasWildOkey(meld: Tile[], okey: OkeyRef): boolean {
  return meld.some((t) => isWildOkey(t, okey));
}

/** Eldeki taşlardan bu per için okey almaya uygun olanlar. */
export function findOkeyReplacements(
  meld: Tile[],
  hand: Tile[],
  okey: OkeyRef,
): Tile[] {
  if (!meldHasWildOkey(meld, okey)) return [];
  return hand.filter((t) => tryTakeOkeyFromMeld(meld, t, okey) !== null);
}

/** Per puanı: joker yerine geçtiği sayı kadar; ★ okey sayısı kadar. */
export function meldPoints(tiles: Tile[], okey: OkeyRef): number {
  if (!isValidMeld(tiles, okey)) {
    return tiles.reduce((sum, t) => sum + tilePoints(t, okey), 0);
  }

  // Seri: sabitlerden aralığı doldur, jokerler boşluk/uzatma
  const fixed: { color: TileColor; number: number }[] = [];
  let wilds = 0;
  for (const t of tiles) {
    const role = fixedRole(t, okey);
    if (role === null) wilds += 1;
    else fixed.push(role);
  }

  if (isSet(tiles, okey)) {
    const n =
      fixed[0]?.number ??
      (wilds > 0 ? (okey?.number ?? 13) : 0);
    return tiles.length * n;
  }

  // Run scoring: sum of consecutive numbers covering fixed + wilds
  if (fixed.length === 0) {
    // Tüm joker — ortalama okey değeri civarı
    const n = okey?.number ?? 7;
    return tiles.reduce((s, _, i) => s + Math.min(13, Math.max(1, n - 1 + i)), 0);
  }

  const nums = fixed.map((f) => f.number).sort((a, b) => a - b);
  let gaps = 0;
  for (let i = 1; i < nums.length; i++) gaps += nums[i] - nums[i - 1] - 1;
  const extra = wilds - gaps;

  let start = nums[0];
  let end = nums[nums.length - 1];
  // Uzatmayı mümkün olduğunca dengeli 1..13 içine yay
  let left = Math.min(extra, start - 1);
  let right = extra - left;
  if (end + right > 13) {
    const overflow = end + right - 13;
    right -= overflow;
    left = Math.min(start - 1, left + overflow);
  }
  start -= left;
  end += right;

  let sum = 0;
  for (let n = start; n <= end; n++) sum += n;
  return sum;
}

/** Greedy partition of hand into valid melds; leftover tiles remain. */
export function findBestMelds(hand: Tile[], okey: OkeyRef): MeldsResult {
  const best: MeldsResult = {
    valid: false,
    melds: [],
    leftover: [...hand],
    points: 0,
  };

  const search = (remaining: Tile[], melds: Meld[], points: number): void => {
    if (
      points > best.points ||
      (points === best.points && remaining.length < best.leftover.length)
    ) {
      best.melds = melds.map((m) => [...m]);
      best.leftover = [...remaining];
      best.points = points;
      best.valid = remaining.length === 0;
    }

    if (remaining.length < 3) return;

    const candidates = generateCandidateMelds(remaining, okey).slice(0, 50);

    for (const meld of candidates) {
      const ids = new Set(meld.map((t) => t.id));
      const next = remaining.filter((t) => !ids.has(t.id));
      search(next, [...melds, meld], points + meldPoints(meld, okey));
    }
  };

  search(hand, [], 0);
  return best;
}

function generateCandidateMelds(hand: Tile[], okey: OkeyRef): Meld[] {
  const results: Meld[] = [];
  const wilds = hand.filter((t) => isWildOkey(t, okey));
  // ★ ve okey belirlenmeden önceki jokerler: joker havuzu
  const sahtes = hand.filter((t) => t.isJoker);
  const normals = hand.filter((t) => !t.isJoker && !isWildOkey(t, okey));

  // Okey yoksa ★'ları da wild say (dağıtım öncesi güvenlik)
  const jokerPool = okey ? wilds : [...wilds, ...sahtes];
  const sahteAsFixed = okey ? sahtes : [];

  // Sets by number
  for (let n = 1; n <= 13; n++) {
    const same = normals.filter((t) => t.number === n);
    const byColor = new Map<TileColor, Tile>();
    for (const t of same) {
      if (!byColor.has(t.color as TileColor)) {
        byColor.set(t.color as TileColor, t);
      }
    }

    // Sahte okey bu sayıda mı?
    const sahteHere =
      okey && okey.number === n && !byColor.has(okey.color)
        ? sahteAsFixed
        : [];

    const unique = [...byColor.values()];
    const fixedMax = unique.length + sahteHere.length;
    for (
      let size = 3;
      size <= Math.min(4, fixedMax + jokerPool.length);
      size++
    ) {
      for (let takeSahte = 0; takeSahte <= sahteHere.length; takeSahte++) {
        for (const combo of combinations(
          unique,
          Math.min(size - takeSahte, unique.length),
        )) {
          const needWild = size - combo.length - takeSahte;
          if (needWild < 0 || needWild > jokerPool.length) continue;
          const meld = [
            ...combo,
            ...sahteHere.slice(0, takeSahte),
            ...jokerPool.slice(0, needWild),
          ];
          if (meld.length === size && isValidMeld(meld, okey)) {
            results.push(meld);
          }
        }
      }
    }
  }

  // Runs by color
  for (const color of COLORS) {
    const colored = normals
      .filter((t) => t.color === color)
      .sort((a, b) => a.number - b.number);
    const uniq: Tile[] = [];
    const seen = new Set<number>();
    for (const t of colored) {
      if (!seen.has(t.number)) {
        seen.add(t.number);
        uniq.push(t);
      }
    }

    // Sahte okey bu renkte okey sayısı olarak eklenebilir
    const sahteHere =
      okey && okey.color === color && !seen.has(okey.number)
        ? sahteAsFixed
        : [];

    const withSahteOptions: Tile[][] = sahteHere.length
      ? [
          uniq,
          [...uniq, ...sahteHere.slice(0, 1)].sort(
            (a, b) =>
              (fixedRole(a, okey)?.number ?? 0) -
              (fixedRole(b, okey)?.number ?? 0),
          ),
          sahteHere.length > 1
            ? [...uniq, ...sahteHere.slice(0, 2)].sort(
                (a, b) =>
                  (fixedRole(a, okey)?.number ?? 0) -
                  (fixedRole(b, okey)?.number ?? 0),
              )
            : null,
        ].filter(Boolean) as Tile[][]
      : [uniq];

    for (const base of withSahteOptions) {
      for (let i = 0; i < base.length; i++) {
        for (let j = i + 2; j < base.length; j++) {
          const slice = base.slice(i, j + 1);
          const nums = slice
            .map((t) => fixedRole(t, okey)!.number)
            .sort((a, b) => a - b);
          const span = nums[nums.length - 1] - nums[0] + 1;
          const gaps = span - slice.length;
          if (gaps > jokerPool.length) continue;
          if (span > 13) continue;
          for (let extra = 0; extra <= jokerPool.length - gaps; extra++) {
            const extended = [
              ...slice,
              ...jokerPool.slice(0, gaps + extra),
            ];
            if (extended.length >= 3 && isValidMeld(extended, okey)) {
              results.push(extended);
            }
          }
        }
      }

      for (let i = 0; i < base.length; i++) {
        for (let len = 3; len <= 6; len++) {
          for (
            let need = 0;
            need <= Math.min(jokerPool.length, len - 1);
            need++
          ) {
            const take = len - need;
            if (take < 1 || i + take > base.length) continue;
            const slice = base.slice(i, i + take);
            const meld = [...slice, ...jokerPool.slice(0, need)];
            if (isValidMeld(meld, okey)) results.push(meld);
          }
        }
      }
    }

    // Sadece joker + sahte ile kısa seriler (az sabit)
    if (jokerPool.length >= 1 && uniq.length >= 1) {
      for (let i = 0; i < uniq.length; i++) {
        for (let w = 1; w <= Math.min(2, jokerPool.length); w++) {
          const meld = [uniq[i], ...jokerPool.slice(0, w)];
          if (sahteHere[0]) {
            const withSahte = [...meld, sahteHere[0]];
            if (isValidMeld(withSahte, okey)) results.push(withSahte);
          }
          if (meld.length >= 3 && isValidMeld(meld, okey)) results.push(meld);
        }
      }
    }
  }

  const seenSig = new Set<string>();
  return results.filter((m) => {
    const sig = m
      .map((t) => t.id)
      .sort()
      .join('|');
    if (seenSig.has(sig)) return false;
    seenSig.add(sig);
    return true;
  });
}

function combinations<T>(arr: T[], k: number): T[][] {
  if (k <= 0) return [[]];
  if (k > arr.length) return [];
  const out: T[][] = [];
  const helper = (start: number, path: T[]) => {
    if (path.length === k) {
      out.push([...path]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      path.push(arr[i]);
      helper(i + 1, path);
      path.pop();
    }
  };
  helper(0, []);
  return out;
}

export function canOpen(
  hand: Tile[],
  okey: OkeyRef,
  threshold = 101,
): MeldsResult | null {
  const result = findBestMelds(hand, okey);
  if (result.points >= threshold && result.melds.length > 0) return result;
  return null;
}

/**
 * Yerden alma: o taş eline gelince açılış/per mümkün olmalı
 * ve yerden alınan taş o perlerin içinde kullanılmalı.
 * İlk açılış 101; açılmış elde ek per (eşik 1).
 */
export function canTakeDiscardTile(
  hand: Tile[],
  hasOpened: boolean,
  tile: Tile,
  okey: OkeyRef,
): boolean {
  const withTile = [...hand, tile];
  const threshold = hasOpened ? 1 : 101;
  const result = canOpen(withTile, okey, threshold);
  if (!result) return false;
  return result.melds.some((meld) => meld.some((t) => t.id === tile.id));
}

export function handPenalty(hand: Tile[], okey: OkeyRef): number {
  return hand.reduce((sum, t) => {
    // Gerçek okey elde kalırsa ağır ceza
    if (isWildOkey(t, okey)) return sum + 101;
    // ★ sahte okey = okey yüz değeri
    if (t.isJoker) return sum + (okey?.number ?? 13);
    return sum + t.number;
  }, 0);
}

export function nextOkeyFromIndicator(indicator: Tile): {
  color: TileColor;
  number: number;
} {
  if (indicator.isJoker) {
    return { color: 'red', number: 1 };
  }
  return {
    color: indicator.color as TileColor,
    number: nextNumber(indicator.number),
  };
}
