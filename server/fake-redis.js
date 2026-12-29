/** For tests: Redis as far as the app uses it, with a clock that tests can move. */
export function fakeRedis() {
  let now = 0;
  /** @type {Map<string, { value: string, until: number }>} */
  const data = new Map();
  const get = (/** @type {string} */ key) => {
    const entry = data.get(key);
    return entry && entry.until > now ? entry.value : null;
  };
  /** @type {import('./app.js').Redis} */
  const redis = async (command, ...rest) => {
    const name = String(command);
    const args = rest.map(String);
    const [key = '', value = ''] = args;
    if (name === 'GET') return get(key);
    if (name === 'SET') {
      if (args.includes('NX') && get(key) !== null) return null;
      const seconds = args.includes('EX') ? Number(args[args.indexOf('EX') + 1]) : Infinity;
      data.set(key, { value, until: now + seconds });
      return 'OK';
    }
    if (name.startsWith('H')) {
      const hash = JSON.parse(get(key) ?? '{}');
      const had = value in hash;
      if (name === 'HGETALL') return Object.entries(hash).flat();
      if (name === 'HLEN') return Object.keys(hash).length;
      if (name === 'HSET') hash[value] = args[2];
      if (name === 'HDEL') delete hash[value];
      data.set(key, { value: JSON.stringify(hash), until: Infinity });
      return had ? 1 : 0;
    }
    if (name === 'DEL') return args.filter((k) => get(k) !== null && data.delete(k)).length;
    if (name === 'EXPIRE') {
      const entry = data.get(key);
      if (entry) entry.until = now + Number(value);
      return entry ? 1 : 0;
    }
    const [script = '', , target = '', first = '', second = ''] = args;
    if (script.includes('INCR')) {
      const n = Number(get(target) ?? 0) + 1;
      const until = n === 1 ? now + Number(first) : data.get(target)?.until;
      data.set(target, { value: String(n), until: until ?? 0 });
      return n;
    }
    const version = JSON.parse(get(target) ?? '{"version":0}').version;
    if (version !== Number(first)) return -1;
    data.set(target, { value: `{"version":${version + 1},"state":${second}}`, until: Infinity });
    return version + 1;
  };
  return { redis, data, wait: (/** @type {number} */ seconds) => (now += seconds) };
}
