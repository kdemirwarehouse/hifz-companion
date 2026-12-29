import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';
import { ApiError, getAccount, getLists, logIn, logOut, putLists } from './lib/api.ts';
import { sameLists } from './lib/merge.ts';
import { initialState, parseState, reduce, type Action, type State } from './lib/state.ts';

const STORAGE_KEY = 'hifz-companion-account';
/** Waits for a pause in the tapping before saving. */
const SAVE_DELAY_MS = 2000;
const RETRY_MS = 30_000;

/** What this device and the account last agreed on. */
interface Synced {
  email: string;
  version: number;
  base: State | null;
}

export interface Account {
  /** "closed" until the server has what it needs to offer accounts, or while that is unknown. */
  status: 'closed' | 'out' | 'in' | 'expired';
  email: string | null;
  saving: 'saved' | 'saving' | 'failed';
  signIn: (email: string, code: string) => Promise<void>;
  /** Saves, then empties this device. Rejects, changing nothing, if saving is not possible. */
  signOut: () => Promise<void>;
  /** Empties this device without saving, to use another account after a session has ended. */
  leave: () => void;
}

function load(fallback: State): Synced | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (typeof raw?.email !== 'string' || !Number.isInteger(raw.version)) return null;
    return { email: raw.email, version: raw.version, base: raw.base && parseState(raw.base, fallback) };
  } catch {
    return null;
  }
}

/** Keeps the lists on this device and those in the account the same, once signed in. */
export function useAccount(state: State, dispatch: Dispatch<Action>): Account {
  const latest = useRef(state);
  latest.current = state;
  const [first] = useState(() => load(state));
  const synced = useRef(first);
  const [email, setEmail] = useState(first?.email ?? null);
  const [status, setStatus] = useState<Account['status']>(first ? 'in' : 'closed');
  const [saving, setSaving] = useState<Account['saving']>('saved');
  const running = useRef<Promise<void> | null>(null);

  const remember = useCallback((next: Synced | null) => {
    synced.current = next;
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Without storage the next visit merges from scratch, which loses nothing.
    }
  }, []);

  const exchange = useCallback(
    async (fetchFirst: boolean, closing: boolean) => {
      const take = (version: number, raw: unknown) => {
        const before = synced.current!;
        const there = parseState(raw, latest.current);
        const action = { type: 'merge', base: before.base, there } as const;
        // Not left to the next render: comparing the old lists below would save them over the new.
        latest.current = reduce(latest.current, action);
        dispatch(action);
        remember({ ...before, version, base: there });
      };
      if (fetchFirst) {
        const lists = await getLists();
        if (lists.state && lists.version !== synced.current?.version) {
          take(lists.version, lists.state);
        }
      }
      for (let tries = 0; tries < 5; tries++) {
        const before = synced.current;
        const sent = latest.current;
        if (!before || (before.base && sameLists(before.base, sent))) return;
        const result = await putLists(before.version, sent, closing);
        if (result.saved) {
          remember({ ...before, version: result.version, base: sent });
        } else {
          take(result.lists.version, result.lists.state);
        }
      }
    },
    [dispatch, remember],
  );

  /** One exchange at a time; rejects when the lists could not be saved. */
  const sync = useCallback(
    async (fetchFirst: boolean, closing = false) => {
      while (running.current) await running.current.catch(() => {});
      if (!synced.current) return;
      setSaving('saving');
      const run = exchange(fetchFirst, closing);
      running.current = run;
      try {
        await run;
        setSaving('saved');
        setStatus('in');
      } catch (error) {
        setSaving('failed');
        if (error instanceof ApiError && error.reason === 'session') setStatus('expired');
        throw error;
      } finally {
        running.current = null;
      }
    },
    [exchange],
  );

  // On opening: ask who is signed in, and fetch what other devices saved.
  useEffect(() => {
    const check = async () => {
      const account = await getAccount();
      if (!account.open) return;
      if (synced.current) {
        if (account.email === synced.current.email) await sync(true);
        else setStatus('expired');
      } else if (account.email) {
        // Signed in, but this browser lost its own record of it.
        remember({ email: account.email, version: 0, base: null });
        setEmail(account.email);
        await sync(true);
      } else setStatus('out');
    };
    check().catch(() => synced.current && setSaving('failed'));
  }, [sync, remember]);

  // After a change: save once the tapping pauses.
  useEffect(() => {
    const { current } = synced;
    if (status !== 'in' || !current || (current.base && sameLists(current.base, state))) return;
    setSaving('saving');
    const timer = setTimeout(() => sync(false).catch(() => {}), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state, status, sync]);

  // Leaving the app saves at once; coming back looks for changes from other devices.
  useEffect(() => {
    if (status !== 'in') return;
    const onVisibility = () =>
      void sync(document.visibilityState === 'visible', document.visibilityState === 'hidden').catch(
        () => {},
      );
    const onOnline = () => void sync(true).catch(() => {});
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('online', onOnline);
    const retry = saving === 'failed' ? setInterval(onOnline, RETRY_MS) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('online', onOnline);
      clearInterval(retry);
    };
  }, [status, saving, sync]);

  const leave = useCallback(() => {
    remember(null);
    setEmail(null);
    setStatus('out');
    const { lang, theme, audio } = latest.current;
    dispatch({ type: 'restore', state: { ...initialState(lang, theme), audio } });
  }, [dispatch, remember]);

  const signIn = useCallback(
    async (address: string, code: string) => {
      const signedIn = await logIn(address, code);
      if (synced.current?.email !== signedIn) {
        remember({ email: signedIn, version: 0, base: null });
      }
      setEmail(signedIn);
      setStatus('in');
      // Signing in worked even if this does not; it is tried again later.
      await sync(true).catch(() => {});
    },
    [remember, sync],
  );

  const signOut = useCallback(async () => {
    await sync(true);
    await logOut();
    leave();
  }, [sync, leave]);

  return { status, email, saving, signIn, signOut, leave };
}
