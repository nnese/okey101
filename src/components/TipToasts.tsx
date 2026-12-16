import type { TipDef } from '../game/rulesContent';

export interface ActiveTip extends TipDef {
  key: number;
}

interface Props {
  tips: ActiveTip[];
  onDismiss: (id: string) => void;
}

export function TipToasts({ tips, onDismiss }: Props) {
  if (tips.length === 0) return null;

  return (
    <div className="tip-stack" aria-live="polite">
      {tips.map((t) => (
        <aside key={t.key} className="tip-toast" role="status">
          <div className="tip-toast__text">
            <strong>{t.title}</strong>
            <p>{t.body}</p>
          </div>
          <button
            type="button"
            className="tip-toast__close"
            aria-label="Kapat"
            onClick={() => onDismiss(t.id)}
          >
            ×
          </button>
        </aside>
      ))}
    </div>
  );
}
