import { DEFAULT_AUDIO, parseAudio, type AudioPrefs } from './audio.ts';
import { addDays } from './dates.ts';
import { mergeStates, sameLists } from './merge.ts';
import { getSurah, SURAHS } from './quran.ts';

export type Status = 'todo' | 'learning' | 'memorized';
export type Grade = 'easy' | 'hard' | 'forgot';
export type Lang = 'tr' | 'en';
export type Theme = 'light' | 'dark';

export interface Range {
  surah: number;
  from: number;
  to: number;
}

export interface Item extends Range {
  id: string;
  status: Status;
  /** Ayah numbers known by heart. Always the full range when status is "memorized". */
  known: number[];
  /** Days until the next review, and the day it falls on. Only used when memorized. */
  interval: number;
  due: string | null;
}

export interface State {
  version: 1;
  items: Item[];
  /** Steps taken per day: ayahs learned, reviews done, correct game answers. */
  activity: Record<string, number>;
  /** Ayahs to strengthen, keyed "surah:ayah". Misses raise the count, right answers lower it. */
  weak: Record<string, number>;
  dailyGoal: number;
  bestRound: number;
  audio: AudioPrefs;
  /** Whether ayahs are shown with their translation. */
  translation: boolean;
  lang: Lang;
  theme: Theme;
}

export type Action =
  | { type: 'add'; range: Range; status: Status; today: string }
  | { type: 'remove'; id: string }
  | { type: 'setStatus'; id: string; status: Status; today: string }
  | { type: 'toggleAyah'; id: string; ayah: number; today: string }
  | { type: 'knowUpTo'; id: string; ayah: number; today: string }
  | { type: 'moveFirst'; id: string }
  | { type: 'review'; id: string; grade: Grade; today: string }
  | { type: 'answer'; correct: boolean; surah: number; ayah: number; today: string }
  | { type: 'setWeak'; surah: number; ayah: number; weak: boolean }
  | { type: 'roundDone'; score: number }
  | { type: 'restore'; state: State }
  /** What another device saved, with what both had before. */
  | { type: 'merge'; base: State | null; there: State }
  | { type: 'setGoal'; goal: number }
  | { type: 'setAudio'; audio: Partial<AudioPrefs> }
  | { type: 'setTranslation'; shown: boolean }
  | { type: 'setLang'; lang: Lang }
  | { type: 'setTheme'; theme: Theme };

export const MAX_INTERVAL = 30;
const MISS_WEIGHT = 2;
const MAX_WEAK = 6;
export const GOAL_LIMITS = { min: 1, max: 50 };

export const rangeId = (r: Range) => `${r.surah}:${r.from}-${r.to}`;

export const rangeAyahs = (r: Range) =>
  Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i);

export function initialState(lang: Lang, theme: Theme): State {
  return {
    version: 1,
    items: [],
    activity: {},
    weak: {},
    dailyGoal: 5,
    bestRound: 0,
    audio: DEFAULT_AUDIO,
    translation: true,
    lang,
    theme,
  };
}

export function nextInterval(interval: number, grade: Grade): number {
  if (grade === 'forgot') return 1;
  if (grade === 'hard') return Math.max(1, Math.floor(interval / 2));
  return Math.min(MAX_INTERVAL, Math.max(2, Math.ceil(interval * 2)));
}

export function dueItems(items: Item[], today: string): Item[] {
  return items
    .filter((i) => i.status === 'memorized' && i.due !== null && i.due <= today)
    .sort((a, b) => a.due!.localeCompare(b.due!));
}

const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

const isKnown = (items: Item[], surah: number, ayah: number) =>
  items.some((i) => i.surah === surah && i.known.includes(ayah));

function setWeak(state: State, surah: number, ayah: number, count: number): State {
  const { [ayahKey(surah, ayah)]: _, ...weak } = state.weak;
  if (count > 0) weak[ayahKey(surah, ayah)] = Math.min(MAX_WEAK, count);
  return { ...state, weak };
}

