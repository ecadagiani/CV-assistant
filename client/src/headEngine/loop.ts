/** The time between two frames when the loop starts, in seconds: there is no frame before to measure it. */
const FIRST_FRAME = 1 / 60;

export type Loop = {
  stop: () => void;
  /** Asks for a frame, unless one is coming or nobody can see it. */
  wake: () => void;
};

type LoopEvents = {
  /** Draws a frame, given the time since the previous one in seconds. Returns whether another one must follow. */
  onFrame: (elapsed: number) => boolean;
  /** The page is hidden, at the start or later. */
  onHidden: () => void;
};

/** Runs the frames, and sleeps when nothing moves, when the page is hidden, or when the host is out of the screen. */
export function startLoop(host: HTMLElement, { onFrame, onHidden }: LoopEvents): Loop {
  let request: null | number = null;
  let last: null | number = null;
  let isOnScreen = true;

  function frame(now: number) {
    request = null;
    const elapsed = last === null ? FIRST_FRAME : (now - last) / 1000;
    last = now;
    if (onFrame(elapsed)) wake();
    else last = null;
  }

  function wake() {
    if (request === null && isOnScreen && !document.hidden) request = requestAnimationFrame(frame);
  }

  /** Forgets the time: the head goes on from where it was, whatever the length of the sleep. */
  function sleep() {
    if (request !== null) cancelAnimationFrame(request);
    request = null;
    last = null;
  }

  function onVisibilityChange() {
    if (document.hidden) {
      sleep();
      onHidden();
    } else wake();
  }

  const screenObserver = new IntersectionObserver((entries) => {
    isOnScreen = entries.at(-1)?.isIntersecting ?? isOnScreen;
    if (isOnScreen) wake();
    else sleep();
  });
  screenObserver.observe(host);
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (document.hidden) onHidden();

  return {
    stop: () => {
      sleep();
      screenObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
    wake,
  };
}
