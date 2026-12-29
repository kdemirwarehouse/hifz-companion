import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useApp } from '../app-context.tsx';
import { audioUrl, nextPosition, RECITERS, silence, type AudioPrefs, type PlayPosition } from '../lib/audio.ts';
import { surahName } from '../lib/i18n.ts';
import type { AyahRef } from '../lib/quiz.ts';
import { getSurah } from '../lib/quran.ts';

export interface Player {
  /** The ayah being played or paused, or null when stopped. */
  current: AyahRef | null;
  /** Which repeat of the current ayah this is, from 1. */
  turn: number;
  paused: boolean;
  /** Where the current ayah stands in the list being played. */
  position: { index: number; count: number };
  /** The page the playing was started from. */
  source: string;
  audio: RefObject<HTMLAudioElement | null>;
  loading: boolean;
  failed: boolean;
  play: (list: AyahRef[]) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  /** Moves to another ayah of the list. Going back late in an ayah starts it again. */
  skip: (by: number) => void;
  /** Moves within the current ayah, in seconds. */
  seek: (seconds: number) => void;
}

/** Going back within this time leads to the ayah before; later it repeats the current one. */
const RESTART_AFTER_S = 3;

const ACTIONS = ['play', 'pause', 'stop', 'previoustrack', 'nexttrack', 'seekto'] as const;

/** A lost connection may never raise an error, so waiting this long counts as one. */
const LOAD_LIMIT_MS = 20_000;

