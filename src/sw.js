/**
 * Keeps a copy of the whole app on the device, so it opens without a connection. The build puts the
 * list of files and a version in the marked places below (vite.config.ts).
 */
/** @type {string[]} */
const FILES = [/* files */];
const CACHE = 'app-/* version */';
const PAGE = './';
/** Whatever headers a file was asked for with, it is the same file. */
const find = (/** @type {Request | string} */ file) => caches.match(file, { ignoreVary: true });
/** How long a slow connection may hold up the app before the saved copy opens. */
const PATIENCE_MS = 3000;

const worker = /** @type {any} */ (self);

worker.addEventListener('install', (/** @type {any} */ event) => {
  // Past this file altogether where browsers can do that: the save made while the app closes would
  // otherwise be lost with the page.
  event.addRoutes?.({ condition: { urlPattern: '/api/*' }, source: 'network' });
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        [PAGE, ...FILES].map(async (file) => {
          // Names in assets/ change with their content, so what an earlier version saved still holds.
          const saved = file.startsWith('assets/') ? await find(file) : undefined;
          return saved ? cache.put(file, saved) : cache.add(new Request(file, { cache: 'reload' }));
        }),
      ),
    ),
  );
});

// An update waits until the app is closed: an open page may still need files of its own version.
worker.addEventListener('activate', (/** @type {any} */ event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((n) => n.startsWith('app-') && n !== CACHE).map((n) => caches.delete(n)),
        ),
      )
      .then(() => worker.clients.claim()),
  );
});

/** The newest page while there is a connection, the saved one otherwise. */
async function page(/** @type {Request} */ request) {
  const saved = await find(PAGE);
  const fresh = fetch(request);
  if (!saved) return fresh;
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS, saved));
  return Promise.race([fresh.then((r) => (r.ok ? r : saved)).catch(() => saved), late]);
}

worker.addEventListener('fetch', (/** @type {any} */ event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Accounts and recitations always need the connection.
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  event.respondWith(
    request.mode === 'navigate'
      ? page(request)
      : find(request).then((saved) => saved ?? fetch(request)),
  );
});

worker.addEventListener('push', (/** @type {any} */ event) => {
  const { title, body } = event.data.json();
  event.waitUntil(
    // The tag lets today's reminder take the place of yesterday's.
    worker.registration.showNotification(title, { body, icon: 'icon-192.png', tag: 'review' }),
  );
});

worker.addEventListener('notificationclick', (/** @type {any} */ event) => {
  event.notification.close();
  event.waitUntil(
    worker.clients.matchAll({ type: 'window' }).then(async (/** @type {any[]} */ [open]) => {
      if (!open) return worker.clients.openWindow('./#/review');
      // Whatever was being done in the app stays as it was.
      return open.focus();
    }),
  );
});
