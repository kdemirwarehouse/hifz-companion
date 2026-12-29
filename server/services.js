import nodemailer from 'nodemailer';
import { diyanet, oncePerDay } from './diyanet.js';

/**
 * Redis over HTTPS, as Upstash serves it.
 * @param {string} url
 * @param {string} token
 * @returns {import('./app.js').Redis}
 */
export const connectRedis =
  (url, token) =>
  async (...command) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    const { result, error } = await response.json();
    if (!response.ok || error) throw new Error(`Redis ${command[0]}: ${error ?? response.status}`);
    return result;
  };

const MAIL = {
  tr: {
    name: 'Ezber Yoldaşı',
    subject: (/** @type {string} */ code) => `Giriş kodun: ${code}`,
    text: (/** @type {string} */ code) =>
      `Ezber Yoldaşı giriş kodun: ${code}\n\nKod 10 dakika geçerli. Bu kodu sen istemediysen bu e-postayı yok sayabilirsin.`,
  },
  en: {
    name: 'Hifz Companion',
    subject: (/** @type {string} */ code) => `Your sign-in code: ${code}`,
    text: (/** @type {string} */ code) =>
      `Your Hifz Companion sign-in code: ${code}\n\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.`,
  },
};

/**
 * @param {string} user the Gmail address that sends the codes
 * @param {string} pass an app password of that account
 * @returns {import('./app.js').SendCode}
 */
export function gmail(user, pass) {
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    // Google shows app passwords in groups of four; the spaces are not part of them.
    auth: { user, pass: pass.replace(/\s/g, '') },
  });
  return (to, code, lang) => {
    const mail = MAIL[lang];
    return transport.sendMail({
      from: { name: mail.name, address: user },
      to,
      subject: mail.subject(code),
      text: mail.text(code),
    });
  };
}

/** @typedef {Record<string, string | undefined>} Env */

const redisFrom = (/** @type {Env} */ env) => {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? connectRedis(url, token) : null;
};

/** What accounts need from the environment, or null while any of it is missing. */
export function servicesFrom(/** @type {Env} */ env) {
  const redis = redisFrom(env);
  const { GMAIL_USER, GMAIL_APP_PASSWORD } = env;
  if (!redis || !GMAIL_USER || !GMAIL_APP_PASSWORD) return null;
  return { redis, sendCode: gmail(GMAIL_USER, GMAIL_APP_PASSWORD) };
}

/** Diyanet's ayah and hadith of the day, or null while its account is missing. */
export function dailyFrom(/** @type {Env} */ env) {
  const redis = redisFrom(env);
  const { DIYANET_EMAIL, DIYANET_PASSWORD } = env;
  if (!redis || !DIYANET_EMAIL || !DIYANET_PASSWORD) return null;
  return oncePerDay(redis, diyanet(DIYANET_EMAIL, DIYANET_PASSWORD));
}
