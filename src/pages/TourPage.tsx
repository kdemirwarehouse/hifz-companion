import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { Icon } from '../ui/parts.tsx';
import { tourSteps, type TourStep } from '../ui/tour-steps.tsx';

/** Time to look around, and to read the text at an unhurried pace. */
const LOOK_MS = 3500;
const PER_LETTER_MS = 55;

const readingTime = (step: TourStep) =>
  LOOK_MS +
  PER_LETTER_MS * [step.title, step.text ?? '', ...step.keys.map(([, does]) => does)].join('').length;

/** Shows what the keys of the app do, one feature at a time, like a story. */
export function TourPage({ onClose }: { onClose: () => void }) {
  const { state, account, t } = useApp();
  const steps = tourSteps(t, state.lang, account.status !== 'closed');
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index]!;
  const last = index === steps.length - 1;
  const next = () => (last ? onClose() : setIndex(index + 1));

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
                  animationPlayState: paused ? 'paused' : 'running',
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
      <button className="btn wide" onClick={next}>
        {last ? t.tourDone : t.tourSkip}
      </button>
    </main>
  );
}
