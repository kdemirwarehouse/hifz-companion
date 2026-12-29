import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { surahName } from '../lib/i18n.ts';
import { ayahText, getSurah, SURAHS, type QuranText } from '../lib/quran.ts';
import { buildIndex, makeRound, roundResult, type AyahRef, type Question } from '../lib/quiz.ts';
import { weakAyahs } from '../lib/state.ts';
import { Icon, SessionHead, Star, WithQuran } from '../ui/parts.tsx';
import { usePlayer } from '../ui/usePlayer.ts';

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
  const weakGone = chosen === 'weak' && weak.length === 0;
  const source =
    weakGone ? (mine.length > 0 ? 'mine' : 'amma') : chosen;
  const [surah, setSurah] = useState(112);
  const [round, setRound] = useState<Question[] | null>(null);
  const [roundNumber, setRoundNumber] = useState(0);
  const [noQuestions, setNoQuestions] = useState(false);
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
    setNoQuestions(questions.length === 0);
    if (questions.length === 0) return setRound(null);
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
          <small>/ {round.length}</small>
        </Star>
        <h1>{t.score(score, round.length)}</h1>
        <p>
          {
            { perfect: t.scorePerfect, good: t.scoreGood, low: t.scoreLow }[
              roundResult(score, round.length)
            ]
          }
        </p>
        {weakGone && <p className="streak">{t.weakGone}</p>}
        <div className="stack">
          <button className="btn" onClick={start}>
            {t.again}
          </button>
          <button className="btn quiet" onClick={() => setRound(null)}>
            {t.changeSource}
          </button>
        </div>
        {unique.length > 0 && <Missed text={text} ayahs={unique} />}
      </div>
    );
  }

  if (round) {
    return (
      <Round
        key={roundNumber}
        round={round}
        onExit={() => setRound(null)}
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
        onChange={() => {
          setSource(value);
          setNoQuestions(false);
        }}
      />
      {label}
    </label>
  );

  return (
    <>
      <h1>{t.playTitle}</h1>
      <p>{t.playIntro}</p>
      {weakGone && <p className="streak">{t.weakGone}</p>}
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
      {noQuestions && (
        <p className="warn" role="alert">
          {t.noQuestions}
        </p>
      )}
      <button className="btn wide" onClick={start}>
        {t.startRound}
      </button>
    </>
  );
}

/** The ayahs missed in a round, to listen to or study. */
function Missed({ text, ayahs }: { text: QuranText; ayahs: AyahRef[] }) {
  const { state, t } = useApp();
  const player = usePlayer(state.audio);
  return (
    <section className="missed">
      <h2>{t.missed}</h2>
      {player.failed && (
        <p className="warn" role="alert">
          {t.audioError}
        </p>
      )}
      {ayahs.map((ref) => {
        const { surah, ayah } = ref;
        const playing = player.current?.surah === surah && player.current.ayah === ayah;
        const item = state.items.find((i) => i.surah === surah && i.from <= ayah && ayah <= i.to);
        return (
          <div key={`${surah}:${ayah}`} className="missed-ayah">
            <div className="row">
              <small className="grow">
                {surahName(getSurah(surah), state.lang)} {surah}:{ayah}
              </small>
              <button
                className={playing && player.loading ? 'ayah-play loading' : 'ayah-play'}
                aria-label={playing ? t.stopAyah(ayah) : t.playAyah(ayah)}
                onClick={() => (playing ? player.stop() : player.play([ref]))}
              >
                <Icon name={playing ? 'stop' : 'listen'} />
              </button>
              {item && (
                <a className="btn small quiet" href={`#/item/${item.id}`}>
                  {t.study}
                </a>
              )}
            </div>
            <p className="quran" lang="ar" dir="rtl">
              {ayahText(text, surah, ayah)}
            </p>
          </div>
        );
      })}
    </section>
  );
}

function Round({
  round,
  onDone,
  onExit,
}: {
  round: Question[];
  onDone: (missed: Question[]) => void;
  onExit: () => void;
}) {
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

  useEffect(() => {
    if (!answered) return;
    const onKey = (e: KeyboardEvent) => {
      // The picked answer keeps the focus, so Enter there means "continue". Other buttons keep theirs.
      const target = e.target as HTMLElement;
      const elsewhere = target.closest('a, button') && !target.closest('.option');
      if (e.key !== 'Enter' || e.repeat || elsewhere) return;
      e.preventDefault();
      next();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  return (
    <div className="round">
      <SessionHead
        exit={
          <button className="chip" aria-label={t.exitRound} onClick={onExit}>
            <Icon name="cross" />
          </button>
        }
        value={at + (answered ? 1 : 0)}
        max={round.length}
        label={t.question(at + 1, round.length)}
      >
        {' · '}
        {surahName(getSurah(q.surah), state.lang)}, {t.ayahNo(q.ayah)}
      </SessionHead>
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
            {answered && (i === q.answer || i === picked) && (
              <span className="verdict" lang={state.lang}>
                <Icon name={i === q.answer ? 'check' : 'cross'} />
                <span className="sr">{i === q.answer ? t.optionRight : t.optionWrong}</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="answer-bar" role="status">
        {!answered ? (
          <span className="hint">{t.pickOne}</span>
        ) : (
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