/** Weak ayahs still in the lists as known, weakest first. */
export function weakAyahs(state: State): { surah: number; ayah: number }[] {
  return Object.entries(state.weak)
    .map(([key, count]) => {
      const [surah, ayah] = key.split(':').map(Number) as [number, number];
      return { surah, ayah, count };
    })
    .filter((w) => isKnown(state.items, w.surah, w.ayah))
    .sort((a, b) => b.count - a.count || a.surah - b.surah || a.ayah - b.ayah)
    .map(({ surah, ayah }) => ({ surah, ayah }));
}

function logSteps(state: State, today: string, steps: number): State {
  const count = Math.max(0, (state.activity[today] ?? 0) + steps);
  return { ...state, activity: { ...state.activity, [today]: count } };
}

function withStatus(item: Item, status: Status, firstReview: string): Item {
  if (status === 'memorized') {
    return { ...item, status, known: rangeAyahs(item), interval: 1, due: firstReview };
  }
  return { ...item, status, interval: 0, due: null };
}

function withKnown(item: Item, known: number[], today: string): Item {
  const complete = known.length === item.to - item.from + 1;
  const next = { ...item, known };
  if (complete) return withStatus(next, 'memorized', addDays(today, 1));
  return withStatus(next, 'learning', today);
}

const update = (state: State, id: string, change: (item: Item) => Item): State => ({
  ...state,
  items: state.items.map((i) => (i.id === id ? change(i) : i)),
});

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'add': {
      const id = rangeId(action.range);
      if (!isValidRange(action.range) || state.items.some((i) => i.id === id)) return state;
      const { surah, from, to } = action.range;
      const blank: Item = { id, surah, from, to, status: 'todo', known: [], interval: 0, due: null };
      // Spread first reviews over a week so adding many surahs at once does not flood one day.
      const offset = state.items.filter((i) => i.status === 'memorized').length % 7;
      const item = withStatus(blank, action.status, addDays(action.today, 1 + offset));
      return { ...state, items: [...state.items, item] };
    }
    case 'remove':
      return { ...state, items: state.items.filter((i) => i.id !== action.id) };
    case 'setStatus':
      return update(state, action.id, (i) =>
        i.status === action.status
          ? i
          : withStatus(i, action.status, addDays(action.today, 1)),
      );
    case 'toggleAyah': {
      const item = state.items.find((i) => i.id === action.id);
      if (!item || action.ayah < item.from || action.ayah > item.to) return state;
      const removing = item.known.includes(action.ayah);
      const known = removing
        ? item.known.filter((n) => n !== action.ayah)
        : [...item.known, action.ayah].sort((a, b) => a - b);
      const next = update(state, item.id, (i) => withKnown(i, known, action.today));
      return logSteps(next, action.today, removing ? -1 : 1);
    }
    case 'knowUpTo':
      return update(state, action.id, (i) => {
        const known = rangeAyahs(i).filter((n) => n <= action.ayah || i.known.includes(n));
        return known.length === i.known.length ? i : withKnown(i, known, action.today);
      });
    case 'moveFirst': {
      const item = state.items.find((i) => i.id === action.id);
      if (!item) return state;
      return { ...state, items: [item, ...state.items.filter((i) => i !== item)] };
    }
    case 'review': {
      const next = update(state, action.id, (i) => {
        const interval = nextInterval(i.interval, action.grade);
        return { ...i, interval, due: addDays(action.today, interval) };
      });
      return logSteps(next, action.today, 1);
    }
    case 'answer': {
      const { surah, ayah } = action;
      const count = state.weak[ayahKey(surah, ayah)] ?? 0;
      if (action.correct) {
        return logSteps(setWeak(state, surah, ayah, count - 1), action.today, 1);
      }
      // Missing an ayah that was never memorized says nothing about it being weak.
      const next = isKnown(state.items, surah, ayah)
        ? setWeak(state, surah, ayah, count + MISS_WEIGHT)
        : state;
      // A miss in the game brings the matching review forward to today.
      return {
        ...next,
        items: state.items.map((i) =>
          i.status === 'memorized' &&
          i.surah === action.surah &&
          i.from <= action.ayah &&
          action.ayah <= i.to &&
          (i.due === null || i.due > action.today)
            ? { ...i, due: action.today }
            : i,
        ),
      };
    }
    case 'setWeak':
      return setWeak(state, action.surah, action.ayah, action.weak ? MISS_WEIGHT : 0);
    case 'roundDone':
      return action.score > state.bestRound ? { ...state, bestRound: action.score } : state;
    case 'restore':
      return action.state;
    case 'merge': {
      const merged = mergeStates(action.base, state, action.there);
      return sameLists(merged, state) ? state : merged;
    }
    case 'setGoal':
      return { ...state, dailyGoal: clampGoal(action.goal) };
    case 'setAudio':
      return { ...state, audio: { ...state.audio, ...action.audio } };
    case 'setTranslation':
      return { ...state, translation: action.shown };
    case 'setLang':
      return { ...state, lang: action.lang };
    case 'setTheme':
      return { ...state, theme: action.theme };
  }
}

