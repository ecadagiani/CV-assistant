export type PausableTimeout = {
  pause: () => void;
  /** Goes on with the time that was left: what was spent stays spent. */
  resume: () => void;
  /** In ms. */
  timeLeft: () => number;
};

/** Calls `onEnd` once `ms` milliseconds have passed, without the time spent in pause. */
export function startPausableTimeout(onEnd: () => void, ms: number): PausableTimeout {
  let left = ms;
  let resumedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeLeft = () => (timer === undefined ? left : left - (performance.now() - resumedAt));
  const resume = () => {
    resumedAt = performance.now();
    timer = setTimeout(onEnd, left);
  };
  resume();

  return {
    pause: () => {
      left = timeLeft();
      clearTimeout(timer);
      timer = undefined;
    },
    resume,
    timeLeft,
  };
}
