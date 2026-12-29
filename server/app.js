import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { createReminders, readReminder } from './reminders.js';

/**
 * Accounts without passwords: a code sent by email opens a session, and the session gives access to
 * one saved copy of the lists. Everything lives in Redis:
 *
 *   code:<user>     salted hash of the code sent last, for 10 minutes
 *   tries:<user>    wrong guesses at that code
 *   session:<hash>  the email address behind a session cookie; the cookie itself is never stored
 *   lists:<user>    { version, state }
 *
 * <user> is a hash of the email address.
 *
 * @typedef {(...args: (string | number)[]) => Promise<any>} Redis
 * @typedef {(to: string, code: string, lang: 'tr' | 'en') => Promise<unknown>} SendCode
 */

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;
const CODE_LIFE = 10 * MINUTE;
const SESSION_LIFE = 365 * DAY;
const MAX_TRIES = 5;
/** Codes per address and visitor, and in all: the mailbox that sends them has a daily limit too. */
const LIMITS = { address: 10, visitor: 20, all: 200 };
const REMINDER_LIMIT = 500;
const MAX_BODY = 1_000_000;
const COOKIE = '__Host-session';

/** Saves only if nobody else saved since; answers the version that is now stored. */
const SAVE = `
local saved = redis.call('GET', KEYS[1])
local version = saved and cjson.decode(saved).version or 0
if version ~= tonumber(ARGV[1]) then return -1 end
redis.call('SET', KEYS[1], '{"version":' .. (version + 1) .. ',"state":' .. ARGV[2] .. '}')
return version + 1`;

