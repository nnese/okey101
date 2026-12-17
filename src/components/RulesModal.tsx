import { RULE_SECTIONS } from '../game/rulesContent';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: Props) {
  if (!open) return null;

  return (
    <div
      className="rules-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
    >
      <button
        type="button"
        className="rules-modal__backdrop"
        aria-label="Kapat"
        onClick={onClose}
      />
      <div className="rules-modal__panel">
        <header className="rules-modal__head">
          <h2 id="rules-title">Okey 101 Kuralları</h2>
          <button type="button" className="ghost-btn" onClick={onClose}>
            Kapat
          </button>
        </header>
        <div className="rules-modal__body">
          {RULE_SECTIONS.map((sec) => (
            <section key={sec.id} className="rules-modal__sec" id={sec.id}>
              <h3>{sec.title}</h3>
              {sec.paragraphs.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
              {sec.bullets && (
                <ul>
                  {sec.bullets.map((b) => (
                    <li key={b.slice(0, 32)}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
