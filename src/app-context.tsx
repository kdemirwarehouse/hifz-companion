import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import { dayKey } from './lib/dates.ts';
import { STRINGS, type Strings } from './lib/i18n.ts';
import { loadQuran, type QuranText } from './lib/quran.ts';
import { useAccount, type Account } from './useAccount.ts';
import { initialState, parseState, reduce, type Action, type State } from './lib/state.ts';

const STORAGE_KEY = 'hifz-companion';

interface AppContext {
  state: State;
  dispatch: Dispatch<Action>;
  t: Strings;
  today: string;
  saveFailed: boolean;
  account: Account;
  /** Like dispatch, but offers a way back for a few seconds. */
  perform: (action: Action, message: string) => void;
  /** What can be undone now, if anything. */
  undo: { message: string; run: () => void } | null;
}

const UNDO_MS = 7000;

const Context = createContext<AppContext | null>(null);

export function useApp(): AppContext {
  const value = useContext(Context);
  if (!value) throw new Error('useApp needs AppProvider');
  return value;
}

function load(): State {
  const fallback = initialState(
    navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en',
    matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  );
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
    return saved ? parseState(JSON.parse(saved), fallback) : fallback;
  } catch {
    // Unreadable data is about to be overwritten, so keep a copy that could be recovered.
    if (saved) {
      try {
        localStorage.setItem(`${STORAGE_KEY}-damaged`, saved);
      } catch {
        // Storage is unavailable; the save warning covers this.
      }
    }
    return fallback;
  }
}

/** The current day, refreshed when the app comes back to the foreground or midnight passes. */
function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const refresh = () => setToday(dayKey(new Date()));
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, undefined, load);
  const [saveFailed, setSaveFailed] = useState(false);
  const [last, setLast] = useState<{ message: string; before: State; after: State } | null>(null);
  const timer = useRef(0);
  const account = useAccount(state, dispatch);
  const today = useToday();
  const t = STRINGS[state.lang];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.lang = state.lang;
    const bar = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar);
  }, [state.theme, state.lang]);

  const perform = (action: Action, message: string) => {
    const after = reduce(state, action);
    dispatch({ type: 'restore', state: after });
    setLast({ message, before: state, after });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLast(null), UNDO_MS);
  };
  // Going back would also drop anything done since, so the offer ends with the next change.
  const undo =
    last && last.after === state
      ? {
          message: last.message,
          run: () => {
            dispatch({ type: 'restore', state: last.before });
            setLast(null);
          },
        }
      : null;

  return (
    <Context.Provider value={{ state, dispatch, t, today, saveFailed, account, perform, undo }}>
      {children}
    </Context.Provider>
  );
}

export function useQuran() {
  const [text, setText] = useState<QuranText | null>(null);
  const [failed, setFailed] = useState(false);
  const retry = useCallback(() => {
    setFailed(false);
    loadQuran().then(setText, () => setFailed(true));
  }, []);
  useEffect(retry, [retry]);
  return { text, failed, retry };
}
