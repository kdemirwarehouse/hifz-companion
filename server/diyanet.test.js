import { afterEach, describe, expect, it, vi } from 'vitest';
import { diyanet, oncePerDay, readDaily } from './diyanet.js';
import { fakeRedis } from './fake-redis.js';

/** The example in the guide of the service, shortened. */
const answer = {
  id: 333,
  dayOfYear: 333,
  verse: '"O, dilediği zaman, onları bir araya getirmeye de gücü yetendir." ',
  verseSource: "(Şu'arâ, 42/29)",
  hadith: '“Küçüklerimize merhamet etmeyen, büyüklerimize saygı göstermeyen bizden değildir.”',
  hadithSource: '(Tirmizî, “Birr ”, 15)',
  pray: null,
  praySource: null,
};
const texts = {
  ayah: {
    text: 'O, dilediği zaman, onları bir araya getirmeye de gücü yetendir.',
    source: "Şu'arâ, 42/29",
  },
  hadith: {
    text: 'Küçüklerimize merhamet etmeyen, büyüklerimize saygı göstermeyen bizden değildir.',
    source: 'Tirmizî, “Birr ”, 15',
  },
};

afterEach(() => vi.unstubAllGlobals());

describe('Diyanet texts', () => {
  it('lose only the marks around them', () => {
    expect(readDaily(answer)).toEqual(texts);
    const verse = '"Sabret" dedi, "sabret"';
    expect(readDaily({ ...answer, verse }).ayah.text).toBe(verse);
  });

  it('are refused without a source or a text', () => {
    for (const part of ['verse', 'verseSource', 'hadith', 'hadithSource']) {
      expect(() => readDaily({ ...answer, [part]: null })).toThrow();
    }
    expect(() => readDaily(null)).toThrow();
  });

  it('are asked for with a token', async () => {
    const calls = /** @type {any[]} */ ([]);
    vi.stubGlobal('fetch', async (/** @type {string} */ url, /** @type {RequestInit} */ init) => {
      calls.push([new URL(url).pathname, init]);
      const data = url.endsWith('Login') ? { accessToken: 'token-1', refreshToken: 'r' } : answer;
      return Response.json({ data, success: true, message: null });
    });
    expect(await diyanet('a@b.com', 'secret')()).toEqual(texts);
    expect(calls.map(([path]) => path)).toEqual(['/Auth/Login', '/api/DailyContent']);
    expect(JSON.parse(calls[0][1].body)).toEqual({ email: 'a@b.com', password: 'secret' });
    expect(calls[1][1].headers.Authorization).toBe('Bearer token-1');
  });

  it('fail when the login is refused', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ data: null, success: false }));
    await expect(diyanet('a@b.com', 'wrong')()).rejects.toThrow('Diyanet /Auth/Login');
  });
});

describe('once a day', () => {
  function setup() {
    const { redis, wait } = fakeRedis();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const world = { day: '2026-12-29', asked: 0, down: false };
    const daily = oncePerDay(
      redis,
      async () => {
        world.asked++;
        if (world.down) throw new Error('down');
        return { ...texts, ayah: { text: world.day, source: '1/1' } };
      },
      () => world.day,
    );
    return { world, daily, wait };
  }

  it('asks for all visitors together', async () => {
    const { world, daily } = setup();
    await Promise.all([daily(), daily(), daily()]);
    expect((await daily())?.ayah.text).toBe('2026-12-29');
    expect(world.asked).toBe(1);
    world.day = '2026-12-30';
    expect((await daily())?.ayah.text).toBe('2026-12-30');
    expect(world.asked).toBe(2);
  });

  it('stays within the quota and keeps the last texts while the service is down', async () => {
    const { world, daily, wait } = setup();
    await daily();
    world.day = '2026-12-30';
    world.down = true;
    for (let i = 0; i < 24 * 4; i++) {
      expect((await daily())?.ayah.text).toBe('2026-12-29');
      wait(15 * 60);
    }
    expect(world.asked - 1).toBeLessThanOrEqual(8);
    wait(2 * 24 * 60 * 60);
    expect(await daily()).toBeNull();
    world.down = false;
    wait(3 * 60 * 60);
    expect((await daily())?.ayah.text).toBe('2026-12-30');
  });
});