/** Counts one more, starting the clock with the first. */
const COUNT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`;

const sha256 = (/** @type {string} */ text) => createHash('sha256').update(text).digest('hex');

/** @param {unknown} raw */
function readEmail(raw) {
  const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(email)
    ? email
    : null;
}

const json = (/** @type {unknown} */ body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

const cookie = (/** @type {string} */ value, /** @type {number} */ age) => ({
  'Set-Cookie': `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`,
});

/** @param {{ redis: Redis, sendCode: SendCode, push: import('./reminders.js').Push } | null} services
 *   null until all are set up */
export function createApp(services) {
  if (!services) {
    return async (/** @type {Request} */ request) =>
      new URL(request.url).pathname === '/api/account'
        ? json({ open: false, email: null })
        : json({ error: 'closed' }, 503);
  }
  const { redis, sendCode, push } = services;
  const reminders = createReminders(redis, push);

  const count = (/** @type {string} */ key, /** @type {number} */ seconds) =>
    redis('EVAL', COUNT, 1, key, seconds);

  /** @param {Request} request */
  async function session(request) {
    const token = request.headers.get('cookie')?.match(/(?:^|; )__Host-session=([\w-]+)/)?.[1];
    if (!token) return null;
    const key = `session:${sha256(token)}`;
    /** @type {string | null} */
    const email = await redis('GET', key);
    return email ? { email, token, key } : null;
  }

  /** @type {Record<string, (request: Request, body: any) => Promise<Response>>} */
  const routes = {
    async 'GET /api/account'(request) {
      const current = await session(request);
      if (!current) return json({ open: true, email: null });
      // Every visit renews the year, so regular use never ends in a surprise sign-out.
      await redis('EXPIRE', current.key, SESSION_LIFE);
      return json({ open: true, email: current.email }, 200, cookie(current.token, SESSION_LIFE));
    },

    async 'POST /api/code'(request, body) {
      const email = readEmail(body.email);
      if (!email) return json({ error: 'email' }, 400);
      const user = sha256(email);
      const visitor = request.headers.get('x-real-ip') ?? 'unknown';
      if (!(await redis('SET', `wait:${user}`, 1, 'NX', 'EX', MINUTE))) {
        return json({ error: 'wait' }, 429);
      }
      if (
        (await count(`codes:${sha256(visitor)}`, DAY)) > LIMITS.visitor ||
        (await count(`codes:${user}`, DAY)) > LIMITS.address ||
        (await count('codes:all', DAY)) > LIMITS.all
      ) {
        return json({ error: 'limit' }, 429);
      }
      const code = String(randomInt(1_000_000)).padStart(6, '0');
      const salt = randomBytes(16).toString('hex');
      await redis('SET', `code:${user}`, `${salt}:${sha256(salt + code)}`, 'EX', CODE_LIFE);
      await redis('DEL', `tries:${user}`);
      try {
        await sendCode(email, code, body.lang === 'en' ? 'en' : 'tr');
      } catch (error) {
        console.error('The code could not be sent:', error instanceof Error ? error.message : '');
        // Nothing arrived, so trying again at once is fine.
        await redis('DEL', `wait:${user}`, `code:${user}`);
        return json({ error: 'send' }, 502);
      }
      return json({ ok: true });
    },

    async 'POST /api/login'(_request, body) {
      const email = readEmail(body.email);
      const code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : '';
      if (!email || !/^\d{6}$/.test(code)) return json({ error: 'code' }, 400);
      const user = sha256(email);
      // Counted before checking, so guesses sent at the same moment count too.
      if ((await count(`tries:${user}`, CODE_LIFE)) > MAX_TRIES) return json({ error: 'code' }, 400);
      const [salt = '', hash = ''] = String((await redis('GET', `code:${user}`)) ?? '').split(':');
      const matches =
        hash.length === 64 && timingSafeEqual(Buffer.from(hash), Buffer.from(sha256(salt + code)));
      // Deleting succeeds once, so a code cannot be used twice.
      if (!matches || (await redis('DEL', `code:${user}`)) !== 1) return json({ error: 'code' }, 400);
      const token = randomBytes(32).toString('base64url');
      await redis('SET', `session:${sha256(token)}`, email, 'EX', SESSION_LIFE);
      return json({ email }, 200, cookie(token, SESSION_LIFE));
    },

    async 'POST /api/logout'(request) {
      const current = await session(request);
      if (current) await redis('DEL', current.key);
      return json({ ok: true }, 200, cookie('', 0));
    },

    async 'GET /api/lists'(request) {
      const current = await session(request);
      if (!current) return json({ error: 'session' }, 401);
      const saved = await redis('GET', `lists:${sha256(current.email)}`);
      return json(saved ? JSON.parse(saved) : { version: 0, state: null });
    },

    async 'PUT /api/lists'(request, body) {
      const current = await session(request);
      if (!current) return json({ error: 'session' }, 401);
      if (!Number.isInteger(body.version) || !Array.isArray(body.state?.items)) {
        return json({ error: 'lists' }, 400);
      }
      const key = `lists:${sha256(current.email)}`;
      const version = await redis('EVAL', SAVE, 1, key, body.version, JSON.stringify(body.state));
      if (version > 0) return json({ version });
      const saved = await redis('GET', key);
      return json(saved ? JSON.parse(saved) : { version: 0, state: null }, 409);
    },

    async 'GET /api/reminder'() {
      return json({ key: await reminders.publicKey() });
    },

    async 'PUT /api/reminder'(request, body) {
      const reminder = readReminder(body, Date.now());
      if (!reminder) return json({ error: 'reminder' }, 400);
      const visitor = request.headers.get('x-real-ip') ?? 'unknown';
      const allowed = (await count(`reminder:${sha256(visitor)}`, DAY)) <= REMINDER_LIMIT;
      if (!allowed || !(await reminders.save(reminder))) return json({ error: 'limit' }, 429);
      return json({ ok: true });
    },

    async 'DELETE /api/reminder'(_request, body) {
      if (typeof body.endpoint === 'string') await reminders.remove(body.endpoint);
      return json({ ok: true });
    },

    async 'GET /api/remind'() {
      await reminders.run();
      return json({ ok: true });
    },
  };

  return async (/** @type {Request} */ request) => {
    const url = new URL(request.url);
    const route = routes[`${request.method} ${url.pathname}`];
    if (!route) return json({ error: 'route' }, 404);
    let body = {};
    if (request.method !== 'GET') {
      // Other sites cannot send JSON here without the browser asking first, which is never allowed.
      const origin = request.headers.get('origin');
      const host = request.headers.get('host') ?? url.host;
      const ours = !origin || origin === `https://${host}` || origin === `http://${host}`;
      if (!ours || !request.headers.get('content-type')?.startsWith('application/json')) {
        return json({ error: 'request' }, 403);
      }
      const text = await request.text();
      if (text.length > MAX_BODY) return json({ error: 'size' }, 413);
      try {
        body = JSON.parse(text);
      } catch {
        body = {};
      }
      if (typeof body !== 'object' || body === null) body = {};
    }
    try {
      return await route(request, body);
    } catch (error) {
      console.error(route.name, error instanceof Error ? error.message : '');
      return json({ error: 'server' }, 500);
    }
  };
}
