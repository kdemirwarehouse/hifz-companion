import { useMemo, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { surahName } from '../lib/i18n.ts';
import { ayahText, getSurah, SURAHS, type QuranText } from '../lib/quran.ts';
import { buildIndex, makeRound, type AyahRef, type Question } from '../lib/quiz.ts';
import { weakAyahs } from '../lib/state.ts';
import { Bar, Star, WithQuran } from '../ui/parts.tsx';

/** Long ayahs show only the words around the blank, so it is always on screen. */
const CONTEXT_WORDS = 25;
const tail = (s: string) => {
  const words = s.split(' ');
  return words.length > CONTEXT_WORDS ? `… ${words.slice(-CONTEXT_WORDS).join(' ')}` : s;
};
const head = (s: string) => {
  const words = s.split(' ');
  return words.length > CONTEXT_WORDS ? `${words.slice(0, CONTEXT_WORDS).join(' ')} …` : s;
};

type Source = 'mine' | 'weak' | 'amma' | 'one';

const surahRefs = (id: number): AyahRef[] =>
  Array.from({ length: getSurah(id).ayahs }, (_, i) => ({ surah: id, ayah: i + 1 }));

export function PlayPage({ startWithWeak }: { startWithWeak: boolean }) {
  return <WithQuran>{(text) => <Game text={text} startWithWeak={startWithWeak} />}</WithQuran>;
}

function Game({ text, startWithWeak }: { text: QuranText; startWithWeak: boolean }) {
  const { state, dispatch, t } = useApp();
  const index = useMemo(() => buildIndex(text), [text]);
  const mine = state.items.flatMap((i) => i.known.map((ayah) => ({ surah: i.surah, ayah })));
  const weak = weakAyahs(state);
  const [chosen, setSource] = useState<Source>(
    startWithWeak ? 'weak' : mine.length > 0 ? 'mine' : 'amma',
  );
  // A good round can empty the weak list while it is still the chosen source.
  const source =
    chosen === 'weak' && weak.length === 0 ? (mine.length > 0 ? 'mine' : 'amma') : chosen;
  const [surah, setSurah] = useState(112);
  const [round, setRound] = useState<Question[] | null>(null);
  const [roundNumber, setRoundNumber] = useState(0);
  const [misses, setMisses] = useState<Question[] | null>(null);

  const start = () => {
    const pool =
      source === 'mine'
        ? [...new Map(mine.map((r) => [`${r.surah}:${r.ayah}`, r])).values()]
        : source === 'weak'
          ? weak
          : source === 'one'
            ? surahRefs(surah)
            : SURAHS.slice(77).flatMap((s) => surahRefs(s.id));
    const questions = makeRound(index, pool, Math.random);
    if (questions.length === 0) return;
    setMisses(null);
    setRound(questions);
    setRoundNumber((n) => n + 1);
  };

  if (round && misses) {
    const score = round.length - misses.length;
    const unique = [...new Map(misses.map((q) => [`${q.surah}:${q.ayah}`, q])).values()];
    return (
      <div className="finish">
        <Star value={score / round.length}>
          <b>{score}</b>
        </Star>
        <h1>{t.score(score, round.length)}</h1>
        <p>{score === round.length ? t.scorePerfect : score >= 7 ? t.scoreGood : t.scoreLow}</p>
        <div className="stack">
          <button className="btn" onClick={start}>
            {t.again}
          </button>
          <button className="btn quiet" onClick={() => setRound(null)}>
            {t.changeSource}
          </button>
        </div>
        {unique.length > 0 && (
          <section className="missed">
            <h2>{t.missed}</h2>
            {unique.map((q) => (
              <div key={`${q.surah}:${q.ayah}`} className="missed-ayah">
                <small>
                  {surahName(getSurah(q.surah), state.lang)} {q.surah}:{q.ayah}
                </small>
                <p className="quran" lang="ar" dir="rtl">
                  {ayahText(text, q.surah, q.ayah)}
                </p>
              </div>
            ))}
          </section>
        )}
      </div>
    );
  }

  if (round) {
    return (
      <Round
        key={roundNumber}
        round={round}
        onDone={(missed) => {
          setMisses(missed);
          dispatch({ type: 'roundDone', score: round.length - missed.length });
        }}
      />
    );
  }

  const option = (value: Source, label: string, disabled = false) => (
    <label className="choice">
      <input
        type="radio"
        name="source"
        checked={source === value}
        disabled={disabled}
        onChange={() => setSource(value)}
      />
      {label}
    </label>
  );

  return (
    <>
      <h1>{t.playTitle}</h1>
      <p>{t.playIntro}</p>
      {state.bestRound > 0 && <p className="streak">{t.best(state.bestRound)}</p>}
      <fieldset className="choices">
        <legend>{t.source}</legend>
        {option(
          'mine',
          mine.length > 0 ? t.sourceMine : `${t.sourceMine} (${t.sourceMineEmpty})`,
          mine.length === 0,
        )}
        {weak.length > 0 && option('weak', t.sourceWeak(weak.length))}
        {option('amma', t.sourceAmma)}
        {option('one', t.sourceOne)}
        {source === 'one' && (
          <select
            aria-label={t.sourceOne}
            value={surah}
            onChange={(e) => setSurah(Number(e.target.value))}
          >
            {SURAHS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id}. {surahName(s, state.lang)}
              </option>
            ))}
          </select>
        )}
      </fieldset>
      <button className="btn wide" onClick={start}>
        {t.startRound}
      </button>
    </>
  );
}

function Round({ round, onDone }: { round: Question[]; onDone: (missed: Question[]) => void }) {
  const { state, dispatch, t, today } = useApp();
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [missed, setMissed] = useState<Question[]>([]);
  const q = round[at]!;
  const answered = picked !== null;
  const correct = picked === q.answer;
  const last = at === round.length - 1;
  const blank = answered ? <mark>{q.options[q.answer]}</mark> : <span className="blank">؟</span>;

  const pick = (i: number) => {
    if (answered) return;
    setPicked(i);
    const isCorrect = i === q.answer;
    dispatch({ type: 'answer', correct: isCorrect, surah: q.surah, ayah: q.ayah, today });
    if (!isCorrect) setMissed([...missed, q]);
  };

  const next = () => {
    if (last) return onDone(missed);
    setAt(at + 1);
    setPicked(null);
    scrollTo(0, 0);
  };

  return (
    <div className="round">
      <div className="round-head">
        <Bar
          value={at + (answered ? 1 : 0)}
          max={round.length}
          label={t.question(at + 1, round.length)}
        />
        <small>
          {t.question(at + 1, round.length)} · {surahName(getSurah(q.surah), state.lang)}
        </small>
      </div>
      <p className="quran prompt" lang="ar" dir="rtl">
        {tail(q.before)}
        {q.mode !== 'next' && <> {blank}</>}
        {q.after && ` ${head(q.after)}`}
      </p>
      <h1 className="ask">{{ ending: t.askEnding, gap: t.askGap, next: t.askNext }[q.mode]}</h1>
      <div className={q.mode === 'gap' ? 'options grid' : 'options'}>
        {q.options.map((text, i) => (
          <button
            key={`${at}-${i}`}
            className={`option quran ${!answered ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'other'}`}
            lang="ar"
            dir="rtl"
            aria-disabled={answered}
            onClick={() => pick(i)}
          >
            {text}
          </button>
        ))}
      </div>
      <div className="answer-bar" role="status">
        {answered && (
          <>
            <strong className={correct ? 'ok' : 'no'}>{correct ? t.right : t.wrong}</strong>
            <button className="btn" onClick={next}>
              {last ? t.finish : t.next}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
