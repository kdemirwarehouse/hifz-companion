import { useEffect, useRef, useState } from 'react';
import { useApp } from './app-context.tsx';
import { surahName } from './lib/i18n.ts';
import { getSurah } from './lib/quran.ts';
import { AccountPage } from './pages/AccountPage.tsx';
import { AddPage } from './pages/AddPage.tsx';
import { BackupPage } from './pages/BackupPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ItemPage } from './pages/ItemPage.tsx';
import { ListsPage } from './pages/ListsPage.tsx';
import { PlayPage } from './pages/PlayPage.tsx';
import { ReviewPage } from './pages/ReviewPage.tsx';
import { TourPage, welcome } from './pages/TourPage.tsx';
import { WeakPage } from './pages/WeakPage.tsx';
import { useRoute, type Route } from './router.ts';
import { Icon } from './ui/parts.tsx';
import { Opening, opensNow } from './ui/Opening.tsx';
import { PlayerBar, PlayerContext } from './ui/PlayerBar.tsx';
import { ReminderSync } from './ui/Reminder.tsx';
import { usePlayer } from './ui/usePlayer.ts';

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case 'home':
      return <HomePage />;
    case 'lists':
      return <ListsPage />;
    case 'add':
      return <AddPage />;
    case 'review':
      return <ReviewPage />;
    case 'play':
      return <PlayPage key={route.source} startWithWeak={route.source === 'weak'} />;
    case 'backup':
      return <BackupPage />;
    case 'account':
      return <AccountPage />;
    case 'weak':
      return <WeakPage />;
    case 'tour':
      return null;
    case 'item':
      return <ItemPage key={route.id} id={route.id} />;
  }
}

/** The pages each tab stands for. */
const TAB_PAGES: Record<'home' | 'lists' | 'play', Route['page'][]> = {
  home: ['home', 'review', 'weak', 'account'],
  lists: ['lists', 'item', 'add', 'backup'],
  play: ['play'],
};

export function App() {
  const { state, dispatch, t, saveFailed, undo, account } = useApp();
  const player = usePlayer(state.audio);
  const [opening, setOpening] = useState(() => {
    welcome(state);
    return opensNow();
  });
  const route = useRoute();
  const path = route.page === 'item' ? `item/${route.id}` : route.page;
  const dark = state.theme === 'dark';

  const surah =
    route.page === 'item' ? state.items.find((i) => i.id === route.id)?.surah : undefined;
  const title = {
    home: '',
    lists: t.lists,
    add: t.addTitle,
    review: t.reviewTitle,
    play: t.playTitle,
    backup: t.backupTitle,
    weak: t.weakTitle,
    account: t.account,
    tour: t.tour,
    item: surah ? surahName(getSurah(surah), state.lang) : '',
  }[route.page];
  useEffect(() => {
    document.title = title ? `${title} · ${t.appName}` : t.appName;
  }, [title, t]);

  const shownPath = useRef(path);
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would call as a cleanup.
    scrollTo(0, 0);
    if (shownPath.current === path) return;
    shownPath.current = path;
    // Tells screen readers a new page opened. The game has no heading until its text has loaded.
    const target = document.querySelector<HTMLElement>('main h1') ?? document.querySelector('main');
    target?.setAttribute('tabindex', '-1');
    target?.focus({ preventScroll: true });
  }, [path]);

  const tab = (page: keyof typeof TAB_PAGES) => {
    const active = TAB_PAGES[page].includes(route.page);
    return (
      <a href={`#/${page === 'home' ? '' : page}`} aria-current={active ? 'page' : undefined}>
        <Icon name={page} />
        {t[page]}
      </a>
    );
  };

  // Fills the screen: the tabs and the header stay out of the way.
  if (route.page === 'tour') {
    return (
      <>
        {opening && <Opening onDone={() => setOpening(false)} />}
        <TourPage waiting={opening} />
      </>
    );
  }

  return (
    <PlayerContext value={player}>
      {opening && <Opening onDone={() => setOpening(false)} />}
      <header className="top">
        <a className="brand" href="#/">
          {t.appName}
        </a>
        {account.status !== 'closed' && (
          <a
            className={account.status === 'in' ? 'chip signed-in' : 'chip'}
            href="#/account"
            aria-label={t.account}
          >
            <Icon name="person" />
          </a>
        )}
        <button
          className="chip lang"
          aria-label={t.switchLang}
          onClick={() => dispatch({ type: 'setLang', lang: state.lang === 'tr' ? 'en' : 'tr' })}
        >
          {(['tr', 'en'] as const).map((lang) => (
            <span key={lang} className={state.lang === lang ? 'on' : undefined}>
              {lang.toUpperCase()}
            </span>
          ))}
        </button>
        <button
          className="chip"
          aria-label={dark ? t.toLight : t.toDark}
          onClick={() => dispatch({ type: 'setTheme', theme: dark ? 'light' : 'dark' })}
        >
          <Icon name={dark ? 'sun' : 'moon'} />
        </button>
      </header>
      <main>
        {saveFailed && (
          <p className="warn" role="alert">
            {t.saveError}
          </p>
        )}
        <Page route={route} />
      </main>
      <div className="undo" role="status">
        {undo && (
          <p>
            {undo.message}
            <button onClick={undo.run}>{t.undo}</button>
          </p>
        )}
      </div>
      <ReminderSync />
      <PlayerBar />
      <nav className="tabs">
        {tab('home')}
        {tab('lists')}
        {tab('play')}
      </nav>
    </PlayerContext>
  );
}
