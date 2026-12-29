import type { AyahRef } from './quiz.ts';
import { getSurah, SURAHS } from './quran.ts';

/**
 * Recitations are streamed from the Islamic Network CDN, never copied into this project.
 * Terms: https://alquran.cloud/terms-and-conditions
 */
export const RECITERS = [
  { id: 'ar.alafasy', name: 'Mishary Alafasy' },
  { id: 'ar.husary', name: 'Mahmoud Al-Husary' },
  { id: 'ar.minshawi', name: 'Mohamed Al-Minshawi' },
] as const;

export type ReciterId = (typeof RECITERS)[number]['id'];

export const REPEATS = [1, 3, 5, 10] as const;
export const SPEEDS = [1, 0.75] as const;

export interface AudioPrefs {
  reciter: ReciterId;
  /** How many times each ayah is played before moving on. */
  repeat: (typeof REPEATS)[number];
  speed: (typeof SPEEDS)[number];
}

export const DEFAULT_AUDIO: AudioPrefs = { reciter: 'ar.alafasy', repeat: 1, speed: 1 };

/** Position in the whole Quran, 1 to 6236: how the CDN names its files. */
export function ayahNumber({ surah, ayah }: AyahRef): number {
  if (ayah < 1 || ayah > getSurah(surah).ayahs) throw new RangeError(`No ayah ${surah}:${ayah}`);
  return SURAHS.slice(0, surah - 1).reduce((n, s) => n + s.ayahs, ayah);
}

export const audioUrl = (reciter: ReciterId, ref: AyahRef) =>
  `https://cdn.islamic.network/quran/audio/128/${reciter}/${ayahNumber(ref)}.mp3`;

export interface PlayPosition {
  index: number;
  /** Times the current ayah has been started, from 1. */
  turn: number;
}

/** What to play after the current ayah ends, or null when the list is finished. */
export function nextPosition(at: PlayPosition, length: number, repeat: number): PlayPosition | null {
  if (at.turn < repeat) return { index: at.index, turn: at.turn + 1 };
  return at.index + 1 < length ? { index: at.index + 1, turn: 1 } : null;
}

/**
 * A few seconds of silence as a WAV file. Phones leave short sounds without media controls (Chrome on
 * Android wants more than 5 seconds), and most ayahs are shorter. Looping this beside them makes the
 * whole recitation count as one long piece.
 */
export function silence(): Blob {
  const rate = 8000;
  const length = rate * 10;
  const header = new DataView(new ArrayBuffer(44));
  const text = (at: number, value: string) =>
    [...value].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  header.setUint32(4, 36 + length, true);
  text(8, 'WAVEfmt ');
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // mono
  header.setUint32(24, rate, true);
  header.setUint32(28, rate, true); // bytes per second
  header.setUint16(32, 1, true);
  header.setUint16(34, 8, true); // bits per sample
  text(36, 'data');
  header.setUint32(40, length, true);
  // The middle of the range is silence in 8-bit audio.
  return new Blob([header, new Uint8Array(length).fill(128)], { type: 'audio/wav' });
}

export function parseAudio(raw: unknown): AudioPrefs {
  const value = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    reciter: RECITERS.find((r) => r.id === value.reciter)?.id ?? DEFAULT_AUDIO.reciter,
    repeat: REPEATS.find((n) => n === value.repeat) ?? DEFAULT_AUDIO.repeat,
    speed: SPEEDS.find((n) => n === value.speed) ?? DEFAULT_AUDIO.speed,
  };
}
