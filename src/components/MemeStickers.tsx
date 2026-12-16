/** Masa meme tepkileri — emoji değil, kısa sticker kartları. */

export interface MemeReaction {
  id: string;
  label: string;
  /** Gönderilen payload: meme:<id> */
  payload: string;
  caption: string;
  tone: 'gold' | 'red' | 'green' | 'blue' | 'dark';
}

export const MEME_REACTIONS: MemeReaction[] = [
  {
    id: 'hadi-ya',
    label: 'Hadi ya',
    payload: 'meme:hadi-ya',
    caption: 'HADİ YA',
    tone: 'gold',
  },
  {
    id: 'yine-mi',
    label: 'Yine mi',
    payload: 'meme:yine-mi',
    caption: 'YİNE Mİ',
    tone: 'red',
  },
  {
    id: 'efsane',
    label: 'Efsane',
    payload: 'meme:efsane',
    caption: 'EFSANE',
    tone: 'green',
  },
  {
    id: 'gg-ez',
    label: 'GG EZ',
    payload: 'meme:gg-ez',
    caption: 'GG EZ',
    tone: 'blue',
  },
  {
    id: 'rip',
    label: 'Rip',
    payload: 'meme:rip',
    caption: 'F',
    tone: 'dark',
  },
  {
    id: 'cope',
    label: 'Cope',
    payload: 'meme:cope',
    caption: 'COPE',
    tone: 'red',
  },
  {
    id: 'bruh',
    label: 'Bruh',
    payload: 'meme:bruh',
    caption: 'BRUH',
    tone: 'dark',
  },
  {
    id: 'nice',
    label: 'Nice',
    payload: 'meme:nice',
    caption: 'NICE',
    tone: 'green',
  },
];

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
  return MEME_REACTIONS.find((m) => m.id === id);
}

/** Tepki balonunda / çubukta görünen meme kartı. */
export function MemeSticker({
  meme,
  size = 'md',
}: {
  meme: MemeReaction;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span
      className={`meme-sticker meme-sticker--${meme.tone} meme-sticker--${size}`}
      role="img"
      aria-label={meme.label}
    >
      <span className="meme-sticker__cap">{meme.caption}</span>
    </span>
  );
}
