import type { Tile } from './types';

/** styles.css --rack-cols ile aynı olmalı */
export const RACK_COLS = 17;
export const RACK_ROWS = 2;
export const RACK_SIZE = RACK_COLS * RACK_ROWS;

export function emptyRack(): (string | null)[] {
  return Array.from({ length: RACK_SIZE }, () => null);
}

/** Eli alta soldan sağa, sonra üste yerleştir (boş kenarlar kalsın diye sıkışık değil — soldan doldur). */
export function packHandToRack(hand: Tile[]): (string | null)[] {
  const slots = emptyRack();
  // Önce alt satır (row 1), sonra üst (row 0) — klasik istaka hissi
  const order: number[] = [];
  for (let c = 0; c < RACK_COLS; c++) order.push(RACK_COLS + c); // bottom
  for (let c = 0; c < RACK_COLS; c++) order.push(c); // top

  let i = 0;
  for (const tile of hand) {
    if (i >= order.length) break;
    slots[order[i++]] = tile.id;
  }
  return slots;
}

/**
 * Grupları (per/çift/renk) alt satırdan başlayarak aralarında bir boş slotla diz.
 * Grup satıra sığmıyorsa üst satıra geçer; hiç sığmazsa boşluksuz dizime düşer.
 */
export function packGroupsToRack(groups: Tile[][]): (string | null)[] {
  const list = groups.filter((g) => g.length > 0);
  const rows = [1, 0];

  const attempt = (keepWhole: boolean): (string | null)[] | null => {
    const slots = emptyRack();
    let r = 0;
    let col = 0;
    for (const group of list) {
      let start = col === 0 ? 0 : col + 1;
      if (keepWhole && group.length <= RACK_COLS && start + group.length > RACK_COLS) {
        r += 1;
        start = 0;
      }
      col = start;
      for (const tile of group) {
        if (col >= RACK_COLS) {
          r += 1;
          col = 0;
        }
        if (r >= rows.length) return null;
        slots[rows[r] * RACK_COLS + col] = tile.id;
        col += 1;
      }
    }
    return slots;
  };

  return attempt(true) ?? attempt(false) ?? packHandToRack(list.flat());
}

export function firstEmptySlot(slots: (string | null)[]): number {
  // Alt satır soldan, sonra üst
  for (let c = 0; c < RACK_COLS; c++) {
    const i = RACK_COLS + c;
    if (slots[i] === null) return i;
  }
  for (let c = 0; c < RACK_COLS; c++) {
    if (slots[c] === null) return c;
  }
  return -1;
}

export function removeIdFromSlots(
  slots: (string | null)[],
  id: string,
): (string | null)[] {
  return slots.map((s) => (s === id ? null : s));
}

export function addIdToSlots(
  slots: (string | null)[],
  id: string,
): (string | null)[] {
  const next = removeIdFromSlots(slots, id);
  const empty = firstEmptySlot(next);
  if (empty < 0) {
    next[RACK_SIZE - 1] = id;
    return next;
  }
  next[empty] = id;
  return next;
}

/** Çekilen taşı seçilen slota koy; doluysa oradaki taşla yer değiştir. */
export function placeIdInSlot(
  slots: (string | null)[],
  id: string,
  slotIndex: number,
): (string | null)[] {
  const next = removeIdFromSlots(slots, id);
  if (slotIndex < 0 || slotIndex >= next.length) {
    return addIdToSlots(slots, id);
  }
  const occupant = next[slotIndex];
  next[slotIndex] = id;
  if (occupant !== null) {
    const empty = firstEmptySlot(next);
    if (empty >= 0) next[empty] = occupant;
  }
  return next;
}

export function moveRackSlot(
  slots: (string | null)[],
  from: number,
  to: number,
): (string | null)[] {
  if (from === to) return slots;
  if (from < 0 || to < 0 || from >= slots.length || to >= slots.length) {
    return slots;
  }
  const next = [...slots];
  const moving = next[from];
  if (moving === null) return slots;

  if (next[to] === null) {
    next[to] = moving;
    next[from] = null;
  } else {
    // Yer değiştir
    next[from] = next[to];
    next[to] = moving;
  }
  return next;
}

/** Slot sırasına göre eli yeniden diz (oyun mantığı için). */
export function handFromSlots(
  hand: Tile[],
  slots: (string | null)[],
): Tile[] {
  const byId = new Map(hand.map((t) => [t.id, t]));
  const ordered: Tile[] = [];
  for (const id of slots) {
    if (!id) continue;
    const t = byId.get(id);
    if (t) {
      ordered.push(t);
      byId.delete(id);
    }
  }
  for (const t of byId.values()) ordered.push(t);
  return ordered;
}

export function rowCol(index: number): { row: number; col: number } {
  return { row: Math.floor(index / RACK_COLS), col: index % RACK_COLS };
}
