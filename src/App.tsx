import { useEffect } from 'react';
import { useApp } from './app-context.tsx';
import { AddPage } from './pages/AddPage.tsx';
import { BackupPage } from './pages/BackupPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ItemPage } from './pages/ItemPage.tsx';
import { ListsPage } from './pages/ListsPage.tsx';
import { PlayPage } from './pages/PlayPage.tsx';
import { ReviewPage } from './pages/ReviewPage.tsx';
import { WeakPage } from './pages/WeakPage.tsx';
import { useRoute, type Route } from './router.ts';
import { Icon } from './ui/parts.tsx';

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
    case 'weak':
      return <WeakPage />;
    case 'item':
      return <ItemPage key={route.id} id={route.id} />;
  }
}

export function App() {
  const { state, dispatch, t, saveFailed } = useApp();
  const route = useRoute();
  const path = route.page === 'item' ? `item/${route.id}` : route.page;
  const dark = state.theme === 'dark';

  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would call as a cleanup.
    scrollTo(0, 0);
  }, [path]);

  const tab = (page: 'home' | 'lists' | 'play') => {
    const active = route.page === page || (page === 'lists' && ['item', 'add', 'backup'].includes(route.page));
    return (
      <a href={`#/${page === 'home' ? '' : page}`} aria-current={active ? 'page' : undefined}>
        <Icon name={page} />
        {t[page]}
      </a>
    );
  };

  return (
    <>
      <header className="top">
        <a className="brand" href="#/">
          {t.appName}
        </a>
        <button
          className="chip"
          aria-label={t.switchLang}
          onClick={() => dispatch({ type: 'setLang', lang: state.lang === 'tr' ? 'en' : 'tr' })}
        >
          {state.lang === 'tr' ? 'EN' : 'TR'}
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
      <nav className="tabs">
        {tab('home')}
        {tab('lists')}
        {tab('play')}
      </nav>
    </>
  );
}
