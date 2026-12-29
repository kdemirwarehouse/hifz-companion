import { useEffect, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { dueDays, saveReminder, startReminder, stopReminder, support } from '../lib/reminders.ts';
import { Icon } from './parts.tsx';

const STORAGE_KEY = 'hifz-companion-reminder';
const SAVE_DELAY_MS = 2000;
const HOURS = Array.from({ length: 19 }, (_, i) => i + 5);
const DEFAULT_HOUR = 20;

function savedHour(): number | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  const hour = Number(raw);
  return raw !== null && HOURS.includes(hour) ? hour : null;
}

const clock = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

/** Keeps the server's copy of the review days current. Shown nowhere; runs on every page. */
export function ReminderSync() {
  const { state, today } = useApp();
  const { lang, items } = state;
  const days = JSON.stringify(dueDays(items, today));
  useEffect(() => {
    const hour = support() === 'yes' && Notification.permission === 'granted' ? savedHour() : null;
    if (hour === null) return;
    let waiting = true;
    const save = (closing: boolean) => {
      if (!waiting) return;
      waiting = false;
      saveReminder({ hour, lang, days: JSON.parse(days) }, closing).catch(() => {});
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

/** Turns the daily reminder on and off and picks its hour. */
export function ReminderSetting() {
  const { state, account, t, today } = useApp();
  const [hour, setHour] = useState(savedHour);
  const [picked, setPicked] = useState(hour ?? DEFAULT_HOUR);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const able = support();
  if (able === 'no' || (account.status === 'closed' && hour === null)) return null;
  const on = hour !== null && able === 'yes' && Notification.permission === 'granted';

  const keep = (next: number | null) => {
    if (next === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, String(next));
    setHour(next);
  };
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
  const start = (at: number) =>
    attempt(async () => {
      const days = dueDays(state.items, today);
      if (!(await startReminder({ hour: at, lang: state.lang, days }))) {
        setProblem(t.reminderBlocked);
        return;
      }
      keep(at);
    });

  return (
    <section className="reminder">
      <button className="goal-edit" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="bell" /> {on ? t.reminderOn(clock(hour)) : t.reminderOff}
      </button>
      {open && (
        <div className="panel">
          {able === 'install' ? (
            <p>{t.reminderInstall}</p>
          ) : (
            <>
              <p className="hint">{t.reminderHelp}</p>
              <div className="row">
                <select
                  aria-label={t.reminderHour}
                  value={picked}
                  disabled={busy}
                  onChange={(e) => {
                    const at = Number(e.target.value);
                    setPicked(at);
                    if (on) void start(at);
                  }}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {clock(h)}
                    </option>
                  ))}
                </select>
                {on ? (
                  <button
                    className="btn quiet"
                    disabled={busy}
                    onClick={() =>
                      attempt(async () => {
                        await stopReminder();
                        keep(null);
                      })
                    }
                  >
                    {t.turnOff}
                  </button>
                ) : (
                  <button className="btn" disabled={busy} onClick={() => void start(picked)}>
                    {t.turnOn}
                  </button>
                )}
              </div>
              {problem && (
                <p className="warn" role="alert">
                  {problem}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
