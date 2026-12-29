import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useApp } from '../app-context.tsx';
import type { State } from '../lib/state.ts';
import { goBack } from '../router.ts';
import { Icon } from '../ui/parts.tsx';
import { tourSteps, type TourStep } from '../ui/tour-steps.tsx';

/** Time to look around, and to read the text at an unhurried pace. */
const LOOK_MS = 3500;
const PER_LETTER_MS = 55;

/** A shorter touch is a tap; a longer one only holds the story still. */
const TAP_MS = 300;

const readingTime = (step: TourStep) =>
  LOOK_MS +
  PER_LETTER_MS * [step.title, step.text ?? '', ...step.keys.map(([, does]) => does)].join('').length;

const TOURED_KEY = 'hifz-companion-toured';

/** Opens the tour for someone who has just arrived. Call it before the route is read. */
export function welcome(state: State) {
  try {
    if (localStorage.getItem(TOURED_KEY) || state.items.length > 0) return;
  } catch {
    // Without storage it would come back at every visit.
    return;
  }
  if (/^#?\/?$/.test(location.hash)) history.replaceState(null, '', '#/tour');
}

/** Shows what the keys of the app do, one feature at a time, like a story. */
export function TourPage({ waiting }: { waiting: boolean }) {
  const { state, account, t } = useApp();
  const steps = tourSteps(t, state.lang, account.status !== 'closed');
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const pressed = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index]!;
  const last = index === steps.length - 1;
  const onClose = () => {
    try {
      localStorage.setItem(TOURED_KEY, '1');
    } catch {
      // Nothing to remember it with; see welcome().
    }
    goBack();
  };
  const next = () => (last ? onClose() : setIndex(index + 1));
  const previous = () => setIndex(Math.max(0, index - 1));

  const press = () => {
    pressed.current = Date.now();
    setHeld(true);
  };
  /** As in stories: a tap on the left goes back, elsewhere it goes on. */
  const release = (e: PointerEvent) => {
    setHeld(false);
    if (Date.now() - pressed.current > TAP_MS) return;
    if (e.clientX < innerWidth / 3) previous();
    else if (!last) next();
  };

  const onKey = useRef<(key: string) => void>(() => {});
  onKey.current = (key) => {
    if (key === 'Escape') onClose();
    if (key === 'ArrowRight' && !last) next();
    if (key === 'ArrowLeft') previous();
  };
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey.current(e.key);
    addEventListener('keydown', listen);
    return () => removeEventListener('keydown', listen);
  }, []);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  return (
    <main className="tour">
      <div className="tour-bars" aria-hidden="true">
        {steps.map((_, i) => (
          <span key={i} className={i < index ? 'done' : undefined}>
            {i === index && (
              <i
                style={{
                  animationDuration: `${readingTime(step)}ms`,
                  animationPlayState: waiting || paused || held ? 'paused' : 'running',
                }}
                // The last feature stays until the person is ready to start.
                onAnimationEnd={() => !last && next()}
              />
            )}
          </span>
        ))}
      </div>
      <div className="row">
        <small className="grow">{t.tourStep(index + 1, steps.length)}</small>
        <button
          className="chip"
          aria-label={paused ? t.tourResume : t.tourPause}
          onClick={() => setPaused(!paused)}
        >
          <Icon name={paused ? 'listen' : 'pause'} />
        </button>
        <button className="chip" aria-label={t.tourClose} onClick={onClose}>
          <Icon name="cross" />
        </button>
      </div>
      <div
        className="tour-touch"
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={() => setHeld(false)}
        onPointerLeave={() => setHeld(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="tour-step" key={index}>
          <h1 ref={heading} tabIndex={-1}>
            {step.title}
          </h1>
          {step.text && <p>{step.text}</p>}
          {step.scene && (
            <div className="tour-scene" aria-hidden="true">
              {step.scene}
            </div>
          )}
          <ul>
            {step.keys.map(([key, does], i) => (
              <li key={i}>
                <span className="tour-key">{key}</span>
                <span>{does}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <button className="btn wide" onClick={next}>
        {last ? t.tourDone : t.tourSkip}
      </button>
    </main>
  );
}
