import { useSyncExternalStore } from 'react';

/** Hash routes, so the phone's back button works without any server setup. */
export type Route =
  | { page: 'home' | 'lists' | 'add' | 'review' | 'weak' | 'backup' | 'account' | 'tour' }
  | { page: 'play'; source: string | undefined }
  | { page: 'item'; id: string };

export const go = (path: string) => {
  location.hash = path;
};

let previous: string | null = null;
addEventListener('hashchange', (e) => {
  previous = new URL(e.oldURL).hash;
});

/** Where a study page's back button leads: today if it was opened from there, else the lists. */
export const cameFromHome = () => previous !== null && parse(previous).page === 'home';

/** Leaves a page for the one before it, or for today if the app was opened on it. */
export const goBack = () => (previous === null ? location.replace('#/') : history.back());

function parse(hash: string): Route {
  const [page, id] = hash.replace(/^#\/?/, '').split('/');
  if (page === 'item' && id) return { page, id };
  if (
    page === 'lists' ||
    page === 'add' ||
    page === 'review' ||
    page === 'weak' ||
    page === 'backup' ||
    page === 'account' ||
    page === 'tour'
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
