import { useCallback, useEffect, useRef, useState } from 'react';
import type { Tile } from '../game/types';

export type DragSource = 'hand' | 'stock' | 'discard' | 'pocket';
export type DropZone = 'hand' | 'discard' | 'stock' | 'meld' | null;

export interface ActiveDrag {
  source: DragSource;
  tile: Tile | null;
  handIndex: number | null; // slot index
  x: number;
  y: number;
  over: DropZone;
  handOverIndex: number | null; // slot index
  meldOwnerId: number | null;
  meldIndex: number | null;
}

interface StartArgs {
  source: DragSource;
  tile: Tile | null;
  handIndex?: number;
  clientX: number;
  clientY: number;
  pointerId: number;
  target: Element;
}

const THRESHOLD = 8;

function dropInfoFromPoint(x: number, y: number): {
  over: DropZone;
  meldOwnerId: number | null;
  meldIndex: number | null;
} {
  const els = document.elementsFromPoint(x, y);
  for (const el of els) {
    if (!(el instanceof HTMLElement)) continue;
    const zone = el.closest('[data-drop-zone]') as HTMLElement | null;
    if (!zone) continue;
    const name = zone.dataset.dropZone;
    if (name === 'meld') {
      return {
        over: 'meld',
        meldOwnerId: Number(zone.dataset.meldOwner),
        meldIndex: Number(zone.dataset.meldIndex),
      };
    }
    if (name === 'hand' || name === 'discard' || name === 'stock') {
      return { over: name, meldOwnerId: null, meldIndex: null };
    }
  }
  return { over: null, meldOwnerId: null, meldIndex: null };
}

function slotIndexFromPoint(x: number, y: number): number | null {
  const rack = document.querySelector('[data-drop-zone="hand"]');
  if (!rack) return null;
  const items = [...rack.querySelectorAll<HTMLElement>('[data-slot-index]')];
  if (items.length === 0) return 0;

  let best = 0;
  let bestDist = Infinity;
  for (const el of items) {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist < bestDist) {
      bestDist = dist;
      best = Number(el.dataset.slotIndex);
    }
  }
  return best;
}

export interface TableDragHandlers {
  drag: ActiveDrag | null;
  begin: (args: StartArgs) => void;
}

