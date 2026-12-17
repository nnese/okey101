import { useEffect, useRef } from 'react';
import type { BoardTarget } from '../game/engine';
import { meldPoints, normalizeMeld } from '../game/melds';
import type { GameState, PlayerState, Tile } from '../game/types';
import { TileView } from './TileView';

function boardTotal(board: Tile[][], okey: GameState['okey']): number {
  return board.reduce((sum, meld) => sum + meldPoints(meld, okey), 0);
}

interface Props {
  players: PlayerState[];
  okey: GameState['okey'];
  attachTargets?: BoardTarget[];
  takeTargets?: BoardTarget[];
  dragOverMeld?: BoardTarget | null;
  flashTileIds?: string[];
  /** true: yalnızca seçili/sürüklenen taşın hedefleri (zorunlu seçim). */
  strictAttach?: boolean;
  onAttach?: (ownerId: number, meldIndex: number) => void;
  onTakeOkey?: (ownerId: number, meldIndex: number) => void;
}

function isTarget(
  list: BoardTarget[] | undefined,
  ownerId: number,
  meldIndex: number,
) {
  return !!list?.some((t) => t.ownerId === ownerId && t.meldIndex === meldIndex);
}

export function OpenedBoards({
  players,
  okey,
  attachTargets = [],
  takeTargets = [],
  dragOverMeld = null,
  flashTileIds = [],
  strictAttach = false,
  onAttach,
  onTakeOkey,
}: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const flashKey = flashTileIds.join(',');
  useEffect(() => {
    if (!flashKey) return;
    const el = rootRef.current?.querySelector('.tile--just-attached');
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [flashKey]);

  const opened = players.filter((p) => p.hasOpened && p.board.length > 0);
  if (opened.length === 0) return null;

  const flash = new Set(flashTileIds);
  const hasAttachMode = attachTargets.length > 0;

  return (
    <section className="opened" aria-label="Açık eller" ref={rootRef}>
      <span className="opened__title">
        Açık eller
        {hasAttachMode ? ' · seçili taşı yeşil pere işle (isteğe bağlı)' : ''}
      </span>
      <div className="opened__scroller">
        {opened.map((p) => {
          const total = boardTotal(p.board, okey);
          return (
            <article
              key={p.id}
              className={`opened__player ${p.isHuman ? 'is-you' : ''}`}
              style={{ ['--seat-accent' as string]: p.persona.accent }}
            >
              <header className="opened__head">
                <div className="opened__head-left">
                  <strong>{p.name}</strong>
                  <span>{p.isHuman ? 'Senin elin' : p.persona.title}</span>
                </div>
                <span
                  className="opened__points"
                  title="Açtığı perlerin toplam değeri (ceza değil)"
                >
                  Per {total}
                </span>
              </header>
              <div className="opened__melds">
                {p.board.map((meld, i) => {
                  const shown = normalizeMeld(meld, okey);
                  const pts = meldPoints(meld, okey);
                  const canAttach = isTarget(attachTargets, p.id, i);
                  const canTake = isTarget(takeTargets, p.id, i);
                  const isDragHot =
                    !!dragOverMeld &&
                    dragOverMeld.ownerId === p.id &&
                    dragOverMeld.meldIndex === i;
                  return (
                    <div
                      key={`${p.id}-${i}-${shown.map((t) => t.id).join(',')}`}
                      className={[
                        'opened__meld',
                        canAttach
                          ? strictAttach
                            ? 'is-attach'
                            : 'is-attach is-attach-soft'
                          : '',
                        canTake ? 'is-take' : '',
                        isDragHot ? 'is-drag-hot' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      data-drop-zone="meld"
                      data-meld-owner={p.id}
                      data-meld-index={i}
                    >
                      <button
                        type="button"
                        className="opened__meld-hit"
                        disabled={!canAttach}
                        title={
                          canAttach
                            ? 'Bu pere işle (kendi veya rakip)'
                            : undefined
                        }
                        onClick={() => {
                          if (canAttach) onAttach?.(p.id, i);
                        }}
                      >
                        {shown.map((t) => (
                          <TileView
                            key={t.id}
                            tile={t}
                            okey={okey}
                            small
                            staticFace
                            className={
                              flash.has(t.id) ? 'tile--just-attached' : ''
                            }
                          />
                        ))}
                      </button>
                      <span className="opened__meld-pts" title="Bu perin değeri (ceza değil)">
                        {pts}
                      </span>
                      {canTake && (
                        <button
                          type="button"
                          className="opened__take"
                          onClick={() => onTakeOkey?.(p.id, i)}
                        >
                          Okey al
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
