import nodemailer from 'nodemailer';
import * as webpush from 'web-push';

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

/**
 * Web Push, as the browsers' own push services expect it.
 * @param {string} site where they can find who sends the notifications
 * @returns {import('./reminders.js').Push}
 */
export const webPush = (site) => ({
  createKeys: () => webpush.generateVAPIDKeys(),
  send: (to, message, keys) =>
    webpush.sendNotification(to, message, {
      vapidDetails: { subject: site, ...keys },
      // Late in the day it is no longer of use.
      TTL: 4 * 60 * 60,
      timeout: 10_000,
    }),
});

/** The services named in the environment, or null while any of them is missing. */
export function servicesFrom(/** @type {Record<string, string | undefined>} */ env) {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  const { GMAIL_USER, GMAIL_APP_PASSWORD } = env;
  if (!url || !token || !GMAIL_USER || !GMAIL_APP_PASSWORD) return null;
  const site = `https://${env.VERCEL_PROJECT_PRODUCTION_URL ?? 'example.com'}`;
  return { redis: connectRedis(url, token), sendCode: gmail(GMAIL_USER, GMAIL_APP_PASSWORD), push: webPush(site) };
}
