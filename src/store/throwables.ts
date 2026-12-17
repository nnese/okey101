import { useCallback, useEffect, useState } from 'react';

/** Çarpma efekti türü — animasyon buna göre seçilir. */
export type ThrowKind = 'splat' | 'smash' | 'bounce' | 'flower' | 'confetti';

export interface Throwable {
  id: string;
  name: string;
  emoji: string;
  kind: ThrowKind;
  /** Lekenin / parçaların rengi */
  color: string;
  blurb: string;
}

export const THROWABLES: Throwable[] = [
  { id: 'domates', name: 'Domates', emoji: '🍅', kind: 'splat', color: '#e0352b', blurb: 'Istakaya şap diye yapışır.' },
  { id: 'yumurta', name: 'Yumurta', emoji: '🥚', kind: 'splat', color: '#f4c430', blurb: 'Kırılır, sarısı akar.' },
  { id: 'karpuz', name: 'Karpuz', emoji: '🍉', kind: 'smash', color: '#e8445a', blurb: 'Parçalara ayrılır, çekirdekler saçılır.' },
  { id: 'pasta', name: 'Pasta', emoji: '🥧', kind: 'splat', color: '#f6e7c8', blurb: 'Kremalı sürpriz.' },
  { id: 'ayakkabi', name: 'Ayakkabı', emoji: '👟', kind: 'bounce', color: '#9aa3ad', blurb: 'Çarpıp seker, istakada kalır.' },
  { id: 'terlik', name: 'Terlik', emoji: '🩴', kind: 'bounce', color: '#7f8a93', blurb: 'Anne terliği klasiği.' },
  { id: 'cicek', name: 'Çiçek', emoji: '💐', kind: 'flower', color: '#f4a6c8', blurb: 'Tebrik buketi.' },
  { id: 'gul', name: 'Gül', emoji: '🌹', kind: 'flower', color: '#d4143a', blurb: 'Kibar bir jest.' },
  { id: 'konfeti', name: 'Konfeti', emoji: '🎉', kind: 'confetti', color: '#ffd54a', blurb: 'Rengarenk patlama.' },
];

export function findThrowable(id: string): Throwable | undefined {
  return THROWABLES.find((t) => t.id === id);
}

/** Günlük ücretsiz hak sayısı (tüm ürünler ortak). */
export const DAILY_FREE_THROWS = 1;
const AD_BASE_SECONDS = 5;
const AD_STEP_SECONDS = 3;
const AD_MAX_SECONDS = 10;

const STORAGE_KEY = 'masa13-throws';
/** Artırılınca herkesin kayıtlı hakları sıfırlanır. */
const USAGE_VERSION = 2;
const CHANGE_EVENT = 'masa13-throws-change';

export interface ThrowUsage {
  /** Yerel tarih (YYYY-MM-DD) */
  day: string;
  /** Bugün yapılan (ilk deneme hariç) fırlatma sayısı */
  used: number;
  /** Mağaza ilk kez görüldü mü (hoş geldin notu) */
  welcomed: boolean;
  /** İlk (hediye) atışı yapılmış ürünler — kalıcı */
  tried: string[];
}

export interface ThrowCost {
  free: boolean;
  adSeconds: number;
  /** Ürünün bir kerelik hediye atışı */
  firstTime: boolean;
}

function todayKey(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function loadThrowUsage(): ThrowUsage {
  const day = todayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThrowUsage> & { v?: number };
      if (parsed.v !== USAGE_VERSION) return { day, used: 0, welcomed: false, tried: [] };
      const welcomed = !!parsed.welcomed;
      const tried = Array.isArray(parsed.tried)
        ? parsed.tried.filter((x): x is string => typeof x === 'string')
        : [];
      const used = parsed.day === day ? Math.max(0, Number(parsed.used) || 0) : 0;
      return { day, used, welcomed, tried };
    }
  } catch {
    /* ignore */
  }
  return { day, used: 0, welcomed: false, tried: [] };
}

function saveThrowUsage(u: ThrowUsage) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...u, v: USAGE_VERSION }));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Günlük bedel (ürünün ilk atışı hariç):
 * günün ilk hakkı ücretsiz; sonra 5 sn, 8 sn, ardından hep 10 sn reklam.
 */
export function nextThrowCost(u: ThrowUsage): ThrowCost {
  if (u.used < DAILY_FREE_THROWS) return { free: true, adSeconds: 0, firstTime: false };
  const paidIndex = u.used - DAILY_FREE_THROWS;
  return {
    free: false,
    adSeconds: Math.min(AD_MAX_SECONDS, AD_BASE_SECONDS + AD_STEP_SECONDS * paidIndex),
    firstTime: false,
  };
}

/** Her ürünün ilk atışı ücretsiz ve reklamsız; günlük hakkı harcamaz. */
export function throwCostFor(u: ThrowUsage, itemId: string): ThrowCost {
  if (!u.tried.includes(itemId)) return { free: true, adSeconds: 0, firstTime: true };
  return nextThrowCost(u);
}

export function useThrowUsage() {
  const [usage, setUsage] = useState<ThrowUsage>(loadThrowUsage);

  useEffect(() => {
    const sync = () => setUsage(loadThrowUsage());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    // Gece yarısı geçince sayaç sıfırlansın
    const id = window.setInterval(sync, 60_000);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
      window.clearInterval(id);
    };
  }, []);

  const recordThrow = useCallback((itemId: string) => {
    const cur = loadThrowUsage();
    if (!cur.tried.includes(itemId)) {
      saveThrowUsage({ ...cur, tried: [...cur.tried, itemId], welcomed: true });
      return;
    }
    saveThrowUsage({ ...cur, used: cur.used + 1, welcomed: true });
  }, []);

  const markWelcomed = useCallback(() => {
    const cur = loadThrowUsage();
    if (cur.welcomed) return;
    saveThrowUsage({ ...cur, welcomed: true });
  }, []);

  const untried = THROWABLES.filter((t) => !usage.tried.includes(t.id)).length;
  const cost = nextThrowCost(usage);

  return {
    usage,
    cost,
    costFor: (itemId: string) => throwCostFor(usage, itemId),
    /** Hiç denenmemiş ürün sayısı (hediye atış) */
    untried,
    anyFree: untried > 0 || cost.free,
    recordThrow,
    markWelcomed,
  };
}

