import { useEffect, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { DAY, formatTime, parseTime } from '../lib/clock.ts';
import { dueDays, saveReminder, startReminder, stopReminder, support } from '../lib/reminders.ts';
import { Clock } from './Clock.tsx';
import { Icon } from './parts.tsx';

const STORAGE_KEY = 'hifz-companion-reminder';
const SAVE_DELAY_MS = 2000;
const DEFAULT_TIME = 20 * 60;

const savedTime = () => parseTime(localStorage.getItem(STORAGE_KEY));

/** Keeps the server's copy of the review days current. Shown nowhere; runs on every page. */
export function ReminderSync() {
  const { state, today } = useApp();
  const { lang, items } = state;
  const days = JSON.stringify(dueDays(items, today));
  useEffect(() => {
    const time = support() === 'yes' && Notification.permission === 'granted' ? savedTime() : null;
    if (time === null) return;
    let waiting = true;
    const save = (closing: boolean) => {
      if (!waiting) return;
      waiting = false;
      saveReminder({ time, lang, days: JSON.parse(days) }, closing).catch(() => {});
    };
    const timer = setTimeout(save, SAVE_DELAY_MS, false);
    // People often close the app right after a review.
    const onHide = () => document.visibilityState === 'hidden' && save(true);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [days, lang]);
  return null;
}

/** Turns the daily reminder on and off and picks its time. */
export function ReminderSetting() {
  const { state, account, t, today } = useApp();
  const [saved, setSaved] = useState(savedTime);
  const [picked, setPicked] = useState(saved ?? DEFAULT_TIME);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const able = support();
  if (able === 'no' || (account.status === 'closed' && saved === null)) return null;
  const on = saved !== null && able === 'yes' && Notification.permission === 'granted';

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem('');
    try {
      await work();
    } catch {
      setProblem(t.reminderFailed);
    }
    setBusy(false);
  };
  const start = (time: number) =>
    attempt(async () => {
      const days = dueDays(state.items, today);
      if (!(await startReminder({ time, lang: state.lang, days }))) {
        setProblem(t.reminderBlocked);
        return;
      }
      localStorage.setItem(STORAGE_KEY, formatTime(time));
      setSaved(time);
    });
  const stop = () =>
    attempt(async () => {
      await stopReminder();
      localStorage.removeItem(STORAGE_KEY);
      setSaved(null);
    });
  const pick = (time: number) => {
    setPicked(time);
    if (on && time !== saved) void start(time);
  };

  return (
    <section className="reminder">
      <button className="goal-edit" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="bell" /> {on ? t.reminderOn(formatTime(saved)) : t.reminderOff}
      </button>
      {open && able === 'install' && (
        <div className="panel">
          <p>{t.reminderInstall}</p>
        </div>
      )}
      {open && able === 'yes' && (
        <div className="panel alarm">
          <div className="alarm-head">
            <output aria-label={t.reminderTime}>{formatTime(picked)}</output>
            <button
              className="switch"
              role="switch"
              aria-checked={on}
              aria-label={t.reminder}
              disabled={busy}
              onClick={() => void (on ? stop() : start(picked))}
            />
          </div>
          <Clock time={picked} onChange={setPicked} onDone={pick} />
          <div className="segments repeats" role="group" aria-label={t.halfOfDay}>
            {[t.beforeNoon, t.afterNoon].map((label, half) => {
              const current = picked >= DAY / 2 ? 1 : 0;
              return (
                <button
                  key={label}
                  aria-pressed={half === current}
                  onClick={() => half !== current && pick((picked + DAY / 2) % DAY)}
                >
                  <Icon name={half ? 'moon' : 'sun'} /> {label}
                </button>
              );
            })}
          </div>
          <p className="hint">{t.reminderHelp}</p>
          {problem && (
            <p className="warn" role="alert">
              {problem}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
