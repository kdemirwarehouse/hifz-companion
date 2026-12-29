import { useSyncExternalStore } from 'react';

/** Hash routes, so the phone's back button works without any server setup. */
export type Route =
  | { page: 'home' | 'lists' | 'add' | 'review' | 'weak' | 'backup' }
  | { page: 'play'; source: string | undefined }
  | { page: 'item'; id: string };

export const go = (path: string) => {
  location.hash = path;
};

function parse(hash: string): Route {
  const [page, id] = hash.replace(/^#\/?/, '').split('/');
  if (page === 'item' && id) return { page, id };
  if (
    page === 'lists' ||
    page === 'add' ||
    page === 'review' ||
    page === 'weak' ||
    page === 'backup'
  ) {
    return { page };
  }
  if (page === 'play') return { page, source: id };
  return { page: 'home' };
}

const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify);
  return () => removeEventListener('hashchange', notify);
};

export const useRoute = (): Route => parse(useSyncExternalStore(subscribe, () => location.hash));