/** Plays a list of ayahs in order. Preference changes apply to what is already playing. */
export function usePlayer(prefs: AudioPrefs): Player {
  const { state, t } = useApp();
  // One element for everything: phones only let an element keep playing if a tap started it.
  const audio = useRef<HTMLAudioElement | null>(null);
  const holder = useRef<HTMLAudioElement | null>(null);
  const session = useRef<{ list: AyahRef[]; at: PlayPosition } | null>(null);
  const latest = useRef(prefs);
  latest.current = prefs;
  const [current, setCurrent] = useState<AyahRef | null>(null);
  const [turn, setTurn] = useState(1);
  const [position, setPosition] = useState({ index: 0, count: 0 });
  const [source, setSource] = useState('');
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const stop = useCallback(() => {
    session.current = null;
    // The holder goes last: it keeps the phone's media controls alive.
    audio.current?.pause();
    holder.current?.pause();
    setCurrent(null);
    setFailed(false);
    setPaused(false);
    setLoading(false);
  }, []);

  const fail = useCallback(() => {
    if (!session.current) return;
    stop();
    setFailed(true);
  }, [stop]);

  /** Plays the current ayah: from its beginning, or from where it was paused. */
  const start = useCallback(
    (fromPause = false) => {
      const element = audio.current;
      if (!element || !session.current) return;
      const { list, at } = session.current;
      const ref = list[at.index]!;
      const { reciter, speed } = latest.current;
      const url = audioUrl(reciter, ref);
      // A source that failed has to be loaded again, or it would keep failing.
      if (element.src === url && !element.error) {
        if (!fromPause) element.currentTime = 0;
      } else {
        element.src = url;
        setLoading(true);
      }
      // Loading a new source resets playbackRate to the default rate.
      element.defaultPlaybackRate = speed;
      element.playbackRate = speed;
      setCurrent(ref);
      setTurn(at.turn);
      setPosition({ index: at.index, count: list.length });
      setPaused(false);
      // Started by the same tap as the ayah. Without it only the media controls are missing.
      holder.current?.play().catch(() => {});
      element.play().catch((error: DOMException) => {
        // AbortError only means another ayah was started or playback was stopped first.
        if (error.name !== 'AbortError') fail();
      });
      // Fetch the next ayah early so there is no gap between ayahs.
      const following = list[at.index + 1];
      if (following && at.turn === 1) new Audio(audioUrl(reciter, following)).preload = 'auto';
    },
    [fail],
  );

  const pause = useCallback(() => audio.current?.pause(), []);
  const resume = useCallback(() => start(true), [start]);

  const skip = useCallback(
    (by: number) => {
      if (!session.current) return;
      const { list, at } = session.current;
      const late = by < 0 && (audio.current?.currentTime ?? 0) > RESTART_AFTER_S;
      const index = late ? at.index : Math.max(0, at.index + by);
      if (index >= list.length) return;
      session.current = { list, at: { index, turn: 1 } };
      start();
    },
    [start],
  );

  /** Tells the lock screen how far along the ayah is. */
  const reportPosition = useCallback(() => {
    const element = audio.current;
    if (!element || !Number.isFinite(element.duration) || !('mediaSession' in navigator)) return;
    navigator.mediaSession.setPositionState?.({
      duration: element.duration,
      position: Math.min(element.currentTime, element.duration),
      playbackRate: element.playbackRate,
    });
  }, []);

  const seek = useCallback((seconds: number) => {
    const element = audio.current;
    if (element && session.current) element.currentTime = seconds;
  }, []);

  useEffect(() => {
    const element = new Audio();
    audio.current = element;
    const silent = new Audio(URL.createObjectURL(silence()));
    silent.loop = true;
    holder.current = silent;
    element.onplaying = () => {
      setLoading(false);
      reportPosition();
    };
    element.onseeked = reportPosition;
    element.onwaiting = () => setLoading(true);
    element.onerror = fail;
    // Also reached when a call or unplugged headphones pause it. Ending an ayah is not a pause.
    element.onpause = () => {
      if (!session.current || element.ended) return;
      silent.pause();
      setPaused(true);
      setLoading(false);
    };
    // The phone itself continues after a call.
    element.onplay = () => {
      if (!session.current) return;
      silent.play().catch(() => {});
      setPaused(false);
    };
    element.onended = () => {
      if (!session.current) return;
      const { list, at } = session.current;
      const next = nextPosition(at, list.length, latest.current.repeat);
      if (!next) return stop();
      session.current = { list, at: next };
      start();
    };
    return () => {
      session.current = null;
      element.onended = element.onplaying = element.onwaiting = element.onseeked = null;
      element.onerror = element.onpause = element.onplay = null;
      element.pause();
      silent.pause();
      URL.revokeObjectURL(silent.src);
      audio.current = holder.current = null;
    };
  }, [start, stop, fail, reportPosition]);

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(fail, LOAD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [loading, current, fail]);

  useEffect(() => {
    // While paused, the new reciter is picked up on resume.
    if (session.current && !audio.current?.paused) start();
  }, [prefs.reciter, start]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = prefs.speed;
  }, [prefs.speed]);

  const playing = current !== null;
  const title = current
    ? `${surahName(getSurah(current.surah), state.lang)}, ${t.ayahNo(current.ayah)}`
    : '';
  const reciterName = RECITERS.find((r) => r.id === prefs.reciter)!.name;

  // The controls on the lock screen.
  useEffect(() => {
    if (!playing || !('mediaSession' in navigator)) return;
    const media = navigator.mediaSession;
    media.setActionHandler('play', resume);
    media.setActionHandler('pause', pause);
    media.setActionHandler('stop', stop);
    media.setActionHandler('previoustrack', () => skip(-1));
    media.setActionHandler('nexttrack', () => skip(1));
    media.setActionHandler('seekto', (e) => seek(e.seekTime ?? 0));
    return () => {
      media.metadata = null;
      media.playbackState = 'none';
      media.setPositionState?.();
      for (const action of ACTIONS) media.setActionHandler(action, null);
    };
  }, [playing, resume, pause, stop, skip, seek]);
  useEffect(() => {
    if (!title || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: reciterName,
      album: t.appName,
      artwork: [{ src: './icon-180.png', sizes: '180x180', type: 'image/png' }],
    });
    navigator.mediaSession.playbackState = paused ? 'paused' : 'playing';
  }, [title, reciterName, paused, t]);

  const play = useCallback(
    (list: AyahRef[]) => {
      if (list.length === 0) return;
      session.current = { list, at: { index: 0, turn: 1 } };
      setSource(location.hash || '#/');
      setFailed(false);
      start();
    },
    [start],
  );

  return {
    current,
    turn,
    paused,
    position,
    source,
    audio,
    loading,
    failed,
    play,
    pause,
    resume,
    stop,
    skip,
    seek,
  };
}
