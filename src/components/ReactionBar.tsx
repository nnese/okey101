import { MEME_REACTIONS, MemeSticker } from './MemeStickers';

export const TABLE_REACTIONS = [
  { emoji: '😂', label: 'Kahkaha' },
  { emoji: '😄', label: 'Gülen' },
  { emoji: '😉', label: 'Göz kırp' },
  { emoji: '😎', label: 'Havalı' },
  { emoji: '😮', label: 'Şaşkın' },
  { emoji: '😠', label: 'Kızgın' },
  { emoji: '😢', label: 'Ağlayan' },
  { emoji: '😔', label: 'Üzgün' },
  { emoji: '🤔', label: 'Düşünüyor' },
  { emoji: '👏', label: 'Alkış' },
] as const;

interface Props {
  onReact: (emoji: string) => void;
  disabled?: boolean;
}

export function ReactionBar({ onReact, disabled }: Props) {
  return (
    <div className="react-bar" role="group" aria-label="Masa tepkileri">
      <span className="react-bar__label">Tepki</span>
      {TABLE_REACTIONS.map((r) => (
        <button
          key={r.emoji}
          type="button"
          className="react-bar__btn"
          title={r.label}
          aria-label={r.label}
          disabled={disabled}
          onClick={() => onReact(r.emoji)}
        >
          {r.emoji}
        </button>
      ))}

      <span className="react-bar__sep" aria-hidden />
      <span className="react-bar__label">Meme</span>
      {MEME_REACTIONS.map((m) => (
        <button
          key={m.id}
          type="button"
          className="react-bar__btn react-bar__btn--meme"
          title={m.label}
          aria-label={m.label}
          disabled={disabled}
          onClick={() => onReact(m.payload)}
        >
          <MemeSticker meme={m} size="sm" />
        </button>
      ))}
    </div>
  );
}
