import { findMeme, isMemePayload, MemeSticker } from './MemeStickers';

interface Props {
  emoji: string;
  animKey: number | string;
}

/** Oyuncu üzerinde 3 sn görünen masa tepkisi (emoji veya mim görseli). */
export function ReactionBubble({ emoji, animKey }: Props) {
  const meme = isMemePayload(emoji) ? findMeme(emoji) : undefined;

  return (
    <div
      className={`react-bubble ${meme ? 'react-bubble--meme' : ''}`}
      key={animKey}
      role="img"
      aria-label={meme?.label ?? emoji}
    >
      {meme ? (
        <MemeSticker meme={meme} size="lg" />
      ) : (
        <span className="react-bubble__emoji">{emoji}</span>
      )}
    </div>
  );
}
