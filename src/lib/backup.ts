import { parseState, type State } from './state.ts';

const APP = 'hifz-companion';

export interface Backup {
  /** Day the backup was made, YYYY-MM-DD. */
  date: string;
  state: State;
}

export const backupName = (today: string) => `ezber-yedek-${today}.json`;

export const writeBackup = (state: State, today: string) =>
  JSON.stringify({ app: APP, date: today, state }, null, 2);

/** Reads a backup file, or returns null when it is not one of ours. */
export function readBackup(content: string, current: State): Backup | null {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }
  const file = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const saved = file.state as { items?: unknown } | null | undefined;
  if (file.app !== APP || !Array.isArray(saved?.items)) return null;
  return {
    date: typeof file.date === 'string' ? file.date : '',
    state: parseState(saved, current),
  };
}
