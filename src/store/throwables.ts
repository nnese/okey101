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

const STORAGE_KEY = 'masa13-throws';
const CHANGE_EVENT = 'masa13-throws-change';

export interface ThrowUsage {
  /** Yerel tarih (YYYY-MM-DD) */
  day: string;
  /** Bugün yapılan fırlatma sayısı */
  used: number;
  /** Mağaza ilk kez görüldü mü (hoş geldin notu) */
  welcomed: boolean;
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
      const parsed = JSON.parse(raw) as Partial<ThrowUsage>;
      const welcomed = !!parsed.welcomed;
      if (parsed.day === day) {
        return { day, used: Math.max(0, Number(parsed.used) || 0), welcomed };
      }
      return { day, used: 0, welcomed };
    }
  } catch {
    /* ignore */
  }
  return { day, used: 0, welcomed: false };
}

function saveThrowUsage(u: ThrowUsage) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Bir sonraki fırlatmanın bedeli.
 * Günün ilk hakkı ücretsiz; sonra 5 sn, 8 sn, 11 sn… reklam.
 */
export function nextThrowCost(u: ThrowUsage): { free: boolean; adSeconds: number } {
  if (u.used < DAILY_FREE_THROWS) return { free: true, adSeconds: 0 };
  const paidIndex = u.used - DAILY_FREE_THROWS;
  return { free: false, adSeconds: AD_BASE_SECONDS + AD_STEP_SECONDS * paidIndex };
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

  const recordThrow = useCallback(() => {
    const cur = loadThrowUsage();
    saveThrowUsage({ ...cur, used: cur.used + 1, welcomed: true });
  }, []);

  const markWelcomed = useCallback(() => {
    const cur = loadThrowUsage();
    if (cur.welcomed) return;
    saveThrowUsage({ ...cur, welcomed: true });
  }, []);

  return { usage, cost: nextThrowCost(usage), recordThrow, markWelcomed };
}
