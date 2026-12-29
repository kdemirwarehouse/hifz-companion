/** Times are minutes since midnight. The clock face shows twelve hours, like a real one. */
export const DAY = 24 * 60;
export const STEP = 5;

const wrap = (n: number, size: number) => ((n % size) + size) % size;
/** The shorter way round from one place on a ring to another. */
const shortest = (from: number, to: number, size: number) => wrap(to - from + size / 2, size) - size / 2;

export type Hand = 'hour' | 'minute';

export const angleOf = (time: number, hand: Hand) =>
  hand === 'hour' ? (time % 720) / 2 : (time % 60) * 6;

/** Turns a hand to an angle. Passing twelve carries on into the next hour or half of the day. */
export function turn(time: number, hand: Hand, angle: number): number {
  const move =
    hand === 'minute'
      ? shortest(time % 60, wrap(Math.round(angle / 6 / STEP) * STEP, 60), 60)
      : Math.round(shortest(time % 720, angle * 2, 720) / 60) * 60;
  return wrap(time + move, DAY);
}

export const formatTime = (time: number) =>
  [Math.floor(time / 60), time % 60].map((n) => String(n).padStart(2, '0')).join(':');

/** Reads "20:30", or "20" as the first version saved it. */
export function parseTime(raw: string | null): number | null {
  const match = /^(\d{1,2})(?::(\d{2}))?$/.exec(raw ?? '');
  const time = match ? Number(match[1]) * 60 + Number(match[2] ?? 0) : DAY;
  return time < DAY ? time : null;
}
