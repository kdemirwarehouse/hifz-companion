import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp, useQuran } from '../app-context.tsx';
import { itemTotal, rangeLabel, surahName } from '../lib/i18n.ts';
import { getSurah, type QuranText } from '../lib/quran.ts';
import type { Item } from '../lib/state.ts';

const PATHS = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  lists: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  play: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5',
  listen: 'M8 5.5v13l10.5-6.5z',
  pause: 'M7 6h3.5v12H7zM13.5 6H17v12h-3.5z',
  previous: 'M7 6v12M18 6v12L9 12z',
  skip: 'M17 6v12M6 6v12l9-6z',
  stop: 'M7 7h10v10H7z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  next: 'M9 5l7 7-7 7',
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  back: 'M15 5l-7 7 7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M6 6l12 12M18 6L6 18',
  flag: 'M6 21V4h12l-3 4.5 3 4.5H6',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  up: 'M12 19V5M6 11l6-6 6 6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Two overlaid squares: the star that marks sections in the margins of a mushaf. */
const STAR = (() => {
  const points = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? 0.765 : 1;
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    return `${(50 + 45 * r * Math.cos(a)).toFixed(2)} ${(50 + 45 * r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
})();

export function Star({ value, children }: { value: number; children?: ReactNode }) {
  const share = Math.min(1, Math.max(0, value));
  return (
    <div className={share === 1 ? 'star full' : 'star'}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path className="star-track" d={STAR} />
        <path
          className="star-value"
          d={STAR}
          pathLength={100}
          strokeDasharray={`${share * 100} 101`}
          visibility={share === 0 ? 'hidden' : undefined}
        />
      </svg>
      <div className="star-inner">{children}</div>
    </div>
  );
}

export function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <span style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}

/** Progress through a review session or a round, with the way out. */
export function SessionHead({
  exit,
  value,
  max,
  label,
  children,
}: {
  exit: ReactNode;
  value: number;
  max: number;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="session-head">
      {exit}
      <div className="grow">
        <Bar value={value} max={max} label={label} />
        <p>
          {label}
          {children}
        </p>
      </div>
    </div>
  );
}

export function ItemTitle({ item }: { item: Item }) {
  const { state } = useApp();
  const surah = getSurah(item.surah);
  return (
    <span className="item-title">
      <span>
        <strong>{surahName(surah, state.lang)}</strong>
        <small>{rangeLabel(item, surah.ayahs, state.lang)}</small>
      </span>
      <span className="ar-name" lang="ar" dir="rtl">
        {surah.ar}
      </span>
    </span>
  );
}

export function ItemProgress({ item }: { item: Item }) {
  const { t } = useApp();
  const label = t.ofAyahs(item.known.length, itemTotal(item));
  return (
    <span className="item-progress">
      <Bar value={item.known.length} max={itemTotal(item)} label={label} />
      <small>{label}</small>
    </span>
  );
}

/** Waits for the Quran text and offers a retry if it cannot be fetched. */
export function WithQuran({ children }: { children: (text: QuranText) => ReactNode }) {
  const { t } = useApp();
  const { text, failed, retry } = useQuran();
  if (text) return children(text);
  if (!failed) return <p className="note" role="status">{t.loading}</p>;
  return (
    <div className="empty" role="alert">
      <p>{t.loadError}</p>
      <button className="btn" onClick={retry}>
        {t.retry}
      </button>
    </div>
  );
}

/** Matches the length of the "celebrate" animation. */
const CELEBRATION_MS = 4000;

/** Good news that shows itself once, then makes way. */
export function Celebration({ children }: { children: ReactNode }) {
  const message = useRef<HTMLParagraphElement>(null);
  const [over, setOver] = useState(false);
  useEffect(() => {
    // The last ayah can be marked anywhere in a long surah, so bring the message into view.
    message.current?.scrollIntoView({ block: 'nearest' });
    const timer = setTimeout(() => setOver(true), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, []);
  if (over) return null;
  return (
    <p className="celebrate" role="status" ref={message}>
      {children}
    </p>
  );
}
