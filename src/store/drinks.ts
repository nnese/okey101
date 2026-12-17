import { useCallback, useEffect, useState } from 'react';

export type DrinkVessel = 'tulip' | 'glass' | 'cup' | 'small';

export interface Drink {
  id: string;
  name: string;
  /** Tur süresine eklenen saniye (en fazla 10) */
  bonus: number;
  vessel: DrinkVessel;
  liquid: string;
  foam?: string;
  hot: boolean;
  bubbles?: boolean;
}

export const DRINKS: Drink[] = [
  { id: 'cay', name: 'Çay', bonus: 5, vessel: 'tulip', liquid: '#9e2a12', hot: true },
  { id: 'oralet-kivi', name: 'Kivi oralet', bonus: 6, vessel: 'tulip', liquid: '#8fbf3a', hot: true },
  { id: 'oralet-limon', name: 'Limon oralet', bonus: 6, vessel: 'tulip', liquid: '#f2cf3c', hot: true },
  { id: 'oralet-portakal', name: 'Portakal oralet', bonus: 6, vessel: 'tulip', liquid: '#f08a1c', hot: true },
  { id: 'kahve', name: 'Kahve', bonus: 7, vessel: 'cup', liquid: '#5a3420', foam: '#a7774e', hot: true },
  { id: 'turk-kahvesi', name: 'Türk kahvesi', bonus: 8, vessel: 'small', liquid: '#3b2416', foam: '#b88a5e', hot: true },
  { id: 'sahlep', name: 'Sahlep', bonus: 9, vessel: 'cup', liquid: '#efe3cc', foam: '#b06a32', hot: true },
  { id: 'sicak-cikolata', name: 'Sıcak çikolata', bonus: 10, vessel: 'cup', liquid: '#4a2818', foam: '#f4ece0', hot: true },
  { id: 'ayran', name: 'Ayran', bonus: 4, vessel: 'glass', liquid: '#f6f3ea', foam: '#ffffff', hot: false },
  { id: 'gazoz', name: 'Gazoz', bonus: 5, vessel: 'glass', liquid: '#efe2a2', hot: false, bubbles: true },
  { id: 'su', name: 'Su', bonus: 3, vessel: 'glass', liquid: '#bfe3f5', hot: false },
];

export function findDrink(id: string): Drink | undefined {
  return DRINKS.find((d) => d.id === id);
}

export const DRINK_AD_SECONDS = 7;

const STORAGE_KEY = 'masa13-drinks';
const CHANGE_EVENT = 'masa13-drinks-change';

export interface DrinkCost {
  free: boolean;
  adSeconds: number;
  firstTime: boolean;
}

function loadTried(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { tried?: unknown }) : null;
    return Array.isArray(parsed?.tried)
      ? parsed.tried.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveTried(tried: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tried }));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Her içeceğin ilk siparişi ücretsiz ve reklamsız; sonrası hep 7 sn reklam. */
export function useDrinkUsage() {
  const [tried, setTried] = useState<string[]>(loadTried);

  useEffect(() => {
    const sync = () => setTried(loadTried());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const costFor = useCallback(
    (drinkId: string): DrinkCost =>
      tried.includes(drinkId)
        ? { free: false, adSeconds: DRINK_AD_SECONDS, firstTime: false }
        : { free: true, adSeconds: 0, firstTime: true },
    [tried],
  );

  const recordOrder = useCallback((drinkId: string) => {
    const cur = loadTried();
    if (!cur.includes(drinkId)) saveTried([...cur, drinkId]);
  }, []);

  const untried = DRINKS.filter((d) => !tried.includes(d.id)).length;

  return { costFor, recordOrder, untried };
}
