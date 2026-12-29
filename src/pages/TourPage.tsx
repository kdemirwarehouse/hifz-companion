import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { Icon } from '../ui/parts.tsx';
import { tourSteps } from '../ui/tour-steps.tsx';

/** Shows what the keys of the app do, one feature at a time, like a story. */
export function TourPage({ onClose }: { onClose: () => void }) {
  const { state, account, t } = useApp();
  const steps = tourSteps(t, state.lang, account.status !== 'closed');
  const [index, setIndex] = useState(0);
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
          <span key={i} className={i <= index ? 'done' : undefined} />
        ))}
      </div>
      <div className="row">
        <small className="grow">{t.tourStep(index + 1, steps.length)}</small>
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
