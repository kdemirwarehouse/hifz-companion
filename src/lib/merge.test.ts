import { describe, expect, it } from 'vitest';
import { mergeStates, sameLists } from './merge.ts';
import { initialState, parseState, reduce, type Action, type State } from './state.ts';

const today = '2026-12-29';
const empty = initialState('tr', 'light');
const run = (state: State, ...actions: Action[]) => actions.reduce(reduce, state);
const add = (surah: number, to: number, status: 'todo' | 'learning' | 'memorized' = 'learning') =>
  ({ type: 'add', range: { surah, from: 1, to }, status, today }) as const;
const tap = (id: string, ayah: number) => ({ type: 'toggleAyah', id, ayah, today }) as const;
const item = (state: State, id: string) => state.items.find((i) => i.id === id);

describe('merging two devices', () => {
  const base = run(empty, add(67, 30), add(112, 4), tap('67:1-30', 1));

  it('keeps what both did', () => {
    const here = run(base, tap('67:1-30', 2), add(113, 5, 'todo'));
    const there = run(base, tap('67:1-30', 3), tap('67:1-30', 4), add(114, 6, 'memorized'));
    for (const merged of [mergeStates(base, here, there), mergeStates(base, there, here)]) {
      expect(item(merged, '67:1-30')!.known).toEqual([1, 2, 3, 4]);
      expect(merged.items.map((i) => i.id).sort()).toEqual(['112:1-4', '113:1-5', '114:1-6', '67:1-30']);
      expect(merged.activity[today]).toBe(4);
    }
  });

  it('adds up equal steps from both', () => {
    const merged = mergeStates(base, run(base, tap('67:1-30', 2)), run(base, tap('67:1-30', 3)));
    expect(merged.activity[today]).toBe(3);
  });

  it('carries removals and unmarked ayahs over', () => {
    const there = run(base, { type: 'remove', id: '112:1-4' }, tap('67:1-30', 1));
    const merged = mergeStates(base, base, there);
    expect(item(merged, '112:1-4')).toBeUndefined();
    expect(item(merged, '67:1-30')!.known).toEqual([]);
    expect(sameLists(merged, there)).toBe(true);
  });

  it('prefers work over a removal on the other device', () => {
    const merged = mergeStates(base, run(base, { type: 'remove', id: '67:1-30' }), run(base, tap('67:1-30', 2)));
    expect(item(merged, '67:1-30')!.known).toEqual([1, 2]);
  });

  it('completes a surah whose halves were learned apart', () => {
    const here = run(base, tap('112:1-4', 1), tap('112:1-4', 2));
    const there = run(base, tap('112:1-4', 3), tap('112:1-4', 4));
    const start = mergeStates(base, here, there);
    expect(item(start, '112:1-4')!.known).toEqual([1, 2, 3, 4]);
    const known = run(base, add(1, 7, 'memorized'));
    const soon = run(known, { type: 'review', id: '1:1-7', grade: 'forgot', today });
    const late = run(known, { type: 'review', id: '1:1-7', grade: 'easy', today });
    expect(item(mergeStates(known, soon, late), '1:1-7')).toEqual(item(late, '1:1-7'));
  });

  it('loses nothing at the first sign-in and does not count the same steps twice', () => {
    const merged = mergeStates(null, run(empty, add(113, 5)), base);
    expect(merged.items.map((i) => i.id).sort()).toEqual(['112:1-4', '113:1-5', '67:1-30']);
    expect(mergeStates(null, base, base).activity[today]).toBe(1);
  });

  it('leaves language and theme to each device, and sees reloaded lists as unchanged', () => {
    const there: State = { ...run(base, { type: 'setGoal', goal: 9 }), lang: 'en', theme: 'dark' };
    const merged = mergeStates(base, base, there);
    expect([merged.lang, merged.theme, merged.dailyGoal]).toEqual(['tr', 'light', 9]);
    const reloaded = parseState(JSON.parse(JSON.stringify(base)), empty);
    expect(sameLists(base, reloaded)).toBe(true);
    expect(reduce(base, { type: 'merge', base, there: reloaded })).toBe(base);
  });
});
