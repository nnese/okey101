interface Props {
  secondsLeft: number;
  totalSeconds: number;
  active: boolean;
  urgent?: boolean;
}

export function TurnTimer({
  secondsLeft,
  totalSeconds,
  active,
  urgent,
}: Props) {
  const pct = totalSeconds > 0 ? (secondsLeft / totalSeconds) * 100 : 0;

  return (
    <div
      className={[
        'timer',
        active ? 'timer--active' : '',
        urgent ? 'timer--urgent' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="timer"
      aria-live="polite"
      aria-label={`Kalan süre ${secondsLeft} saniye`}
    >
      <div className="timer__ring" style={{ ['--timer-pct' as string]: `${pct}%` }}>
        <span className="timer__value">{active ? secondsLeft : '—'}</span>
      </div>
      <span className="timer__label">{active ? 'Süren' : 'Bekle'}</span>
    </div>
  );
}
