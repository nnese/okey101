import { useEffect, useState } from 'react';
import { THROWABLES, useThrowUsage } from '../store/throwables';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function StoreModal({ open, onClose }: Props) {
  const { usage, cost, costFor, untried, markWelcomed } = useThrowUsage();
  const [firstVisit, setFirstVisit] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!usage.welcomed) {
      setFirstVisit(true);
      markWelcomed();
    }
    // Yalnızca açılış anına bakılır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className="rules-modal" role="dialog" aria-modal="true" aria-labelledby="store-title">
      <button
        type="button"
        className="rules-modal__backdrop"
        aria-label="Kapat"
        onClick={onClose}
      />
      <div className="rules-modal__panel store">
        <header className="rules-modal__head">
          <h2 id="store-title">Mağaza</h2>
          <button type="button" className="ghost-btn" onClick={onClose}>
            Kapat
          </button>
        </header>
        <div className="rules-modal__body">
          {firstVisit && (
            <p className="store__welcome">
              Hoş geldin! Her ürünün ilk atışı hediye — oyunda rakiplerine dene.
            </p>
          )}

          {untried > 0 && (
            <div className="store__status is-free">
              <b>{untried} ürünün ilk atışı hediye</b>
              <span>«Hediye» etiketli ürünleri reklamsız fırlatabilirsin; günlük hakkın harcanmaz.</span>
            </div>
          )}

          <div className={`store__status ${cost.free ? 'is-free' : ''}`}>
            {cost.free ? (
              <>
                <b>Bugün 1 ücretsiz hakkın var</b>
                <span>İstediğin ürünü fırlatabilirsin.</span>
              </>
            ) : (
              <>
                <b>Bugünkü ücretsiz hakkını kullandın</b>
                <span>
                  Sıradaki fırlatma için {cost.adSeconds} sn reklam izlersin.
                </span>
              </>
            )}
          </div>

          <ul className="store__grid">
            {THROWABLES.map((item) => (
              <li key={item.id} className="store__item">
                <span
                  className="store__emoji"
                  style={{ ['--item-color' as string]: item.color }}
                  aria-hidden
                >
                  {item.emoji}
                </span>
                <b>{item.name}</b>
                <small>{item.blurb}</small>
                {(() => {
                  const c = costFor(item.id);
                  return (
                    <span className={`store__price ${c.free ? 'is-free' : ''}`}>
                      {c.firstTime ? '🎁 Hediye' : c.free ? 'Ücretsiz' : `▶ ${c.adSeconds} sn`}
                    </span>
                  );
                })()}
              </li>
            ))}
          </ul>

          <section className="rules-modal__sec">
            <h3>Nasıl çalışır?</h3>
            <ul>
              <li>Her ürünün ilk atışı bir kereliğine ücretsiz ve reklamsız.</li>
              <li>Ayrıca her gün 1 fırlatma ücretsiz (tüm ürünler ortak).</li>
              <li>
                Aynı gün tekrar fırlatmak için reklam: 2. fırlatma 5 sn, 3. 8 sn,
                4. 11 sn… her seferinde 3 sn artar.
              </li>
              <li>Hak her gece yarısı yenilenir.</li>
              <li>
                Oyunda istakanın üstündeki «Fırlat» düğmesiyle ürünü ve hedef
                oyuncuyu seç; ürün uçup onun istakasına çarpar.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
