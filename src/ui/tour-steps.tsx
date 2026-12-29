import type { ReactNode } from 'react';
import { useApp, useQuran } from '../app-context.tsx';
import { surahName, type Strings } from '../lib/i18n.ts';
import { ayahText, getSurah } from '../lib/quran.ts';
import type { Lang } from '../lib/state.ts';
import { Icon } from './parts.tsx';

/** Al-Ikhlas: short, and known to nearly everyone. */
const SURAH = 112;

export interface TourStep {
  title: string;
  text?: string;
  /** A piece of the screen the keys are found on. */
  scene?: ReactNode;
  /** Each key as it looks in the app, with what it does. */
  keys: [key: ReactNode, does: string][];
}

/** Ayahs of the example surah as the study page shows them. */
function Ayahs({ known = 0, playing, hide }: { known?: number; playing?: number; hide?: number[] }) {
  const { text } = useQuran();
  return (
    <div className="mushaf" dir="rtl" lang="ar">
      {[1, 2].map((n) => (
        <div key={n} className={playing === n ? 'ayah playing' : 'ayah'}>
          <div className="ayah-controls">
            <span className="ayah-mark" aria-pressed={n <= known}>
              {n}
            </span>
            <span className="ayah-play">
              <Icon name={playing === n ? 'stop' : 'listen'} />
            </span>
          </div>
          <p>
            {(text ? ayahText(text, SURAH, n) : '').split(' ').map((word, i) => (
              <span key={i}>
                {i > 0 && ' '}
                <span className={hide?.includes(i) ? 'hidden-word' : undefined}>{word}</span>
              </span>
            ))}
          </p>
        </div>
      ))}
    </div>
  );
}

function PlayerScene() {
  const { state, t } = useApp();
  return (
    <div className="player">
      <div className="player-row">
        <span className="grow">
          <strong>{surahName(getSurah(SURAH), state.lang)}</strong>
          <small>{t.ayahNo(2)}</small>
        </span>
        <span className="player-button">
          <Icon name="previous" />
        </span>
        <span className="player-button main">
          <Icon name="pause" />
        </span>
        <span className="player-button">
          <Icon name="skip" />
        </span>
        <span className="player-button">
          <Icon name="cross" />
        </span>
      </div>
      <div className="tour-seek" />
    </div>
  );
}

export function tourSteps(t: Strings, lang: Lang, accounts: boolean): TourStep[] {
  const small = (label: string, icon?: ReactNode) => (
    <span className="btn small">
      {icon} {label}
    </span>
  );
  const quiet = (label: string) => <span className="btn small quiet">{label}</span>;
  const chip = (icon: ReactNode) => <span className="chip">{icon}</span>;
  const list = (label: string) => <strong>{label}</strong>;
  const grade = (name: 'forgot' | 'hard' | 'easy') => (
    <span className={`btn small grade ${name}`}>{t[name]}</span>
  );
  return [
    {
      title: t.tourLists.title,
      keys: [
        [small(t.add, <Icon name="plus" />), t.tourLists.add],
        [list(t.memorized), t.tourLists.memorized],
        [list(t.learning), t.tourLists.learning],
        [list(t.todo), t.tourLists.todo],
      ],
    },
    {
      title: t.tourMark.title,
      scene: <Ayahs known={1} />,
      keys: [
        [
          <span className="ayah-mark" aria-pressed="true">
            1
          </span>,
          t.tourMark.mark,
        ],
        [quiet(t.options), t.tourMark.options],
      ],
    },
    {
      title: t.tourListen.title,
      scene: <Ayahs playing={1} />,
      keys: [
        [small(t.listenAll, <Icon name="listen" />), t.tourListen.all],
        [
          <span className="ayah-play">
            <Icon name="listen" />
          </span>,
          t.tourListen.one,
        ],
        [quiet(t.sound), t.tourListen.sound],
      ],
    },
    {
      title: t.tourPlayer.title,
      text: t.tourPlayer.text,
      scene: <PlayerScene />,
      keys: [
        [
          <span className="player-row">
            <span className="player-button">
              <Icon name="previous" />
            </span>
            <span className="player-button">
              <Icon name="skip" />
            </span>
          </span>,
          t.tourPlayer.skip,
        ],
        [<span className="tour-seek" />, t.tourPlayer.seek],
        [
          <span className="player-button">
            <Icon name="cross" />
          </span>,
          t.tourPlayer.close,
        ],
      ],
    },
    {
      title: t.tourHide.title,
      scene: <Ayahs hide={[1, 2]} />,
      keys: [
        [quiet(t.hideWords), t.tourHide.hide],
        [<span className="tour-word" />, t.tourHide.word],
      ],
    },
    {
      title: t.tourReview.title,
      text: t.tourReview.text,
      keys: [
        [grade('forgot'), t.tourReview.forgot],
        [grade('hard'), t.tourReview.hard],
        [grade('easy'), t.tourReview.easy],
      ],
    },
    {
      title: t.tourPlay.title,
      keys: [
        [small(t.startRound), t.tourPlay.start],
        [list(t.weakTitle), t.tourPlay.weak],
      ],
    },
    {
      title: t.tourTop.title,
      keys: [
        ...(accounts
          ? [[chip(<Icon name="person" />), t.tourTop.account] as [ReactNode, string]]
          : []),
        [
          <span className="chip lang">
            {(['tr', 'en'] as const).map((l) => (
              <span key={l} className={l === lang ? 'on' : undefined}>
                {l.toUpperCase()}
              </span>
            ))}
          </span>,
          t.tourTop.lang,
        ],
        [chip(<Icon name="moon" />), t.tourTop.theme],
      ],
    },
  ];
}
