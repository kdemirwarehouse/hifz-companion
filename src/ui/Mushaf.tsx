import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../app-context.tsx';
import { RECITERS, REPEATS, SPEEDS } from '../lib/audio.ts';
import { hiddenWords, HIDE_LEVELS, type HideLevel } from '../lib/hide.ts';
import { ayahText, basmala, type QuranText } from '../lib/quran.ts';
import { rangeAyahs, type Range } from '../lib/state.ts';
import { Meaning, useTranslation } from './Meaning.tsx';
import { Icon, WithQuran } from './parts.tsx';
import { useSharedPlayer } from './PlayerBar.tsx';

const SLOW = SPEEDS[1];

interface Props {
  range: Range;
  level: HideLevel;
  onLevel: (level: HideLevel) => void;
  /** The numbered control beside each ayah. */
  mark: (ayah: number) => ReactNode;
}

/** The ayahs of a range, as shown on the study and review screens. */
export function Mushaf(props: Props) {
  return <WithQuran>{(text) => <Page text={text} {...props} />}</WithQuran>;
}

function Page({ text, range, level, onLevel, mark }: Props & { text: QuranText }) {
  const { state, dispatch, t } = useApp();
  const [panel, setPanel] = useState<'sound' | 'hide' | null>(null);
  const translation = useTranslation();
  const player = useSharedPlayer();
  const active = useRef<HTMLDivElement>(null);
  const { current } = player;
  // The recitation may come from another page; only an ayah shown here is marked.
  const playing =
    current?.surah === range.surah && current.ayah >= range.from && current.ayah <= range.to
      ? current.ayah
      : undefined;
  const refs = (ayahs: number[]) => ayahs.map((ayah) => ({ surah: range.surah, ayah }));

  useEffect(() => {
    if (playing) active.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [playing]);

  const opening = range.from === 1 ? basmala(text, range.surah) : null;
  return (
    <>
      <div className="listen">
        <button
          className="btn small grow"
          onClick={() => {
            if (!playing) player.play(refs(rangeAyahs(range)));
            else if (player.paused) player.resume();
            else player.pause();
          }}
        >
          <Icon name={playing && !player.paused ? 'pause' : 'listen'} />
          {!playing ? t.listenAll : player.paused ? t.resume : t.pause}
        </button>
        <button
          className="btn small quiet"
          aria-expanded={panel === 'sound'}
          onClick={() => setPanel(panel === 'sound' ? null : 'sound')}
        >
          {t.sound}
        </button>
        <button
          className="btn small quiet toggle"
          aria-label={`${t.hideWords}: ${t.hideLevels[level]}`}
          aria-expanded={panel === 'hide'}
          onClick={() => setPanel(panel === 'hide' ? null : 'hide')}
        >
          {t.hideWords}
        </button>
        <button
          className="btn small quiet toggle"
          aria-pressed={state.translation}
          onClick={() => dispatch({ type: 'setTranslation', shown: !state.translation })}
        >
          {t.translation}
        </button>
      </div>
      {panel === 'sound' && (
        <div className="panel">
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
          <span id="repeat-label">{t.repeatEach}</span>
          <div className="segments repeats" role="group" aria-labelledby="repeat-label">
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
              dispatch({ type: 'setAudio', audio: { speed: state.audio.speed < 1 ? 1 : SLOW } })
            }
          >
            {t.slow} ({SLOW.toLocaleString(state.lang)}×)
          </button>
        </div>
      )}
      {panel === 'hide' && (
        <div className="panel">
          <div className="segments repeats" role="group" aria-label={t.hideWords}>
            {HIDE_LEVELS.map((l) => (
              <button key={l} aria-pressed={level === l} onClick={() => onLevel(l)}>
                {t.hideLevels[l]}
              </button>
            ))}
          </div>
        </div>
      )}
      {level > 0 && <p className="hint">{t.hideHelp}</p>}
      <div className={state.translation ? 'mushaf with-meaning' : 'mushaf'} dir="rtl" lang="ar">
        {opening && <p className="basmala">{opening}</p>}
        {rangeAyahs(range).map((n) => (
          <div
            key={n}
            id={`ayah-${n}`}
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
            <div className="ayah-text">
              <AyahWords
                // A new level starts with nothing revealed.
                key={level}
                words={ayahText(text, range.surah, n)}
                seed={range.surah * 300 + n}
                level={level}
              />
              <Meaning translation={translation} surah={range.surah} ayah={n} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function AyahWords({ words, seed, level }: { words: string; seed: number; level: HideLevel }) {
  const { t } = useApp();
  const [revealed, setRevealed] = useState<number[]>([]);
  if (level === 0) return <p>{words}</p>;
  const list = words.split(' ');
  const hidden = hiddenWords(list.length, seed, level);
  return (
    <p>
      {list.map((word, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          {hidden.has(i) && !revealed.includes(i) ? (
            <button
              className="hidden-word"
              aria-label={t.hiddenWord}
              onClick={() => setRevealed([...revealed, i])}
            >
              {word}
            </button>
          ) : (
            word
          )}
        </Fragment>
      ))}
    </p>
  );
}
