import { useEffect, useState } from 'react';
import type { LobbySeat } from '../multiplayer/protocol';
import { roomShareUrl } from '../multiplayer/wsUrl';

interface Props {
  code: string;
  isHost: boolean;
  seats: (LobbySeat | null)[];
  playerName: string;
  onNameChange: (name: string) => void;
  onStart: () => void;
  onLeave: () => void;
  error: string | null;
}

export function LobbyScreen({
  code,
  isHost,
  seats,
  playerName,
  onNameChange,
  onStart,
  onLeave,
  error,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [nameDraft, setNameDraft] = useState(playerName);
  const link = roomShareUrl(code);
  const filled = seats.filter(Boolean).length;

  useEffect(() => {
    setNameDraft(playerName);
  }, [playerName]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('Linki kopyala:', link);
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Okey 101 — Masaya gel',
          text: `Okey 101 odası: ${code}`,
          url: link,
        });
        return;
      } catch {
        /* fall through */
      }
    }
    await copyLink();
  };

  return (
    <div className="menu lobby">
      <header className="menu__hero">
        <p className="menu__eyebrow">Çok oyunculu</p>
        <h1 className="menu__title">Oda {code}</h1>
        <p className="menu__lead">
          Linki arkadaşlarına gönder. 2–4 kişi olunca masa kurulur; boş
          koltuklara AI oturur.
        </p>
      </header>

      <div className="menu__panel lobby__panel">
        <label className="menu__label" htmlFor="mp-name">
          Adın
        </label>
        <div className="lobby__name-row">
          <input
            id="mp-name"
            className="lobby__input"
            maxLength={16}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => {
              const v = nameDraft.trim() || 'Oyuncu';
              setNameDraft(v);
              if (v !== playerName) onNameChange(v);
            }}
          />
        </div>

        <p className="menu__label">Koltuklar ({filled}/4)</p>
        <ul className="lobby__seats">
          {seats.map((s, i) => (
            <li key={i} className={`lobby__seat ${s ? 'is-filled' : ''}`}>
              <span className="lobby__seat-idx">{i + 1}</span>
              <span className="lobby__seat-name">
                {s ? s.name : 'Boş (AI)'}
              </span>
              {s?.isHost && <span className="lobby__host-tag">Ev sahibi</span>}
            </li>
          ))}
        </ul>

        <div className="lobby__share">
          <code className="lobby__link">{link}</code>
          <div className="lobby__share-actions">
            <button type="button" className="menu__diff is-active" onClick={share}>
              Paylaş
            </button>
            <button type="button" className="menu__diff" onClick={copyLink}>
              {copied ? 'Kopyalandı' : 'Linki kopyala'}
            </button>
          </div>
        </div>

        {error && <p className="lobby__error">{error}</p>}

        {isHost ? (
          <button
            type="button"
            className="menu__cta"
            disabled={filled < 2}
            onClick={onStart}
          >
            {filled < 2 ? 'En az 2 oyuncu bekleniyor…' : 'Oyunu Başlat'}
          </button>
        ) : (
          <p className="menu__hint">Ev sahibi oyunu başlatınca masa açılır.</p>
        )}

        <button type="button" className="menu__link" onClick={onLeave}>
          Lobiden çık
        </button>
      </div>
    </div>
  );
}
