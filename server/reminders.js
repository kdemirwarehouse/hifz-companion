import { createHash } from 'node:crypto';

/**
 * A notification on the days that have reviews, at the time the user picked. Works without an
 * account. In Redis:
 *
 *   vapid                 the key pair that signs the notifications, made on first use
 *   reminders             a hash: device id → Reminder
 *   reminded:<id>:<day>   set once a day's notification has been sent
 *
 * @typedef {{ endpoint: string, keys: { p256dh: string, auth: string } }} Subscription
 * @typedef {{ subscription: Subscription, lang: 'tr' | 'en', time: number, zone: string,
 *   days: Record<string, number>, seen: number }} Reminder `time`: minutes since midnight there;
 *   `days`: how many reviews fall on each day
 * @typedef {{ publicKey: string, privateKey: string }} Keys
 * @typedef {{
 *   createKeys: () => Keys,
 *   send: (to: Subscription, message: string, keys: Keys) => Promise<unknown>,
 * }} Push
 */

const MINUTE_MS = 60 * 1000;
const DAY_MINUTES = 24 * 60;
const DAY_MS = DAY_MINUTES * MINUTE_MS;
/** How late a reminder may still be sent. Runs are 15 minutes apart and may themselves be late. */
const GRACE_MINUTES = 60;
/** Someone who has not opened the app for this long is left alone. */
const FORGET_MS = 30 * DAY_MS;
const MAX_DEVICES = 5000;
const MAX_DAYS = 400;
const AT_ONCE = 20;
/** The push services of the browsers. Anything else could make the server call any address. */
const PUSH_HOST =
  /^(?:fcm\.googleapis\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/;

const TEXT = {
  tr: (/** @type {number} */ n) => ({
    title: 'Tekrar zamanı',
    body: `Bugün ${n} tekrarın var. Birkaç dakika yeter.`,
  }),
  en: (/** @type {number} */ n) => ({
    title: 'Time to review',
    body: `You have ${n} ${n === 1 ? 'review' : 'reviews'} today. A few minutes will do.`,
  }),
};

/** @param {string} zone @param {number} now */
function localTime(zone, now) {
  const text = new Date(now).toLocaleString('sv-SE', { timeZone: zone });
  return { day: text.slice(0, 10), time: Number(text.slice(11, 13)) * 60 + Number(text.slice(14, 16)) };
}

/** @param {any} raw @returns {Subscription | null} */
function readSubscription(raw) {
  const { endpoint, keys } = raw ?? {};
  if (typeof endpoint !== 'string' || endpoint.length > 1000 || !URL.canParse(endpoint)) return null;
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.port || !PUSH_HOST.test(url.hostname)) return null;
  const valid = [keys?.p256dh, keys?.auth].every((k) => typeof k === 'string' && k.length < 200);
  return valid ? { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } } : null;
}

/** @param {any} body @param {number} now @returns {Reminder | null} */
export function readReminder(body, now) {
  const subscription = readSubscription(body.subscription);
  const { zone, days } = body;
  // The first version of the app sent a whole hour.
  const time = body.time ?? body.hour * 60;
  if (!subscription || !Number.isInteger(time) || time < 0 || time >= DAY_MINUTES) return null;
  if (typeof days !== 'object' || days === null || Object.keys(days).length > MAX_DAYS) return null;
  for (const [day, n] of Object.entries(days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(n) || n < 1) return null;
  }
  try {
    localTime(String(zone), now);
  } catch {
    return null; // not a time zone
  }
  return { subscription, lang: body.lang === 'en' ? 'en' : 'tr', time, zone: String(zone), days, seen: now };
}

/**
 * @param {import('./app.js').Redis} redis
 * @param {Push} push
 */
export function createReminders(redis, push, clock = Date.now) {
  /** @returns {Promise<Keys>} */
  async function keys() {
    const saved = await redis('GET', 'vapid');
    if (saved) return JSON.parse(saved);
    await redis('SET', 'vapid', JSON.stringify(push.createKeys()), 'NX');
    return JSON.parse(await redis('GET', 'vapid'));
  }
  const idOf = (/** @type {string} */ endpoint) => createHash('sha256').update(endpoint).digest('hex');

  /** @param {string} id @param {Reminder} reminder */
  async function remind(id, reminder) {
    const now = clock();
    if (now - reminder.seen > FORGET_MS) return void (await redis('HDEL', 'reminders', id));
    const time = reminder.time ?? /** @type {any} */ (reminder).hour * 60;
    const late = (localTime(reminder.zone, now).time - time + DAY_MINUTES) % DAY_MINUTES;
    if (late > GRACE_MINUTES) return;
    // Shortly after midnight, a reminder from before it still belongs to the day that ended.
    const { day } = localTime(reminder.zone, now - late * MINUTE_MS);
    const count = Object.entries(reminder.days).reduce((sum, [d, n]) => (d <= day ? sum + n : sum), 0);
    if (count === 0) return;
    const sent = `reminded:${id}:${day}`;
    if (!(await redis('SET', sent, 1, 'NX', 'EX', (2 * DAY_MS) / 1000))) return;
    try {
      await push.send(reminder.subscription, JSON.stringify(TEXT[reminder.lang](count)), await keys());
    } catch (error) {
      const status = /** @type {any} */ (error)?.statusCode;
      // The app was removed or notifications were turned off in the browser.
      if (status === 404 || status === 410) await redis('HDEL', 'reminders', id);
      else {
        console.error('A reminder could not be sent:', status ?? '');
        await redis('DEL', sent);
      }
    }
  }

  return {
    publicKey: async () => (await keys()).publicKey,

    /** @param {Reminder} reminder @returns {Promise<boolean>} false when there is no room */
    async save(reminder) {
      const id = idOf(reminder.subscription.endpoint);
      if ((await redis('HLEN', 'reminders')) >= MAX_DEVICES && !(await redis('HEXISTS', 'reminders', id))) {
        return false;
      }
      await redis('HSET', 'reminders', id, JSON.stringify(reminder));
      return true;
    },

    remove: (/** @type {string} */ endpoint) => redis('HDEL', 'reminders', idOf(endpoint)),

    /** Runs every 15 minutes (vercel.json). Anyone may start it: each device still gets one a day. */
    async run() {
      if (!(await redis('SET', 'reminding', 1, 'NX', 'EX', 60))) return;
      /** @type {string[]} */
      const all = (await redis('HGETALL', 'reminders')) ?? [];
      for (let i = 0; i < all.length; i += 2 * AT_ONCE) {
        const some = all.slice(i, i + 2 * AT_ONCE);
        await Promise.all(
          some.flatMap((id, j) => (j % 2 ? [] : [remind(id, JSON.parse(some[j + 1] ?? ''))])),
        );
      }
    },
  };
}
