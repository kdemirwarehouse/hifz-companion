import { createContext, useContext, useEffect, useState, type RefObject } from 'react';
import { useApp } from '../app-context.tsx';
import { RECITERS } from '../lib/audio.ts';
import { surahName } from '../lib/i18n.ts';
import { getSurah } from '../lib/quran.ts';
import { Icon } from './parts.tsx';
import type { Player } from './usePlayer.ts';

/** One player for the whole app, so the recitation goes on from page to page. */
export const PlayerContext = createContext<Player | null>(null);

export function useSharedPlayer(): Player {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('useSharedPlayer needs PlayerContext');
  return player;
}

/** The controls above the tabs while something is playing or paused. */
export function PlayerBar() {
  const { state, t } = useApp();
  const player = useSharedPlayer();
  const { current, position } = player;

  if (!current) {
    return player.failed ? (
      <div className="player failed" role="alert">
        <p>{t.audioError}</p>
        <button className="player-button" aria-label={t.close} onClick={player.stop}>
          <Icon name="cross" />
        </button>
      </div>
    ) : null;
  }

  const reciter = RECITERS.find((r) => r.id === state.audio.reciter)!.name;
  return (
    <section className="player" aria-label={t.player}>
      <div className="player-row">
        <a className="grow" href={player.source}>
          <strong>{surahName(getSurah(current.surah), state.lang)}</strong>
          <small>
            {t.ayahNo(current.ayah)} ·{' '}
            {state.audio.repeat > 1 ? t.repeatOf(player.turn, state.audio.repeat) : reciter}
          </small>
        </a>
        <button className="player-button" aria-label={t.previousAyah} onClick={() => player.skip(-1)}>
          <Icon name="previous" />
        </button>
        <button
          className={player.loading ? 'player-button main loading' : 'player-button main'}
          aria-label={player.paused ? t.resume : t.pause}
          onClick={player.paused ? player.resume : player.pause}
        >
          <Icon name={player.paused ? 'listen' : 'pause'} />
        </button>
        <button
          className="player-button"
          aria-label={t.nextAyah}
          disabled={position.index === position.count - 1}
          onClick={() => player.skip(1)}
        >
          <Icon name="skip" />
        </button>
        <button className="player-button" aria-label={t.stop} onClick={player.stop}>
          <Icon name="cross" />
        </button>
      </div>
      <Seek audio={player.audio} onSeek={player.seek} />
    </section>
  );
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Position within the ayah. Follows the sound itself, so the rest of the app need not redraw. */
function Seek({
  audio,
  onSeek,
}: {
  audio: RefObject<HTMLAudioElement | null>;
  onSeek: (seconds: number) => void;
}) {
  const { t } = useApp();
  const [time, setTime] = useState({ at: 0, length: 0 });
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const update = () =>
      setTime({
        at: element.currentTime,
        length: Number.isFinite(element.duration) ? element.duration : 0,
      });
    update();
    const events = ['timeupdate', 'durationchange', 'emptied', 'seeked'] as const;
    for (const name of events) element.addEventListener(name, update);
    return () => {
      for (const name of events) element.removeEventListener(name, update);
    };
  }, [audio]);
  const share = time.length ? (time.at / time.length) * 100 : 0;
  return (
    <div className="seek">
      <small>{clock(time.at)}</small>
      <input
        type="range"
        aria-label={t.seek}
        aria-valuetext={`${clock(time.at)} / ${clock(time.length)}`}
        min={0}
        max={time.length || 1}
        step={0.1}
        value={time.at}
        disabled={!time.length}
        style={{ '--share': `${share}%` } as React.CSSProperties}
        onChange={(e) => onSeek(Number(e.target.value))}
      />
      <small>{clock(time.length)}</small>
    </div>
  );
}
