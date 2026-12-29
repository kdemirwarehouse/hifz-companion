import { useApp } from '../app-context.tsx';
import { surahName } from '../lib/i18n.ts';
import { getBadges, getProgress, nextMilestone } from '../lib/progress.ts';
import { SURAHS } from '../lib/quran.ts';
import { dueItems, GOAL_LIMITS, weakAyahs } from '../lib/state.ts';
import { DailySection } from '../ui/Daily.tsx';
import { Bar, Icon, ItemProgress, ItemTitle, Star } from '../ui/parts.tsx';

export function HomePage() {
  const { state, dispatch, t, today } = useApp();
  const progress = getProgress(state, today);
  const { dailyGoal: goal } = state;
  const left = goal - progress.today;
  const due = dueItems(state.items, today);
  const weak = weakAyahs(state).length;
  const learning = state.items.filter((i) => i.status === 'learning');
  const upNext = state.items.find((i) => i.status === 'todo');
  const milestone = nextMilestone(progress.ayahs);

  const cheer =
    state.items.length === 0
      ? t.cheerEmpty
      : left <= 0
        ? t.cheerDone
        : progress.today > 0
          ? t.cheerGoing(left)
          : progress.streak > 0
            ? t.cheerKeep(progress.streak)
            : t.cheerStart;

  return (
    <>
      <section className="hero">
        <Star value={progress.today / goal}>
          <b>{progress.today}</b>
          <small>{t.ofSteps(goal)}</small>
        </Star>
        <h1>{cheer}</h1>
        <p className="streak">{progress.streak ? t.streak(progress.streak) : t.noStreak}</p>
        <div className="goal">
          <button
            className="chip"
            aria-label={t.goalLess}
            disabled={goal <= GOAL_LIMITS.min}
            onClick={() => dispatch({ type: 'setGoal', goal: goal - 1 })}
          >
            <Icon name="minus" />
          </button>
          <span>
            {t.goalToday}: <b>{goal}</b>
          </span>
          <button
            className="chip"
            aria-label={t.goalMore}
            disabled={goal >= GOAL_LIMITS.max}
            onClick={() => dispatch({ type: 'setGoal', goal: goal + 1 })}
          >
            <Icon name="plus" />
          </button>
        </div>
        <p className="hint">{t.stepsHelp}</p>
      </section>

      {state.items.length === 0 ? (
        <a className="btn wide" href="#/add">
          {t.addTitle}
        </a>
      ) : due.length > 0 ? (
        <section className="review-call">
          <div>
            <h2>{t.reviewTitle}</h2>
            <p>{t.reviewCount(due.length)}</p>
          </div>
          <a className="btn" href="#/review">
            {t.reviewStart}
          </a>
        </section>
      ) : (
        <p className="note">{t.reviewNone}</p>
      )}

      {weak > 0 && (
        <section className="review-call weak-call">
          <div>
            <h2>{t.weakTitle}</h2>
            <p>{t.weakCount(weak)}</p>
          </div>
          <a className="btn quiet" href="#/weak">
            {t.weakSee}
          </a>
        </section>
      )}

      {(learning.length > 0 || upNext) && (
        <section>
          <h2>{learning.length > 0 ? t.continueTitle : t.nextUp}</h2>
          <ul className="cards">
            {(learning.length > 0 ? learning : [upNext!]).map((item) => (
              <li key={item.id}>
                <a className="card" href={`#/item/${item.id}`}>
                  <ItemTitle item={item} />
                  <ItemProgress item={item} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DailySection />

      <section>
        <h2>{t.journey}</h2>
        <p className="total">{t.ayahsKnown(progress.ayahs)}</p>
        {milestone ? (
          <div className="milestone">
            <Bar
              value={progress.ayahs - milestone.from}
              max={milestone.to - milestone.from}
              label={t.journey}
            />
            <small>{t.toMilestone(milestone.to - progress.ayahs, milestone.to)}</small>
          </div>
        ) : (
          <p>{t.allDone}</p>
        )}
        <ul className="mosaic">
          {SURAHS.map((s, i) => {
            const share = progress.perSurah[i]! / s.ayahs;
            const name = `${s.id}. ${surahName(s, state.lang)}: ${t.ofAyahs(progress.perSurah[i]!, s.ayahs)}`;
            return (
              <li
                key={s.id}
                title={name}
                aria-label={name}
                className={share === 1 ? 'done' : undefined}
                // A started surah shows at least a sliver, even one ayah of Al-Baqarah.
                style={{ '--fill': `${share && Math.max(14, share * 100)}%` } as React.CSSProperties}
              >
                {s.id}
              </li>
            );
          })}
        </ul>
        <p className="hint">{t.mosaicHelp}</p>
      </section>

      <section>
        <h2>{t.badges}</h2>
        <ul className="badges">
          {getBadges(progress, state.bestRound).map((badge) => {
            const earned = badge.value >= badge.goal;
            return (
              <li key={`${badge.kind}-${badge.goal}`} className={earned ? 'earned' : undefined}>
                <Star value={badge.value / badge.goal}>
                  {earned ? <Icon name="check" /> : <small>{badge.value}/{badge.goal}</small>}
                </Star>
                <span>{t.badge(badge)}</span>
                {earned && <span className="sr">{t.earned}</span>}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
