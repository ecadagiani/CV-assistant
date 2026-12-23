export type PausableTimeout = {
  pause: () => void;
  /** Goes on with the time that was left: what was spent stays spent. */
  resume: () => void;
};

/** Calls `onEnd` once `ms` milliseconds have passed, without the time spent in pause. */
export function startPausableTimeout(onEnd: () => void, ms: number): PausableTimeout {
  let left = ms;
  let resumedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const resume = () => {
    resumedAt = performance.now();
    timer = setTimeout(onEnd, left);
  };
  resume();

  return {
    pause: () => {
      clearTimeout(timer);
      left -= performance.now() - resumedAt;
    },
    resume,
  };
}
