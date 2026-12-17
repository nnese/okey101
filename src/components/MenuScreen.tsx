import { useState } from 'react';
import type { Difficulty, TurnSeconds } from '../game/types';
import { useMyAvatar } from '../avatar/avatar';
import { useThrowUsage } from '../store/throwables';
import { Avatar } from './Avatar';
import { AvatarEditor } from './AvatarEditor';
import { RulesModal } from './RulesModal';
import { StoreModal } from './StoreModal';

interface Props {
  difficulty: Difficulty;
  onDifficulty: (d: Difficulty) => void;
  turnSeconds: TurnSeconds;
  onTurnSeconds: (s: TurnSeconds) => void;
  tipsEnabled: boolean;
  onTipsEnabled: (v: boolean) => void;
  onStart: () => void;
  onMultiplayer: () => void;
}

const PREVIEW = [
  { n: '11', c: 'var(--ink-red)' },
  { n: '12', c: 'var(--ink-red)' },
  { n: '13', c: 'var(--ink-red)' },
  { n: '7', c: 'var(--ink-blue)' },
  { n: '7', c: 'var(--ink-black)' },
  { n: '7', c: 'var(--ink-yellow)' },
  { n: '★', c: 'var(--ink-gold)' },
];

export function MenuScreen({
  difficulty,
  onDifficulty,
  turnSeconds,
  onTurnSeconds,
  tipsEnabled,
  onTipsEnabled,
  onStart,
  onMultiplayer,
}: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const { usage, cost, untried, anyFree } = useThrowUsage();
  const { avatar } = useMyAvatar();

  return (
    <div className="menu">
      <div className="menu__stage" aria-hidden>
        <div className="menu__felt-glow" />
        <div className="menu__preview">
          {PREVIEW.map((t, i) => (
            <span
              key={i}
              className="menu__preview-tile"
              style={{
                color: t.c,
                animationDelay: `${i * 0.08}s`,
              }}
            >
              <b>{t.n}</b>
            </span>
          ))}
        </div>
      </div>

      <header className="menu__hero">
        <p className="menu__eyebrow">Masa 13</p>
        <h1 className="menu__title">Okey 101</h1>
        <p className="menu__lead">
          Keçe masa, gerçek taş hissi — sürükleyerek diz, 101 ile aç, işle, okey
          al; 505’e kadar dayan.
        </p>
      </header>

      <div className="menu__panel">
        <button
          type="button"
          className="menu__avatar-card"
          onClick={() => setAvatarOpen(true)}
        >
          <span className="menu__avatar-portrait">
            <Avatar config={avatar} size={64} mood="happy" />
          </span>
          <span className="menu__avatar-text">
            <b>Karakterim</b>
            <small>Saç, ten, gözlük, aksesuar… kendini tasarla</small>
          </span>
          <span className="menu__avatar-go" aria-hidden>
            ✎
          </span>
        </button>

        <label className="menu__label" htmlFor="diff">
          Zorluk
        </label>
        <div className="menu__diffs" id="diff" role="group">
          {(
            [
              ['easy', 'Kolay'],
              ['normal', 'Normal'],
              ['hard', 'Zor'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`menu__diff ${difficulty === id ? 'is-active' : ''}`}
              onClick={() => onDifficulty(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="menu__label" htmlFor="turn-time">
          Tur süresi
        </label>
        <div className="menu__diffs" id="turn-time" role="group">
          {(
            [
              [15, '15 sn'],
              [30, '30 sn'],
              [45, '45 sn'],
            ] as const
          ).map(([sec, label]) => (
            <button
              key={sec}
              type="button"
              className={`menu__diff ${turnSeconds === sec ? 'is-active' : ''}`}
              onClick={() => onTurnSeconds(sec)}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="menu__label" htmlFor="tips-toggle">
          Kural bildirimleri
        </label>
        <div className="menu__diffs" id="tips-toggle" role="group">
          <button
            type="button"
            className={`menu__diff ${tipsEnabled ? 'is-active' : ''}`}
            onClick={() => onTipsEnabled(true)}
          >
            Açık
          </button>
          <button
            type="button"
            className={`menu__diff ${!tipsEnabled ? 'is-active' : ''}`}
            onClick={() => onTipsEnabled(false)}
          >
            Kapalı
          </button>
        </div>
        <p className="menu__hint">
          Açıkken sıranda yapabileceklerin (çek, aç, işle, okey al…) kısa
          bildirim olarak çıkar.
        </p>

        <button type="button" className="menu__cta" onClick={onStart}>
          Tek Oyuncu (AI)
        </button>

        <button
          type="button"
          className="menu__cta menu__cta--secondary"
          onClick={onMultiplayer}
        >
          Çok Oyunculu — Link Paylaş
        </button>

        <button
          type="button"
          className="menu__cta menu__cta--store"
          onClick={() => setStoreOpen(true)}
        >
          <span aria-hidden>🛒</span> Mağaza
          <span className={`menu__store-badge ${anyFree ? 'is-free' : ''}`}>
            {!usage.welcomed
              ? 'Hediye!'
              : untried > 0
                ? `${untried} hediye`
                : cost.free
                  ? '1 ücretsiz'
                  : `▶ ${cost.adSeconds} sn`}
          </span>
        </button>

        <button
          type="button"
          className="menu__link"
          onClick={() => setRulesOpen(true)}
        >
          101 kurallarını oku
        </button>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <StoreModal open={storeOpen} onClose={() => setStoreOpen(false)} />
      <AvatarEditor open={avatarOpen} onClose={() => setAvatarOpen(false)} />
    </div>
  );
}
