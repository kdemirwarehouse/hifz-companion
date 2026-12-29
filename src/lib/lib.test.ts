import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import text from '../data/quran.json';
import { audioUrl, ayahNumber, nextPosition, parseAudio, silence } from './audio.ts';
import daily from '../data/daily.json';
import { booksOf, pickFor } from './daily.ts';
import { angleOf, formatTime, parseTime, turn, type Hand } from './clock.ts';
import { dueDays } from './reminders.ts';
import { loadTranslation } from './translation.ts';
import { readBackup, writeBackup } from './backup.ts';
import { addDays, daysBetween } from './dates.ts';
import { hiddenWords } from './hide.ts';
import { currentStreak, getProgress, longestStreak, nextMilestone } from './progress.ts';
import { buildIndex, makeQuestion, makeRound, roundResult, ROUND_LENGTH, type Mode } from './quiz.ts';
import { ayahText, basmala, searchSurahs, skeleton, SURAHS, TOTAL_AYAHS } from './quran.ts';
import { dueItems, initialState, nextInterval, parseState, reduce, weakAyahs, type Action,
  type Item,
} from './state.ts';

const today = '2026-12-27';
const start = initialState('tr', 'light');
const run = (...actions: Action[]) => actions.reduce(reduce, start);
const add = (surah: number, from: number, to: number, status: 'todo' | 'learning' | 'memorized' = 'todo') =>
  ({ type: 'add', range: { surah, from, to }, status, today }) as const;

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe('Quran text', () => {
  it('is exactly the imported file', () => {
    const hash = createHash('sha256').update(JSON.stringify(text)).digest('hex');
    expect(hash).toBe('a14a47bd433bdb184b096c6c7c9e20e609ffc77c84782c8c28edf2a7d1202383');
  });
  it('has the right number of surahs and ayahs', () => {
    expect(SURAHS).toHaveLength(114);
    expect(TOTAL_AYAHS).toBe(6236);
    SURAHS.forEach((s, i) => expect(text[i]).toHaveLength(s.ayahs));
  });
  it('separates the basmala without losing any text', () => {
    for (const s of SURAHS) {
      const head = basmala(text, s.id);
      const first = ayahText(text, s.id, 1);
      expect(head ? `${head} ${first}` : first).toBe(text[s.id - 1]![0]);
      if (head) expect(skeleton(head)).toBe(skeleton(text[0]![0]!));
    }
  });
  it('finds surahs without Turkish or Arabic marks', () => {
    expect(searchSurahs('ihlas').map((s) => s.id)).toEqual([112]);
    expect(searchSurahs('YASIN').map((s) => s.id)).toEqual([36]);
    expect(searchSurahs('kıyamet').map((s) => s.id)).toEqual([75]);
    expect(searchSurahs('67').map((s) => s.id)).toEqual([67]);
  });
});

describe('audio', () => {
  it('numbers ayahs through the whole Quran', () => {
    expect(ayahNumber({ surah: 1, ayah: 1 })).toBe(1);
    expect(ayahNumber({ surah: 2, ayah: 255 })).toBe(262);
    expect(ayahNumber({ surah: 114, ayah: 6 })).toBe(6236);
    expect(() => ayahNumber({ surah: 1, ayah: 8 })).toThrow();
    expect(audioUrl('ar.husary', { surah: 2, ayah: 1 })).toMatch(/ar\.husary\/8\.mp3$/);
  });
  it('repeats each ayah before moving on, then stops', () => {
    const heard = [];
    for (let at: ReturnType<typeof nextPosition> = { index: 0, turn: 1 }; at; at = nextPosition(at, 2, 3)) {
      heard.push(at.index);
    }
    expect(heard).toEqual([0, 0, 0, 1, 1, 1]);
  });
  it('has a silent track long enough for media controls', async () => {
    const view = new DataView(await silence().arrayBuffer());
    const bytes = view.getUint32(40, true);
    expect(view.byteLength).toBe(44 + bytes);
    expect(bytes / view.getUint32(28, true)).toBeGreaterThan(5);
  });
  it('ignores unknown saved preferences', () => {
    expect(parseAudio({ reciter: 'x', repeat: 5, speed: 9 })).toEqual({
      reciter: 'ar.alafasy',
      repeat: 5,
      speed: 1,
    });
  });
});

describe('dates', () => {
  it('crosses month, year and daylight-saving boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29');
    expect(daysBetween('2026-12-27', '2027-01-03')).toBe(7);
  });
});

