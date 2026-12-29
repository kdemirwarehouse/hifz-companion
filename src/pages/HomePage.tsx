import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import { getBadges, getProgress, nextMilestone } from '../lib/progress.ts';
import { showList } from './ListsPage.tsx';
import { dueItems, GOAL_LIMITS, weakAyahs } from '../lib/state.ts';
import { DailySection } from '../ui/Daily.tsx';
import { Mosaic } from '../ui/Mosaic.tsx';
import { ReminderSetting } from '../ui/Reminder.tsx';
import { Bar, Icon, ItemProgress, ItemTitle, Star } from '../ui/parts.tsx';

/** The rest are one tap away, in the lists. */
const SHOWN = 3;

export function HomePage() {
  const { state, dispatch, account, t, today } = useApp();
  const [editing, setEditing] = useState(false);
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
        <div className="hero-text">
          <h1>{cheer}</h1>
          <p className="streak">{progress.streak ? t.streak(progress.streak) : t.noStreak}</p>
          <button
            className="goal-edit"
            aria-expanded={editing}
            onClick={() => setEditing(!editing)}
          >
            {t.goalEdit} <Icon name="edit" />
          </button>
        </div>
      </section>
      {editing && (
        <div className="panel">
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
        </div>
      )}

      {(account.status === 'out' || account.status === 'expired') && (
        <section className="review-call account-call">
          <div>
            <h2>{account.status === 'expired' ? t.sessionEndedTitle : t.keepLists}</h2>
            <p>{t.keepListsText}</p>
          </div>
          <a className="btn quiet" href="#/account">
            {t.signIn}
          </a>
        </section>
      )}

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
        <p className="all-done">
          <Icon name="check" /> {t.reviewNone}
        </p>
      )}

      {state.items.length > 0 && <ReminderSetting />}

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
            {(learning.length > 0 ? learning.slice(0, SHOWN) : [upNext!]).map((item) => (
              <li key={item.id}>
                <a className="card onward" href={`#/item/${item.id}`}>
                  <div className="grow">
                    <ItemTitle item={item} />
                    <ItemProgress item={item} />
                  </div>
                  <Icon name="next" />
                </a>
              </li>
            ))}
          </ul>
          {learning.length > SHOWN && (
            <a className="btn small quiet" href="#/lists" onClick={() => showList('learning')}>
              {t.seeAll(learning.length)}
            </a>
          )}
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
        <Mosaic perSurah={progress.perSurah} />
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
