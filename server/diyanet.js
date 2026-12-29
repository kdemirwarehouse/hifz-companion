/**
 * The ayah and hadith of the day from the Presidency of Religious Affairs of Türkiye (Diyanet).
 * Guide: https://awqatsalah.diyanet.gov.tr
 *
 * @typedef {{ text: string, source: string }} Quote
 * @typedef {{ ayah: Quote, hadith: Quote }} DailyTexts
 */

const BASE = 'https://awqatsalah.diyanet.gov.tr';
const TIMEOUT_MS = 10_000;

/** The service allows 10 requests a day, so a failed attempt is followed by a long pause. */
const PAUSE = 3 * 60 * 60;
/** Kept only as long as it is needed: storing the texts for good takes Diyanet's permission. */
const KEEP = 2 * 24 * 60 * 60;

/** Takes off the marks around a text, but not those within it. */
const unwrap = (/** @type {unknown} */ raw, /** @type {RegExp} */ marks) => {
  const text = typeof raw === 'string' ? raw.trim() : '';
  return marks.test(text) ? text.slice(1, -1).trim() : text;
};
const QUOTED = /^(?:"[^"]*"|“[^“”]*”)$/;
const BRACKETED = /^\([^()]*\)$/;

/**
 * @param {any} data what the service answers for a day
 * @returns {DailyTexts}
 */
export function readDaily(data) {
  const quote = (/** @type {string} */ name) => ({
    text: unwrap(data?.[name], QUOTED),
    source: unwrap(data?.[`${name}Source`], BRACKETED),
  });
  const daily = { ayah: quote('verse'), hadith: quote('hadith') };
  for (const { text, source } of Object.values(daily)) {
    // A text without its source is not worth showing.
    if (!text || !source) throw new Error('Diyanet: an incomplete answer');
  }
  return daily;
}

/**
 * @param {string} email
 * @param {string} password
 * @returns {() => Promise<DailyTexts>}
 */
export const diyanet = (email, password) => async () => {
  const call = async (/** @type {string} */ path, /** @type {RequestInit} */ init) => {
    const response = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Diyanet ${path}: ${response.status}`);
    const { success, data } = await response.json();
    if (!success || !data) throw new Error(`Diyanet ${path}: no data`);
    return data;
  };
  const { accessToken } = await call('/Auth/Login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return readDaily(
    await call('/api/DailyContent', { headers: { Authorization: `Bearer ${accessToken}` } }),
  );
};

/** The date in Türkiye, where the service's day begins. */
const dayInTurkey = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });

/**
 * Asks for the texts once a day and serves everyone from Redis. While the new ones cannot be had,
 * yesterday's stay; without those either, the answer is null.
 *
 * @param {import('./app.js').Redis} redis
 * @param {() => Promise<DailyTexts>} ask
 * @returns {() => Promise<DailyTexts | null>}
 */
export const oncePerDay = (redis, ask, today = dayInTurkey) => async () => {
  /** @type {string | null} */
  const raw = await redis('GET', 'daily');
  /** @type {{ day: string, texts: DailyTexts } | null} */
  const saved = raw ? JSON.parse(raw) : null;
  const day = today();
  if (saved?.day === day) return saved.texts;
  // Only the first of many visitors asks.
  if (!(await redis('SET', `daily-asked:${day}`, 1, 'NX', 'EX', PAUSE))) return saved?.texts ?? null;
  try {
    const texts = await ask();
    await redis('SET', 'daily', JSON.stringify({ day, texts }), 'EX', KEEP);
    return texts;
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Diyanet: failed');
    return saved?.texts ?? null;
  }
};
