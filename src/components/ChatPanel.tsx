import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { censorProfanity } from '../chat/censor';

export interface ChatMessage {
  id: string;
  name: string;
  text: string;
  at: number;
  self?: boolean;
}

interface Props {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  open: boolean;
  onToggle: () => void;
  disabled?: boolean;
  /** Sohbet düğmesinin soluna eklenen düğmeler */
  extra?: ReactNode;
}

export function ChatPanel({
  messages,
  onSend,
  open,
  onToggle,
  disabled,
  extra,
}: Props) {
  const [draft, setDraft] = useState('');
  const [lastReadAt, setLastReadAt] = useState(() => Date.now());
  const wasOpen = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Açıp kapatınca: o ana kadarki mesajlar okundu
  useEffect(() => {
    if (wasOpen.current && !open) {
      const latestOther = messages
        .filter((m) => !m.self)
        .reduce((max, m) => Math.max(max, m.at), 0);
      setLastReadAt(Math.max(Date.now(), latestOther));
    }
    wasOpen.current = open;
  }, [open, messages]);

  const hasUnreadOthers =
    !open &&
    messages.some((m) => !m.self && m.at > lastReadAt);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const raw = draft.trim();
    if (!raw || disabled) return;
    onSend(censorProfanity(raw));
    setDraft('');
  };

  return (
    <div className={`chat ${open ? 'chat--open' : ''}`}>
      <div className="chat__row">
      {extra}
      <button
        type="button"
        className="chat__toggle"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls="game-chat-panel"
        title={open ? 'Sohbeti kapat' : 'Sohbeti aç'}
      >
        <span>Sohbet</span>
        {hasUnreadOthers && (
          <span
            className="chat__dot"
            aria-label="Okunmamış mesaj"
            title="Yeni mesaj"
          />
        )}
      </button>
      </div>

      {open && (
        <div
          id="game-chat-panel"
          className="chat__panel"
          role="log"
          aria-live="polite"
          aria-label="Masa sohbeti"
        >
          <header className="chat__head">
            <strong>Sohbet</strong>
            <button
              type="button"
              className="chat__close"
              onClick={onToggle}
              aria-label="Kapat"
            >
              ×
            </button>
          </header>

          <div className="chat__list" ref={listRef}>
            {messages.length === 0 && (
              <p className="chat__empty">Henüz mesaj yok. Selam ver!</p>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`chat__msg ${m.self ? 'chat__msg--self' : ''}`}
              >
                <span className="chat__name">{m.self ? 'Sen' : m.name}</span>
                <span className="chat__text">{m.text}</span>
              </div>
            ))}
          </div>

          <form className="chat__form" onSubmit={submit}>
            <input
              ref={inputRef}
              className="chat__input"
              type="text"
              maxLength={160}
              placeholder={disabled ? 'Sohbet kapalı' : 'Mesaj yaz…'}
              value={draft}
              disabled={disabled}
              onChange={(e) => setDraft(e.target.value)}
              autoComplete="off"
            />
            <button
              type="submit"
              className="chat__send"
              disabled={disabled || !draft.trim()}
            >
              Gönder
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
