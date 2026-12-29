import { expect, it } from 'vitest';
import { servicesFrom } from './services.js';

const env = {
  KV_REST_API_URL: 'https://redis.test',
  KV_REST_API_TOKEN: 't',
  GMAIL_USER: 'a@b.com',
  GMAIL_APP_PASSWORD: 'p',
};

it('needs every value', () => {
  for (const name of Object.keys(env)) expect(servicesFrom({ ...env, [name]: '' })).toBeNull();
});

it('makes keys that browsers accept', () => {
  const { publicKey, privateKey } = servicesFrom(env)?.push.createKeys() ?? {};
  expect(Buffer.from(publicKey ?? '', 'base64url')).toHaveLength(65);
  expect(Buffer.from(privateKey ?? '', 'base64url')).toHaveLength(32);
});
