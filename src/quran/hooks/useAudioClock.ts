import { useEffect, useState, type RefObject } from "react";
import { isEndOverrun, readAudioClock } from "@/quran/lib/audio-clock";

/** Set while the element plays a slice that starts `base` seconds into a recording of known exact length. */
export interface ExactTimeline { base: number; total: number }

export function useAudioClock(ref: RefObject<HTMLAudioElement | null>, sourceKey: string, timeline?: RefObject<ExactTimeline | null>) {
  const [clock, setClock] = useState({ sourceKey, currentTime: 0, duration: 0 });
  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    let frame = 0;
    // Total length of this source; it must not creep up as playback reaches the end.
    let known = 0;
    let pinned = false;
    const sync = () => {
      if (audio.dataset['sourceKey'] !== sourceKey) return;
      const exact = timeline?.current;
      if (exact) {
        const played = Number.isFinite(audio.currentTime) ? Math.max(0, audio.currentTime) : 0;
        const elapsed = audio.ended ? exact.total : Math.min(exact.base + played, exact.total);
        setClock(previous => previous.sourceKey === sourceKey && previous.currentTime === elapsed && previous.duration === exact.total
          ? previous : { sourceKey, currentTime: elapsed, duration: exact.total });
        return;
      }
      const raw = readAudioClock(audio.currentTime, audio.duration);
      if (raw.duration <= 0) { known = 0; pinned = false; }
      else if (known > 0 && raw.duration > known && (pinned || isEndOverrun(known, raw.duration, raw.currentTime))) pinned = true;
      else known = raw.duration;
      const next = { currentTime: known ? Math.min(raw.currentTime, known) : raw.currentTime, duration: known };
      setClock(previous => previous.sourceKey === sourceKey && previous.currentTime === next.currentTime && previous.duration === next.duration
        ? previous : { sourceKey, ...next });
    };
    const tick = () => {
      sync();
      if (!audio.paused && !audio.ended) frame = requestAnimationFrame(tick);
    };
    const start = () => { cancelAnimationFrame(frame); tick(); };
    const stop = () => { cancelAnimationFrame(frame); sync(); };
    const events = ['loadedmetadata', 'durationchange', 'timeupdate', 'seeking', 'seeked', 'emptied', 'loadeddata'] as const;
    events.forEach(event => audio.addEventListener(event, sync));
    audio.addEventListener('playing', start);
    audio.addEventListener('pause', stop);
    audio.addEventListener('ended', stop);
    document.addEventListener('visibilitychange', sync);
    sync();
    if (!audio.paused) start();
    return () => {
      cancelAnimationFrame(frame);
      events.forEach(event => audio.removeEventListener(event, sync));
      audio.removeEventListener('playing', start);
      audio.removeEventListener('pause', stop);
      audio.removeEventListener('ended', stop);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [ref, sourceKey, timeline]);
  return clock.sourceKey === sourceKey ? clock : { currentTime: 0, duration: 0 };
}