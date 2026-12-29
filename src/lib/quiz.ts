import { ayahText, skeleton, SURAHS, type QuranText } from './quran.ts';

export type Mode = 'ending' | 'gap' | 'next';
export interface AyahRef {
  surah: number;
  ayah: number;
}

export interface Question extends AyahRef {
  mode: Mode;
  /** Text shown before and after the blank. `after` is only used by "gap". */
  before: string;
  after: string;
  options: string[];
  answer: number;
}

export type Random = () => number;
export const ROUND_LENGTH = 10;

/** How a round went, by share: a tiny source can make a round shorter than usual. */
export function roundResult(score: number, total: number): 'perfect' | 'good' | 'low' {
  if (score === total) return 'perfect';
  return score / total >= 0.7 ? 'good' : 'low';
}
const OPTIONS = 4;
/** Longer following ayahs would make four options too much to read. */
const MAX_NEXT_WORDS = 30;

function shuffle<T>(list: T[], random: Random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

interface Entry extends AyahRef {
  words: string[];
  bare: string[];
}

/** Whole-Quran index, used to reject wrong options that would in fact be correct somewhere. */
export interface QuizIndex {
  entries: Entry[];
  position: Map<string, number>;
  verses: Set<string>;
  /** Bare ayah text → bare texts of every ayah that follows it somewhere. */
  followers: Map<string, Set<string>>;
}

const key = (r: AyahRef) => `${r.surah}:${r.ayah}`;

export function buildIndex(text: QuranText): QuizIndex {
  const entries: Entry[] = [];
  const position = new Map<string, number>();
  const verses = new Set<string>();
  const followers = new Map<string, Set<string>>();
  for (const s of SURAHS) {
    let previous: string | null = null;
    for (let ayah = 1; ayah <= s.ayahs; ayah++) {
      const words = ayahText(text, s.id, ayah).split(' ');
      const entry = { surah: s.id, ayah, words, bare: words.map(skeleton) };
      const whole = entry.bare.join(' ');
      position.set(key(entry), entries.length);
      entries.push(entry);
      verses.add(whole);
      if (previous !== null) {
        if (!followers.has(previous)) followers.set(previous, new Set());
        followers.get(previous)!.add(whole);
      }
      previous = whole;
    }
  }
  return { entries, position, verses, followers };
}

function modesFor(index: QuizIndex, at: number): Mode[] {
  const entry = index.entries[at]!;
  const modes: Mode[] = [];
  if (entry.words.length >= 3) modes.push('gap');
  if (entry.words.length >= 4) modes.push('ending');
  const next = index.entries[at + 1];
  if (next?.surah === entry.surah && next.words.length <= MAX_NEXT_WORDS) modes.push('next');
  return modes;
}

/** Candidate positions: the same surah's neighbours first, then the rest of the Quran at random. */
function* candidates(index: QuizIndex, at: number, random: Random): Generator<Entry> {
  const near: Entry[] = [];
  for (let i = Math.max(0, at - 15); i <= at + 15 && i < index.entries.length; i++) {
    if (i !== at) near.push(index.entries[i]!);
  }
  yield* shuffle(near, random);
  for (let i = 0; i < 4000; i++) {
    yield index.entries[Math.floor(random() * index.entries.length)]!;
  }
}

export function makeQuestion(
  index: QuizIndex,
  ref: AyahRef,
  random: Random,
  mode?: Mode,
): Question | null {
  const at = index.position.get(key(ref));
  if (at === undefined) return null;
  const entry = index.entries[at]!;
  const modes = modesFor(index, at);
  const picked = mode ?? modes[Math.floor(random() * modes.length)];
  if (!picked || !modes.includes(picked)) return null;

  const { words, bare } = entry;
  const count = words.length;
  let start = count;
  let end = count;
  let correct: string;
  if (picked === 'ending') {
    const size = Math.min(6, Math.max(1, Math.floor(count / 2)));
    start = count - size;
    correct = words.slice(start).join(' ');
  } else if (picked === 'gap') {
    // Never the first word: some context must come before the blank.
    start = 1 + Math.floor(random() * (count - 1));
    end = start + 1;
    correct = words[start]!;
  } else {
    correct = index.entries[at + 1]!.words.join(' ');
  }

  const whole = bare.join(' ');
  const isAlsoCorrect = (option: string) =>
    picked === 'next'
      ? (index.followers.get(whole)?.has(option) ?? false)
      : index.verses.has([...bare.slice(0, start), option, ...bare.slice(end)].join(' '));

  const used = new Set([skeleton(correct)]);
  const wrong: string[] = [];
  const size = picked === 'next' ? 0 : end === count ? count - start : 1;
  const correctLength = correct.split(' ').length;
  for (const c of candidates(index, at, random)) {
    if (wrong.length === OPTIONS - 1) break;
    let from = 0;
    let to = c.words.length;
    if (picked === 'ending') {
      if (to < size) continue;
      from = to - size;
    } else if (picked === 'gap') {
      from = Math.floor(random() * to);
      to = from + 1;
      // A one-letter word next to a long answer would give the question away.
      if (Math.abs(c.bare[from]!.length - bare[start]!.length) > 3) continue;
    } else if (to > correctLength * 2 + 3 || to * 2 + 3 < correctLength) {
      continue;
    }
    const option = c.bare.slice(from, to).join(' ');
    if (!option || used.has(option) || isAlsoCorrect(option)) continue;
    used.add(option);
    wrong.push(c.words.slice(from, to).join(' '));
  }
  if (wrong.length < OPTIONS - 1) return null;

  const options = shuffle([correct, ...wrong], random);
  return {
    ...ref,
    mode: picked,
    before: words.slice(0, picked === 'next' ? count : start).join(' '),
    after: picked === 'gap' ? words.slice(end).join(' ') : '',
    options,
    answer: options.indexOf(correct),
  };
}

/** Builds a round. Small pools repeat ayahs, but never the same ayah twice in a row. */
export function makeRound(index: QuizIndex, pool: AyahRef[], random: Random): Question[] {
  const usable = pool.filter((r) => {
    const at = index.position.get(key(r));
    return at !== undefined && modesFor(index, at).length > 0;
  });
  if (usable.length === 0) return [];
  const round: Question[] = [];
  let bag: AyahRef[] = [];
  for (let tries = 0; round.length < ROUND_LENGTH && tries < ROUND_LENGTH * 10; tries++) {
    if (bag.length === 0) bag = shuffle(usable, random);
    const ref = bag.pop()!;
    const last = round.at(-1);
    if (usable.length > 1 && last && key(last) === key(ref)) continue;
    const question = makeQuestion(index, ref, random);
    if (question) round.push(question);
  }
  return round;
}
