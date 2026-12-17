/** Masa meme tepkileri — public/mim görselleri otomatik yüklenir. */

import mimFiles from 'virtual:mim-files';

const base = import.meta.env.BASE_URL || './';

export interface MemeReaction {
  id: string;
  label: string;
  /** Gönderilen payload: meme:<id> */
  payload: string;
  src: string;
}

function idFromFile(file: string): string {
  return file.replace(/\.[^.]+$/, '');
}

function labelFromId(id: string): string {
  if (!id) return 'Mim';
  return id
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function memeFromFile(file: string): MemeReaction {
  const id = idFromFile(file);
  return {
    id,
    label: labelFromId(id),
    payload: `meme:${id}`,
    src: `${base}mim/${file}`,
  };
}

/** public/mim içindeki jpg/png/webp/gif — klasöre ekleyince otomatik gelir. */
export const MEME_REACTIONS: MemeReaction[] = mimFiles.map(memeFromFile);

export function isMemePayload(value: string): boolean {
  return value.startsWith('meme:');
}

export function memeIdFromPayload(value: string): string | null {
  if (!isMemePayload(value)) return null;
  return value.slice('meme:'.length);
}

export function findMeme(payloadOrId: string): MemeReaction | undefined {
  const id = isMemePayload(payloadOrId)
    ? memeIdFromPayload(payloadOrId)!
    : payloadOrId;
  const known = MEME_REACTIONS.find((m) => m.id === id);
  if (known) return known;
  // Eski / eşzamanlı olmayan istemciler için uzantı tahmini
  if (!id) return undefined;
  return {
    id,
    label: labelFromId(id),
    payload: `meme:${id}`,
    src: `${base}mim/${id}.jpg`,
  };
}

/** Tepki balonunda / çubukta görünen meme görseli. */
export function MemeSticker({
  meme,
  size = 'md',
}: {
  meme: MemeReaction;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <img
      className={`meme-sticker meme-sticker--img meme-sticker--${size}`}
      src={meme.src}
      alt={meme.label}
      draggable={false}
    />
  );
}