describe('hiding words', () => {
  it('adds words level by level until all are hidden', () => {
    for (const count of [1, 2, 7, 128]) {
      for (let seed = 1; seed < 40; seed++) {
        const [none, few, half, all] = ([0, 1, 2, 3] as const).map((l) => hiddenWords(count, seed, l));
        expect([none!.size, few!.size, half!.size, all!.size]).toEqual([
          0,
          Math.ceil(count / 4),
          Math.ceil(count / 2),
          count,
        ]);
        for (const word of few!) expect(half!.has(word)).toBe(true);
      }
    }
    expect(hiddenWords(20, 3, 1)).toEqual(hiddenWords(20, 3, 1));
    expect(hiddenWords(20, 3, 1)).not.toEqual(hiddenWords(20, 4, 1));
  });
});

describe('lists', () => {
  it('rejects duplicates and impossible ranges', () => {
    expect(run(add(112, 1, 4), add(112, 1, 4), add(112, 1, 5), add(115, 1, 1)).items).toHaveLength(1);
  });
  it('moves an entry to memorized once its last ayah is known, and back', () => {
    const id = '112:1-4';
    let s = run(add(112, 1, 4));
    for (const ayah of [1, 2, 3]) s = reduce(s, { type: 'toggleAyah', id, ayah, today });
    expect(s.items[0]!.status).toBe('learning');
    s = reduce(s, { type: 'toggleAyah', id, ayah: 4, today });
    expect(s.items[0]).toMatchObject({ status: 'memorized', due: '2026-12-28' });
    expect(s.activity[today]).toBe(4);
    s = reduce(s, { type: 'toggleAyah', id, ayah: 4, today });
    expect(s.items[0]).toMatchObject({ status: 'learning', due: null, known: [1, 2, 3] });
    expect(s.activity[today]).toBe(3);
  });
  it('does not count prior knowledge as activity', () => {
    const s = run(add(67, 1, 30), { type: 'knowUpTo', id: '67:1-30', ayah: 12, today });
    expect(s.items[0]!.known).toHaveLength(12);
    expect(s.activity).toEqual({});
  });
  it('spreads the first reviews of a bulk add', () => {
    const s = run(add(112, 1, 4, 'memorized'), add(113, 1, 5, 'memorized'), add(114, 1, 6, 'memorized'));
    expect(s.items.map((i) => i.due)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30']);
  });
});

describe('reviews', () => {
  it('spaces easy ones out and brings hard ones back sooner', () => {
    expect([1, 2, 4, 40].map((n) => nextInterval(n, 'easy'))).toEqual([2, 4, 8, 30]);
    expect(nextInterval(8, 'hard')).toBe(4);
    expect(nextInterval(30, 'forgot')).toBe(1);
  });
  it('lists only what is due', () => {
    const s = run(add(112, 1, 4, 'memorized'), add(113, 1, 5, 'memorized'));
    expect(dueItems(s.items, today)).toHaveLength(0);
    expect(dueItems(s.items, '2026-12-28').map((i) => i.surah)).toEqual([112]);
  });
  it('is brought forward by a wrong game answer', () => {
    const s = run(add(112, 1, 4, 'memorized'), { type: 'answer', correct: false, surah: 112, ayah: 2, today });
    expect(dueItems(s.items, today)).toHaveLength(1);
  });
});

describe('weak ayahs', () => {
  const answer = (ayah: number, correct: boolean) =>
    ({ type: 'answer', correct, surah: 112, ayah, today }) as const;
  it('collects misses, weakest first, and clears them with right answers', () => {
    let s = run(add(112, 1, 4, 'memorized'), answer(3, false), answer(2, false), answer(2, false));
    expect(weakAyahs(s).map((w) => w.ayah)).toEqual([2, 3]);
    s = [answer(3, true), answer(3, true)].reduce(reduce, s);
    expect(weakAyahs(s).map((w) => w.ayah)).toEqual([2]);
  });
  it('ignores ayahs that are not memorized', () => {
    expect(run(add(112, 1, 4), answer(1, false)).weak).toEqual({});
    const s = run(add(112, 1, 4, 'memorized'), answer(1, false), { type: 'remove', id: '112:1-4' });
    expect(weakAyahs(s)).toEqual([]);
  });
  it('can be set by hand and survives saving', () => {
    const s = run(add(112, 1, 4, 'memorized'), { type: 'setWeak', surah: 112, ayah: 4, weak: true });
    expect(parseState(JSON.parse(JSON.stringify(s)), start)).toEqual(s);
    expect(parseState({ weak: { '1:99': 2, x: 1, '1:2': 1 } }, start).weak).toEqual({ '1:2': 1 });
  });
});

describe('progress', () => {
  it('counts an ayah once even when entries overlap', () => {
    const s = run(add(2, 1, 286, 'memorized'), add(2, 255, 255, 'memorized'));
    expect(getProgress(s, today)).toMatchObject({ ayahs: 286, completeSurahs: 1 });
  });
  it('keeps the streak alive until the day is over', () => {
    const activity = { '2026-12-24': 1, '2026-12-25': 2, '2026-12-26': 1, '2026-12-20': 1 };
    expect(currentStreak(activity, today)).toBe(3);
    expect(currentStreak(activity, '2026-12-28')).toBe(0);
    expect(longestStreak(activity)).toBe(3);
  });
  it('has no milestone after the whole Quran', () => {
    expect(nextMilestone(0)).toEqual({ from: 0, to: 1 });
    expect(nextMilestone(6236)).toBeNull();
  });
});

describe('clock', () => {
  const at = (raw: string) => parseTime(raw)!;
  const turned = (from: string, hand: Hand, angle: number) => formatTime(turn(at(from), hand, angle));
  it('moves the minute hand in steps and carries over past twelve', () => {
    expect(turned('20:00', 'minute', 91)).toBe('20:15');
    expect(turned('20:55', 'minute', 2)).toBe('21:00');
    expect(turned('20:00', 'minute', -30)).toBe('19:55');
    expect(turned('23:55', 'minute', 0)).toBe('00:00');
  });
  it('moves the hour hand and keeps the minutes', () => {
    expect(turned('20:30', 'hour', 285)).toBe('21:30');
    expect(turned('11:30', 'hour', 15)).toBe('12:30');
    expect(turned('12:10', 'hour', -25)).toBe('11:10');
    expect(turned('00:00', 'hour', 330)).toBe('23:00');
  });
  it('stays put when a hand is held where it already is', () => {
    for (let time = 0; time < 1440; time += 5) {
      for (const hand of ['hour', 'minute'] as const) expect(turn(time, hand, angleOf(time, hand))).toBe(time);
    }
  });
  it('reads what is saved, also from the first version', () => {
    expect([parseTime('20:30'), parseTime('7'), parseTime('24:00'), parseTime('x'), parseTime(null)]).toEqual([
      1230, 420, null, null, null,
    ]);
  });
});

describe('reminders', () => {
  it('counts reviews per day, with what is late on today', () => {
    const item = (due: string | null, status: Item['status'] = 'memorized') => ({ due, status }) as Item;
    const items = [item('2026-01-02'), item('2026-03-01'), item('2026-03-05'), item('2026-03-05'), item(null, 'todo')];
    expect(dueDays(items, '2026-03-01')).toEqual({ '2026-03-01': 2, '2026-03-05': 2 });
  });
});

describe('translations', () => {
  const files = {
    tr: 'e6d66fb969e86a827f1ee80d8cf8d7cc7201cb64772b22c5ea6c86ad5534a7f6',
    en: 'a21bf8fadeb8bb494b881b16846d51571ed9b3a76e4bd083e793b8e46713140e',
  };
  it.each(['tr', 'en'] as const)('are exactly the imported file and complete (%s)', async (lang) => {
    const data = await loadTranslation(lang);
    expect(createHash('sha256').update(JSON.stringify(data)).digest('hex')).toBe(files[lang]);
    expect(data.text.map((s) => s.length)).toEqual(SURAHS.map((s) => s.ayahs));
    expect(data.text.flat().every((s) => s.trim())).toBe(true);
    for (const d of daily.ayahs) expect(d[lang]).toBe(data.text[d.surah - 1]![d.ayah - 1]);
    // Every number in the text leads to a note.
    data.text.forEach((ayahs, s) =>
      ayahs.forEach((text, a) => {
        const notes = data.notes[`${s + 1}:${a + 1}`] ?? '';
        for (const number of text.match(/\[\d+\]/g) ?? []) expect(notes).toContain(number);
      }),
    );
  });
});

describe('ayah and hadith of the day', () => {
  it('shows ayahs exactly as in the Quran text', () => {
    for (const { surah, ayah, ar } of daily.ayahs) expect(ar).toBe(ayahText(text, surah, ayah));
  });
  it('has every text in Arabic, Turkish and English, once', () => {
    for (const d of [...daily.ayahs, ...daily.hadiths]) {
      for (const s of [d.ar, d.tr, d.en]) expect(s.length).toBeGreaterThan(10);
    }
    expect(new Set(daily.ayahs.map((a) => `${a.surah}:${a.ayah}`)).size).toBe(daily.ayahs.length);
    expect(new Set(daily.hadiths.map((h) => h.id)).size).toBe(daily.hadiths.length);
  });
  it('changes every day and goes through the whole list', () => {
    const days = daily.hadiths.map((_, i) => pickFor(daily.hadiths, addDays(today, i)).id);
    expect(new Set(days).size).toBe(daily.hadiths.length);
    expect(pickFor([1, 2, 3], '2025-12-31')).toBe(3);
  });
  it('names the books of every hadith', () => {
    const hadith = (tr: string) => ({ ...daily.hadiths[0]!, by: { tr, en: '' } });
    expect(booksOf(hadith('Muttefekun aleyh'), 'tr')).toBe('Buhârî, Müslim');
    expect(booksOf(hadith('Tirmizî rivayet etmiştir - Ebû Dâvûd rivayet etmiştir'), 'en')).toBe(
      'Abu Dawud, at-Tirmidhi',
    );
    // The English attribution is written separately, so both must name the same books.
    const english: [RegExp, RegExp][] = [
      [/Bukh|Agreed/, /Bukhari/],
      [/Muslim|Agreed/, /Muslim/],
      [/D[āa][wou]+[ūu]?d/, /Dawud/],
      [/Tirmidhi|Termedhy/, /Tirmidhi/],
      [/Nas/, /Nasa/],
      [/Kubra/, /Kubra/],
      [/M[āa]jah/, /Majah/],
      [/Ahmad/, /Ahmad/],
      [/Daarimi/, /Darimi/],
    ];
    for (const h of daily.hadiths) {
      const books = booksOf(h, 'en');
      expect(books).not.toBe('');
      for (const [raw, name] of english) expect([h.id, name.test(books)]).toEqual([h.id, raw.test(h.by.en)]);
    }
  });
});

describe('backup', () => {
  it('brings everything back', () => {
    const s = run(
      add(112, 1, 4, 'memorized'),
      add(67, 1, 30, 'learning'),
      { type: 'knowUpTo', id: '67:1-30', ayah: 9, today },
      { type: 'answer', correct: false, surah: 112, ayah: 2, today },
      { type: 'setTheme', theme: 'dark' },
    );
    const backup = readBackup(writeBackup(s, today), start);
    expect(backup).toEqual({ date: today, state: s });
    expect(reduce(start, { type: 'restore', state: backup!.state })).toEqual(s);
  });
  it('refuses other files', () => {
    for (const content of ['', 'hello', 'null', '[]', '{}', '{"app":"hifz-companion"}', '{"app":"x","state":{"items":[]}}']) {
      expect(readBackup(content, start)).toBeNull();
    }
  });
});

describe('saved data', () => {
  it('survives a round trip', () => {
    const s = run(add(112, 1, 4, 'memorized'), add(67, 1, 30, 'learning'));
    expect(parseState(JSON.parse(JSON.stringify(s)), start)).toEqual(s);
  });
  it('drops only the damaged parts', () => {
    const good = run(add(112, 1, 4)).items[0];
    const s = parseState({ items: [good, { surah: 999, from: 1, to: 2 }, null], theme: 'x', activity: 3 }, start);
    expect(s.items).toHaveLength(1);
    expect(s.theme).toBe('light');
    expect(parseState('junk', start)).toEqual(start);
  });
});

describe('quiz', () => {
  const index = buildIndex(text);
  it('makes fair questions for every ayah', () => {
    const random = seeded(7);
    let made = 0;
    for (const { surah, ayah } of index.entries) {
      for (const mode of ['ending', 'gap', 'next'] as Mode[]) {
        const q = makeQuestion(index, { surah, ayah }, random, mode);
        if (!q) continue;
        made++;
        const full = ayahText(text, surah, ayah);
        const right = q.options[q.answer]!;
        if (mode === 'next') {
          expect(q.before).toBe(full);
          expect(right).toBe(ayahText(text, surah, ayah + 1));
        } else {
          expect([q.before, right, q.after].filter(Boolean).join(' ')).toBe(full);
          q.options.forEach((o, i) => {
            const verse = skeleton([q.before, o, q.after].filter(Boolean).join(' '));
            if (i !== q.answer) expect(index.verses.has(verse)).toBe(false);
          });
        }
        expect(new Set(q.options.map(skeleton)).size).toBe(4);
      }
    }
    expect(made).toBeGreaterThan(16000);
  }, 60_000);
  it('judges a round by share, not by a fixed count', () => {
    expect(roundResult(10, 10)).toBe('perfect');
    expect(roundResult(7, 10)).toBe('good');
    expect(roundResult(6, 10)).toBe('low');
    expect(roundResult(3, 4)).toBe('good');
    expect(roundResult(4, 4)).toBe('perfect');
    expect(roundResult(2, 4)).toBe('low');
  });
  it('fills a round even from a tiny pool', () => {
    expect(makeRound(index, [{ surah: 108, ayah: 1 }], seeded(1))).toHaveLength(ROUND_LENGTH);
    expect(makeRound(index, [], seeded(1))).toEqual([]);
  });
});
