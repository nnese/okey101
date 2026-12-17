import { useEffect, useState } from 'react';

interface Props {
  seconds?: number;
  title: string;
  subtitle?: string;
  onDone: () => void;
}

/** Simüle 3 sn zorunlu reklam — atlanamaz. */
export function AdOverlay({
  seconds = 3,
  title,
  subtitle,
  onDone,
}: Props) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    setLeft(seconds);
    const id = window.setInterval(() => {
      setLeft((p) => {
        if (p <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return p - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [seconds]);

  useEffect(() => {
    if (left === 0) onDone();
  }, [left, onDone]);

  const progress = ((seconds - left) / seconds) * 100;

  return (
    <div className="ad-overlay" role="alertdialog" aria-modal aria-label={title}>
      <div className="ad-overlay__card">
        <p className="ad-overlay__eyebrow">Reklam</p>
        <h2 className="ad-overlay__title">{title}</h2>
        {subtitle && <p className="ad-overlay__sub">{subtitle}</p>}
        <div className="ad-overlay__fake" aria-hidden>
          <span>Masa 13</span>
          <small>Okey 101</small>
        </div>
        <div className="ad-overlay__bar">
          <span style={{ width: `${progress}%` }} />
        </div>
        <p className="ad-overlay__timer">
          {left > 0 ? `${left} sn…` : 'Tamam'}
        </p>
        <button type="button" className="ad-overlay__skip" disabled>
          Atla (kilitli)
        </button>
      </div>
    </div>
  );
}
