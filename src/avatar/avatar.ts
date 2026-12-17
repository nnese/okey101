import { useCallback, useEffect, useState } from 'react';

export interface AvatarConfig {
  gender: string;
  skin: string;
  hairColor: string;
  hairStyle: string;
  eyeColor: string;
  glasses: string;
  facial: string;
  accessory: string;
  shirt: string;
  makeup: string;
}

export interface AvatarOption {
  id: string;
  label: string;
  color?: string;
}

export const GENDERS: AvatarOption[] = [
  { id: 'erkek', label: 'Erkek' },
  { id: 'kadin', label: 'Kadın' },
];

export const SKIN_TONES: AvatarOption[] = [
  { id: 'porselen', label: 'Porselen', color: '#f8dcc8' },
  { id: 'acik', label: 'Açık', color: '#f1c6a6' },
  { id: 'bugday', label: 'Buğday', color: '#e0a77f' },
  { id: 'esmer', label: 'Esmer', color: '#c48660' },
  { id: 'koyu', label: 'Koyu', color: '#91593a' },
  { id: 'cok-koyu', label: 'Çok koyu', color: '#5e3a25' },
];

export const HAIR_COLORS: AvatarOption[] = [
  { id: 'siyah', label: 'Siyah', color: '#1d1714' },
  { id: 'kahve', label: 'Kahve', color: '#4a2d1b' },
  { id: 'kumral', label: 'Kumral', color: '#7b5433' },
  { id: 'sari', label: 'Sarı', color: '#dcb563' },
  { id: 'kizil', label: 'Kızıl', color: '#b4492a' },
  { id: 'gri', label: 'Gri', color: '#9c9c9c' },
  { id: 'beyaz', label: 'Beyaz', color: '#eeeae2' },
  { id: 'pembe', label: 'Pembe', color: '#e47aa9' },
  { id: 'mavi', label: 'Mavi', color: '#4c7fd8' },
];

export const HAIR_STYLES: AvatarOption[] = [
  { id: 'kisa', label: 'Kısa' },
  { id: 'yandan', label: 'Yandan' },
  { id: 'kivircik', label: 'Kıvırcık' },
  { id: 'uzun', label: 'Uzun' },
  { id: 'bob', label: 'Kâkül/Bob' },
  { id: 'topuz', label: 'Topuz' },
  { id: 'atkuyrugu', label: 'At kuyruğu' },
  { id: 'mohikan', label: 'Mohikan' },
  { id: 'kel', label: 'Kel' },
];

export const EYE_COLORS: AvatarOption[] = [
  { id: 'kahve', label: 'Kahve', color: '#5a371f' },
  { id: 'ela', label: 'Ela', color: '#8a6a2c' },
  { id: 'yesil', label: 'Yeşil', color: '#4a8a4c' },
  { id: 'mavi', label: 'Mavi', color: '#3d7fc6' },
  { id: 'gri', label: 'Gri', color: '#7a8996' },
  { id: 'siyah', label: 'Siyah', color: '#1d1916' },
];

export const GLASSES: AvatarOption[] = [
  { id: 'yok', label: 'Yok' },
  { id: 'yuvarlak', label: 'Yuvarlak' },
  { id: 'kare', label: 'Kare' },
  { id: 'kedi', label: 'Kedi göz' },
  { id: 'gunes', label: 'Güneş' },
];

export const FACIAL: AvatarOption[] = [
  { id: 'yok', label: 'Yok' },
  { id: 'biyik', label: 'Bıyık' },
  { id: 'sakal', label: 'Sakal' },
  { id: 'keci', label: 'Keçi sakal' },
  { id: 'kirli', label: 'Kirli sakal' },
];

export const MAKEUP: AvatarOption[] = [
  { id: 'yok', label: 'Yok' },
  { id: 'ruj', label: 'Ruj' },
  { id: 'allik', label: 'Allık' },
  { id: 'ikisi', label: 'Ruj + allık' },
];

export const ACCESSORIES: AvatarOption[] = [
  { id: 'yok', label: 'Yok' },
  { id: 'kasket', label: 'Kasket' },
  { id: 'fotr', label: 'Fötr' },
  { id: 'bere', label: 'Bere' },
  { id: 'kupe', label: 'Küpe' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'kulaklik', label: 'Kulaklık' },
  { id: 'cicek', label: 'Saç çiçeği' },
  { id: 'tac', label: 'Taç' },
];

export const SHIRTS: AvatarOption[] = [
  { id: 'lacivert', label: 'Lacivert', color: '#26406e' },
  { id: 'bordo', label: 'Bordo', color: '#7c2431' },
  { id: 'yesil', label: 'Yeşil', color: '#2f6b4a' },
  { id: 'hardal', label: 'Hardal', color: '#c79a2e' },
  { id: 'gri', label: 'Gri', color: '#5d6670' },
  { id: 'siyah', label: 'Siyah', color: '#1f2226' },
  { id: 'beyaz', label: 'Beyaz', color: '#e9e6df' },
  { id: 'turuncu', label: 'Turuncu', color: '#d0662f' },
  { id: 'mor', label: 'Mor', color: '#5e3f8f' },
];