const clampGoal = (goal: number) =>
  Math.min(GOAL_LIMITS.max, Math.max(GOAL_LIMITS.min, Math.round(goal)));

export function isValidRange(r: Range): boolean {
  return (
    [r.surah, r.from, r.to].every(Number.isInteger) &&
    r.surah >= 1 &&
    r.surah <= SURAHS.length &&
    r.from >= 1 &&
    r.from <= r.to &&
    r.to <= getSurah(r.surah).ayahs
  );
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads saved data defensively: a damaged entry is dropped, the rest survives. */
export function parseState(raw: unknown, fallback: State): State {
  if (!isRecord(raw)) return fallback;
  const items = new Map<string, Item>();
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    if (!isRecord(entry)) continue;
    const range = { surah: entry.surah, from: entry.from, to: entry.to } as Range;
    if (!isValidRange(range)) continue;
    const known = rangeAyahs(range).filter(
      (n) => Array.isArray(entry.known) && entry.known.includes(n),
    );
    const id = rangeId(range);
    if (entry.status === 'memorized') {
      const due = typeof entry.due === 'string' && DAY.test(entry.due) ? entry.due : null;
      const interval = typeof entry.interval === 'number' && entry.interval >= 1 ? entry.interval : 1;
      items.set(id, {
        ...range,
        id,
        status: 'memorized',
        known: rangeAyahs(range),
        interval: Math.min(MAX_INTERVAL, interval),
        due: due ?? '2000-01-01',
      });
    } else {
      const status = entry.status === 'learning' ? 'learning' : 'todo';
      items.set(id, { ...range, id, status, known, interval: 0, due: null });
    }
  }
  const activity: Record<string, number> = {};
  for (const [day, n] of Object.entries(isRecord(raw.activity) ? raw.activity : {})) {
    if (DAY.test(day) && typeof n === 'number' && n > 0) activity[day] = Math.floor(n);
  }
  const weak: Record<string, number> = {};
  for (const [key, n] of Object.entries(isRecord(raw.weak) ? raw.weak : {})) {
    const [surah, ayah] = key.split(':').map(Number) as [number, number];
    if (typeof n === 'number' && n >= 1 && isValidRange({ surah, from: ayah, to: ayah })) {
      weak[ayahKey(surah, ayah)] = Math.min(MAX_WEAK, Math.floor(n));
    }
  }
  return {
    version: 1,
    items: [...items.values()],
    activity,
    weak,
    dailyGoal: typeof raw.dailyGoal === 'number' && raw.dailyGoal >= 1 ? clampGoal(raw.dailyGoal) : fallback.dailyGoal,
    bestRound: typeof raw.bestRound === 'number' && raw.bestRound >= 0 ? raw.bestRound : 0,
    audio: parseAudio(raw.audio),
    translation: raw.translation !== false,
    lang: raw.lang === 'tr' || raw.lang === 'en' ? raw.lang : fallback.lang,
    theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : fallback.theme,
  };
}