export function useTableDrag(opts: {
  canArrange: boolean;
  canDraw: boolean;
  canDiscard: boolean;
  canAttach: boolean;
  onSelectHand: (tileId: string) => void;
  onReorderHand: (fromSlot: number, toSlot: number) => void;
  onDiscardHand: (tileId: string) => void;
  onDrawStock: (slotIndex?: number) => void;
  onDrawDiscard: (slotIndex?: number) => void;
  onAttachToMeld: (tileId: string, ownerId: number, meldIndex: number) => void;
  onAttachPocket?: (tileId: string, ownerId: number, meldIndex: number) => void;
  onUnpocketTo?: (tileId: string, slotIndex: number) => void;
  /** Bırakılan noktaya en yakın, taşın işlenebileceği per */
  resolveMeld?: (
    tileId: string,
    x: number,
    y: number,
  ) => { ownerId: number; meldIndex: number } | null;
}): TableDragHandlers {
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const session = useRef<{
    source: DragSource;
    tile: Tile | null;
    handIndex: number | null;
    startX: number;
    startY: number;
    active: boolean;
    pointerId: number;
  } | null>(null);

  const resolveDrop = useCallback(
    (d: { source: DragSource; tile: Tile | null }, x: number, y: number) => {
      const info = dropInfoFromPoint(x, y);
      const o = optsRef.current;
      if (
        (d.source === 'hand' || d.source === 'pocket') &&
        d.tile &&
        o.canAttach &&
        o.resolveMeld &&
        (info.over === 'meld' || info.over === null)
      ) {
        const near = o.resolveMeld(d.tile.id, x, y);
        if (near) return { over: 'meld' as DropZone, meldOwnerId: near.ownerId, meldIndex: near.meldIndex };
        if (info.over === 'meld') return { over: null as DropZone, meldOwnerId: null, meldIndex: null };
      }
      return info;
    },
    [],
  );

  const finish = useCallback((clientX: number, clientY: number) => {
    const d = session.current;
    session.current = null;
    setDrag(null);
    if (!d) return;

    const o = optsRef.current;
    const { over, meldOwnerId, meldIndex } = resolveDrop(d, clientX, clientY);
    const slotIdx = slotIndexFromPoint(clientX, clientY);

    if (!d.active) {
      if (d.source === 'hand' && d.tile) o.onSelectHand(d.tile.id);
      else if (d.source === 'pocket' && d.tile) o.onUnpocketTo?.(d.tile.id, -1);
      else if (d.source === 'stock' && o.canDraw) o.onDrawStock();
      else if (d.source === 'discard' && o.canDraw) o.onDrawDiscard();
      return;
    }

    if (d.source === 'pocket' && d.tile) {
      if (over === 'meld' && o.canAttach && meldOwnerId != null && meldIndex != null) {
        o.onAttachPocket?.(d.tile.id, meldOwnerId, meldIndex);
        return;
      }
      if (over === 'hand' && slotIdx !== null) o.onUnpocketTo?.(d.tile.id, slotIdx);
      return;
    }

    if (d.source === 'hand' && d.tile && d.handIndex !== null) {
      if (
        over === 'meld' &&
        o.canAttach &&
        meldOwnerId != null &&
        meldIndex != null &&
        !Number.isNaN(meldOwnerId) &&
        !Number.isNaN(meldIndex)
      ) {
        o.onAttachToMeld(d.tile.id, meldOwnerId, meldIndex);
        return;
      }
      if (over === 'discard' && o.canDiscard) {
        o.onDiscardHand(d.tile.id);
        return;
      }
      if (over === 'hand' && slotIdx !== null && slotIdx !== d.handIndex) {
        o.onReorderHand(d.handIndex, slotIdx);
      }
      return;
    }

    if (d.source === 'stock' && over === 'hand' && o.canDraw) {
      o.onDrawStock(slotIdx ?? undefined);
      return;
    }

    if (d.source === 'discard' && over === 'hand' && o.canDraw) {
      o.onDrawDiscard(slotIdx ?? undefined);
    }
  }, [resolveDrop]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = session.current;
      if (!d || d.pointerId !== e.pointerId) return;

      const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
      if (!d.active && dist >= THRESHOLD) d.active = true;
      if (!d.active) return;

      const { over, meldOwnerId, meldIndex } = resolveDrop(d, e.clientX, e.clientY);
      const handOverIndex =
        over === 'hand' ? slotIndexFromPoint(e.clientX, e.clientY) : null;

      setDrag({
        source: d.source,
        tile: d.tile,
        handIndex: d.handIndex,
        x: e.clientX,
        y: e.clientY,
        over,
        handOverIndex,
        meldOwnerId,
        meldIndex,
      });

      e.preventDefault();
    };

    const onUp = (e: PointerEvent) => {
      const d = session.current;
      if (!d || d.pointerId !== e.pointerId) return;
      finish(e.clientX, e.clientY);
    };

    const onCancel = (e: PointerEvent) => {
      const d = session.current;
      if (!d || d.pointerId !== e.pointerId) return;
      session.current = null;
      setDrag(null);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [finish, resolveDrop]);

  const begin = useCallback((args: StartArgs) => {
    const o = optsRef.current;
    if ((args.source === 'hand' || args.source === 'pocket') && !o.canArrange) return;
    if (args.source === 'stock' && !o.canDraw) return;
    if (args.source === 'discard' && !o.canDraw) return;

    try {
      (args.target as HTMLElement).setPointerCapture?.(args.pointerId);
    } catch {
      /* ignore */
    }

    session.current = {
      source: args.source,
      tile: args.tile,
      handIndex: args.handIndex ?? null,
      startX: args.clientX,
      startY: args.clientY,
      active: false,
      pointerId: args.pointerId,
    };
  }, []);

  return { drag, begin };
}
