import { useState } from 'react';
import { useApp } from '../app-context.tsx';

const SEEN_KEY = 'hifz-companion-opened';

/** Once per visit: a reload in the middle of studying should not play it again. */
function firstTime(): boolean {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(SEEN_KEY) === null;
  } catch {
    return false;
  }
}

/**
 * A mushaf that opens over the app at launch. The app is already there underneath, and a tap skips
 * it. Its pages show plain lines rather than imitated text.
 */
export function Opening() {
  const { t } = useApp();
  const [shown, setShown] = useState(firstTime);
  if (!shown) return null;
  const close = () => {
    setShown(false);
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // It plays again after a reload, which does no harm.
    }
  };
  return (
    <div
      className="opening"
      aria-hidden="true"
      onClick={close}
      // The parts inside, and the glow, end earlier.
      onAnimationEnd={(e) => e.animationName === 'opening-out' && close()}
    >
      <div className="mushaf-3d">
        <div className="page-3d" />
        <div className="leaf second">
          <div className="page-3d" />
          <div className="page-3d back" />
        </div>
        <div className="leaf first">
          <div className="page-3d" />
          <div className="page-3d back" />
        </div>
        <div className="leaf cover">
          <div className="cover-front">
            <svg viewBox="-50 -50 100 100">
              <rect x="-30" y="-30" width="60" height="60" />
              <rect x="-30" y="-30" width="60" height="60" transform="rotate(45)" />
              <circle r="17" />
            </svg>
          </div>
          <div className="page-3d back" />
        </div>
      </div>
      <strong>{t.appName}</strong>
    </div>
  );
}
