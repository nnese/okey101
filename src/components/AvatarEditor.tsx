import { useEffect, useRef, useState } from 'react';
import {
  AVATAR_FIELDS,
  randomAvatar,
  useMyAvatar,
  type AvatarConfig,
} from '../avatar/avatar';
import { Avatar, type AvatarMood, type FaceFx } from './Avatar';

interface Props {
  open: boolean;
  onClose: () => void;
}

const PREVIEW_MOODS: { id: AvatarMood; label: string }[] = [
  { id: 'idle', label: 'Sakin' },
  { id: 'turn', label: 'Düşünceli' },
  { id: 'happy', label: 'Mutlu' },
  { id: 'hit', label: 'Domates yemiş' },
  { id: 'throw', label: 'Fırlatıyor' },
];

export function AvatarEditor({ open, onClose }: Props) {
  const { avatar, setAvatar } = useMyAvatar();
  const [mood, setMood] = useState<AvatarMood>('idle');
  const [fx, setFx] = useState<FaceFx[]>([]);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  if (!open) return null;

  const update = (key: keyof AvatarConfig, value: string) => {
    const next = { ...avatar, [key]: value };
    if (key === 'gender' && value !== avatar.gender) {
      if (value === 'kadin') next.facial = 'yok';
      if (value === 'erkek') next.makeup = 'yok';
    }
    setAvatar(next);
  };

  const preview = (m: AvatarMood) => {
    setMood(m);
    if (timer.current) window.clearTimeout(timer.current);
    if (m === 'hit') {
      setFx([{ key: Date.now(), itemId: 'domates' }]);
      timer.current = window.setTimeout(() => {
        setFx([]);
        setMood('idle');
      }, 4200);
    } else {
      setFx([]);
    }
  };

  return (
    <div className="rules-modal" role="dialog" aria-modal="true" aria-labelledby="avatar-title">
      <button type="button" className="rules-modal__backdrop" aria-label="Kapat" onClick={onClose} />
      <div className="rules-modal__panel avatar-editor">
        <header className="rules-modal__head">
          <h2 id="avatar-title">Karakterim</h2>
          <button type="button" className="ghost-btn" onClick={onClose}>
            Tamam
          </button>
        </header>
        <div className="rules-modal__body avatar-editor__body">
          <div className="avatar-editor__stage">
            <div className="avatar-editor__portrait">
              <Avatar config={avatar} size={170} mood={mood} faceFx={fx} />
            </div>
            <div className="avatar-editor__moods">
              {PREVIEW_MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`chip-btn ${mood === m.id ? 'is-on' : ''}`}
                  onClick={() => preview(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => setAvatar(randomAvatar())}
            >
              🎲 Rastgele
            </button>
          </div>

          <div className="avatar-editor__fields">
            {AVATAR_FIELDS.map((field) => (
              <section key={field.key} className="avatar-editor__field">
                <h3>{field.label}</h3>
                <div className="avatar-editor__options">
                  {field.options.map((opt) =>
                    opt.color ? (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.label}
                        aria-label={opt.label}
                        className={`swatch ${avatar[field.key] === opt.id ? 'is-on' : ''}`}
                        style={{ background: opt.color }}
                        onClick={() => update(field.key, opt.id)}
                      />
                    ) : (
                      <button
                        key={opt.id}
                        type="button"
                        className={`chip-btn ${avatar[field.key] === opt.id ? 'is-on' : ''}`}
                        onClick={() => update(field.key, opt.id)}
                      >
                        {opt.label}
                      </button>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