export const AVATAR_FIELDS: {
  key: keyof AvatarConfig;
  label: string;
  options: AvatarOption[];
}[] = [
  { key: 'gender', label: 'Cinsiyet', options: GENDERS },
  { key: 'skin', label: 'Ten rengi', options: SKIN_TONES },
  { key: 'hairStyle', label: 'Saç modeli', options: HAIR_STYLES },
  { key: 'hairColor', label: 'Saç rengi', options: HAIR_COLORS },
  { key: 'eyeColor', label: 'Göz rengi', options: EYE_COLORS },
  { key: 'glasses', label: 'Gözlük', options: GLASSES },
  { key: 'facial', label: 'Sakal / bıyık', options: FACIAL },
  { key: 'makeup', label: 'Makyaj', options: MAKEUP },
  { key: 'accessory', label: 'Aksesuar', options: ACCESSORIES },
  { key: 'shirt', label: 'Kıyafet', options: SHIRTS },
];

export const DEFAULT_AVATAR: AvatarConfig = {
  gender: 'erkek',
  skin: 'bugday',
  hairColor: 'kahve',
  hairStyle: 'yandan',
  eyeColor: 'kahve',
  glasses: 'yok',
  facial: 'yok',
  accessory: 'yok',
  shirt: 'lacivert',
  makeup: 'yok',
};

/** AI ve boş koltuk karakterleri */
const PRESETS: Record<string, AvatarConfig> = {
  Ayşe: {
    gender: 'kadin',
    skin: 'acik',
    hairColor: 'kahve',
    hairStyle: 'bob',
    eyeColor: 'ela',
    glasses: 'kare',
    facial: 'yok',
    accessory: 'kupe',
    shirt: 'lacivert',
    makeup: 'ruj',
  },
  Mehmet: {
    gender: 'erkek',
    skin: 'esmer',
    hairColor: 'siyah',
    hairStyle: 'kisa',
    eyeColor: 'kahve',
    glasses: 'yok',
    facial: 'biyik',
    accessory: 'kasket',
    shirt: 'turuncu',
    makeup: 'yok',
  },
  Zeynep: {
    gender: 'kadin',
    skin: 'porselen',
    hairColor: 'kizil',
    hairStyle: 'uzun',
    eyeColor: 'yesil',
    glasses: 'yok',
    facial: 'yok',
    accessory: 'cicek',
    shirt: 'yesil',
    makeup: 'allik',
  },
  Can: {
    gender: 'erkek',
    skin: 'koyu',
    hairColor: 'siyah',
    hairStyle: 'kivircik',
    eyeColor: 'siyah',
    glasses: 'yuvarlak',
    facial: 'kirli',
    accessory: 'kulaklik',
    shirt: 'mor',
    makeup: 'yok',
  },
};

const PRESET_BY_SEAT = ['Can', 'Ayşe', 'Mehmet', 'Zeynep'];

export function presetAvatar(name: string, seat: number): AvatarConfig {
  return PRESETS[name] ?? PRESETS[PRESET_BY_SEAT[seat % 4]] ?? DEFAULT_AVATAR;
}

/** Bilinmeyen / bozuk alanları varsayılana çeker (ağdan gelen veri için). */
export function sanitizeAvatar(raw: unknown): AvatarConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const out = { ...DEFAULT_AVATAR };
  for (const field of AVATAR_FIELDS) {
    const v = src[field.key];
    if (typeof v === 'string' && field.options.some((o) => o.id === v)) {
      out[field.key] = v;
    }
  }
  if (typeof src.gender !== 'string') {
    const feminine =
      out.makeup !== 'yok' || ['uzun', 'bob', 'topuz', 'atkuyrugu'].includes(out.hairStyle);
    out.gender = feminine && out.facial === 'yok' ? 'kadin' : 'erkek';
  }
  return out;
}

export function randomAvatar(): AvatarConfig {
  const out = { ...DEFAULT_AVATAR };
  for (const field of AVATAR_FIELDS) {
    const opts = field.options;
    out[field.key] = opts[Math.floor(Math.random() * opts.length)].id;
  }
  if (out.gender === 'kadin' && Math.random() < 0.9) out.facial = 'yok';
  if (out.gender === 'erkek' && Math.random() < 0.8) out.makeup = 'yok';
  return out;
}

export function optionColor(list: AvatarOption[], id: string): string {
  return (list.find((o) => o.id === id) ?? list[0]).color ?? '#888';
}

const STORAGE_KEY = 'masa13-avatar';
const CHANGE_EVENT = 'masa13-avatar-change';

export function loadAvatar(): AvatarConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return sanitizeAvatar(JSON.parse(raw)) ?? DEFAULT_AVATAR;
  } catch {
    /* ignore */
  }
  return DEFAULT_AVATAR;
}

export function hasSavedAvatar(): boolean {
  try {
    return !!localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
}

export function useMyAvatar() {
  const [avatar, setAvatarState] = useState<AvatarConfig>(loadAvatar);

  useEffect(() => {
    const sync = () => setAvatarState(loadAvatar());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setAvatar = useCallback((next: AvatarConfig) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { avatar, setAvatar };
}
