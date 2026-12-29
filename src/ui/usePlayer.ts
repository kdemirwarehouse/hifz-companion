import { useCallback, useEffect, useRef, useState } from 'react';
import { audioUrl, nextPosition, type AudioPrefs, type PlayPosition } from '../lib/audio.ts';
import type { AyahRef } from '../lib/quiz.ts';

export interface Player {
  /** The ayah being played, or null when silent. */
  current: AyahRef | null;
  loading: boolean;
  failed: boolean;
  play: (list: AyahRef[]) => void;
  stop: () => void;
}

/** Plays a list of ayahs in order. Preference changes apply to what is already playing. */
export function usePlayer(prefs: AudioPrefs): Player {
  // One element for everything: phones only let an element keep playing if a tap started it.
  const audio = useRef<HTMLAudioElement | null>(null);
  const session = useRef<{ list: AyahRef[]; at: PlayPosition } | null>(null);
  const latest = useRef(prefs);
  latest.current = prefs;
  const [current, setCurrent] = useState<AyahRef | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const stop = useCallback(() => {
    session.current = null;
    audio.current?.pause();
    setCurrent(null);
    setLoading(false);
  }, []);

  const start = useCallback(() => {
    const element = audio.current;
    if (!element || !session.current) return;
    const { list, at } = session.current;
    const ref = list[at.index]!;
    const { reciter, speed } = latest.current;
    const url = audioUrl(reciter, ref);
    if (element.src === url) {
      element.currentTime = 0;
    } else {
      element.src = url;
      setLoading(true);
    }
    // Loading a new source resets playbackRate to the default rate.
    element.defaultPlaybackRate = speed;
    element.playbackRate = speed;
    setCurrent(ref);
    element.play().catch((error: DOMException) => {
      // AbortError only means another ayah was started or playback was stopped first.
      if (error.name === 'AbortError' || !session.current) return;
      stop();
      setFailed(true);
    });
    // Fetch the next ayah early so there is no gap between ayahs.
    const following = list[at.index + 1];
    if (following && at.turn === 1) new Audio(audioUrl(reciter, following)).preload = 'auto';
  }, [stop]);

  useEffect(() => {
    const element = new Audio();
    audio.current = element;
    element.onplaying = () => setLoading(false);
    element.onwaiting = () => setLoading(true);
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
      element.onended = element.onplaying = element.onwaiting = null;
      element.pause();
      audio.current = null;
    };
  }, [start, stop]);

  useEffect(() => {
    if (session.current) start();
  }, [prefs.reciter, start]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = prefs.speed;
  }, [prefs.speed]);

  const play = useCallback(
    (list: AyahRef[]) => {
      if (list.length === 0) return;
      session.current = { list, at: { index: 0, turn: 1 } };
      setFailed(false);
      start();
    },
    [start],
  );

  return { current, loading, failed, play, stop };
}
