import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { fakeRedis } from './fake-redis.js';

function setup() {
  const store = fakeRedis();
  /** @type {string[]} */
  const codes = [];
  const app = createApp({
    redis: store.redis,
    push: { createKeys: () => ({ publicKey: 'public', privateKey: 'private' }), send: async () => {} },
    sendCode: async (to, code) => {
      if (to.startsWith('broken')) throw new Error('no such mailbox');
      codes.push(code);
    },
  });
  const call = async (
    /** @type {string} */ method,
    /** @type {string} */ path,
    /** @type {unknown} */ body = undefined,
    /** @type {Record<string, string>} */ headers = {},
  ) => {
    const response = await app(
      new Request(`https://app.test/api/${path}`, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...headers },
      }),
    );
    const setCookie = response.headers.get('set-cookie') ?? '';
    return { status: response.status, body: await response.json(), setCookie, cookie: setCookie.split(';')[0] ?? '' };
  };
  const login = async (/** @type {string} */ email) => {
    await call('POST', 'code', { email });
    return (await call('POST', 'login', { email, code: codes.at(-1) })).cookie;
  };
  return { ...store, codes, call, login };
}
const wrong = (/** @type {string | undefined} */ code) => (code === '000000' ? '111111' : '000000');

describe('signing in', () => {
  it('opens a session with the emailed code, once', async () => {
    const { call, codes } = setup();
    expect((await call('POST', 'code', { email: ' Ada@Example.com ' })).status).toBe(200);
    const good = await call('POST', 'login', { email: 'ada@example.com', code: codes[0] });
    expect(good.body).toEqual({ email: 'ada@example.com' });
    expect(good.setCookie).toMatch(/HttpOnly; Secure; SameSite=Strict/);
    expect((await call('GET', 'account', undefined, { cookie: good.cookie })).body.email).toBe('ada@example.com');
    expect((await call('POST', 'login', { email: 'ada@example.com', code: codes[0] })).status).toBe(400);
  });

  it('gives up on a code after five wrong guesses, or ten minutes', async () => {
    const { call, codes, wait } = setup();
    const email = 'ada@example.com';
    await call('POST', 'code', { email });
    for (let i = 0; i < 5; i++) await call('POST', 'login', { email, code: wrong(codes[0]) });
    expect((await call('POST', 'login', { email, code: codes[0] })).status).toBe(400);
    wait(61);
    await call('POST', 'code', { email });
    wait(601);
    expect((await call('POST', 'login', { email, code: codes[1] })).status).toBe(400);
    await call('POST', 'code', { email });
    expect((await call('POST', 'login', { email, code: codes[2] })).status).toBe(200);
  });

  it('does not accept a code for another address', async () => {
    const { call, codes, wait } = setup();
    await call('POST', 'code', { email: 'ada@example.com' });
    expect((await call('POST', 'login', { email: 'eve@example.com', code: codes[0] })).status).toBe(400);
    wait(61);
  });

  it('limits how many codes are sent', async () => {
    const { call, wait, codes } = setup();
    const ask = (/** @type {string} */ email, ip = '1.1.1.1') => call('POST', 'code', { email }, { 'x-real-ip': ip });
    expect((await ask('ada@example.com')).status).toBe(200);
    expect((await ask('ada@example.com')).body.error).toBe('wait');
    for (let i = 0; i < 12; i++) {
      wait(61);
      await ask('ada@example.com', `2.2.2.${i}`);
    }
    expect(codes.length).toBe(10);
    for (let i = 0; i < 30; i++) await ask(`user${i}@example.com`, '3.3.3.3');
    expect(codes.length).toBe(30);
  });

  it('reports bad addresses and failed sending, and lets the person retry', async () => {
    const { call } = setup();
    for (const email of ['', 'ada', 'a@b', 'a@b.com, c@d.com', 'x\r\nBcc: a@b.com', 5]) {
      expect((await call('POST', 'code', { email })).body.error).toBe('email');
    }
    for (let i = 0; i < 2; i++) expect((await call('POST', 'code', { email: 'broken@x.com' })).status).toBe(502);
  });

  it('keeps neither codes nor cookies readable in the store', async () => {
    const { login, codes, data } = setup();
    const token = (await login('ada@example.com')).split('=')[1] ?? '?';
    const everything = JSON.stringify([...data]);
    expect(everything).not.toContain(token);
    expect(everything).not.toContain(codes[0]);
  });
});

describe('saved lists', () => {
  const state = (/** @type {number} */ n) => ({ items: [{ surah: n }] });

  it('belong to one account and need a session', async () => {
    const { call, login } = setup();
    const ada = { cookie: await login('ada@example.com') };
    const eve = { cookie: await login('eve@example.com') };
    expect((await call('PUT', 'lists', { version: 0, state: state(1) }, ada)).body).toEqual({ version: 1 });
    expect((await call('GET', 'lists', undefined, ada)).body).toEqual({ version: 1, state: state(1) });
    expect((await call('GET', 'lists', undefined, eve)).body).toEqual({ version: 0, state: null });
    expect((await call('GET', 'lists')).status).toBe(401);
    await call('POST', 'logout', {}, ada);
    expect((await call('GET', 'lists', undefined, ada)).status).toBe(401);
  });

  it('are not overwritten by a device that is behind', async () => {
    const { call, login } = setup();
    const ada = { cookie: await login('ada@example.com') };
    await call('PUT', 'lists', { version: 0, state: state(1) }, ada);
    const behind = await call('PUT', 'lists', { version: 0, state: state(2) }, ada);
    expect([behind.status, behind.body]).toEqual([409, { version: 1, state: state(1) }]);
    expect((await call('PUT', 'lists', { version: 1, state: 'x' }, ada)).status).toBe(400);
  });
});

describe('requests', () => {
  it('from other sites are refused', async () => {
    const { call } = setup();
    const body = { email: 'ada@example.com' };
    expect((await call('POST', 'code', body, { origin: 'https://evil.test' })).status).toBe(403);
    expect((await call('POST', 'code', body, { origin: 'null' })).status).toBe(403);
    expect((await call('POST', 'code', body, { 'Content-Type': 'text/plain' })).status).toBe(403);
    expect((await call('POST', 'code', body, { origin: 'https://app.test' })).status).toBe(200);
  });

  it('are answered politely before accounts are set up', async () => {
    const closed = createApp(null);
    const ask = (/** @type {string} */ path) => closed(new Request(`https://app.test/api/${path}`));
    expect(await (await ask('account')).json()).toEqual({ open: false, email: null });
    expect((await ask('lists')).status).toBe(503);
  });
});
