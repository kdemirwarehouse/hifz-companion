/** Calls to the functions in /api. They run on the same address as the app. */
export type Failure = 'offline' | 'session' | 'email' | 'wait' | 'limit' | 'send' | 'code' | 'server';

export class ApiError extends Error {
  readonly reason: Failure;
  constructor(reason: Failure) {
    super(reason);
    this.reason = reason;
  }
}

const REASONS: Failure[] = ['session', 'email', 'wait', 'limit', 'send', 'code'];
/** Browsers refuse larger bodies when a page is closing. */
const KEEPALIVE_LIMIT = 60_000;

async function call(method: string, path: string, body?: unknown, closing = false) {
  const text = body === undefined ? undefined : JSON.stringify(body);
  let response: Response;
  let data: unknown;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      body: text,
      headers: text === undefined ? {} : { 'Content-Type': 'application/json' },
      keepalive: closing && (text?.length ?? 0) < KEEPALIVE_LIMIT,
    });
    data = await response.json();
  } catch {
    throw new ApiError('offline');
  }
  return { status: response.status, data: (data ?? {}) as Record<string, unknown> };
}

async function expectOk(result: ReturnType<typeof call>) {
  const { status, data } = await result;
  if (status === 200) return data;
  throw new ApiError(REASONS.find((r) => r === data.error) ?? 'server');
}

export interface SavedLists {
  /** Rises by one with every save; 0 means nothing has been saved yet. */
  version: number;
  state: unknown;
}

const readLists = (data: Record<string, unknown>): SavedLists => ({
  version: Number(data.version),
  state: data.state,
});

export async function getAccount(): Promise<{ open: boolean; email: string | null }> {
  const data = await expectOk(call('GET', 'account'));
  return { open: data.open === true, email: typeof data.email === 'string' ? data.email : null };
}

export interface Quote {
  text: string;
  source: string;
}

/** Diyanet's texts for today. Not `open` means that they have not been set up. */
export async function getDiyanetDaily() {
  const { open, texts } = await expectOk(call('GET', 'daily'));
  return { open: open === true, texts: (texts ?? null) as { ayah: Quote; hadith: Quote } | null };
}

export const requestCode = (email: string, lang: string) =>
  expectOk(call('POST', 'code', { email, lang }));
export const logIn = async (email: string, code: string) =>
  String((await expectOk(call('POST', 'login', { email, code }))).email);
export const logOut = () => expectOk(call('POST', 'logout', {}));
export const getLists = async () => readLists(await expectOk(call('GET', 'lists')));

/** Saves on top of `version`, or answers what another device saved in the meantime. */
export async function putLists(version: number, state: unknown, closing: boolean) {
  const result = await call('PUT', 'lists', { version, state }, closing);
  if (result.status === 409) return { saved: false as const, lists: readLists(result.data) };
  const data = await expectOk(Promise.resolve(result));
  return { saved: true as const, version: Number(data.version) };
}
