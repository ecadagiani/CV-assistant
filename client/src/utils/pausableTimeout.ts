export type PausableTimeout = {
  pause: () => void;
  resume: () => void;
  /** In ms. */
  timeLeft: () => number;
};

/** Calls `onEnd` once `ms` milliseconds have passed, not counting the time spent paused. */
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
