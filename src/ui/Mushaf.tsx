import { useEffect, useRef, type ReactNode } from 'react';
import { useApp } from '../app-context.tsx';
import { RECITERS, REPEATS } from '../lib/audio.ts';
import { ayahText, basmala, type QuranText } from '../lib/quran.ts';
import { rangeAyahs, type Range } from '../lib/state.ts';
import { Icon, WithQuran } from './parts.tsx';
import { usePlayer } from './usePlayer.ts';

interface Props {
  range: Range;
  hidden?: boolean;
  /** The numbered control beside each ayah. */
  mark: (ayah: number) => ReactNode;
}

/** The ayahs of a range, as shown on the study and review screens. */
export function Mushaf(props: Props) {
  return <WithQuran>{(text) => <Page text={text} {...props} />}</WithQuran>;
}

function Page({ text, range, hidden, mark }: Props & { text: QuranText }) {
  const { state, dispatch, t } = useApp();
  const player = usePlayer(state.audio);
  const active = useRef<HTMLDivElement>(null);
  const playing = player.current?.ayah;
  const refs = (ayahs: number[]) => ayahs.map((ayah) => ({ surah: range.surah, ayah }));

  useEffect(() => {
    if (playing) active.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [playing]);

  const opening = range.from === 1 ? basmala(text, range.surah) : null;
  return (
    <>
      <div className="listen">
        <button
          className="btn small"
          onClick={() => (playing ? player.stop() : player.play(refs(rangeAyahs(range))))}
        >
          <Icon name={playing ? 'stop' : 'listen'} /> {playing ? t.stop : t.listenAll}
        </button>
        <select
          aria-label={t.reciter}
          value={state.audio.reciter}
          onChange={(e) => {
            const reciter = RECITERS.find((r) => r.id === e.target.value)?.id;
            if (reciter) dispatch({ type: 'setAudio', audio: { reciter } });
          }}
        >
          {RECITERS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>
      <div className="listen">
        <div className="segments repeats" role="group" aria-label={t.repeatEach}>
          {REPEATS.map((repeat) => (
            <button
              key={repeat}
              aria-label={t.times(repeat)}
              aria-pressed={state.audio.repeat === repeat}
              onClick={() => dispatch({ type: 'setAudio', audio: { repeat } })}
            >
              {repeat}×
            </button>
          ))}
        </div>
        <button
          className="btn small quiet toggle"
          aria-pressed={state.audio.speed < 1}
          onClick={() =>
            dispatch({ type: 'setAudio', audio: { speed: state.audio.speed < 1 ? 1 : 0.75 } })
          }
        >
          {t.slow}
        </button>
      </div>
      {player.failed && (
        <p className="warn" role="alert">
          {t.audioError}
        </p>
      )}
      <div className={hidden ? 'mushaf veiled' : 'mushaf'} dir="rtl" lang="ar">
        {opening && <p className="basmala">{opening}</p>}
        {rangeAyahs(range).map((n) => (
          <div
            key={n}
            className={playing === n ? 'ayah playing' : 'ayah'}
            ref={playing === n ? active : undefined}
          >
            <div className="ayah-controls">
              {mark(n)}
              <button
                className={playing === n && player.loading ? 'ayah-play loading' : 'ayah-play'}
                aria-label={playing === n ? t.stopAyah(n) : t.playAyah(n)}
                onClick={() => (playing === n ? player.stop() : player.play(refs([n])))}
              >
                <Icon name={playing === n ? 'stop' : 'listen'} />
              </button>
            </div>
            <p>{ayahText(text, range.surah, n)}</p>
          </div>
        ))}
      </div>
    </>
  );
}
