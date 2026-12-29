import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRedis } from './fake-redis.js';
import { createReminders, readReminder } from './reminders.js';

const HOUR = 60 * 60 * 1000;
const body = {
  subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'p', auth: 'a' } },
  lang: 'tr',
  time: 20 * 60,
  zone: 'Europe/Istanbul',
  days: { '2026-12-28': 1, '2026-12-29': 2, '2026-12-30': 5 },
};

describe('reading a reminder', () => {
  it('accepts what the app sends', () => {
    expect(readReminder(body, 5)).toEqual({ ...body, seen: 5 });
  });
  it('accepts the whole hours of the first version', () => {
    expect(readReminder({ ...body, time: undefined, hour: 7 }, 5)?.time).toBe(7 * 60);
  });
  it('refuses other addresses and broken values', () => {
    const endpoint = (/** @type {string} */ e) => ({ subscription: { ...body.subscription, endpoint: e } });
    for (const wrong of [
      endpoint('http://fcm.googleapis.com/x'),
      endpoint('https://fcm.googleapis.com:8080/x'),
      endpoint('https://169.254.169.254/x'),
      endpoint('https://fcm.googleapis.com.evil.test/x'),
      endpoint('https://evil.test/#.push.apple.com'),
      { subscription: null },
      { time: 24 * 60 },
      { time: '1200' },
      { time: 1.5 },
      { time: undefined },
      { zone: 'Nowhere/City' },
      { days: { soon: 1 } },
      { days: { '2026-12-29': -1 } },
      { days: null },
    ]) {
      expect(readReminder({ ...body, ...wrong }, 5)).toBeNull();
    }
  });
});

describe('sending reminders', () => {
  /** @type {any} */
  let world;
  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { redis, wait, data } = fakeRedis();
    // 20:05 in Istanbul
    world = { now: Date.parse('2026-12-29T17:05:00Z'), sent: [], fail: null, data, made: 0 };
    const push = {
      createKeys: () => ({ publicKey: `public-${++world.made}`, privateKey: 'private' }),
      send: async (/** @type {any} */ to, /** @type {string} */ message, /** @type {any} */ keys) => {
        if (world.fail) throw Object.assign(new Error('no'), { statusCode: world.fail });
        world.sent.push([to.endpoint, JSON.parse(message).body, keys.publicKey]);
      },
    };
    world.reminders = createReminders(redis, push, () => world.now);
    world.pass = async (/** @type {number} */ hours) => {
      wait(hours * 3600);
      world.now += hours * HOUR;
      await world.reminders.run();
    };
    world.save = (/** @type {object} */ change = {}) =>
      world.reminders.save(/** @type {any} */ (readReminder({ ...body, ...change }, world.now)));
  });

  it('counts what waits, once a day, at the chosen time', async () => {
    await world.save();
    await world.reminders.run();
    await world.reminders.run();
    expect(world.sent).toEqual([
      [body.subscription.endpoint, 'Bugün 3 tekrarın var. Birkaç dakika yeter.', 'public-1'],
    ]);
    for (let i = 0; i < 23; i++) await world.pass(1);
    expect(world.sent).toHaveLength(1);
    await world.pass(1);
    expect(world.sent[1][1]).toContain('Bugün 8 tekrarın');
  });

  it('says nothing on a day without reviews or before the time', async () => {
    await world.save({ days: { '2026-12-30': 1 } });
    await world.reminders.run();
    // It is 20:05.
    await world.save({ time: 20 * 60 + 20 });
    await world.pass(0.2);
    expect(world.sent).toEqual([]);
    await world.pass(0.1);
    expect(world.sent).toHaveLength(1);
  });

  it('uses the time and language of the device', async () => {
    await world.save({ zone: 'America/New_York', time: 12 * 60, lang: 'en', days: { '2026-12-29': 1 } });
    await world.reminders.run();
    expect(world.sent[0][1]).toBe('You have 1 review today. A few minutes will do.');
  });

  it('still belongs to the day that ended just after midnight', async () => {
    await world.save({ time: 23 * 60 + 55 });
    await world.pass(4);
    expect(world.sent).toHaveLength(1);
    expect(world.sent[0][1]).toContain('3 tekrarın');
  });

  it('tries again after a failure and drops devices that are gone', async () => {
    await world.save();
    world.fail = 500;
    await world.reminders.run();
    world.fail = null;
    await world.pass(0.25);
    expect(world.sent).toHaveLength(1);
    world.fail = 410;
    await world.pass(23.75);
    expect(world.data.get('reminders').value).toBe('{}');
  });

  it('stops when turned off or after a month without a visit', async () => {
    await world.save();
    await world.reminders.remove(body.subscription.endpoint);
    await world.reminders.run();
    await world.save();
    await world.pass(24 * 31);
    expect(world.sent).toEqual([]);
    expect(world.data.get('reminders').value).toBe('{}');
  });

  it('keeps one key pair', async () => {
    expect(await world.reminders.publicKey()).toBe('public-1');
    expect(await world.reminders.publicKey()).toBe('public-1');
  });
});
